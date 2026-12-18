"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Repeat, RotateCcw, Shuffle, Trophy, X } from "lucide-react";
import { FuriganaScope } from "@/components/furigana-scope";
import { JapaneseText } from "@/components/japanese-text";
import { cn } from "@/lib/utils";
import { KOTOBA_KINDS, type GentsukiKotoba } from "../schemas";
import { gentsukiChapterPath } from "./gentsuki-chapter-header";
import { GentsukiImage } from "./gentsuki-content";
import { ShortcutHint, useKeyboardShortcuts } from "./use-keyboard-shortcuts";

type Grade = "hafal" | "belum";
type FrontSide = "ja" | "id";
type RoundKind = "urut" | "acak" | "ulang";

const ROUND_LABELS: Record<RoundKind, string> = {
  urut: "Urutan buku",
  acak: "Urutan acak",
  ulang: "Ulangi yang belum hafal",
};

const FRONT_LABELS: Record<FrontSide, string> = {
  ja: "Kata Jepang",
  id: "Arti",
};

function shuffled<T>(values: readonly T[]): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Flashcard kotoba satu bab: depan kata Jepang (atau arti), belakang cara baca,
 * arti, gambar, penjelasan, dan contoh. Tandai "Hafal"/"Belum hafal", lalu ulangi
 * yang belum hafal. Semua state di browser; tidak ada yang disimpan ke server.
 */
