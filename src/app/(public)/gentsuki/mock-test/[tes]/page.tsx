import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/marketing/page-container";
import { JsonLd } from "@/components/seo/json-ld";
import { GentsukiMockTest } from "@/features/gentsuki/components/gentsuki-mock-test";
import { GENTSUKI_MEDIA_BASE_URL, getGentsukiSimulationTest } from "@/features/gentsuki/content";
import { GENTSUKI_OG_IMAGES, GENTSUKI_PATH } from "@/features/gentsuki/metadata";
import { groupMockQuestions, MOCK_TEST_DURATION_SECONDS } from "@/features/gentsuki/mock-test";
import { GENTSUKI_TEST_NUMBERS, GentsukiTestParamSchema } from "@/features/gentsuki/schemas";
import { breadcrumbJsonLd } from "@/lib/json-ld";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ tes: string }> };

// Tes berjalan di browser (timer, jawaban, skor); kunci ikut terkirim karena ini
// latihan mandiri. Server menghitung ulang skor saat menyimpan hasil pengguna yang masuk.
export const dynamicParams = false;

export function generateStaticParams() {
  return GENTSUKI_TEST_NUMBERS.map((number) => ({ tes: String(number) }));
}

async function testFromParams(params: Props["params"]) {
  const parsed = GentsukiTestParamSchema.safeParse((await params).tes);
  return parsed.success ? getGentsukiSimulationTest(parsed.data) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const test = await testFromParams(params);
  if (!test) notFound();
  return pageMetadata({
    title: `Mock Test SIM Gentsuki Tes ${test.number} (${test.titleJa})`,
    description: `Tes ${test.number} SIM gentsuki Jepang berisi ${groupMockQuestions(test.items).length} soal 〇× dalam ${MOCK_TEST_DURATION_SECONDS / 60} menit dengan urutan acak, skor otomatis, dan pembahasan setiap soal.`,
    path: `${GENTSUKI_PATH}/mock-test/${test.number}`,
    images: GENTSUKI_OG_IMAGES,
  });
}

export default async function GentsukiMockTestPage({ params }: Props) {
  const test = await testFromParams(params);
  if (!test) notFound();
  const path = `${GENTSUKI_PATH}/mock-test/${test.number}`;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Beranda", path: "/" },
          { name: "Gentsuki", path: GENTSUKI_PATH },
          { name: "Mock test", path: `${GENTSUKI_PATH}/mock-test` },
          { name: `Tes ${test.number}`, path },
        ])}
      />
      <section className="neo-grid-paper border-b-[3px] border-neo-ink">
        <PageContainer className="max-w-4xl py-8 md:py-10">
          <nav aria-label="Breadcrumb" className="text-sm font-bold text-foreground/70">
            <Link href={GENTSUKI_PATH} className="underline-offset-4 hover:underline">
              Gentsuki
            </Link>
            <span className="mx-2" aria-hidden="true">
              /
            </span>
            <Link href={`${GENTSUKI_PATH}/mock-test`} className="underline-offset-4 hover:underline">
              Mock test
            </Link>
            <span className="mx-2" aria-hidden="true">
              /
            </span>
            <span aria-current="page">Tes {test.number}</span>
          </nav>
          <h1 className="mt-4 text-4xl leading-none font-black text-neo-ink md:text-5xl dark:text-foreground">
            Mock Test {test.number}
          </h1>
          <p lang="ja" className="font-japanese mt-2 text-lg font-bold text-foreground/70">
            {test.titleJa}
          </p>
        </PageContainer>
      </section>
      <PageContainer className="max-w-4xl py-8 md:py-10">
        <GentsukiMockTest test={test} mediaBaseUrl={GENTSUKI_MEDIA_BASE_URL} />
      </PageContainer>
    </>
  );
}
