"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Clock, Flag, ListChecks, RotateCcw } from "lucide-react";
import { z } from "zod";
import { FuriganaScope } from "@/components/furigana-scope";
import { JapaneseText } from "@/components/japanese-text";
import { cn } from "@/lib/utils";
import {
  MOCK_TEST_DURATION_SECONDS,
  MOCK_TEST_PASS_SCORE,
  formatCountdown,
  groupMockQuestions,
  isMockQuestionAnswered,
  isMockQuestionCorrect,
  mockQuestionPoints,
  orderMockQuestions,
  scoreMockTest,
  shuffleMockQuestions,
  type GentsukiAnswer,
  type MockQuestion,
} from "../mock-test";
import type { GentsukiSimulationTest } from "../schemas";
import {
  GentsukiAnswerButtons,
  GentsukiFeedback,
  GentsukiImage,
  GentsukiSoalBadges,
  GentsukiStatement,
} from "./gentsuki-content";

// Progres disimpan per tab browser (sessionStorage) supaya refresh tidak
// mengulang tes; tidak ada yang dikirim ke server.
const STORAGE_PREFIX = "nihongofy:gentsuki-mock:";

const StoredSessionSchema = z.object({
  v: z.literal(1),
  order: z.array(z.string()).min(1),
  answers: z.record(z.string(), z.enum(["O", "X"])),
  startedAt: z.number().int().positive(),
  finishedAt: z.number().int().positive().nullable(),
});

type StoredSession = z.infer<typeof StoredSessionSchema>;

function deadline(session: StoredSession): number {
  return session.startedAt + MOCK_TEST_DURATION_SECONDS * 1000;
}

