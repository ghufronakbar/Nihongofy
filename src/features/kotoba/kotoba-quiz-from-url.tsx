"use client";

import { useSearchParams } from "next/navigation";
import { KOTOBA_BABS } from "./data";
import { KotobaQuiz } from "./kotoba-quiz";

/**
 * `?bab=13&cakupan=inti` membuka form dengan Bab 13 dan pilihan kata inti.
 * Dibaca di browser, bukan di server, supaya /kotoba tetap halaman statis;
 * halaman membungkusnya dengan <Suspense> berisi form default sebagai HTML awal.
 */
export function KotobaQuizFromUrl({ quizUrl, kanaEnabled }: { quizUrl: string; kanaEnabled: boolean }) {
  const params = useSearchParams();
  const bab = Number(params.get("bab"));
  return (
    <KotobaQuiz
      initialBabs={[KOTOBA_BABS.includes(bab) ? bab : KOTOBA_BABS[0]]}
      initialScope={params.get("cakupan") === "inti" ? "inti" : "semua"}
      quizUrl={quizUrl}
      kanaEnabled={kanaEnabled}
    />
  );
}
