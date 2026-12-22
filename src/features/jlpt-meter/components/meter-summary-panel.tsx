import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatInTimeZone } from "@/lib/time-zone";
import { METER_PATH, meterLevelLabel } from "../labels";
import type { MeterHistory } from "../server/history";

/** Hasil JLPT Meter terakhir dan level tertinggi, untuk dashboard. */
export function MeterSummaryPanel({ history }: { history: MeterHistory }) {
  const last = history.attempts[0];
  return (
    <section aria-labelledby="jlpt-meter-heading" className="neo-surface flex flex-wrap items-center justify-between gap-6 bg-white p-6 text-neo-ink sm:p-8">
      <div>
        <h2 id="jlpt-meter-heading" className="text-2xl font-black sm:text-3xl">JLPT Meter</h2>
        {last ? (
          <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-4">
            <div>
              <dt className="text-sm font-bold text-slate-700">Hasil terakhir</dt>
              <dd className="text-3xl font-black">{meterLevelLabel(last.level)}</dd>
              <dd className="text-sm text-slate-700">
                {last.correctCount}/{last.questionCount} benar · {formatInTimeZone(last.finishedAt, history.timeZone, { day: "numeric", month: "short", year: "numeric" })}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-slate-700">Level tertinggi</dt>
              <dd className="text-3xl font-black">{meterLevelLabel(history.bestLevel)}</dd>
              <dd className="text-sm text-slate-700">dari {history.totalAttempts} tes</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 max-w-prose text-sm leading-6 text-slate-700">Cek perkiraan levelmu dari N5 sampai N1 dalam sekitar 10 menit.</p>
        )}
      </div>
      <Link href={METER_PATH} className="neo-button bg-neo-blue text-neo-ink">{last ? "Tes lagi" : "Mulai tes"}<ArrowRight className="size-4" aria-hidden="true" /></Link>
    </section>
  );
}
