"use client";

import { useState } from "react";
import Link from "next/link";
import { Link2, MessageSquareReply } from "lucide-react";
import { PublicCommentManage } from "./public-comment-manage";
import { Button } from "@/components/ui/button";
import type { DiscussionReply, DiscussionRoot } from "../queries";
import { discussionThreadHref } from "../target";
import { DISCUSSION_SORT_LABELS, sortDiscussionRoots, type DiscussionSort } from "../votes";
import { cn } from "@/lib/utils";
import { CommentAuthorLine, CommentAvatar, CommentImages, CommentTombstone } from "./comment-body";
import { ReportButton } from "@/features/report/components/report-button";
import { ReplyForm } from "./reply-form";
import { VoteButton, type VoteButtonMode } from "./vote-button";

type DiscussionVariant = "card" | "feed";

type ReplyTarget = {
  parentId: number;
  repliedTo: { id: number; username: string } | null;
} | null;

function voteMode(
  authorId: number,
  currentUserId: number | null,
  threadLive: boolean,
): VoteButtonMode {
  if (currentUserId === null) return "guest";
  if (authorId === currentUserId) return "own";
  // Thread yang root-nya sudah tombstone adalah arsip read-only.
  return threadLive ? "active" : "readonly";
}

function ReplyRow({
  reply,
  currentUserId,
  threadLive,
  onReply,
  reportEnabled,
  manageOwn = false,
  canEdit = true,
  onChanged,
  variant = "card",
}: {
  reply: DiscussionReply;
  variant?: DiscussionVariant;
  manageOwn?: boolean;
  canEdit?: boolean;
  onChanged?: () => void;
  currentUserId: number | null;
  /** Root thread masih VISIBLE. */
  threadLive: boolean;
  onReply?: () => void;
  // Status `report` dari `getFeatures()` diteruskan sebagai props: komponen client tidak
  // boleh mengimpor `@/constants`.
  reportEnabled: boolean;
}) {
  // Melaporkan catatan sendiri tidak ada gunanya — pemiliknya punya tombol hapus,
  // dan action pun menolaknya.
  const canReport = reportEnabled && currentUserId !== reply.author.id;
  return (
    <div id={`comment-${reply.id}`} className={cn("flex scroll-mt-24", variant === "feed" ? "gap-3" : "gap-2")}>
      <CommentAvatar author={reply.author} size={variant === "feed" ? "default" : "sm"} />
      <div className="min-w-0 flex-1">
        <CommentAuthorLine
          displayName={reply.author.displayName}
          username={reply.author.username}
          profileHref={reply.author.profilePath}
          createdAt={reply.createdAt}
          updatedAt={reply.updatedAt}
          isOwn={currentUserId === reply.author.id}
        />
        {reply.repliedTo && (
          <p className="mt-0.5 text-xs font-semibold text-muted-foreground">
            Membalas{" "}
            <a
              href={`#comment-${reply.repliedTo.id}`}
              className="font-mono font-black hover:underline"
            >
              @{reply.repliedTo.username}
            </a>
          </p>
        )}
        <p
          className={cn(
            "mt-1 break-words whitespace-pre-wrap",
            variant === "feed" ? "text-[15px] leading-6" : "text-sm",
          )}
        >
          {reply.commentText}
        </p>
        <CommentImages images={reply.commentImages} />
        {manageOwn && currentUserId === reply.author.id && onChanged && (
          <PublicCommentManage
            id={reply.id}
            text={reply.commentText}
            images={reply.commentImages}
            canEdit={canEdit && threadLive}
            onChanged={onChanged}
          />
        )}
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <VoteButton
            key={`${reply.id}-${reply.voteCount}-${reply.viewerVoted}`}
            commentId={reply.id}
            voteCount={reply.voteCount}
            viewerVoted={reply.viewerVoted}
            mode={voteMode(reply.author.id, currentUserId, threadLive)}
          />
          {onReply && (
            <button
              type="button"
              onClick={onReply}
              className="text-xs text-muted-foreground hover:underline"
            >
              Balas
            </button>
          )}
          {canReport && (
            <ReportButton target={{ targetType: "COMMENT", commentId: reply.id }} variant="link" />
          )}
        </div>
      </div>
    </div>
  );
}

