import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ redis: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/redis", async () => {
  const { createFakeRedis } = await import("@/features/article-mcp/testing/fake-redis");
  const redis = createFakeRedis();
  store.redis = redis;
  return { redis, redisKey: (...parts: unknown[]) => parts.join(":") };
});

import type { createFakeRedis } from "@/features/article-mcp/testing/fake-redis";
import {
  MCP_ACCESS_TOKEN_TTL_SECONDS,
  MCP_AUTHORIZATION_CODE_TTL_SECONDS,
  MCP_MAX_CONNECTIONS_PER_USER,
} from "@/constants/mcp";
import {
  consumeMcpAuthorizationCode,
  createMcpAuthorizationCode,
  createMcpConnection,
  listMcpConnections,
  readMcpAccessToken,
  revokeAllMcpConnections,
  revokeMcpConnection,
  rotateMcpRefreshToken,
} from "./mcp-connection";

const redis = store.redis as ReturnType<typeof createFakeRedis>;
const START = new Date("2026-12-30T00:00:00Z");
const grant = {
  userId: 7,
  clientId: "nhc_client",
  clientName: "Claude",
  destination: "claude.ai",
  redirectUri: "https://claude.ai/api/mcp/auth_callback",
  codeChallenge: "c".repeat(43),
};
const allow = async () => true;
const after = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

beforeEach(() => {
  vi.useFakeTimers({ now: START });
  redis.clear();
});
afterEach(() => vi.useRealTimers());

describe("kode persetujuan", () => {
  it("hanya dapat dipakai sekali", async () => {
    const code = await createMcpAuthorizationCode(grant);
    expect(await consumeMcpAuthorizationCode(code)).toEqual(grant);
    expect(await consumeMcpAuthorizationCode(code)).toBeNull();
  });

  it("kedaluwarsa", async () => {
    const code = await createMcpAuthorizationCode(grant);
    after(MCP_AUTHORIZATION_CODE_TTL_SECONDS + 1);
    expect(await consumeMcpAuthorizationCode(code)).toBeNull();
  });
});

describe("token akses", () => {
  it("menunjuk ke koneksi pemiliknya dan tidak tersimpan apa adanya", async () => {
    const tokens = await createMcpConnection(grant);
    const access = await readMcpAccessToken(tokens.accessToken);
    expect(access?.connection).toMatchObject({ userId: 7, clientName: "Claude" });
    expect(access?.expiresAt).toBe(START.getTime() / 1000 + MCP_ACCESS_TOKEN_TTL_SECONDS);
    expect(redis.dump()).not.toContain(tokens.accessToken);
    expect(redis.dump()).not.toContain(tokens.refreshToken);
  });

  it("menolak token asing, refresh token, dan token yang idnya ditukar", async () => {
    const first = await createMcpConnection(grant);
    const second = await createMcpConnection({ ...grant, userId: 8 });
    const swapped = `${second.accessToken.split(".")[0]}.${first.accessToken.split(".")[1]}`;
    for (const token of ["", "nfa_x", first.refreshToken, swapped])
      expect(await readMcpAccessToken(token)).toBeNull();
  });

  it("kedaluwarsa setelah satu jam", async () => {
    const { accessToken } = await createMcpConnection(grant);
    after(MCP_ACCESS_TOKEN_TTL_SECONDS + 1);
    expect(await readMcpAccessToken(accessToken)).toBeNull();
  });

  it("memperbarui waktu pakai tanpa menulis di setiap permintaan", async () => {
    const { accessToken } = await createMcpConnection(grant);
    after(60);
    await readMcpAccessToken(accessToken);
    expect((await listMcpConnections(7))[0]?.lastUsedAt).toBe(START.toISOString());
    after(20 * 60);
    await readMcpAccessToken(accessToken);
    expect((await listMcpConnections(7))[0]?.lastUsedAt).toBe(new Date().toISOString());
  });
});

describe("refresh token", () => {
  it("berganti setiap dipakai", async () => {
    const first = await createMcpConnection(grant);
    const second = await rotateMcpRefreshToken(first.refreshToken, grant.clientId, allow);
    expect(second && (await readMcpAccessToken(second.accessToken))).not.toBeNull();
    expect(second?.refreshToken).not.toBe(first.refreshToken);
    expect(await listMcpConnections(7)).toHaveLength(1);
  });

  it("dua permintaan bersamaan hanya menghasilkan satu token", async () => {
    const { refreshToken } = await createMcpConnection(grant);
    const results = await Promise.all([
      rotateMcpRefreshToken(refreshToken, grant.clientId, allow),
      rotateMcpRefreshToken(refreshToken, grant.clientId, allow),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await listMcpConnections(7)).toHaveLength(1);
  });

  it("mencabut koneksi bila token bekas dipakai lagi setelah masa tenggang", async () => {
    const first = await createMcpConnection(grant);
    const second = await rotateMcpRefreshToken(first.refreshToken, grant.clientId, allow);
    after(61);
    expect(await rotateMcpRefreshToken(first.refreshToken, grant.clientId, allow)).toBeNull();
    expect(await readMcpAccessToken(second!.accessToken)).toBeNull();
    expect(await listMcpConnections(7)).toEqual([]);
  });

  it("ditolak untuk agen lain atau pemilik yang bukan admin lagi", async () => {
    const first = await createMcpConnection(grant);
    expect(await rotateMcpRefreshToken(first.refreshToken, "nhc_lain", allow)).toBeNull();
    const second = await createMcpConnection(grant);
    expect(
      await rotateMcpRefreshToken(second.refreshToken, grant.clientId, async () => false),
    ).toBeNull();
  });
});

describe("mencabut akses", () => {
  it("langsung mematikan token akses dan refresh", async () => {
    const tokens = await createMcpConnection(grant);
    const [connection] = await listMcpConnections(7);
    expect(await revokeMcpConnection(8, connection!.id)).toBeNull();
    expect(await readMcpAccessToken(tokens.accessToken)).not.toBeNull();
    expect((await revokeMcpConnection(7, connection!.id))?.clientName).toBe("Claude");
    expect(await readMcpAccessToken(tokens.accessToken)).toBeNull();
    expect(await rotateMcpRefreshToken(tokens.refreshToken, grant.clientId, allow)).toBeNull();
  });

  it("mencabut semua hanya untuk satu pengguna", async () => {
    await createMcpConnection(grant);
    await createMcpConnection(grant);
    await createMcpConnection({ ...grant, userId: 8 });
    await revokeAllMcpConnections(7);
    expect(await listMcpConnections(7)).toEqual([]);
    expect(await listMcpConnections(8)).toHaveLength(1);
  });

  it("membuang koneksi terlama bila melewati batas", async () => {
    const tokens = [];
    for (let i = 0; i <= MCP_MAX_CONNECTIONS_PER_USER; i += 1) {
      tokens.push(await createMcpConnection(grant));
      after(1);
    }
    expect(await listMcpConnections(7)).toHaveLength(MCP_MAX_CONNECTIONS_PER_USER);
    expect(await readMcpAccessToken(tokens[0]!.accessToken)).toBeNull();
    expect(await readMcpAccessToken(tokens.at(-1)!.accessToken)).not.toBeNull();
  });
});
