"use client";

import { createContext, use, type ReactNode } from "react";
import Link from "next/link";
import { CloudCheck, LogIn, Trophy } from "lucide-react";
import { getGentsukiOverviewAction } from "../actions";
import { clampChapterSummary, type GentsukiOverview } from "../progress";
import { loginHref, useSignedInData, type SignedInData } from "./use-signed-in-data";

const OverviewContext = createContext<SignedInData<GentsukiOverview>>({ status: "loading" });

/** Ringkasan progres user untuk hub /gentsuki dan daftar mock test; satu request per halaman. */
export function GentsukiOverviewProvider({ children }: { children: ReactNode }) {
  const [state] = useSignedInData("overview", getGentsukiOverviewAction);
  return <OverviewContext value={state}>{children}</OverviewContext>;
}

function useOverview() {
  return use(OverviewContext);
}

/** Pesan di bawah judul bagian: ajakan login untuk tamu, penanda tersimpan untuk user. */
export function GentsukiProgressNotice({ path }: { path: string }) {
  const state = useOverview();
  if (state.status === "guest") {
    return (
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-foreground/70">
        <LogIn className="size-4" aria-hidden="true" />
        <Link href={loginHref(path)} prefetch={false} className="underline underline-offset-4">
          Masuk
        </Link>
        untuk menyimpan progres latihan dan riwayat mock test di akunmu.
      </p>
    );
  }
  if (state.status === "ready") {
    return (
      <p className="flex items-center gap-2 text-sm font-bold text-foreground/70">
        <CloudCheck className="size-4" aria-hidden="true" />
        Progres latihan dan riwayat mock test tersimpan di akunmu.
      </p>
    );
  }
  return null;
}

/** Bar "dikuasai" di kartu bab; kosong untuk tamu dan selama dimuat. */
export function GentsukiChapterProgress({ chapter, soalCount }: { chapter: number; soalCount: number }) {
  const state = useOverview();
  if (state.status !== "ready") return null;
  const summary = state.data.chapters.find((entry) => entry.chapter === chapter);
  const { answered, mastered } = clampChapterSummary(summary, soalCount);
  const percent = soalCount ? Math.round((mastered / soalCount) * 100) : 0;
  return (
    <div className="grid gap-1.5">
      <div className="flex justify-between text-xs font-bold text-foreground/65">
        <span>
          Dikuasai {mastered}/{soalCount}
        </span>
        <span>{answered ? `${answered} dijawab` : "Belum dilatih"}</span>
      </div>
      <div
        className="h-2.5 overflow-hidden rounded-full border-2 border-neo-ink bg-white"
        role="progressbar"
        aria-label={`Soal Bab ${chapter} yang dikuasai`}
        aria-valuemin={0}
        aria-valuemax={soalCount}
        aria-valuenow={mastered}
      >
        <div className="h-full bg-neo-green" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

/** Skor terbaik dan terakhir di kartu mock test; kosong bila belum pernah dicoba. */
export function GentsukiMockSummaryLine({ test }: { test: number }) {
  const state = useOverview();
  if (state.status !== "ready") return null;
  const summary = state.data.mocks.find((entry) => entry.test === test);
  if (!summary) {
    return <p className="text-sm font-bold text-foreground/60">Belum pernah dicoba</p>;
  }
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold">
      <Trophy className="size-4" aria-hidden="true" />
      <span>
        Terbaik {summary.bestScore}/{summary.maxScore}
      </span>
      <span className="text-foreground/60">
        · terakhir {summary.lastScore} ({summary.lastPassed ? "lulus" : "belum lulus"}) · {summary.attempts}× dicoba
      </span>
    </p>
  );
}
