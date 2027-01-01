import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { groupMockQuestions, mockQuestionItems, MOCK_TEST_DURATION_SECONDS, type MockQuestion } from "./mock-test";
import { GentsukiSimulationSchema } from "./schemas";

const fixture = vi.hoisted(() => ({
  getSession: vi.fn<() => Promise<{ userId: number } | null>>(),
  clearStaleSessionHint: vi.fn(async () => {}),
  limitByRedis: vi.fn(async (): Promise<{ allowed: true } | { allowed: false; retryAfterSeconds: number }> => ({
    allowed: true,
  })),
  chapterKey: new Map<string, "O" | "X">(),
  mockQuestions: [] as MockQuestion[],
  prisma: {
    gentsukiSoalProgress: { upsert: vi.fn(async () => ({})), groupBy: vi.fn(), findMany: vi.fn() },
    gentsukiMockAttempt: {
      createMany: vi.fn(async () => ({ count: 1 })),
      groupBy: vi.fn(),
      findMany: vi.fn(),
      aggregate: vi.fn(),
    },
  },
}));

// Database production: jangan pernah tersentuh dari test.
vi.mock("@/lib/prisma", () => ({ prisma: fixture.prisma }));
vi.mock("@/constants", () => ({ GENTSUKI_MOCK_SAVE_RATE_LIMITS: [{ seconds: 3600, max: 30 }] }));
vi.mock("@/lib/auth", () => ({
  getSession: fixture.getSession,
  clearStaleSessionHint: fixture.clearStaleSessionHint,
}));
vi.mock("@/lib/redis-rate-limit", () => ({ limitByRedis: fixture.limitByRedis }));
vi.mock("@/lib/user-time-zone", () => ({ getUserTimeZone: async () => "Asia/Tokyo" }));
vi.mock("./server/answer-keys", () => ({
  getChapterAnswerKey: async (chapter: number) => (chapter === 1 ? fixture.chapterKey : null),
  getMockTestQuestions: async (test: number) =>
    fixture.mockQuestions[0] && mockQuestionItems(fixture.mockQuestions[0])[0].test === test ? fixture.mockQuestions : null,
}));

const {
  getGentsukiOverviewAction,
  recordGentsukiSoalAnswerAction,
  saveGentsukiMockAttemptAction,
} = await import("./actions");

const simulation = GentsukiSimulationSchema.parse(
  JSON.parse(readFileSync(join(process.cwd(), "src/features/gentsuki/data/simulasi.json"), "utf8")),
);
const questions = groupMockQuestions(simulation.tests[0].items);
const allItems = questions.flatMap(mockQuestionItems);
const CLIENT_KEY = "3f0c8f3e-4f8b-4a8e-9a43-0f2b1c9d7e11";

beforeEach(() => {
  vi.clearAllMocks();
  fixture.getSession.mockResolvedValue({ userId: 7 });
  fixture.limitByRedis.mockResolvedValue({ allowed: true });
  fixture.chapterKey = new Map([
    ["111", "O"],
    ["222", "X"],
  ]);
  fixture.mockQuestions = questions;
});

describe("recordGentsukiSoalAnswerAction", () => {
  it("tidak menulis apa pun untuk tamu dan menghapus penanda login basi", async () => {
    fixture.getSession.mockResolvedValue(null);
    await expect(recordGentsukiSoalAnswerAction({ chapter: 1, soalId: "111", answer: "O" })).resolves.toEqual({
      ok: true,
      saved: false,
    });
    expect(fixture.clearStaleSessionHint).toHaveBeenCalled();
    expect(fixture.prisma.gentsukiSoalProgress.upsert).not.toHaveBeenCalled();
  });

  it("menolak input tidak valid dan soal yang tidak ada di bab", async () => {
    await expect(recordGentsukiSoalAnswerAction({ chapter: 1, soalId: "111" })).resolves.toMatchObject({ ok: false });
    await expect(recordGentsukiSoalAnswerAction({ chapter: 1, soalId: "999", answer: "O" })).resolves.toMatchObject({
      ok: false,
    });
    await expect(recordGentsukiSoalAnswerAction({ chapter: 2, soalId: "111", answer: "O" })).resolves.toMatchObject({
      ok: false,
    });
    expect(fixture.prisma.gentsukiSoalProgress.upsert).not.toHaveBeenCalled();
  });

  it("menilai dari kunci server dan menulis atas nama user sesi", async () => {
    await expect(recordGentsukiSoalAnswerAction({ chapter: 1, soalId: "222", answer: "O" })).resolves.toEqual({
      ok: true,
      saved: true,
    });
    expect(fixture.prisma.gentsukiSoalProgress.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_soalId: { userId: 7, soalId: "222" } },
        create: expect.objectContaining({ userId: 7, chapter: 1, correctCount: 0, wrongCount: 1, lastCorrect: false }),
        update: expect.objectContaining({
          correctCount: { increment: 0 },
          wrongCount: { increment: 1 },
          lastCorrect: false,
        }),
      }),
    );
  });
});

