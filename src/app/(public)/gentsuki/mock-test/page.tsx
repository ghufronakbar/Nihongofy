import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { PageContainer } from "@/components/marketing/page-container";
import { JsonLd } from "@/components/seo/json-ld";
import {
  GentsukiMockSummaryLine,
  GentsukiOverviewProvider,
  GentsukiProgressNotice,
} from "@/features/gentsuki/components/gentsuki-progress-overview";
import { getGentsukiSimulationTests } from "@/features/gentsuki/content";
import { GENTSUKI_OG_IMAGES, GENTSUKI_PATH } from "@/features/gentsuki/metadata";
import {
  MOCK_TEST_DURATION_SECONDS,
  MOCK_TEST_PASS_SCORE,
  groupMockQuestions,
  scoreMockTest,
} from "@/features/gentsuki/mock-test";
import { breadcrumbJsonLd } from "@/lib/json-ld";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-static";

const PATH = `${GENTSUKI_PATH}/mock-test`;

export const metadata: Metadata = pageMetadata({
  title: "Mock Test SIM Gentsuki Jepang: 48 Soal, 30 Menit",
  description:
    "Simulasi ujian tulis SIM gentsuki Jepang: 48 soal 〇× (termasuk soal ilustrasi) dalam 30 menit, urutan diacak, lulus 45 dari 50 poin, lengkap dengan pembahasan.",
  path: PATH,
  images: GENTSUKI_OG_IMAGES,
  keywords: ["mock test gentsuki", "simulasi ujian SIM gentsuki", "原付 模擬テスト", "原付免許 試験"],
});

export default async function GentsukiMockTestListPage() {
  const tests = await getGentsukiSimulationTests();
  const questions = groupMockQuestions(tests[0].items);
  const maxScore = scoreMockTest(questions, {}).maxScore;

  return (
    <GentsukiOverviewProvider>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Beranda", path: "/" },
          { name: "Gentsuki", path: GENTSUKI_PATH },
          { name: "Mock test", path: PATH },
        ])}
      />
      <section className="neo-grid-paper border-b-[3px] border-neo-ink">
        <PageContainer className="py-10 md:py-14">
          <nav aria-label="Breadcrumb" className="text-sm font-bold text-foreground/70">
            <Link href={GENTSUKI_PATH} className="underline-offset-4 hover:underline">
              Gentsuki
            </Link>
            <span className="mx-2" aria-hidden="true">
              /
            </span>
            <span aria-current="page">Mock test</span>
          </nav>
          <p className="neo-kicker mt-5">Mock test</p>
          <h1 className="mt-5 text-4xl leading-[0.95] font-black text-neo-ink md:text-6xl dark:text-foreground">
            SIMULASI UJIAN TULIS SIM GENTSUKI
          </h1>
          <p className="mt-5 max-w-[60ch] text-lg leading-8 text-foreground/70">
            {questions.length} soal 〇× dalam {MOCK_TEST_DURATION_SECONDS / 60} menit. Lulus dengan{" "}
            {MOCK_TEST_PASS_SCORE} dari {maxScore} poin. Urutan soal diacak setiap kali kamu mulai.
          </p>
          <div className="mt-5">
            <GentsukiProgressNotice path={PATH} />
          </div>
        </PageContainer>
      </section>
      <PageContainer className="py-10 md:py-14">
        <ol className="grid gap-5 md:grid-cols-3">
          {tests.map((test) => (
            <li key={test.number} className="neo-surface flex flex-col gap-4 p-6">
              <p className="font-mono text-xs font-bold tracking-[0.1em] text-foreground/55">TES {test.number}</p>
              <h2 lang="ja" className="font-japanese text-2xl font-black">
                {test.titleJa}
              </h2>
              <p className="flex items-center gap-2 text-sm font-bold text-foreground/70">
                <Clock className="size-4" aria-hidden="true" />
                {questions.length} soal · {MOCK_TEST_DURATION_SECONDS / 60} menit
              </p>
              <GentsukiMockSummaryLine test={test.number} />
              <Link href={`${PATH}/${test.number}`} className="neo-button mt-auto bg-neo-blue text-black">
                Mulai Tes {test.number}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>
      </PageContainer>
    </GentsukiOverviewProvider>
  );
}
