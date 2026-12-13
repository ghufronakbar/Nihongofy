import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Bookmark, Clock3, MessageCircle } from "lucide-react";
import { getFeatures } from "@/lib/app-config";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { JapaneseText } from "@/components/japanese-text";
import { ArticleActions } from "@/features/article/components/article-actions";
import { ArticleReader } from "@/features/article/components/article-reader";
import { ArticleDiscussion } from "@/features/article/components/article-discussion";
import { ArticleCard } from "@/features/article/components/article-card";
import { formatArticleDate } from "@/features/article/lib/format";
import {
  ARTICLE_COMMENT_PAGE_SIZE,
  getArticleDetail,
  getArticleViewerState,
} from "@/features/article/queries";
import {
  getDiscussion,
  isPostingSuspended,
  withViewerVotes,
} from "@/features/question-comment/queries";
import { ReportButton } from "@/features/report/components/report-button";
import { DictionaryBoundary } from "@/features/dictionary/components/dictionary-boundary";
import { JsonLd } from "@/components/seo/json-ld";
import { articleJsonLd, breadcrumbJsonLd } from "@/lib/json-ld";
import { pageMetadata, privateMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleDetail(slug);
  if (!article)
    return privateMetadata("Artikel tidak ditemukan", "Bacaan ini sudah tidak tersedia.");
  return pageMetadata({
    title: article.title,
    description: article.excerpt,
    path: `/article/${article.slug}`,
    images: [
      {
        url: article.coverImage,
        width: 1200,
        height: 675,
        alt: article.coverAlt,
      },
    ],
    keywords: article.tags.map((tag) => tag.label),
    article: {
      publishedTime: article.publishedAt?.toISOString(),
      modifiedTime: article.updatedAt.toISOString(),
      authors: [article.authorName],
      tags: article.tags.map((tag) => tag.label),
    },
  });
}
export default async function ArticleDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const features = await getFeatures();
  const [{ slug }, search, session] = await Promise.all([params, searchParams, getSessionUser()]);
  const article = await getArticleDetail(slug);
  if (!article) notFound();
  const currentUserId = session?.userId ?? null;
  const rawPage = Number(search.comments ?? 1);
  const page = Number.isInteger(rawPage) && rawPage > 0 && rawPage <= 1000 ? rawPage : 1;
  const [viewer, roots, postingSuspended, commentCount] = await Promise.all([
    getArticleViewerState(article.id),
    getDiscussion(
      { type: "article", articleId: article.id },
      {
        take: ARTICLE_COMMENT_PAGE_SIZE + 1,
        skip: (page - 1) * ARTICLE_COMMENT_PAGE_SIZE,
      },
    ),
    isPostingSuspended(currentUserId),
    prisma.questionComment.count({
      where: { articleId: article.id, deletedAt: null, visibility: "PUBLIC" },
    }),
  ]);
  const threads = await withViewerVotes(roots.slice(0, ARTICLE_COMMENT_PAGE_SIZE), currentUserId);
  return (
    <div className="pb-16">
      <JsonLd
        data={[
          articleJsonLd({
            slug: article.slug,
            title: article.title,
            excerpt: article.excerpt,
            coverImage: article.coverImage,
            authorName: article.authorName,
            publishedAt: article.publishedAt,
            updatedAt: article.updatedAt,
            category: article.category,
            tags: article.tags.map((tag) => tag.label),
            readTime: article.readTime,
            hasJapanese: article.hasJapanese,
          }),
          breadcrumbJsonLd([
            { name: "Beranda", path: "/" },
            { name: "Artikel", path: "/article" },
            { name: article.title, path: `/article/${article.slug}` },
          ]),
        ]}
      />
      <div className="mx-auto max-w-6xl px-4 pt-7 sm:px-6 lg:px-8">
        <nav
          aria-label="Navigasi artikel"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <Link href="/article" className="neo-button min-h-10 bg-white px-4 py-2 text-xs">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Semua bacaan
          </Link>
          <Link href="/article/saved" className="neo-button min-h-10 bg-white px-4 py-2 text-xs">
            <Bookmark className="size-4" aria-hidden="true" />
            Artikel tersimpan
          </Link>
        </nav>
        <article>
          <header className="mx-auto max-w-4xl py-8 sm:py-12">
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs font-bold">
              <Link
                href={`/article/search?category=${article.categorySlug}`}
                className="border-2 border-neo-ink bg-neo-yellow px-2.5 py-1 tracking-wide uppercase shadow-neo-sm transition-transform hover:-translate-y-0.5"
              >
                {article.category}
              </Link>
              {article.readingLevel && (
                <span
                  className="border-2 border-neo-ink bg-neo-green px-2.5 py-1 shadow-neo-sm"
                  title="Perkiraan tingkat kesulitan bacaan Jepang"
                >
                  Bacaan {article.readingLevel}
                </span>
              )}
              <span className="text-foreground/65">
                {article.hasJapanese ? "Indonesia & 日本語" : "Bahasa Indonesia"}
              </span>
            </div>
            <h1 className="mt-6 max-w-[25ch] text-4xl leading-[1.05] font-black tracking-[-0.05em] text-neo-ink sm:text-6xl">
              {article.title}
            </h1>
            {article.titleJa && (
              <p
                lang="ja"
                className="mt-4 font-[family-name:var(--font-article-japanese)] text-lg leading-10 font-bold text-foreground/70 [&_rt]:hidden"
              >
                <JapaneseText text={article.titleJa} />
              </p>
            )}
            <p className="mt-5 max-w-2xl text-base leading-8 font-semibold text-foreground/75 sm:text-lg">
              {article.excerpt}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t-[3px] border-neo-ink pt-5 font-mono text-xs font-bold text-foreground/70">
              <span className="text-neo-ink">{article.authorName}</span>
              <span>{formatArticleDate(article.publishedAt ?? article.updatedAt)}</span>
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="size-3.5" aria-hidden="true" />
                {article.readTime} menit baca
              </span>
              <a
                href="#diskusi"
                className="inline-flex items-center gap-1.5 underline decoration-2 underline-offset-4 hover:text-neo-blue"
              >
                <MessageCircle className="size-3.5" aria-hidden="true" />
                {commentCount} komentar
              </a>
            </div>
          </header>
          <figure className="mb-10">
            <div className="relative aspect-[16/8] overflow-hidden rounded-lg border-[3px] border-neo-ink bg-neo-blue shadow-neo sm:aspect-[16/6.5]">
              <Image
                src={article.coverImage}
                alt={article.coverAlt}
                fill
                sizes="(max-width: 1152px) 100vw, 1088px"
                preload
                unoptimized={article.coverImage.startsWith("https://")}
                className="object-cover object-[center_58%]"
              />
            </div>
            {article.coverCredit && (
              <figcaption className="mt-3 text-right font-mono text-[11px] leading-5 text-foreground/60">
                {article.coverCreditUrl ? (
                  <a
                    href={article.coverCreditUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2"
                  >
                    {article.coverCredit}
                  </a>
                ) : (
                  article.coverCredit
                )}
              </figcaption>
            )}
          </figure>
          <div className="mx-auto mb-6 max-w-5xl">
            <ArticleActions
              key={article.slug}
              slug={article.slug}
              title={article.title}
              excerpt={article.excerpt}
              initialSaved={viewer.saved}
              initialFavorited={viewer.favorited}
              initialFavoriteCount={article.favoriteCount}
              isAuthenticated={viewer.isAuthenticated}
            />
          </div>
          {article.body ? (
            <DictionaryBoundary scope={false} contextKey={`article:${article.slug}`}>
              <ArticleReader
                key={article.slug}
                blocks={article.body}
                hasJapanese={article.hasJapanese}
                glossary={article.glossary}
                contextKey={article.slug}
              />
            </DictionaryBoundary>
          ) : (
            <p className="neo-surface bg-white p-8 font-semibold">
              Isi bacaan sedang diperbaiki. Silakan kembali beberapa saat lagi.
            </p>
          )}
          <footer className="mx-auto mt-8 flex max-w-5xl flex-wrap items-center justify-between gap-5 text-xs">
            <div className="flex flex-wrap gap-2">
              {article.tags.map((tag) => (
                <Link
                  key={tag.slug}
                  href={`/article/search?tags=${encodeURIComponent(tag.slug)}`}
                  className="border-2 border-neo-ink bg-white px-3 py-1.5 font-mono font-bold shadow-neo-sm transition-colors hover:bg-neo-yellow"
                >
                  #{tag.label}
                </Link>
              ))}
            </div>
            {features.report && (
              <ReportButton
                target={{ targetType: "ARTICLE", articleId: article.id }}
                variant="link"
                label="Laporkan kekeliruan"
              />
            )}
          </footer>
        </article>
        <div className="mx-auto mt-14 max-w-5xl">
          <ArticleDiscussion
            key={article.id}
            articleId={article.id}
            slug={article.slug}
            roots={threads}
            currentUserId={currentUserId}
            isAdmin={session?.user.role === "ADMIN"}
            postingSuspended={postingSuspended}
            enabled={article.discussionEnabled}
            reportEnabled={features.report}
            total={commentCount}
          />
          {(page > 1 || roots.length > ARTICLE_COMMENT_PAGE_SIZE) && (
            <nav aria-label="Halaman komentar" className="mt-6 flex justify-between gap-4">
              {page > 1 ? (
                <Link
                  href={`/article/${slug}?comments=${page - 1}#diskusi`}
                  className="neo-button bg-white text-xs"
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Komentar sebelumnya
                </Link>
              ) : (
                <span />
              )}
              {roots.length > ARTICLE_COMMENT_PAGE_SIZE && (
                <Link
                  href={`/article/${slug}?comments=${page + 1}#diskusi`}
                  className="neo-button bg-white text-xs"
                >
                  Komentar berikutnya
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              )}
            </nav>
          )}
        </div>
        {article.related.length > 0 && (
          <section className="mt-16 border-t-[3px] border-neo-ink pt-10" aria-labelledby="related-articles">
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <h2 id="related-articles" className="text-3xl font-black md:text-4xl">
                Masih ingin membaca?
              </h2>
              <Link
                href="/article"
                className="inline-flex items-center gap-2 text-sm font-black underline decoration-2 underline-offset-4 hover:text-neo-blue"
              >
                Jelajahi bacaan
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid gap-7 md:grid-cols-3">
              {article.related.map((related) => (
                <ArticleCard key={related.id} article={related} variant="compact" />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
