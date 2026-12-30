import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpenText, ScanLine } from "lucide-react";
import { getKanaByScript, type KanaScript } from "../data/kana";
import { KanaStudyGrid } from "./kana-study-grid";

export function KanaPage({ script, kotobaEnabled }: { script: KanaScript; kotobaEnabled: boolean }) {
  const cards = getKanaByScript(script);
  const isHiragana = script === "hiragana";

  return (
    <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="relative mb-8 overflow-hidden border-[3px] border-black bg-neo-blue p-6 shadow-neo-lg md:p-9">
        <div className="absolute -top-10 -right-7 size-32 rotate-12 border-[3px] border-black bg-neo-coral shadow-neo" aria-hidden="true" />
        <Link href="/" className="neo-button relative z-10 mb-8 w-fit bg-white">
          <ArrowLeft className="size-5" aria-hidden="true" /> Beranda
        </Link>
        <span className="neo-kicker relative z-10">Kana lab / 五十音</span>
        <div className="relative z-10 mt-5 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <h1 className="max-w-4xl text-5xl leading-[0.9] uppercase sm:text-6xl lg:text-8xl">
              {isHiragana ? "Hiragana" : "Katakana"}
            </h1>
            <p className="mt-5 max-w-2xl text-base font-semibold md:text-lg">
              {isHiragana
                ? "Buka satu huruf untuk melihat urutan goresannya, mengingat bentuknya lewat gambar, lalu menulisnya sendiri dengan jari atau pen. Nilai ingatanmu dalam mode review."
                : "Buka kartu dengan klik, Enter, atau Space. Cari berdasarkan bunyi, dengarkan pelafalan, lalu nilai ingatanmu dalam mode review."}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:flex-col">
            <Link href={`/kana/quiz?script=${script}`} className="neo-button bg-neo-yellow">
              <ScanLine className="size-5" aria-hidden="true" />Quiz 46 Kana
            </Link>
            {kotobaEnabled && (
              <Link href="/kotoba" className="neo-button bg-neo-green">
                <BookOpenText className="size-5" aria-hidden="true" />Tebak Kotoba
              </Link>
            )}
            <Link href={isHiragana ? "/kana/katakana" : "/kana/hiragana"} className="neo-button bg-white">
              {isHiragana ? "Lanjut Katakana" : "Kembali Hiragana"}
              <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      <KanaStudyGrid cards={cards} />
    </main>
  );
}
