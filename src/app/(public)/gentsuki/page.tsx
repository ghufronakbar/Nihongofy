import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpenText, Clock, Info, Layers, ListChecks, Sparkles, Timer } from "lucide-react";
import { GentsukiShareActions } from "@/components/marketing/gentsuki-share-actions";
import { PageContainer } from "@/components/marketing/page-container";
import { JsonLd } from "@/components/seo/json-ld";
import { formatChapterNumber, gentsukiChapterPath } from "@/features/gentsuki/components/gentsuki-chapter-header";
import {
  GentsukiChapterProgress,
  GentsukiMockSummaryLine,
  GentsukiOverviewProvider,
  GentsukiProgressNotice,
} from "@/features/gentsuki/components/gentsuki-progress-overview";
import { getGentsukiChapterSummaries, getGentsukiSimulationTests } from "@/features/gentsuki/content";
import { GENTSUKI_OG_IMAGES, GENTSUKI_PATH } from "@/features/gentsuki/metadata";
import {
  MOCK_TEST_DURATION_SECONDS,
  MOCK_TEST_PASS_SCORE,
  groupMockQuestions,
  scoreMockTest,
} from "@/features/gentsuki/mock-test";
import { breadcrumbJsonLd, learningResourceJsonLd } from "@/lib/json-ld";
import { absoluteUrl, pageMetadata } from "@/lib/seo";

export const dynamic = "force-static";

const PAGE_DESCRIPTION =
  "Belajar ujian SIM gentsuki Jepang langsung di web: 24 bab kotoba bergambar, latihan soal 〇× dengan pembahasan, dan 3 mock test 30 menit. Gratis, tanpa login.";

export const metadata: Metadata = pageMetadata({
  title: "Belajar SIM Gentsuki Jepang: Kotoba, Soal 〇×, Mock Test",
  description: PAGE_DESCRIPTION,
  path: GENTSUKI_PATH,
  ogTitle: "Belajar SIM Gentsuki Jepang, Langsung di Web",
  ogDescription: "24 bab kotoba dan soal 〇× berpembahasan, plus 3 mock test 30 menit. Gratis, tanpa login.",
  images: GENTSUKI_OG_IMAGES,
  keywords: [
    "SIM gentsuki Jepang",
    "ujian gentsuki Jepang",
    "soal gentsuki",
    "原付免許",
    "原付 学科試験",
    "kotoba gentsuki",
  ],
});

const formatter = new Intl.NumberFormat("id-ID");

