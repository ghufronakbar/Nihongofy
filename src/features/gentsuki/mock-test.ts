import type { GentsukiSimulationItem } from "./schemas";

/**
 * Aturan ujian tulis SIM gentsuki (原付免許 学科試験): 48 soal 〇/× dalam 30 menit.
 * 46 soal teks bernilai 1 poin; 2 soal ilustrasi (masing-masing 3 pernyataan)
 * bernilai 2 poin hanya bila ketiga pernyataannya dijawab benar. Total 50 poin,
 * lulus dengan 45 poin atau lebih. Paket latihan PDF berisi 50 soal tunggal
 * bernilai 1 poin dengan waktu dan ambang kelulusan yang sama.
 */
export const MOCK_TEST_DURATION_SECONDS = 30 * 60;
export const MOCK_TEST_PASS_SCORE = 45;
export const MOCK_TEST_TEXT_POINTS = 1;
export const MOCK_TEST_ILLUSTRATION_POINTS = 2;

export type GentsukiAnswer = "O" | "X";
export type GentsukiAnswers = Record<string, GentsukiAnswer>;

export type MockQuestion =
  | { kind: "text"; key: string; number: number; item: GentsukiSimulationItem }
  | { kind: "illustration"; key: string; number: number; items: GentsukiSimulationItem[] };

/** Kelompokkan butir simulasi menjadi soal ujian (3 pernyataan ilustrasi = 1 soal), urut buku. */
export function groupMockQuestions(items: GentsukiSimulationItem[]): MockQuestion[] {
  const questions: MockQuestion[] = [];
  const illustrations = new Map<number, GentsukiSimulationItem[]>();
  for (const item of items) {
    if (item.illustration) {
      const group = illustrations.get(item.number);
      if (group) {
        group.push(item);
      } else {
        const created = [item];
        illustrations.set(item.number, created);
        questions.push({ kind: "illustration", key: `ill-${item.number}`, number: item.number, items: created });
      }
    } else {
      questions.push({ kind: "text", key: item.id, number: item.number, item });
    }
  }
  for (const group of illustrations.values()) {
    group.sort((a, b) => (a.illustration?.part ?? 0) - (b.illustration?.part ?? 0));
  }
  return questions.sort((a, b) => a.number - b.number);
}

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Urutan soal teks diacak. Soal ilustrasi tetap di akhir seperti ujian aslinya
 * (問47–問48), hanya urutan keduanya yang diacak; pernyataan (1)–(3) tetap urut.
 */
export function shuffleMockQuestions(questions: MockQuestion[], random: () => number = Math.random): MockQuestion[] {
  const text = questions.filter((question) => question.kind === "text");
  const illustration = questions.filter((question) => question.kind === "illustration");
  return [...shuffle(text, random), ...shuffle(illustration, random)];
}

/** Susun ulang soal dari kunci yang tersimpan; `null` bila kunci tidak cocok dengan isi tes. */
export function orderMockQuestions(questions: MockQuestion[], keys: readonly string[]): MockQuestion[] | null {
  const byKey = new Map(questions.map((question) => [question.key, question]));
  if (keys.length !== questions.length || new Set(keys).size !== keys.length) return null;
  const ordered: MockQuestion[] = [];
  for (const key of keys) {
    const question = byKey.get(key);
    if (!question) return null;
    ordered.push(question);
  }
  return ordered;
}

export function mockQuestionItems(question: MockQuestion): GentsukiSimulationItem[] {
  return question.kind === "text" ? [question.item] : question.items;
}

export function mockQuestionPoints(question: MockQuestion): number {
  return question.kind === "text" ? MOCK_TEST_TEXT_POINTS : MOCK_TEST_ILLUSTRATION_POINTS;
}

export function isMockQuestionAnswered(question: MockQuestion, answers: GentsukiAnswers): boolean {
  return mockQuestionItems(question).every((item) => answers[item.id] !== undefined);
}

export function isMockQuestionCorrect(question: MockQuestion, answers: GentsukiAnswers): boolean {
  return mockQuestionItems(question).every((item) => answers[item.id] === item.answer);
}

export type MockTestScore = {
  score: number;
  maxScore: number;
  passed: boolean;
  correctQuestions: number;
  answeredQuestions: number;
  totalQuestions: number;
};

export function scoreMockTest(questions: MockQuestion[], answers: GentsukiAnswers): MockTestScore {
  let score = 0;
  let maxScore = 0;
  let correctQuestions = 0;
  let answeredQuestions = 0;
  for (const question of questions) {
    const points = mockQuestionPoints(question);
    maxScore += points;
    if (isMockQuestionAnswered(question, answers)) answeredQuestions += 1;
    if (isMockQuestionCorrect(question, answers)) {
      score += points;
      correctQuestions += 1;
    }
  }
  return {
    score,
    maxScore,
    passed: score >= MOCK_TEST_PASS_SCORE,
    correctQuestions,
    answeredQuestions,
    totalQuestions: questions.length,
  };
}

export type IllustrationStep = { kind: "focus"; part: number } | { kind: "next" };

/**
 * Langkah setelah satu pernyataan soal ilustrasi dijawab (indeks `part`):
 * fokus V/X pindah ke pernyataan pertama yang belum dijawab; bila semua sudah
 * terjawab, soal dianggap lengkap dan boleh pindah otomatis. Saat mengubah
 * jawaban soal yang sudah lengkap, fokus berjalan per pernyataan dan baru
 * pindah soal setelah pernyataan terakhir.
 */
export function illustrationStep(
  itemIds: readonly string[],
  before: GentsukiAnswers,
  after: GentsukiAnswers,
  part: number,
): IllustrationStep {
  const firstOpen = itemIds.findIndex((id) => after[id] === undefined);
  if (firstOpen !== -1) return { kind: "focus", part: firstOpen };
  const wasComplete = itemIds.every((id) => before[id] !== undefined);
  if (wasComplete && part < itemIds.length - 1) return { kind: "focus", part: part + 1 };
  return { kind: "next" };
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
