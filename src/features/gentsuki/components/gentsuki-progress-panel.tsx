import Link from "next/link";
import { ArrowRight, Bike, ListChecks, Timer, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { MOCK_TEST_PASS_SCORE } from "../mock-test";
import type { GentsukiUserSummary } from "../progress";
import { gentsukiChapterPath } from "./gentsuki-chapter-header";

const formatter = new Intl.NumberFormat("id-ID");

/** Ringkasan progres SIM Gentsuki untuk dashboard dan /profile (halaman milik user sendiri). */
export function GentsukiProgressPanel({
  summary,
  headingId,
  className,
}: {
  summary: GentsukiUserSummary;
  headingId: string;
  className?: string;
}) {
  const percent = summary.soalTotal ? Math.round((summary.mastered / summary.soalTotal) * 100) : 0;
  const started = summary.answered > 0 || summary.mock.attempts > 0;
  const next =
    summary.nextChapter === null
      ? { href: "/gentsuki/mock-test", label: "Coba mock test" }
      : {
          href: gentsukiChapterPath(summary.nextChapter, "soal"),
          label: started ? `Lanjut Bab ${summary.nextChapter}` : "Mulai dari Bab 1",
        };

  return (
    <section aria-labelledby={headingId} className={cn("neo-surface grid gap-6 p-6 sm:p-8", className)}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-md border-[3px] border-neo-ink bg-neo-yellow text-black shadow-neo-sm">
            <Bike className="size-7" strokeWidth={2.5} aria-hidden="true" />
          </span>
          <div>
            <p className="font-mono text-xs font-black tracking-widest uppercase text-foreground/70">
              SIM GENTSUKI · 原付
            </p>
            <h2 id={headingId} className="text-2xl font-black uppercase sm:text-3xl">
              Progres ujian SIM
            </h2>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={next.href} className="neo-button bg-neo-blue text-sm text-black">
            {next.label}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link href="/gentsuki" className="neo-button bg-white text-sm text-black">
            Semua bab
          </Link>
        </div>
      </div>

      <div className="grid gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-bold text-foreground/70">
            <span className="text-3xl font-black text-foreground tabular-nums">{formatter.format(summary.mastered)}</span>{" "}
            / {formatter.format(summary.soalTotal)} soal latihan dikuasai
          </p>
          <p className="text-sm font-bold text-foreground/60">{percent}%</p>
        </div>
        <div
          className="h-3 overflow-hidden rounded-full border-2 border-neo-ink bg-white"
          role="progressbar"
          aria-label="Soal latihan Gentsuki yang dikuasai"
          aria-valuemin={0}
          aria-valuemax={summary.soalTotal}
          aria-valuenow={summary.mastered}
        >
          <div className="h-full bg-neo-green" style={{ width: `${percent}%` }} />
        </div>
        <p className="text-xs font-semibold text-foreground/55">
          Dikuasai berarti jawaban terakhirmu untuk soal itu benar.
        </p>
      </div>

      <dl className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-md border-2 border-neo-ink bg-neo-paper p-4">
          <dt className="flex items-center gap-2 text-sm font-bold text-foreground/70">
            <ListChecks className="size-4" aria-hidden="true" />
            Bab
          </dt>
          <dd className="mt-1 text-2xl font-black tabular-nums">
            {summary.chaptersMastered}/{summary.chapterCount}
          </dd>
          <dd className="text-xs font-semibold text-foreground/60">
            dikuasai penuh · {summary.chaptersStarted} sudah dilatih
          </dd>
        </div>
        <div className="rounded-md border-2 border-neo-ink bg-neo-paper p-4">
          <dt className="flex items-center gap-2 text-sm font-bold text-foreground/70">
            <Timer className="size-4" aria-hidden="true" />
            Mock test
          </dt>
          <dd className="mt-1 text-2xl font-black tabular-nums">
            {summary.mock.passed}/{summary.mock.attempts}
          </dd>
          <dd className="text-xs font-semibold text-foreground/60">lulus dari total percobaan</dd>
        </div>
        <div className="rounded-md border-2 border-neo-ink bg-neo-paper p-4">
          <dt className="flex items-center gap-2 text-sm font-bold text-foreground/70">
            <Trophy className="size-4" aria-hidden="true" />
            Skor terbaik
          </dt>
          <dd className="mt-1 text-2xl font-black tabular-nums">
            {summary.mock.bestScore === null ? "–" : `${summary.mock.bestScore}/${summary.mock.maxScore}`}
          </dd>
          <dd className="text-xs font-semibold text-foreground/60">batas lulus {MOCK_TEST_PASS_SCORE} poin</dd>
        </div>
      </dl>
    </section>
  );
}
