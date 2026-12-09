"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProfileVisibilitySchema, type ProfileVisibilityInput } from "./schemas";

export type PublicProfileActionResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

// Halaman /u/[username] dirender dinamis (membaca session) dan visibility dibaca
// per request, jadi tidak ada cache profil yang perlu diinvalidasi di sini.
// Yang di-revalidate hanya layout dashboard, tempat banner pemberitahuan tampil.

export async function updateProfileVisibilityAction(
  input: ProfileVisibilityInput,
): Promise<PublicProfileActionResult> {
  const features = await getFeatures();
  if (!features.publicProfile) notFound();

  const session = await getSession();
  if (!session) return { ok: false, message: "Sesi berakhir. Silakan masuk lagi." };

  const validated = ProfileVisibilitySchema.safeParse(input);
  if (!validated.success) return { ok: false, message: "Pilihan visibility tidak valid." };

  const now = new Date();
  await prisma.$transaction([
    prisma.user.update({
      where: { id: session.userId },
      data: {
        profileVisibility: validated.data.profileVisibility,
        // Memilih visibility sendiri berarti pemberitahuan default PUBLIC sudah
        // tidak relevan.
        publicProfileNoticeDismissedAt: now,
      },
      select: { id: true },
    }),
    // Akun yang menjadi public tidak lagi butuh persetujuan: permintaan yang
    // menunggu ikut diterima, supaya tidak ada follow PENDING ke akun public.
    // Sebaliknya, beralih ke private tidak mengubah follower yang sudah ada.
    ...(validated.data.profileVisibility === "PUBLIC"
      ? [
          prisma.follow.updateMany({
            where: { followingId: session.userId, status: "PENDING" },
            data: { status: "ACCEPTED", respondedAt: now },
          }),
        ]
      : []),
  ]);

  revalidatePath("/(dashboard)", "layout");
  return {
    ok: true,
    message:
      validated.data.profileVisibility === "PUBLIC"
        ? "Profil sekarang publik."
        : "Profil sekarang private. Isinya hanya terlihat olehmu.",
  };
}

export async function dismissPublicProfileNoticeAction(): Promise<PublicProfileActionResult> {
  const features = await getFeatures();
  if (!features.publicProfile) notFound();

  const session = await getSession();
  if (!session) return { ok: false, message: "Sesi berakhir. Silakan masuk lagi." };

  await prisma.user.updateMany({
    where: { id: session.userId, publicProfileNoticeDismissedAt: null },
    data: { publicProfileNoticeDismissedAt: new Date() },
  });

  revalidatePath("/(dashboard)", "layout");
  return { ok: true, message: "Pemberitahuan ditutup." };
}
