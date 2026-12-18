import { z } from "zod";
import { MOCK_TEST_DURATION_SECONDS } from "./mock-test";
import { GENTSUKI_CHAPTER_COUNT, GENTSUKI_TEST_NUMBERS } from "./schemas";

/**
 * Progres Gentsuki per user (tabel `GentsukiSoalProgress` dan
 * `GentsukiMockAttempt`). Modul ini dipakai server dan browser: skema input
 * Server Action, bentuk data yang dikembalikan, dan perhitungan murni di atasnya.
 */

// Id soal adalah id note Anki (angka). Batas 32 sama dengan kolom VARCHAR(32).
const SoalIdSchema = z.string().regex(/^\d{1,32}$/);
const AnswerSchema = z.enum(["O", "X"]);

export const GentsukiSoalAnswerInputSchema = z
  .object({
    chapter: z.number().int().min(1).max(GENTSUKI_CHAPTER_COUNT),
    soalId: SoalIdSchema,
    answer: AnswerSchema,
  })
  .strict();

export type GentsukiSoalAnswerInput = z.infer<typeof GentsukiSoalAnswerInputSchema>;

const TestNumberSchema = z
  .number()
  .int()
  .refine((value) => (GENTSUKI_TEST_NUMBERS as readonly number[]).includes(value));

export const GentsukiTestNumberSchema = TestNumberSchema;
export const GentsukiChapterNumberSchema = z.number().int().min(1).max(GENTSUKI_CHAPTER_COUNT);

// Satu tes berisi 52 butir (46 teks + 2 × 3 pernyataan ilustrasi); batas ini
// hanya penjaga ukuran payload, isi kunci dicek terhadap data tes di server.
const MAX_MOCK_ANSWERS = 64;

export const GentsukiMockAttemptInputSchema = z
  .object({
    test: TestNumberSchema,
    clientKey: z.uuid(),
    answers: z
      .record(SoalIdSchema, AnswerSchema)
      .refine((answers) => Object.keys(answers).length <= MAX_MOCK_ANSWERS),
    durationSeconds: z.number().int().min(0).max(24 * 60 * 60),
  })
  .strict();

export type GentsukiMockAttemptInput = z.infer<typeof GentsukiMockAttemptInputSchema>;

/** Lama pengerjaan yang disimpan: tes otomatis selesai saat waktu habis. */
export function clampMockDuration(seconds: number): number {
  return Math.min(Math.max(0, Math.round(seconds)), MOCK_TEST_DURATION_SECONDS);
}

export type GentsukiSoalProgressEntry = {
  soalId: string;
  lastCorrect: boolean;
  correctCount: number;
  wrongCount: number;
};

export type GentsukiChapterProgressSummary = {
  chapter: number;
  /** Soal yang pernah dijawab. */
  answered: number;
  /** Soal yang jawaban terakhirnya benar. */
  mastered: number;
};

export type GentsukiMockSummary = {
  test: number;
  attempts: number;
  bestScore: number;
  lastScore: number;
  lastPassed: boolean;
  maxScore: number;
};

export type GentsukiOverview = {
  chapters: GentsukiChapterProgressSummary[];
  mocks: GentsukiMockSummary[];
};

export type GentsukiMockHistoryEntry = {
  id: number;
  score: number;
  maxScore: number;
  passed: boolean;
  correctQuestions: number;
  totalQuestions: number;
  durationSeconds: number;
  finishedAt: Date;
};

export type GentsukiMockHistory = {
  attempts: GentsukiMockHistoryEntry[];
  total: number;
  bestScore: number | null;
  timeZone: string;
};

export type GentsukiSaveResult = { ok: true; saved: boolean } | { ok: false; message: string };

export type ChapterMastery = {
  total: number;
  answered: number;
  mastered: number;
  /** Belum pernah dijawab atau jawaban terakhirnya salah, urut buku. */
  needsPractice: string[];
};

/**
 * Ringkasan satu bab dari progres tersimpan. Hanya soal yang ada di data saat
 * ini yang dihitung, jadi baris untuk soal yang sudah dihapus dari paket tidak
 * membuat angka melebihi jumlah soal.
 */
export function chapterMastery(
  soalIds: readonly string[],
  progress: ReadonlyMap<string, Pick<GentsukiSoalProgressEntry, "lastCorrect">>,
): ChapterMastery {
  let answered = 0;
  let mastered = 0;
  const needsPractice: string[] = [];
  for (const id of soalIds) {
    const entry = progress.get(id);
    if (entry) answered += 1;
    if (entry?.lastCorrect) mastered += 1;
    else needsPractice.push(id);
  }
  return { total: soalIds.length, answered, mastered, needsPractice };
}

/** Angka ringkasan dari database dibatasi ke jumlah soal bab saat ini. */
export function clampChapterSummary(
  summary: GentsukiChapterProgressSummary | undefined,
  soalCount: number,
): { answered: number; mastered: number } {
  return {
    answered: Math.min(summary?.answered ?? 0, soalCount),
    mastered: Math.min(summary?.mastered ?? 0, soalCount),
  };
}

export type GentsukiUserSummary = {
  chapterCount: number;
  soalTotal: number;
  answered: number;
  mastered: number;
  /** Bab yang sudah punya minimal satu jawaban. */
  chaptersStarted: number;
  /** Bab yang semua soalnya dikuasai. */
  chaptersMastered: number;
  /** Bab pertama yang belum dikuasai penuh; `null` bila semua sudah. */
  nextChapter: number | null;
  mock: {
    attempts: number;
    passed: number;
    bestScore: number | null;
    maxScore: number;
  };
};

export type GentsukiMockTotals = {
  attempts: number;
  passed: number;
  bestScore: number | null;
};

/**
 * Ringkasan untuk dashboard dan /profile. `soalCounts[i]` adalah jumlah soal bab
 * `i + 1` di data saat ini; angka per bab dari database dibatasi ke jumlah itu.
 */
export function summarizeGentsukiProgress(
  soalCounts: readonly number[],
  chapters: readonly GentsukiChapterProgressSummary[],
  mock: GentsukiMockTotals,
  mockMaxScore: number,
): GentsukiUserSummary {
  const byChapter = new Map(chapters.map((entry) => [entry.chapter, entry]));
  let answered = 0;
  let mastered = 0;
  let chaptersStarted = 0;
  let chaptersMastered = 0;
  let nextChapter: number | null = null;

  soalCounts.forEach((soalCount, index) => {
    const chapter = index + 1;
    const clamped = clampChapterSummary(byChapter.get(chapter), soalCount);
    answered += clamped.answered;
    mastered += clamped.mastered;
    if (clamped.answered > 0) chaptersStarted += 1;
    if (soalCount > 0 && clamped.mastered >= soalCount) chaptersMastered += 1;
    else if (nextChapter === null) nextChapter = chapter;
  });

  return {
    chapterCount: soalCounts.length,
    soalTotal: soalCounts.reduce((total, count) => total + count, 0),
    answered,
    mastered,
    chaptersStarted,
    chaptersMastered,
    nextChapter,
    mock: { ...mock, maxScore: mockMaxScore },
  };
}