export default async function GentsukiPage() {
  const [chapters, tests] = await Promise.all([getGentsukiChapterSummaries(), getGentsukiSimulationTests()]);
  const kotobaTotal = chapters.reduce((total, chapter) => total + chapter.kotobaCount, 0);
  const soalTotal = chapters.reduce((total, chapter) => total + chapter.soalCount, 0);
  const mockQuestions = groupMockQuestions(tests[0].items);
  const questionsPerTest = mockQuestions.length;
  const mockMaxScore = scoreMockTest(mockQuestions, {}).maxScore;

  const facts = [
    { icon: BookOpenText, label: "Bab materi", value: formatter.format(chapters.length) },
    { icon: Sparkles, label: "Kotoba", value: formatter.format(kotobaTotal) },
    { icon: ListChecks, label: "Soal latihan 〇×", value: formatter.format(soalTotal) },
    { icon: Timer, label: "Mock test", value: formatter.format(tests.length) },
  ];

  return (
    <GentsukiOverviewProvider>
      <JsonLd
        data={[
          learningResourceJsonLd({
            path: GENTSUKI_PATH,
            name: "Belajar SIM Gentsuki Jepang",
            description: PAGE_DESCRIPTION,
            resourceType: "Kosakata, latihan soal, dan simulasi ujian",
            educationalLevel: "Persiapan ujian SIM gentsuki Jepang",
          }),
          breadcrumbJsonLd([
            { name: "Beranda", path: "/" },
            { name: "Gentsuki", path: GENTSUKI_PATH },
          ]),
        ]}
      />

      <section className="neo-grid-paper relative overflow-hidden border-b-[3px] border-neo-ink">
        <div
          className="absolute -top-12 right-[4%] hidden size-32 rotate-6 border-[3px] border-neo-ink bg-neo-yellow shadow-neo-lg lg:block"
          aria-hidden="true"
        />
        <PageContainer className="grid items-center gap-12 py-12 md:py-16 lg:grid-cols-[1.02fr_0.98fr]">
          <div className="relative z-10 max-w-3xl">
            <div className="neo-kicker page-reveal -rotate-1">SIM Gentsuki Jepang</div>
            <h1 className="page-reveal page-reveal-delay-1 mt-7 text-[clamp(3rem,6.3vw,6.2rem)] leading-[0.9] font-black tracking-[-0.07em] text-neo-ink dark:text-foreground">
              SIAP UJIAN.
              <span className="block text-neo-blue [text-shadow:3px_3px_0_#111]">LANGSUNG DI WEB.</span>
            </h1>
            <p className="page-reveal page-reveal-delay-2 mt-7 max-w-[52ch] text-lg leading-8 font-semibold text-foreground/75 md:text-xl">
              Pelajari kotoba tiap bab, latih soal 〇× dengan pembahasan, lalu uji dirimu dengan mock test 30
              menit. Gratis tanpa login; masuk bila ingin progresmu tersimpan.
            </p>
            <div className="page-reveal page-reveal-delay-2 mt-8 flex flex-wrap gap-3">
              <Link href={gentsukiChapterPath(1)} className="neo-button bg-neo-blue px-7 py-3.5 text-base text-black">
                Mulai dari Bab 1
                <ArrowRight className="size-5" strokeWidth={2.5} aria-hidden="true" />
              </Link>
              <Link href="#mock-test" className="neo-button bg-white px-7 py-3.5 text-base text-black">
                <Timer className="size-5" strokeWidth={2.5} aria-hidden="true" />
                Coba mock test
              </Link>
            </div>
          </div>

          <figure className="page-reveal page-reveal-delay-2 relative mx-auto w-full max-w-[35rem] pb-7">
            <div
              className="absolute top-5 -right-2 h-[88%] w-[92%] rotate-3 border-[3px] border-neo-ink bg-neo-yellow shadow-neo-lg"
              aria-hidden="true"
            />
            <div className="neo-surface relative overflow-hidden bg-white p-3 sm:p-4">
              <div className="relative aspect-[4/3] overflow-hidden border-[3px] border-neo-ink bg-slate-200 lg:aspect-[5/4]">
                <Image
                  src="/gentsuki/gentsuki-hero.webp"
                  alt="Skuter kecil di lintasan latihan berkendara Jepang"
                  fill
                  priority
                  sizes="(min-width: 1024px) 46vw, 100vw"
                  className="object-cover object-[58%_center]"
                />
              </div>
            </div>
          </figure>
        </PageContainer>
      </section>

      <section className="border-b-[3px] border-neo-ink bg-neo-yellow text-neo-ink" aria-label="Isi materi">
        <PageContainer className="grid grid-cols-2 lg:grid-cols-4">
          {facts.map((fact, index) => (
            <div
              key={fact.label}
              className={`flex items-center gap-4 py-6 sm:px-6 ${index % 2 === 0 ? "border-r-[3px] border-neo-ink" : ""} ${index < 2 ? "border-b-[3px] border-neo-ink lg:border-b-0" : ""} ${index === 1 ? "lg:border-r-[3px]" : ""}`}
            >
              <span className="hidden size-12 shrink-0 place-items-center border-[3px] border-neo-ink bg-white shadow-neo-sm sm:grid">
                <fact.icon className="size-6" strokeWidth={2.5} aria-hidden="true" />
              </span>
              <span className="pl-4 sm:pl-0">
                <strong className="block text-3xl leading-none font-black">{fact.value}</strong>
                <span className="mt-1 block font-mono text-xs font-bold tracking-[0.08em] uppercase text-neo-ink/70">
                  {fact.label}
                </span>
              </span>
            </div>
          ))}
        </PageContainer>
      </section>

      <section id="bab" className="scroll-mt-24 border-b-[3px] border-neo-ink bg-white py-16 dark:bg-card md:py-24">
        <PageContainer>
          <div className="max-w-3xl">
            <p className="neo-kicker">Materi per bab</p>
            <h2 className="mt-5 text-4xl leading-[0.95] font-black md:text-6xl">24 BAB, DARI SINYAL SAMPAI CUACA BURUK.</h2>
            <p className="mt-5 max-w-[60ch] text-lg leading-8 text-foreground/70">
              Setiap bab berisi kotoba (istilah yang sering muncul di soal, lengkap dengan furigana, arti, dan gambar)
              yang bisa dihafalkan lewat flashcard, serta latihan soal 〇× yang langsung dibahas setelah kamu menjawab.
            </p>
            <div className="mt-5">
              <GentsukiProgressNotice path={GENTSUKI_PATH} />
            </div>
          </div>
          <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {chapters.map((chapter) => (
              <li key={chapter.number} className="neo-surface flex flex-col gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold tracking-[0.1em] text-foreground/55">
                      BAB {formatChapterNumber(chapter.number)}
                    </p>
                    <h3 lang="ja" className="font-japanese mt-1 text-3xl leading-tight font-black">
                      <Link href={gentsukiChapterPath(chapter.number)} className="underline-offset-4 hover:underline">
                        {chapter.titleJa}
                      </Link>
                    </h3>
                    <p className="mt-1 font-bold text-foreground/75">{chapter.titleId}</p>
                    <p className="text-sm text-foreground/50">{chapter.romaji}</p>
                  </div>
                </div>
                <div className="mt-auto grid gap-3">
                  <GentsukiChapterProgress chapter={chapter.number} soalCount={chapter.soalCount} />
                  <div className="grid grid-cols-3 gap-2">
                    <Link
                      href={gentsukiChapterPath(chapter.number)}
                      className="neo-button min-h-10 gap-1.5 bg-white px-2 py-2 text-xs text-black"
                      aria-label={`Kotoba Bab ${chapter.number}, ${chapter.kotobaCount} kata`}
                    >
                      <BookOpenText className="size-4" aria-hidden="true" />
                      {chapter.kotobaCount} kata
                    </Link>
                    <Link
                      href={gentsukiChapterPath(chapter.number, "flashcard")}
                      className="neo-button min-h-10 gap-1.5 bg-neo-paper px-2 py-2 text-xs text-black"
                      aria-label={`Flashcard kotoba Bab ${chapter.number}`}
                    >
                      <Layers className="size-4" aria-hidden="true" />
                      Flashcard
                    </Link>
                    <Link
                      href={gentsukiChapterPath(chapter.number, "soal")}
                      className="neo-button min-h-10 gap-1.5 bg-neo-yellow px-2 py-2 text-xs text-black"
                      aria-label={`Latihan soal Bab ${chapter.number}, ${chapter.soalCount} soal`}
                    >
                      <ListChecks className="size-4" aria-hidden="true" />
                      {chapter.soalCount} soal
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </PageContainer>
      </section>

      <section id="mock-test" className="scroll-mt-24 border-b-[3px] border-neo-ink bg-neo-paper py-16 md:py-24">
        <PageContainer>
          <div className="max-w-3xl">
            <p className="neo-kicker">Mock test</p>
            <h2 className="mt-5 text-4xl leading-[0.95] font-black md:text-6xl">UJI DIRI SEPERTI HARI UJIAN.</h2>
            <p className="mt-5 max-w-[60ch] text-lg leading-8 text-foreground/70">
              {questionsPerTest} soal dalam {MOCK_TEST_DURATION_SECONDS / 60} menit dengan batas lulus{" "}
              {MOCK_TEST_PASS_SCORE} dari {mockMaxScore} poin. Urutan soal diacak setiap kali mulai, dan pembahasan lengkap
              muncul setelah tes selesai.
            </p>
          </div>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {tests.map((test) => (
              <li key={test.number} className="neo-surface flex flex-col gap-4 p-6">
                <p className="font-mono text-xs font-bold tracking-[0.1em] text-foreground/55">TES {test.number}</p>
                <h3 lang="ja" className="font-japanese text-2xl font-black">
                  {test.titleJa}
                </h3>
                <p className="flex items-center gap-2 text-sm font-bold text-foreground/70">
                  <Clock className="size-4" aria-hidden="true" />
                  {questionsPerTest} soal · {MOCK_TEST_DURATION_SECONDS / 60} menit · lulus {MOCK_TEST_PASS_SCORE}/{mockMaxScore}
                </p>
                <GentsukiMockSummaryLine test={test.number} />
                <Link href={`/gentsuki/mock-test/${test.number}`} className="neo-button mt-auto bg-neo-blue text-black">
                  Mulai Tes {test.number}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
          <aside className="neo-surface mt-10 grid gap-4 bg-neo-yellow p-6 text-neo-ink sm:grid-cols-[auto_1fr]">
            <Info className="size-7" strokeWidth={2.5} aria-hidden="true" />
            <div>
              <h3 className="text-xl font-black">Materi belajar mandiri</h3>
              <p className="mt-2 leading-7 text-neo-ink/75">
                Ini bukan materi atau soal resmi lembaga ujian Jepang, dan tidak ada jaminan soal yang sama keluar di
                ujian. Soal yang terdampak perubahan aturan 2025–2026 (新基準原付, batas kecepatan, aturan sepeda) diberi
                tanda <strong>Pembaruan 2025–2026</strong>. Selalu cocokkan informasi penting dengan sumber resmi terbaru.
              </p>
            </div>
          </aside>
        </PageContainer>
      </section>

      <section id="bagikan" className="border-b-[3px] border-neo-ink bg-neo-blue py-18 text-neo-ink md:py-24">
        <PageContainer className="grid items-end gap-10 lg:grid-cols-[1fr_auto] lg:gap-16">
          <div>
            <h2 className="max-w-[15ch] text-4xl leading-[0.95] font-black md:text-6xl">
              PUNYA TEMAN YANG JUGA MENGEJAR SIM DI JEPANG?
            </h2>
            <p className="mt-6 max-w-[54ch] text-lg leading-8 font-semibold text-neo-ink/70">
              Bagikan halaman ini supaya mereka bisa langsung belajar, tanpa unduhan dan tanpa akun.
            </p>
          </div>
          <GentsukiShareActions pageUrl={absoluteUrl(GENTSUKI_PATH)} />
        </PageContainer>
      </section>
    </GentsukiOverviewProvider>
  );
}
