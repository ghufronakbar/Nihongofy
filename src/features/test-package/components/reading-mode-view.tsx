import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { getTestPackageReadingData } from "@/features/test-package/actions";
import { getTestPackageMetadata } from "@/features/test-package/queries";
import { getFeatures } from "@/lib/app-config";
import { DiscussionSheet } from "@/features/question-comment/components/discussion-sheet";
import {
  QuestionNotesViewerProvider,
  ViewerQuestionNotes,
} from "@/features/question-comment/components/question-notes-viewer";
import { CopyQuestionButton } from "@/components/copy-question-button";
import { ReportButton } from "@/features/report/components/report-button";
import { QuestionNavSidebar, type NavMondaiItem } from "@/components/question-nav";
import { QuestionNavMobile } from "@/components/question-nav-mobile";
import {
  ReadingModeContent,
  ReadingModeNavigation,
  ReadingModeNavList,
  ReadingModePrefetch,
} from "@/features/test-package/components/reading-mode-nav";
import { readingModeHref } from "@/features/test-package/reading-mode";
import { testPackageSearchName } from "@/features/test-package/seo";
import { JapaneseText } from "@/components/japanese-text";
import { QuestionBunpouPoints } from "@/components/question-bunpou-points";
import { QuestionExplanationBody } from "@/components/question-explanation";
import { QuestionAudioTranscript } from "@/components/question-audio-transcript";
import { JapanesePassage } from "@/components/japanese-passage";
import { FuriganaScope } from "@/components/furigana-scope";
import { DictionaryBoundary } from "@/features/dictionary/components/dictionary-boundary";
import { mondaiTypeFullLabel } from "@/constants/jlpt";
import { cn } from "@/lib/utils";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbJsonLd } from "@/lib/json-ld";
import { pageMetadata, privateMetadata } from "@/lib/seo";
import { shouldShowContextAudio, shouldShowQuestionContext } from "@/lib/question-media";

/**
 * Mode baca paket soal, dirender statis (ISR) untuk semua pengunjung:
 * `/test-package/[id]/questions` (mondai pertama) dan
 * `/test-package/[id]/questions/mondai/[mondaiId]` (satu halaman per mondai).
 *
 * Header dan daftar mondai ada di layout (`ReadingModeShell`) supaya tidak ikut
 * dipasang ulang saat pindah mondai; halaman hanya merender isi mondai
 * (`ReadingModeMondai`). Data pribadi — Catatan Belajar dan siapa viewer-nya di
 * sheet diskusi — dimuat dari browser.
 */

export async function readingModeMetadata(id: string): Promise<Metadata> {
  const testPackageId = Number(id);
  const testPackage = Number.isInteger(testPackageId)
    ? await getTestPackageMetadata(testPackageId)
    : null;

  if (!testPackage) {
    return privateMetadata(
      "Paket ujian tidak ditemukan",
      "Paket simulasi JLPT yang kamu cari sudah tidak tersedia.",
    );
  }

  // Canonical sengaja ke halaman paket, juga untuk halaman per mondai: setiap
  // blok mondai adalah potongan dari satu dokumen yang sama, bukan halaman
  // berdiri sendiri.
  const { label, officialName } = testPackageSearchName(testPackage.name, testPackage.jlptLevel);
  return pageMetadata({
    title: `Soal ${label}: Kunci Jawaban & Pembahasan`,
    description: `Baca ${testPackage.questionCount} soal ${label}${officialName ? ` (${officialName})` : ""} lengkap dengan kunci jawaban dan pembahasan per nomor, dibagi ke ${testPackage.mondaiCount} blok mondai. Gratis, tanpa perlu login.`,
    path: `/test-package/${testPackage.id}/questions`,
    ogTitle: `Soal & Pembahasan ${label}`,
    ogDescription: `${testPackage.questionCount} soal lengkap dengan kunci dan pembahasan per nomor.`,
    ownSegmentImage: true,
  });
}

