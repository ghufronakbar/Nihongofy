import type { KanaStroke } from "../data/strokes";

/** Titik di kanvas 109 x 109, sama dengan koordinat strokes.ts. */
export type Point = readonly [x: number, y: number];

export const CANVAS_SIZE = 109;

const SAMPLES = 32;
const CURVE_STEPS = 12;
/** Coretan lebih pendek dari ini dianggap sentuhan tidak sengaja. */
const MIN_LENGTH = 5;

export type StrokeVerdict =
  | { ok: true }
  | { ok: false; reason: "too-short" | "reversed" | "wrong-order" | "wrong-place" | "wrong-shape" };

function distance(a: Point, b: Point) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

export function polylineLength(points: readonly Point[]) {
  let length = 0;
  for (let index = 1; index < points.length; index++) length += distance(points[index - 1], points[index]);
  return length;
}

/** Membaca path M/C absolut dari strokes.ts menjadi deretan titik. */
export function pathToPoints(d: string): Point[] {
  const points: Point[] = [];
  let current: Point = [0, 0];
  for (const [, command, body] of d.matchAll(/([MC])([^MC]+)/g)) {
    const values = body.trim().split(/\s+/).map(Number);
    if (command === "M") {
      current = [values[0], values[1]];
      points.push(current);
      continue;
    }
    const start = current;
    const [x1, y1, x2, y2, x3, y3] = values;
    for (let step = 1; step <= CURVE_STEPS; step++) {
      const t = step / CURVE_STEPS;
      const u = 1 - t;
      const [a, b, c, e] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      points.push([
        a * start[0] + b * x1 + c * x2 + e * x3,
        a * start[1] + b * y1 + c * y2 + e * y3,
      ]);
    }
    current = [x3, y3];
  }
  return points;
}

/** Membagi garis menjadi titik berjarak sama, supaya kecepatan menulis tidak memengaruhi nilai. */
export function resample(points: readonly Point[], count = SAMPLES): Point[] {
  const total = polylineLength(points);
  if (points.length < 2 || total === 0) return Array.from({ length: count }, () => points[0] ?? [0, 0]);

  const result: Point[] = [points[0]];
  const gap = total / (count - 1);
  let travelled = 0;
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1];
    const to = points[index];
    const segment = distance(from, to);
    while (segment > 0 && result.length < count - 1 && travelled + segment >= gap * result.length) {
      const ratio = (gap * result.length - travelled) / segment;
      result.push([from[0] + (to[0] - from[0]) * ratio, from[1] + (to[1] - from[1]) * ratio]);
    }
    travelled += segment;
  }
  while (result.length < count) result.push(points[points.length - 1]);
  return result;
}

function centroid(points: readonly Point[]): Point {
  const sum = points.reduce<[number, number]>((total, [x, y]) => [total[0] + x, total[1] + y], [0, 0]);
  return [sum[0] / points.length, sum[1] / points.length];
}

/** Kait penutup (hane) paling panjang yang boleh tidak ditulis, dalam satuan kanvas. */
const MAX_FLICK = 20;
const MIN_BODY = 10;

/**
 * Goresan tanpa kait kecil di ujungnya, atau null bila tidak punya kait.
 * Banyak orang menulis う, い, atau き tanpa kait, dan itu tetap dianggap benar.
 */
export function withoutFlick(points: readonly Point[]): Point[] | null {
  const even = resample(points, 64);
  const step = polylineLength(even) / (even.length - 1);
  const span = Math.max(2, Math.round(4 / step));
  let corner = -1;
  let sharpest = 0;
  for (let index = span; index < even.length - span; index++) {
    const [before, at, after] = [even[index - span], even[index], even[index + span]];
    const cosine =
      ((at[0] - before[0]) * (after[0] - at[0]) + (at[1] - before[1]) * (after[1] - at[1])) /
      Math.max(distance(before, at) * distance(at, after), 0.001);
    if (cosine < sharpest) {
      sharpest = cosine;
      corner = index;
    }
  }
  if (corner < 0) return null;
  const flick = (even.length - 1 - corner) * step;
  return flick <= MAX_FLICK && corner * step >= MIN_BODY ? even.slice(0, corner + 1) : null;
}

