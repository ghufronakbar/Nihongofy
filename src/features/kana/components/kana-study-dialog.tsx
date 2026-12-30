"use client";

import { useState, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowRight, PencilLine, Route, Volume2, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { KANA_HINTS } from "../data/hints";
import type { KanaCard } from "../data/kana";
import { KANA_STROKES } from "../data/strokes";
import { KanaStrokePlayer } from "./kana-stroke-player";
import { KanaWritingPad } from "./kana-writing-pad";

type StudyMode = "watch" | "write";

const MODES = [
  { value: "watch", label: "Lihat goresan", icon: Route },
  { value: "write", label: "Latihan menulis", icon: PencilLine },
] as const;

/** Kartu belajar per huruf. Dimuat terpisah karena membawa data goresan dan gambar hint. */
export function KanaStudyDialog({
  cards,
  activeKey,
  speechMessage,
  onSelect,
  onSpeak,
  onClose,
}: {
  cards: KanaCard[];
  /** null saat dialog tertutup. */
  activeKey: string | null;
  speechMessage: string;
  onSelect: (kana: KanaCard) => void;
  onSpeak: (kana: KanaCard) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<StudyMode>("watch");
  const [showHint, setShowHint] = useState(true);
  const [penOnly, setPenOnly] = useState(false);
  // Isi kartu terakhir dipertahankan selama animasi menutup dialog.
  const [lastKey, setLastKey] = useState(activeKey);
  if (activeKey && activeKey !== lastKey) setLastKey(activeKey);

  const index = cards.findIndex((card) => card.key === (activeKey ?? lastKey));
  const kana = cards[index];
  const strokes = kana ? KANA_STROKES[kana.char] : undefined;
  if (!kana || !strokes) return null;

  const hint = KANA_HINTS[kana.char];
  const previous = cards[index - 1];
  const next = cards[index + 1];

  function handleKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.key === "ArrowLeft" ? previous : event.key === "ArrowRight" ? next : undefined;
    if (!target) return;
    event.preventDefault();
    onSelect(target);
  }

  return (
    <Dialog open={activeKey !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-black/60 supports-backdrop-filter:backdrop-blur-none"
        onKeyDown={handleKeyDown}
        className="max-h-[calc(100dvh-1rem)] max-w-[calc(100%-1rem)] gap-5 overflow-y-auto overscroll-contain rounded-lg border-[3px] border-neo-ink bg-card p-4 text-card-foreground ring-0 sm:max-w-2xl sm:p-6 lg:max-w-5xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-4">
            <DialogTitle className="flex items-baseline gap-3 text-4xl leading-none font-black sm:text-5xl">
              <span lang="ja" className="font-japanese">{kana.char}</span>
              <span className="text-2xl sm:text-3xl">{kana.romaji}</span>
            </DialogTitle>
            <button
              type="button"
              onClick={() => onSpeak(kana)}
              aria-label={`Dengarkan bunyi ${kana.romaji}`}
              className="neo-button size-11 bg-neo-blue p-0 text-black"
            >
              <Volume2 className="size-5" aria-hidden="true" />
            </button>
          </div>
          <DialogClose aria-label="Tutup kartu" className="neo-button size-11 bg-white p-0 text-black">
            <X className="size-5" aria-hidden="true" />
          </DialogClose>
        </div>
        <DialogDescription className="sr-only">
          Animasi urutan goresan, hint bentuk, dan latihan menulis huruf {kana.char}.
        </DialogDescription>

        {speechMessage ? (
          <p role="status" className="border-2 border-neo-ink bg-neo-yellow px-3 py-2 text-sm font-bold text-black">
            {speechMessage}
          </p>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="min-w-0 space-y-4">
            <div role="group" aria-label="Cara belajar" className="grid grid-cols-2 gap-3">
              {MODES.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mode === value}
                  onClick={() => setMode(value)}
                  className={`neo-button px-2 text-black ${mode === value ? "bg-neo-blue" : "bg-white"}`}
                >
                  <Icon className="size-5 shrink-0" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
            {mode === "watch" ? (
              <KanaStrokePlayer key={kana.key} char={kana.char} strokes={strokes} hint={showHint ? hint : null} />
            ) : (
              <KanaWritingPad
                key={kana.key}
                char={kana.char}
                strokes={strokes}
                penOnly={penOnly}
                onPenOnlyChange={setPenOnly}
                onNext={next ? () => onSelect(next) : null}
              />
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-6">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={!previous}
                onClick={() => previous && onSelect(previous)}
                aria-label={previous ? `Huruf sebelumnya, ${previous.romaji}` : "Huruf sebelumnya"}
                className="neo-button bg-white px-4 text-black"
              >
                <ArrowLeft className="size-5" aria-hidden="true" />
                {previous?.char}
              </button>
              <p className="text-sm font-bold tabular-nums">{index + 1} dari {cards.length}</p>
              <button
                type="button"
                disabled={!next}
                onClick={() => next && onSelect(next)}
                aria-label={next ? `Huruf berikutnya, ${next.romaji}` : "Huruf berikutnya"}
                className="neo-button bg-white px-4 text-black"
              >
                {next?.char}
                <ArrowRight className="size-5" aria-hidden="true" />
              </button>
            </div>
            <section aria-labelledby="kana-hint-title">
              <div className="flex items-center justify-between gap-3">
                <h3 id="kana-hint-title" className="text-lg font-black">Mirip apa?</h3>
                <button
                  type="button"
                  aria-expanded={showHint}
                  onClick={() => setShowHint((shown) => !shown)}
                  className="min-h-11 cursor-pointer px-1 text-sm font-bold underline underline-offset-4"
                >
                  {showHint ? "Sembunyikan hint" : "Tampilkan hint"}
                </button>
              </div>
              {showHint ? (
                <>
                  <p className="mt-1 text-2xl leading-tight font-black">
                    {hint.phrase[0]}
                    <mark className="bg-neo-yellow text-black">{hint.phrase[1]}</mark>
                    {hint.phrase[2]}
                  </p>
                  <p className="mt-2 text-base leading-relaxed">{hint.note}</p>
                </>
              ) : null}
            </section>

            {kana.variations.length > 0 ? (
              <section aria-labelledby="kana-variation-title">
                <h3 id="kana-variation-title" className="text-lg font-black">Bunyi turunan</h3>
                <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
                  {kana.variations.map((variation) => (
                    <li key={variation.char} className="flex items-baseline gap-2">
                      <span lang="ja" className="font-japanese text-3xl font-black">{variation.char}</span>
                      <span className="text-base font-bold">{variation.romaji}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <p className="mt-auto text-xs leading-relaxed">
              Data goresan dari{" "}
              <a href="https://kanjivg.tagaini.net" target="_blank" rel="noreferrer" className="font-bold underline underline-offset-2">KanjiVG</a>
              {" "}(Ulrich Apel), lisensi{" "}
              <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer" className="font-bold underline underline-offset-2">CC BY-SA 3.0</a>.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
