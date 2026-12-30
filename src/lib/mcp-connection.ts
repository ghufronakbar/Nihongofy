import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import {
  MCP_ACCESS_TOKEN_TTL_SECONDS,
  MCP_AUTHORIZATION_CODE_TTL_SECONDS,
  MCP_MAX_CONNECTIONS_PER_USER,
  MCP_REFRESH_TOKEN_TTL_SECONDS,
} from "@/constants/mcp";
import { redis, redisKey } from "@/lib/redis";

// Koneksi agen MCP: satu record per agen yang diizinkan admin. Token hanya
// disimpan sebagai hash dan selalu menunjuk ke record koneksinya, jadi menghapus
// record itu langsung mematikan semua tokennya. Hak akses (role ADMIN) TIDAK
// disimpan di sini; pemanggil membacanya dari database di setiap permintaan.
//
// Dipisah dari fitur artikel karena `revokeAllUserSessions` di `@/lib/auth` ikut
// mencabutnya. Tidak mengimpor Prisma.

const LAST_USED_UPDATE_MS = 15 * 60 * 1000;
// Refresh token bekas yang muncul lagi setelah jeda ini dianggap bocor. Di dalam
// jeda, kemungkinan besar agennya mengulang permintaan yang jawabannya hilang.
const REFRESH_REUSE_GRACE_MS = 60 * 1000;
const ACCESS_TOKEN_PATTERN = /^nfa_([A-Za-z0-9_-]{16})\.[A-Za-z0-9_-]{43}$/;
const REFRESH_TOKEN_PATTERN = /^nfr_[A-Za-z0-9_-]{43}$/;
const CODE_PATTERN = /^nfc_[A-Za-z0-9_-]{43}$/;

const ConnectionSchema = z.object({
  id: z.string().length(16),
  userId: z.number().int().positive(),
  clientId: z.string().min(1),
  clientName: z.string().min(1),
  destination: z.string().min(1),
  createdAt: z.iso.datetime(),
  lastUsedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
});
export type McpConnection = z.infer<typeof ConnectionSchema>;

const GrantSchema = z.object({
  userId: z.number().int().positive(),
  clientId: z.string().min(1),
  clientName: z.string().min(1),
  destination: z.string().min(1),
  redirectUri: z.string().min(1),
  codeChallenge: z.string().length(43),
});
export type McpGrant = z.infer<typeof GrantSchema>;

const AccessSchema = z.object({ connectionId: z.string(), expiresAt: z.number().int() });
const RefreshSchema = z.object({ connectionId: z.string() });
const UsedRefreshSchema = z.object({ connectionId: z.string(), usedAt: z.number().int() });

export type McpTokens = { accessToken: string; refreshToken: string; expiresIn: number };

const hash = (token: string) => createHash("sha256").update(token).digest("base64url");
const secret = () => randomBytes(32).toString("base64url");

const connectionKey = (id: string) => redisKey("mcp", "connection", id);
const userConnectionsKey = (userId: number) => redisKey("mcp", "user-connections", userId);
const codeKey = (code: string) => redisKey("mcp", "code", hash(code));
const accessKey = (token: string) => redisKey("mcp", "access", hash(token));
const refreshKey = (token: string) => redisKey("mcp", "refresh", hash(token));
const usedRefreshKey = (token: string) => redisKey("mcp", "refresh-used", hash(token));

export async function createMcpAuthorizationCode(grant: McpGrant) {
  const code = `nfc_${secret()}`;
  await redis.set(codeKey(code), grant, { ex: MCP_AUTHORIZATION_CODE_TTL_SECONDS });
  return code;
}

/** Sekali pakai: kode hilang dari Redis pada percobaan pertama, berhasil maupun tidak. */
export async function consumeMcpAuthorizationCode(code: string): Promise<McpGrant | null> {
  if (!CODE_PATTERN.test(code)) return null;
  const parsed = GrantSchema.safeParse(await redis.getdel<unknown>(codeKey(code)));
  return parsed.success ? parsed.data : null;
}

async function readConnection(id: string) {
  const parsed = ConnectionSchema.safeParse(await redis.get<unknown>(connectionKey(id)));
  return parsed.success ? parsed.data : null;
}

async function issueTokens(connection: McpConnection): Promise<McpTokens> {
  const accessToken = `nfa_${connection.id}.${secret()}`;
  const refreshToken = `nfr_${secret()}`;
  const indexKey = userConnectionsKey(connection.userId);
  const transaction = redis.multi();
  transaction.set(
    accessKey(accessToken),
    {
      connectionId: connection.id,
      expiresAt: Math.floor(Date.now() / 1000) + MCP_ACCESS_TOKEN_TTL_SECONDS,
    },
    { ex: MCP_ACCESS_TOKEN_TTL_SECONDS },
  );
  transaction.set(
    refreshKey(refreshToken),
    { connectionId: connection.id },
    { ex: MCP_REFRESH_TOKEN_TTL_SECONDS },
  );
  transaction.zadd(indexKey, {
    score: new Date(connection.expiresAt).getTime(),
    member: connection.id,
  });
  transaction.expire(indexKey, MCP_REFRESH_TOKEN_TTL_SECONDS);
  await transaction.exec();
  return { accessToken, refreshToken, expiresIn: MCP_ACCESS_TOKEN_TTL_SECONDS };
}

