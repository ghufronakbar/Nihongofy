// Soal JLPT Meter ditulis khusus untuk fitur ini dan tidak diambil dari bank soal
// paket ujian (dijaga data.test.ts). Kunci objek (mis. `r01`) menjadi bagian dari id
// yang ikut tersimpan di riwayat user, jadi jangan dipakai ulang untuk soal lain.

export const METER_LEVELS = ["N5", "N4", "N3", "N2", "N1"] as const;
export type MeterLevel = (typeof METER_LEVELS)[number];

export const METER_KINDS = ["reading", "context", "grammar", "dokkai"] as const;
export type MeterKind = (typeof METER_KINDS)[number];

export type MeterQuestion = {
  id: string;
  level: MeterLevel;
  kind: MeterKind;
  /** Bacaan, hanya untuk `dokkai`. */
  passage?: string;
  /** Markup internal: `__teks__` = garis bawah. */
  text: string;
  correct: string;
  wrong: readonly [string, string, string];
};

/** [soal, jawaban benar, tiga pengecoh] */
type Item = readonly [text: string, correct: string, wrong1: string, wrong2: string, wrong3: string];
/** [bacaan, pertanyaan, jawaban benar, tiga pengecoh] */
type DokkaiItem = readonly [passage: string, ...item: Item];

type LevelSource = {
  reading: Record<`r${number}`, Item>;
  context: Record<`c${number}`, Item>;
  grammar: Record<`g${number}`, Item>;
  dokkai: Record<`d${number}`, DokkaiItem>;
};

export function defineMeterLevel(level: MeterLevel, source: LevelSource): MeterQuestion[] {
  const toQuestion = (kind: MeterKind, key: string, item: Item, passage?: string): MeterQuestion => {
    const [text, correct, ...wrong] = item;
    return { id: `${level.toLowerCase()}-${key}`, level, kind, ...(passage ? { passage } : {}), text, correct, wrong };
  };
  return [
    ...(["reading", "context", "grammar"] as const).flatMap((kind) =>
      Object.entries(source[kind]).map(([key, item]) => toQuestion(kind, key, item))),
    ...Object.entries(source.dokkai).map(([key, [passage, ...item]]) => toQuestion("dokkai", key, item, passage)),
  ];
}
