"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useSignedInHint } from "@/hooks/use-signed-in-hint";
import { syncSessionHint } from "@/lib/session-hint";
import { getDiscussionViewerAction, type DiscussionViewer } from "../actions";
import type { DiscussionRoot } from "../queries";
import type { GetDiscussionViewerInput } from "../schemas";
import type { CommentTarget } from "../target";
import { CommentItem } from "./comment-item";
import { DiscussionComposer } from "./discussion-composer";
import { DiscussionRootCard, DiscussionThread } from "./discussion-thread";
import { QuestionCommentForm } from "./question-comment-form";

// Halaman diskusi soal, kata, dan pola dirender statis untuk semua pengunjung:
// thread publiknya ada di HTML (terindeks mesin pencari), tetapi tidak ada yang
// pribadi. Data viewer — siapa dia, suara yang sudah ia berikan, catatan
// pribadinya, status suspend — diminta dari browser lewat satu Server Action,
// hanya bila ada penanda login. Tamu dan crawler tidak memanggil server.
//
// `pending` mencakup prerender, hydration, dan saat data user login sedang
// dimuat. Di keadaan itu thread dirender seperti untuk tamu; ajakan masuk
// disembunyikan dari user login lewat varian `signed-in:` (src/lib/session-hint.ts).

export type DiscussionViewerState =
  | { status: "pending" }
  | { status: "guest" }
  | { status: "member"; viewer: DiscussionViewer };

type DiscussionViewerContextValue = {
  state: DiscussionViewerState;
  /** Muat ulang data viewer, mis. setelah catatan pribadinya berubah. */
  reload: () => void;
};

const DiscussionViewerContext = createContext<DiscussionViewerContextValue | null>(null);

type Fetched = { targetKey: string } & ({ viewer: DiscussionViewer | null } | { error: true });