export async function createMcpConnection(
  grant: Pick<McpGrant, "userId" | "clientId" | "clientName" | "destination">,
): Promise<McpTokens> {
  const now = new Date();
  const connection: McpConnection = {
    id: randomBytes(12).toString("base64url"),
    userId: grant.userId,
    clientId: grant.clientId,
    clientName: grant.clientName,
    destination: grant.destination,
    createdAt: now.toISOString(),
    lastUsedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + MCP_REFRESH_TOKEN_TTL_SECONDS * 1000).toISOString(),
  };
  await redis.set(connectionKey(connection.id), connection, { ex: MCP_REFRESH_TOKEN_TTL_SECONDS });
  const tokens = await issueTokens(connection);

  const ids = await redis.zrange<string[]>(userConnectionsKey(grant.userId), 0, -1);
  const overflow = ids.slice(0, Math.max(0, ids.length - MCP_MAX_CONNECTIONS_PER_USER));
  await deleteConnections(grant.userId, overflow);
  return tokens;
}

/** Token akses yang sah beserta koneksinya; satu perintah Redis per permintaan. */
export async function readMcpAccessToken(
  token: string,
): Promise<{ connection: McpConnection; expiresAt: number } | null> {
  const connectionId = ACCESS_TOKEN_PATTERN.exec(token)?.[1];
  if (!connectionId) return null;
  const [rawAccess, rawConnection] = await redis.mget<unknown[]>(
    accessKey(token),
    connectionKey(connectionId),
  );
  const access = AccessSchema.safeParse(rawAccess);
  const connection = ConnectionSchema.safeParse(rawConnection);
  if (!access.success || !connection.success || access.data.connectionId !== connectionId)
    return null;

  if (Date.now() - new Date(connection.data.lastUsedAt).getTime() >= LAST_USED_UPDATE_MS)
    // XX: koneksi yang dicabut di sela-selanya tidak boleh hidup lagi.
    await redis.set(
      connectionKey(connectionId),
      { ...connection.data, lastUsedAt: new Date().toISOString() },
      { xx: true, keepTtl: true },
    );
  return { connection: connection.data, expiresAt: access.data.expiresAt };
}

/**
 * Mengganti refresh token. Token lama langsung mati (GETDEL), jadi dua permintaan
 * bersamaan tidak dapat sama-sama berhasil. `isAllowed` memeriksa pemiliknya
 * masih boleh memakai MCP.
 */
export async function rotateMcpRefreshToken(
  refreshToken: string,
  clientId: string,
  isAllowed: (userId: number) => Promise<boolean>,
): Promise<McpTokens | null> {
  if (!REFRESH_TOKEN_PATTERN.test(refreshToken)) return null;
  const stored = RefreshSchema.safeParse(await redis.getdel<unknown>(refreshKey(refreshToken)));
  if (!stored.success) {
    const used = UsedRefreshSchema.safeParse(
      await redis.get<unknown>(usedRefreshKey(refreshToken)),
    );
    if (used.success && Date.now() - used.data.usedAt > REFRESH_REUSE_GRACE_MS) {
      const connection = await readConnection(used.data.connectionId);
      if (connection) await deleteConnections(connection.userId, [connection.id]);
    }
    return null;
  }

  const connection = await readConnection(stored.data.connectionId);
  if (!connection || connection.clientId !== clientId) return null;
  if (!(await isAllowed(connection.userId))) return null;

  const now = Date.now();
  const renewed: McpConnection = {
    ...connection,
    lastUsedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + MCP_REFRESH_TOKEN_TTL_SECONDS * 1000).toISOString(),
  };
  const saved = await redis.set(connectionKey(connection.id), renewed, {
    xx: true,
    ex: MCP_REFRESH_TOKEN_TTL_SECONDS,
  });
  if (saved === null) return null;
  await redis.set(
    usedRefreshKey(refreshToken),
    { connectionId: connection.id, usedAt: now },
    { ex: MCP_REFRESH_TOKEN_TTL_SECONDS },
  );
  return issueTokens(renewed);
}

async function deleteConnections(userId: number, ids: string[]) {
  if (ids.length === 0) return;
  const transaction = redis.multi();
  for (const id of ids) transaction.del(connectionKey(id));
  transaction.zrem(userConnectionsKey(userId), ...ids);
  await transaction.exec();
}

export async function listMcpConnections(userId: number): Promise<McpConnection[]> {
  const ids = await redis.zrange<string[]>(userConnectionsKey(userId), 0, -1, { rev: true });
  if (ids.length === 0) return [];
  const values = await redis.mget<unknown[]>(...ids.map(connectionKey));
  return values
    .flatMap((value) => {
      const parsed = ConnectionSchema.safeParse(value);
      return parsed.success && parsed.data.userId === userId ? [parsed.data] : [];
    })
    .toSorted((left, right) => right.lastUsedAt.localeCompare(left.lastUsedAt));
}

export async function revokeMcpConnection(userId: number, id: string) {
  const connection = await readConnection(id);
  if (!connection || connection.userId !== userId) return null;
  await deleteConnections(userId, [id]);
  return connection;
}

export async function revokeAllMcpConnections(userId: number) {
  const ids = await redis.zrange<string[]>(userConnectionsKey(userId), 0, -1);
  await deleteConnections(userId, ids);
}
