"use server";

import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { recordAdminActionTx } from "../audit";
import {
  discussionEntryRefSelect,
  revalidateDiscussionPages,
} from "@/features/question-comment/revalidate";
import {
  HideDiscussionRootSchema,
  TakedownCommentSchema,
  RestoreCommentSchema,
  TakedownPostSchema,
  RestorePostSchema,
  type HideDiscussionRootInput,
  type TakedownCommentInput,
  type RestoreCommentInput,
  type TakedownPostInput,
  type RestorePostInput,
} from "./schemas";

// Action moderasi sengaja TERPISAH dari action milik user di
// src/features/question-comment/actions.ts. Action di sana memakai
// `requireOwnLiveComment()` yang menolak non-pemilik, dan guard itu tidak boleh
// dilonggarkan hanya supaya admin bisa memakainya kembali.
//
// Tidak ada invalidasi cache di sini: thread diskusi dan hitungannya memang
// tidak di-`unstable_cache` dan tidak punya tag di CACHE_TAGS.
//
// Catatan storage: takedown hanya mengubah record database. File gambar yang
// sudah diunggah tidak dihapus — pembersihan asset fisik di luar scope modul ini.

/**
 * Menarik satu root publik kembali menjadi privat. Isi tidak hilang, tetapi
 * berhenti tampil; balasan orang lain tetap ada di bawah tombstone-nya.
 *
 * Tidak ada kebalikannya. Mengembalikan root ke PUBLIC berarti admin
 * menerbitkan tulisan orang lain, dan keputusan membagikan catatan selalu milik
 * penulisnya.
 */
export async function hideDiscussionRootAction(input: HideDiscussionRootInput) {
  const actor = await requireAdmin();

  const validated = HideDiscussionRootSchema.safeParse(input);
  if (!validated.success) throw new Error("Data tidak valid.");

  const comment = await prisma.questionComment.findUnique({
    where: { id: validated.data.commentId },
    select: { ...discussionEntryRefSelect, deletedAt: true },
  });
  if (!comment || comment.deletedAt) notFound();

  // Balasan mewarisi visibility root-nya dan tidak punya toggle sendiri; untuk
  // balasan yang bermasalah, yang tepat adalah takedown.
  if (comment.parentId !== null) {
    throw new Error("Hanya catatan utama yang dapat disembunyikan. Pakai takedown untuk balasan.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.questionComment.update({
      where: { id: comment.id },
      data: { visibility: "PRIVATE" },
    });
    await recordAdminActionTx(tx, {
      actor,
      action: "comment.hide",
      targetType: "comment",
      targetId: comment.id,
      summary: "Menarik catatan publik kembali menjadi privat.",
    });
  });
  await revalidateDiscussionPages([comment]);
}

/**
 * Takedown oleh admin. Selalu soft delete, tidak pernah menghapus baris —
 * balasan user lain menempel pada root, dan riwayatnya tetap dibutuhkan untuk
 * menilai pola penyalahgunaan.
 */
export async function takedownCommentAction(input: TakedownCommentInput) {
  const actor = await requireAdmin();
  const { user } = actor;

  const validated = TakedownCommentSchema.safeParse(input);
  if (!validated.success) throw new Error("Data tidak valid.");

  const comment = await prisma.questionComment.findUnique({
    where: { id: validated.data.commentId },
    select: { ...discussionEntryRefSelect, deletedAt: true, sharedAt: true },
  });
  if (!comment) notFound();

  // Catatan yang tidak pernah dibagikan hanya terlihat pemiliknya, jadi tidak
  // ada yang perlu dimoderasi di sana.
  if (!comment.sharedAt) notFound();
  if (comment.deletedAt) return;

  await prisma.$transaction(async (tx) => {
    await tx.questionComment.update({
      where: { id: comment.id },
      data: { deletedAt: new Date(), deletedById: user.id },
    });
    await recordAdminActionTx(tx, {
      actor: { ...actor, user },
      action: "comment.takedown",
      targetType: "comment",
      targetId: comment.id,
      summary: "Takedown entri diskusi publik. File lampiran tidak ikut dihapus.",
    });
  });
  await revalidateDiscussionPages([comment]);
}