export function GentsukiMockTest({ test, mediaBaseUrl }: { test: GentsukiSimulationTest; mediaBaseUrl: string }) {
  const questions = useMemo(() => groupMockQuestions(test.items), [test.items]);
  const storageKey = `${STORAGE_PREFIX}${test.number}`;
  const [session, setSession] = useState<StoredSession | null>(null);
  const [ready, setReady] = useState(false);
  const [storageWarning, setStorageWarning] = useState(false);
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(0);
  const [confirmingFinish, setConfirmingFinish] = useState(false);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const latest = useRef<StoredSession | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const ordered = useMemo(() => (session ? orderMockQuestions(questions, session.order) : null), [questions, session]);

  const commit = useCallback(
    (next: StoredSession | null) => {
      latest.current = next;
      setSession(next);
      try {
        if (next) window.sessionStorage.setItem(storageKey, JSON.stringify(next));
        else window.sessionStorage.removeItem(storageKey);
      } catch {
        setStorageWarning(true);
      }
    },
    [storageKey],
  );

  const scrollToTop = useCallback(() => {
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const raw = window.sessionStorage.getItem(storageKey);
        if (raw) {
          let value: unknown;
          try {
            value = JSON.parse(raw);
          } catch {
            value = null;
          }
          const parsed = StoredSessionSchema.safeParse(value);
          const valid =
            parsed.success &&
            parsed.data.startedAt <= Date.now() &&
            orderMockQuestions(questions, parsed.data.order) !== null;
          if (valid) {
            latest.current = parsed.data;
            setSession(parsed.data);
          } else {
            window.sessionStorage.removeItem(storageKey);
          }
        }
      } catch {
        setStorageWarning(true);
      }
      setNow(Date.now());
      setReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [questions, storageKey]);

  // Waktu dihitung dari `startedAt`, jadi tetap benar setelah refresh atau tab di latar belakang.
  useEffect(() => {
    if (!session || session.finishedAt !== null) return;
    const tick = () => {
      const current = latest.current;
      const time = Date.now();
      setNow(time);
      if (current && current.finishedAt === null && time >= deadline(current)) {
        commit({ ...current, finishedAt: deadline(current) });
        setConfirmingFinish(false);
      }
    };
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [session, commit]);

  function start() {
    const order = shuffleMockQuestions(questions).map((question) => question.key);
    commit({ v: 1, order, answers: {}, startedAt: Date.now(), finishedAt: null });
    setIndex(0);
    setNow(Date.now());
    setConfirmingFinish(false);
    setOnlyWrong(false);
    scrollToTop();
  }

  function answer(itemId: string, value: GentsukiAnswer) {
    const current = latest.current;
    if (!current || current.finishedAt !== null) return;
    commit({ ...current, answers: { ...current.answers, [itemId]: value } });
  }

  function finish() {
    const current = latest.current;
    if (!current || current.finishedAt !== null) return;
    commit({ ...current, finishedAt: Math.min(Date.now(), deadline(current)) });
    setConfirmingFinish(false);
    scrollToTop();
  }

  function goTo(nextIndex: number) {
    setIndex(nextIndex);
    setConfirmingFinish(false);
    scrollToTop();
  }

  if (!session || !ordered) {
    return (
      <div ref={topRef} className="scroll-mt-24">
        <MockTestIntro test={test} questions={questions} ready={ready} onStart={start} />
      </div>
    );
  }

  const score = scoreMockTest(ordered, session.answers);

  if (session.finishedAt !== null) {
    const used = Math.round((session.finishedAt - session.startedAt) / 1000);
    const reviewed = onlyWrong
      ? ordered.filter((question) => !isMockQuestionCorrect(question, session.answers))
      : ordered;
    return (
      <div ref={topRef} className="grid scroll-mt-24 gap-8">
        <section className="neo-surface grid gap-6 p-6 md:p-8" aria-live="polite">
          <div className="flex flex-wrap items-center gap-5">
            <p className="text-6xl leading-none font-black tracking-[-0.04em] md:text-7xl">
              {score.score}
              <span className="text-3xl text-foreground/50 md:text-4xl"> / {score.maxScore}</span>
            </p>
            <span
              className={cn(
                "rounded-lg border-[3px] border-neo-ink px-4 py-2 text-xl font-black text-black shadow-neo-sm",
                score.passed ? "bg-neo-green" : "bg-neo-coral",
              )}
            >
              {score.passed ? "LULUS" : "BELUM LULUS"}
            </span>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="font-bold text-foreground/60">Batas lulus</dt>
              <dd className="text-lg font-black">{MOCK_TEST_PASS_SCORE} poin</dd>
            </div>
            <div>
              <dt className="font-bold text-foreground/60">Soal benar</dt>
              <dd className="text-lg font-black">
                {score.correctQuestions} / {score.totalQuestions}
              </dd>
            </div>
            <div>
              <dt className="font-bold text-foreground/60">Waktu dipakai</dt>
              <dd className="text-lg font-black">{formatCountdown(used)}</dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="neo-button bg-neo-blue text-black" onClick={start}>
              <RotateCcw className="size-4" aria-hidden="true" />
              Ulangi dengan urutan baru
            </button>
            <Link href="/gentsuki/mock-test" className="neo-button bg-white text-black">
              <ListChecks className="size-4" aria-hidden="true" />
              Pilih tes lain
            </Link>
          </div>
        </section>

        <section className="grid gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-3xl font-black">Pembahasan</h2>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold">
              <input
                type="checkbox"
                className="size-4 accent-neo-ink"
                checked={onlyWrong}
                onChange={(event) => setOnlyWrong(event.target.checked)}
              />
              Hanya yang salah atau tidak dijawab
            </label>
          </div>
          {reviewed.length === 0 ? (
            <p className="neo-surface p-6 font-bold">Semua soal benar. Mantap!</p>
          ) : (
            <FuriganaScope>
              <ol className="grid gap-5">
                {reviewed.map((question) => (
                  <MockReviewItem
                    key={question.key}
                    question={question}
                    position={ordered.indexOf(question) + 1}
                    answers={session.answers}
                    mediaBaseUrl={mediaBaseUrl}
                  />
                ))}
              </ol>
            </FuriganaScope>
          )}
        </section>
      </div>
    );
  }

  const safeIndex = Math.min(index, ordered.length - 1);
  const question = ordered[safeIndex];
  const remaining = (deadline(session) - (now || session.startedAt)) / 1000;
  const unanswered = ordered.length - score.answeredQuestions;

  return (
    <div ref={topRef} className="grid scroll-mt-40 gap-6">
      <div className="sticky top-[76px] z-30 -mx-4 border-b-[3px] border-neo-ink bg-background/95 px-4 py-3 backdrop-blur-sm sm:mx-0 sm:rounded-lg sm:border-[3px] sm:shadow-neo-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p
            className={cn(
              "inline-flex items-center gap-2 rounded-md border-2 border-neo-ink px-3 py-1 font-mono text-lg font-black text-black tabular-nums",
              remaining <= 300 ? "bg-neo-coral" : "bg-neo-yellow",
            )}
            aria-label={`Sisa waktu ${formatCountdown(remaining)}`}
          >
            <Clock className="size-4" aria-hidden="true" />
            {formatCountdown(remaining)}
          </p>
          <p className="text-sm font-bold">
            Terjawab {score.answeredQuestions} / {ordered.length}
          </p>
          <button
            type="button"
            className="neo-button min-h-10 bg-white px-3 py-2 text-xs text-black"
            onClick={() => (unanswered > 0 ? setConfirmingFinish(true) : finish())}
          >
            <Flag className="size-4" aria-hidden="true" />
            Selesai
          </button>
        </div>
      </div>

      {confirmingFinish ? (
        <div className="neo-surface grid gap-3 bg-neo-yellow p-5 text-black" role="alertdialog" aria-label="Konfirmasi selesai">
          <p className="font-extrabold">
            Masih ada {unanswered} soal yang belum dijawab. Soal yang belum dijawab dihitung salah.
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="neo-button bg-neo-coral text-black" onClick={finish}>
              Ya, selesai sekarang
            </button>
            <button type="button" className="neo-button bg-white text-black" onClick={() => setConfirmingFinish(false)}>
              Lanjut mengerjakan
            </button>
          </div>
        </div>
      ) : null}

      {storageWarning ? (
        <p className="text-sm font-bold text-foreground/70">
          Browser menolak penyimpanan sementara, jadi progres akan hilang bila halaman dimuat ulang.
        </p>
      ) : null}

      <FuriganaScope>
        <article className="neo-surface grid gap-6 p-5 md:p-8" aria-label={`Soal ${safeIndex + 1}`}>
          <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
            <span className="rounded-md border-2 border-neo-ink bg-neo-blue px-2 py-0.5 text-black">
              Soal {safeIndex + 1} / {ordered.length}
            </span>
            {question.kind === "illustration" ? (
              <span className="rounded-md border-2 border-neo-ink bg-white px-2 py-0.5 text-black">
                Soal ilustrasi · 2 poin bila (1)–(3) benar semua
              </span>
            ) : null}
          </div>
          {question.kind === "text" ? (
            <>
              <GentsukiStatement
                statement={question.item.statement}
                translation={question.item.translation}
                image={question.item.image}
                mediaBaseUrl={mediaBaseUrl}
              />
              <GentsukiAnswerButtons
                value={session.answers[question.item.id]}
                onAnswer={(value) => answer(question.item.id, value)}
              />
            </>
          ) : (
            <IllustrationQuestion
              question={question}
              mediaBaseUrl={mediaBaseUrl}
              renderAnswer={(itemId) => (
                <GentsukiAnswerButtons
                  size="md"
                  value={session.answers[itemId]}
                  onAnswer={(value) => answer(itemId, value)}
                />
              )}
            />
          )}
          <div className="flex justify-between gap-3">
            <button
              type="button"
              className="neo-button bg-white text-black"
              disabled={safeIndex === 0}
              onClick={() => goTo(safeIndex - 1)}
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Sebelumnya
            </button>
            {safeIndex + 1 < ordered.length ? (
              <button type="button" className="neo-button bg-neo-blue text-black" onClick={() => goTo(safeIndex + 1)}>
                Berikutnya
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                className="neo-button bg-neo-green text-black"
                onClick={() => (unanswered > 0 ? setConfirmingFinish(true) : finish())}
              >
                <Flag className="size-4" aria-hidden="true" />
                Selesai & lihat skor
              </button>
            )}
          </div>
        </article>
      </FuriganaScope>

      <nav aria-label="Daftar soal" className="neo-surface p-4">
        <p className="mb-3 text-xs font-bold tracking-[0.08em] uppercase text-foreground/60">Lompat ke soal</p>
        <ol className="grid grid-cols-8 gap-2 sm:grid-cols-12">
          {ordered.map((item, itemIndex) => {
            const answered = isMockQuestionAnswered(item, session.answers);
            return (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => goTo(itemIndex)}
                  aria-current={itemIndex === safeIndex ? "step" : undefined}
                  aria-label={`Soal ${itemIndex + 1}${answered ? ", sudah dijawab" : ""}`}
                  className={cn(
                    "grid h-9 w-full place-items-center rounded-md border-2 border-neo-ink text-xs font-black text-black",
                    answered ? "bg-neo-blue" : "bg-white",
                    itemIndex === safeIndex && "ring-[3px] ring-neo-yellow ring-offset-1",
                  )}
                >
                  {itemIndex + 1}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}

function MockTestIntro({
  test,
  questions,
  ready,
  onStart,
}: {
  test: GentsukiSimulationTest;
  questions: MockQuestion[];
  ready: boolean;
  onStart: () => void;
}) {
  const textCount = questions.filter((question) => question.kind === "text").length;
  const illustrationCount = questions.length - textCount;
  const maxScore = questions.reduce((total, question) => total + mockQuestionPoints(question), 0);
  return (
    <section className="neo-surface grid gap-6 p-6 md:p-8">
      <h2 className="text-3xl font-black">Aturan tes</h2>
      <ul className="grid gap-3 text-base leading-7">
        <li>
          <strong>{questions.length} soal 〇/×</strong>: {textCount} soal teks (1 poin) dan {illustrationCount} soal
          ilustrasi (2 poin bila ketiga pernyataannya benar). Total {maxScore} poin.
        </li>
        <li>
          <strong>Waktu {MOCK_TEST_DURATION_SECONDS / 60} menit.</strong> Tes otomatis selesai saat waktu habis.
        </li>
        <li>
          <strong>Lulus dengan {MOCK_TEST_PASS_SCORE} poin</strong> atau lebih, sama seperti ujian tulis SIM gentsuki.
        </li>
        <li>Urutan soal teks diacak setiap kali mulai. Soal ilustrasi tetap di akhir seperti ujian aslinya.</li>
        <li>Kunci dan pembahasan baru terlihat setelah tes selesai.</li>
      </ul>
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className="neo-button bg-neo-blue px-7 py-3.5 text-base text-black" disabled={!ready} onClick={onStart}>
          Mulai Tes {test.number}
          <ArrowRight className="size-5" aria-hidden="true" />
        </button>
        <p className="text-sm text-foreground/65">Progres tersimpan di tab ini, jadi aman bila halaman dimuat ulang.</p>
      </div>
    </section>
  );
}

function IllustrationQuestion({
  question,
  mediaBaseUrl,
  renderAnswer,
}: {
  question: Extract<MockQuestion, { kind: "illustration" }>;
  mediaBaseUrl: string;
  renderAnswer: (itemId: string) => React.ReactNode;
}) {
  const illustration = question.items[0].illustration;
  if (!illustration) return null;
  return (
    <div className="grid gap-5">
      <p lang="ja" className="font-japanese text-lg leading-9 font-bold">
        <JapaneseText text={illustration.prompt} />
      </p>
      <p className="-mt-3 text-sm text-foreground/65">{illustration.promptTranslation}</p>
      <GentsukiImage
        mediaBaseUrl={mediaBaseUrl}
        file={illustration.scene}
        alt="Adegan soal ilustrasi"
        className="w-full max-w-xl justify-self-start"
      />
      <ol className="grid gap-5">
        {question.items.map((item) => (
          <li key={item.id} className="grid gap-3 border-t-2 border-dashed border-neo-ink/40 pt-4">
            <p className="font-mono text-sm font-black">（{item.illustration?.part}）</p>
            <GentsukiStatement statement={item.statement} translation={item.translation} mediaBaseUrl={mediaBaseUrl} size="md" />
            {renderAnswer(item.id)}
          </li>
        ))}
      </ol>
    </div>
  );
}

function MockReviewItem({
  question,
  position,
  answers,
  mediaBaseUrl,
}: {
  question: MockQuestion;
  position: number;
  answers: Record<string, GentsukiAnswer>;
  mediaBaseUrl: string;
}) {
  const correct = isMockQuestionCorrect(question, answers);
  const points = mockQuestionPoints(question);
  const firstItem = question.kind === "text" ? question.item : question.items[0];
  return (
    <li className="neo-surface grid gap-5 p-5 md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <GentsukiSoalBadges
          soal={firstItem}
          extra={`Soal ${position} · 問${question.number}${question.kind === "illustration" ? " (ilustrasi)" : ""}`}
        />
        <span
          className={cn(
            "rounded-md border-2 border-neo-ink px-2 py-0.5 text-sm font-black text-black",
            correct ? "bg-neo-green" : "bg-neo-coral",
          )}
        >
          {correct ? points : 0} / {points} poin
        </span>
      </div>
      {question.kind === "text" ? (
        <>
          <GentsukiStatement
            statement={question.item.statement}
            translation={question.item.translation}
            image={question.item.image}
            mediaBaseUrl={mediaBaseUrl}
            size="md"
          />
          <GentsukiFeedback soal={question.item} userAnswer={answers[question.item.id]} mediaBaseUrl={mediaBaseUrl} showKey={false} />
        </>
      ) : (
        <IllustrationQuestion
          question={question}
          mediaBaseUrl={mediaBaseUrl}
          renderAnswer={(itemId) => {
            const item = question.items.find((candidate) => candidate.id === itemId);
            return item ? (
              <GentsukiFeedback soal={item} userAnswer={answers[itemId]} mediaBaseUrl={mediaBaseUrl} showKey={false} />
            ) : null;
          }}
        />
      )}
    </li>
  );
}
