import { z } from "zod";
import { METER_LEVELS, METER_QUESTIONS, type MeterKind, type MeterLevel, type MeterQuestion } from "./data";

/**
 * Logika JLPT Meter, dipakai browser (menjalankan tes) dan server (menilai ulang
 * hasil yang disimpan). Tes berisi 30 soal, enam per level, dalam urutan acak dan
 * tanpa menyebut levelnya. Satu level lulus bila benar minimal empat, dan
 * hasilnya dihitung berurutan dari N5: lulus N2 tanpa lulus N3 tidak dihitung.
 *
 * Batas 4 dari 6: menebak semua soal lulus satu level ±4%, sedangkan orang yang
 * menguasai 80% materinya lulus ±90%.
 */
export const METER_BLUEPRINT = [
  { kind: "reading", count: 1 },
  { kind: "context", count: 2 },
  { kind: "grammar", count: 2 },
  { kind: "dokkai", count: 1 },
] as const satisfies readonly { kind: MeterKind; count: number }[];

export const METER_LEVEL_SIZE = METER_BLUEPRINT.reduce((sum, part) => sum + part.count, 0);
export const METER_PASS_CORRECT = 4;
export const METER_QUESTION_COUNT = METER_LEVEL_SIZE * METER_LEVELS.length;

/** Indeks pilihan asli: 0 = jawaban benar, 1–3 = pengecoh. */
export type MeterChoice = 0 | 1 | 2 | 3;
export type MeterAnswer = { questionId: string; choice: MeterChoice };

export type MeterSession = {
  version: 2;
  /** Dibuat saat tes dimulai supaya hasil yang sama tidak tersimpan dua kali. */
  clientKey: string;
  startedAt: number;
  finishedAt: number | null;
  /** Semua 30 soal dipilih di awal; `order` adalah urutan tampil keempat pilihan. */
  questions: { id: string; order: number[] }[];
  answers: MeterChoice[];
};

const QUESTIONS_BY_ID = new Map(METER_QUESTIONS.map((question) => [question.id, question]));

export function getMeterQuestion(id: string): MeterQuestion {
  const question = QUESTIONS_BY_ID.get(id);
  if (!question) throw new Error(`Soal JLPT Meter tidak dikenal: ${id}`);
  return question;
}