/**
 * Membatalkan takedown admin. Hanya berlaku untuk entri yang dihapus admin:
 * memulihkan hapusan pemilik berarti menerbitkan ulang tulisan yang sengaja ia
 * tarik, dan itu bukan keputusan admin.
 */
export async function restoreCommentAction(input: RestoreCommentInput) {
  const actor = await requireAdmin();

  const validated = RestoreCommentSchema.safeParse(input);
  if (!validated.success) throw new Error("Data tidak valid.");

  const comment = await prisma.questionComment.findUnique({
    where: { id: validated.data.commentId },
    select: { ...discussionEntryRefSelect, userId: true, deletedAt: true, deletedById: true },
  });
  if (!comment || !comment.deletedAt) notFound();

  if (comment.deletedById === null || comment.deletedById === comment.userId) {
    throw new Error("Ini dihapus pemiliknya sendiri, bukan takedown admin. Tidak dapat dipulihkan.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.questionComment.update({
      where: { id: comment.id },
      data: { deletedAt: null, deletedById: null },
    });
    await recordAdminActionTx(tx, {
      actor,
      action: "comment.restore",
      targetType: "comment",
      targetId: comment.id,
      summary: "Membatalkan takedown admin atas entri diskusi.",
    });
  });
  await revalidateDiscussionPages([comment]);
}

// ============================================================
// POSTINGAN KOMUNITAS
// ============================================================

/**
 * Takedown postingan oleh admin. Soft delete, sama seperti entri diskusi:
 * komentar orang lain menempel pada postingan, dan riwayatnya tetap dibutuhkan
 * untuk menilai pola penyalahgunaan. Like dan komentar tidak dihapus.
 */
export async function takedownPostAction(input: TakedownPostInput) {
  const actor = await requireAdmin();
  const { user } = actor;

  const validated = TakedownPostSchema.safeParse(input);
  if (!validated.success) throw new Error("Data tidak valid.");

  const post = await prisma.post.findUnique({
    where: { id: validated.data.postId },
    select: { id: true, deletedAt: true },
  });
  if (!post) notFound();
  if (post.deletedAt) return;

  await prisma.$transaction(async (tx) => {
    await tx.post.update({
      where: { id: post.id },
      data: { deletedAt: new Date(), deletedById: user.id },
      select: { id: true },
    });
    await recordAdminActionTx(tx, {
      actor: { ...actor, user },
      action: "post.takedown",
      targetType: "post",
      targetId: post.id,
      summary: "Takedown postingan komunitas. Komentar, like, dan file lampiran tidak ikut dihapus.",
    });
  });
}

/** Membatalkan takedown admin atas postingan. Hapusan pemilik tidak dapat dipulihkan. */
export async function restorePostAction(input: RestorePostInput) {
  const actor = await requireAdmin();

  const validated = RestorePostSchema.safeParse(input);
  if (!validated.success) throw new Error("Data tidak valid.");

  const post = await prisma.post.findUnique({
    where: { id: validated.data.postId },
    select: { id: true, userId: true, deletedAt: true, deletedById: true },
  });
  if (!post || !post.deletedAt) notFound();

  if (post.deletedById === null || post.deletedById === post.userId) {
    throw new Error("Ini dihapus pemiliknya sendiri, bukan takedown admin. Tidak dapat dipulihkan.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.post.update({
      where: { id: post.id },
      data: { deletedAt: null, deletedById: null },
      select: { id: true },
    });
    await recordAdminActionTx(tx, {
      actor,
      action: "post.restore",
      targetType: "post",
      targetId: post.id,
      summary: "Membatalkan takedown admin atas postingan komunitas.",
    });
  });
}
