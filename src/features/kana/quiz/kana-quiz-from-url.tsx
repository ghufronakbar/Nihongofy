"use client";

import { useSearchParams } from "next/navigation";
import { KanaQuiz } from "./kana-quiz";

/**
 * `?script=katakana` dibaca di browser, bukan di server, supaya /kana/quiz tetap
 * halaman statis. Halaman membungkusnya dengan <Suspense> berisi quiz default
 * (hiragana) sebagai HTML awal.
 */
export function KanaQuizFromUrl({ quizUrl }: { quizUrl: string }) {
  const script = useSearchParams().get("script");
  return <KanaQuiz initialScript={script === "katakana" ? "katakana" : "hiragana"} quizUrl={quizUrl} />;
}
