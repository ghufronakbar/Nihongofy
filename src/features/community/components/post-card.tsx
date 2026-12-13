"use client";

import { useState, useTransition, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageCircle, MoreHorizontal, Pencil, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ImageWithLightbox } from "@/components/image-with-lightbox";
import { ReportButton } from "@/features/report/components/report-button";
import {
  CommentAuthorLine,
  CommentAvatar,
} from "@/features/question-comment/components/comment-body";
import { cn } from "@/lib/utils";
import { deletePostAction } from "../actions";
import type { PostCardData } from "../queries";
import { LikeButton, postActionClass } from "./like-button";
import { PostComposer } from "./post-composer";

/** Id kotak balasan di halaman permalink; tombol komentar memfokuskannya. */
export const POST_REPLY_INPUT_ID = "balas-teks";

// Klik pada elemen interaktif di dalam kartu tetap menjalankan aksinya sendiri,
// bukan membuka postingan. `img` termasuk karena gambar membuka lightbox.
const INTERACTIVE = "a, button, input, textarea, select, label, img, [role='menuitem']";

// Postingan panjang dipotong di feed; teks utuh ada di permalink.
function isLongText(text: string) {
  return text.length > 480 || text.split("\n").length > 8;
}

export function PostCard({
  post,
  currentUserId,
  reportEnabled,
  postingSuspended,
  isPermalink = false,
}: {
  post: PostCardData;
  currentUserId: number | null;
  // Komponen client tidak boleh mengimpor `@/constants`; status flag dikirim lewat props.
  reportEnabled: boolean;
  postingSuspended: boolean;
  /** Di halaman permalink: kartu tidak bisa diklik, teks tidak dipotong dan tampil lebih besar. */
  isPermalink?: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isPending, startTransition] = useTransition();
  const href = `/post/${post.id}`;

  if (post.state === "DELETED" || !post.author || post.text === null) {
    return (
      <article className="neo-surface border-dashed bg-muted/40 p-5 text-sm font-semibold text-black/60">
        Postingan ini telah dihapus. Komentar di bawahnya tetap ditampilkan.
      </article>
    );
  }

  const author = post.author;
  const isOwn = currentUserId === author.id;
  const loginHref = `/login?next=${encodeURIComponent(href)}`;
  const clamped = !isPermalink && isLongText(post.text);

  function remove() {
    startTransition(async () => {
      const result = await deletePostAction({ postId: post.id });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setConfirmDelete(false);
      toast.success("Postingan dihapus.");
      if (isPermalink) router.push("/community");
      else router.refresh();
    });
  }

  // Seluruh kartu membuka permalink, seperti feed media sosial. Klik dari
  // portal (lightbox, dialog, menu) ikut menggelembung lewat pohon React, jadi
  // hanya klik yang benar-benar berada di dalam DOM kartu yang dihitung.
  function openPost(event: MouseEvent<HTMLElement>) {
    if (editing || event.defaultPrevented) return;
    // `auxclick` juga terpicu oleh klik kanan; hanya klik tengah yang dihitung.
    if (event.type === "auxclick" && event.button !== 1) return;
    const target = event.target as HTMLElement;
    if (!event.currentTarget.contains(target) || target.closest(INTERACTIVE)) return;
    // Pengguna sedang memblok teks untuk disalin, bukan membuka postingan.
    if (window.getSelection()?.toString()) return;
    if (event.metaKey || event.ctrlKey || event.button === 1) {
      window.open(href, "_blank", "noopener");
      return;
    }
    router.push(href);
  }

  async function share() {
    const url = new URL(href, window.location.origin).toString();
    // Lembar bagikan bawaan hanya di perangkat sentuh; di desktop cukup salin tautan.
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ url, title: `Postingan ${author.displayName} di Nihongofy` });
      } catch {
        // Dibatalkan pengguna.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Tautan postingan disalin.");
    } catch {
      toast.error("Tautan gagal disalin.");
    }
  }

  function focusReply() {
    const input = document.getElementById(POST_REPLY_INPUT_ID);
    if (input) {
      input.focus();
      input.scrollIntoView({ block: "center", behavior: "smooth" });
    } else {
      document.getElementById("komentar")?.scrollIntoView({ behavior: "smooth" });
    }
  }

  const ownerActions =
    isOwn && !editing ? (
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Opsi postingan"
          className="grid size-8 shrink-0 place-items-center rounded-full text-black/55 transition-colors hover:bg-neo-paper hover:text-black"
        >
          <MoreHorizontal className="size-5" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-40 border-2 border-neo-ink shadow-neo-sm ring-0">
          {!postingSuspended ? (
            <DropdownMenuItem onClick={() => setEditing(true)} className="font-bold">
              <Pencil aria-hidden="true" />
              Sunting
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)} className="font-bold">
            <Trash2 aria-hidden="true" />
            Hapus
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ) : reportEnabled && !isOwn ? (
      <ReportButton
        target={{ targetType: "POST", postId: post.id }}
        label="Laporkan postingan"
        className="size-8 shrink-0 rounded-full text-black/45 hover:text-black"
      />
    ) : null;

  const body = editing ? (
    <div className="mt-2">
      <PostComposer
        postId={post.id}
        initial={{ text: post.text, images: post.images }}
        onDone={() => setEditing(false)}
        onCancel={() => setEditing(false)}
      />
    </div>
  ) : (
    <>
      <p
        className={cn(
          "mt-1 break-words whitespace-pre-line text-black/90",
          isPermalink ? "text-lg leading-8 sm:text-xl sm:leading-9" : "text-base leading-7",
          clamped && "line-clamp-8",
        )}
      >
        {post.text}
      </p>
      {clamped ? (
        <Link href={href} className="text-sm font-bold text-neo-blue hover:underline">
          Tampilkan selengkapnya
        </Link>
      ) : null}
      {post.images.length > 0 ? (
        <div className={cn("mt-3 grid gap-2", post.images.length > 1 && "grid-cols-2")}>
          {post.images.map((url) => (
            <ImageWithLightbox
              key={url}
              src={url}
              className={cn(
                "w-full rounded-lg border-2 border-black object-cover",
                post.images.length === 1 ? "max-h-[28rem]" : "aspect-square",
              )}
            />
          ))}
        </div>
      ) : null}
    </>
  );

  const actions = (
    <footer
      className={cn(
        "-ml-2.5 flex items-center gap-1 sm:gap-3",
        isPermalink ? "mt-4 border-t-2 border-black/10 pt-2" : "mt-2",
      )}
    >
      {isPermalink ? (
        <button type="button" onClick={focusReply} title="Balas" className={cn(postActionClass, "hover:bg-neo-blue/15 hover:text-neo-blue")}>
          <MessageCircle className="size-[18px]" aria-hidden="true" />
          {post.commentCount > 0 ? post.commentCount : null}
          <span className="sr-only">{`${post.commentCount} komentar`}</span>
        </button>
      ) : (
        <Link href={`${href}#balas`} title="Balas" className={cn(postActionClass, "hover:bg-neo-blue/15 hover:text-neo-blue")}>
          <MessageCircle className="size-[18px]" aria-hidden="true" />
          {post.commentCount > 0 ? post.commentCount : null}
          <span className="sr-only">{`${post.commentCount} komentar`}</span>
        </Link>
      )}
      <LikeButton
        key={`${post.id}-${post.likeCount}-${post.viewerLiked}`}
        postId={post.id}
        likeCount={post.likeCount}
        viewerLiked={post.viewerLiked}
        mode={currentUserId === null ? "guest" : isOwn ? "own" : "active"}
        loginHref={loginHref}
      />
      <button
        type="button"
        onClick={() => void share()}
        title="Bagikan"
        className={cn(postActionClass, "hover:bg-neo-green/20 hover:text-black")}
      >
        <Share2 className="size-[18px]" aria-hidden="true" />
        <span className="sr-only">Bagikan</span>
      </button>
    </footer>
  );

  const authorLine = (
    <CommentAuthorLine
      displayName={author.displayName}
      username={author.username}
      profileHref={author.profilePath}
      createdAt={post.createdAt}
      updatedAt={post.editedAt}
      isOwn={isOwn}
      timeHref={isPermalink ? undefined : href}
    />
  );

  return (
    <article
      id={`post-${post.id}`}
      onClick={isPermalink ? undefined : openPost}
      onAuxClick={isPermalink ? undefined : openPost}
      className={cn(
        "neo-surface bg-white",
        isPermalink ? "p-5 sm:p-6" : "p-4 transition-colors sm:p-5",
        !isPermalink && !editing && "cursor-pointer hover:bg-neo-paper/50",
      )}
    >
      {isPermalink ? (
        <>
          <header className="flex items-center gap-3">
            <CommentAvatar author={author} size="lg" />
            <div className="min-w-0 flex-1">{authorLine}</div>
            {ownerActions}
          </header>
          <div className="mt-3">{body}</div>
          {actions}
        </>
      ) : (
        <div className="flex gap-3">
          <div className="shrink-0 pt-0.5">
            <CommentAvatar author={author} size="lg" />
          </div>
          <div className="min-w-0 flex-1">
            <header className="flex items-start gap-2">
              <div className="min-w-0 flex-1 pt-1">{authorLine}</div>
              {ownerActions}
            </header>
            {body}
            {actions}
          </div>
        </div>
      )}

      {isOwn ? (
        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Hapus postingan ini?</AlertDialogTitle>
              <AlertDialogDescription>
                Postingan hilang dari feed dan profilmu. Bila sudah ada komentar, postingan diganti
                keterangan &quot;telah dihapus&quot; dan komentar orang lain tetap ditampilkan.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isPending}>Batal</AlertDialogCancel>
              <AlertDialogAction disabled={isPending} onClick={remove}>
                {isPending ? "Menghapus..." : "Hapus"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </article>
  );
}
