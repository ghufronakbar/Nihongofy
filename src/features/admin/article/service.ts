import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ArticleBodySchema, blockHasJapanese } from "@/features/article/schemas";
import { articleBodyToPlainText, slugifyArticleValue } from "@/features/article/lib/body-text";
import { recordAdminActionTx, type AdminActor } from "../audit";
import type { AdminArticleStatus, CreateArticleInput } from "./schemas";
import { articleVersion, articleWorkingCopySelect } from "./working-copy";

// Aturan simpan, terbit, arsip, dan hapus artikel, dipakai Server Action admin
// dan MCP. Modul ini tidak memeriksa hak akses dan tidak menyentuh cache:
// pemanggil wajib sudah memastikan pelakunya admin, lalu membatalkan cache
// `slugs` dengan cara yang berlaku di tempatnya (`updateTag` di Server Action,
// `revalidateTag` di Route Handler).

export type ArticleWriter = {
  actor: AdminActor;
  /** Nama agen bila perubahan datang lewat MCP; ikut tertulis di audit. */
  via?: string;
};

export type ArticleWriteFailure = {
  ok: false;
  reason: "not_found" | "conflict" | "slug_locked" | "slug_taken" | "not_deletable";
  message: string;
};

export type ArticleWriteResult =
  | { ok: true; id: number; slugs: string[]; publicChanged: boolean }
  | ArticleWriteFailure;

const NOT_FOUND: ArticleWriteFailure = {
  ok: false,
  reason: "not_found",
  message: "Artikel tidak ditemukan.",
};
const SLUG_TAKEN: ArticleWriteFailure = {
  ok: false,
  reason: "slug_taken",
  message: "Slug sudah dipakai artikel lain.",
};

function isUniqueError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function auditSummary(writer: ArticleWriter, summary: string) {
  return writer.via ? `${summary} Lewat MCP (${writer.via}).` : summary;
}

async function lockArticle(tx: Prisma.TransactionClient, id: number) {
  await tx.$queryRaw`SELECT id FROM "Article" WHERE id = ${id} FOR UPDATE`;
}

async function syncTags(tx: Prisma.TransactionClient, articleId: number, labels: string[]) {
  const unique = new Map(labels.map((label) => [slugifyArticleValue(label), label]));
  await tx.articleTagLink.deleteMany({ where: { articleId } });
  for (const [slug, label] of unique) {
    const tag = await tx.articleTag.upsert({
      where: { slug },
      update: { label },
      create: { slug, label },
      select: { id: true },
    });
    await tx.articleTagLink.create({ data: { articleId, tagId: tag.id } });
  }
}

function contentFields(data: CreateArticleInput) {
  const body = ArticleBodySchema.parse(JSON.parse(data.bodyJson));
  return {
    slug: data.slug,
    title: data.title,
    excerpt: data.excerpt,
    titleJa: data.titleJa || null,
    excerptJa: data.excerptJa || null,
    readingLevel: data.readingLevel || null,
    hasJapanese: Boolean(
      data.titleJa && data.excerptJa && data.readingLevel && body.every(blockHasJapanese),
    ),
    body,
    bodyText: articleBodyToPlainText(body),
    glossary: data.glossary,
    coverImage: data.coverImage,
    coverAlt: data.coverAlt,
    coverCredit: data.coverCredit || null,
    coverCreditUrl: data.coverCreditUrl || null,
    authorName: data.authorName,
    authorRole: data.authorRole || null,
    category: data.category,
    categorySlug: slugifyArticleValue(data.category),
    readTime: data.readTime,
    isFeatured: data.isFeatured,
    discussionEnabled: data.discussionEnabled,
    status: data.status,
  };
}

export async function createArticle(
  writer: ArticleWriter,
  data: CreateArticleInput,
): Promise<ArticleWriteResult> {
  try {
    const id = await prisma.$transaction(async (tx) => {
      const row = await tx.article.create({
        data: {
          ...contentFields(data),
          publishedAt: data.status === "PUBLISHED" ? new Date() : null,
        },
        select: { id: true },
      });
      await syncTags(tx, row.id, data.tags);
      await recordAdminActionTx(tx, {
        actor: writer.actor,
        action: "article.create",
        targetType: "article",
        targetId: row.id,
        summary: auditSummary(writer, `Membuat artikel ${data.slug} (${data.status}).`),
      });
      return row.id;
    });
    return { ok: true, id, slugs: [data.slug], publicChanged: data.status === "PUBLISHED" };
  } catch (error) {
    if (isUniqueError(error)) return SLUG_TAKEN;
    throw error;
  }
}

/**
 * Artikel terbit yang disimpan sebagai DRAFT hanya menulis snapshot privat;
 * versi publiknya baru berganti saat disimpan sebagai PUBLISHED.
 * `expectedVersion` menolak simpanan yang tidak berangkat dari versi terkini.
 */
