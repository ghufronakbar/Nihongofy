"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowRight, Eraser, Eye, RotateCcw } from "lucide-react";
import type { KanaStroke } from "../data/strokes";
import { CANVAS_SIZE, judgeStroke, type Point, type StrokeVerdict } from "../lib/stroke-matching";
import { DrawnStroke, GHOST, GUIDE, INK, KanaCanvas, StrokeNumber, StrokePath } from "./kana-canvas";

/** Setelah salah sebanyak ini pada goresan yang sama, contohnya diputar otomatis. */
const MISSES_BEFORE_DEMO = 2;

type FailReason = Extract<StrokeVerdict, { ok: false }>["reason"];

const FAIL_MESSAGES: Record<FailReason, (stroke: number) => string> = {
  "too-short": () => "Coretannya terlalu pendek. Tarik garisnya sampai selesai.",
  reversed: () => "Arahnya terbalik. Mulai dari ujung yang satunya.",
  "wrong-order": (stroke) => `Itu goresan lain. Sekarang giliran goresan ${stroke}.`,
  "wrong-place": () => "Bentuknya sudah benar, tetapi letaknya terlalu jauh.",
  "wrong-shape": () => "Bentuknya belum pas. Coba tulis lagi goresan ini.",
};

function toPathData(points: readonly Point[]) {
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  let d = `M${first[0].toFixed(1)} ${first[1].toFixed(1)}`;
  rest.forEach((point, index) => {
    const following = rest[index + 1] ?? point;
    const middle = [(point[0] + following[0]) / 2, (point[1] + following[1]) / 2];
    d += `Q${point[0].toFixed(1)} ${point[1].toFixed(1)} ${middle[0].toFixed(1)} ${middle[1].toFixed(1)}`;
  });
  return d;
}

