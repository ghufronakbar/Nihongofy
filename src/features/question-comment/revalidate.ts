import "server-only";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import type { Prisma } from "@prisma/client";
import { readingModeHref } from "@/features/test-package/reading-mode";
import { prisma } from "@/lib/prisma";
import { targetOf, type CommentTargetColumns } from "./target";

/**
 * Halaman diskusi soal, kata, dan pola dirender statis (ISR) supaya kunjungan
 * tamu dan crawler tidak menjalankan Function. Akibatnya setiap perubahan yang
 * terlihat di thread publik WAJIB membatalkan cache halamannya di sini; tanpa
 * itu tulisan baru (atau takedown admin) baru tampil saat halaman kedaluwarsa
 * sendiri (`revalidate` di halamannya: 1 jam, 7 hari untuk halaman pola bunpou
 * dan mode baca paket soal).
 *
 * Mode baca hanya mencetak jumlah "Diskusi (n)" per soal, bukan thread-nya. Isi
 * `countsChanged: false` bila jumlah entri publik tidak berubah (sunting tulisan,
 * ganti nama atau avatar) supaya halaman itu tidak dirender ulang percuma.
 *
 * Suara "membantu" sengaja tidak memanggil ini: jumlah terkini untuk user login
 * datang dari `getDiscussionViewerAction`, sehingga satu klik suara tidak
 * memaksa halaman dirender ulang.
 *
 * Postingan dan artikel masih dirender per request, jadi tidak ada yang perlu
 * dibatalkan untuk keduanya.
 */
export type DiscussionEntryRef = CommentTargetColumns & {
  id: number;
  parentId: number | null;
};

/** Kolom yang dibutuhkan `revalidateDiscussionPages` dari baris `QuestionComment`. */
export const discussionEntryRefSelect = {
  id: true,
  parentId: true,
  questionId: true,
  vocabId: true,
  bunpouPointId: true,
  postId: true,
  articleId: true,
} satisfies Prisma.QuestionCommentSelect;

export async function revalidateDiscussionPages(
  entries: DiscussionEntryRef[],
  { countsChanged = true }: { countsChanged?: boolean } = {},
) {
  const paths = await discussionPagePaths(entries);
  if (paths.size === 0) return;
  const questionIds = countsChanged ? questionIdsOf(entries) : [];

  // `revalidatePath` di dalam Server Action membuat Next merender ulang halaman
  // yang SEDANG dibuka dalam respons action-nya, apa pun path yang dibatalkan
  // (lihat "TODO: only revalidate if the path matches" di
  // next/dist/server/web/spec-extension/revalidate.js). Itu yang diinginkan bila
  // penulis sedang membuka halaman diskusi yang dibatalkan: tulisannya langsung
  // tampil. Di tempat lain — reviewer flashcard, sheet diskusi di mode baca,
  // admin — render ulang itu me-reset state halaman (sesi belajar ter-remount),
  // jadi pembatalannya ditunda sampai respons terkirim.
  //
  // Halaman mode baca SELALU ditunda, juga saat penulis sedang membukanya: sheet
  // diskusinya sudah memuat thread terbaru sendiri, dan render ulang me-reset-nya.
  const current = await currentPagePath();
  const immediate = current !== null && paths.has(current);
  if (immediate) for (const path of paths) revalidatePath(path);
  if (immediate && questionIds.length === 0) return;

  after(async () => {
    if (!immediate) for (const path of paths) revalidatePath(path);
    for (const path of await readingModePaths(questionIds)) revalidatePath(path);
  });
}

// Server Action dikirim ke URL halaman yang sedang dibuka; Referer membawanya
// (kebijakan bawaan browser mengirim path untuk request same-origin). Tanpa
// Referer, pembatalan ditunda: aman untuk halaman itu, paling-paling tulisan
// baru tampil saat halaman dimuat ulang.
async function currentPagePath() {
  const referer = (await headers()).get("referer");
  if (!referer) return null;
  try {
    return new URL(referer).pathname;
  } catch {
    return null;
  }
}

function questionIdsOf(entries: DiscussionEntryRef[]) {
  const ids = new Set<number>();
  for (const entry of entries) {
    const target = targetOf(entry);
    if (target?.type === "question") ids.add(target.questionId);
  }
  return [...ids];
}

/**
 * Halaman mode baca yang memuat soal-soal ini. Halaman paket ikut dibatalkan
 * tanpa memeriksa urutannya, karena ia menampilkan mondai pertama.
 */
async function readingModePaths(questionIds: number[]) {
  const paths = new Set<string>();
  if (questionIds.length === 0) return paths;
  const questions = await prisma.question.findMany({
    where: { id: { in: questionIds } },
    select: { testPackageItem: { select: { id: true, testPackageId: true } } },
  });
  for (const { testPackageItem } of questions) {
    paths.add(readingModeHref(testPackageItem.testPackageId));
    paths.add(readingModeHref(testPackageItem.testPackageId, testPackageItem.id));
  }
  return paths;
}

async function discussionPagePaths(entries: DiscussionEntryRef[]) {
  const paths = new Set<string>();
  const bunpouPointIds = new Set<number>();

  for (const entry of entries) {
    const target = targetOf(entry);
    if (!target) continue;
    switch (target.type) {
      case "question":
        paths.add(`/discussion/question/${target.questionId}`);
        // Permalink thread soal: halaman milik root-nya.
        paths.add(`/discussion/${entry.parentId ?? entry.id}`);
        break;
      case "vocab":
        paths.add(`/flashcard/discussion/${target.vocabId}`);
        break;
      case "bunpou":
        bunpouPointIds.add(target.bunpouPointId);
        break;
      case "article":
      case "post":
        break;
    }
  }

  // Halaman pola memakai `key` di URL, sedangkan baris catatan hanya membawa id.
  if (bunpouPointIds.size > 0) {
    const points = await prisma.bunpouPoint.findMany({
      where: { id: { in: [...bunpouPointIds] } },
      select: { key: true },
    });
    for (const point of points) paths.add(`/bunpou/${point.key}`);
  }

  return paths;
}

/**
 * Entri publik milik satu user; dipakai sebelum akunnya dianonimkan dan setelah
 * nama, username, atau avatarnya diganti (ketiganya tercetak di HTML statis).
 */
export function getPublicDiscussionEntriesOfUser(userId: number) {
  return prisma.questionComment.findMany({
    where: {
      userId,
      deletedAt: null,
      OR: [{ parentId: { not: null } }, { visibility: "PUBLIC" }],
    },
    select: discussionEntryRefSelect,
  });
}
