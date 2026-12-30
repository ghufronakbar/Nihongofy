import type { MetadataRoute } from "next";
import { SITE_URL } from "@/constants";
import { getFeatures } from "@/lib/app-config";
import { PRIVACY_PATH, TERMS_PATH } from "@/features/legal/constants";

// Dibuat saat build lalu dirender ulang paling lambat sehari sekali, supaya
// modul yang dinyalakan atau dimatikan di `AppConfig` ikut tercermin di sini.
export const revalidate = 86400;

export default async function robots(): Promise<MetadataRoute.Robots> {
  const features = await getFeatures();
  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        // Materi SIM gentsuki statis (bab, latihan soal, mock test), tanpa feature flag.
        "/gentsuki",
        // Tes perkiraan level, statis tanpa feature flag.
        "/jlpt-meter",
        // Dokumen hukum selalu terbuka, tanpa flag.
        PRIVACY_PATH,
        TERMS_PATH,
        ...(features.article ? ["/article", "/article/"] : []),
        ...(features.testPackage ? ["/test-package", "/test-package/"] : []),
        ...(features.practice ? ["/exercises"] : []),
        ...(features.miniGames ? ["/mini-games$"] : []),
        ...(features.kotobaClash ? ["/mini-games/kotoba-clash$"] : []),
        ...(features.kanaWordRace ? ["/mini-games/kana-word-race$"] : []),
        ...(features.onigiriKitchen ? ["/mini-games/onigiri-kitchen$"] : []),
        ...(features.kana ? ["/kana", "/kana/"] : []),
        ...(features.kotoba ? ["/kotoba"] : []),
        ...(features.flashcard ? ["/flashcard", "/flashcard/try/"] : []),
        ...(features.bunpou ? ["/bunpou", "/bunpou/"] : []),
        // Diskusi pengguna diindeks sejak 2 Oktober 2026 supaya ikut membantu
        // orang yang mencari soal, kata, atau pola tertentu. `allow` yang lebih
        // spesifik mengalahkan `disallow: /flashcard/...` di bawah.
        ...(features.questionDiscussion ? ["/discussion"] : []),
        ...(features.flashcardDiscussion ? ["/flashcard/discussion"] : []),
      ],
      disallow: [
        "/api/",
        "/mini-games/kotoba-clash/room/",
        "/mini-games/kana-word-race/room/",
        // Turunan modul yang halaman indeksnya tetap dibuka: sesi latihan dan
        // koleksi flashcard pribadi tidak punya nilai pencarian, dan aturan yang
        // lebih spesifik mengalahkan `allow` di atasnya.
        "/exercises/",
        "/flashcard/add",
        "/flashcard/settings",
        "/flashcard/stats",
        "/flashcard/deck/",
        "/conversation",
        "/speaking",
        // Form laporan publik. `noindex` di halamannya yang menjadi penjaga utama;
        // baris ini supaya crawler tidak menjadikannya pintu masuk spam.
        "/report",
        "/oauth/",
        "/login",
        "/register",
        "/verify-email",
        "/forget-password",
        "/dashboard",
        "/analytics",
        "/history",
        "/progress",
        "/result",
        "/exam",
        "/profile",
      ],
    },
    sitemap: new URL("/sitemap.xml", SITE_URL).toString(),
  };
}
