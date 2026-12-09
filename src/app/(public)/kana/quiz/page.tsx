import type { Metadata } from "next";
import { Suspense } from "react";
import { KanaQuiz } from "@/features/kana/quiz/kana-quiz";
import { KanaQuizFromUrl } from "@/features/kana/quiz/kana-quiz-from-url";
import { absoluteUrl, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Quiz 46 Kana — Hiragana & Katakana",
  description: "Uji penguasaan 46 hiragana atau katakana tanpa login. Empat pilihan romaji, waktu setiap jawaban, dan laporan hasil yang bisa dibagikan ke pengajar.",
  path: "/kana/quiz",
});

// Statis: `?script=` dibaca di browser oleh KanaQuizFromUrl.
export default function KanaQuizPage() {
  const quizUrl = absoluteUrl("/kana/quiz");
  return (
    <Suspense fallback={<KanaQuiz initialScript="hiragana" quizUrl={quizUrl} />}>
      <KanaQuizFromUrl quizUrl={quizUrl} />
    </Suspense>
  );
}
