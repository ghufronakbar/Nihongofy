import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Search, SlidersHorizontal } from "lucide-react";
import { PageContainer } from "@/components/marketing/page-container";
import { ARTICLE_LEVELS } from "@/features/article/schemas";
import { ArticleCard } from "@/features/article/components/article-card";
import {
  buildArticleSearchHref,
  getArticleFacets,
  parseArticleSearchParams,
  searchArticles,
} from "@/features/article/queries";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Cari artikel",
  description: "Temukan bacaan Indonesia dan Jepang berdasarkan topik, kategori, dan level bahasa.",
  path: "/article/search",
  noindex: "follow",
});

const fieldClass = "neo-input mt-2 h-11 px-3 text-sm";
const labelClass = "font-mono text-xs font-bold uppercase";
export default async function ArticleSearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const input = parseArticleSearchParams(await searchParams);
  const [facets, results] = await Promise.all([getArticleFacets(), searchArticles(input)]);
  const hasFilters = Boolean(
    input.query ||
      input.category ||
      input.tags.length ||
      input.level ||
      input.language ||
      input.sort !== "newest",
  );

  return (
    <div className="pb-16">
      <PageContainer className="pt-8">
        <Link href="/article" className="neo-button min-h-10 bg-white px-4 py-2 text-xs">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Semua bacaan
        </Link>
        <header className="mt-7 mb-10">
          <p className="neo-kicker -rotate-1">Ruang baca</p>
          <h1 className="mt-5 text-4xl font-black sm:text-6xl">Temukan bacaanmu</h1>
          <p className="mt-3 max-w-xl text-lg leading-8 font-semibold text-foreground/75">
            Ikuti rasa ingin tahu, atau mulai dari level yang terasa nyaman.
          </p>
        </header>

        <div className="grid items-start gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
          <form action="/article/search" method="get" className="neo-surface bg-white p-5">
            <details open>
              <summary className="flex cursor-pointer list-none items-center gap-2 text-base font-black">
                <span className="grid size-8 place-items-center border-2 border-neo-ink bg-neo-yellow">
                  <SlidersHorizontal className="size-4" aria-hidden="true" />
                </span>
                Sesuaikan bacaan
              </summary>
              <div className="mt-5 grid gap-5">
                <div>
                  <label htmlFor="article-search-query" className={labelClass}>
                    Kata kunci
                  </label>
                  <input
                    id="article-search-query"
                    name="q"
                    type="search"
                    maxLength={120}
                    defaultValue={input.query}
                    className={fieldClass}
                    placeholder="Judul atau kata Jepang..."
                  />
                </div>
                <div>
                  <label htmlFor="article-level" className={labelClass}>
                    Level bacaan Jepang
                  </label>
                  <select
                    id="article-level"
                    name="level"
                    defaultValue={input.level}
                    className={fieldClass}
                  >
                    <option value="">Semua level</option>
                    <option value="general">Tanpa level</option>
                    {ARTICLE_LEVELS.map((level) => (
                      <option key={level}>{level}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="article-language" className={labelClass}>
                    Bahasa tersedia
                  </label>
                  <select
                    id="article-language"
                    name="language"
                    defaultValue={input.language}
                    className={fieldClass}
                  >
                    <option value="">Semua bahasa</option>
                    <option value="bilingual">Jepang + Indonesia</option>
                    <option value="id">Indonesia saja</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="article-category" className={labelClass}>
                    Kategori
                  </label>
                  <select
                    id="article-category"
                    name="category"
                    defaultValue={input.category}
                    className={fieldClass}
                  >
                    <option value="">Semua kategori</option>
                    {facets.categories.map((category) => (
                      <option key={category.categorySlug} value={category.categorySlug}>
                        {category.category}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="article-sort" className={labelClass}>
                    Urutkan
                  </label>
                  <select
                    id="article-sort"
                    name="sort"
                    defaultValue={input.sort}
                    className={fieldClass}
                  >
                    <option value="newest">Terbaru</option>
                    <option value="oldest">Terlama</option>
                    <option value="mostLiked">Paling banyak disukai</option>
                    <option value="popular">Paling banyak dibaca</option>
                  </select>
                </div>
                {facets.tags.length > 0 && (
                  <fieldset>
                    <legend className={labelClass}>Tag topik</legend>
                    <p className="mt-1 text-[11px] leading-5 font-semibold text-foreground/60">
                      Bacaan memuat semua tag yang dipilih.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {facets.tags.map((tag) => (
                        <label key={tag.slug} className="cursor-pointer">
                          <input
                            type="checkbox"
                            name="tags"
                            value={tag.slug}
                            defaultChecked={input.tags.includes(tag.slug)}
                            className="peer sr-only"
                          />
                          <span className="block border-2 border-neo-ink bg-white px-2.5 py-1.5 font-mono text-xs font-bold transition-colors hover:bg-neo-paper peer-checked:bg-neo-yellow peer-checked:shadow-neo-sm peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-neo-ink">
                            #{tag.label}
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
                <button
                  type="submit"
                  className="neo-button w-full bg-neo-blue"
                >
                  <Search className="size-4" aria-hidden="true" />
                  Terapkan filter
                </button>
                {hasFilters && (
                  <Link
                    href="/article/search"
                    className="text-center text-xs font-black underline decoration-2 underline-offset-4"
                  >
                    Bersihkan filter
                  </Link>
                )}
              </div>
            </details>
          </form>

          <section aria-labelledby="article-search-results" className="min-w-0">
            <h2 id="article-search-results" className="text-2xl font-black">
              Hasil pencarian
            </h2>
            <p className="mt-2 font-mono text-sm font-bold text-foreground/70">
              {results.total.toLocaleString("id-ID")} bacaan ditemukan
              {input.query ? ` untuk “${input.query}”` : ""}.
            </p>
            {results.articles.length > 0 ? (
              <div className="mt-6 grid gap-7">
                {results.articles.map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </div>
            ) : (
              <div className="neo-surface mt-6 bg-white px-6 py-14 text-center">
                <span className="mx-auto grid size-14 place-items-center border-[3px] border-neo-ink bg-neo-yellow shadow-neo-sm">
                  <Search className="size-7" aria-hidden="true" />
                </span>
                <h3 className="mt-6 text-2xl font-black">Belum ada bacaan yang cocok</h3>
                <p className="mx-auto mt-3 max-w-sm text-sm leading-7 font-semibold text-foreground/70">
                  Coba ganti level atau kurangi tag. Bacaan baru akan terus ditambahkan.
                </p>
                <Link
                  href="/article/search"
                  className="neo-button mt-6 bg-white"
                >
                  Lihat semua bacaan
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            )}
            {results.nextCursor && (
              <Link
                href={buildArticleSearchHref(input, {
                  cursor: results.nextCursor,
                })}
                className="neo-button mt-8 bg-neo-yellow"
              >
                Bacaan berikutnya
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            )}
          </section>
        </div>
      </PageContainer>
    </div>
  );
}
