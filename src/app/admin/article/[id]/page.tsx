import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getAdminArticle, listArticleTagLabels } from "@/features/admin/article/queries";
import { formatArticleDate } from "@/features/article/lib/format";
import { ArticleForm } from "@/features/admin/article/components/article-form";

export const metadata: Metadata = { title: "Edit Artikel - Admin" };

export default async function AdminArticleEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();

  const { id } = await params;
  const articleId = Number(id);
  if (!Number.isInteger(articleId) || articleId <= 0) notFound();

  const [article, knownTags] = await Promise.all([
    getAdminArticle(articleId),
    listArticleTagLabels(),
  ]);
  if (!article) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/admin/article"
          className="inline-flex min-h-11 items-center gap-1.5 font-mono text-xs font-bold text-foreground/70 hover:underline"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Kembali ke daftar
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-black uppercase text-neo-ink sm:text-3xl">
              {article.values.title}
            </h1>
            <p className="mt-2 text-sm font-semibold text-foreground/75">
              {article.viewCount} dilihat · {article.favoriteCount} suka ·{" "}
              {article.publishedAt
                ? `terbit ${formatArticleDate(article.publishedAt)}`
                : "belum pernah terbit"}
            </p>
          </div>
          {article.liveStatus === "PUBLISHED" && (
            <Link
              href={`/article/${article.values.slug}`}
              target="_blank"
              className="neo-button bg-white text-neo-ink"
            >
              <ExternalLink className="size-4" aria-hidden="true" />
              Lihat publik
            </Link>
          )}
        </div>
      </div>
      <ArticleForm
        articleId={article.id}
        defaultValues={article.values}
        knownTags={knownTags}
        liveStatus={article.liveStatus}
        slugLocked={Boolean(article.publishedAt)}
        hasDraft={article.hasDraft}
      />
    </div>
  );
}