export function DiscussionRootCard({
  root,
  currentUserId,
  postingSuspended = false,
  onChanged,
  showPermalink = true,
  reportEnabled,
  archived = false,
  manageOwn = false,
  variant = "card",
}: {
  root: DiscussionRoot;
  manageOwn?: boolean;
  /**
   * `card`: setiap thread dalam kotak sendiri (default). `feed`: daftar balasan
   * bersambung dengan garis pemisah, seperti balasan di media sosial.
   */
  variant?: DiscussionVariant;
  currentUserId: number | null;
  /** Viewer di-suspend admin: tombol balas diganti keterangan, server pun menolak. */
  postingSuspended?: boolean;
  onChanged: () => void;
  showPermalink?: boolean;
  reportEnabled: boolean;
  /**
   * Target thread sudah tidak menerima tulisan (postingan yang dihapus): semua
   * root diperlakukan seperti arsip, sama dengan root tombstone.
   */
  archived?: boolean;
}) {
  const [replyTarget, setReplyTarget] = useState<ReplyTarget>(null);

  // Thread yang root-nya sudah disembunyikan atau dihapus menjadi arsip
  // read-only: balasan lama tetap terbaca, balasan baru ditolak server.
  const threadLive = root.state === "VISIBLE" && !archived;
  const canReply = threadLive && currentUserId !== null && !postingSuspended;
  // Tombstone tidak menampilkan isi apa pun, jadi tidak ada yang bisa dilaporkan.
  const canReportRoot =
    reportEnabled && root.state === "VISIBLE" && currentUserId !== root.author?.id;

  function openReply(repliedTo: { id: number; username: string } | null = null) {
    setReplyTarget({ parentId: root.id, repliedTo });
  }

  return (
    <div
      id={`comment-${root.id}`}
      className={cn(
        "scroll-mt-24",
        variant === "feed"
          ? "border-t-2 border-neo-ink/10 px-4 py-4 first:border-t-0 sm:px-5"
          : "rounded-lg border-2 border-neo-ink/20 bg-background p-3 shadow-neo-sm",
      )}
    >
      {root.state === "VISIBLE" && root.author ? (
        <div className={cn("flex", variant === "feed" ? "gap-3" : "gap-2")}>
          <CommentAvatar author={root.author} size={variant === "feed" ? "lg" : "sm"} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <CommentAuthorLine
                displayName={root.author.displayName}
                username={root.author.username}
                profileHref={root.author.profilePath}
                createdAt={root.createdAt}
                updatedAt={root.updatedAt}
                isOwn={currentUserId === root.author.id}
              />
              {showPermalink && (
                <Link
                  href={discussionThreadHref(root)}
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                  title="Buka halaman diskusi ini"
                >
                  <Link2 className="size-3.5" />
                </Link>
              )}
            </div>
            <p
              className={cn(
                "mt-1 break-words whitespace-pre-wrap",
                variant === "feed" ? "text-base leading-7" : "text-sm",
              )}
            >
              {root.commentText}
            </p>
            <CommentImages images={root.commentImages} />
            {manageOwn && currentUserId === root.author.id && (
              <PublicCommentManage
                id={root.id}
                text={root.commentText ?? ""}
                images={root.commentImages}
                canEdit={!postingSuspended && !archived}
                onChanged={onChanged}
              />
            )}
          </div>
        </div>
      ) : (
        <CommentTombstone state={root.state === "DELETED" ? "DELETED" : "HIDDEN"} />
      )}

      {root.replies.length > 0 && (
        <div
          className={cn(
            "mt-3 flex flex-col gap-3 border-l-2 border-neo-ink/15",
            variant === "feed" ? "ml-5 pl-5" : "pl-3",
          )}
        >
          {root.replies.map((reply) => (
            <ReplyRow
              key={reply.id}
              reply={reply}
              variant={variant}
              manageOwn={manageOwn}
              canEdit={!postingSuspended && !archived}
              onChanged={onChanged}
              currentUserId={currentUserId}
              threadLive={threadLive}
              onReply={
                canReply
                  ? () =>
                      openReply({
                        id: reply.id,
                        username: reply.author.username,
                      })
                  : undefined
              }
              reportEnabled={reportEnabled}
            />
          ))}
        </div>
      )}

      {replyTarget ? (
        // Di varian feed, form sejajar dengan teks komentar (avatar 40px + jarak 12px).
        <div className={cn(variant === "feed" && "pl-13")}>
          <ReplyForm
            parentId={replyTarget.parentId}
            repliedTo={replyTarget.repliedTo}
            onDone={() => {
              setReplyTarget(null);
              onChanged();
            }}
            onCancel={() => setReplyTarget(null)}
            variant={variant === "feed" ? "compose" : "default"}
          />
        </div>
      ) : threadLive ? (
        // Guest tidak dapat membalas, tetapi tetap boleh melaporkan: entri inilah
        // yang ia lihat, dan menuntut akun dulu berarti penyalahgunaan dibiarkan
        // lebih lama.
        <div className={cn("mt-1 flex flex-wrap items-center gap-3", variant === "feed" && "pl-13")}>
          {root.author && (
            <VoteButton
              key={`${root.id}-${root.voteCount}-${root.viewerVoted}`}
              commentId={root.id}
              voteCount={root.voteCount}
              viewerVoted={root.viewerVoted}
              mode={voteMode(root.author.id, currentUserId, true)}
            />
          )}
          {currentUserId === null ? (
            // Di halaman diskusi statis, user login juga dirender tanpa
            // `currentUserId` sampai datanya tiba (discussion-viewer.tsx);
            // `signed-in:hidden` mencegah ajakan masuk berkedip untuknya.
            <Link
              href="/login"
              prefetch={false}
              className="inline-block text-xs font-semibold text-muted-foreground hover:underline signed-in:hidden"
            >
              Masuk untuk membalas
            </Link>
          ) : postingSuspended ? (
            <span className="text-xs font-semibold text-muted-foreground">
              Akun dibatasi: tidak dapat membalas
            </span>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={() => openReply()}
            >
              <MessageSquareReply className="size-3.5" />
              Balas
            </Button>
          )}
          {canReportRoot && (
            <ReportButton target={{ targetType: "COMMENT", commentId: root.id }} variant="link" />
          )}
        </div>
      ) : null}
    </div>
  );
}

