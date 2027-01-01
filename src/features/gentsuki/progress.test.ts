import { describe, expect, it } from "vitest";
import { MOCK_TEST_DURATION_SECONDS } from "./mock-test";
import {
  chapterMastery,
  clampChapterSummary,
  clampMockDuration,
  GentsukiMockAttemptInputSchema,
  GentsukiSoalAnswerInputSchema,
  summarizeGentsukiProgress,
} from "./progress";

const CLIENT_KEY = "3f0c8f3e-4f8b-4a8e-9a43-0f2b1c9d7e11";

describe("skema input progres gentsuki", () => {
  it("menerima jawaban latihan yang valid dan menolak bab, id, atau field asing", () => {
    expect(GentsukiSoalAnswerInputSchema.safeParse({ chapter: 3, soalId: "1797519948668", answer: "O" }).success).toBe(
      true,
    );
    expect(GentsukiSoalAnswerInputSchema.safeParse({ chapter: 25, soalId: "1", answer: "O" }).success).toBe(false);
    expect(GentsukiSoalAnswerInputSchema.safeParse({ chapter: 1, soalId: "abc", answer: "O" }).success).toBe(false);
    expect(GentsukiSoalAnswerInputSchema.safeParse({ chapter: 1, soalId: "1", answer: "Y" }).success).toBe(false);
    // Klien tidak boleh menentukan benar/salah sendiri.
    expect(
      GentsukiSoalAnswerInputSchema.safeParse({ chapter: 1, soalId: "1", answer: "O", correct: true }).success,
    ).toBe(false);
  });

  it("menerima hasil mock test tanpa skor dari klien", () => {
    const valid = { test: 2, clientKey: CLIENT_KEY, answers: { "1797520017036": "X" }, durationSeconds: 600 };
    expect(GentsukiMockAttemptInputSchema.safeParse(valid).success).toBe(true);
    expect(GentsukiMockAttemptInputSchema.safeParse({ ...valid, test: 13 }).success).toBe(true);
    expect(GentsukiMockAttemptInputSchema.safeParse({ ...valid, test: 14 }).success).toBe(false);
    expect(GentsukiMockAttemptInputSchema.safeParse({ ...valid, clientKey: "bukan-uuid" }).success).toBe(false);
    expect(GentsukiMockAttemptInputSchema.safeParse({ ...valid, score: 50 }).success).toBe(false);
    const tooMany = Object.fromEntries(Array.from({ length: 65 }, (_, index) => [String(index + 1), "O"]));
    expect(GentsukiMockAttemptInputSchema.safeParse({ ...valid, answers: tooMany }).success).toBe(false);
  });

  it("membatasi lama pengerjaan ke durasi tes", () => {
    expect(clampMockDuration(-5)).toBe(0);
    expect(clampMockDuration(612.4)).toBe(612);
    expect(clampMockDuration(MOCK_TEST_DURATION_SECONDS * 3)).toBe(MOCK_TEST_DURATION_SECONDS);
  });
});

describe("chapterMastery", () => {
  it("menghitung soal dikuasai dan daftar latihan ulang urut buku", () => {
    const progress = new Map([
      ["b", { lastCorrect: true }],
      ["c", { lastCorrect: false }],
      ["hilang", { lastCorrect: true }],
    ]);
    expect(chapterMastery(["a", "b", "c", "d"], progress)).toEqual({
      total: 4,
      answered: 2,
      mastered: 1,
      needsPractice: ["a", "c", "d"],
    });
  });

  it("membatasi ringkasan database ke jumlah soal bab saat ini", () => {
    expect(clampChapterSummary({ chapter: 1, answered: 40, mastered: 38 }, 35)).toEqual({ answered: 35, mastered: 35 });
    expect(clampChapterSummary(undefined, 35)).toEqual({ answered: 0, mastered: 0 });
  });
});

describe("summarizeGentsukiProgress", () => {
  const noMock = { attempts: 0, passed: 0, bestScore: null };

  it("menjumlahkan bab, membatasi angka per bab, dan memilih bab berikutnya", () => {
    const summary = summarizeGentsukiProgress(
      [3, 2, 4],
      [
        { chapter: 1, answered: 5, mastered: 4 },
        { chapter: 3, answered: 2, mastered: 1 },
      ],
      { attempts: 3, passed: 1, bestScore: 46 },
      50,
    );
    expect(summary).toEqual({
      chapterCount: 3,
      soalTotal: 9,
      answered: 5,
      mastered: 4,
      chaptersStarted: 2,
      chaptersMastered: 1,
      nextChapter: 2,
      mock: { attempts: 3, passed: 1, bestScore: 46, maxScore: 50 },
    });
  });

  it("mengarah ke bab 1 untuk user baru dan null bila semua bab dikuasai", () => {
    expect(summarizeGentsukiProgress([2, 2], [], noMock, 50).nextChapter).toBe(1);
    expect(
      summarizeGentsukiProgress(
        [2, 2],
        [
          { chapter: 1, answered: 2, mastered: 2 },
          { chapter: 2, answered: 2, mastered: 2 },
        ],
        noMock,
        50,
      ).nextChapter,
    ).toBeNull();
  });
});
