import { describe, expect, it } from "vitest";
import {
  formatCountdown,
  groupMockQuestions,
  illustrationStep,
  orderMockQuestions,
  scoreMockTest,
  shuffleMockQuestions,
  type GentsukiAnswers,
} from "./mock-test";
import type { GentsukiSimulationItem } from "./schemas";

function item(id: string, number: number, answer: "O" | "X", part?: number): GentsukiSimulationItem {
  return {
    id,
    stars: 1,
    statement: `問${number}`,
    translation: `Soal ${number}`,
    answer,
    keyLabel: "Inti aturan",
    keyText: "-",
    explanation: [{ type: "text", text: "-" }],
    reference: [],
    test: 1,
    number,
    ...(part
      ? { illustration: { prompt: "状況", promptTranslation: "Situasi", scene: "scene-0123456789.jpg", part } }
      : {}),
  };
}

// 3 soal teks + 1 soal ilustrasi (3 pernyataan), sengaja tidak urut.
const ITEMS = [
  item("12", 4, "X", 2),
  item("10", 1, "O"),
  item("13", 4, "O", 3),
  item("11", 2, "X"),
  item("14", 3, "O"),
  item("15", 4, "O", 1),
];

describe("groupMockQuestions", () => {
  it("menggabungkan pernyataan ilustrasi dan mengurutkan sesuai nomor buku", () => {
    const questions = groupMockQuestions(ITEMS);
    expect(questions.map((question) => question.key)).toEqual(["10", "11", "14", "ill-4"]);
    const illustration = questions[3];
    expect(illustration.kind === "illustration" && illustration.items.map((entry) => entry.id)).toEqual([
      "15",
      "12",
      "13",
    ]);
  });
});

describe("shuffleMockQuestions", () => {
  it("mengacak soal teks dan menaruh soal ilustrasi di akhir", () => {
    const questions = groupMockQuestions(ITEMS);
    const shuffled = shuffleMockQuestions(questions, () => 0);
    expect(shuffled.map((question) => question.key)).toEqual(["11", "14", "10", "ill-4"]);
    expect(new Set(shuffled.map((question) => question.key))).toEqual(new Set(questions.map((question) => question.key)));
  });
});

describe("orderMockQuestions", () => {
  const questions = groupMockQuestions(ITEMS);

  it("menyusun ulang dari kunci tersimpan", () => {
    expect(orderMockQuestions(questions, ["ill-4", "14", "10", "11"])?.map((question) => question.key)).toEqual([
      "ill-4",
      "14",
      "10",
      "11",
    ]);
  });

  it("menolak kunci yang hilang, asing, atau ganda", () => {
    expect(orderMockQuestions(questions, ["10", "11", "14"])).toBeNull();
    expect(orderMockQuestions(questions, ["10", "11", "14", "99"])).toBeNull();
    expect(orderMockQuestions(questions, ["10", "10", "11", "14"])).toBeNull();
  });
});

describe("scoreMockTest", () => {
  const questions = groupMockQuestions(ITEMS);

  it("memberi 1 poin per soal teks dan 2 poin bila semua pernyataan ilustrasi benar", () => {
    const answers: GentsukiAnswers = { "10": "O", "11": "X", "14": "O", "15": "O", "12": "X", "13": "O" };
    expect(scoreMockTest(questions, answers)).toMatchObject({
      score: 5,
      maxScore: 5,
      correctQuestions: 4,
      answeredQuestions: 4,
      totalQuestions: 4,
    });
  });

  it("tidak memberi poin ilustrasi bila satu pernyataan salah atau kosong", () => {
    expect(scoreMockTest(questions, { "15": "O", "12": "O", "13": "O" }).score).toBe(0);
    expect(scoreMockTest(questions, { "15": "O", "12": "X" })).toMatchObject({ score: 0, answeredQuestions: 0 });
  });

  it("menentukan lulus pada 45 poin", () => {
    expect(scoreMockTest(questions, {}).passed).toBe(false);
  });
});

describe("formatCountdown", () => {
  it("memformat menit dan detik serta tidak pernah negatif", () => {
    expect(formatCountdown(1800)).toBe("30:00");
    expect(formatCountdown(65.9)).toBe("01:05");
    expect(formatCountdown(-3)).toBe("00:00");
  });
});

describe("illustrationStep", () => {
  const ids = ["a", "b", "c"];

  it("memindahkan fokus ke pernyataan pertama yang belum dijawab", () => {
    expect(illustrationStep(ids, {}, { a: "O" }, 0)).toEqual({ kind: "focus", part: 1 });
    expect(illustrationStep(ids, { c: "X" }, { c: "X", a: "O" }, 0)).toEqual({ kind: "focus", part: 1 });
  });

  it("pindah soal begitu ketiga pernyataan terjawab", () => {
    expect(illustrationStep(ids, { a: "O", b: "X" }, { a: "O", b: "X", c: "O" }, 2)).toEqual({ kind: "next" });
    // Urutan klik bebas: pernyataan terakhir yang melengkapi tidak harus (3).
    expect(illustrationStep(ids, { b: "X", c: "O" }, { a: "O", b: "X", c: "O" }, 0)).toEqual({ kind: "next" });
  });

  it("berjalan per pernyataan saat mengubah jawaban soal yang sudah lengkap", () => {
    const full = { a: "O", b: "X", c: "O" } as const;
    expect(illustrationStep(ids, full, { ...full, a: "X" }, 0)).toEqual({ kind: "focus", part: 1 });
    expect(illustrationStep(ids, full, { ...full, b: "O" }, 1)).toEqual({ kind: "focus", part: 2 });
    expect(illustrationStep(ids, full, { ...full, c: "X" }, 2)).toEqual({ kind: "next" });
  });
});