describe("saveGentsukiMockAttemptAction", () => {
  const perfect = Object.fromEntries(allItems.map((item) => [item.id, item.answer]));

  it("menghitung skor di server dan mengabaikan kiriman ulang lewat clientKey", async () => {
    await expect(
      saveGentsukiMockAttemptAction({
        test: 1,
        clientKey: CLIENT_KEY,
        answers: perfect,
        durationSeconds: MOCK_TEST_DURATION_SECONDS * 2,
      }),
    ).resolves.toEqual({ ok: true, saved: true });
    expect(fixture.prisma.gentsukiMockAttempt.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          userId: 7,
          clientKey: CLIENT_KEY,
          testNumber: 1,
          score: 50,
          maxScore: 50,
          passed: true,
          correctQuestions: 48,
          answeredQuestions: 48,
          totalQuestions: 48,
          durationSeconds: MOCK_TEST_DURATION_SECONDS,
        }),
      ],
      skipDuplicates: true,
    });
  });

  it("menilai tes 50 soal dari paket tambahan dan memisahkan kunci antar tes", async () => {
    const extra = GentsukiSimulationSchema.parse(
      JSON.parse(readFileSync(join(process.cwd(), "src/features/gentsuki/data/simulasi-tambahan.json"), "utf8")),
    );
    const test = extra.tests.find((entry) => entry.number === 13)!;
    fixture.mockQuestions = groupMockQuestions(test.items);
    const input = { test: test.number, clientKey: CLIENT_KEY, durationSeconds: 600 };
    await expect(saveGentsukiMockAttemptAction({ ...input, answers: perfect })).resolves.toMatchObject({ ok: false });
    const answers = Object.fromEntries(test.items.slice(0, 45).map((item) => [item.id, item.answer]));
    await expect(saveGentsukiMockAttemptAction({ ...input, answers })).resolves.toEqual({ ok: true, saved: true });
    expect(fixture.prisma.gentsukiMockAttempt.createMany).toHaveBeenCalledTimes(1);
    expect(fixture.prisma.gentsukiMockAttempt.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ testNumber: 13, score: 45, maxScore: 50, passed: true, totalQuestions: 50 })],
      skipDuplicates: true,
    });
  });

  it("menolak jawaban untuk soal di luar tes dan tes yang tidak ada", async () => {
    await expect(
      saveGentsukiMockAttemptAction({ test: 1, clientKey: CLIENT_KEY, answers: { "123": "O" }, durationSeconds: 10 }),
    ).resolves.toMatchObject({ ok: false });
    await expect(
      saveGentsukiMockAttemptAction({ test: 2, clientKey: CLIENT_KEY, answers: {}, durationSeconds: 10 }),
    ).resolves.toMatchObject({ ok: false });
    expect(fixture.prisma.gentsukiMockAttempt.createMany).not.toHaveBeenCalled();
  });

  it("berhenti saat kuota penyimpanan habis", async () => {
    fixture.limitByRedis.mockResolvedValue({ allowed: false, retryAfterSeconds: 60 });
    await expect(
      saveGentsukiMockAttemptAction({ test: 1, clientKey: CLIENT_KEY, answers: {}, durationSeconds: 10 }),
    ).resolves.toMatchObject({ ok: false });
    expect(fixture.prisma.gentsukiMockAttempt.createMany).not.toHaveBeenCalled();
  });

  it("tidak menyimpan untuk tamu", async () => {
    fixture.getSession.mockResolvedValue(null);
    await expect(
      saveGentsukiMockAttemptAction({ test: 1, clientKey: CLIENT_KEY, answers: perfect, durationSeconds: 10 }),
    ).resolves.toEqual({ ok: true, saved: false });
    expect(fixture.limitByRedis).not.toHaveBeenCalled();
    expect(fixture.prisma.gentsukiMockAttempt.createMany).not.toHaveBeenCalled();
  });
});

describe("getGentsukiOverviewAction", () => {
  it("mengembalikan null untuk tamu tanpa query database", async () => {
    fixture.getSession.mockResolvedValue(null);
    await expect(getGentsukiOverviewAction()).resolves.toBeNull();
    expect(fixture.prisma.gentsukiSoalProgress.groupBy).not.toHaveBeenCalled();
  });

  it("menggabungkan progres per bab dan ringkasan mock test", async () => {
    fixture.prisma.gentsukiSoalProgress.groupBy.mockResolvedValue([
      { chapter: 2, lastCorrect: true, _count: { _all: 5 } },
      { chapter: 2, lastCorrect: false, _count: { _all: 3 } },
      { chapter: 1, lastCorrect: false, _count: { _all: 1 } },
    ]);
    fixture.prisma.gentsukiMockAttempt.groupBy.mockResolvedValue([
      { testNumber: 1, _count: { _all: 3 }, _max: { score: 47 } },
    ]);
    fixture.prisma.gentsukiMockAttempt.findMany.mockResolvedValue([
      { testNumber: 1, score: 41, maxScore: 50, passed: false },
    ]);

    await expect(getGentsukiOverviewAction()).resolves.toEqual({
      chapters: [
        { chapter: 1, answered: 1, mastered: 0 },
        { chapter: 2, answered: 8, mastered: 5 },
      ],
      mocks: [{ test: 1, attempts: 3, bestScore: 47, lastScore: 41, lastPassed: false, maxScore: 50 }],
    });
    expect(fixture.prisma.gentsukiSoalProgress.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 7 } }),
    );
  });
});