/** Latihan menulis dengan jari, mouse, atau pen (termasuk Apple Pencil) lewat Pointer Events. */
export function KanaWritingPad({
  char,
  strokes,
  penOnly,
  onPenOnlyChange,
  onNext,
}: {
  char: string;
  strokes: readonly KanaStroke[];
  /** Sentuhan tangan diabaikan setelah pen dipakai, supaya telapak tangan tidak ikut mencoret. */
  penOnly: boolean;
  onPenOnlyChange: (penOnly: boolean) => void;
  onNext: (() => void) | null;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const livePathRef = useRef<SVGPathElement>(null);
  const drawing = useRef<{ pointerId: number; pointerType: string; points: Point[] } | null>(null);

  const [ink, setInk] = useState<string[]>([]);
  const [guided, setGuided] = useState(true);
  const [misses, setMisses] = useState({ total: 0, here: 0 });
  const [rejected, setRejected] = useState<{ id: number; d: string } | null>(null);
  const [demoRun, setDemoRun] = useState(0);
  const [message, setMessage] = useState("");

  const current = ink.length;
  const finished = current === strokes.length;

  // Safari iPadOS tetap memakai touchmove untuk Scribble dan scroll, sehingga coretan
  // Apple Pencil yang cepat bisa terputus. React memasang listener touch sebagai pasif.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const keepDrawing = (event: TouchEvent) => event.preventDefault();
    svg.addEventListener("touchmove", keepDrawing, { passive: false });
    return () => svg.removeEventListener("touchmove", keepDrawing);
  }, []);

  function clearLivePath() {
    drawing.current = null;
    livePathRef.current?.setAttribute("d", "");
  }

  function restart(nextGuided = guided) {
    clearLivePath();
    setInk([]);
    setGuided(nextGuided);
    setMisses({ total: 0, here: 0 });
    setRejected(null);
    setDemoRun(0);
    setMessage("");
  }

  function addPoints(event: PointerEvent<SVGSVGElement>) {
    const active = drawing.current;
    if (!active) return;
    const box = event.currentTarget.getBoundingClientRect();
    const border = event.currentTarget.clientLeft;
    const scale = CANVAS_SIZE / (box.width - border * 2);
    const samples = event.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const sample of samples.length > 0 ? samples : [event.nativeEvent]) {
      active.points.push([
        (sample.clientX - box.left - border) * scale,
        (sample.clientY - box.top - border) * scale,
      ]);
    }
    livePathRef.current?.setAttribute("d", toPathData(active.points));
  }

  function startStroke(event: PointerEvent<SVGSVGElement>) {
    if (finished || event.button !== 0) return;
    const isPen = event.pointerType === "pen";
    if (event.pointerType === "touch" && penOnly) return;
    // Telapak tangan sering menyentuh layar lebih dulu daripada ujung pen.
    if (drawing.current && !(isPen && drawing.current.pointerType === "touch")) return;
    if (isPen && !penOnly) onPenOnlyChange(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = { pointerId: event.pointerId, pointerType: event.pointerType, points: [] };
    addPoints(event);
  }

  function moveStroke(event: PointerEvent<SVGSVGElement>) {
    if (drawing.current?.pointerId === event.pointerId) addPoints(event);
  }

  function endStroke(event: PointerEvent<SVGSVGElement>) {
    const active = drawing.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const { points } = active;
    clearLivePath();

    const verdict = judgeStroke(points, strokes, current, guided);
    if (verdict.ok) {
      setInk((lines) => [...lines, toPathData(points)]);
      setMisses((count) => ({ ...count, here: 0 }));
      setRejected(null);
      setDemoRun(0);
      setMessage(current + 1 < strokes.length ? `Goresan ${current + 1} benar. Lanjut goresan ${current + 2}.` : "");
      return;
    }

    setMessage(FAIL_MESSAGES[verdict.reason](current + 1));
    if (verdict.reason === "too-short") return;
    setRejected((last) => ({ id: (last?.id ?? 0) + 1, d: toPathData(points) }));
    setMisses((count) => ({ total: count.total + 1, here: count.here + 1 }));
    if (misses.here + 1 >= MISSES_BEFORE_DEMO) setDemoRun((run) => run + 1);
  }

  function cancelStroke(event: PointerEvent<SVGSVGElement>) {
    if (drawing.current?.pointerId === event.pointerId) clearLivePath();
  }

  const target = strokes[current];
  const status = finished
    ? misses.total === 0
      ? `Selesai. Semua goresan ${char} benar sejak percobaan pertama.`
      : `Selesai. Huruf ${char} jadi setelah ${misses.total} kali mengulang goresan.`
    : message || `Tulis goresan ${current + 1} dari ${strokes.length}.`;

  return (
    <div className="space-y-4">
      <KanaCanvas
        ref={svgRef}
        role="img"
        aria-label={`Area menulis huruf ${char}`}
        className="cursor-crosshair touch-none [-webkit-touch-callout:none]"
        onPointerDown={startStroke}
        onPointerMove={moveStroke}
        onPointerUp={endStroke}
        onPointerCancel={cancelStroke}
      >
        {guided || finished
          ? strokes.map((stroke) => <StrokePath key={stroke.d} d={stroke.d} className={GHOST} />)
          : null}
        {target && demoRun > 0 ? <DrawnStroke key={`${current}-${demoRun}`} stroke={target} className={GUIDE} /> : null}
        {ink.map((d, index) => <StrokePath key={index} d={d} className={INK} />)}
        {rejected ? <StrokePath key={rejected.id} d={rejected.d} className="kana-ink-reject stroke-neo-coral" /> : null}
        {target && guided ? <StrokeNumber stroke={target} number={current + 1} /> : null}
        <path
          ref={livePathRef}
          className={`fill-none ${INK}`}
          strokeWidth={6.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </KanaCanvas>

      <p aria-live="polite" className="min-h-10 text-center sm:min-h-5 text-sm font-bold text-balance">{status}</p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {finished ? (
          <>
            <button type="button" onClick={() => restart()} className="neo-button bg-white px-3 text-black sm:px-5">
              <RotateCcw className="size-5" aria-hidden="true" />
              Tulis lagi
            </button>
            {guided ? (
              <button type="button" onClick={() => restart(false)} className="neo-button bg-neo-yellow px-3 text-black sm:px-5">
                Tanpa garis bantu
              </button>
            ) : null}
            {onNext ? (
              <button type="button" onClick={onNext} className="neo-button bg-neo-green px-3 text-black sm:px-5">
                Huruf berikutnya
                <ArrowRight className="size-5" aria-hidden="true" />
              </button>
            ) : null}
          </>
        ) : (
          <>
            <button
              type="button"
              role="switch"
              aria-checked={guided}
              onClick={() => restart(!guided)}
              className={`neo-button px-3 text-black sm:px-5 ${guided ? "bg-neo-green" : "bg-white"}`}
            >
              Garis bantu: {guided ? "nyala" : "mati"}
            </button>
            <button type="button" onClick={() => setDemoRun((run) => run + 1)} className="neo-button bg-white px-3 text-black sm:px-5">
              <Eye className="size-5" aria-hidden="true" />
              Contoh
            </button>
            <button type="button" onClick={() => restart()} disabled={current === 0} className="neo-button bg-white px-3 text-black sm:px-5">
              <Eraser className="size-5" aria-hidden="true" />
              Hapus
            </button>
          </>
        )}
      </div>

      {penOnly ? (
        <p className="flex flex-wrap items-center justify-center gap-x-3 text-xs font-semibold">
          Pen terdeteksi, sentuhan tangan diabaikan.
          <button type="button" onClick={() => onPenOnlyChange(false)} className="min-h-11 cursor-pointer font-bold underline underline-offset-4">
            Pakai jari lagi
          </button>
        </p>
      ) : null}
    </div>
  );
}
