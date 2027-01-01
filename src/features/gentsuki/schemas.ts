import { z } from "zod";

/**
 * Data statis hasil impor Anki dan paket JA-ID di scripts/gentsuki. Teks Jepang
 * memakai markup `{漢字|かんじ}` yang dirender `JapaneseText`.
 */

export const GENTSUKI_CHAPTER_COUNT = 24;
export const GENTSUKI_TEST_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as const;
export const GentsukiTestNumberSchema = z.number().int().refine(
  (value) => (GENTSUKI_TEST_NUMBERS as readonly number[]).includes(value),
);

// Nama file ber-hash isi (`gm_b01_sig_red-d40c88a664.png`), lihat import-apkg.py.
const MediaFileSchema = z.string().regex(/^[\w.-]+-[0-9a-f]{10}\.(png|jpe?g|webp)$/);
const MarkupSchema = z.string().trim().min(1);

export const GentsukiBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: MarkupSchema }).strict(),
  // Terjemahan Indonesia dari kalimat Jepang di atasnya.
  z.object({ type: z.literal("translation"), text: MarkupSchema }).strict(),
  // Judul kecil, mis. "Aturan yang benar".
  z.object({ type: z.literal("label"), text: MarkupSchema }).strict(),
  // Catatan penting, mis. "CATATAN 2026: …".
  z.object({ type: z.literal("note"), text: MarkupSchema }).strict(),
  // Asal-usul dan status verifikasi soal.
  z.object({ type: z.literal("meta"), text: MarkupSchema }).strict(),
  z.object({ type: z.literal("link"), text: MarkupSchema, url: z.url({ protocol: /^https$/ }) }).strict(),
  z.object({ type: z.literal("image"), image: MediaFileSchema, caption: z.string() }).strict(),
]);

export const KOTOBA_KINDS: Record<GentsukiKotoba["kind"], string> = {
  "kata-benda": "Kata benda",
  "kata-kerja": "Kata kerja",
  "istilah-teknis": "Istilah teknis",
  "ungkapan-soal": "Ungkapan soal",
};

export const GentsukiKotobaSchema = z
  .object({
    id: z.string().regex(/^\d+$/),
    word: MarkupSchema,
    reading: MarkupSchema,
    romaji: MarkupSchema,
    meaning: MarkupSchema,
    kind: z.enum(["kata-benda", "kata-kerja", "istilah-teknis", "ungkapan-soal"]),
    note: MarkupSchema,
    source: MarkupSchema,
    example: z.object({ ja: MarkupSchema, id: MarkupSchema }).strict().optional(),
    image: MediaFileSchema.optional(),
  })
  .strict();

const SoalBaseSchema = z.object({
  id: z.string().regex(/^\d+$/),
  /** Prioritas belajar 0–3 (⭐), bukan perkiraan soal yang pasti keluar. */
  stars: z.number().int().min(0).max(3),
  statement: MarkupSchema,
  translation: MarkupSchema,
  /** "O" = pernyataan benar (〇), "X" = salah (×). */
  answer: z.enum(["O", "X"]),
  keyLabel: MarkupSchema,
  keyText: MarkupSchema,
  explanation: z.array(GentsukiBlockSchema).min(1),
  reference: z.array(GentsukiBlockSchema),
  image: MediaFileSchema.optional(),
  category: z.string().min(1).optional(),
  /** Aturan berubah setelah buku terbit (2025–2026) atau diberi CATATAN 2026. */
  update2026: z.literal(true).optional(),
});

export const GentsukiSoalSchema = SoalBaseSchema.strict();

export const GentsukiSimulationItemSchema = SoalBaseSchema.extend({
  test: GentsukiTestNumberSchema,
  /** Nomor soal di sumber, 48 soal dengan skenario atau 50 soal tunggal. */
  number: z.number().int().min(1).max(50),
  topic: z.string().min(1).optional(),
  illustration: z
    .object({
      prompt: MarkupSchema,
      promptTranslation: MarkupSchema,
      scene: MediaFileSchema,
      /** Nomor pernyataan (1)–(3) dalam satu soal ilustrasi. */
      part: z.number().int().min(1).max(3),
    })
    .strict()
    .optional(),
}).strict();

export const GentsukiChapterSchema = z
  .object({
    number: z.number().int().min(1).max(GENTSUKI_CHAPTER_COUNT),
    titleJa: z.string().min(1),
    titleId: z.string().min(1),
    romaji: z.string().min(1),
    kotoba: z.array(GentsukiKotobaSchema).min(1),
    soal: z.array(GentsukiSoalSchema).min(1),
  })
  .strict();

export const GentsukiSimulationTestSchema = z
  .object({
    number: GentsukiTestNumberSchema,
    titleJa: z.string().min(1),
    items: z.array(GentsukiSimulationItemSchema).min(1),
  })
  .strict();

export const GentsukiSimulationSchema = z
  .object({ tests: z.array(GentsukiSimulationTestSchema).min(1) })
  .strict();

export type GentsukiBlock = z.infer<typeof GentsukiBlockSchema>;
export type GentsukiKotoba = z.infer<typeof GentsukiKotobaSchema>;
export type GentsukiSoal = z.infer<typeof GentsukiSoalSchema>;
export type GentsukiSimulationItem = z.infer<typeof GentsukiSimulationItemSchema>;
export type GentsukiChapter = z.infer<typeof GentsukiChapterSchema>;
export type GentsukiSimulationTest = z.infer<typeof GentsukiSimulationTestSchema>;

export type GentsukiChapterSummary = Pick<GentsukiChapter, "number" | "titleJa" | "titleId" | "romaji"> & {
  kotobaCount: number;
  soalCount: number;
};

/** Segmen URL bab: "1"–"24" tanpa nol di depan. */
export const GentsukiChapterParamSchema = z
  .string()
  .regex(/^[1-9]\d?$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(GENTSUKI_CHAPTER_COUNT));

export const GentsukiTestParamSchema = z
  .string()
  .regex(/^[1-9]\d?$/)
  .transform(Number)
  .pipe(GentsukiTestNumberSchema);

export function gentsukiMediaUrl(baseUrl: string, file: string): string {
  if (file.startsWith("mock-")) return `/gentsuki/media/${file}`;
  return `${baseUrl}/${file}`;
}
