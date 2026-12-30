import { describe, expect, it } from "vitest";
import { HIRAGANA, KATAKANA } from "../data/kana";
import { KANA_HINTS } from "../data/hints";
import { KANA_STROKES } from "../data/strokes";
import {
  CANVAS_SIZE,
  judgeStroke,
  pathToPoints,
  polylineLength,
  resample,
  withoutFlick,
  type Point,
} from "./stroke-matching";

const STROKE_COUNTS: Record<string, number> = {
  あ: 3, い: 2, う: 2, え: 2, お: 3, か: 3, き: 4, く: 1, け: 3, こ: 2, さ: 3, し: 1, す: 2, せ: 3, そ: 1,
  た: 4, ち: 2, つ: 1, て: 1, と: 2, な: 4, に: 3, ぬ: 2, ね: 2, の: 1, は: 3, ひ: 1, ふ: 4, へ: 1, ほ: 4,
  ま: 3, み: 2, む: 3, め: 2, も: 3, や: 3, ゆ: 2, よ: 2, ら: 2, り: 2, る: 1, れ: 2, ろ: 1, わ: 2, を: 3, ん: 1,
  ア: 2, イ: 2, ウ: 3, エ: 3, オ: 3, カ: 2, キ: 3, ク: 2, ケ: 3, コ: 2, サ: 3, シ: 3, ス: 2, セ: 2, ソ: 2,
  タ: 3, チ: 3, ツ: 3, テ: 3, ト: 2, ナ: 2, ニ: 2, ヌ: 2, ネ: 4, ノ: 1, ハ: 2, ヒ: 2, フ: 1, ヘ: 1, ホ: 4,
  マ: 2, ミ: 3, ム: 2, メ: 2, モ: 3, ヤ: 2, ユ: 2, ヨ: 3, ラ: 2, リ: 2, ル: 2, レ: 1, ロ: 3, ワ: 2, ヲ: 3, ン: 2,
};

const KANA = [...HIRAGANA, ...KATAKANA];

const everyStroke = KANA.flatMap(({ char }) =>
  KANA_STROKES[char].map((stroke, index) => ({ char, index, points: pathToPoints(stroke.d) })),
);

/** Tulisan tangan tiruan: digeser, diperbesar, dan bergelombang, tetapi bentuknya benar. */
function wobble(points: readonly Point[], shift: Point, scale: number, wave: number): Point[] {
  return resample(points, 60).map(([x, y], index) => [
    (x - 54.5) * scale + 54.5 + shift[0] + Math.sin(index / 4) * wave,
    (y - 54.5) * scale + 54.5 + shift[1] + Math.cos(index / 5) * wave,
  ]);
}

describe("data goresan dan hint kana", () => {
  it("memiliki jumlah goresan baku untuk 46 hiragana dan 46 katakana", () => {
    expect(HIRAGANA).toHaveLength(46);
    expect(KATAKANA).toHaveLength(46);
    expect(Object.fromEntries(KANA.map(({ char }) => [char, KANA_STROKES[char]?.length]))).toEqual(STROKE_COUNTS);
  });

  it("menjaga semua titik goresan di dalam kanvas", () => {
    for (const { char, points } of everyStroke) {
      for (const [x, y] of points) {
        expect(Number.isFinite(x) && Number.isFinite(y), char).toBe(true);
        expect(Math.min(x, y), char).toBeGreaterThanOrEqual(0);
        expect(Math.max(x, y), char).toBeLessThanOrEqual(CANVAS_SIZE);
      }
    }
  });

  it("memiliki hint dengan bunyi yang cocok dengan romaji kartunya", () => {
    expect(Object.keys(KANA_HINTS).sort()).toEqual(KANA.map(({ char }) => char).sort());
    for (const { char, romaji } of KANA) {
      const hint = KANA_HINTS[char];
      expect(hint.phrase[1].toLowerCase(), char).toBe(romaji);
      expect(hint.note.length, char).toBeGreaterThan(0);
      expect(hint.art.length, char).toBeGreaterThan(0);
    }
  });
});

describe("resample", () => {
  it("menghasilkan titik berjarak sama tanpa mengubah ujung garis", () => {
    const points = resample([[0, 0], [1, 0], [30, 0]], 4);
    expect(points).toEqual([[0, 0], [10, 0], [20, 0], [30, 0]]);
  });

  it("tetap aman untuk satu titik", () => {
    expect(resample([[5, 5]], 3)).toEqual([[5, 5], [5, 5], [5, 5]]);
  });
});

