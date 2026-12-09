"use client";

import { useDiscussionViewer } from "@/features/question-comment/components/discussion-viewer";
import { FLASHCARD_DEFAULT_DISPLAY } from "../schemas";
import type { VocabCardContent } from "../types";
import { VocabCardView } from "./vocab-card-view";

/**
 * Kartu di halaman diskusi kata, yang dirender statis untuk semua pengunjung.
 * Ukuran teks dan furigana mengikuti pengaturan flashcard user login begitu data
 * viewer-nya tiba; sebelum itu (dan untuk tamu) memakai tampilan bawaan.
 */
export function VocabDiscussionCard({ content }: { content: VocabCardContent }) {
  const { state } = useDiscussionViewer();
  const display =
    (state.status === "member" ? state.viewer.flashcardDisplay : null) ?? FLASHCARD_DEFAULT_DISPLAY;

  return (
    <VocabCardView
      content={content}
      revealed
      isNew={false}
      textScale={display.textScale}
      furiganaVisible={display.showFuriganaOnBack}
    />
  );
}
