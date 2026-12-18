import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseJapaneseMarkup } from "@/lib/japanese-markup";
import { groupMockQuestions, scoreMockTest } from "./mock-test";
import {
  GENTSUKI_CHAPTER_COUNT,
  GentsukiChapterSchema,
  GentsukiSimulationSchema,
  type GentsukiBlock,
  type GentsukiChapter,
} from "./schemas";

// Data statis hasil scripts/gentsuki/import-apkg.py. Dibaca lewat fs supaya test
// ini tidak bergantung pada content.ts (server-only + env).
const DATA_DIR = join(process.cwd(), "src/features/gentsuki/data");

function readJson(name: string): unknown {
  return JSON.parse(readFileSync(join(DATA_DIR, name), "utf8"));
}

const chapters: GentsukiChapter[] = Array.from({ length: GENTSUKI_CHAPTER_COUNT }, (_, index) =>
  GentsukiChapterSchema.parse(readJson(`bab-${String(index + 1).padStart(2, "0")}.json`)),
);
const simulation = GentsukiSimulationSchema.parse(readJson("simulasi.json"));

function blockTexts(blocks: GentsukiBlock[]): string[] {
  return blocks.flatMap((block) => (block.type === "image" ? [block.caption] : [block.text]));
}

describe("data gentsuki", () => {
  it("berisi 24 bab berurutan dengan kotoba dan soal", () => {
    expect(chapters.map((chapter) => chapter.number)).toEqual(
      Array.from({ length: GENTSUKI_CHAPTER_COUNT }, (_, index) => index + 1),
    );
    expect(chapters.reduce((total, chapter) => total + chapter.kotoba.length, 0)).toBe(1209);
    expect(chapters.reduce((total, chapter) => total + chapter.soal.length, 0)).toBe(825);
  });

  it("memakai id unik di seluruh kotoba, soal, dan simulasi", () => {
    const ids = [
      ...chapters.flatMap((chapter) => [...chapter.kotoba, ...chapter.soal].map((item) => item.id)),
      ...simulation.tests.flatMap((test) => test.items.map((item) => item.id)),
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("hanya berisi markup furigana yang bisa dirender, tanpa sisa tag HTML", () => {
    const texts = [
      ...chapters.flatMap((chapter) => [
        ...chapter.kotoba.flatMap((item) => [item.word, item.note, item.example?.ja ?? "", item.example?.id ?? ""]),
        ...chapter.soal.flatMap((item) => [
          item.statement,
          item.translation,
          item.keyText,
          ...blockTexts(item.explanation),
          ...blockTexts(item.reference),
        ]),
      ]),
      ...simulation.tests.flatMap((test) =>
        test.items.flatMap((item) => [item.statement, item.translation, ...blockTexts(item.explanation)]),
      ),
    ];
    for (const text of texts) {
      expect(text).not.toMatch(/<\/?[a-z][^>]*>/i);
      for (const segment of parseJapaneseMarkup(text)) {
        if (segment.type === "text") expect(segment.value).not.toMatch(/[{}]/);
      }
    }
  });

  it("menyusun setiap tes simulasi menjadi 48 soal bernilai total 50 poin", () => {
    expect(simulation.tests.map((test) => test.number)).toEqual([1, 2, 3]);
    for (const test of simulation.tests) {
      const questions = groupMockQuestions(test.items);
      expect(questions).toHaveLength(48);
      expect(questions.filter((question) => question.kind === "illustration").map((question) => question.number)).toEqual([
        47, 48,
      ]);
      expect(scoreMockTest(questions, {}).maxScore).toBe(50);
    }
  });
});
