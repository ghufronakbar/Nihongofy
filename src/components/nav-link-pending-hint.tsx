"use client";

import { useLinkStatus } from "next/link";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Tanda kecil di dalam <Link> bahwa klik sudah diterima saat navigasi masih
// menunggu server (tujuan belum ter-prefetch, misalnya di koneksi lambat).
// Selalu dirender dengan ukuran tetap supaya tidak menggeser layout; baru
// terlihat bila navigasi lebih lama dari ±150 ms.
export function NavLinkPendingHint({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <Loader2
      aria-hidden
      className={cn(
        "size-3 shrink-0 transition-opacity duration-150",
        pending ? "animate-spin opacity-100 delay-150" : "opacity-0",
        className,
      )}
    />
  );
}
