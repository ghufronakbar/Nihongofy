"use client";

import Link from "next/link";
import { formatInTimeZone } from "@/lib/time-zone";
import { METER_PATH, meterLevelLabel } from "../labels";
import type { MeterViewerState } from "../use-meter-viewer";

export function MeterHistoryPanel({ viewer }: { viewer: MeterViewerState }) {
  const { history, historyFailed, isGuest } = viewer;

  return (
    <section aria-labelledby="meter-history-title" className="neo-surface bg-white p-5 text-neo-ink sm:p-7">
      <h2 id="meter-history-title" className="text-2xl font-black">Riwayat tesmu</h2>
      {isGuest ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-prose text-sm leading-6 text-slate-700">Masuk untuk menyimpan hasil dan melihat perkembangan levelmu dari waktu ke waktu.</p>
          <Link href={{ pathname: "/login", query: { next: METER_PATH } }} prefetch={false} className="neo-button bg-neo-blue text-neo-ink">Masuk</Link>
        </div>
      ) : historyFailed ? (
        <p className="mt-3 text-sm font-semibold">Riwayat gagal dimuat. Muat ulang halaman untuk mencoba lagi.</p>
      ) : !history ? (
        <div className="mt-4 h-16 animate-pulse rounded-lg bg-slate-100" aria-busy="true" aria-label="Memuat riwayat" />
      ) : history.attempts.length === 0 ? (
        <p className="mt-3 text-sm text-slate-700">Belum ada hasil. Tes pertamamu akan muncul di sini.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-slate-700">
            Level tertinggi: <strong className="text-neo-ink">{meterLevelLabel(history.bestLevel)}</strong> dari {history.totalAttempts} tes.
          </p>
          <ol className="mt-4 divide-y-2 divide-neo-ink/10 border-t-2 border-neo-ink">
            {history.attempts.map((attempt) => (
              <li key={attempt.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <span className="font-black">{meterLevelLabel(attempt.level)}</span>
                <span className="text-right text-slate-700">
                  <span className="font-mono tabular-nums">{attempt.correctCount}/{attempt.questionCount}</span> benar ·{" "}
                  {formatInTimeZone(attempt.finishedAt, history.timeZone, { day: "numeric", month: "short", year: "numeric" })}
                </span>
              </li>
            ))}
          </ol>
          {history.totalAttempts > history.attempts.length && <p className="mt-2 text-xs text-slate-600">Menampilkan {history.attempts.length} hasil terbaru.</p>}
        </>
      )}
    </section>
  );
}
