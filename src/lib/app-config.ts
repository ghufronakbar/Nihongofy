import "server-only";
import type { Prisma } from "@prisma/client";
import { CONVERSATION_PROVIDER_READY } from "@/constants";
import { prisma } from "@/lib/prisma";
import { logServerEvent, reportServerError } from "@/lib/server-logger";

/**
 * Konfigurasi aplikasi yang tersimpan di database (tabel `AppConfig`, tepat satu
 * baris dengan id 1), bukan di env: feature flag modul cukup diubah di baris
 * itu (lewat /admin/ops atau langsung di database), tanpa menyalin env ke setiap
 * deployment dan tanpa redeploy.
 *
 * - Baris belum ada → `FEATURE_TOGGLE_DEFAULTS`. Nilainya WAJIB sama dengan
 *   `@default(...)` kolomnya di prisma/schema.prisma (dijaga test).
 * - Hasil baca disimpan di memori instance selama `FEATURES_CACHE_TTL_MS`, jadi tidak
 *   ada query tambahan per request. Perubahan baris berlaku paling lambat
 *   selama itu di halaman dinamis, Server Action, dan route handler.
 * - Halaman statis (ISR) memakai flag saat terakhir dirender: berubah saat
 *   halamannya dirender ulang. /admin/ops membatalkan semuanya ±1 menit setelah
 *   flag diubah; mengubah barisnya langsung di database tidak, sehingga halaman
 *   publik bisa tertinggal sampai 7 hari atau sampai redeploy.
 */

export const APP_CONFIG_ID = 1;
/** Umur cache flag per instance; perubahan berlaku di seluruh instance paling lambat selama ini. */
export const FEATURES_CACHE_TTL_MS = 60_000;
// Database gagal dibaca: coba lagi segera, jangan menunggu satu TTL penuh.
const ERROR_RETRY_MS = 5_000;

/** Flag mentah per kolom `AppConfig`, sebelum ketergantungan antarmodul diterapkan. */
export const FEATURE_TOGGLE_DEFAULTS = {
  kana: true,
  kotoba: true,
  flashcard: true,
  flashcardDiscussion: true,
  bunpou: true,
  bunpouDiscussion: true,
  practice: true,
  testPackage: true,
  history: true,
  progress: true,
  analytics: true,
  article: true,
  questionComment: true,
  questionDiscussion: true,
  report: true,
  conversation: true,
  speaking: true,
  publicProfile: true,
  follow: true,
  community: true,
  // Modul yang masih eksperimen mati sampai dinyalakan dengan sengaja.
  miniGames: false,
  kotobaClash: false,
  kanaWordRace: false,
  onigiriKitchen: false,
  dictionary: false,
};

export type FeatureToggles = { [Key in keyof typeof FEATURE_TOGGLE_DEFAULTS]: boolean };
export type FeatureToggleName = keyof FeatureToggles;

export const FEATURE_TOGGLE_NAMES = Object.keys(FEATURE_TOGGLE_DEFAULTS) as [
  FeatureToggleName,
  ...FeatureToggleName[],
];

/**
 * Modul induk setiap modul turunan, sama persis dengan aturan di
 * `featureFlagsFrom` (dijaga test). Dipakai layar admin untuk menjelaskan kenapa
 * flag yang dinyalakan tetap mati.
 */
export const FEATURE_TOGGLE_PARENTS: Partial<Record<FeatureToggleName, FeatureToggleName>> = {
  kotobaClash: "miniGames",
  kanaWordRace: "miniGames",
  onigiriKitchen: "miniGames",
  flashcardDiscussion: "flashcard",
  bunpouDiscussion: "bunpou",
  questionDiscussion: "questionComment",
  speaking: "conversation",
  follow: "publicProfile",
  community: "publicProfile",
};

const TOGGLE_SELECT = Object.fromEntries(
  Object.keys(FEATURE_TOGGLE_DEFAULTS).map((key) => [key, true]),
) as { [Key in keyof FeatureToggles]: true } satisfies Prisma.AppConfigSelect;

/**
 * Status modul yang dipakai aplikasi. Modul turunan ikut mati bila modul
 * induknya mati, apa pun nilai kolomnya sendiri.
 */
