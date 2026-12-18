"use server";

import { GENTSUKI_MOCK_SAVE_RATE_LIMITS } from "@/constants";
import { clearStaleSessionHint, getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { limitByRedis } from "@/lib/redis-rate-limit";
import { getUserTimeZone } from "@/lib/user-time-zone";
import { mockQuestionItems, scoreMockTest, type GentsukiAnswers } from "./mock-test";
import {
  clampMockDuration,
  GentsukiChapterNumberSchema,
  GentsukiMockAttemptInputSchema,
  GentsukiSoalAnswerInputSchema,
  GentsukiTestNumberSchema,
  type GentsukiMockHistory,
  type GentsukiOverview,
  type GentsukiSaveResult,
  type GentsukiSoalProgressEntry,
} from "./progress";
import { getChapterAnswerKey, getMockTestQuestions } from "./server/answer-keys";

// Halaman /gentsuki dirender statis untuk semua pengunjung. Progres adalah data
// pribadi, jadi browser memintanya lewat action ini hanya bila ada penanda login
// (useSignedInHint); tamu tidak memanggil server sama sekali. Tanpa sesi, action
// baca mengembalikan `null` dan action tulis menjawab `saved: false` (latihan
// tetap berjalan); keduanya menghapus penanda login yang basi.

const MOCK_HISTORY_LIMIT = 10;

async function sessionUserId(): Promise<number | null> {
  const session = await getSession();
  if (session) return session.userId;
  await clearStaleSessionHint();
  return null;
}

export async function getGentsukiOverviewAction(): Promise<GentsukiOverview | null> {
  const userId = await sessionUserId();
  if (userId === null) return null;

  const [soalGroups, mockGroups, latest] = await Promise.all([
    prisma.gentsukiSoalProgress.groupBy({
      by: ["chapter", "lastCorrect"],
      where: { userId },
      _count: { _all: true },
    }),
    prisma.gentsukiMockAttempt.groupBy({
      by: ["testNumber"],
      where: { userId },
      _count: { _all: true },
      _max: { score: true },
    }),
    prisma.gentsukiMockAttempt.findMany({
      where: { userId },
      distinct: ["testNumber"],
      orderBy: [{ testNumber: "asc" }, { finishedAt: "desc" }],
      select: { testNumber: true, score: true, maxScore: true, passed: true },
    }),
  ]);

  const chapters = new Map<number, { chapter: number; answered: number; mastered: number }>();
  for (const group of soalGroups) {
    const summary = chapters.get(group.chapter) ?? { chapter: group.chapter, answered: 0, mastered: 0 };
    summary.answered += group._count._all;
    if (group.lastCorrect) summary.mastered += group._count._all;
    chapters.set(group.chapter, summary);
  }

  const latestByTest = new Map(latest.map((attempt) => [attempt.testNumber, attempt]));
  const mocks = mockGroups.flatMap((group) => {
    const last = latestByTest.get(group.testNumber);
    if (!last) return [];
    return [
      {
        test: group.testNumber,
        attempts: group._count._all,
        bestScore: group._max.score ?? last.score,
        lastScore: last.score,
        lastPassed: last.passed,
        maxScore: last.maxScore,
      },
    ];
  });

  return {
    chapters: [...chapters.values()].sort((a, b) => a.chapter - b.chapter),
    mocks: mocks.sort((a, b) => a.test - b.test),
  };
}

export async function getGentsukiChapterProgressAction(chapter: number): Promise<GentsukiSoalProgressEntry[] | null> {
  if (!GentsukiChapterNumberSchema.safeParse(chapter).success) return null;
  const userId = await sessionUserId();
  if (userId === null) return null;

  return prisma.gentsukiSoalProgress.findMany({
    where: { userId, chapter },
    select: { soalId: true, lastCorrect: true, correctCount: true, wrongCount: true },
  });
}

export async function getGentsukiMockHistoryAction(test: number): Promise<GentsukiMockHistory | null> {
  if (!GentsukiTestNumberSchema.safeParse(test).success) return null;
  const userId = await sessionUserId();
  if (userId === null) return null;

  const where = { userId, testNumber: test };
  const [attempts, aggregate, timeZone] = await Promise.all([
    prisma.gentsukiMockAttempt.findMany({
      where,
      orderBy: { finishedAt: "desc" },
      take: MOCK_HISTORY_LIMIT,
      select: {
        id: true,
        score: true,
        maxScore: true,
        passed: true,
        correctQuestions: true,
        totalQuestions: true,
        durationSeconds: true,
        finishedAt: true,
      },
    }),
    prisma.gentsukiMockAttempt.aggregate({ where, _count: { _all: true }, _max: { score: true } }),
    getUserTimeZone(userId),
  ]);

  return { attempts, total: aggregate._count._all, bestScore: aggregate._max.score, timeZone };
}

/** Rekam satu jawaban latihan bab. Benar/salah ditentukan dari kunci di server. */
export async function recordGentsukiSoalAnswerAction(input: unknown): Promise<GentsukiSaveResult> {
  const parsed = GentsukiSoalAnswerInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Jawaban tidak valid." };

  const userId = await sessionUserId();
  if (userId === null) return { ok: true, saved: false };

  const { chapter, soalId, answer } = parsed.data;
  const key = await getChapterAnswerKey(chapter);
  const expected = key?.get(soalId);
  if (!expected) return { ok: false, message: "Soal tidak ditemukan." };

  const correct = answer === expected;
  const now = new Date();
  // Upsert native PostgreSQL (ON CONFLICT): dua jawaban yang tiba bersamaan
  // tetap menambah kedua counter.
  await prisma.gentsukiSoalProgress.upsert({
    where: { userId_soalId: { userId, soalId } },
    create: {
      userId,
      soalId,
      chapter,
      correctCount: correct ? 1 : 0,
      wrongCount: correct ? 0 : 1,
      lastCorrect: correct,
      lastAnsweredAt: now,
    },
    update: {
      chapter,
      correctCount: { increment: correct ? 1 : 0 },
      wrongCount: { increment: correct ? 0 : 1 },
      lastCorrect: correct,
      lastAnsweredAt: now,
    },
  });

  return { ok: true, saved: true };
}

/**
 * Simpan hasil mock test. Skor dihitung ulang dari jawaban dan kunci di server;
 * `clientKey` yang sama (kiriman ulang setelah refresh) tidak membuat baris baru.
 */
export async function saveGentsukiMockAttemptAction(input: unknown): Promise<GentsukiSaveResult> {
  const parsed = GentsukiMockAttemptInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Hasil tes tidak valid." };

  const userId = await sessionUserId();
  if (userId === null) return { ok: true, saved: false };

  const { test, clientKey, answers, durationSeconds } = parsed.data;
  const questions = await getMockTestQuestions(test);
  if (!questions) return { ok: false, message: "Tes tidak ditemukan." };

  const itemIds = new Set(questions.flatMap((question) => mockQuestionItems(question).map((item) => item.id)));
  if (Object.keys(answers).some((id) => !itemIds.has(id))) {
    return { ok: false, message: "Jawaban tidak cocok dengan isi tes." };
  }

  const limit = await limitByRedis("gentsuki-mock-save", userId, GENTSUKI_MOCK_SAVE_RATE_LIMITS);
  if (!limit.allowed) {
    return { ok: false, message: "Terlalu banyak hasil tes disimpan. Coba lagi nanti." };
  }

  const storedAnswers: GentsukiAnswers = answers;
  const score = scoreMockTest(questions, storedAnswers);
  await prisma.gentsukiMockAttempt.createMany({
    data: [
      {
        userId,
        clientKey,
        testNumber: test,
        score: score.score,
        maxScore: score.maxScore,
        passed: score.passed,
        correctQuestions: score.correctQuestions,
        answeredQuestions: score.answeredQuestions,
        totalQuestions: score.totalQuestions,
        durationSeconds: clampMockDuration(durationSeconds),
        answers: storedAnswers,
      },
    ],
    skipDuplicates: true,
  });

  return { ok: true, saved: true };
}
