import { NextResponse } from "next/server";
import {
  ACCOUNT_DELETION_CRON_BATCH_SIZE,
  REPORT_REPLY_EMAIL_CLEANUP_BATCH_SIZE,
  REPORT_REPLY_EMAIL_RETENTION_DAYS,
  env,
} from "@/constants";
import { revokeAllUserSessions } from "@/lib/auth";
import {
  destroyManagedAvatar,
  getDueAvatarCleanupKeys,
  scheduleAvatarCleanup,
  unscheduleAvatarCleanup,
} from "@/lib/r2";
import { reportServerError } from "@/lib/server-logger";
import { prisma } from "@/lib/prisma";
import { anonymizeAccount } from "@/features/auth/lib/anonymize-account";
import {
  getPublicDiscussionEntriesOfUser,
  revalidateDiscussionPages,
} from "@/features/question-comment/revalidate";
import { cleanupClash } from "@/features/kotoba-clash/server/cleanup";
import { cleanupRace } from "@/features/kana-word-race/server/lifecycle";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (
    !env.CRON_SECRET ||
    request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const kotobaClash = await cleanupClash(prisma, now);
  const kanaWordRace = await cleanupRace(prisma, now);
  const staleRateLimitCutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const [expiredTokens, staleRateLimits] = await prisma.$transaction([
    prisma.authToken.deleteMany({ where: { expiresAt: { lte: now } } }),
    prisma.authRateLimit.deleteMany({ where: { updatedAt: { lt: staleRateLimitCutoff } } }),
  ]);

  // Retensi alamat balasan laporan. Barisnya dipertahankan sebagai riwayat; yang
  // kedaluwarsa hanya data pribadinya, dan hanya setelah laporannya ditutup.
  const replyEmailCutoff = new Date(
    now.getTime() - REPORT_REPLY_EMAIL_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  );
  const staleReplyEmails = await prisma.report.findMany({
    where: {
      replyEmail: { not: null },
      status: { in: ["RESOLVED", "REJECTED", "DUPLICATE"] },
      updatedAt: { lt: replyEmailCutoff },
    },
    orderBy: { updatedAt: "asc" },
    take: REPORT_REPLY_EMAIL_CLEANUP_BATCH_SIZE,
    select: { id: true },
  });
  const reportReplyEmailsCleared = staleReplyEmails.length
    ? (
        await prisma.report.updateMany({
          where: { id: { in: staleReplyEmails.map((report) => report.id) } },
          data: { replyEmail: null },
        })
      ).count
    : 0;

  let orphanAvatarsDeleted = 0;
  let orphanAvatarFailures = 0;
  const dueAvatarKeys = await getDueAvatarCleanupKeys();
  for (const key of dueAvatarKeys) {
    const owner = await prisma.user.findUnique({
      where: { avatarPublicId: key },
      select: { id: true },
    });
    if (owner) {
      await unscheduleAvatarCleanup(key);
      continue;
    }

    try {
      const result = await destroyManagedAvatar(key);
      await unscheduleAvatarCleanup(key);
      if (result === "ok") orphanAvatarsDeleted += 1;
    } catch (error) {
      orphanAvatarFailures += 1;
      reportServerError("cron.avatar_orphan_cleanup_failed", error);
    }
  }

  const accountsDueForDeletion = await prisma.user.findMany({
    where: { deletionScheduledFor: { lte: now }, anonymizedAt: null },
    orderBy: { deletionScheduledFor: "asc" },
    take: ACCOUNT_DELETION_CRON_BATCH_SIZE,
    select: { id: true, avatarPublicId: true },
  });
  let accountsDeleted = 0;
  let accountDeletionFailures = 0;

  for (const user of accountsDueForDeletion) {
    try {
      if (user.avatarPublicId) await scheduleAvatarCleanup(user.avatarPublicId);
      await revokeAllUserSessions(user.id);

      // Anonimisasi, bukan delete: baris User harus bertahan supaya thread
      // diskusi yang dibalas orang lain tidak ikut musnah. Lihat `anonymizeAccount`.
      // Entri publiknya dicatat dulu: halaman diskusi statis yang memuatnya harus
      // dibatalkan supaya tulisan dan namanya tidak tertinggal di cache.
      const discussionEntries = await getPublicDiscussionEntriesOfUser(user.id);
      await anonymizeAccount(user.id);
      try {
        await revalidateDiscussionPages(discussionEntries);
      } catch (error) {
        reportServerError("cron.deleted_account_discussion_revalidate_failed", error);
      }

      accountsDeleted += 1;
      if (user.avatarPublicId) {
        try {
          await destroyManagedAvatar(user.avatarPublicId);
          await unscheduleAvatarCleanup(user.avatarPublicId);
        } catch (error) {
          reportServerError("cron.deleted_account_avatar_cleanup_failed", error);
        }
      }
    } catch (error) {
      accountDeletionFailures += 1;
      reportServerError("cron.account_deletion_failed", error);
    }
  }

  return NextResponse.json({
    kotobaClash,
    kanaWordRace,
    expiredTokensDeleted: expiredTokens.count,
    staleRateLimitsDeleted: staleRateLimits.count,
    reportReplyEmailsCleared,
    orphanAvatarsDeleted,
    orphanAvatarFailures,
    accountsDeleted,
    accountDeletionFailures,
  });
}
