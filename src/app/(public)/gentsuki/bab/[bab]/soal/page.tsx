import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/marketing/page-container";
import { JsonLd } from "@/components/seo/json-ld";
import {
  GentsukiChapterHeader,
  GentsukiChapterPager,
  gentsukiChapterPath,
} from "@/features/gentsuki/components/gentsuki-chapter-header";
import { GentsukiSoalPractice } from "@/features/gentsuki/components/gentsuki-soal-practice";
import { GENTSUKI_MEDIA_BASE_URL, getGentsukiChapter } from "@/features/gentsuki/content";
import { GENTSUKI_OG_IMAGES, GENTSUKI_PATH } from "@/features/gentsuki/metadata";
import { GENTSUKI_CHAPTER_COUNT, GentsukiChapterParamSchema } from "@/features/gentsuki/schemas";
import { breadcrumbJsonLd, learningResourceJsonLd } from "@/lib/json-ld";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ bab: string }> };

// Latihan berjalan sepenuhnya di browser; halamannya dirender sekali saat build.
// Kunci jawaban ikut terkirim ke browser karena ini latihan mandiri tanpa
// penilaian di server (bukan mode ujian bank soal JLPT).
export const dynamicParams = false;

export function generateStaticParams() {
  return Array.from({ length: GENTSUKI_CHAPTER_COUNT }, (_, index) => ({ bab: String(index + 1) }));
}

async function chapterFromParams(params: Props["params"]) {
  const parsed = GentsukiChapterParamSchema.safeParse((await params).bab);
  return parsed.success ? getGentsukiChapter(parsed.data) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const chapter = await chapterFromParams(params);
  if (!chapter) notFound();
  return pageMetadata({
    title: `Latihan Soal Gentsuki Bab ${chapter.number} ${chapter.titleJa} (${chapter.titleId})`,
    description: `${chapter.soal.length} soal 〇× ujian SIM gentsuki Bab ${chapter.number} ${chapter.titleJa} (${chapter.titleId}) dengan terjemahan, kunci, dan pembahasan dasar peraturannya.`,
    path: gentsukiChapterPath(chapter.number, "soal"),
    images: GENTSUKI_OG_IMAGES,
    keywords: [chapter.titleJa, chapter.titleId, "soal gentsuki", "ujian SIM gentsuki", "原付 問題"],
  });
}

export default async function GentsukiChapterSoalPage({ params }: Props) {
  const chapter = await chapterFromParams(params);
  if (!chapter) notFound();
  const path = gentsukiChapterPath(chapter.number, "soal");

  return (
    <>
      <JsonLd
        data={[
          learningResourceJsonLd({
            path,
            name: `Latihan Soal Gentsuki Bab ${chapter.number}: ${chapter.titleJa} (${chapter.titleId})`,
            description: `Soal 〇× ujian SIM gentsuki Bab ${chapter.number} dengan pembahasan.`,
            resourceType: "Latihan soal",
            educationalLevel: "Persiapan ujian SIM gentsuki Jepang",
          }),
          breadcrumbJsonLd([
            { name: "Beranda", path: "/" },
            { name: "Gentsuki", path: GENTSUKI_PATH },
            { name: `Bab ${chapter.number}`, path: gentsukiChapterPath(chapter.number) },
            { name: "Latihan soal", path },
          ]),
        ]}
      />
      <GentsukiChapterHeader
        chapter={{ ...chapter, kotobaCount: chapter.kotoba.length, soalCount: chapter.soal.length }}
        active="soal"
      />
      <PageContainer className="max-w-4xl py-10 md:py-14">
        <GentsukiSoalPractice soal={chapter.soal} mediaBaseUrl={GENTSUKI_MEDIA_BASE_URL} chapterNumber={chapter.number} />
        <GentsukiChapterPager chapter={chapter} tab="soal" />
      </PageContainer>
    </>
  );
}