export function DiscussionThread({
  roots,
  currentUserId,
  postingSuspended = false,
  onChanged,
  showPermalink = true,
  reportEnabled,
  emptyText = "Belum ada catatan yang dibagikan untuk soal ini.",
  archived = false,
  variant = "card",
}: {
  roots: DiscussionRoot[];
  variant?: DiscussionVariant;
  currentUserId: number | null;
  postingSuspended?: boolean;
  onChanged: () => void;
  showPermalink?: boolean;
  reportEnabled: boolean;
  emptyText?: string;
  archived?: boolean;
}) {
  // Urutan dipilih di client: thread selalu dimuat utuh (tanpa paginasi) dan
  // sudah membawa jumlah suara, jadi tidak perlu query ulang. HTML server tetap
  // "Terbaru" untuk mesin pencari.
  const [sort, setSort] = useState<DiscussionSort>("newest");

  if (roots.length === 0) {
    return (
      <p className="py-6 text-center text-sm font-semibold text-muted-foreground">{emptyText}</p>
    );
  }

  return (
    <div className={cn("flex flex-col", variant === "feed" ? "gap-0" : "gap-3")}>
      {roots.length > 1 && (
        <div
          role="group"
          aria-label="Urutan diskusi"
          className={cn("flex gap-1.5 self-end", variant === "feed" && "px-4 pt-3 pb-1 sm:px-5")}
        >
          {(Object.keys(DISCUSSION_SORT_LABELS) as DiscussionSort[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={sort === value}
              onClick={() => setSort(value)}
              className={cn(
                "rounded border-2 border-neo-ink px-2 py-0.5 font-mono text-[11px] font-black",
                sort === value ? "bg-neo-ink text-white" : "bg-background text-foreground/70",
              )}
            >
              {DISCUSSION_SORT_LABELS[value]}
            </button>
          ))}
        </div>
      )}
      {sortDiscussionRoots(roots, sort).map((root) => (
        <DiscussionRootCard
          key={root.id}
          root={root}
          currentUserId={currentUserId}
          postingSuspended={postingSuspended}
          onChanged={onChanged}
          showPermalink={showPermalink}
          reportEnabled={reportEnabled}
          archived={archived}
          variant={variant}
        />
      ))}
    </div>
  );
}