export async function ReadingModeShell({
  testPackageId,
  children,
}: {
  testPackageId: number;
  children: React.ReactNode;
}) {
  const testPackage = await getTestPackageReadingData(testPackageId);

  if (testPackage.testPackageItems.length === 0) {
    return (
      <div className="neo-surface bg-white p-8 text-center border-[3px] border-neo-ink shadow-neo">
        <p className="font-mono text-xs font-black uppercase text-foreground/60">{testPackage.jlptLevel}</p>
        <h1 className="mt-2 text-2xl font-black">{testPackage.name}</h1>
        <p className="mt-2 text-sm font-semibold text-muted-foreground">Belum ada soal untuk paket ini.</p>
      </div>
    );
  }

  const navItems: NavMondaiItem[] = testPackage.testPackageItems.map((item) => ({
    id: item.id,
    mondaiType: item.mondaiType,
    section: item.section,
    totalCount: item.questions.length,
  }));

  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Beranda", path: "/" },
          { name: "Mock Test JLPT", path: "/test-package" },
          {
            name: testPackageSearchName(testPackage.name, testPackage.jlptLevel).label,
            path: `/test-package/${testPackage.id}`,
          },
          {
            name: "Soal & Pembahasan",
            path: `/test-package/${testPackage.id}/questions`,
          },
        ])}
      />

      {/* Header Banner */}
      <div className="neo-surface bg-white p-6 border-[3px] border-neo-ink shadow-neo relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="border-2 border-neo-ink bg-neo-yellow px-2.5 py-0.5 font-mono text-xs font-black uppercase shadow-neo-sm">
              JLPT {testPackage.jlptLevel}
            </span>
            <span className="neo-kicker bg-white">MODE BACA</span>
          </div>
          <h1 className="mt-2 text-2xl sm:text-4xl font-black uppercase text-neo-ink">
            {testPackage.name}
          </h1>
          <p className="mt-1 text-xs sm:text-sm font-semibold text-foreground/70">
            Kunci jawaban resmi dan pembahasan lengkap ditampilkan langsung untuk eksplorasi materi.
          </p>
        </div>

        <Link
          href={`/test-package/${testPackage.id}`}
          className="neo-button bg-white text-black font-extrabold text-xs shrink-0 self-start sm:self-auto"
        >
          <ArrowLeft className="size-4" />
          Detail Paket
        </Link>
      </div>

      <ReadingModeNavigation testPackageId={testPackage.id}>
        <QuestionNavMobile>
          <ReadingModeNavList testPackageId={testPackage.id} items={navItems} />
        </QuestionNavMobile>

        <div className="flex items-start gap-6">
          <QuestionNavSidebar>
            <ReadingModeNavList testPackageId={testPackage.id} items={navItems} />
          </QuestionNavSidebar>

          <ReadingModeContent>{children}</ReadingModeContent>
        </div>
      </ReadingModeNavigation>

      <ReadingModePrefetch
        testPackageId={testPackage.id}
        mondaiIds={navItems.map((item) => item.id)}
      />
    </div>
  );
}

