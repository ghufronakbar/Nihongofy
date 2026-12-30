import { randomUUID } from "node:crypto";
import {
  Client,
  StreamableHTTPClientTransport,
  UnauthorizedError,
  type OAuthClientProvider,
} from "@modelcontextprotocol/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Alur penuh memakai client MCP resmi: penemuan metadata, pendaftaran, izin,
// token, lalu setiap tool. Database hanya PostgreSQL lokal, sama dengan
// article.integration.test.ts; Redis dan R2 diganti tiruan.
const databaseUrl = process.env.ARTICLE_TEST_DATABASE_URL;
if (databaseUrl) {
  const url = new URL(databaseUrl);
  if (
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    !url.pathname.startsWith("/nihongofy_article_")
  )
    throw new Error("Test MCP hanya menerima database QA lokal nihongofy_article_*.");
}

const ORIGIN = "https://situs.test";
const CALLBACK = "https://claude.ai/api/mcp/auth_callback";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  revalidateTag: vi.fn(),
  isMissingArticleImage: vi.fn(async (url: string) => url.includes("belum-ada")),
  limitByRedis: vi.fn(async () => ({ allowed: true, retryAfterSeconds: 0 })),
  features: { article: false } as Record<string, boolean>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/constants", () => ({
  SITE_URL: new URL("https://situs.test"),
  env: { SESSION_SECRET: "rahasia-untuk-tes" },
}));
vi.mock("@/lib/redis", async () => {
  const { createFakeRedis } = await import("./testing/fake-redis");
  return { redis: createFakeRedis(), redisKey: (...parts: unknown[]) => parts.join(":") };
});
vi.mock("@/lib/prisma", async () => {
  const { PrismaClient } = await import("@prisma/client");
  return {
    prisma: new PrismaClient({
      datasources: {
        db: {
          url:
            process.env.ARTICLE_TEST_DATABASE_URL ??
            "postgresql://invalid:invalid@localhost:1/never_connect",
        },
      },
    }),
  };
});
vi.mock("@/lib/auth", () => ({ requireAdmin: mocks.requireAdmin, destroySession: vi.fn() }));
vi.mock("@/lib/app-config", () => ({ getFeatures: async () => mocks.features }));
vi.mock("@/lib/redis-rate-limit", () => ({ limitByRedis: mocks.limitByRedis }));
vi.mock("@/lib/server-logger", () => ({ reportServerError: vi.fn() }));
vi.mock("@/lib/r2", () => ({
  ARTICLE_IMAGE_UPLOAD_URL_TTL_SECONDS: 600,
  isMissingArticleImage: mocks.isMissingArticleImage,
  createArticleImageUpload: async ({ contentType }: { contentType: string }) => ({
    uploadUrl: "https://r2.test/unggah?sig=1",
    url: "https://assets.test/jlpt-exam/articles/a.webp",
    key: "jlpt-exam/articles/a.webp",
    contentType,
  }),
}));
vi.mock("next/cache", () => ({ revalidateTag: mocks.revalidateTag, revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  },
}));

import { GET as authorizationServer } from "@/app/.well-known/oauth-authorization-server/route";
import { GET as protectedResource } from "@/app/.well-known/oauth-protected-resource/api/mcp/route";
import * as mcpRoute from "@/app/api/mcp/route";
import { POST as register } from "@/app/oauth/register/route";
import { POST as token } from "@/app/oauth/token/route";
import { listMcpConnections, revokeAllMcpConnections } from "@/lib/mcp-connection";
import { prisma } from "@/lib/prisma";
import { decideMcpAccessAction } from "./actions";
import { EXAMPLE_ARTICLE } from "./lib/example-article";

const routes: Record<string, (request: Request) => Response | Promise<Response>> = {
  "/.well-known/oauth-protected-resource/api/mcp": protectedResource,
  "/.well-known/oauth-authorization-server": authorizationServer,
  "/oauth/register": register,
  "/oauth/token": token,
  "/api/mcp": (request) =>
    mcpRoute[request.method as "GET" | "POST" | "DELETE"]?.(request) ??
    new Response(null, { status: 405 }),
};
async function fetchApp(input: string | URL, init?: RequestInit) {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.origin !== ORIGIN) throw new Error(`Permintaan keluar: ${url}`);
  return (await routes[url.pathname]?.(request)) ?? new Response(null, { status: 404 });
}

