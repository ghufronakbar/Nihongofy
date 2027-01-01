"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Clock, CloudCheck, Flag, History, ListChecks, LogIn, RotateCcw } from "lucide-react";
import { z } from "zod";
import { FuriganaScope } from "@/components/furigana-scope";
import { JapaneseText } from "@/components/japanese-text";
import { useSignedInHint } from "@/hooks/use-signed-in-hint";
import { syncSessionHint } from "@/lib/session-hint";
import { formatInTimeZone } from "@/lib/time-zone";
import { cn } from "@/lib/utils";
import { getGentsukiMockHistoryAction, saveGentsukiMockAttemptAction } from "../actions";
import {
  MOCK_TEST_DURATION_SECONDS,
  MOCK_TEST_PASS_SCORE,
  formatCountdown,
  groupMockQuestions,
  illustrationStep,
  isMockQuestionAnswered,
  isMockQuestionCorrect,
  mockQuestionPoints,
  orderMockQuestions,
  scoreMockTest,
  shuffleMockQuestions,
  type GentsukiAnswer,
  type MockQuestion,
} from "../mock-test";
import { clampMockDuration, type GentsukiMockHistory } from "../progress";
import type { GentsukiSimulationTest } from "../schemas";
import {
  GentsukiAnswerButtons,
  GentsukiFeedback,
  GentsukiImage,
  GentsukiSoalBadges,
  GentsukiStatement,
} from "./gentsuki-content";
import { ShortcutHint, useKeyboardShortcuts } from "./use-keyboard-shortcuts";
import { loginHref, useSignedInData, type SignedInData } from "./use-signed-in-data";

// Tes yang sedang berjalan disimpan per tab browser (sessionStorage) supaya
// refresh tidak mengulang tes. Hasil akhir dikirim ke server hanya untuk user
// yang login (`GentsukiMockAttempt`); `clientKey` membuat kiriman ulang tidak
// tercatat dua kali, `saved` mencegah kiriman ulang setelah berhasil.
const STORAGE_PREFIX = "nihongofy:gentsuki-mock:";

const StoredSessionSchema = z.object({
  v: z.literal(2),
  clientKey: z.uuid(),
  order: z.array(z.string()).min(1),
  answers: z.record(z.string(), z.enum(["O", "X"])),
  startedAt: z.number().int().positive(),
  finishedAt: z.number().int().positive().nullable(),
  saved: z.boolean(),
});

type StoredSession = z.infer<typeof StoredSessionSchema>;

function deadline(session: StoredSession): number {
  return session.startedAt + MOCK_TEST_DURATION_SECONDS * 1000;
}

type SaveStatus = { clientKey: string } & ({ status: "error"; message: string } | { status: "guest" });

// Jeda sebelum pindah otomatis, supaya pilihan yang baru ditekan sempat terlihat.
const AUTO_NEXT_DELAY_MS = 300;

/**
 * Pernyataan soal ilustrasi yang menerima V/X: pernyataan yang dipilih terakhir,
 * atau yang pertama belum dijawab, atau (1) bila semua sudah dijawab.
 */
