"use client";

import { useRouter } from "next/navigation";
import type { DiscussionRoot } from "../queries";
import { DiscussionThread } from "./discussion-thread";

// Thread di halaman yang dirender per request dengan sesi (permalink postingan).
// Halaman diskusi statis memakai `ViewerDiscussionThreads` (discussion-viewer.tsx).
export function DiscussionPageThreads({
  roots,
  currentUserId,
  postingSuspended = false,
  reportEnabled,
  emptyText,
  archived = false,
  variant,
}: {
  roots: DiscussionRoot[];
  currentUserId: number | null;
  postingSuspended?: boolean;
  reportEnabled: boolean;
  emptyText?: string;
  archived?: boolean;
  variant?: "card" | "feed";
}) {
  const router = useRouter();

  return (
    <DiscussionThread
      roots={roots}
      currentUserId={currentUserId}
      postingSuspended={postingSuspended}
      onChanged={() => router.refresh()}
      showPermalink
      reportEnabled={reportEnabled}
      emptyText={emptyText}
      archived={archived}
      variant={variant}
    />
  );
}