function createProvider() {
  let client: ReturnType<OAuthClientProvider["clientInformation"]>;
  let tokens: Awaited<ReturnType<OAuthClientProvider["tokens"]>>;
  let verifier = "";
  const state = {
    authorizationUrl: null as URL | null,
    tokens: () => tokens,
    setTokens: (value: typeof tokens) => {
      tokens = value;
    },
  };
  const provider: OAuthClientProvider = {
    redirectUrl: CALLBACK,
    clientMetadata: { client_name: "Claude", redirect_uris: [CALLBACK] },
    state: () => "state-1",
    clientInformation: () => client,
    saveClientInformation: (value) => {
      client = value;
    },
    tokens: () => tokens,
    saveTokens: (value) => {
      tokens = value;
    },
    redirectToAuthorization: (url) => {
      state.authorizationUrl = url;
    },
    saveCodeVerifier: (value) => {
      verifier = value;
    },
    codeVerifier: () => verifier,
  };
  return { provider, state };
}

/** Admin membuka halaman persetujuan dan menekan salah satu tombolnya. */
async function decide(authorizationUrl: URL, decision: "allow" | "deny") {
  const form = new FormData();
  authorizationUrl.searchParams.forEach((value, name) => form.set(name, value));
  form.set("decision", decision);
  const error = await decideMcpAccessAction(form).then(
    () => null,
    (reason: Error) => reason,
  );
  const target = error?.message.split("NEXT_REDIRECT:")[1];
  if (!target) throw error ?? new Error("Tidak ada pengalihan.");
  return new URL(target, ORIGIN);
}

const newClient = () => new Client({ name: "tes", version: "1.0.0" });
const newTransport = (authProvider: OAuthClientProvider) =>
  new StreamableHTTPClientTransport(new URL(`${ORIGIN}/api/mcp`), { authProvider, fetch: fetchApp });

const runKey = randomUUID().replaceAll("-", "").slice(0, 10);
const slug = `qa-mcp-${runKey}`;
let adminId: number;