export function featureFlagsFrom(toggles: FeatureToggles) {
  // Speaking menumpang seluruh jalur turn milik conversation; keduanya mati
  // bila provider-nya tidak boleh melayani deployment ini.
  const conversation = toggles.conversation && CONVERSATION_PROVIDER_READY;

  return {
    dictionary: toggles.dictionary,
    miniGames: toggles.miniGames,
    kotobaClash: toggles.kotobaClash && toggles.miniGames,
    kanaWordRace: toggles.kanaWordRace && toggles.miniGames,
    onigiriKitchen: toggles.onigiriKitchen && toggles.miniGames,
    kana: toggles.kana,
    // Tebak Kotoba Minna no Nihongo (/kotoba). Berdiri sendiri, bukan turunan kana:
    // kosakata per bab tetap bisa dibuka saat Kana Lab dimatikan, dan sebaliknya.
    kotoba: toggles.kotoba,
    flashcard: toggles.flashcard,
    // Catatan pribadi dan diskusi publik per kata flashcard. Berdiri sendiri dari
    // catatan/diskusi soal supaya konten publik flashcard bisa dimatikan tanpa
    // menyentuh modul soal, dan ikut mati bila modul flashcard mati.
    flashcardDiscussion: toggles.flashcardDiscussion && toggles.flashcard,
    bunpou: toggles.bunpou,
    // Catatan dan diskusi pola bunpou; ikut mati bersama modul bunpou.
    bunpouDiscussion: toggles.bunpouDiscussion && toggles.bunpou,
    practice: toggles.practice,
    testPackage: toggles.testPackage,
    history: toggles.history,
    progress: toggles.progress,
    analytics: toggles.analytics,
    article: toggles.article,
    questionComment: toggles.questionComment,
    // Diskusi publik menumpang record QuestionComment, jadi ikut mati bila catatan
    // belajar mati. Dipisah supaya konten publik bisa dimatikan sendiri saat ada
    // penyalahgunaan tanpa ikut mematikan catatan pribadi.
    questionDiscussion: toggles.questionDiscussion && toggles.questionComment,
    // Kotak masuk laporan. Berdiri sendiri: mematikannya menutup form publik dan
    // seluruh tombol "Laporkan", tetapi laporan yang sudah masuk tetap dapat
    // ditindak di /admin — justru itu yang dibutuhkan saat form-nya dimatikan
    // karena disalahgunakan.
    report: toggles.report,
    conversation,
    speaking: toggles.speaking && conversation,
    // Profil publik /u/[username] dan pengaturan public/private-nya. Data
    // visibility tetap tersimpan saat dimatikan; hanya permukaannya yang hilang.
    publicProfile: toggles.publicProfile,
    // Follow, permintaan follow, dan daftar follower/following. Menumpang halaman
    // profil publik, jadi ikut mati bila profil publik mati. Saat mati, isi akun
    // private hanya terlihat oleh pemiliknya; baris follow tidak dihapus.
    follow: toggles.follow && toggles.publicProfile,
    // Postingan, like, komentar postingan, dan feed /community. Akses postingan
    // mengikuti visibility profil penulisnya, jadi ikut mati bila profil publik
    // mati. Kill switch konten publik: postingan lama tidak dihapus.
    community: toggles.community && toggles.publicProfile,
  };
}

export type FeatureFlags = ReturnType<typeof featureFlagsFrom>;
export type FeatureName = keyof FeatureFlags;

let current: { flags: FeatureFlags; expiresAt: number } | null = null;
let pending: Promise<FeatureFlags> | null = null;
// Naik setiap cache dibuang, supaya pembacaan yang sudah berjalan sebelumnya
// (bisa jadi melihat nilai lama) tidak menyimpan hasilnya.
let generation = 0;

/** Status modul terkini; dibaca dari database paling sering sekali per `FEATURES_CACHE_TTL_MS`. */
export function getFeatures(): Promise<FeatureFlags> {
  if (current && current.expiresAt > Date.now()) return Promise.resolve(current.flags);
  pending ??= loadFeatures().finally(() => {
    pending = null;
  });
  return pending;
}

/**
 * Membuang cache flag instance ini, dipanggil setelah admin mengubah flag.
 * Instance lain tetap memakai nilai lamanya sampai `FEATURES_CACHE_TTL_MS` habis.
 */
export function invalidateFeaturesCache() {
  generation += 1;
  current = null;
  pending = null;
}

/** Baris `AppConfig` apa adanya, tanpa cache. Untuk layar dan action admin. */
export async function readFeatureToggles(
  client: Pick<Prisma.TransactionClient, "appConfig"> = prisma,
): Promise<{ toggles: FeatureToggles; stored: boolean }> {
  const row = await client.appConfig.findUnique({
    where: { id: APP_CONFIG_ID },
    select: TOGGLE_SELECT,
  });
  return { toggles: row ?? { ...FEATURE_TOGGLE_DEFAULTS }, stored: row !== null };
}

async function loadFeatures(): Promise<FeatureFlags> {
  const startedAt = generation;
  try {
    const row = await prisma.appConfig.findUnique({
      where: { id: APP_CONFIG_ID },
      select: TOGGLE_SELECT,
    });
    const toggles = row ?? FEATURE_TOGGLE_DEFAULTS;
    if (toggles.conversation && !CONVERSATION_PROVIDER_READY) {
      logServerEvent("warn", "app_config.conversation_provider_not_ready");
    }
    const flags = featureFlagsFrom(toggles);
    if (startedAt === generation) current = { flags, expiresAt: Date.now() + FEATURES_CACHE_TTL_MS };
    return flags;
  } catch (error) {
    // Nilai terakhir yang berhasil dibaca lebih dekat ke kenyataan daripada default.
    reportServerError("app_config.load_failed", error);
    const flags = current?.flags ?? featureFlagsFrom(FEATURE_TOGGLE_DEFAULTS);
    if (startedAt === generation) current = { flags, expiresAt: Date.now() + ERROR_RETRY_MS };
    return flags;
  }
}
