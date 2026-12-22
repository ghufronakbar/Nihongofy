"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  answerMeterQuestion,
  createMeterSession,
  restoreMeterSession,
  undoMeterAnswer,
  type MeterChoice,
  type MeterSession,
} from "./engine";

const SESSION_KEY = "nihongofy:jlpt-meter:v2";
/** Id soal yang pernah tampil di perangkat ini, supaya tes berikutnya memakai soal lain. */
const SEEN_KEY = "nihongofy:jlpt-meter:seen";
/** Ketukan ganda pada satu pilihan tidak boleh ikut menjawab soal berikutnya. */
const ANSWER_COOLDOWN_MS = 250;

function readSeen(): Set<string> {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]");
    return new Set(Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function rememberSeen(session: MeterSession) {
  try {
    const shown = session.questions.slice(0, session.answers.length + (session.finishedAt === null ? 1 : 0));
    window.localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...readSeen(), ...shown.map((question) => question.id)])]));
  } catch {
    // Tanpa penyimpanan, soal tetap acak; hanya bisa terulang.
  }
}

/** Tes yang sedang berjalan. Disimpan di `sessionStorage` supaya aman saat halaman dimuat ulang. */
export function useJlptMeter() {
  const [session, setSession] = useState<MeterSession | null>(null);
  const [ready, setReady] = useState(false);
  const current = useRef<MeterSession | null>(null);
  const lastAnswerAt = useRef(0);

  const commit = useCallback((next: MeterSession | null) => {
    current.current = next;
    setSession(next);
    try {
      if (next) window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
      else window.sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Tes tetap berjalan di memori.
    }
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const raw = window.sessionStorage.getItem(SESSION_KEY);
        const saved = raw ? restoreMeterSession(JSON.parse(raw)) : null;
        if (saved) {
          current.current = saved;
          setSession(saved);
        }
      } catch {
        // Isi rusak: mulai dari awal.
      }
      setReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const start = useCallback(() => {
    if (current.current) rememberSeen(current.current);
    commit(createMeterSession({ clientKey: crypto.randomUUID(), now: Date.now(), seen: readSeen() }));
  }, [commit]);

  const answer = useCallback((questionId: string, choice: MeterChoice) => {
    const latest = current.current;
    const now = Date.now();
    if (!latest || now - lastAnswerAt.current < ANSWER_COOLDOWN_MS) return;
    const next = answerMeterQuestion(latest, questionId, choice, now);
    if (next === latest) return;
    lastAnswerAt.current = now;
    commit(next);
  }, [commit]);

  const undo = useCallback(() => {
    if (current.current) commit(undoMeterAnswer(current.current));
  }, [commit]);

  const reset = useCallback(() => {
    if (current.current) rememberSeen(current.current);
    commit(null);
  }, [commit]);

  return { session, ready, start, answer, undo, reset };
}