export function GentsukiKotobaFlashcard({
  kotoba,
  mediaBaseUrl,
  chapterNumber,
}: {
  kotoba: GentsukiKotoba[];
  mediaBaseUrl: string;
  chapterNumber: number;
}) {
  const byId = useMemo(() => new Map(kotoba.map((item) => [item.id, item])), [kotoba]);
  const allIds = useMemo(() => kotoba.map((item) => item.id), [kotoba]);
  const [queue, setQueue] = useState<string[]>(allIds);
  const [position, setPosition] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [grades, setGrades] = useState<Record<string, Grade>>({});
  const [round, setRound] = useState<RoundKind>("urut");
  const [front, setFront] = useState<FrontSide>("ja");
  const topRef = useRef<HTMLDivElement>(null);

  const finished = position >= queue.length;
  const current = finished ? undefined : byId.get(queue[position]);
  const knownCount = queue.filter((id) => grades[id] === "hafal").length;
  const unknownIds = queue.filter((id) => grades[id] === "belum");
  const gradedCount = queue.filter((id) => grades[id] !== undefined).length;

  function scrollToTop() {
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function startRound(ids: string[], kind: RoundKind) {
    setQueue(ids);
    setPosition(0);
    setFlipped(false);
    setGrades({});
    setRound(kind);
    scrollToTop();
  }

  function goTo(nextPosition: number) {
    setPosition(Math.min(Math.max(0, nextPosition), queue.length));
    setFlipped(false);
  }

  function flip() {
    if (current) setFlipped((value) => !value);
  }

  // Menilai tanpa membalik kartu diperbolehkan: kata yang sudah dikenal bisa
  // langsung dilewati supaya putaran lebih cepat.
  function grade(value: Grade) {
    if (!current) return;
    setGrades((previous) => ({ ...previous, [current.id]: value }));
    goTo(position + 1);
  }

  useKeyboardShortcuts({
    Space: flip,
    Enter: flip,
    v: () => grade("hafal"),
    x: () => grade("belum"),
    ArrowLeft: () => {
      if (position > 0) goTo(position - 1);
    },
    ArrowRight: () => {
      if (!finished) goTo(position + 1);
    },
  });

  return (
    <div ref={topRef} className="grid scroll-mt-24 gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sisi depan kartu">
          <span className="text-sm font-bold text-foreground/70">Depan:</span>
          {(["ja", "id"] as const).map((side) => (
            <button
              key={side}
              type="button"
              aria-pressed={front === side}
              onClick={() => {
                setFront(side);
                setFlipped(false);
              }}
              className={cn(
                "neo-button min-h-10 px-3 py-2 text-xs text-black",
                front === side ? "bg-neo-yellow" : "bg-white",
              )}
            >
              {FRONT_LABELS[side]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="neo-button min-h-10 bg-white px-3 py-2 text-xs text-black"
            onClick={() => startRound(shuffled(allIds), "acak")}
          >
            <Shuffle className="size-4" aria-hidden="true" />
            Acak kartu
          </button>
          <button
            type="button"
            className="neo-button min-h-10 bg-white px-3 py-2 text-xs text-black"
            onClick={() => startRound(allIds, "urut")}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Mulai ulang
          </button>
        </div>
      </div>

      <div>
        <div className="flex flex-wrap justify-between gap-2 text-xs font-bold text-foreground/65">
          <span>
            {ROUND_LABELS[round]} · {finished ? "Selesai" : `Kartu ${position + 1} dari ${queue.length}`}
          </span>
          <span>
            Hafal {knownCount} · Belum {unknownIds.length}
          </span>
        </div>
        <div
          className="mt-2 h-3 overflow-hidden rounded-full border-2 border-neo-ink bg-white"
          role="progressbar"
          aria-label="Kartu yang sudah dinilai"
          aria-valuemin={0}
          aria-valuemax={queue.length}
          aria-valuenow={gradedCount}
        >
          <div
            className="h-full bg-neo-green transition-[width]"
            style={{ width: `${queue.length ? (gradedCount / queue.length) * 100 : 0}%` }}
          />
        </div>
      </div>

      {current ? (
        <>
          {flipped ? (
            <CardBack item={current} mediaBaseUrl={mediaBaseUrl} onFlip={flip} />
          ) : (
            <CardFront item={current} front={front} onFlip={flip} />
          )}

          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="neo-button min-h-14 bg-neo-coral text-base text-black" onClick={() => grade("belum")}>
              <X className="size-5" strokeWidth={3} aria-hidden="true" />
              Belum hafal
              <Kbd>X</Kbd>
            </button>
            <button type="button" className="neo-button min-h-14 bg-neo-green text-base text-black" onClick={() => grade("hafal")}>
              <Check className="size-5" strokeWidth={3} aria-hidden="true" />
              Hafal
              <Kbd>V</Kbd>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              className="neo-button bg-white text-black"
              disabled={position === 0}
              onClick={() => goTo(position - 1)}
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Sebelumnya
            </button>
            <button type="button" className="neo-button bg-white text-black" onClick={() => goTo(position + 1)}>
              Lewati
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>

          <ShortcutHint
            items={[
              { keys: ["Spasi", "Enter"], label: "balik kartu" },
              { keys: ["V"], label: "hafal" },
              { keys: ["X"], label: "belum hafal" },
              { keys: ["←", "→"], label: "pindah kartu" },
            ]}
          />
        </>
      ) : (
        <section className="neo-surface grid gap-5 p-6 md:p-8" aria-live="polite">
          <div className="flex items-center gap-4">
            <span className="grid size-14 place-items-center rounded-lg border-[3px] border-neo-ink bg-neo-yellow text-black">
              <Trophy className="size-7" strokeWidth={2.5} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-2xl font-black">Putaran selesai</h2>
              <p className="font-bold text-foreground/70">
                Hafal {knownCount} dari {queue.length} kartu
                {gradedCount < queue.length ? ` · ${queue.length - gradedCount} dilewati` : ""}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {unknownIds.length > 0 ? (
              <button
                type="button"
                className="neo-button bg-neo-coral text-black"
                onClick={() => startRound(shuffled(unknownIds), "ulang")}
              >
                <Repeat className="size-4" aria-hidden="true" />
                Ulangi yang belum hafal ({unknownIds.length})
              </button>
            ) : null}
            <button
              type="button"
              className={cn("neo-button text-black", unknownIds.length ? "bg-white" : "bg-neo-green")}
              onClick={() => startRound(shuffled(allIds), "acak")}
            >
              <Shuffle className="size-4" aria-hidden="true" />
              Ulangi semua (acak)
            </button>
            <Link href={gentsukiChapterPath(chapterNumber, "soal")} className="neo-button bg-neo-blue text-black">
              Latihan soal Bab {chapterNumber}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="ml-1 hidden rounded border-2 border-neo-ink bg-white px-1.5 py-0.5 font-mono text-xs leading-none text-black md:inline-block">
      {children}
    </kbd>
  );
}

function CardFront({ item, front, onFlip }: { item: GentsukiKotoba; front: FrontSide; onFlip: () => void }) {
  return (
    <button
      type="button"
      onClick={onFlip}
      className="neo-surface neo-interactive grid min-h-[16rem] w-full place-items-center gap-4 p-6 text-center md:min-h-[24rem] md:p-10"
      aria-label={`Balik kartu: ${front === "ja" ? item.reading : item.meaning}`}
    >
      <span className="grid gap-4">
        <span className="font-mono text-xs font-bold tracking-[0.1em] text-foreground/55 uppercase">
          {KOTOBA_KINDS[item.kind]}
        </span>
        {front === "ja" ? (
          <span lang="ja" className="font-japanese text-5xl leading-tight font-black break-words md:text-7xl">
            <JapaneseText text={item.word} />
          </span>
        ) : (
          <span className="text-3xl leading-tight font-black md:text-5xl">{item.meaning}</span>
        )}
        <span className="text-sm font-bold text-foreground/55">
          <span className="md:hidden">Ketuk kartu untuk membalik</span>
          <span className="hidden md:inline">Klik atau tekan Spasi untuk membalik</span>
        </span>
      </span>
    </button>
  );
}

function CardBack({ item, mediaBaseUrl, onFlip }: { item: GentsukiKotoba; mediaBaseUrl: string; onFlip: () => void }) {
  return (
    <FuriganaScope>
      <article className="neo-surface grid min-h-[16rem] gap-5 p-6 md:min-h-[24rem] md:p-10" aria-live="polite">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <p className="font-mono text-xs font-bold tracking-[0.1em] text-foreground/55 uppercase">
              {KOTOBA_KINDS[item.kind]}
            </p>
            <p lang="ja" className="font-japanese mt-2 text-4xl leading-tight font-black break-words md:text-5xl">
              <JapaneseText text={item.word} />
            </p>
            <p className="mt-2 text-lg font-bold text-foreground/75">
              <span lang="ja" className="font-japanese">
                {item.reading}
              </span>{" "}
              · {item.romaji}
            </p>
            <p className="mt-4 text-2xl leading-snug font-black">{item.meaning}</p>
          </div>
          {item.image ? (
            <GentsukiImage
              mediaBaseUrl={mediaBaseUrl}
              file={item.image}
              alt={`Gambar untuk ${item.meaning}`}
              className="size-32 shrink-0 p-1 md:size-40"
            />
          ) : null}
        </div>
        <p className="leading-7 text-foreground/80">
          <JapaneseText text={item.note} />
        </p>
        {item.example ? (
          <div className="border-l-4 border-neo-blue pl-3">
            <p lang="ja" className="font-japanese leading-8">
              例：
              <JapaneseText text={item.example.ja} />
            </p>
            <p className="text-sm leading-6 text-foreground/65">
              <JapaneseText text={item.example.id} />
            </p>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-[11px] text-foreground/50">
            Sumber: <JapaneseText text={item.source} />
          </p>
          <button type="button" className="neo-button min-h-9 bg-white px-3 py-1.5 text-xs text-black" onClick={onFlip}>
            <RotateCcw className="size-4" aria-hidden="true" />
            Lihat depan
          </button>
        </div>
      </article>
    </FuriganaScope>
  );
}
