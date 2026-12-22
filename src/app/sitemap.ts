import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import { SITE_URL, type FeatureName } from "@/constants";
import { getFeatures } from "@/lib/app-config";
import { getArticleSitemapEntries } from "@/features/article/queries";
import { getBunpouSitemapEntries } from "@/features/bunpou/queries";
import { getDiscussionSitemapTargets } from "@/features/question-comment/queries";
import { PRIVACY_PATH, TERMS_PATH } from "@/features/legal/constants";
import { CACHE_KEYS } from "@/constants/cache-key";
import { GENTSUKI_CHAPTER_COUNT, GENTSUKI_TEST_NUMBERS } from "@/features/gentsuki/schemas";
import { getTestPackageSitemapEntries } from "@/features/test-package/queries";

type StaticEntry = {
  path: string;
  changeFrequency: "weekly" | "monthly";
  priority: number;
  feature?: FeatureName;
};

const STATIC_ENTRIES: StaticEntry[] = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  // Materi SIM gentsuki statis tanpa flag: hub, kotoba dan latihan soal per bab, mock test.
  { path: "/gentsuki", changeFrequency: "monthly", priority: 0.75 },
  ...Array.from({ length: GENTSUKI_CHAPTER_COUNT }, (_, index): StaticEntry[] => [
    { path: `/gentsuki/bab/${index + 1}`, changeFrequency: "monthly", priority: 0.6 },
    { path: `/gentsuki/bab/${index + 1}/soal`, changeFrequency: "monthly", priority: 0.6 },
  ]).flat(),
  { path: "/gentsuki/mock-test", changeFrequency: "monthly", priority: 0.65 },
  ...GENTSUKI_TEST_NUMBERS.map((number): StaticEntry => ({
    path: `/gentsuki/mock-test/${number}`,
    changeFrequency: "monthly",
    priority: 0.55,
  })),
  // Tes perkiraan level, statis tanpa flag.
  { path: "/jlpt-meter", changeFrequency: "monthly", priority: 0.85 },
  { path: "/test-package", changeFrequency: "weekly", priority: 0.9, feature: "testPackage" },
  { path: "/exercises", changeFrequency: "weekly", priority: 0.85, feature: "practice" },
  { path: "/mini-games", changeFrequency: "weekly", priority: 0.7, feature: "miniGames" },
  { path: "/mini-games/kotoba-clash", changeFrequency: "weekly", priority: 0.7, feature: "kotobaClash" },
  { path: "/mini-games/kana-word-race", changeFrequency: "weekly", priority: 0.7, feature: "kanaWordRace" },
  { path: "/mini-games/onigiri-kitchen", changeFrequency: "monthly", priority: 0.7, feature: "onigiriKitchen" },
  { path: "/kana/hiragana", changeFrequency: "monthly", priority: 0.8, feature: "kana" },
  { path: "/kana/katakana", changeFrequency: "monthly", priority: 0.8, feature: "kana" },
  { path: "/kana/quiz", changeFrequency: "monthly", priority: 0.8, feature: "kana" },
  { path: "/kotoba", changeFrequency: "monthly", priority: 0.8, feature: "kotoba" },
  { path: "/flashcard", changeFrequency: "weekly", priority: 0.8, feature: "flashcard" },
  { path: "/bunpou", changeFrequency: "weekly", priority: 0.8, feature: "bunpou" },
  { path: "/article", changeFrequency: "weekly", priority: 0.8, feature: "article" },
  { path: "/discussion", changeFrequency: "weekly", priority: 0.5, feature: "questionDiscussion" },
  {
    path: "/flashcard/discussion",
    changeFrequency: "weekly",
    priority: 0.5,
    feature: "flashcardDiscussion",
  },
  { path: "/bunpou/discussion", changeFrequency: "weekly", priority: 0.5, feature: "bunpouDiscussion" },
  // Feed komunitas. Postingannya sendiri tidak didaftarkan: jumlahnya terus
  // bertambah dan permalinknya ditemukan lewat feed dan profil.
  { path: "/community", changeFrequency: "weekly", priority: 0.5, feature: "community" },
  // Dokumen hukum tanpa flag: selalu ada, apa pun modul yang aktif.
  { path: PRIVACY_PATH, changeFrequency: "monthly", priority: 0.3 },
  { path: TERMS_PATH, changeFrequency: "monthly", priority: 0.3 },
];

// Hanya halaman diskusi yang punya entri tampil; halaman kosong diberi `noindex`.
// Diskusi pola tidak perlu: pola sudah masuk sitemap dan diskusinya ada di halaman itu.
const getCachedDiscussionTargets = unstable_cache(
  async () => {
    const targets = await getDiscussionSitemapTargets();
    return {
      questions: targets.questions.map((row) => ({
        id: row.id,
        lastActivityAt: row.lastActivityAt.toISOString(),
      })),
      vocabs: targets.vocabs.map((row) => ({
        id: row.id,
        lastActivityAt: row.lastActivityAt.toISOString(),
      })),
    };
  },
  CACHE_KEYS.discussionSitemap,
  { revalidate: 3600 },
);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const features = await getFeatures();
  const [articles, testPackages, bunpou, discussions] = await Promise.all([
    features.article ? getArticleSitemapEntries() : [],
    features.testPackage ? getTestPackageSitemapEntries() : [],
    features.bunpou ? getBunpouSitemapEntries() : { points: [], comparisons: [] },
    features.questionDiscussion || features.flashcardDiscussion
      ? getCachedDiscussionTargets()
      : { questions: [], vocabs: [] },
  ]);

  return [
    ...STATIC_ENTRIES.filter((entry) => !entry.feature || features[entry.feature]).map(
      (entry) => ({
        url: new URL(entry.path, SITE_URL).toString(),
        changeFrequency: entry.changeFrequency,
        priority: entry.priority,
      }),
    ),
    // Detail paket dan mode bacanya adalah halaman konten terbanyak di situs ini
    // sesudah artikel; tanpa entri di sini keduanya hanya bisa ditemukan lewat
    // link dari katalog.
    ...testPackages.flatMap((testPackage) => [
      {
        url: new URL(`/test-package/${testPackage.id}`, SITE_URL).toString(),
        lastModified: testPackage.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 0.75,
      },
      {
        url: new URL(`/test-package/${testPackage.id}/questions`, SITE_URL).toString(),
        lastModified: testPackage.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      },
    ]),
    ...bunpou.points.map((point) => ({
      url: new URL(`/bunpou/${point.key}`, SITE_URL).toString(),
      lastModified: point.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...bunpou.comparisons.map((comparison) => ({
      url: new URL(`/bunpou/compare/${comparison.key}`, SITE_URL).toString(),
      lastModified: comparison.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.65,
    })),
    ...(features.questionDiscussion ? discussions.questions : []).map((question) => ({
      url: new URL(`/discussion/question/${question.id}`, SITE_URL).toString(),
      lastModified: new Date(question.lastActivityAt),
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
    ...(features.flashcardDiscussion ? discussions.vocabs : []).map((vocab) => ({
      url: new URL(`/flashcard/discussion/${vocab.id}`, SITE_URL).toString(),
      lastModified: new Date(vocab.lastActivityAt),
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
    ...articles.map((article) => ({
      url: new URL(`/article/${article.slug}`, SITE_URL).toString(),
      lastModified: article.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