/** `bend`: rata-rata beda arah tiap ruas, 0 bila searah dan 2 bila berlawanan. */
type Comparison = { offset: number; shape: number; bend: number; lengthRatio: number };

function compare(drawn: readonly Point[], target: readonly Point[]): Comparison {
  const drawnCenter = centroid(drawn);
  const targetCenter = centroid(target);
  const [dx, dy] = [targetCenter[0] - drawnCenter[0], targetCenter[1] - drawnCenter[1]];
  const total = drawn.reduce((sum, [x, y], index) => sum + distance([x + dx, y + dy], target[index]), 0);
  let bend = 0;
  for (let index = 1; index < drawn.length; index++) {
    const [ax, ay] = [drawn[index][0] - drawn[index - 1][0], drawn[index][1] - drawn[index - 1][1]];
    const [bx, by] = [target[index][0] - target[index - 1][0], target[index][1] - target[index - 1][1]];
    bend += 1 - (ax * bx + ay * by) / Math.max(Math.hypot(ax, ay) * Math.hypot(bx, by), 0.001);
  }
  return {
    offset: Math.hypot(dx, dy),
    shape: total / drawn.length,
    bend: bend / (drawn.length - 1),
    lengthRatio: polylineLength(drawn) / Math.max(polylineLength(target), 1),
  };
}

/**
 * `guided`: garis bantu terlihat, jadi posisi dituntut lebih tepat. Tanpa garis
 * bantu huruf boleh sedikit bergeser atau berbeda ukuran.
 */
function limitsFor(targetLength: number, guided: boolean) {
  return {
    offset: guided ? 13 : 20,
    // Goresan pendek diberi batas lebih kecil, kalau tidak coretan apa pun lolos.
    shape: Math.min(guided ? 9 : 11, Math.max(4.5, targetLength * (guided ? 0.16 : 0.2))),
    // Garis pendek terlalu dipengaruhi getaran tangan untuk dinilai arahnya per ruas.
    bend: targetLength > 40 ? 0.1 + 3.5 / targetLength : Infinity,
    minRatio: guided ? 0.55 : 0.45,
    maxRatio: guided ? 1.6 : 1.9,
  };
}

function matches(result: Comparison, limits: ReturnType<typeof limitsFor>) {
  return (
    result.offset <= limits.offset &&
    result.shape <= limits.shape &&
    result.bend <= limits.bend &&
    result.lengthRatio >= limits.minRatio &&
    result.lengthRatio <= limits.maxRatio
  );
}

/** Menilai satu coretan terhadap goresan ke-`index`, termasuk arah dan urutannya. */
export function judgeStroke(
  drawnPoints: readonly Point[],
  strokes: readonly KanaStroke[],
  index: number,
  guided: boolean,
): StrokeVerdict {
  if (polylineLength(drawnPoints) < MIN_LENGTH) return { ok: false, reason: "too-short" };

  const drawn = resample(drawnPoints);
  const check = (strokeIndex: number, points: readonly Point[]) => {
    const full = pathToPoints(strokes[strokeIndex].d);
    const body = withoutFlick(full);
    const attempts = (body ? [full, body] : [full]).map((target) => {
      const result = compare(points, resample(target));
      const limits = limitsFor(polylineLength(target), guided);
      return {
        ok: matches(result, limits),
        misplaced: matches({ ...result, offset: 0 }, limits),
      };
    });
    return { ok: attempts.some(({ ok }) => ok), misplaced: attempts.some(({ misplaced }) => misplaced) };
  };

  const expected = check(index, drawn);
  if (expected.ok) return { ok: true };
  if (check(index, [...drawn].reverse()).ok) return { ok: false, reason: "reversed" };
  for (let later = index + 1; later < strokes.length; later++) {
    if (check(later, drawn).ok) return { ok: false, reason: "wrong-order" };
  }
  return { ok: false, reason: expected.misplaced ? "wrong-place" : "wrong-shape" };
}