export function DiscussionViewerProvider({
  target,
  commentIds,
  ownNotes = false,
  flashcardDisplay = false,
  children,
}: {
  /** Soal, kata, atau pola: target yang halaman diskusinya dirender statis. */
  target: GetDiscussionViewerInput["target"];
  /** `votableIds(roots)` dari server: entri yang suaranya perlu dibaca. */
  commentIds: number[];
  ownNotes?: boolean;
  flashcardDisplay?: boolean;
  children: ReactNode;
}) {
  const signedIn = useSignedInHint();
  const [version, setVersion] = useState(0);
  const [fetched, setFetched] = useState<Fetched | null>(null);
  const reload = useCallback(() => setVersion((current) => current + 1), []);

  // Props dari server berganti identitas di setiap refresh; string ini yang
  // menentukan perlu tidaknya meminta ulang.
  const targetKey = JSON.stringify(target);
  const request = JSON.stringify({
    target,
    commentIds,
    ownNotes,
    flashcardDisplay,
  } satisfies GetDiscussionViewerInput);
  // Thread kosong tanpa catatan pribadi dan tampilan kartu (halaman soal yang
  // belum didiskusikan): tidak ada yang berbeda untuk viewer, jadi tidak perlu
  // memanggil server. Keadaannya tetap `pending`, yang tampil sama.
  const needed = commentIds.length > 0 || ownNotes || flashcardDisplay;

  useEffect(() => {
    if (!signedIn || !needed) return;
    let cancelled = false;
    const input = JSON.parse(request) as GetDiscussionViewerInput;
    const key = JSON.stringify(input.target);
    getDiscussionViewerAction(input).then(
      (viewer) => {
        if (cancelled) return;
        // Penanda basi: action sudah menghapus cookie-nya, samakan atribut <html>.
        if (!viewer) syncSessionHint();
        setFetched({ targetKey: key, viewer });
      },
      () => {
        if (cancelled) return;
        toast.error("Data akunmu di diskusi ini gagal dimuat. Muat ulang halaman untuk mencoba lagi.");
        setFetched({ targetKey: key, error: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [signedIn, needed, request, version]);

  let state: DiscussionViewerState;
  if (signedIn === null) state = { status: "pending" };
  else if (!signedIn) state = { status: "guest" };
  // Hasil lama untuk target yang sama tetap dipakai selama permintaan ulang
  // (thread bertambah, catatan berubah) supaya tombol tidak berkedip.
  else if (!fetched || fetched.targetKey !== targetKey) state = { status: "pending" };
  else if ("error" in fetched || !fetched.viewer) state = { status: "guest" };
  else state = { status: "member", viewer: fetched.viewer };

  return <DiscussionViewerContext value={{ state, reload }}>{children}</DiscussionViewerContext>;
}

export function useDiscussionViewer() {
  const value = use(DiscussionViewerContext);
  if (!value) throw new Error("useDiscussionViewer harus dipakai di dalam DiscussionViewerProvider.");
  return value;
}

function memberOf(state: DiscussionViewerState) {
  return state.status === "member" ? state.viewer : null;
}

/** Suara terkini dan tanda "sudah memberi suara" milik viewer di atas thread statis. */
function useViewerRoots(roots: DiscussionRoot[], viewer: DiscussionViewer | null) {
  return useMemo(() => {
    if (!viewer) return roots;
    const voted = new Set(viewer.votedIds);
    const apply = <T extends { id: number; voteCount: number; viewerVoted: boolean }>(entry: T): T =>
      entry.id in viewer.voteCounts
        ? { ...entry, voteCount: viewer.voteCounts[entry.id], viewerVoted: voted.has(entry.id) }
        : entry;
    return roots.map((root) => ({ ...apply(root), replies: root.replies.map(apply) }));
  }, [roots, viewer]);
}

/** Seluruh thread pada satu target (halaman soal, kata, pola). */
export function ViewerDiscussionThreads({
  roots,
  reportEnabled,
  emptyText,
}: {
  roots: DiscussionRoot[];
  reportEnabled: boolean;
  emptyText?: string;
}) {
  const router = useRouter();
  const viewer = memberOf(useDiscussionViewer().state);
  const shown = useViewerRoots(roots, viewer);

  return (
    <DiscussionThread
      roots={shown}
      currentUserId={viewer?.viewerId ?? null}
      postingSuspended={viewer?.postingSuspended ?? false}
      // Aksi tulisnya sudah membatalkan cache halaman ini; data viewer ikut
      // dimuat ulang begitu daftar entrinya berubah.
      onChanged={() => router.refresh()}
      showPermalink
      reportEnabled={reportEnabled}
      emptyText={emptyText}
    />
  );
}

/** Satu thread di halaman permalink-nya. */
export function ViewerPermalinkThread({
  root,
  reportEnabled,
}: {
  root: DiscussionRoot;
  reportEnabled: boolean;
}) {
  const router = useRouter();
  const viewer = memberOf(useDiscussionViewer().state);
  const [shown] = useViewerRoots([root], viewer);

  return (
    <DiscussionRootCard
      root={shown}
      currentUserId={viewer?.viewerId ?? null}
      postingSuspended={viewer?.postingSuspended ?? false}
      onChanged={() => router.refresh()}
      showPermalink={false}
      reportEnabled={reportEnabled}
    />
  );
}

function ViewerSkeleton({ label }: { label: string }) {
  return (
    <div
      aria-busy="true"
      aria-label={label}
      className="h-14 animate-pulse rounded-lg border-2 border-dashed border-neo-ink/30 bg-neo-paper/50"
    />
  );
}

/**
 * Catatan pribadi viewer pada target ini beserta form catatan baru. Taruh di
 * sisi `member` dari `SignedInSwitch`: tamu tidak melihat apa pun dari sini.
 */
export function ViewerOwnNotes({
  target,
  placeholder,
  allowNew = true,
}: {
  target: CommentTarget;
  placeholder: string;
  /** False bila target tidak lagi menerima tulisan (kata yang dipensiunkan). */
  allowNew?: boolean;
}) {
  const router = useRouter();
  const { state, reload } = useDiscussionViewer();

  if (state.status === "pending") return <ViewerSkeleton label="Memuat catatanmu" />;
  if (state.status === "guest") return null;

  const { notes, postingSuspended } = state.viewer;
  // Catatan pribadi datang dari data viewer; catatan yang dibagikan juga
  // mengubah thread di halaman.
  const changed = () => {
    reload();
    router.refresh();
  };

  return (
    <>
      {notes.map((note) => (
        <CommentItem
          key={note.id}
          comment={note}
          canShare
          postingSuspended={postingSuspended}
          onChanged={changed}
        />
      ))}
      {allowNew ? (
        <QuestionCommentForm target={target} placeholder={placeholder} onSaved={changed} />
      ) : null}
    </>
  );
}

/** Form tulis langsung ke diskusi publik. Taruh di sisi `member` dari `SignedInSwitch`. */
export function ViewerDiscussionComposer({
  target,
  placeholder,
}: {
  target: CommentTarget;
  placeholder: string;
}) {
  const { state } = useDiscussionViewer();

  if (state.status === "pending") return <ViewerSkeleton label="Memuat form diskusi" />;
  if (state.status === "guest") return null;

  return (
    <DiscussionComposer
      target={target}
      placeholder={placeholder}
      postingSuspended={state.viewer.postingSuspended}
    />
  );
}
