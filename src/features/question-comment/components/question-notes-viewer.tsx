"use client";

import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useSignedInHint } from "@/hooks/use-signed-in-hint";
import { syncSessionHint } from "@/lib/session-hint";
import { getQuestionNotesViewerAction, type QuestionNotesViewer } from "../actions";
import { CommentItem } from "./comment-item";
import { QuestionCommentForm } from "./question-comment-form";

// Mode baca paket soal dirender statis per mondai untuk semua pengunjung. Catatan
// Belajar milik viewer untuk soal-soal di mondai itu diminta dari browser lewat
// satu Server Action, hanya bila ada penanda login; tamu dan crawler tidak
// memanggil server. Form catatan tetap ada di HTML statis seperti sebelumnya
// (tamu yang mengirim diarahkan ke halaman masuk oleh action-nya).

type QuestionNotesState =
  | { status: "pending" }
  | { status: "guest" }
  | { status: "member"; viewer: QuestionNotesViewer };

type QuestionNotesContextValue = { state: QuestionNotesState; reload: () => void };

const QuestionNotesContext = createContext<QuestionNotesContextValue | null>(null);

type Fetched = { key: string } & ({ viewer: QuestionNotesViewer | null } | { error: true });

export function QuestionNotesViewerProvider({
  questionIds,
  children,
}: {
  /** Soal-soal yang tampil di halaman ini. */
  questionIds: number[];
  children: ReactNode;
}) {
  const signedIn = useSignedInHint();
  const [version, setVersion] = useState(0);
  const [fetched, setFetched] = useState<Fetched | null>(null);
  const reload = useCallback(() => setVersion((current) => current + 1), []);
  const key = questionIds.join(",");

  useEffect(() => {
    if (!signedIn || key === "") return;
    let cancelled = false;
    const ids = key.split(",").map(Number);
    getQuestionNotesViewerAction({ questionIds: ids }).then(
      (viewer) => {
        if (cancelled) return;
        // Penanda basi: action sudah menghapus cookie-nya, samakan atribut <html>.
        if (!viewer) syncSessionHint();
        setFetched({ key, viewer });
      },
      () => {
        if (cancelled) return;
        toast.error("Catatan Belajar-mu gagal dimuat. Muat ulang halaman untuk mencoba lagi.");
        setFetched({ key, error: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [signedIn, key, version]);

  let state: QuestionNotesState;
  if (signedIn === null) state = { status: "pending" };
  else if (!signedIn) state = { status: "guest" };
  // Hasil lama untuk mondai yang sama tetap dipakai selama memuat ulang.
  else if (!fetched || fetched.key !== key) state = { status: "pending" };
  else if ("error" in fetched || !fetched.viewer) state = { status: "guest" };
  else state = { status: "member", viewer: fetched.viewer };

  return <QuestionNotesContext value={{ state, reload }}>{children}</QuestionNotesContext>;
}

function useQuestionNotes() {
  const value = use(QuestionNotesContext);
  if (!value) throw new Error("useQuestionNotes harus dipakai di dalam QuestionNotesViewerProvider.");
  return value;
}

/** Catatan Belajar viewer pada satu soal beserta form catatan baru. */
export function ViewerQuestionNotes({
  questionId,
  canShare,
}: {
  questionId: number;
  /** Flag diskusi soal: tanpa itu catatan tidak bisa dibagikan. */
  canShare: boolean;
}) {
  const { state, reload } = useQuestionNotes();
  const viewer = state.status === "member" ? state.viewer : null;
  const notes = viewer?.notes[questionId] ?? [];

  return (
    <div className="mt-2 flex flex-col gap-3">
      {notes.length > 0 && (
        <div className="flex flex-col gap-3">
          <span className="font-mono text-xs font-black uppercase text-foreground/70">
            Catatan Belajar ({notes.length})
          </span>
          {notes.map((note) => (
            <CommentItem
              key={note.id}
              comment={note}
              canShare={canShare}
              postingSuspended={viewer?.postingSuspended ?? false}
              onChanged={reload}
            />
          ))}
        </div>
      )}
      <QuestionCommentForm target={{ type: "question", questionId }} onSaved={reload} />
    </div>
  );
}
