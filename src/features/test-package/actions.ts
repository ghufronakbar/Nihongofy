"use server";

import { notFound, redirect } from "next/navigation";
import { unstable_cache } from "next/cache";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  QUESTION_BUNPOU_LINKS_SELECT,
  toBunpouPoints,
  type QuestionBunpouPointView,
} from "@/lib/question-bunpou-links";
import { withAvailableChoices } from "@/lib/question-choices";
import { QUESTION_EXPLANATION_SELECT } from "@/lib/question-explanation";
import { QUESTION_AUDIO_TRANSCRIPT_SELECT } from "@/lib/question-audio-transcript";
import { clearStaleSessionHint, getSession } from "@/lib/auth";
import { getUserTimeZone } from "@/lib/user-time-zone";
import { BUNPOU_REVALIDATE_SECONDS, CACHE_KEYS, CACHE_TAGS } from "@/constants/cache-key";
import { getFeatures } from "@/lib/app-config";
import { getQuestionDiscussionCounts } from "@/features/question-comment/queries";
import { GUEST_EXAM_COOKIE } from "@/features/exam/guest-cookie";
import { CreateAttemptSchema, type CreateAttemptInput } from "./schemas";

const getCachedTestPackageList = unstable_cache(
  async () => {
    return prisma.testPackage.findMany({
      select: { id: true, name: true, jlptLevel: true },
      orderBy: { name: "asc" },
    });
  },
  CACHE_KEYS.testPackageList,
  { tags: [CACHE_TAGS.testPackageList] },
);

export async function getTestPackages() {
  return getCachedTestPackageList();
}

const getCachedTestPackage = (testPackageId: number) =>
  unstable_cache(
    async (id: number) => {
      return prisma.testPackage.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          jlptLevel: true,
          testPackageItems: {
            select: {
              id: true,
              mondaiType: true,
              section: true,
              session: true,
              order: true,
            },
            orderBy: [{ session: "asc" }, { order: "asc" }],
          },
        },
      });
    },
    CACHE_KEYS.testPackageDetail(testPackageId),
    { tags: [CACHE_TAGS.testPackageDetail(testPackageId)] },
  )(testPackageId);

/** Data publik paket: sama untuk semua pengunjung, aman untuk halaman statis. */
export async function getPublicTestPackageDetail(testPackageId: number) {
  const testPackage = await getCachedTestPackage(testPackageId);
  if (!testPackage) notFound();
  return testPackage;
}

/**
 * Riwayat attempt viewer pada satu paket, diminta dari browser hanya bila ada
 * penanda login (halaman /test-package/[id] dirender statis). `null` untuk tamu.
 */
export async function getTestPackageViewerHistoryAction(testPackageId: number) {
  if (!Number.isSafeInteger(testPackageId) || testPackageId <= 0) return null;
  const session = await getSession();
  if (!session) {
    await clearStaleSessionHint();
    return null;
  }

  const [attempts, timeZone] = await Promise.all([
    prisma.attempt.findMany({
      where: { testPackageId, userId: session.userId },
      select: {
        id: true,
        status: true,
        sectionScope: true,
        currentSession: true,
        startedAt: true,
        finishedAt: true,
      },
      orderBy: { startedAt: "desc" },
    }),
    getUserTimeZone(session.userId),
  ]);

  return { attempts, timeZone };
}

export type TestPackageViewerHistory = NonNullable<
  Awaited<ReturnType<typeof getTestPackageViewerHistoryAction>>
>;

const getCachedTestPackageQuestions = (testPackageId: number) =>
  unstable_cache(
    async (id: number) => {
      return prisma.testPackage.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          jlptLevel: true,
          testPackageItems: {
            orderBy: [{ session: "asc" }, { order: "asc" }],
            select: {
              id: true,
              mondaiType: true,
              section: true,
              session: true,
              order: true,
              instruction: true,
              questions: {
                orderBy: { order: "asc" },
                select: {
                  id: true,
                  order: true,
                  questionText: true,
                  questionImage: true,
                  questionAudio: true,
                  questionAnswer: true,
                  audioTranscript: { select: QUESTION_AUDIO_TRANSCRIPT_SELECT },
                  explanation: { select: QUESTION_EXPLANATION_SELECT },
                  questionChoices: {
                    orderBy: { codeAnswer: "asc" },
                    select: {
                      id: true,
                      codeAnswer: true,
                      answerText: true,
                      answerImage: true,
                    },
                  },
                  questionContext: {
                    select: {
                      id: true,
                      storyText: true,
                      storyImage: true,
                      storyAudio: true,
                    },
                  },
                },
              },
            },
          },
        },
      });
    },
    CACHE_KEYS.testPackageQuestions(testPackageId),
    {
      tags: [
        CACHE_TAGS.testPackageQuestions(testPackageId),
        CACHE_TAGS.testPackageQuestionBank,
      ],
    },
  )(testPackageId);

