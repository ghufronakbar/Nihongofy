import "server-only";

import {
  createMcpHandler,
  McpServer,
  type CallToolResult,
  type McpRequestContext,
} from "@modelcontextprotocol/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { CACHE_TAGS } from "@/constants/cache-key";
import { MCP_IMAGE_UPLOAD_RATE_LIMITS, MCP_WRITE_RATE_LIMITS } from "@/constants/mcp";
import {
  ARTICLE_IMAGE_CONTENT_TYPE_LIST,
  ARTICLE_IMAGE_MAX_FILE_SIZE_BYTES,
} from "@/constants/storage";
import {
  AdminArticleStatusSchema,
  CreateArticleSchema,
  type CreateArticleInput,
} from "@/features/admin/article/schemas";
import {
  createArticle,
  deleteArticle,
  setArticleStatus,
  updateArticle,
  type ArticleWriteResult,
  type ArticleWriter,
} from "@/features/admin/article/service";
import {
  articleVersion,
  articleWorkingCopySelect,
  toArticleWorkingCopy,
} from "@/features/admin/article/working-copy";
import { slugifyArticleValue } from "@/features/article/lib/body-text";
import { getFeatures } from "@/lib/app-config";
import { prisma } from "@/lib/prisma";
import {
  ARTICLE_IMAGE_UPLOAD_URL_TTL_SECONDS,
  createArticleImageUpload,
  isMissingArticleImage,
} from "@/lib/r2";
import { formatRetryAfter } from "@/lib/rate-limit";
import { limitByRedis } from "@/lib/redis-rate-limit";
import { reportServerError } from "@/lib/server-logger";
import {
  findArticleProblems,
  findPublishBlockers,
  formatIssues,
  McpArticlePatchSchema,
  McpCreateArticleSchema,
  toolInput,
  withCreateDefaults,
  type McpArticle,
} from "./lib/article-input";
import { buildWritingGuide, SERVER_INSTRUCTIONS } from "./lib/guide";
import { MCP_ISSUER, type McpAuthExtra } from "./oauth";

const LIST_PAGE_SIZE = 50;

const articleId = z.number().int().positive().describe("id artikel dari list_articles.");
const version = z
  .string()
  .regex(/^[0-9a-f]{16}$/, "ambil dari hasil get_article, create_draft, atau update_draft terakhir.")
  .describe("version dari hasil baca atau simpan terakhir, supaya suntingan orang lain tidak tertimpa.");

const ListInput = z.strictObject({
  status: AdminArticleStatusSchema.optional().describe("Saring menurut status."),
  query: z.string().trim().max(120).optional().describe("Kata pada judul, slug, atau kategori."),
  offset: z.number().int().min(0).optional().describe("Lewati sejumlah artikel, untuk halaman berikutnya."),
});
const GetInput = z.strictObject({ id: articleId });
const UpdateInput = McpArticlePatchSchema.extend({ id: articleId, version });
const VersionedInput = z.strictObject({ id: articleId, version });
const UploadInput = z.strictObject({
  contentType: z.enum(ARTICLE_IMAGE_CONTENT_TYPE_LIST).describe("Tipe file gambar."),
  byteLength: z
    .number()
    .int()
    .positive()
    .max(ARTICLE_IMAGE_MAX_FILE_SIZE_BYTES)
    .describe("Ukuran file persis dalam byte. Unggahan dengan ukuran lain ditolak."),
});

const READ_ONLY = { readOnlyHint: true, openWorldHint: false };
const WRITE = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

function reply(data: Record<string, unknown>): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}
function refuse(message: string): CallToolResult {
  return { isError: true, content: [{ type: "text", text: message }] };
}
const refuseAll = (title: string, problems: string[]) =>
  refuse(`${title}\n- ${problems.join("\n- ")}`);

const editUrl = (id: number) => `${MCP_ISSUER}/admin/article/${id}`;
const publicUrl = (slug: string) => `${MCP_ISSUER}/article/${slug}`;

/** `status` dilepas: di MCP status hanya berubah lewat tool terbitkan dan arsipkan. */
function toMcpArticle(values: CreateArticleInput): McpArticle {
  const { bodyJson, status, ...article } = values;
  void status;
  return { ...article, blocks: JSON.parse(bodyJson) as McpArticle["blocks"] };
}
function toArticleInput(
  { blocks, ...article }: McpArticle,
  status: CreateArticleInput["status"],
): CreateArticleInput {
  return { ...article, bodyJson: JSON.stringify(blocks), status };
}

