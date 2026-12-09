import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";
import { getExamQuestions } from "@/features/exam/actions";
import { ExamProvider } from "@/features/exam/components/exam-provider";
import { ExamRunner } from "@/features/exam/components/exam-runner";
import type { Metadata } from "next";
import { privateMetadata } from "@/lib/seo";

export const metadata: Metadata = privateMetadata(
  "Sesi ujian",
  "Sesi mock test JLPT yang sedang berjalan.",
);

export default async function ExamPage({
  params,
}: {
  params: Promise<{ attemptId: string; session: string }>;
}) {
  const features = await getFeatures();
  const { attemptId, session } = await params;
  const isGuest = attemptId === "guest";
  const attemptIdNum = isGuest ? 0 : Number(attemptId);
  const sessionNum = Number(session);

  if ((!isGuest && (!Number.isInteger(attemptIdNum) || attemptIdNum <= 0)) || !Number.isInteger(sessionNum)) {
    notFound();
  }

  const { attempt, testPackageItems, savedAnswers } = await getExamQuestions(attemptIdNum, sessionNum);

  const questions = testPackageItems.flatMap((item) =>
    item.questions.map((question) => ({
      ...question,
      mondaiType: item.mondaiType,
      instruction: item.instruction,
    })),
  );

  return (
    <ExamProvider
      key={`${attemptIdNum}-${sessionNum}`}
      attemptId={attemptIdNum}
      session={sessionNum}
      savedAnswers={savedAnswers}
    >
      <ExamRunner
        attemptId={attemptIdNum}
        session={sessionNum}
        testPackageName={attempt.testPackage.name}
        jlptLevel={attempt.testPackage.jlptLevel}
        sectionScope={attempt.sectionScope}
        questions={questions}
        reportEnabled={features.report}
        // `savedAnswers` null = jalur guest (juga user yang sesinya habis):
        // tidak ada akun untuk menyimpan catatannya.
        notesEnabled={features.questionComment && savedAnswers !== null}
      />
    </ExamProvider>
  );
}