describe.skipIf(!databaseUrl)("MCP artikel dengan client resmi", () => {
  const { provider, state } = createProvider();
  let client: Client;

  async function call(name: string, args: Record<string, unknown> = {}) {
    const result = await client.callTool({ name, arguments: args });
    const texts = (result.content as { type: string; text: string }[]).map((part) => part.text);
    return {
      isError: result.isError === true,
      text: texts.join("\n"),
      get data() {
        return JSON.parse(texts[0]!) as Record<string, unknown> & { id: number; version: string };
      },
    };
  }

  beforeAll(async () => {
    const admin = await prisma.user.create({
      data: {
        username: `qa-mcp-${runKey}`,
        email: `qa-mcp-${runKey}@contoh.test`,
        displayName: "Admin QA",
        role: "ADMIN",
      },
      select: { id: true, displayName: true, role: true },
    });
    adminId = admin.id;
    mocks.requireAdmin.mockResolvedValue({ userId: admin.id, sessionId: "qa", user: admin });
  });
  beforeEach(() => mocks.revalidateTag.mockClear());
  afterAll(async () => {
    await client?.close();
    await prisma.article.deleteMany({ where: { slug: { startsWith: slug } } });
    await prisma.articleTag.deleteMany({ where: { slug: { contains: runKey } } });
    await prisma.adminAuditLog.deleteMany({ where: { actorId: adminId } });
    await prisma.user.delete({ where: { id: adminId } });
    await prisma.$disconnect();
  });

  it("menolak tanpa token dan menunjukkan alamat metadata", async () => {
    for (const method of ["GET", "POST", "DELETE"]) {
      const response = await fetchApp(`${ORIGIN}/api/mcp`, { method });
      expect(response.status).toBe(401);
      expect(response.headers.get("www-authenticate")).toContain(
        `resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/api/mcp"`,
      );
    }
  });

  it("menghubungkan agen setelah admin mengizinkan", async () => {
    const transport = newTransport(provider);
    await expect(newClient().connect(transport)).rejects.toThrow(UnauthorizedError);
    const url = state.authorizationUrl!;
    expect(url.origin + url.pathname).toBe(`${ORIGIN}/oauth/authorize`);

    const denied = await decide(url, "deny");
    expect(denied.searchParams.get("error")).toBe("access_denied");
    expect(await listMcpConnections(adminId)).toEqual([]);

    const callback = await decide(url, "allow");
    expect(callback.origin + callback.pathname).toBe(CALLBACK);
    expect(callback.searchParams.get("state")).toBe("state-1");
    await transport.finishAuth(callback.searchParams);
    await expect(transport.finishAuth(callback.searchParams)).rejects.toThrow();

    client = newClient();
    await client.connect(newTransport(provider));
    expect(client.getInstructions()).toContain("get_writing_guide");
    expect(await listMcpConnections(adminId)).toMatchObject([
      { clientName: "Claude", destination: "claude.ai" },
    ]);
  });

  it("menawarkan sembilan tool dengan penanda yang benar", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).toSorted()).toEqual([
      "archive_article",
      "create_draft",
      "create_image_upload",
      "delete_draft",
      "get_article",
      "get_writing_guide",
      "list_articles",
      "publish_article",
      "update_draft",
    ]);
    const destructive = tools.filter((tool) => tool.annotations?.destructiveHint);
    expect(destructive.map((tool) => tool.name).toSorted()).toEqual([
      "archive_article",
      "delete_draft",
    ]);
  });

  it("memperbarui token yang kedaluwarsa tanpa izin ulang", async () => {
    const before = state.tokens()!;
    state.setTokens({ ...before, access_token: "nfa_kedaluwarsa" });
    expect((await call("list_articles")).isError).toBe(false);
    expect(state.tokens()!.refresh_token).not.toBe(before.refresh_token);
  });

  it("panduan memuat kategori dan status halaman publik", async () => {
    const guide = await call("get_writing_guide");
    expect(guide.text).toContain("# Panduan menulis artikel Nihongofy");
    expect(guide.text).toContain("sedang dimatikan");
    expect(guide.text).not.toContain("/kotoba:");
  });

  it("menolak draf yang salah dengan pesan per blok", async () => {
    const invalid = await call("create_draft", {
      ...EXAMPLE_ARTICLE,
      slug,
      blocks: [{ type: "paragraph", text: "" }],
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.text).toContain("Blok 1 (paragraf), text:");

    const missingImage = await call("create_draft", {
      ...EXAMPLE_ARTICLE,
      slug,
      coverImage: "https://assets.test/belum-ada.webp",
    });
    expect(missingImage.text).toContain("coverImage: gambar ini belum terunggah.");
    expect(await prisma.article.count({ where: { slug } })).toBe(0);
  });

  it("menjalankan siklus draf, terbit, revisi, konflik, lalu arsip", async () => {
    const tag = `Tag ${runKey}`;
    const created = await call("create_draft", { ...EXAMPLE_ARTICLE, slug, tags: [tag] });
    expect(created.isError, created.text).toBe(false);
    const { id, version } = created.data;
    expect(created.data).toMatchObject({ status: "DRAFT", editUrl: `${ORIGIN}/admin/article/${id}` });
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
    expect((await call("create_draft", { ...EXAMPLE_ARTICLE, slug })).text).toContain("Slug sudah dipakai");

    // Penulisan tag yang berbeda memakai label yang sudah ada.
    const updated = await call("update_draft", {
      id,
      version,
      title: "Judul baru",
      tags: [tag.toLowerCase()],
    });
    expect(updated.isError, updated.text).toBe(false);
    const read = (await call("get_article", { id })).data;
    expect(read.article).toMatchObject({ title: "Judul baru", tags: [tag] });
    expect((read.article as { blocks: unknown }).blocks).toEqual(EXAMPLE_ARTICLE.blocks);

    // Suntingan memakai versi lama ditolak dan tidak mengubah apa pun.
    const stale = await call("update_draft", { id, version, title: "Menimpa" });
    expect(stale.text).toContain("sudah berubah");
    expect((await call("publish_article", { id, version })).isError).toBe(true);

    const published = await call("publish_article", { id, version: read.version });
    expect(published.isError, published.text).toBe(false);
    expect(published.data.status).toBe("PUBLISHED");
    expect(published.text).toContain("dimatikan untuk umum");
    expect(mocks.revalidateTag.mock.calls.length).toBeGreaterThan(0);
    for (const [, profile] of mocks.revalidateTag.mock.calls) expect(profile).toEqual({ expire: 0 });

    // Revisi artikel terbit tidak menyentuh versi publiknya.
    mocks.revalidateTag.mockClear();
    const revision = await call("update_draft", {
      id,
      version: published.data.version,
      title: "Judul revisi",
    });
    expect(revision.data).toMatchObject({ status: "PUBLISHED", hasUnpublishedRevision: true });
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
    const live = await prisma.article.findUniqueOrThrow({ where: { id }, select: { title: true } });
    expect(live.title).toBe("Judul baru");
    const renamed = await call("update_draft", {
      id,
      version: revision.data.version,
      slug: `${slug}-lain`,
    });
    expect(renamed.text).toContain("tidak dapat diubah");

    mocks.features.article = true;
    const republished = await call("publish_article", { id, version: revision.data.version });
    expect(republished.isError, republished.text).toBe(false);
    expect(republished.text).toContain(`Alamat publik: ${ORIGIN}/article/${slug}`);
    expect(
      (await call("publish_article", { id, version: republished.data.version })).text,
    ).toContain("sudah terbit");

    // Pernah terbit: hanya boleh diarsipkan.
    const refused = await call("delete_draft", { id, version: republished.data.version });
    expect(refused.text).toContain("harus diarsipkan");
    expect((await call("archive_article", { id })).data.status).toBe("ARCHIVED");

    const log = await prisma.adminAuditLog.findMany({
      where: { actorId: adminId, targetType: "article" },
      select: { action: true, summary: true },
    });
    expect(log.map((entry) => entry.action)).toContain("article.publish");
    for (const entry of log) expect(entry.summary).toContain("Lewat MCP (Claude).");
  });

  it("menghapus draf yang belum pernah terbit", async () => {
    const created = await call("create_draft", { ...EXAMPLE_ARTICLE, slug: `${slug}-hapus` });
    const { id, version } = created.data;
    expect((await call("delete_draft", { id, version: "0".repeat(16) })).isError).toBe(true);
    expect((await call("delete_draft", { id, version })).isError).toBe(false);
    expect((await call("get_article", { id })).text).toContain("tidak ditemukan");
  });

  it("memberi alamat unggah gambar dan menolak tipe atau ukuran di luar batas", async () => {
    const upload = await call("create_image_upload", { contentType: "image/webp", byteLength: 1000 });
    expect(upload.data).toMatchObject({
      method: "PUT",
      headers: { "Content-Type": "image/webp" },
      publicUrl: "https://assets.test/jlpt-exam/articles/a.webp",
    });
    for (const args of [
      { contentType: "image/svg+xml", byteLength: 10 },
      { contentType: "image/png", byteLength: 6 * 1024 * 1024 },
    ])
      expect((await call("create_image_upload", args)).isError).toBe(true);
  });

  it("menahan agen yang menulis terlalu sering", async () => {
    mocks.limitByRedis.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 120 });
    const limited = await call("create_draft", { ...EXAMPLE_ARTICLE, slug: `${slug}-batas` });
    expect(limited.text).toContain("Terlalu banyak permintaan");
  });

  it("menutup akses begitu role admin dicabut atau koneksi diputus", async () => {
    const authorized = () =>
      fetchApp(`${ORIGIN}/api/mcp`, {
        method: "POST",
        headers: { Authorization: `Bearer ${state.tokens()!.access_token}` },
      }).then((response) => response.status);
    expect(await authorized()).not.toBe(401);
    await prisma.user.update({ where: { id: adminId }, data: { role: "USER" } });
    expect(await authorized()).toBe(401);
    await prisma.user.update({ where: { id: adminId }, data: { role: "ADMIN" } });
    expect(await authorized()).not.toBe(401);
    await revokeAllMcpConnections(adminId);
    expect(await authorized()).toBe(401);
  });
});
