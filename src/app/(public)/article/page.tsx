import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bookmark, NotebookTabs, Search } from "lucide-react";
import { PageContainer } from "@/components/marketing/page-container";
import { ArticleCard } from "@/features/article/components/article-card";
import { ARTICLE_LEVELS } from "@/features/article/schemas";
import { getArticleFacets, getArticleIndexData } from "@/features/article/queries";
import { pageMetadata } from "@/lib/seo";
export const metadata: Metadata = pageMetadata({
  title: "Artikel & Bacaan Bahasa Jepang",
  description:
    "Temukan bacaan Jepang dengan furigana dan terjemahan Indonesia, budaya Jepang, serta panduan belajar sesuai levelmu.",
  path: "/article",
});
export default async function ArticleIndexPage() {
  const [{ featured, latest }, facets] = await Promise.all([
    getArticleIndexData(),
    getArticleFacets(),
  ]);
  return (
    <div className="pb-20">
      <section className="neo-grid-paper border-b-[3px] border-neo-ink">
        <PageContainer className="py-12 md:py-16">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="neo-kicker page-reveal -rotate-1">Ruang baca Nihongofy</p>
            <Link href="/article/saved" className="neo-button min-h-10 bg-white px-4 py-2 text-xs">
              <Bookmark className="size-4" aria-hidden="true" />
              Artikel tersimpan
            </Link>
          </div>
          <h1 className="page-reveal page-reveal-delay-1 mt-7 max-w-4xl text-[clamp(2.6rem,6.5vw,5.5rem)] leading-[0.9] font-black tracking-[-0.06em] text-neo-ink">
            BACAAN KECIL.
            <span className="block text-neo-blue [text-shadow:3px_3px_0_#111]">WAWASAN BARU.</span>
          </h1>
          <p className="page-reveal page-reveal-delay-2 mt-6 max-w-xl text-lg leading-8 font-semibold text-foreground/75">
            Jelajahi Jepang lewat cerita. Baca sesuai levelmu, buka furigana, dan temukan kata baru
            di setiap paragraf.
          </p>
          <form
            action="/article/search"
            method="get"
            role="search"
            className="page-reveal page-reveal-delay-2 mt-8 max-w-xl"
          >
            <label htmlFor="article-query" className="mb-2 block font-mono text-xs font-bold uppercase">
              Cari bacaan
            </label>
            <div className="flex gap-3">
              <input
                id="article-query"
                name="q"
                type="search"
                maxLength={120}
                placeholder="Topik, judul, atau kata Jepang..."
                className="neo-input min-w-0 flex-1"
              />
              <button
                type="submit"
                aria-label="Cari artikel"
                className="neo-button size-12 shrink-0 bg-neo-yellow p-0 text-neo-ink"
              >
                <Search className="size-5" aria-hidden="true" />
              </button>
            </div>
          </form>
        </PageContainer>
      </section>

      <PageContainer>
        <nav
          aria-label="Pilih level bacaan"
          className="my-10 flex flex-wrap items-center gap-3 border-b-[3px] border-neo-ink pb-8"
        >
          <span className="mr-1 font-mono text-xs font-bold uppercase">Mulai dari levelmu</span>
          {ARTICLE_LEVELS.map((level) => (
            <Link
              key={level}
              href={`/article/search?level=${level}`}
              className="neo-button min-h-10 bg-white px-4 py-2 font-mono text-sm hover:bg-neo-yellow"
            >
              {level}
            </Link>
          ))}
          <Link
            href="/article/search"
            className="ml-auto inline-flex min-h-10 items-center gap-2 text-sm font-black underline decoration-2 underline-offset-4 hover:text-neo-blue"
          >
            Semua bacaan
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </nav>
        {featured && (
          <section aria-labelledby="featured-story">
            <h2 id="featured-story" className="mb-6 text-3xl font-black md:text-4xl">
              Pilihan redaksi
            </h2>
            <ArticleCard article={featured} variant="featured" preload />
          </section>
        )}
        {latest.length > 0 && (
          <section className="mt-14" aria-labelledby="latest-stories">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <h2 id="latest-stories" className="text-3xl font-black md:text-4xl">
                Baru di ruang baca
              </h2>
              <Link
                href="/article/search"
                className="inline-flex items-center gap-2 text-sm font-black underline decoration-2 underline-offset-4 hover:text-neo-blue"
              >
                Lihat semua
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">
              {latest.map((article) => (
                <ArticleCard key={article.id} article={article} variant="compact" />
              ))}
            </div>
          </section>
        )}
        {!featured && latest.length === 0 && (
          <div className="neo-surface grid items-center gap-6 bg-white p-6 sm:p-8 md:grid-cols-[auto_1fr]">
            <div className="grid size-16 place-items-center border-[3px] border-neo-ink bg-neo-yellow shadow-neo-sm">
              <NotebookTabs className="size-8" strokeWidth={2.5} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-2xl font-black">Cerita pertama sedang disiapkan.</h2>
              <p className="mt-2 leading-7 text-foreground/70">
                Segera kembali untuk menemukan bacaan baru dari redaksi.
              </p>
            </div>
          </div>
        )}
        {facets.categories.length > 0 && (
          <section className="mt-14 border-t-[3px] border-neo-ink pt-8" aria-labelledby="article-categories">
            <h2 id="article-categories" className="mb-5 text-2xl font-black">
              Ikuti rasa ingin tahumu
            </h2>
            <div className="flex flex-wrap gap-3">
              {facets.categories.map((category) => (
                <Link
                  key={category.categorySlug}
                  href={`/article/search?category=${category.categorySlug}`}
                  className="neo-button bg-white px-5 hover:bg-neo-yellow"
                >
                  {category.category}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
        )}
      </PageContainer>
    </div>
  );
}
