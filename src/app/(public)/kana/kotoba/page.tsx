import type { Metadata } from "next";
import { Suspense } from "react";
import { KotobaQuiz } from "@/features/kana/kotoba/kotoba-quiz";
import { KOTOBA_BABS } from "@/features/kana/kotoba/data";
import { KotobaQuizFromUrl } from "@/features/kana/kotoba/kotoba-quiz-from-url";
import { absoluteUrl, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Tebak Kotoba Minna no Nihongo — Bab 1–50",
  description: "Latihan kosakata Minna no Nihongo I dan II (Bab 1–50) per bab tanpa login. Tampilkan kana atau kanji di depan kartu, tebak artinya, lalu lihat tulisan lengkap di belakang.",
  path: "/kana/kotoba",
});

// Statis: `?bab=` dan `?cakupan=` dibaca di browser oleh KotobaQuizFromUrl.
export default function KotobaQuizPage() {
  const quizUrl = absoluteUrl("/kana/kotoba");
  return (
    <Suspense fallback={<KotobaQuiz initialBabs={[KOTOBA_BABS[0]]} initialScope="semua" quizUrl={quizUrl} />}>
      <KotobaQuizFromUrl quizUrl={quizUrl} />
    </Suspense>
  );
}