async function readArticle(id: number) {
  const row = await prisma.article.findUnique({
    where: { id },
    select: articleWorkingCopySelect,
  });
  if (!row) return null;
  const { values, hasDraft } = toArticleWorkingCopy(row);
  return { row, article: toMcpArticle(values), hasDraft, version: articleVersion(row) };
}

/** Hanya membatalkan cache bila yang dilihat pembaca berubah; menyimpan draf tidak. */
function revalidatePublicArticle(result: ArticleWriteResult) {
  if (!result.ok || !result.publicChanged) return;
  revalidateTag(CACHE_TAGS.articleList, { expire: 0 });
  revalidateTag(CACHE_TAGS.articleFacets, { expire: 0 });
  for (const slug of new Set(result.slugs))
    revalidateTag(CACHE_TAGS.articleDetail(slug), { expire: 0 });
}

/**
 * Label yang sudah dipakai menang atas ejaan agen: menyimpan tag menulis ulang
 * labelnya untuk semua artikel, dan kategori dikelompokkan menurut slug.
 */
async function withKnownLabels(article: McpArticle): Promise<McpArticle> {
  const [tags, category] = await Promise.all([
    prisma.articleTag.findMany({
      where: { slug: { in: article.tags.map(slugifyArticleValue) } },
      select: { slug: true, label: true },
    }),
    prisma.article.findFirst({
      where: { categorySlug: slugifyArticleValue(article.category) },
      orderBy: { id: "asc" },
      select: { category: true },
    }),
  ]);
  const labels = new Map(tags.map((tag) => [tag.slug, tag.label]));
  return {
    ...article,
    category: category?.category ?? article.category,
    tags: article.tags.map((tag) => labels.get(slugifyArticleValue(tag)) ?? tag),
  };
}

async function findMissingImages(article: McpArticle) {
  const images = [
    { location: "coverImage", url: article.coverImage },
    ...article.blocks.flatMap((block, index) =>
      block.type === "image" ? [{ location: `Blok ${index + 1} (gambar), src`, url: block.src }] : [],
    ),
  ];
  const missing = await Promise.all(images.map((image) => isMissingArticleImage(image.url)));
  return images.flatMap((image, index) =>
    missing[index]
      ? [`${image.location}: gambar ini belum terunggah. Jalankan PUT ke uploadUrl dulu.`]
      : [],
  );
}

/** Semua pemeriksaan sebelum menulis; hasilnya siap diberikan ke service artikel. */
async function prepareArticle(
  article: McpArticle,
  status: CreateArticleInput["status"],
): Promise<{ ok: true; data: CreateArticleInput } | { ok: false; problems: string[] }> {
  const problems = [...findArticleProblems(article), ...(await findMissingImages(article))];
  if (status === "PUBLISHED") problems.push(...findPublishBlockers(article));
  if (problems.length > 0) return { ok: false, problems };
  const parsed = CreateArticleSchema.safeParse(toArticleInput(await withKnownLabels(article), status));
  return parsed.success
    ? { ok: true, data: parsed.data }
    : { ok: false, problems: formatIssues(parsed.error.issues, article) };
}

async function rateLimitMessage(
  scope: string,
  userId: number,
  limits: typeof MCP_WRITE_RATE_LIMITS | typeof MCP_IMAGE_UPLOAD_RATE_LIMITS,
) {
  const limit = await limitByRedis(scope, userId, limits);
  return limit.allowed
    ? null
    : `Terlalu banyak permintaan. Coba lagi dalam ${formatRetryAfter(limit.retryAfterSeconds)}.`;
}

async function savedReply(result: ArticleWriteResult, message: string): Promise<CallToolResult> {
  if (!result.ok) return refuse(result.message);
  revalidatePublicArticle(result);
  const saved = await readArticle(result.id);
  if (!saved) return refuse("Artikel tersimpan, tetapi tidak dapat dibaca ulang. Panggil get_article.");
  const blockers = findPublishBlockers(saved.article);
  return reply({
    message,
    id: result.id,
    slug: saved.article.slug,
    status: saved.row.status,
    hasUnpublishedRevision: saved.hasDraft,
    version: saved.version,
    editUrl: editUrl(result.id),
    ...(blockers.length > 0 ? { notReadyToPublish: blockers } : {}),
  });
}

