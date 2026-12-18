import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/marketing/page-container";
import { JsonLd } from "@/components/seo/json-ld";
import {
  GentsukiChapterHeader,
  GentsukiChapterPager,
  gentsukiChapterPath,
} from "@/features/gentsuki/components/gentsuki-chapter-header";
import { GentsukiKotobaFlashcard } from "@/features/gentsuki/components/gentsuki-kotoba-flashcard";
import { GENTSUKI_MEDIA_BASE_URL, getGentsukiChapter } from "@/features/gentsuki/content";
import { GENTSUKI_OG_IMAGES, GENTSUKI_PATH } from "@/features/gentsuki/metadata";
import { GENTSUKI_CHAPTER_COUNT, GentsukiChapterParamSchema } from "@/features/gentsuki/schemas";
import { breadcrumbJsonLd } from "@/lib/json-ld";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ bab: string }> };

// Flashcard berjalan sepenuhnya di browser; halamannya dirender sekali saat build.
// Isinya sama dengan halaman kotoba bab, jadi tidak diindeks dan tidak masuk
// sitemap (halaman kotoba yang menjadi rujukan mesin pencari).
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
    title: `Flashcard Kotoba Gentsuki Bab ${chapter.number} ${chapter.titleJa} (${chapter.titleId})`,
    description: `Hafalkan ${chapter.kotoba.length} kotoba ujian SIM gentsuki Bab ${chapter.number} ${chapter.titleJa} (${chapter.titleId}) dengan flashcard: kata Jepang, cara baca, arti, dan gambar.`,
    path: gentsukiChapterPath(chapter.number, "flashcard"),
    images: GENTSUKI_OG_IMAGES,
    noindex: "follow",
  });
}

export default async function GentsukiChapterFlashcardPage({ params }: Props) {
  const chapter = await chapterFromParams(params);
  if (!chapter) notFound();
  const path = gentsukiChapterPath(chapter.number, "flashcard");

  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: "Beranda", path: "/" },
            { name: "Gentsuki", path: GENTSUKI_PATH },
            { name: `Bab ${chapter.number}`, path: gentsukiChapterPath(chapter.number) },
            { name: "Flashcard", path },
          ]),
        ]}
      />
      <GentsukiChapterHeader
        chapter={{ ...chapter, kotobaCount: chapter.kotoba.length, soalCount: chapter.soal.length }}
        active="flashcard"
      />
      <PageContainer className="max-w-4xl py-10 md:py-14">
        <GentsukiKotobaFlashcard
          kotoba={chapter.kotoba}
          mediaBaseUrl={GENTSUKI_MEDIA_BASE_URL}
          chapterNumber={chapter.number}
        />
        <GentsukiChapterPager chapter={chapter} tab="flashcard" />
      </PageContainer>
    </>
  );
}
