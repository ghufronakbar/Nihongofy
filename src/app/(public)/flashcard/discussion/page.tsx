import type { Metadata } from "next";
import { VocabDiscussionIndex, vocabDiscussionIndexMetadata } from "@/features/question-comment/components/vocab-discussion-index";

// Statis (ISR), dirender ulang paling lama tiap 10 menit karena daftar ini
// diurutkan menurut aktivitas terbaru. `?page=<n>` di-rewrite ke ./page/[page]
// (next.config.ts).
export const revalidate = 600;

export function generateMetadata(): Metadata {
  return vocabDiscussionIndexMetadata(1);
}

export default function FlashcardDiscussionIndexPage() {
  return <VocabDiscussionIndex currentPage={1} />;
}
