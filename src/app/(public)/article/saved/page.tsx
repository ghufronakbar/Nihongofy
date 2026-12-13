import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, Bookmark } from "lucide-react";
import { getSession } from "@/lib/auth";
import { privateMetadata } from "@/lib/seo";
import { getSavedArticles } from "@/features/article/queries";
import { ArticleCard } from "@/features/article/components/article-card";
export const metadata = privateMetadata(
  "Artikel tersimpan",
  "Koleksi bacaan pribadi untuk dibaca kembali.",
);
export default async function SavedArticlePage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Farticle%2Fsaved");
  const params = await searchParams;
  const cursor = Number(params.cursor);
  const { articles, nextCursor } = await getSavedArticles(
    session.userId,
    Number.isSafeInteger(cursor) && cursor > 0 ? cursor : undefined,
  );
  return (
    <div className="min-h-[60dvh] py-10">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <Link href="/article" className="neo-button min-h-10 bg-white px-4 py-2 text-xs">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Ruang baca
        </Link>
        <header className="mt-7">
          <p className="neo-kicker -rotate-1">
            <Bookmark className="mr-1.5 size-3.5" aria-hidden="true" />
            Koleksi pribadi
          </p>
          <h1 className="mt-5 text-4xl font-black sm:text-5xl">Disimpan untuk nanti</h1>
          <p className="mt-3 text-lg leading-8 font-semibold text-foreground/75">
            Bacaan pilihanmu, siap saat kamu punya waktu.
          </p>
        </header>
        {articles.length ? (
          <div className="mt-10 grid gap-7">
            {articles.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        ) : (
          <div className="neo-surface mt-10 bg-white p-10 text-center">
            <span className="mx-auto mb-5 grid size-16 place-items-center border-[3px] border-neo-ink bg-neo-yellow shadow-neo-sm">
              <Bookmark className="size-8" aria-hidden="true" />
            </span>
            <h2 className="text-2xl font-black">Belum ada bacaan tersimpan.</h2>
            <p className="mt-3 text-sm font-semibold text-foreground/70">
              Tekan Simpan di artikel yang ingin kamu baca kembali.
            </p>
            <Link href="/article" className="neo-button mt-6 bg-neo-blue">
              Temukan bacaan
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        )}
        {nextCursor && (
          <Link href={`/article/saved?cursor=${nextCursor}`} className="neo-button mt-8 bg-neo-yellow">
            Bacaan tersimpan berikutnya
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}
