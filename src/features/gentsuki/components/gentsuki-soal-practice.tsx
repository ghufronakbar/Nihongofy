"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CloudCheck, LogIn, RotateCcw, Shuffle, Target, Trophy } from "lucide-react";
import { FuriganaScope } from "@/components/furigana-scope";
import { syncSessionHint } from "@/lib/session-hint";
import { cn } from "@/lib/utils";
import { getGentsukiChapterProgressAction, recordGentsukiSoalAnswerAction } from "../actions";
import type { GentsukiAnswer, GentsukiAnswers } from "../mock-test";
import { chapterMastery, type ChapterMastery, type GentsukiSoalProgressEntry } from "../progress";
import { GENTSUKI_CHAPTER_COUNT, type GentsukiSoal } from "../schemas";
import { gentsukiChapterPath } from "./gentsuki-chapter-header";
import { GentsukiAnswerButtons, GentsukiFeedback, GentsukiSoalBadges, GentsukiStatement } from "./gentsuki-content";
import { ShortcutHint, useKeyboardShortcuts } from "./use-keyboard-shortcuts";
import { loginHref, useSignedInData, type SignedInData } from "./use-signed-in-data";

type RoundKind = "urut" | "acak" | "ulang" | "perlu";

const ROUND_LABELS: Record<RoundKind, string> = {
  urut: "Urutan buku",
  acak: "Urutan acak",
  ulang: "Ulangi yang salah",
  perlu: "Belum dikuasai",
};

type SavedProgress = ReadonlyMap<string, GentsukiSoalProgressEntry>;

function shuffled<T>(values: readonly T[]): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Latihan 〇/× per bab: satu soal per layar, jawaban dan penjelasan langsung
 * dibuka. Untuk user yang login, setiap jawaban direkam ke `GentsukiSoalProgress`
 * dan progres tersimpan dipakai untuk "Latih yang belum dikuasai"; tamu tetap
 * bisa berlatih tanpa ada yang dikirim ke server.
 */
