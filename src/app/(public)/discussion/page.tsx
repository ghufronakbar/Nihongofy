import type { Metadata } from "next";
import { QuestionDiscussionIndex, questionDiscussionIndexMetadata } from "@/features/question-comment/components/question-discussion-index";

// Statis (ISR), dirender ulang paling lama tiap 10 menit karena daftar ini
// diurutkan menurut aktivitas terbaru. `?page=<n>` di-rewrite ke ./page/[page]
// (next.config.ts).
export const revalidate = 600;

export function generateMetadata(): Metadata {
  return questionDiscussionIndexMetadata(1);
}

export default function DiscussionIndexPage() {
  return <QuestionDiscussionIndex currentPage={1} />;
}