// Tautan "Pola yang diuji" mode baca, per soal. Cache terpisah dari soal: datanya
// berasal dari seed:bunpou yang berjalan di luar app, jadi mengikuti tag dan
// revalidate katalog bunpou, bukan tag paket soal.
const getCachedTestPackageBunpouPoints = (testPackageId: number) =>
  unstable_cache(
    async (id: number) =>
      prisma.questionBunpouLink.findMany({
        where: {
          ...QUESTION_BUNPOU_LINKS_SELECT.where,
          question: { testPackageItem: { testPackageId: id } },
        },
        orderBy: [{ questionId: "asc" }, QUESTION_BUNPOU_LINKS_SELECT.orderBy],
        select: { questionId: true, ...QUESTION_BUNPOU_LINKS_SELECT.select },
      }),
    CACHE_KEYS.testPackageBunpouPoints(testPackageId),
    { tags: [CACHE_TAGS.bunpouCatalog], revalidate: BUNPOU_REVALIDATE_SECONDS },
  )(testPackageId);

// "Mode baca" (/test-package/[id]/questions) is not an attempt, so unlike exam
// mode there's no restriction on sending questionAnswer/explanation here.
//
// Rendered into static (ISR) pages for every visitor, so nothing here may depend
// on the viewer: their own "Catatan Belajar" is fetched from the browser
// (`getQuestionNotesViewerAction`).
export async function getTestPackageReadingData(testPackageId: number) {
  const features = await getFeatures();
  const testPackage = await getCachedTestPackageQuestions(testPackageId);
  if (!testPackage) notFound();

  // Only the count, never the threads themselves: it feeds the "Diskusi (n)"
  // button, and the thread is fetched on demand when that button is opened.
  const bunpouLinks = features.bunpou ? await getCachedTestPackageBunpouPoints(testPackageId) : [];
  const bunpouLinksByQuestion = new Map<number, { point: QuestionBunpouPointView }[]>();
  for (const link of bunpouLinks) {
    const list = bunpouLinksByQuestion.get(link.questionId) ?? [];
    list.push(link);
    bunpouLinksByQuestion.set(link.questionId, list);
  }

  const discussionCounts = features.questionDiscussion
    ? await getQuestionDiscussionCounts(
        testPackage.testPackageItems.flatMap((item) =>
          item.questions.map((question) => question.id),
        ),
      )
    : new Map<number, number>();

  return {
    ...testPackage,
    testPackageItems: testPackage.testPackageItems.map((item) => ({
      ...item,
      questions: item.questions.map((question) => ({
        ...withAvailableChoices(question, item.mondaiType),
        bunpouPoints: toBunpouPoints(bunpouLinksByQuestion.get(question.id), features.bunpou),
        discussionCount: discussionCounts.get(question.id) ?? 0,
      })),
    })),
  };
}

export async function createAttemptAction(input: CreateAttemptInput) {
  const session = await getSession();
  const validated = CreateAttemptSchema.safeParse(input);
  if (!validated.success) {
    throw new Error("Data tidak valid.");
  }

  const { testPackageId, sectionScope } = validated.data;

  const testPackage = await prisma.testPackage.findUnique({
    where: { id: testPackageId },
    select: { id: true },
  });

  if (!testPackage) {
    notFound();
  }

  if (!session) {
    // Guest mode: do not create attempt in database, save guest exam cookie
    const cookieStore = await cookies();
    cookieStore.set(
      GUEST_EXAM_COOKIE,
      JSON.stringify({
        testPackageId,
        sectionScope: sectionScope ?? null,
        startedAt: new Date().toISOString(),
      }),
      { httpOnly: true, secure: true, sameSite: "lax", path: "/" }
    );
    redirect(`/exam/guest/1`);
  }

  const attempt = await prisma.attempt.create({
    data: {
      userId: session.userId,
      testPackageId,
      sectionScope,
    },
    select: { id: true },
  });

  redirect(`/exam/${attempt.id}/1`);
}