export function GentsukiSoalPractice({
  soal,
  mediaBaseUrl,
  chapterNumber,
}: {
  soal: GentsukiSoal[];
  mediaBaseUrl: string;
  chapterNumber: number;
}) {
  const byId = useMemo(() => new Map(soal.map((item) => [item.id, item])), [soal]);
  const allIds = useMemo(() => soal.map((item) => item.id), [soal]);
  const loadSaved = useCallback(
    () =>
      getGentsukiChapterProgressAction(chapterNumber).then(
        (rows): SavedProgress | null => rows && new Map(rows.map((row) => [row.soalId, row])),
      ),
    [chapterNumber],
  );
  const [saved, updateSaved] = useSignedInData(`bab-${chapterNumber}`, loadSaved);
  const [saveFailed, setSaveFailed] = useState(false);
  const [queue, setQueue] = useState<string[]>(() => soal.map((item) => item.id));
  const [position, setPosition] = useState(0);
  const [answers, setAnswers] = useState<GentsukiAnswers>({});
  const [round, setRound] = useState<RoundKind>("urut");
  const topRef = useRef<HTMLDivElement>(null);

  const finished = position >= queue.length;
  const current = finished ? undefined : byId.get(queue[position]);
  const currentAnswer = current ? answers[current.id] : undefined;
  const correctCount = queue.filter((id) => answers[id] !== undefined && answers[id] === byId.get(id)?.answer).length;
  const answeredCount = queue.filter((id) => answers[id] !== undefined).length;
  const wrongIds = queue.filter((id) => answers[id] !== undefined && answers[id] !== byId.get(id)?.answer);
  const mastery = saved.status === "ready" ? chapterMastery(allIds, saved.data) : null;

  function scrollToTop() {
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function startRound(ids: string[], kind: RoundKind) {
    setQueue(ids);
    setPosition(0);
    setAnswers({});
    setRound(kind);
    scrollToTop();
  }

  function answer(value: GentsukiAnswer) {
    if (!current || currentAnswer) return;
    const soalId = current.id;
    setAnswers((previous) => ({ ...previous, [soalId]: value }));
    if (saved.status === "guest") return;

    const correct = value === current.answer;
    updateSaved((previous) => {
      const next = new Map(previous);
      const entry = previous.get(soalId);
      next.set(soalId, {
        soalId,
        lastCorrect: correct,
        correctCount: (entry?.correctCount ?? 0) + (correct ? 1 : 0),
        wrongCount: (entry?.wrongCount ?? 0) + (correct ? 0 : 1),
      });
      return next;
    });
    recordGentsukiSoalAnswerAction({ chapter: chapterNumber, soalId, answer: value }).then(
      (result) => {
        if (!result.ok) setSaveFailed(true);
        // Penanda login basi: action sudah menghapus cookie-nya.
        else if (!result.saved) syncSessionHint();
      },
      () => setSaveFailed(true),
    );
  }

  function next() {
    setPosition((value) => value + 1);
    scrollToTop();
  }

  function previous() {
    setPosition((value) => Math.max(0, value - 1));
    scrollToTop();
  }

  // Tanpa pindah otomatis: penjelasan perlu dibaca dulu, lalu → atau Enter.
  useKeyboardShortcuts({
    v: () => answer("O"),
    x: () => answer("X"),
    ArrowRight: () => {
      if (currentAnswer) next();
    },
    Enter: () => {
      if (currentAnswer) next();
    },
    ArrowLeft: () => {
      if (position > 0) previous();
    },
  });

  return (
    <div ref={topRef} className="scroll-mt-24">
      <SavedProgressPanel
        state={saved}
        mastery={mastery}
        loginPath={gentsukiChapterPath(chapterNumber, "soal")}
        saveFailed={saveFailed}
        onPractice={(ids) => startRound(ids, "perlu")}
      />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-bold text-foreground/70">
          {ROUND_LABELS[round]} · {queue.length} soal
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="neo-button min-h-10 bg-white px-3 py-2 text-xs text-black"
            onClick={() => startRound(shuffled(soal.map((item) => item.id)), "acak")}
          >
            <Shuffle className="size-4" aria-hidden="true" />
            Acak soal
          </button>
          <button
            type="button"
            className="neo-button min-h-10 bg-white px-3 py-2 text-xs text-black"
            onClick={() => startRound(soal.map((item) => item.id), "urut")}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Mulai ulang
          </button>
        </div>
      </div>

      <div className="mb-6">
        <div className="flex justify-between text-xs font-bold text-foreground/65">
          <span>
            {finished ? "Selesai" : `Soal ${position + 1} dari ${queue.length}`}
          </span>
          <span>
            Benar {correctCount} / {answeredCount}
          </span>
        </div>
        <div
          className="mt-2 h-3 overflow-hidden rounded-full border-2 border-neo-ink bg-white"
          role="progressbar"
          aria-label="Progres latihan"
          aria-valuemin={0}
          aria-valuemax={queue.length}
          aria-valuenow={answeredCount}
        >
          <div
            className="h-full bg-neo-blue transition-[width]"
            style={{ width: `${queue.length ? (answeredCount / queue.length) * 100 : 0}%` }}
          />
        </div>
      </div>

      {current ? (
        <FuriganaScope>
          {/* key per soal: isi soal dipasang ulang saat pindah, jadi "Lihat terjemahan" selalu tertutup lagi. */}
          <article key={current.id} className="neo-surface grid gap-6 p-5 md:p-8" aria-label={`Soal ${position + 1}`}>
            <GentsukiSoalBadges soal={current} />
            <GentsukiStatement
              statement={current.statement}
              translation={current.translation}
              image={current.image}
              mediaBaseUrl={mediaBaseUrl}
            />
            <GentsukiAnswerButtons
              value={currentAnswer}
              onAnswer={answer}
              disabled={currentAnswer !== undefined}
              correctAnswer={currentAnswer ? current.answer : undefined}
              showShortcuts={!currentAnswer}
            />
            {currentAnswer ? (
              <GentsukiFeedback soal={current} userAnswer={currentAnswer} mediaBaseUrl={mediaBaseUrl} />
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-3">
              {position > 0 ? (
                <button type="button" className="neo-button bg-white text-black" onClick={previous}>
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Sebelumnya
                </button>
              ) : (
                <span />
              )}
              {currentAnswer ? (
                <button type="button" className="neo-button bg-neo-blue text-black" onClick={next}>
                  {position + 1 < queue.length ? "Soal berikutnya" : "Lihat hasil"}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
            <ShortcutHint
              items={[
                { keys: ["V"], label: "benar" },
                { keys: ["X"], label: "salah" },
                { keys: ["→", "Enter"], label: "soal berikutnya" },
                { keys: ["←"], label: "sebelumnya" },
              ]}
            />
          </article>
        </FuriganaScope>
      ) : (
        <section className="neo-surface grid gap-5 p-6 md:p-8" aria-live="polite">
          <div className="flex items-center gap-4">
            <span className="grid size-14 place-items-center rounded-lg border-[3px] border-neo-ink bg-neo-yellow text-black">
              <Trophy className="size-7" strokeWidth={2.5} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-2xl font-black">Latihan selesai</h2>
              <p className="font-bold text-foreground/70">
                Benar {correctCount} dari {queue.length} soal (
                {queue.length ? Math.round((correctCount / queue.length) * 100) : 0}%)
              </p>
              {mastery ? (
                <p className="text-sm font-bold text-foreground/60">
                  Tersimpan: {mastery.mastered} dari {mastery.total} soal bab ini sudah dikuasai.
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {wrongIds.length > 0 ? (
              <button
                type="button"
                className="neo-button bg-neo-coral text-black"
                onClick={() => startRound(wrongIds, "ulang")}
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Ulangi yang salah ({wrongIds.length})
              </button>
            ) : null}
            {mastery && mastery.needsPractice.length > 0 && round !== "ulang" ? (
              <button
                type="button"
                className="neo-button bg-neo-yellow text-black"
                onClick={() => startRound(mastery.needsPractice, "perlu")}
              >
                <Target className="size-4" aria-hidden="true" />
                Latih yang belum dikuasai ({mastery.needsPractice.length})
              </button>
            ) : null}
            <button
              type="button"
              className={cn("neo-button text-black", wrongIds.length ? "bg-white" : "bg-neo-green")}
              onClick={() => startRound(shuffled(soal.map((item) => item.id)), "acak")}
            >
              <Shuffle className="size-4" aria-hidden="true" />
              Ulangi semua (acak)
            </button>
            {chapterNumber < GENTSUKI_CHAPTER_COUNT ? (
              <Link href={`/gentsuki/bab/${chapterNumber + 1}`} className="neo-button bg-neo-blue text-black">
                Lanjut ke Bab {chapterNumber + 1}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            ) : (
              <Link href="/gentsuki/mock-test" className="neo-button bg-neo-blue text-black">
                Coba mock test
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function SavedProgressPanel({
  state,
  mastery,
  loginPath,
  saveFailed,
  onPractice,
}: {
  state: SignedInData<SavedProgress>;
  mastery: ChapterMastery | null;
  loginPath: string;
  saveFailed: boolean;
  onPractice: (ids: string[]) => void;
}) {
  const failedNote = saveFailed ? (
    <p className="text-sm font-bold text-neo-coral" role="status">
      Sebagian jawaban gagal disimpan. Periksa koneksi lalu lanjutkan; latihan tetap berjalan.
    </p>
  ) : null;

  if (state.status === "guest") {
    return (
      <p className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-foreground/70">
        <LogIn className="size-4" aria-hidden="true" />
        <Link href={loginHref(loginPath)} prefetch={false} className="underline underline-offset-4">
          Masuk
        </Link>
        supaya soal yang sudah kamu kuasai tercatat dan bisa dilanjutkan nanti.
      </p>
    );
  }
  if (state.status === "error") {
    return (
      <div className="mb-5 grid gap-1">
        <p className="text-sm font-bold text-foreground/70">
          Progres tersimpan gagal dimuat. Jawaban baru tetap dicoba disimpan.
        </p>
        {failedNote}
      </div>
    );
  }
  if (!mastery) return null;

  const percent = mastery.total ? Math.round((mastery.mastered / mastery.total) * 100) : 0;
  const allMastered = mastery.needsPractice.length === 0;
  // Bila belum ada yang dijawab, "belum dikuasai" sama dengan seluruh bab.
  const canPracticeRest = !allMastered && mastery.answered > 0;
  return (
    <section className="neo-surface mb-6 grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:items-center" aria-label="Progres tersimpan">
      <div className="grid gap-2">
        <p className="flex items-center gap-2 text-sm font-black">
          <CloudCheck className="size-4" aria-hidden="true" />
          Progres tersimpan
        </p>
        <p className="text-sm font-bold text-foreground/70">
          Dikuasai {mastery.mastered}/{mastery.total} · dijawab {mastery.answered}/{mastery.total}
          {allMastered ? " · semua soal bab ini sudah dikuasai" : ""}
        </p>
        <div
          className="h-2.5 overflow-hidden rounded-full border-2 border-neo-ink bg-white"
          role="progressbar"
          aria-label="Soal yang dikuasai"
          aria-valuemin={0}
          aria-valuemax={mastery.total}
          aria-valuenow={mastery.mastered}
        >
          <div className="h-full bg-neo-green" style={{ width: `${percent}%` }} />
        </div>
        {failedNote}
      </div>
      {canPracticeRest ? (
        <button
          type="button"
          className="neo-button min-h-10 bg-neo-yellow px-4 py-2 text-sm text-black"
          onClick={() => onPractice(mastery.needsPractice)}
        >
          <Target className="size-4" aria-hidden="true" />
          Latih yang belum dikuasai ({mastery.needsPractice.length})
        </button>
      ) : null}
    </section>
  );
}
