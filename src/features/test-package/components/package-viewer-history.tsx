"use client";

import Link from "next/link";
import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Calendar, CheckCircle2 } from "lucide-react";
import { JLPT_SECTION_LABELS } from "@/constants/jlpt";
import { useSignedInHint } from "@/hooks/use-signed-in-hint";
import { syncSessionHint } from "@/lib/session-hint";
import { formatInTimeZone } from "@/lib/time-zone";
import { getTestPackageViewerHistoryAction, type TestPackageViewerHistory } from "../actions";

// Halaman /test-package/[id] dirender statis untuk semua pengunjung. Riwayat
// attempt adalah data pribadi, jadi diminta dari browser lewat satu Server
// Action — dan hanya bila ada penanda login, supaya tamu dan crawler tidak
// memanggil server sama sekali.

type ViewerState =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "error" }
  | { status: "ready"; history: TestPackageViewerHistory };

const ViewerHistoryContext = createContext<ViewerState>({ status: "loading" });

type Fetched = { testPackageId: number } & (
  | { history: TestPackageViewerHistory | null }
  | { error: true }
);

export function TestPackageViewerProvider({
  testPackageId,
  children,
}: {
  testPackageId: number;
  children: ReactNode;
}) {
  const signedIn = useSignedInHint();
  const [fetched, setFetched] = useState<Fetched | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    getTestPackageViewerHistoryAction(testPackageId).then(
      (history) => {
        if (cancelled) return;
        // Penanda basi: action sudah menghapus cookie-nya, samakan atribut <html>.
        if (!history) syncSessionHint();
        setFetched({ testPackageId, history });
      },
      () => {
        if (!cancelled) setFetched({ testPackageId, error: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [signedIn, testPackageId]);

  let state: ViewerState;
  if (signedIn === null) state = { status: "loading" };
  else if (!signedIn) state = { status: "guest" };
  else if (!fetched || fetched.testPackageId !== testPackageId) state = { status: "loading" };
  else if ("error" in fetched) state = { status: "error" };
  // Penanda basi (sesi sudah berakhir): perlakukan sebagai tamu.
  else if (!fetched.history) state = { status: "guest" };
  else state = { status: "ready", history: fetched.history };

  return <ViewerHistoryContext value={state}>{children}</ViewerHistoryContext>;
}

function useViewerHistory() {
  return use(ViewerHistoryContext);
}

/** Jumlah attempt viewer; `…` selama dimuat, 0 untuk tamu. */
export function ViewerAttemptCount() {
  const state = useViewerHistory();
  if (state.status === "loading") return <span aria-busy="true">…</span>;
  return <>{state.status === "ready" ? state.history.attempts.length : 0}</>;
}

export function ViewerAttemptList() {
  const state = useViewerHistory();

  if (state.status === "loading") {
    return (
      <div
        className="h-24 animate-pulse rounded-lg border-2 border-dashed border-neo-ink/30 bg-neo-paper/50"
        aria-busy="true"
        aria-label="Memuat riwayat"
      />
    );
  }

  if (state.status === "error") {
    return (
      <div className="rounded-lg border-2 border-dashed border-neo-ink/30 bg-neo-paper/50 p-8 text-center">
        <p className="text-sm font-bold text-foreground/70">
          Riwayat gagal dimuat. Muat ulang halaman untuk mencoba lagi.
        </p>
      </div>
    );
  }

  if (state.status === "guest" || state.history.attempts.length === 0) {
    return (
      <div className="rounded-lg border-2 border-dashed border-neo-ink/30 p-8 text-center bg-neo-paper/50">
        <p className="font-bold text-sm text-foreground/70">
          Kamu belum pernah mengerjakan paket ini. Mulai simulasi pertamamu di atas!
        </p>
      </div>
    );
  }

  const { attempts, timeZone } = state.history;
  return (
    <div className="space-y-3">
      {attempts.map((attempt) => (
        <div
          key={attempt.id}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 border-neo-ink bg-white p-4 shadow-neo-sm rounded-lg hover:bg-neo-paper/50 transition-colors"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-black text-base text-neo-ink">
                {attempt.sectionScope
                  ? `Latihan ${JLPT_SECTION_LABELS[attempt.sectionScope]}`
                  : "Mock Test Penuh"}
              </span>
              <span
                className={`border-2 border-neo-ink px-2.5 py-0.5 font-mono text-[10px] font-black uppercase shadow-neo-sm ${
                  attempt.status === "COMPLETED"
                    ? "bg-neo-green text-black"
                    : "bg-neo-yellow text-black"
                }`}
              >
                {attempt.status === "COMPLETED" ? "Selesai" : "Sedang Dikerjakan"}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground/60">
              <Calendar className="size-3.5" />
              <span>
                Mulai:{" "}
                {formatInTimeZone(attempt.startedAt, timeZone, {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {attempt.status === "COMPLETED" ? (
              <>
                <Link
                  href={`/result/${attempt.id}`}
                  className="neo-button !min-h-9 !px-3.5 !py-1.5 bg-neo-blue text-white text-xs font-black"
                >
                  <CheckCircle2 className="size-3.5" />
                  Hasil
                </Link>
                <Link
                  href={`/result/${attempt.id}/detail`}
                  className="neo-button !min-h-9 !px-3.5 !py-1.5 bg-white text-black text-xs font-black"
                >
                  Review
                </Link>
              </>
            ) : (
              <Link
                href={`/exam/${attempt.id}/${attempt.currentSession}`}
                className="neo-button !min-h-9 !px-4 !py-1.5 bg-neo-yellow text-black text-xs font-black"
              >
                Lanjutkan <ArrowRight className="size-3.5" />
              </Link>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