export function meterOptionText(question: MeterQuestion, choice: number): string {
  return [question.correct, ...question.wrong][choice] ?? "";
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

/** Mengambil soal yang belum pernah muncul di perangkat ini lebih dulu. */
function pick(level: MeterLevel, kind: MeterKind, count: number, seen: ReadonlySet<string>, random: () => number) {
  const pool = shuffled(METER_QUESTIONS.filter((question) => question.level === level && question.kind === kind), random);
  return [...pool.filter((question) => !seen.has(question.id)), ...pool.filter((question) => seen.has(question.id))].slice(0, count);
}

export function createMeterSession({
  clientKey,
  now,
  seen = new Set(),
  random = Math.random,
}: {
  clientKey: string;
  now: number;
  seen?: ReadonlySet<string>;
  random?: () => number;
}): MeterSession {
  const picked = METER_LEVELS.flatMap((level) =>
    METER_BLUEPRINT.flatMap(({ kind, count }) => pick(level, kind, count, seen, random)));
  const questions = shuffled(picked, random)
    .map((question) => ({ id: question.id, order: shuffled([0, 1, 2, 3], random) }));
  return { version: 2, clientKey, startedAt: now, finishedAt: null, questions, answers: [] };
}

export type MeterLevelResult = { level: MeterLevel; correct: number; passed: boolean };

/** Nilai per level. Urutan jawaban bebas; levelnya diambil dari soalnya. */
export function scoreMeterAnswers(answers: readonly MeterAnswer[]): {
  levels: MeterLevelResult[];
  /** Level tertinggi yang lulus berurutan dari N5; `null` = belum lulus N5. */
  level: MeterLevel | null;
  correct: number;
} {
  const levels = METER_LEVELS.map((level): MeterLevelResult => {
    const correct = answers.filter((answer) => answer.choice === 0 && getMeterQuestion(answer.questionId).level === level).length;
    return { level, correct, passed: correct >= METER_PASS_CORRECT };
  });
  const firstFailed = levels.findIndex((item) => !item.passed);
  const passedInRow = firstFailed === -1 ? levels.length : firstFailed;
  return {
    levels,
    level: levels[passedInRow - 1]?.level ?? null,
    correct: levels.reduce((sum, item) => sum + item.correct, 0),
  };
}

export function meterAnswers(session: MeterSession): MeterAnswer[] {
  return session.answers.map((choice, index) => ({ questionId: session.questions[index].id, choice }));
}

export function answerMeterQuestion(session: MeterSession, questionId: string, choice: MeterChoice, now: number): MeterSession {
  if (session.finishedAt !== null || session.questions[session.answers.length]?.id !== questionId) return session;
  const next = { ...session, answers: [...session.answers, choice] };
  return next.answers.length === next.questions.length ? { ...next, finishedAt: Math.max(now, session.startedAt) } : next;
}

export function canUndoMeterAnswer(session: MeterSession): boolean {
  return session.finishedAt === null && session.answers.length > 0;
}

export function undoMeterAnswer(session: MeterSession): MeterSession {
  return canUndoMeterAnswer(session) ? { ...session, answers: session.answers.slice(0, -1) } : session;
}

/** Tes lengkap: 30 soal berbeda dengan jumlah per level dan jenis sesuai blueprint. */
export function isCompleteMeterRun(answers: readonly MeterAnswer[]): boolean {
  if (answers.length !== METER_QUESTION_COUNT || new Set(answers.map((answer) => answer.questionId)).size !== answers.length) return false;
  const questions = answers.map((answer) => QUESTIONS_BY_ID.get(answer.questionId));
  return METER_LEVELS.every((level) => METER_BLUEPRINT.every(({ kind, count }) =>
    questions.filter((question) => question?.level === level && question.kind === kind).length === count));
}

const ChoiceSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);

export const SaveMeterAttemptSchema = z.object({
  clientKey: z.uuid(),
  durationSeconds: z.number().int().min(0).max(24 * 60 * 60),
  answers: z.array(z.object({ questionId: z.string().max(16), choice: ChoiceSchema })).length(METER_QUESTION_COUNT),
}).refine((input) => isCompleteMeterRun(input.answers), { message: "Hasil tes tidak valid." });

export type SaveMeterAttemptInput = z.infer<typeof SaveMeterAttemptSchema>;

export function toSaveMeterInput(session: MeterSession): SaveMeterAttemptInput {
  const elapsed = Math.round(((session.finishedAt ?? session.startedAt) - session.startedAt) / 1000);
  return { clientKey: session.clientKey, durationSeconds: Math.min(elapsed, 24 * 60 * 60), answers: meterAnswers(session) };
}

const TimestampSchema = z.number().int().min(0).max(8_640_000_000_000_000);

const MeterSessionSchema = z.object({
  version: z.literal(2),
  clientKey: z.uuid(),
  startedAt: TimestampSchema,
  finishedAt: TimestampSchema.nullable(),
  questions: z.array(z.object({ id: z.string().max(16), order: z.array(z.number().int().min(0).max(3)).length(4) })).length(METER_QUESTION_COUNT),
  answers: z.array(ChoiceSchema).max(METER_QUESTION_COUNT),
}).refine((session) => {
  const known = session.questions.every((question) => QUESTIONS_BY_ID.has(question.id) && new Set(question.order).size === 4);
  if (!known || new Set(session.questions.map((question) => question.id)).size !== session.questions.length) return false;
  const answers = meterAnswers(session);
  return session.finishedAt === null ? answers.length < METER_QUESTION_COUNT : isCompleteMeterRun(answers);
});

/** Memulihkan tes dari `sessionStorage`; isi yang rusak atau dari versi soal lama dibuang. */
export function restoreMeterSession(value: unknown): MeterSession | null {
  const result = MeterSessionSchema.safeParse(value);
  return result.success ? result.data : null;
}
