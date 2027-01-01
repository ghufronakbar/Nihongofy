import "server-only";
import { cache } from "react";
import { env } from "@/constants";
import {
  GENTSUKI_CHAPTER_COUNT,
  GENTSUKI_TEST_NUMBERS,
  GentsukiChapterSchema,
  GentsukiSimulationSchema,
  type GentsukiChapter,
  type GentsukiChapterSummary,
  type GentsukiSimulationTest,
} from "./schemas";

/**
 * Materi Gentsuki statis di repo (tanpa database): dibaca saat build dan setiap
 * halaman /gentsuki di-prerender. Gambar Anki ada di R2, sedangkan gambar
 * paket JA-ID dilayani dari public/gentsuki/media.
 */
export const GENTSUKI_MEDIA_BASE_URL = `${env.R2_PUBLIC_BASE_URL}/gentsuki/media`;

// Import eksplisit per file supaya setiap halaman bab hanya memuat JSON bab itu.
const CHAPTER_LOADERS: Record<number, () => Promise<{ default: unknown }>> = {
  1: () => import("./data/bab-01.json"),
  2: () => import("./data/bab-02.json"),
  3: () => import("./data/bab-03.json"),
  4: () => import("./data/bab-04.json"),
  5: () => import("./data/bab-05.json"),
  6: () => import("./data/bab-06.json"),
  7: () => import("./data/bab-07.json"),
  8: () => import("./data/bab-08.json"),
  9: () => import("./data/bab-09.json"),
  10: () => import("./data/bab-10.json"),
  11: () => import("./data/bab-11.json"),
  12: () => import("./data/bab-12.json"),
  13: () => import("./data/bab-13.json"),
  14: () => import("./data/bab-14.json"),
  15: () => import("./data/bab-15.json"),
  16: () => import("./data/bab-16.json"),
  17: () => import("./data/bab-17.json"),
  18: () => import("./data/bab-18.json"),
  19: () => import("./data/bab-19.json"),
  20: () => import("./data/bab-20.json"),
  21: () => import("./data/bab-21.json"),
  22: () => import("./data/bab-22.json"),
  23: () => import("./data/bab-23.json"),
  24: () => import("./data/bab-24.json"),
};

export const getGentsukiChapter = cache(async (number: number): Promise<GentsukiChapter | null> => {
  const load = CHAPTER_LOADERS[number];
  if (!load) return null;
  const chapter = GentsukiChapterSchema.parse((await load()).default);
  if (chapter.number !== number) {
    throw new Error(`bab-${String(number).padStart(2, "0")}.json berisi bab ${chapter.number}`);
  }
  return chapter;
});

export const getGentsukiChapterSummaries = cache(async (): Promise<GentsukiChapterSummary[]> => {
  const chapters = await Promise.all(
    Array.from({ length: GENTSUKI_CHAPTER_COUNT }, (_, index) => getGentsukiChapter(index + 1)),
  );
  return chapters.map((chapter, index) => {
    if (!chapter) throw new Error(`Data bab ${index + 1} tidak ada`);
    return {
      number: chapter.number,
      titleJa: chapter.titleJa,
      titleId: chapter.titleId,
      romaji: chapter.romaji,
      kotobaCount: chapter.kotoba.length,
      soalCount: chapter.soal.length,
    };
  });
});

export const getGentsukiSimulationTests = cache(async (): Promise<GentsukiSimulationTest[]> => {
  const bundles = await Promise.all([import("./data/simulasi.json"), import("./data/simulasi-tambahan.json")]);
  const tests = bundles.flatMap((bundle) => GentsukiSimulationSchema.parse(bundle.default).tests);
  if (tests.length !== GENTSUKI_TEST_NUMBERS.length || tests.some((test, i) => test.number !== GENTSUKI_TEST_NUMBERS[i])) {
    throw new Error("Daftar mock test Gentsuki tidak sesuai dengan nomor rute");
  }
  return tests;
});

export async function getGentsukiSimulationTest(number: number): Promise<GentsukiSimulationTest | null> {
  return (await getGentsukiSimulationTests()).find((test) => test.number === number) ?? null;
}
