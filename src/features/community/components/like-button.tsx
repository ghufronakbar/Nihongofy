"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { likePostAction } from "../actions";

/**
 * - `active`: viewer login dan boleh menyukai/menarik like.
 * - `own`: postingan viewer sendiri — jumlah tampil, tidak bisa diklik.
 * - `guest`: jumlah tampil, klik mengarah ke login.
 */
export type LikeButtonMode = "active" | "own" | "guest";

/** Gaya bersama tombol aksi postingan (komentar, suka, bagikan). */
export const postActionClass =
  "inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-full px-2.5 text-sm font-bold tabular-nums text-black/60 transition-colors";

const likeHover = "hover:bg-neo-coral/15 hover:text-neo-coral";

/** Pasang `key` yang memuat jumlah dari server supaya state lokal ikut diganti saat dimuat ulang. */
export function LikeButton({
  postId,
  likeCount,
  viewerLiked,
  mode,
  loginHref,
}: {
  postId: number;
  likeCount: number;
  viewerLiked: boolean;
  mode: LikeButtonMode;
  loginHref: string;
}) {
  const [state, setState] = useState({ likeCount, viewerLiked });
  const [isPending, startTransition] = useTransition();

  const content = (
    <>
      <Heart className={cn("size-[18px]", state.viewerLiked && "fill-neo-coral text-neo-coral")} aria-hidden />
      {state.likeCount > 0 ? state.likeCount : null}
      <span className="sr-only">{`${state.likeCount} suka`}</span>
    </>
  );

  if (mode === "guest") {
    return (
      <Link href={loginHref} prefetch={false} className={cn(postActionClass, likeHover)} title="Masuk untuk menyukai">
        {content}
      </Link>
    );
  }

  if (mode === "own") {
    return (
      <span className={postActionClass} title="Postingan Anda">
        {content}
      </span>
    );
  }

  function toggle() {
    const next = !state.viewerLiked;
    const previous = state;
    // Optimistis: ditarik kembali bila server menolak.
    setState({ viewerLiked: next, likeCount: Math.max(0, state.likeCount + (next ? 1 : -1)) });
    startTransition(async () => {
      const result = await likePostAction({ postId, liked: next });
      if (!result.ok) {
        setState(previous);
        toast.error(result.message);
        return;
      }
      setState({ viewerLiked: result.liked, likeCount: result.likeCount });
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={isPending}
      aria-pressed={state.viewerLiked}
      title={state.viewerLiked ? "Batal suka" : "Suka"}
      className={cn(postActionClass, likeHover, state.viewerLiked && "text-neo-coral")}
    >
      {content}
    </button>
  );
}
