import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpenText, Layers, ListChecks } from "lucide-react";
import { PageContainer } from "@/components/marketing/page-container";
import { cn } from "@/lib/utils";
import { GENTSUKI_CHAPTER_COUNT, type GentsukiChapterSummary } from "../schemas";

export type GentsukiChapterTab = "kotoba" | "flashcard" | "soal";

export function gentsukiChapterPath(number: number, tab: GentsukiChapterTab = "kotoba"): string {
  return tab === "kotoba" ? `/gentsuki/bab/${number}` : `/gentsuki/bab/${number}/${tab}`;
}

export function formatChapterNumber(number: number): string {
  return String(number).padStart(2, "0");
}

export function GentsukiChapterHeader({
  chapter,
  active,
}: {
  chapter: GentsukiChapterSummary;
  active: GentsukiChapterTab;
}) {
  // Label pendek di layar sempit supaya ketiga tab muat tanpa digeser.
  const tabs: { key: GentsukiChapterTab; short: string; long: string; icon: typeof BookOpenText }[] = [
    { key: "kotoba", short: "Kotoba", long: `Kotoba (${chapter.kotobaCount})`, icon: BookOpenText },
    { key: "flashcard", short: "Flashcard", long: "Flashcard", icon: Layers },
    { key: "soal", short: "Soal", long: `Latihan soal (${chapter.soalCount})`, icon: ListChecks },
  ];
  return (
    <section className="neo-grid-paper border-b-[3px] border-neo-ink">
      <PageContainer className="pt-8 pb-0 md:pt-10">
        <nav aria-label="Breadcrumb" className="text-sm font-bold text-foreground/70">
          <Link href="/gentsuki" className="underline-offset-4 hover:underline">
            Gentsuki
          </Link>
          <span className="mx-2" aria-hidden="true">
            /
          </span>
          <span aria-current="page">Bab {chapter.number}</span>
        </nav>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="neo-kicker">Bab {formatChapterNumber(chapter.number)} dari {GENTSUKI_CHAPTER_COUNT}</p>
            <h1 className="mt-4 text-4xl leading-none font-black text-neo-ink md:text-6xl dark:text-foreground">
              <span lang="ja" className="font-japanese">
                {chapter.titleJa}
              </span>
            </h1>
            <p className="mt-3 text-lg font-bold text-foreground/75">
              {chapter.titleId} <span className="text-foreground/50">· {chapter.romaji}</span>
            </p>
          </div>
        </div>
        <nav className="mt-7 flex gap-2 overflow-x-auto" aria-label="Materi bab">
          {tabs.map((tab) => {
            const selected = tab.key === active;
            return (
              <Link
                key={tab.key}
                href={gentsukiChapterPath(chapter.number, tab.key)}
                aria-current={selected ? "page" : undefined}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 rounded-t-lg border-[3px] border-b-0 border-neo-ink px-3 py-2.5 text-sm font-extrabold text-black sm:px-4",
                  selected ? "bg-neo-yellow" : "bg-white hover:bg-neo-paper",
                )}
              >
                <tab.icon className="size-4" strokeWidth={2.5} aria-hidden="true" />
                <span className="sm:hidden">{tab.short}</span>
                <span className="hidden sm:inline">{tab.long}</span>
              </Link>
            );
          })}
        </nav>
      </PageContainer>
    </section>
  );
}

export function GentsukiChapterPager({
  chapter,
  tab,
}: {
  chapter: Pick<GentsukiChapterSummary, "number">;
  tab: GentsukiChapterTab;
}) {
  const previous = chapter.number > 1 ? chapter.number - 1 : null;
  const next = chapter.number < GENTSUKI_CHAPTER_COUNT ? chapter.number + 1 : null;
  return (
    <nav className="mt-12 flex flex-wrap justify-between gap-3" aria-label="Bab lain">
      {previous ? (
        <Link href={gentsukiChapterPath(previous, tab)} className="neo-button bg-white text-black">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Bab {previous}
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link href={gentsukiChapterPath(next, tab)} className="neo-button bg-neo-blue text-black">
          Bab {next}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <Link href="/gentsuki/mock-test" className="neo-button bg-neo-blue text-black">
          Lanjut ke mock test
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </nav>
  );
}
