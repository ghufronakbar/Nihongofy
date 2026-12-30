import "server-only";

import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { ArticleBodySchema, ArticleGlossarySchema } from "@/features/article/schemas";
import { CreateArticleSchema, type CreateArticleInput } from "./schemas";

export const articleWorkingCopySelect = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  titleJa: true,
  excerptJa: true,
  readingLevel: true,
  body: true,
  glossary: true,
  draft: true,
  discussionEnabled: true,
  coverImage: true,
  coverAlt: true,
  coverCredit: true,
  coverCreditUrl: true,
  authorName: true,
  authorRole: true,
  category: true,
  readTime: true,
  isFeatured: true,
  status: true,
  publishedAt: true,
  tagLinks: { select: { tag: { select: { label: true } } }, orderBy: { id: "asc" } },
} satisfies Prisma.ArticleSelect;

export type ArticleWorkingCopyRow = Prisma.ArticleGetPayload<{
  select: typeof articleWorkingCopySelect;
}>;

/**
 * Isi yang sedang disunting: snapshot `draft` bila artikel terbit punya revisi
 * privat, selain itu kolom publiknya. Editor admin dan MCP membaca lewat sini
 * supaya keduanya selalu melanjutkan versi yang sama.
 */
export function toArticleWorkingCopy(row: ArticleWorkingCopyRow): {
  values: CreateArticleInput;
  hasDraft: boolean;
} {
  const draft = CreateArticleSchema.safeParse(row.draft);
  if (draft.success) return { values: draft.data, hasDraft: true };
  const body = ArticleBodySchema.safeParse(row.body);
  return {
    hasDraft: false,
    values: {
      slug: row.slug,
      title: row.title,
      excerpt: row.excerpt,
      titleJa: row.titleJa ?? "",
      excerptJa: row.excerptJa ?? "",
      readingLevel: row.readingLevel ?? "",
      bodyJson: JSON.stringify(body.success ? body.data : row.body, null, 2),
      glossary: ArticleGlossarySchema.safeParse(row.glossary).data ?? [],
      discussionEnabled: row.discussionEnabled,
      coverImage: row.coverImage,
      coverAlt: row.coverAlt,
      coverCredit: row.coverCredit ?? "",
      coverCreditUrl: row.coverCreditUrl ?? "",
      authorName: row.authorName,
      authorRole: row.authorRole ?? "",
      category: row.category,
      tags: row.tagLinks.map((link) => link.tag.label),
      readTime: row.readTime,
      isFeatured: row.isFeatured,
      status: row.status,
    },
  };
}

/**
 * Sidik isi dan status artikel. Dipakai menolak penyimpanan yang berangkat dari
 * versi lama. Bukan `updatedAt`: kolom itu ikut berubah saat pembaca membuka
 * atau menyukai artikel, padahal isinya tetap.
 */
export function articleVersion(row: ArticleWorkingCopyRow): string {
  const { values } = toArticleWorkingCopy(row);
  return createHash("sha256")
    .update(JSON.stringify([row.status, { ...values, tags: values.tags.toSorted() }]))
    .digest("hex")
    .slice(0, 16);
}
