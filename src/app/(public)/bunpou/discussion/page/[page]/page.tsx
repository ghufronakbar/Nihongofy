import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BunpouDiscussionIndex, bunpouDiscussionIndexMetadata } from "@/features/question-comment/components/bunpou-discussion-index";

type Props = { params: Promise<{ page: string }> };

// Tujuan rewrite `/bunpou/discussion?page=<n>` (next.config.ts): satu halaman statis per nomor halaman.
export const revalidate = 600;

export function generateStaticParams() {
  return [];
}

async function pageNumber(params: Props["params"]) {
  const page = Number((await params).page);
  return Number.isInteger(page) && page > 0 ? page : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return bunpouDiscussionIndexMetadata((await pageNumber(params)) ?? 1);
}

export default async function BunpouDiscussionIndexNumberedPage({ params }: Props) {
  const page = await pageNumber(params);
  if (page === null) notFound();
  return <BunpouDiscussionIndex currentPage={page} />;
}