/** Halaman yang modulnya sedang aktif, supaya artikel tidak menautkan halaman 404. */
async function buildGuide() {
  const [features, categories, tags] = await Promise.all([
    getFeatures(),
    prisma.article.findMany({
      distinct: ["categorySlug"],
      orderBy: { category: "asc" },
      select: { category: true },
    }),
    prisma.articleTag.findMany({ orderBy: { label: "asc" }, select: { label: true } }),
  ]);
  const links = [
    { path: "/test-package", label: "Mock test JLPT N5 sampai N1", on: features.testPackage },
    { path: "/exercises", label: "Latihan cepat dengan umpan balik langsung", on: features.practice },
    { path: "/kana/hiragana", label: "Belajar hiragana", on: features.kana },
    { path: "/kana/katakana", label: "Belajar katakana", on: features.kana },
    { path: "/kotoba", label: "Tebak Kotoba, kosakata per bab Minna no Nihongo", on: features.kotoba },
    { path: "/flashcard", label: "Flashcard kosakata N5 sampai N1", on: features.flashcard },
    { path: "/bunpou", label: "Kumpulan pola tata bahasa per level", on: features.bunpou },
    { path: "/jlpt-meter", label: "Tes perkiraan level JLPT", on: true },
    { path: "/gentsuki", label: "Belajar ujian SIM gentsuki", on: true },
  ];
  return buildWritingGuide({
    categories: categories.map((row) => row.category),
    tags: tags.map((row) => row.label),
    links: links.filter((link) => link.on),
    articlePublic: features.article,
  });
}

