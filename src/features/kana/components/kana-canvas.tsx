import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CANVAS_SIZE, pathToPoints, polylineLength } from "../lib/stroke-matching";
import type { KanaStroke } from "../data/strokes";

export const INK = "stroke-[#111111]";
export const GHOST = "stroke-[#d5d9e2]";
export const GUIDE = "stroke-[#2f6fe0]";

/** Kotak latihan putih dengan garis bantu silang, sama untuk animasi dan latihan menulis. */
export function KanaCanvas({ children, className, ...props }: React.ComponentProps<"svg"> & { children: ReactNode }) {
  const middle = CANVAS_SIZE / 2;
  return (
    <svg
      viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
      className={cn(
        "mx-auto block aspect-square w-full max-w-[min(100%,56dvh)] rounded-lg border-[3px] border-neo-ink bg-white select-none lg:max-w-[min(100%,calc(100dvh-21rem))]",
        className,
      )}
      {...props}
    >
      <path
        d={`M${middle} 3V${CANVAS_SIZE - 3}M3 ${middle}H${CANVAS_SIZE - 3}`}
        className="fill-none stroke-[#e3e7ef]"
        strokeWidth={0.6}
        strokeDasharray="2 2"
      />
      {children}
    </svg>
  );
}

export function StrokePath({ d, className, ...props }: React.ComponentProps<"path"> & { d: string }) {
  return (
    <path
      d={d}
      className={cn("fill-none", className)}
      strokeWidth={6.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    />
  );
}

/** Lama animasi mengikuti panjang goresan, supaya gerakannya terasa seperti menulis. */
export function strokeDuration(stroke: KanaStroke) {
  return Math.round(Math.min(2200, Math.max(400, polylineLength(pathToPoints(stroke.d)) * 11)));
}

export function DrawnStroke({ stroke, delay = 0, className }: { stroke: KanaStroke; delay?: number; className?: string }) {
  return (
    <StrokePath
      d={stroke.d}
      pathLength={1}
      className={cn("kana-stroke-draw", className)}
      style={{ animationDuration: `${strokeDuration(stroke)}ms`, animationDelay: `${delay}ms` }}
    />
  );
}

export function StrokeNumber({ stroke, number }: { stroke: KanaStroke; number: number }) {
  return (
    <text x={stroke.label[0]} y={stroke.label[1]} className="fill-[#c2272d] font-mono text-[8px] font-bold">
      {number}
    </text>
  );
}