function activePartIndex(
  question: Extract<MockQuestion, { kind: "illustration" }>,
  answers: Record<string, GentsukiAnswer>,
  focus: { key: string; part: number } | null,
): number {
  if (focus?.key === question.key) return focus.part;
  const firstOpen = question.items.findIndex((item) => answers[item.id] === undefined);
  return firstOpen === -1 ? 0 : firstOpen;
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
  const [autoNext, setAutoNext] = useState(true);
  const [partFocus, setPartFocus] = useState<{ key: string; part: number } | null>(null);
  const autoNextTimer = useRef<number | null>(null);
  const latest = useRef<StoredSession | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const signedIn = useSignedInHint();
  const submitted = useRef(new Set<string>());
  const [saveStatus, setSaveStatus] = useState<SaveStatus | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);
  const loadHistory = useCallback(() => getGentsukiMockHistoryAction(test.number), [test.number]);
  const [history] = useSignedInData(`mock-${test.number}-${historyVersion}`, loadHistory);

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

  const submitResult = useCallback(
    (current: StoredSession) => {
      if (current.finishedAt === null) return;
      submitted.current.add(current.clientKey);
      const { clientKey } = current;
      saveGentsukiMockAttemptAction({
        test: test.number,
        clientKey,
        answers: current.answers,
        durationSeconds: clampMockDuration((current.finishedAt - current.startedAt) / 1000),
      }).then(
        (result) => {
          if (!result.ok) {
            setSaveStatus({ clientKey, status: "error", message: result.message });
            return;
          }
          if (!result.saved) {
            // Penanda login basi: action sudah menghapus cookie-nya.
            syncSessionHint();
            setSaveStatus({ clientKey, status: "guest" });
            return;
          }
          const stored = latest.current;
          if (stored?.clientKey === clientKey) commit({ ...stored, saved: true });
          setHistoryVersion((value) => value + 1);
        },
        () => setSaveStatus({ clientKey, status: "error", message: "Koneksi gagal." }),
      );
    },
    [commit, test.number],
  );

  // Hasil yang selesai tetapi belum tersimpan dikirim sekali per tes; termasuk
  // setelah tamu login lalu kembali ke tab yang sama.
  useEffect(() => {
    if (!signedIn || !session || session.finishedAt === null || session.saved) return;
    if (submitted.current.has(session.clientKey)) return;
    submitResult(session);
  }, [signedIn, session, submitResult]);

  function retrySave() {
    const current = latest.current;
    if (!current) return;
    setSaveStatus(null);
    submitResult(current);
  }

  function start() {
    const order = shuffleMockQuestions(questions).map((question) => question.key);
    commit({
      v: 2,
      clientKey: crypto.randomUUID(),
      order,
      answers: {},
      startedAt: Date.now(),
      finishedAt: null,
      saved: false,
    });
    setIndex(0);
    setNow(Date.now());
    setConfirmingFinish(false);
    setOnlyWrong(false);
    scrollToTop();
  }

  const clearAutoNext = useCallback(() => {
    if (autoNextTimer.current !== null) window.clearTimeout(autoNextTimer.current);
    autoNextTimer.current = null;
  }, []);

  useEffect(() => clearAutoNext, [clearAutoNext]);

  function scheduleNext(position: number) {
    if (!autoNext || !ordered || position + 1 >= ordered.length) return;
    clearAutoNext();
    autoNextTimer.current = window.setTimeout(() => {
      autoNextTimer.current = null;
      goTo(position + 1);
    }, AUTO_NEXT_DELAY_MS);
  }

  /**
   * Simpan jawaban lalu pindah otomatis bila soalnya sudah lengkap. Soal
   * ilustrasi baru lengkap setelah ketiga pernyataannya dijawab; sebelum itu
   * fokus V/X bergeser ke pernyataan berikutnya.
   */
  function answer(question: MockQuestion, position: number, itemId: string, value: GentsukiAnswer) {
    const current = latest.current;
    if (!current || current.finishedAt !== null) return;
    const before = current.answers;
    const after = { ...before, [itemId]: value };
    commit({ ...current, answers: after });

    if (question.kind === "text") {
      scheduleNext(position);
      return;
    }
    const itemIds = question.items.map((item) => item.id);
    const step = illustrationStep(itemIds, before, after, itemIds.indexOf(itemId));
    if (step.kind === "focus") {
      setPartFocus({ key: question.key, part: step.part });
      return;
    }
    setPartFocus(null);
    scheduleNext(position);
  }

  function finish() {
    const current = latest.current;
    if (!current || current.finishedAt !== null) return;
    commit({ ...current, finishedAt: Math.min(Date.now(), deadline(current)) });
    setConfirmingFinish(false);
    scrollToTop();
  }

  function goTo(nextIndex: number) {
    clearAutoNext();
    setIndex(nextIndex);
    setPartFocus(null);
    setConfirmingFinish(false);
    scrollToTop();
  }

  // Shortcut hanya aktif selama tes berjalan; hook dipanggil sebelum return awal.
  const running = session !== null && ordered !== null && session.finishedAt === null;
  const currentIndex = ordered ? Math.min(index, ordered.length - 1) : 0;
  const currentQuestion = running && ordered ? ordered[currentIndex] : undefined;

  function answerByKey(value: GentsukiAnswer) {
    if (!currentQuestion || !session) return;
    const itemId =
      currentQuestion.kind === "text"
        ? currentQuestion.item.id
        : currentQuestion.items[activePartIndex(currentQuestion, session.answers, partFocus)].id;
    answer(currentQuestion, currentIndex, itemId, value);
  }

  useKeyboardShortcuts(
    {
      v: () => answerByKey("O"),
      x: () => answerByKey("X"),
      ArrowLeft: () => {
        if (currentIndex > 0) goTo(currentIndex - 1);
      },
      ArrowRight: () => {
        if (ordered && currentIndex + 1 < ordered.length) goTo(currentIndex + 1);
      },
    },
    running,
  );

  if (!session || !ordered) {
    return (
      <div ref={topRef} className="grid scroll-mt-24 gap-8">
        <MockTestIntro test={test} questions={questions} ready={ready} onStart={start} />
        <MockHistoryPanel history={history} loginPath={`/gentsuki/mock-test/${test.number}`} />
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
          <SaveStatusLine
            signedIn={signedIn}
            saved={session.saved}
            status={saveStatus?.clientKey === session.clientKey ? saveStatus : null}
            loginPath={`/gentsuki/mock-test/${test.number}`}
            onRetry={retrySave}
          />
        </section>

        <MockHistoryPanel history={history} loginPath={`/gentsuki/mock-test/${test.number}`} hideGuest />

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

  const safeIndex = currentIndex;
  const question = ordered[safeIndex];
  const activeItemId =
    question.kind === "illustration" ? question.items[activePartIndex(question, session.answers, partFocus)].id : null;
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
        {/* key per soal: isi soal dipasang ulang saat pindah, jadi "Lihat terjemahan" selalu tertutup lagi. */}
        <article key={question.key} className="neo-surface grid gap-6 p-5 md:p-8" aria-label={`Soal ${safeIndex + 1}`}>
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
                onAnswer={(value) => answer(question, safeIndex, question.item.id, value)}
                showShortcuts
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
                  onAnswer={(value) => answer(question, safeIndex, itemId, value)}
                  active={itemId === activeItemId}
                  showShortcuts={itemId === activeItemId}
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
          <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-neo-ink/30 pt-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold">
              <input
                type="checkbox"
                className="size-4 accent-neo-ink"
                checked={autoNext}
                onChange={(event) => {
                  setAutoNext(event.target.checked);
                  if (!event.target.checked) clearAutoNext();
                }}
              />
              Lanjut otomatis setelah menjawab
            </label>
            <ShortcutHint
              items={[
                { keys: ["V"], label: "benar" },
                { keys: ["X"], label: "salah" },
                { keys: ["←", "→"], label: "pindah soal" },
              ]}
            />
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
          <strong>{questions.length} soal 〇/×.</strong>{" "}
          {illustrationCount > 0
            ? `${textCount} soal tunggal bernilai 1 poin per soal. Setiap soal dari ${illustrationCount} skenario ilustrasi bernilai 2 poin jika ketiga pernyataannya benar.`
            : "Setiap soal bernilai 1 poin, termasuk soal bergambar."}{" "}
          Total {maxScore} poin.
        </li>
        <li>
          <strong>Waktu {MOCK_TEST_DURATION_SECONDS / 60} menit.</strong> Tes otomatis selesai saat waktu habis.
        </li>
        <li>
          <strong>Lulus dengan {MOCK_TEST_PASS_SCORE} poin</strong> atau lebih, sama seperti ujian tulis SIM gentsuki.
        </li>
        <li>
          Urutan soal diacak setiap kali mulai.
          {illustrationCount > 0 && " Soal ilustrasi tetap di akhir."}
        </li>
        <li>Kunci dan pembahasan baru terlihat setelah tes selesai.</li>
      </ul>
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className="neo-button bg-neo-blue px-7 py-3.5 text-base text-black" disabled={!ready} onClick={onStart}>
          Mulai Tes {test.number}
          <ArrowRight className="size-5" aria-hidden="true" />
        </button>
        <p className="text-sm text-foreground/65">Tes yang sedang berjalan aman bila halaman dimuat ulang.</p>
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

function SaveStatusLine({
  signedIn,
  saved,
  status,
  loginPath,
  onRetry,
}: {
  signedIn: boolean | null;
  saved: boolean;
  status: SaveStatus | null;
  loginPath: string;
  onRetry: () => void;
}) {
  if (saved) {
    return (
      <p className="flex items-center gap-2 text-sm font-bold text-foreground/70" role="status">
        <CloudCheck className="size-4" aria-hidden="true" />
        Hasil tersimpan di riwayat tes akunmu.
      </p>
    );
  }
  if (status?.status === "error") {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm font-bold" role="status">
        <span className="text-neo-coral">Hasil gagal disimpan. {status.message}</span>
        <button type="button" className="neo-button min-h-9 bg-white px-3 py-1.5 text-xs text-black" onClick={onRetry}>
          Coba lagi
        </button>
      </div>
    );
  }
  if (signedIn === false || status?.status === "guest") {
    return (
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-foreground/70">
        <LogIn className="size-4" aria-hidden="true" />
        <Link href={loginHref(loginPath)} prefetch={false} className="underline underline-offset-4">
          Masuk
        </Link>
        untuk menyimpan hasil ini ke riwayat tesmu (tetap di tab ini).
      </p>
    );
  }
  if (signedIn) {
    return (
      <p className="text-sm font-bold text-foreground/60" role="status" aria-busy="true">
        Menyimpan hasil…
      </p>
    );
  }
  return null;
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function MockHistoryPanel({
  history,
  loginPath,
  hideGuest = false,
}: {
  history: SignedInData<GentsukiMockHistory>;
  loginPath: string;
  hideGuest?: boolean;
}) {
  if (history.status === "guest") {
    if (hideGuest) return null;
    return (
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-foreground/70">
        <LogIn className="size-4" aria-hidden="true" />
        <Link href={loginHref(loginPath)} prefetch={false} className="underline underline-offset-4">
          Masuk
        </Link>
        supaya hasil tes tersimpan dan riwayat skormu terlihat di sini.
      </p>
    );
  }
  if (history.status === "error") {
    return <p className="text-sm font-bold text-foreground/70">Riwayat tes gagal dimuat.</p>;
  }
  if (history.status !== "ready") return null;

  const { attempts, total, bestScore, timeZone } = history.data;
  return (
    <section className="neo-surface grid gap-4 p-6" aria-label="Riwayat tes">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="flex items-center gap-2 text-2xl font-black">
          <History className="size-6" aria-hidden="true" />
          Riwayat tes ini
        </h2>
        {total > 0 && bestScore !== null ? (
          <p className="text-sm font-bold text-foreground/70">
            Terbaik {bestScore}/{attempts[0]?.maxScore ?? ""} · {total}× dicoba
          </p>
        ) : null}
      </div>
      {attempts.length === 0 ? (
        <p className="text-sm font-bold text-foreground/65">Belum ada hasil tersimpan. Selesaikan tes untuk mencatatnya.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] text-left text-sm">
            <thead>
              <tr className="border-b-2 border-neo-ink font-mono text-xs tracking-[0.06em] text-foreground/60 uppercase">
                <th scope="col" className="py-2 pr-3">Tanggal</th>
                <th scope="col" className="py-2 pr-3">Skor</th>
                <th scope="col" className="py-2 pr-3">Hasil</th>
                <th scope="col" className="py-2 pr-3">Soal benar</th>
                <th scope="col" className="py-2">Waktu</th>
              </tr>
            </thead>
            <tbody>
              {attempts.map((attempt) => (
                <tr key={attempt.id} className="border-b border-neo-ink/20 last:border-b-0">
                  <td className="py-2 pr-3 font-bold">
                    {formatInTimeZone(attempt.finishedAt, timeZone, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="py-2 pr-3 font-black tabular-nums">
                    {attempt.score}/{attempt.maxScore}
                  </td>
                  <td className="py-2 pr-3">
                    <span
                      className={cn(
                        "rounded border-2 border-neo-ink px-1.5 py-0.5 text-xs font-black text-black",
                        attempt.passed ? "bg-neo-green" : "bg-neo-coral",
                      )}
                    >
                      {attempt.passed ? "LULUS" : "BELUM"}
                    </span>
                  </td>
                  <td className="py-2 pr-3 tabular-nums">
                    {attempt.correctQuestions}/{attempt.totalQuestions}
                  </td>
                  <td className="py-2 tabular-nums">{formatDuration(attempt.durationSeconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {total > attempts.length ? (
            <p className="mt-3 text-xs font-bold text-foreground/55">Menampilkan {attempts.length} hasil terbaru.</p>
          ) : null}
        </div>
      )}
    </section>
  );
}
