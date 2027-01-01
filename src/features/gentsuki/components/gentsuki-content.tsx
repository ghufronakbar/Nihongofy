import { Sparkles, Star } from "lucide-react";
import { ImageWithLightbox } from "@/components/image-with-lightbox";
import { JapaneseText } from "@/components/japanese-text";
import { cn } from "@/lib/utils";
import { gentsukiMediaUrl, type GentsukiBlock, type GentsukiSoal } from "../schemas";
import type { GentsukiAnswer } from "../mock-test";

// Komponen tampilan murni (tanpa state) yang dipakai halaman kotoba, latihan
// soal, dan mock test, baik dari Server maupun Client Component.

export function GentsukiImage({
  mediaBaseUrl,
  file,
  alt,
  className,
}: {
  mediaBaseUrl: string;
  file: string;
  alt: string;
  className?: string;
}) {
  return (
    <ImageWithLightbox
      src={gentsukiMediaUrl(mediaBaseUrl, file)}
      alt={alt}
      className={cn("rounded-md border-[3px] border-neo-ink bg-white object-contain", className)}
    />
  );
}

export function GentsukiBlocks({
  blocks,
  mediaBaseUrl,
  className,
}: {
  blocks: GentsukiBlock[];
  mediaBaseUrl: string;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-2", className)}>
      {blocks.map((block, index) => {
        switch (block.type) {
          case "text":
            return (
              <p key={index} className="leading-7">
                <JapaneseText text={block.text} />
              </p>
            );
          case "translation":
            return (
              <p key={index} className="-mt-1 text-sm leading-6 text-foreground/65">
                <JapaneseText text={block.text} />
              </p>
            );
          case "label":
            return (
              <p key={index} className="mt-2 font-mono text-xs font-bold tracking-[0.08em] uppercase text-foreground/60">
                {block.text}
              </p>
            );
          case "note":
            return (
              <p key={index} className="rounded-md border-2 border-neo-ink bg-neo-yellow/40 px-3 py-2 text-sm leading-6 font-semibold">
                <JapaneseText text={block.text} />
              </p>
            );
          case "meta":
            return (
              <p key={index} className="text-xs leading-5 text-foreground/55">
                <JapaneseText text={block.text} />
              </p>
            );
          case "link":
            return (
              <a
                key={index}
                href={block.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline underline-offset-4"
              >
                {block.text}
              </a>
            );
          case "image":
            return (
              <figure key={index} className="mt-1 grid justify-items-start gap-1">
                <GentsukiImage
                  mediaBaseUrl={mediaBaseUrl}
                  file={block.image}
                  alt={block.caption || "Ilustrasi pembahasan"}
                  className="max-h-56 w-auto max-w-full"
                />
                {block.caption ? (
                  <figcaption className="text-xs font-bold text-foreground/60">{block.caption}</figcaption>
                ) : null}
              </figure>
            );
        }
      })}
    </div>
  );
}

const CATEGORY_LABELS: Record<string, string> = {
  aturan: "Aturan",
  jebakan: "Jebakan",
  definisi: "Definisi",
  situasi: "Situasi",
  pengecualian: "Pengecualian",
  pembaruan: "Pembaruan",
  rambu: "Rambu",
  "interpretasi-rambu": "Arti rambu",
  "interpretasi-marka": "Arti marka",
  "interpretasi-sinyal": "Arti sinyal",
  "isyarat-polisi": "Isyarat polisi",
  "perbedaan-aturan": "Perbedaan aturan",
  "pejalan-kaki": "Pejalan kaki",
};

export function gentsukiCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category.replace(/-/g, " ");
}

export function GentsukiSoalBadges({ soal, extra }: { soal: Pick<GentsukiSoal, "stars" | "category" | "update2026">; extra?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
      {soal.stars > 0 ? (
        <span
          className="inline-flex items-center gap-0.5 rounded-md border-2 border-neo-ink bg-neo-yellow px-2 py-0.5 text-black"
          title="Prioritas belajar, bukan perkiraan soal yang pasti keluar"
        >
          {Array.from({ length: soal.stars }, (_, index) => (
            <Star key={index} className="size-3.5 fill-current" aria-hidden="true" />
          ))}
          <span className="sr-only">Prioritas {soal.stars} dari 3</span>
        </span>
      ) : null}
      {extra ? <span className="rounded-md border-2 border-neo-ink bg-white px-2 py-0.5 text-black">{extra}</span> : null}
      {soal.category ? (
        <span className="rounded-md border-2 border-neo-ink bg-white px-2 py-0.5 text-black">
          {gentsukiCategoryLabel(soal.category)}
        </span>
      ) : null}
      {soal.update2026 ? (
        <span className="inline-flex items-center gap-1 rounded-md border-2 border-neo-ink bg-neo-green px-2 py-0.5 text-black">
          <Sparkles className="size-3.5" aria-hidden="true" />
          Pembaruan 2025–2026
        </span>
      ) : null}
    </div>
  );
}