function buildServer({ authInfo }: McpRequestContext) {
  const { actor, clientName } = authInfo?.extra as McpAuthExtra;
  const writer: ArticleWriter = { actor, via: clientName };
  const userId = actor.user.id;

  const server = new McpServer(
    { name: "nihongofy-artikel", title: "Nihongofy Artikel", version: "1.0.0" },
    { instructions: SERVER_INSTRUCTIONS, capabilities: { tools: { listChanged: false } } },
  );

  server.registerTool(
    "get_writing_guide",
    {
      title: "Panduan penulisan",
      description:
        "Format blok, aturan bahasa Jepang, gaya tulisan, kategori dan tag yang sudah dipakai, serta satu contoh artikel lengkap. Baca sekali sebelum menulis atau mengubah artikel.",
      annotations: READ_ONLY,
    },
    async () => ({ content: [{ type: "text", text: await buildGuide() }] }),
  );

  server.registerTool(
    "list_articles",
    {
      title: "Daftar artikel",
      description: `Semua artikel termasuk draf dan arsip, yang terakhir diubah lebih dulu, ${LIST_PAGE_SIZE} per halaman. Tidak memuat isi artikelnya.`,
      inputSchema: toolInput(ListInput),
      annotations: READ_ONLY,
    },
    async ({ status, query, offset = 0 }) => {
      const where = {
        ...(status ? { status } : {}),
        ...(query
          ? {
              OR: (["title", "slug", "category"] as const).map((field) => ({
                [field]: { contains: query, mode: "insensitive" as const },
              })),
            }
          : {}),
      };
      const [total, rows] = await Promise.all([
        prisma.article.count({ where }),
        prisma.article.findMany({
          where,
          orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
          skip: offset,
          take: LIST_PAGE_SIZE,
          select: {
            id: true,
            slug: true,
            title: true,
            excerpt: true,
            status: true,
            category: true,
            readingLevel: true,
            publishedAt: true,
            updatedAt: true,
            viewCount: true,
            tagLinks: { select: { tag: { select: { label: true } } } },
          },
        }),
      ]);
      const next = offset + rows.length;
      return reply({
        total,
        articles: rows.map(({ tagLinks, ...row }) => ({
          ...row,
          tags: tagLinks.map((link) => link.tag.label),
        })),
        ...(next < total ? { nextOffset: next } : {}),
      });
    },
  );

  server.registerTool(
    "get_article",
    {
      title: "Baca artikel",
      description:
        "Isi lengkap satu artikel dan version-nya. Bila artikel terbit punya revisi yang belum diterbitkan, yang dikembalikan adalah revisi itu.",
      inputSchema: toolInput(GetInput),
      annotations: READ_ONLY,
    },
    async ({ id }) => {
      const found = await readArticle(id);
      if (!found) return refuse("Artikel tidak ditemukan. Periksa id di list_articles.");
      return reply({
        id,
        status: found.row.status,
        hasUnpublishedRevision: found.hasDraft,
        version: found.version,
        publishedAt: found.row.publishedAt,
        editUrl: editUrl(id),
        ...(found.row.status === "PUBLISHED" ? { publicUrl: publicUrl(found.row.slug) } : {}),
        article: found.article,
      });
    },
  );

  server.registerTool(
    "create_draft",
    {
      title: "Buat draf",
      description:
        "Menyimpan artikel baru sebagai draf. Belum terlihat pembaca sampai publish_article dijalankan.",
      inputSchema: toolInput(McpCreateArticleSchema),
      annotations: WRITE,
    },
    async (input) => {
      const limited = await rateLimitMessage("mcp-article-write", userId, MCP_WRITE_RATE_LIMITS);
      if (limited) return refuse(limited);
      const prepared = await prepareArticle(withCreateDefaults(input), "DRAFT");
      if (!prepared.ok) return refuseAll("Draf belum disimpan. Perbaiki dulu:", prepared.problems);
      return savedReply(
        await createArticle(writer, prepared.data),
        "Draf tersimpan. Tunjukkan editUrl ke pengguna untuk diperiksa.",
      );
    },
  );

  server.registerTool(
    "update_draft",
    {
      title: "Ubah artikel",
      description:
        "Mengubah kolom yang dikirim saja; kolom lain tetap. blocks diganti seluruhnya, jadi kirim semua bloknya. Untuk artikel yang sudah terbit, perubahan disimpan sebagai revisi dan pembaca tetap melihat versi lama sampai publish_article dijalankan.",
      inputSchema: toolInput(UpdateInput),
      annotations: WRITE,
    },
    async ({ id, version: expectedVersion, ...patch }) => {
      const limited = await rateLimitMessage("mcp-article-write", userId, MCP_WRITE_RATE_LIMITS);
      if (limited) return refuse(limited);
      if (Object.keys(patch).length === 0) return refuse("Tidak ada kolom yang diubah.");
      const current = await readArticle(id);
      if (!current) return refuse("Artikel tidak ditemukan. Periksa id di list_articles.");
      const published = current.row.status === "PUBLISHED";
      const prepared = await prepareArticle(
        { ...current.article, ...patch },
        published ? "DRAFT" : current.row.status,
      );
      if (!prepared.ok)
        return refuseAll("Perubahan belum disimpan. Perbaiki dulu:", prepared.problems);
      return savedReply(
        await updateArticle(writer, id, prepared.data, { expectedVersion }),
        published
          ? "Revisi tersimpan. Pembaca masih melihat versi lama sampai publish_article dijalankan."
          : "Perubahan tersimpan.",
      );
    },
  );

  server.registerTool(
    "publish_article",
    {
      title: "Terbitkan artikel",
      description:
        "Menerbitkan draf, revisi, atau artikel arsip sehingga dapat dibaca umum. Jalankan hanya bila pengguna meminta artikel ini diterbitkan. Slug tidak dapat diubah setelahnya.",
      inputSchema: toolInput(VersionedInput),
      annotations: { ...WRITE, openWorldHint: true },
    },
    async ({ id, version: expectedVersion }) => {
      const limited = await rateLimitMessage("mcp-article-write", userId, MCP_WRITE_RATE_LIMITS);
      if (limited) return refuse(limited);
      const current = await readArticle(id);
      if (!current) return refuse("Artikel tidak ditemukan. Periksa id di list_articles.");
      if (current.row.status === "PUBLISHED" && !current.hasDraft)
        return refuse("Artikel ini sudah terbit dan tidak punya revisi baru.");
      const prepared = await prepareArticle(current.article, "PUBLISHED");
      if (!prepared.ok) return refuseAll("Artikel belum bisa terbit:", prepared.problems);
      const result = await updateArticle(writer, id, prepared.data, { expectedVersion });
      if (!result.ok) return refuse(result.message);
      const { article: articlePublic } = await getFeatures();
      const response = await savedReply(
        result,
        articlePublic
          ? "Artikel terbit."
          : "Artikel tersimpan sebagai terbit, tetapi halaman artikel sedang dimatikan untuk umum. Pengunjung belum bisa membukanya.",
      );
      return articlePublic && !response.isError
        ? {
            content: [
              ...response.content,
              { type: "text", text: `Alamat publik: ${publicUrl(prepared.data.slug)}` },
            ],
          }
        : response;
    },
  );

  server.registerTool(
    "archive_article",
    {
      title: "Arsipkan artikel",
      description:
        "Menarik artikel dari situs tanpa menghapus isi, komentar, dan jumlah pembacanya. Jalankan hanya bila pengguna memintanya. Terbitkan lagi dengan publish_article.",
      inputSchema: toolInput(GetInput),
      annotations: { ...WRITE, destructiveHint: true },
    },
    async ({ id }) => {
      const limited = await rateLimitMessage("mcp-article-write", userId, MCP_WRITE_RATE_LIMITS);
      if (limited) return refuse(limited);
      return savedReply(await setArticleStatus(writer, id, "ARCHIVED"), "Artikel diarsipkan.");
    },
  );

  server.registerTool(
    "delete_draft",
    {
      title: "Hapus draf",
      description:
        "Menghapus permanen draf yang belum pernah terbit dan tanpa komentar. Tidak dapat dibatalkan, jadi jalankan hanya bila pengguna meminta draf ini dihapus. Artikel yang pernah terbit harus diarsipkan.",
      inputSchema: toolInput(VersionedInput),
      annotations: { ...WRITE, destructiveHint: true },
    },
    async ({ id, version: expectedVersion }) => {
      const limited = await rateLimitMessage("mcp-article-write", userId, MCP_WRITE_RATE_LIMITS);
      if (limited) return refuse(limited);
      const result = await deleteArticle(writer, id, { expectedVersion });
      return result.ok
        ? reply({ message: "Draf dihapus permanen.", id, slug: result.slugs[0] })
        : refuse(result.message);
    },
  );

  server.registerTool(
    "create_image_upload",
    {
      title: "Unggah gambar",
      description:
        "Meminta alamat unggah untuk satu gambar artikel. Kirim filenya dengan PUT ke uploadUrl, lalu pakai publicUrl di coverImage atau blok image. Satu alamat untuk satu file.",
      inputSchema: toolInput(UploadInput),
      annotations: WRITE,
    },
    async ({ contentType, byteLength }) => {
      const limited = await rateLimitMessage(
        "mcp-article-image",
        userId,
        MCP_IMAGE_UPLOAD_RATE_LIMITS,
      );
      if (limited) return refuse(limited);
      const upload = await createArticleImageUpload({ contentType, byteLength });
      return reply({
        method: "PUT",
        uploadUrl: upload.uploadUrl,
        headers: { "Content-Type": contentType },
        publicUrl: upload.url,
        expiresInSeconds: ARTICLE_IMAGE_UPLOAD_URL_TTL_SECONDS,
        command: `curl -fsS -X PUT -H "Content-Type: ${contentType}" --data-binary @NAMA_FILE "${upload.uploadUrl}"`,
      });
    },
  );

  return server;
}

const handler = createMcpHandler(buildServer, {
  // Tidak ada yang perlu dilanggan, dan stream terbuka memakan durasi function.
  maxSubscriptions: 0,
  onerror: (error) => reportServerError("mcp.request.failed", error),
});

/**
 * Respons ditunggu sampai selesai, bukan diteruskan sebagai stream. Next hanya
 * menjalankan `revalidateTag` yang dipanggil sebelum Route Handler kembali,
 * sedangkan SDK dapat mengembalikan stream sebelum tool-nya selesai.
 */
export async function serveMcpRequest(
  request: Request,
  authInfo: NonNullable<McpRequestContext["authInfo"]>,
) {
  const response = await handler.fetch(request, { authInfo });
  return new Response(response.body ? await response.arrayBuffer() : null, {
    status: response.status,
    headers: response.headers,
  });
}
