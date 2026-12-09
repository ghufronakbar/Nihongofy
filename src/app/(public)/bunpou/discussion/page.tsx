import type { Metadata } from "next";
import { BunpouDiscussionIndex, bunpouDiscussionIndexMetadata } from "@/features/question-comment/components/bunpou-discussion-index";

// Statis (ISR), dirender ulang paling lama tiap 10 menit karena daftar ini
// diurutkan menurut aktivitas terbaru. `?page=<n>` di-rewrite ke ./page/[page]
// (next.config.ts).
export const revalidate = 600;

export function generateMetadata(): Metadata {
  return bunpouDiscussionIndexMetadata(1);
}

export default function BunpouDiscussionIndexPage() {
  return <BunpouDiscussionIndex currentPage={1} />;
}
