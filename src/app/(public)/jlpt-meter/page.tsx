import type { Metadata } from "next";
import { PageContainer } from "@/components/marketing/page-container";
import { JlptMeter } from "@/features/jlpt-meter/components/jlpt-meter";
import { METER_PATH } from "@/features/jlpt-meter/labels";
import { getFeatures } from "@/lib/app-config";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "JLPT Meter: Kamu Level JLPT Berapa?",
  description:
    "Tes singkat gratis untuk memperkirakan level JLPT-mu, dari N5 sampai N1. 30 soal acak kosakata, tata bahasa, dan bacaan, lengkap dengan sertifikat yang bisa dibagikan.",
  path: METER_PATH,
  ogTitle: "Kamu level JLPT berapa? | JLPT Meter Nihongofy",
  ogDescription: "Cek perkiraan levelmu lewat 30 soal acak, tanpa login.",
  ownSegmentImage: true,
});

// Statis untuk semua pengunjung. Tesnya berjalan di browser, dan data akun
// diminta dari sana hanya bila ada penanda login (use-meter-viewer.ts).
export default async function JlptMeterPage() {
  const { bunpou, flashcard, testPackage } = await getFeatures();
  return (
    <PageContainer className="max-w-6xl py-8 sm:py-12">
      <JlptMeter nextSteps={{ bunpou, flashcard, testPackage }} />
    </PageContainer>
  );
}
