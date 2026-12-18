import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Layers } from "lucide-react";
import { PageContainer } from "@/components/marketing/page-container";
import { JsonLd } from "@/components/seo/json-ld";
import {
  GentsukiChapterHeader,
  GentsukiChapterPager,
  gentsukiChapterPath,
} from "@/features/gentsuki/components/gentsuki-chapter-header";
import { GentsukiKotobaList } from "@/features/gentsuki/components/gentsuki-kotoba-list";
import { GENTSUKI_MEDIA_BASE_URL, getGentsukiChapter } from "@/features/gentsuki/content";
import { GENTSUKI_OG_IMAGES, GENTSUKI_PATH } from "@/features/gentsuki/metadata";
import { GENTSUKI_CHAPTER_COUNT, GentsukiChapterParamSchema } from "@/features/gentsuki/schemas";
import { breadcrumbJsonLd, learningResourceJsonLd } from "@/lib/json-ld";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ bab: string }> };

// 24 bab dirender saat build dari data statis di repo; bab lain langsung 404.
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
    title: `Kotoba Gentsuki Bab ${chapter.number} ${chapter.titleJa} (${chapter.titleId})`,
    description: `${chapter.kotoba.length} istilah ujian SIM gentsuki Bab ${chapter.number} ${chapter.titleJa} (${chapter.titleId}) lengkap dengan furigana, romaji, arti, gambar, dan penjelasan.`,
    path: gentsukiChapterPath(chapter.number),
    images: GENTSUKI_OG_IMAGES,
    keywords: [chapter.titleJa, chapter.titleId, "kotoba gentsuki", "SIM gentsuki Jepang", "原付免許"],
  });
}

export default async function GentsukiChapterKotobaPage({ params }: Props) {
  const chapter = await chapterFromParams(params);
  if (!chapter) notFound();
  const path = gentsukiChapterPath(chapter.number);

  return (
    <>
      <JsonLd
        data={[
          learningResourceJsonLd({
            path,
            name: `Kotoba Gentsuki Bab ${chapter.number}: ${chapter.titleJa} (${chapter.titleId})`,
            description: `Istilah ujian SIM gentsuki Bab ${chapter.number} beserta arti dan penjelasan.`,
            resourceType: "Kosakata",
            educationalLevel: "Persiapan ujian SIM gentsuki Jepang",
          }),
          breadcrumbJsonLd([
            { name: "Beranda", path: "/" },
            { name: "Gentsuki", path: GENTSUKI_PATH },
            { name: `Bab ${chapter.number}`, path },
          ]),
        ]}
      />
      <GentsukiChapterHeader
        chapter={{ ...chapter, kotobaCount: chapter.kotoba.length, soalCount: chapter.soal.length }}
        active="kotoba"
      />
      <PageContainer className="py-10 md:py-14">
        <div className="neo-surface mb-8 flex flex-wrap items-center justify-between gap-4 bg-neo-paper p-4">
          <p className="font-bold">
            Sudah membaca {chapter.kotoba.length} kata di bab ini? Uji hafalanmu dengan flashcard.
          </p>
          <Link href={gentsukiChapterPath(chapter.number, "flashcard")} className="neo-button bg-neo-yellow text-sm text-black">
            <Layers className="size-4" aria-hidden="true" />
            Buka flashcard
          </Link>
        </div>
        <GentsukiKotobaList kotoba={chapter.kotoba} mediaBaseUrl={GENTSUKI_MEDIA_BASE_URL} />
        <GentsukiChapterPager chapter={chapter} tab="kotoba" />
      </PageContainer>
    </>
  );
}
