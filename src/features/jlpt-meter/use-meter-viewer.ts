"use client";

import { useCallback, useEffect, useState } from "react";
import { useSignedInHint } from "@/hooks/use-signed-in-hint";
import { syncSessionHint } from "@/lib/session-hint";
import { getMeterViewerAction, saveMeterAttemptAction, type MeterViewer } from "./actions";
import { toSaveMeterInput, type MeterSession } from "./engine";
import type { MeterHistory } from "./server/history";

const SAVED_KEY = "nihongofy:jlpt-meter:saved";

function wasSaved(clientKey: string) {
  try { return window.sessionStorage.getItem(SAVED_KEY) === clientKey; } catch { return false; }
}

function markSaved(clientKey: string) {
  try { window.sessionStorage.setItem(SAVED_KEY, clientKey); } catch { /* server tetap menolak baris ganda */ }
}

export type MeterSaveState =
  | { status: "guest" | "saving" | "saved" }
  | { status: "error"; message: string };

type SaveOutcome = { clientKey: string; error: string | null };

/**
 * Data akun untuk halaman statis /jlpt-meter: nama, riwayat, dan penyimpanan
 * hasil. Tamu (tanpa penanda login) tidak memanggil server sama sekali; bila ia
 * login lalu kembali di tab yang sama, hasil terakhirnya ikut tersimpan.
 */
export function useMeterViewer(session: MeterSession | null) {
  const signedIn = useSignedInHint();
  // undefined = belum dimuat, null = penanda login ternyata basi.
  const [viewer, setViewer] = useState<MeterViewer | null | undefined>(undefined);
  const [historyFailed, setHistoryFailed] = useState(false);
  const [savedHistory, setSavedHistory] = useState<MeterHistory | null>(null);
  const [outcome, setOutcome] = useState<SaveOutcome | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    getMeterViewerAction().then(
      (result) => {
        if (cancelled) return;
        if (!result) syncSessionHint();
        setViewer(result);
      },
      () => { if (!cancelled) setHistoryFailed(true); },
    );
    return () => { cancelled = true; };
  }, [signedIn]);

  const finished = session?.finishedAt != null ? session : null;
  useEffect(() => {
    if (!signedIn || !finished || wasSaved(finished.clientKey)) return;
    const { clientKey } = finished;
    let cancelled = false;
    saveMeterAttemptAction(toSaveMeterInput(finished)).then(
      (result) => {
        if (result.ok) markSaved(clientKey);
        if (cancelled) return;
        if (result.ok) {
          setSavedHistory(result.history);
          setHistoryFailed(false);
          setOutcome({ clientKey, error: null });
        } else if (result.reason === "guest") {
          syncSessionHint();
          setViewer(null);
        } else setOutcome({ clientKey, error: result.message });
      },
      () => { if (!cancelled) setOutcome({ clientKey, error: "Hasil belum tersimpan. Periksa koneksi lalu coba lagi." }); },
    );
    return () => { cancelled = true; };
  }, [signedIn, finished, attempt]);

  const retrySave = useCallback(() => {
    setOutcome(null);
    setAttempt((value) => value + 1);
  }, []);

  const isGuest = signedIn === false || viewer === null;
  let save: MeterSaveState = { status: "saving" };
  if (isGuest) save = { status: "guest" };
  else if (finished && signedIn) {
    if (outcome?.clientKey === finished.clientKey) save = outcome.error === null ? { status: "saved" } : { status: "error", message: outcome.error };
    else if (wasSaved(finished.clientKey)) save = { status: "saved" };
  }

  return {
    isGuest,
    displayName: viewer?.displayName ?? null,
    history: savedHistory ?? viewer?.history ?? null,
    historyFailed: historyFailed && !savedHistory,
    save,
    retrySave,
  };
}

export type MeterViewerState = ReturnType<typeof useMeterViewer>;