export async function updateArticle(
  writer: ArticleWriter,
  id: number,
  data: CreateArticleInput,
  { expectedVersion }: { expectedVersion?: string } = {},
): Promise<ArticleWriteResult> {
  try {
    return await prisma.$transaction(async (tx): Promise<ArticleWriteResult> => {
      await lockArticle(tx, id);
      const current = await tx.article.findUnique({
        where: { id },
        select: articleWorkingCopySelect,
      });
      if (!current) return NOT_FOUND;
      if (expectedVersion !== undefined && articleVersion(current) !== expectedVersion)
        return {
          ok: false,
          reason: "conflict",
          message: "Artikel sudah berubah sejak terakhir dibaca. Baca ulang, lalu ulangi perubahannya.",
        };
      if (current.publishedAt && current.slug !== data.slug)
        return {
          ok: false,
          reason: "slug_locked",
          message:
            "Slug artikel yang pernah terbit tidak dapat diubah agar tautan pembaca tetap berlaku.",
        };
      const savePrivateDraft = current.status === "PUBLISHED" && data.status === "DRAFT";
      await tx.article.update({
        where: { id },
        data: savePrivateDraft
          ? { draft: data }
          : {
              ...contentFields(data),
              draft: Prisma.DbNull,
              publishedAt:
                data.status === "PUBLISHED"
                  ? (current.publishedAt ?? new Date())
                  : current.publishedAt,
            },
      });
      if (!savePrivateDraft) await syncTags(tx, id, data.tags);
      const [action, summary] = savePrivateDraft
        ? ["article.draft", `Menyimpan draf privat ${data.slug}.`]
        : data.status === "PUBLISHED"
          ? ["article.publish", `Menerbitkan artikel ${data.slug}.`]
          : ["article.update", `Menyunting artikel ${data.slug}.`];
      await recordAdminActionTx(tx, {
        actor: writer.actor,
        action,
        targetType: "article",
        targetId: id,
        summary: auditSummary(writer, summary),
      });
      return {
        ok: true,
        id,
        slugs: [current.slug, data.slug],
        publicChanged:
          !savePrivateDraft && (current.status === "PUBLISHED" || data.status === "PUBLISHED"),
      };
    });
  } catch (error) {
    if (isUniqueError(error)) return SLUG_TAKEN;
    throw error;
  }
}

/** Terbit tidak lewat sini: penerbitan harus melewati `updateArticle` yang isinya tervalidasi. */
export async function setArticleStatus(
  writer: ArticleWriter,
  id: number,
  status: Exclude<AdminArticleStatus, "PUBLISHED">,
): Promise<ArticleWriteResult> {
  return prisma.$transaction(async (tx): Promise<ArticleWriteResult> => {
    await lockArticle(tx, id);
    const current = await tx.article.findUnique({
      where: { id },
      select: { slug: true, status: true },
    });
    if (!current) return NOT_FOUND;
    await tx.article.update({ where: { id }, data: { status } });
    await recordAdminActionTx(tx, {
      actor: writer.actor,
      action: "article.status",
      targetType: "article",
      targetId: id,
      summary: auditSummary(writer, `Mengubah ${current.slug} menjadi ${status}.`),
    });
    return {
      ok: true,
      id,
      slugs: [current.slug],
      publicChanged: current.status === "PUBLISHED",
    };
  });
}

/** Hapus permanen hanya untuk draf yang belum pernah terbit dan tanpa komentar. */
export async function deleteArticle(
  writer: ArticleWriter,
  id: number,
  { expectedVersion }: { expectedVersion?: string } = {},
): Promise<ArticleWriteResult> {
  return prisma.$transaction(async (tx): Promise<ArticleWriteResult> => {
    await lockArticle(tx, id);
    const current = await tx.article.findUnique({
      where: { id },
      select: { ...articleWorkingCopySelect, _count: { select: { comments: true } } },
    });
    if (!current) return NOT_FOUND;
    if (current.publishedAt || current._count.comments)
      return {
        ok: false,
        reason: "not_deletable",
        message: "Artikel yang pernah terbit atau memiliki diskusi harus diarsipkan.",
      };
    if (expectedVersion !== undefined && articleVersion(current) !== expectedVersion)
      return {
        ok: false,
        reason: "conflict",
        message: "Artikel sudah berubah sejak terakhir dibaca. Baca ulang sebelum menghapusnya.",
      };
    await tx.article.delete({ where: { id } });
    await recordAdminActionTx(tx, {
      actor: writer.actor,
      action: "article.delete",
      targetType: "article",
      targetId: id,
      summary: auditSummary(writer, `Menghapus draf ${current.slug}.`),
    });
    return { ok: true, id, slugs: [current.slug], publicChanged: false };
  });
}
