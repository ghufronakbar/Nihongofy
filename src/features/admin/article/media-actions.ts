"use server";

import { requireAdmin } from "@/lib/auth";
import { createArticleImageUpload } from "@/lib/r2";
import { ArticleImageUploadSchema } from "./schemas";

export type ArticleImageUploadResult =
  | { ok: true; uploadUrl: string; url: string; contentType: string }
  | { ok: false; message: string };

export async function createArticleImageUploadAction(
  input: unknown,
): Promise<ArticleImageUploadResult> {
  await requireAdmin();
  const parsed = ArticleImageUploadSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Gambar tidak valid." };
  const { uploadUrl, url, contentType } = await createArticleImageUpload(parsed.data);
  return { ok: true, uploadUrl, url, contentType };
}
