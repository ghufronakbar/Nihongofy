import "server-only";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { scoreMockTest } from "../mock-test";
import { summarizeGentsukiProgress, type GentsukiUserSummary } from "../progress";
import { GENTSUKI_TEST_NUMBERS } from "../schemas";
import { getChapterSoalCounts, getMockTestQuestions } from "./answer-keys";

/**
 * Ringkasan progres Gentsuki milik user yang sedang login, untuk dashboard dan
 * /profile (keduanya halaman dinamis per user). Sengaja bukan Server Action dan
 * tanpa parameter user: hanya data milik sesi sendiri.
 */
export async function getViewerGentsukiSummary(): Promise<GentsukiUserSummary | null> {
  const session = await getSession();
  if (!session) return null;
  const userId = session.userId;

  const [soalCounts, questions, soalGroups, mockGroups] = await Promise.all([
    getChapterSoalCounts(),
    getMockTestQuestions(GENTSUKI_TEST_NUMBERS[0]),
    prisma.gentsukiSoalProgress.groupBy({
      by: ["chapter", "lastCorrect"],
      where: { userId },
      _count: { _all: true },
    }),
    prisma.gentsukiMockAttempt.groupBy({
      by: ["passed"],
      where: { userId },
      _count: { _all: true },
      _max: { score: true },
    }),
  ]);

  const chapters = new Map<number, { chapter: number; answered: number; mastered: number }>();
  for (const group of soalGroups) {
    const entry = chapters.get(group.chapter) ?? { chapter: group.chapter, answered: 0, mastered: 0 };
    entry.answered += group._count._all;
    if (group.lastCorrect) entry.mastered += group._count._all;
    chapters.set(group.chapter, entry);
  }

  let attempts = 0;
  let passed = 0;
  let bestScore: number | null = null;
  for (const group of mockGroups) {
    attempts += group._count._all;
    if (group.passed) passed += group._count._all;
    const max = group._max.score;
    if (max !== null && (bestScore === null || max > bestScore)) bestScore = max;
  }

  const mockMaxScore = questions ? scoreMockTest(questions, {}).maxScore : 0;
  return summarizeGentsukiProgress(soalCounts, [...chapters.values()], { attempts, passed, bestScore }, mockMaxScore);
}
