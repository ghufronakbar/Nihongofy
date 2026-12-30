"use server";

import { notFound } from "next/navigation";
import { updateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { recordAdminActionTx } from "../audit";
import { CACHE_TAGS } from "@/constants/cache-key";
import {
  CreateArticleSchema,
  UpdateArticleSchema,
  SetArticleStatusSchema,
  SetArticleFeaturedSchema,
  DeleteArticleSchema,
} from "./schemas";
import { createArticle, deleteArticle, setArticleStatus, updateArticle } from "./service";

export type AdminArticleActionResult = { ok: true; id: number } | { ok: false; message: string };
function revalidateArticle(slugs: string[]) {
  updateTag(CACHE_TAGS.articleList);
  updateTag(CACHE_TAGS.articleFacets);
  for (const slug of slugs) updateTag(CACHE_TAGS.articleDetail(slug));
}

export async function createArticleAction(input: unknown): Promise<AdminArticleActionResult> {
  const actor = await requireAdmin();
  const parsed = CreateArticleSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
    };
  const result = await createArticle({ actor }, parsed.data);
  if (!result.ok) return { ok: false, message: result.message };
  revalidateArticle(result.slugs);
  return { ok: true, id: result.id };
}

export async function updateArticleAction(input: unknown): Promise<AdminArticleActionResult> {
  const actor = await requireAdmin();
  const parsed = UpdateArticleSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
    };
  const { id, ...data } = parsed.data;
  const result = await updateArticle({ actor }, id, data);
  if (!result.ok) {
    if (result.reason === "not_found") notFound();
    return { ok: false, message: result.message };
  }
  revalidateArticle(result.slugs);
  return { ok: true, id };
}

export async function setArticleStatusAction(input: unknown) {
  const actor = await requireAdmin();
  const parsed = SetArticleStatusSchema.safeParse(input);
  if (!parsed.success) notFound();
  const { id, status } = parsed.data;
  // Publishing always goes through the validated editor, including bilingual checks.
  if (status === "PUBLISHED")
    return {
      ok: false as const,
      message: "Buka editor dan gunakan tombol Terbitkan.",
    };
  const result = await setArticleStatus({ actor }, id, status);
  if (!result.ok) notFound();
  revalidateArticle(result.slugs);
  return { ok: true as const };
}
export async function setArticleFeaturedAction(input: unknown) {
  const actor = await requireAdmin();
  const parsed = SetArticleFeaturedSchema.safeParse(input);
  if (!parsed.success) notFound();
  const current = await prisma.article.findUnique({
    where: { id: parsed.data.id },
    select: { slug: true },
  });
  if (!current) notFound();
  await prisma.$transaction(async (tx) => {
    await tx.article.update({
      where: { id: parsed.data.id },
      data: { isFeatured: parsed.data.isFeatured },
    });
    await recordAdminActionTx(tx, {
      actor,
      action: "article.featured",
      targetType: "article",
      targetId: parsed.data.id,
      summary: `Mengubah pilihan redaksi ${current.slug}.`,
    });
  });
  revalidateArticle([current.slug]);
  return { ok: true as const };
}
export async function deleteArticleAction(input: unknown) {
  const actor = await requireAdmin();
  const parsed = DeleteArticleSchema.safeParse(input);
  if (!parsed.success) notFound();
  const result = await deleteArticle({ actor }, parsed.data.id);
  if (!result.ok) {
    if (result.reason === "not_found") notFound();
    return { ok: false as const, message: result.message };
  }
  revalidateArticle(result.slugs);
  return { ok: true as const };
}
