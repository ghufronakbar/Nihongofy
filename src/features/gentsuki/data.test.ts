import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseJapaneseMarkup } from "@/lib/japanese-markup";
import { groupMockQuestions, scoreMockTest } from "./mock-test";
import {
  GENTSUKI_CHAPTER_COUNT,
  GENTSUKI_TEST_NUMBERS,
  GentsukiChapterSchema,
  gentsukiMediaUrl,
  GentsukiSimulationSchema,
  GentsukiTestParamSchema,
  type GentsukiBlock,
  type GentsukiChapter,
} from "./schemas";

// Data statis hasil impor Anki dan JA-ID. Dibaca lewat fs supaya test
// ini tidak bergantung pada content.ts (server-only + env).
const DATA_DIR = join(process.cwd(), "src/features/gentsuki/data");

function readJson(name: string): unknown {
  return JSON.parse(readFileSync(join(DATA_DIR, name), "utf8"));
}

const chapters: GentsukiChapter[] = Array.from({ length: GENTSUKI_CHAPTER_COUNT }, (_, index) =>
  GentsukiChapterSchema.parse(readJson(`bab-${String(index + 1).padStart(2, "0")}.json`)),
);
const book = GentsukiSimulationSchema.parse(readJson("simulasi.json"));
const extra = GentsukiSimulationSchema.parse(readJson("simulasi-tambahan.json"));
const tests = [...book.tests, ...extra.tests];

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
      ...tests.flatMap((test) => test.items.map((item) => item.id)),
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
      ...tests.flatMap((test) =>
        test.items.flatMap((item) => [
          item.statement, item.translation, item.illustration?.prompt ?? "", item.illustration?.promptTranslation ?? "",
          ...blockTexts(item.explanation), ...blockTexts(item.reference),
        ]),
      ),
    ];
    for (const text of texts) {
      expect(text).not.toMatch(/<\/?[a-z][^>]*>/i);
      for (const segment of parseJapaneseMarkup(text)) {
        if (segment.type === "text") expect(segment.value).not.toMatch(/[{}]/);
      }
    }
  });

  it("hanya menerima rute tes yang tersedia, tanpa nol di depan", () => {
    expect(book.tests.map((test) => test.number)).toEqual([1, 2, 3]);
    expect(tests.map((test) => test.number)).toEqual(GENTSUKI_TEST_NUMBERS);
    for (const n of GENTSUKI_TEST_NUMBERS) expect(GentsukiTestParamSchema.parse(String(n))).toBe(n);
    for (const invalid of ["0", "04", "14", "1.0", "+1", " 1"]) {
      expect(GentsukiTestParamSchema.safeParse(invalid).success).toBe(false);
    }
  });

  it("memberi 50 poin untuk semua jawaban benar pada kedua format", () => {
    for (const test of tests) {
      const withScenes = test.number <= 7;
      const questions = groupMockQuestions(test.items);
      expect(test.items.every((item) => item.test === test.number)).toBe(true);
      expect(test.items).toHaveLength(withScenes ? 52 : 50);
      expect(questions.map((q) => q.number)).toEqual(Array.from({ length: withScenes ? 48 : 50 }, (_, i) => i + 1));
      const scenes = questions.filter((q) => q.kind === "illustration");
      expect(scenes.map((q) => q.number)).toEqual(withScenes ? [47, 48] : []);
      for (const scene of scenes) {
        expect(scene.items.map((item) => item.illustration?.part)).toEqual([1, 2, 3]);
        expect(new Set(scene.items.map((item) => item.illustration?.scene)).size).toBe(1);
      }
      const answers = Object.fromEntries(test.items.map((item) => [item.id, item.answer]));
      expect(scoreMockTest(questions, answers)).toMatchObject({
        score: 50, maxScore: 50, passed: true, correctQuestions: questions.length,
      });
    }
  });

  it("menyertakan pembahasan dua bahasa dan seluruh media lokal untuk paket tambahan", () => {
    const items = extra.tests.flatMap((test) => test.items);
    expect(items).toHaveLength(508);
    const files = new Set<string>();
    for (const item of items) {
      expect(item.explanation.slice(0, 2).map((block) => block.type)).toEqual(["text", "translation"]);
      if (item.image) files.add(item.image);
      if (item.illustration) files.add(item.illustration.scene);
    }
    expect(files.size).toBe(56);
    for (const file of files) {
      const url = gentsukiMediaUrl("https://cdn.example.org", file);
      expect(url).toBe(`/gentsuki/media/${file}`);
      const bytes = readFileSync(join(process.cwd(), "public", url));
      expect(file).toContain(createHash("sha256").update(bytes).digest("hex").slice(0, 10));
    }
  });
});