export async function ReadingModeMondai({
  testPackageId,
  mondaiId,
}: {
  testPackageId: number;
  /** null = mondai pertama (halaman paket tanpa segmen mondai). */
  mondaiId: number | null;
}) {
  const features = await getFeatures();
  const testPackage = await getTestPackageReadingData(testPackageId);
  // Paket tanpa soal: layout sudah menampilkan keadaan kosongnya.
  if (testPackage.testPackageItems.length === 0) return null;

  const requested = testPackage.testPackageItems.find((item) => item.id === mondaiId);
  // Id mondai yang tidak ada di paket ini: kembali ke halaman paket, bukan
  // merender salinan mondai pertama di URL baru (setiap URL adalah satu entri
  // cache statis).
  if (mondaiId !== null && !requested) redirect(readingModeHref(testPackage.id));
  const selectedItem = requested ?? testPackage.testPackageItems[0];
  const currentIndex = testPackage.testPackageItems.findIndex(
    (item) => item.id === selectedItem.id,
  );
  const prevItem = currentIndex > 0 ? testPackage.testPackageItems[currentIndex - 1] : null;
  const nextItem =
    currentIndex < testPackage.testPackageItems.length - 1
      ? testPackage.testPackageItems[currentIndex + 1]
      : null;

  // Precomputed (not mutated during render) so a shared QuestionContext only
  // shows once for a contiguous run of questions that reference it.
  const questionRows = selectedItem.questions.reduce<{
    rows: { question: (typeof selectedItem.questions)[number]; showContext: boolean }[];
    lastContextId: number | null;
  }>(
    (acc, question) => {
      const showContext = Boolean(
        question.questionContext && question.questionContext.id !== acc.lastContextId,
      );
      return {
        rows: [...acc.rows, { question, showContext }],
        lastContextId: question.questionContext?.id ?? acc.lastContextId,
      };
    },
    { rows: [], lastContextId: null },
  ).rows;

  const content = (
    <div className="space-y-6">
      <DictionaryBoundary contextKey={`read:${testPackage.id}:${selectedItem.id}`}>
      <FuriganaScope>
        <div className="neo-surface bg-white p-6 sm:p-8 border-[3px] border-neo-ink shadow-neo space-y-6">
          <div className="border-b-[3px] border-neo-ink pb-4">
            <div className="flex items-center gap-2">
              <span className="border-2 border-neo-ink bg-neo-paper px-2 py-0.5 font-mono text-xs font-black uppercase shadow-neo-sm">
                SESI {selectedItem.session}
              </span>
              <span className="font-mono text-xs font-bold text-foreground/60">
                {selectedItem.questions.length} SOAL
              </span>
            </div>
            <h2 className="mt-2 text-2xl sm:text-3xl font-black text-neo-ink">
              {mondaiTypeFullLabel(selectedItem.mondaiType)}
            </h2>
            {selectedItem.instruction && (
              <div className="mt-3 rounded-lg border-2 border-neo-ink bg-neo-paper p-3 text-sm font-bold text-neo-ink shadow-neo-sm">
                <JapaneseText text={selectedItem.instruction} />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-8">
            {questionRows.length === 0 && (
              <p className="text-sm font-bold text-muted-foreground">Belum ada soal pada mondai ini.</p>
            )}

            {questionRows.map(({ question, showContext }) => (
              <div
                key={question.id}
                className="flex flex-col gap-4 border-t-[3px] border-neo-ink/15 pt-6 first:border-t-0 first:pt-0"
              >
                {showContext && question.questionContext &&
                  shouldShowQuestionContext(question.questionContext, question.questionAudio) && (
                  <div className="rounded-lg border-[3px] border-neo-ink bg-neo-paper p-4 text-sm shadow-neo-sm">
                    <span className="font-mono text-[10px] font-black uppercase text-foreground/60 block mb-2">
                      WACANA / STIMULUS SOAL
                    </span>
                    {question.questionContext.storyText && (
                      <JapanesePassage text={question.questionContext.storyText} />
                    )}
                    {question.questionContext.storyImage && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={question.questionContext.storyImage}
                        alt=""
                        className="mt-3 max-w-full rounded-md border-2 border-neo-ink shadow-neo-sm"
                      />
                    )}
                    {shouldShowContextAudio(
                      question.questionContext!.storyAudio,
                      question.questionAudio,
                    ) && (
                      <audio
                        controls
                        src={question.questionContext!.storyAudio!}
                        className="mt-3 w-full"
                      />
                    )}
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 flex-1 gap-3 text-base">
                    <span className="grid size-7 place-items-center rounded border-2 border-neo-ink bg-neo-yellow font-mono text-xs font-black shrink-0 shadow-neo-sm">
                      {question.order}
                    </span>
                    <div className="flex flex-col gap-2 font-semibold">
                      {question.questionText && (
                        <JapaneseText text={question.questionText} />
                      )}
                      {question.questionImage && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={question.questionImage}
                          alt=""
                          className="max-w-full rounded-md border-2 border-neo-ink shadow-neo-sm"
                        />
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    {features.questionDiscussion && (
                      <DiscussionSheet
                        target={{ type: "question", questionId: question.id }}
                        initialCount={question.discussionCount}
                        reportEnabled={features.report}
                      />
                    )}
                    <CopyQuestionButton
                      contextText={question.questionContext?.storyText}
                      questionOrder={question.order}
                      questionText={question.questionText}
                      choices={question.questionChoices}
                    />
                    {features.report && (
                      <ReportButton
                        target={{ targetType: "QUESTION", questionId: question.id }}
                        label="Laporkan soal"
                        variant="neo-icon"
                        className="size-10 min-h-10 p-0"
                      />
                    )}
                  </div>
                </div>

                {question.questionAudio && (
                  <audio
                    controls
                    preload="none"
                    src={question.questionAudio}
                    aria-label={`Audio soal ${question.order}`}
                    className="w-full"
                  />
                )}

                {question.audioTranscript && (
                  <QuestionAudioTranscript text={question.audioTranscript.text} />
                )}

                {/* Choices */}
                <div className="grid gap-2 sm:grid-cols-2">
                  {question.questionChoices.map((choice) => {
                    const isCorrect = choice.codeAnswer === question.questionAnswer;
                    return (
                      <div
                        key={choice.id}
                        className={cn(
                          "flex items-start gap-2.5 rounded-lg border-2 p-3 text-sm transition-all",
                          isCorrect
                            ? "border-neo-ink bg-neo-green text-black font-black shadow-neo-sm"
                            : "border-neo-ink/20 bg-background text-foreground/80 font-medium",
                        )}
                      >
                        <span className="font-mono font-black">{choice.codeAnswer}.</span>
                        <div className="flex flex-col gap-1">
                          {choice.answerText && <JapaneseText text={choice.answerText} />}
                          {choice.answerImage && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={choice.answerImage}
                              alt=""
                              className="max-w-36 rounded border border-neo-ink"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {question.explanation && (
                  <div className="rounded-lg border-2 border-neo-ink bg-neo-yellow/20 p-3.5 text-xs font-semibold text-neo-ink shadow-neo-sm">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-black uppercase text-foreground/70">
                        PENJELASAN SOAL:
                      </span>
                      {features.report && (
                        <ReportButton
                          target={{
                            targetType: "QUESTION_EXPLANATION",
                            questionId: question.id,
                          }}
                          label="Laporkan pembahasan"
                        />
                      )}
                    </div>
                    <QuestionExplanationBody explanation={question.explanation} />
                    <QuestionBunpouPoints points={question.bunpouPoints} className="mt-3" />
                  </div>
                )}

                {features.questionComment && (
                  <ViewerQuestionNotes
                    questionId={question.id}
                    canShare={features.questionDiscussion}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </FuriganaScope>
      </DictionaryBoundary>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {prevItem ? (
          <Link
            href={readingModeHref(testPackage.id, prevItem.id)}
            prefetch
            className="neo-button bg-white text-black font-extrabold text-xs sm:text-sm"
          >
            <ArrowLeft className="size-4" />
            Mondai Sebelumnya
          </Link>
        ) : (
          <button disabled className="neo-button bg-white text-black opacity-40 font-bold text-xs sm:text-sm">
            <ArrowLeft className="size-4" />
            Mondai Sebelumnya
          </button>
        )}

        {nextItem ? (
          <Link
            href={readingModeHref(testPackage.id, nextItem.id)}
            prefetch
            className="neo-button bg-neo-yellow text-black font-black text-xs sm:text-sm"
          >
            Mondai Selanjutnya
            <ArrowRight className="size-4" />
          </Link>
        ) : (
          <button disabled className="neo-button bg-white text-black opacity-40 font-bold text-xs sm:text-sm">
            Mondai Selanjutnya
            <ArrowRight className="size-4" />
          </button>
        )}
      </div>
    </div>
  );

  if (!features.questionComment) return content;
  return (
    <QuestionNotesViewerProvider questionIds={selectedItem.questions.map((question) => question.id)}>
      {content}
    </QuestionNotesViewerProvider>
  );
}
