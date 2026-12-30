"use client";

import { useState } from "react";
import { Play, StepForward } from "lucide-react";
import type { KanaHint } from "../data/hints";
import type { KanaStroke } from "../data/strokes";
import { DrawnStroke, GHOST, GUIDE, INK, KanaCanvas, StrokeNumber, StrokePath, strokeDuration } from "./kana-canvas";

const PAUSE_BETWEEN_STROKES = 260;

/** Animasi urutan goresan: sekaligus, atau satu goresan setiap ketukan. */
export function KanaStrokePlayer({
  char,
  strokes,
  hint,
}: {
  char: string;
  strokes: readonly KanaStroke[];
  hint: KanaHint | null;
}) {
  // `step` null berarti semua goresan diputar berurutan; `run` memulai ulang animasi CSS.
  const [{ run, step }, setPlayback] = useState<{ run: number; step: number | null }>({ run: 0, step: null });
  const visible = step === null ? strokes : strokes.slice(0, step + 1);
  const delays = strokes.map((_, index) =>
    strokes.slice(0, index).reduce((total, stroke) => total + strokeDuration(stroke) + PAUSE_BETWEEN_STROKES, 200),
  );

  function playNext() {
    setPlayback((current) => ({
      run: current.run + 1,
      step: current.step === null || current.step >= strokes.length - 1 ? 0 : current.step + 1,
    }));
  }

  return (
    <div className="space-y-4">
      <KanaCanvas role="img" aria-label={`Urutan ${strokes.length} goresan huruf ${char}`}>
        {strokes.map((stroke) => <StrokePath key={stroke.d} d={stroke.d} className={GHOST} />)}
        {hint ? (
          <g className={`fill-none ${GUIDE}`} strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round">
            {hint.art.map((d) => <path key={d} d={d} />)}
          </g>
        ) : null}
        <g key={run} className={hint ? "opacity-80" : undefined}>
          {visible.map((stroke, index) =>
            step !== null && index < step ? (
              <StrokePath key={stroke.d} d={stroke.d} className={INK} />
            ) : (
              <DrawnStroke key={stroke.d} stroke={stroke} delay={step === null ? delays[index] : 0} className={INK} />
            ),
          )}
        </g>
        {strokes.map((stroke, index) => <StrokeNumber key={stroke.d} stroke={stroke} number={index + 1} />)}
      </KanaCanvas>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setPlayback((current) => ({ run: current.run + 1, step: null }))}
          className="neo-button bg-neo-yellow px-3 text-black sm:px-5"
        >
          <Play className="size-5" aria-hidden="true" />
          Putar ulang
        </button>
        {strokes.length > 1 ? (
          <button type="button" onClick={playNext} className="neo-button bg-white px-3 text-black sm:px-5">
            <StepForward className="size-5" aria-hidden="true" />
            Satu per satu
          </button>
        ) : null}
      </div>
      <p aria-live="polite" className="min-h-5 text-center text-sm font-bold">
        {step === null ? `${strokes.length} goresan` : `Goresan ${step + 1} dari ${strokes.length}`}
      </p>
    </div>
  );
}
