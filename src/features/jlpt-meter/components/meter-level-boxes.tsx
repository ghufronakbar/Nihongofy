import { cn } from "@/lib/utils";
import { METER_LEVEL_SIZE, type MeterLevelResult } from "../engine";

/** Hasil per level, N5 sampai N1. Statusnya ditulis, tidak hanya dibedakan warna. */
export function MeterLevelBoxes({ levels }: { levels: MeterLevelResult[] }) {
  return (
    <ul className="grid grid-cols-5 gap-2 sm:gap-3">
      {levels.map((item) => (
        <li
          key={item.level}
          className={cn(
            "flex flex-col items-center rounded-lg border-[3px] border-neo-ink px-1 py-3 text-center text-neo-ink",
            item.passed ? "bg-neo-green" : "bg-[#ffb3b5]",
          )}
        >
          <span className="text-xl font-black sm:text-3xl">{item.level}</span>
          <span className="mt-1 font-mono text-sm font-bold tabular-nums">{item.correct}/{METER_LEVEL_SIZE}</span>
          <span className="mt-1 text-[11px] leading-tight font-bold sm:text-xs">{item.passed ? "lulus" : "belum lulus"}</span>
        </li>
      ))}
    </ul>
  );
}
