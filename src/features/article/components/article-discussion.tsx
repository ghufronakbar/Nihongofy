"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageCircle, Pin } from "lucide-react";
import { toast } from "sonner";
import { NewPublicNoteForm } from "@/features/question-comment/components/discussion-sheet";
import { DiscussionRootCard } from "@/features/question-comment/components/discussion-thread";
import { PostingSuspendedNotice } from "@/features/question-comment/components/posting-suspended-notice";
import type { DiscussionRoot } from "@/features/question-comment/queries";
import {
  sortDiscussionRoots,
  type DiscussionSort,
} from "@/features/question-comment/votes";
import { pinArticleCommentAction } from "../actions";
export function ArticleDiscussion({
  articleId,
  slug,
  roots,
  currentUserId,
  isAdmin,
  postingSuspended,
  enabled,
  reportEnabled,
  total,
}: {
  articleId: number;
  slug: string;
  roots: DiscussionRoot[];
  currentUserId: number | null;
  isAdmin: boolean;
  postingSuspended: boolean;
  enabled: boolean;
  reportEnabled: boolean;
  total: number;
}) {
  const router = useRouter();
  const [sort, setSort] = useState<DiscussionSort>("newest");
  const [pending, startTransition] = useTransition();
  const sorted = [...sortDiscussionRoots(roots, sort)].sort(
    (a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)),
  );
  return (
    <section
      id="diskusi"
      aria-labelledby="article-discussion-title"
      className="neo-surface scroll-mt-28 bg-white p-5 text-neo-ink sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2
            id="article-discussion-title"
            className="flex items-center gap-3 text-2xl font-black sm:text-3xl"
          >
            <span className="grid size-11 shrink-0 place-items-center border-[3px] border-neo-ink bg-neo-yellow shadow-neo-sm">
              <MessageCircle className="size-5" aria-hidden="true" />
            </span>
            Ruang pembaca
            <span className="border-2 border-neo-ink bg-neo-paper px-2 py-0.5 font-mono text-sm font-bold tracking-normal">
              {total}
            </span>
          </h2>
          <p className="mt-3 text-sm leading-6 font-semibold text-foreground/70">
            Ada yang ingin ditanyakan? Bahasa Indonesia dan Jepang sama-sama
            boleh.
          </p>
        </div>
        {isAdmin && (
          <Link
            href="/admin/moderation"
            className="text-xs font-black underline decoration-2 underline-offset-4"
          >
            Kelola diskusi
          </Link>
        )}
      </div>
      <div className="my-7 border-b-[3px] border-neo-ink pb-7">
        {!enabled ? (
          <p className="border-2 border-neo-ink bg-neo-paper p-4 text-sm font-semibold">
            Diskusi artikel ini ditutup. Percakapan sebelumnya tetap dapat
            dibaca.
          </p>
        ) : currentUserId === null ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border-2 border-neo-ink bg-neo-paper p-5">
            <p className="text-sm font-semibold">
              Punya pengalaman atau pertanyaan? Ikut percakapannya.
            </p>
            <Link
              href={`/login?next=${encodeURIComponent(`/article/${slug}#diskusi`)}`}
              prefetch={false}
              className="neo-button bg-neo-yellow text-xs"
            >
              Masuk untuk berkomentar
            </Link>
          </div>
        ) : postingSuspended ? (
          <PostingSuspendedNotice />
        ) : (
          <NewPublicNoteForm
            target={{ type: "article", articleId }}
            placeholder="Bagikan pendapat, pertanyaan, atau coba tulis kalimat Jepang..."
            onDone={() => {
              router.push(`/article/${slug}#diskusi`, { scroll: false });
              router.refresh();
            }}
          />
        )}
      </div>
      {roots.length > 1 && (
        <div
          role="group"
          aria-label="Urutkan komentar"
          className="mb-6 flex flex-wrap gap-2 text-xs"
        >
          {(
            [
              { value: "newest", label: "Terbaru" },
              { value: "helpful", label: "Paling membantu di halaman ini" },
            ] as const
          ).map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={sort === item.value}
              onClick={() => setSort(item.value)}
              className={`min-h-9 rounded-md border-2 border-neo-ink px-3 py-1.5 font-bold transition-colors ${sort === item.value ? "bg-neo-yellow shadow-neo-sm" : "bg-white hover:bg-neo-paper"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
      {roots.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-neo-ink py-8 text-center">
          <MessageCircle className="mx-auto mb-3 size-7" aria-hidden="true" />
          <p className="text-sm font-black">
            Percakapan bisa dimulai darimu.
          </p>
          <p className="mt-1 text-xs font-semibold text-foreground/65">
            Bagian mana dari bacaan ini yang paling menarik?
          </p>
        </div>
      ) : (
        <div className="grid gap-5">
          {sorted.map((root) => (
            <div key={root.id}>
              {root.isPinned && (
                <p className="mb-2 inline-flex items-center gap-1.5 border-2 border-neo-ink bg-neo-yellow px-2 py-0.5 font-mono text-xs font-bold uppercase">
                  <Pin className="size-3" aria-hidden="true" />
                  Disematkan redaksi
                </p>
              )}
              <DiscussionRootCard
                root={root}
                currentUserId={currentUserId}
                postingSuspended={postingSuspended}
                onChanged={() => router.refresh()}
                reportEnabled={reportEnabled}
                showPermalink={false}
                archived={!enabled}
                manageOwn
              />
              {isAdmin && root.state === "VISIBLE" && (
                <button
                  type="button"
                  disabled={pending}
                  className="mt-2 text-xs font-bold underline decoration-2 underline-offset-4 disabled:opacity-50"
                  onClick={() =>
                    startTransition(async () => {
                      const result = await pinArticleCommentAction({
                        commentId: root.id,
                        pinned: !root.isPinned,
                      });
                      if (!result.ok) toast.error(result.message);
                      else router.refresh();
                    })
                  }
                >
                  {root.isPinned ? "Lepas sematan" : "Sematkan komentar"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