describe("judgeStroke", () => {
  it.each([true, false])("menerima goresan yang persis untuk seluruh kana (garis bantu: %s)", (guided) => {
    for (const { char, index, points } of everyStroke) {
      expect(judgeStroke(points, KANA_STROKES[char], index, guided), `${char} ${index + 1}`).toEqual({ ok: true });
    }
  });

  it("menerima tulisan tangan yang sedikit meleset", () => {
    for (const { char, index, points } of everyStroke) {
      const guided = wobble(points, [4, -3], 0.95, 1.5);
      expect(judgeStroke(guided, KANA_STROKES[char], index, true), `${char} ${index + 1}`).toEqual({ ok: true });
      const free = wobble(points, [-7, 6], 0.85, 1.5);
      expect(judgeStroke(free, KANA_STROKES[char], index, false), `${char} ${index + 1}`).toEqual({ ok: true });
    }
  });

  it("menolak arah terbalik untuk seluruh kana", () => {
    for (const { char, index, points } of everyStroke) {
      const verdict = judgeStroke([...points].reverse(), KANA_STROKES[char], index, true);
      expect(verdict.ok, `${char} ${index + 1}`).toBe(false);
    }
  });

  it("menerima goresan yang ditulis tanpa kait penutup", () => {
    const withFlick = everyStroke.filter(({ points }) => withoutFlick(points));
    expect(withFlick.map(({ char }) => char)).toEqual(expect.arrayContaining(["い", "う", "え", "き", "さ", "ふ", "り"]));
    for (const { char, index, points } of withFlick) {
      const body = withoutFlick(points)!;
      expect(polylineLength(body), `${char} ${index + 1}`).toBeLessThan(polylineLength(points));
      expect(judgeStroke(body, KANA_STROKES[char], index, true), `${char} ${index + 1}`).toEqual({ ok: true });
    }
  });

  it("membedakan huruf yang mirip bentuknya", () => {
    for (const [drawn, target] of [["る", "ろ"], ["ろ", "る"], ["つ", "て"], ["し", "つ"], ["ん", "し"]]) {
      const points = pathToPoints(KANA_STROKES[drawn][0].d);
      expect(judgeStroke(points, KANA_STROKES[target], 0, false).ok, `${drawn} untuk ${target}`).toBe(false);
    }
  });

  it.each([true, false])("menolak goresan panjang シ/ツ dan ソ/ン yang ditukar (garis bantu: %s)", (guided) => {
    for (const [drawn, target] of [["シ", "ツ"], ["ツ", "シ"], ["ソ", "ン"], ["ン", "ソ"]]) {
      const last = KANA_STROKES[target].length - 1;
      const points = pathToPoints(KANA_STROKES[drawn][last].d);
      expect(judgeStroke(points, KANA_STROKES[target], last, guided), `${drawn} untuk ${target}`)
        .toEqual({ ok: false, reason: "reversed" });
    }
  });

  it("menyebut alasan yang tepat", () => {
    const a = KANA_STROKES["あ"];
    const first = pathToPoints(a[0].d);
    expect(judgeStroke([...first].reverse(), a, 0, true)).toEqual({ ok: false, reason: "reversed" });
    expect(judgeStroke(pathToPoints(a[1].d), a, 0, true)).toEqual({ ok: false, reason: "wrong-order" });
    expect(judgeStroke([[10, 10], [11, 11]], a, 0, true)).toEqual({ ok: false, reason: "too-short" });
    expect(judgeStroke(first.map(([x, y]) => [x, y + 40] as Point), a, 0, true)).toEqual({ ok: false, reason: "wrong-place" });
    expect(judgeStroke([[10, 100], [100, 100], [100, 10]], a, 0, true)).toEqual({ ok: false, reason: "wrong-shape" });
  });

  it("tidak menerima garis lurus untuk goresan yang melengkung jauh", () => {
    for (const char of ["く", "へ", "し", "つ", "の", "る", "ろ", "ん", "フ", "ヘ", "ム", "レ", "マ", "ア"]) {
      const points = pathToPoints(KANA_STROKES[char][0].d);
      const straight: Point[] = [points[0], points[points.length - 1]];
      expect(judgeStroke(straight, KANA_STROKES[char], 0, true).ok, char).toBe(false);
      expect(judgeStroke(straight, KANA_STROKES[char], 0, false).ok, char).toBe(false);
    }
  });

  it("mengukur panjang garis", () => {
    expect(polylineLength([[0, 0], [3, 4], [3, 14]])).toBe(15);
  });
});
