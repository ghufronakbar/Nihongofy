import { FuriganaScope } from "@/components/furigana-scope";
import { JapaneseText } from "@/components/japanese-text";
import { KOTOBA_KINDS, type GentsukiKotoba } from "../schemas";
import { GentsukiImage } from "./gentsuki-content";

export function GentsukiKotobaList({ kotoba, mediaBaseUrl }: { kotoba: GentsukiKotoba[]; mediaBaseUrl: string }) {
  return (
    <FuriganaScope>
      <ol className="grid gap-5 md:grid-cols-2">
        {kotoba.map((item, index) => (
          <li key={item.id} id={`kata-${item.id}`} className="neo-surface flex flex-col gap-3 p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-mono text-xs font-bold text-foreground/55">
                  {String(index + 1).padStart(2, "0")} · {KOTOBA_KINDS[item.kind]}
                </p>
                <p lang="ja" className="font-japanese mt-2 text-3xl leading-tight font-black break-words">
                  <JapaneseText text={item.word} />
                </p>
                <p className="mt-1 text-sm font-bold text-foreground/70">
                  <span lang="ja" className="font-japanese">
                    {item.reading}
                  </span>{" "}
                  · {item.romaji}
                </p>
              </div>
              {item.image ? (
                <GentsukiImage
                  mediaBaseUrl={mediaBaseUrl}
                  file={item.image}
                  alt={`Gambar untuk ${item.meaning}`}
                  className="size-24 shrink-0 p-1"
                />
              ) : null}
            </div>
            <p className="text-lg leading-snug font-extrabold">{item.meaning}</p>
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
            <p className="mt-auto pt-1 font-mono text-[11px] text-foreground/50">
              Sumber: <JapaneseText text={item.source} />
            </p>
          </li>
        ))}
      </ol>
    </FuriganaScope>
  );
}