/** Pernyataan 〇/× beserta gambar dan terjemahan yang bisa dibuka. */
export function GentsukiStatement({
  statement,
  translation,
  image,
  mediaBaseUrl,
  size = "lg",
}: {
  statement: string;
  translation: string;
  image?: string;
  mediaBaseUrl: string;
  size?: "lg" | "md";
}) {
  return (
    <div className="grid gap-4">
      {image ? (
        <GentsukiImage
          mediaBaseUrl={mediaBaseUrl}
          file={image}
          alt="Gambar untuk soal"
          className="max-h-60 w-auto max-w-full justify-self-start"
        />
      ) : null}
      <p
        lang="ja"
        className={cn(
          "font-japanese leading-[2.1] font-bold text-foreground",
          size === "lg" ? "text-xl md:text-2xl" : "text-lg",
        )}
      >
        <JapaneseText text={statement} />
      </p>
      <details className="group rounded-md border-2 border-dashed border-neo-ink/50 px-3 py-2 text-sm">
        <summary className="cursor-pointer font-bold text-foreground/70 select-none">Lihat terjemahan</summary>
        <p className="mt-2 leading-6 text-foreground/80">
          <JapaneseText text={translation} />
        </p>
      </details>
    </div>
  );
}

export function GentsukiAnswerButtons({
  value,
  onAnswer,
  disabled,
  correctAnswer,
  size = "lg",
  showShortcuts = false,
  active = false,
}: {
  value?: GentsukiAnswer;
  onAnswer: (answer: GentsukiAnswer) => void;
  disabled?: boolean;
  /** Diisi setelah jawaban dibuka: tombol kunci ditandai hijau. */
  correctAnswer?: GentsukiAnswer;
  size?: "lg" | "md";
  /** Tampilkan tombol keyboard V/X di dalam tombol (layar lebar saja). */
  showShortcuts?: boolean;
  /** Grup yang sedang menerima shortcut V/X (soal ilustrasi dengan beberapa pernyataan). */
  active?: boolean;
}) {
  return (
    <div
      className={cn("grid grid-cols-2 gap-3 rounded-lg", active && "ring-[3px] ring-neo-yellow ring-offset-4 ring-offset-card")}
      role="group"
      aria-label="Pilih jawaban"
    >
      {(["O", "X"] as const).map((option) => {
        const selected = value === option;
        const isKey = correctAnswer === option;
        return (
          <button
            key={option}
            type="button"
            disabled={disabled}
            aria-pressed={selected}
            onClick={() => onAnswer(option)}
            className={cn(
              "neo-button w-full bg-white text-black",
              size === "lg" ? "min-h-16 text-lg" : "min-h-12 text-base",
              selected && !correctAnswer && "bg-neo-blue",
              correctAnswer && isKey && "bg-neo-green",
              correctAnswer && selected && !isKey && "bg-neo-coral",
              disabled && "disabled:opacity-100",
            )}
          >
            <span lang="ja" className={cn("font-japanese font-black", size === "lg" ? "text-3xl" : "text-2xl")}>
              {option === "O" ? "〇" : "×"}
            </span>
            {option === "O" ? "Benar" : "Salah"}
            {showShortcuts ? (
              <kbd className="ml-1 hidden rounded border-2 border-neo-ink bg-white px-1.5 py-0.5 font-mono text-xs leading-none text-black md:inline-block">
                {option === "O" ? "V" : "X"}
              </kbd>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** Kunci, kata kunci, penjelasan, dan dasar peraturan sesudah soal dijawab. */
export function GentsukiFeedback({
  soal,
  userAnswer,
  mediaBaseUrl,
  showKey = true,
}: {
  soal: Pick<GentsukiSoal, "answer" | "keyLabel" | "keyText" | "explanation" | "reference">;
  userAnswer?: GentsukiAnswer;
  mediaBaseUrl: string;
  showKey?: boolean;
}) {
  const correct = userAnswer === soal.answer;
  return (
    <div className="grid gap-4">
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border-[3px] border-neo-ink px-4 py-3 font-extrabold text-black",
          userAnswer === undefined ? "bg-neo-yellow" : correct ? "bg-neo-green" : "bg-neo-coral",
        )}
        role="status"
      >
        <span className="text-lg">
          {userAnswer === undefined ? "Tidak dijawab" : correct ? "Jawabanmu benar" : "Jawabanmu kurang tepat"}
        </span>
        <span>
          Kunci:{" "}
          <span lang="ja" className="font-japanese">
            {soal.answer === "O" ? "〇" : "×"}
          </span>{" "}
          ({soal.answer === "O" ? "pernyataan benar" : "pernyataan salah"})
        </span>
      </div>
      {showKey ? (
        <p className="text-sm leading-6">
          <span className="mr-2 font-mono text-xs font-bold tracking-[0.08em] uppercase text-foreground/60">
            {soal.keyLabel}
          </span>
          <JapaneseText text={soal.keyText} />
        </p>
      ) : null}
      <GentsukiBlocks blocks={soal.explanation} mediaBaseUrl={mediaBaseUrl} />
      {soal.reference.length > 0 ? (
        <details className="rounded-md border-2 border-neo-ink/30 px-3 py-2">
          <summary className="cursor-pointer text-sm font-bold text-foreground/70 select-none">Dasar peraturan</summary>
          <GentsukiBlocks blocks={soal.reference} mediaBaseUrl={mediaBaseUrl} className="mt-2 text-sm" />
        </details>
      ) : null}
    </div>
  );
}
