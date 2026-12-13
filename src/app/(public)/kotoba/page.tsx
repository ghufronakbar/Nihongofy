import type { Metadata } from "next";
import { Suspense } from "react";
import { KotobaQuiz } from "@/features/kotoba/kotoba-quiz";
import { KOTOBA_BABS } from "@/features/kotoba/data";
import { KotobaQuizFromUrl } from "@/features/kotoba/kotoba-quiz-from-url";
import { getFeatures } from "@/lib/app-config";
import { absoluteUrl, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Tebak Kotoba Minna no Nihongo — Bab 1–50",
  description: "Latihan kosakata Minna no Nihongo I dan II (Bab 1–50) per bab tanpa login. Tampilkan kana atau kanji di depan kartu, tebak artinya, lalu lihat tulisan lengkap di belakang.",
  path: "/kotoba",
});

// Statis: `?bab=` dan `?cakupan=` dibaca di browser oleh KotobaQuizFromUrl.
// `/kana/kotoba` lama dialihkan ke sini lewat redirect permanen di next.config.ts.
export default async function KotobaQuizPage() {
  const { kana } = await getFeatures();
  const quizUrl = absoluteUrl("/kotoba");
  return (
    <Suspense fallback={<KotobaQuiz initialBabs={[KOTOBA_BABS[0]]} initialScope="semua" quizUrl={quizUrl} kanaEnabled={kana} />}>
      <KotobaQuizFromUrl quizUrl={quizUrl} kanaEnabled={kana} />
    </Suspense>
  );
}
