"use client";

import { createContext, use, useEffect, useState } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { Loader2 } from "lucide-react";
import { QuestionNavList, type NavMondaiItem } from "@/components/question-nav";
import { readingModeHref } from "@/features/test-package/reading-mode";
import { cn } from "@/lib/utils";

/**
 * Pathname mondai tujuan yang sedang dimuat, atau null. Diisi saat tautan mode
 * baca diklik dan otomatis basi begitu URL berpindah, jadi sorotan Daftar
 * Mondai langsung pindah dan isi lama diredupkan selama halaman baru belum
 * tiba (koneksi lambat atau mondai belum ter-prefetch).
 *
 * Sengaja tidak memakai `loading.tsx`: batas Suspense-nya membuat redirect dan
 * 404 untuk id mondai yang tidak valid terkirim dengan status 200.
 */
const PendingMondaiContext = createContext<string | null>(null);

export function ReadingModeNavigation({
  testPackageId,
  children,
}: {
  testPackageId: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [pending, setPending] = useState<{ to: string; from: string } | null>(null);
  // URL sudah berpindah (navigasi selesai, atau tombol back/forward): buang
  // supaya tidak hidup lagi saat kembali ke halaman asal.
  if (pending !== null && pending.from !== pathname) setPending(null);
  const pendingPath = pending !== null && pending.from === pathname ? pending.to : null;
  const basePath = readingModeHref(testPackageId);

  return (
    <PendingMondaiContext value={pendingPath}>
      <div
        className="contents"
        onClickCapture={(event) => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return;
          }
          const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
          if (!(anchor instanceof HTMLAnchorElement) || (anchor.target && anchor.target !== "_self")) {
            return;
          }
          const url = new URL(anchor.href);
          if (url.origin !== window.location.origin || url.pathname === pathname) return;
          if (url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/mondai/`)) return;
          setPending({ to: url.pathname, from: pathname });
        }}
      >
        {children}
      </div>
    </PendingMondaiContext>
  );
}

/**
 * Daftar mondai mode baca. Hidup di layout `/test-package/[id]/questions` yang
 * tidak dipasang ulang saat pindah mondai (jadi posisi scroll sidebar tetap),
 * sehingga mondai aktif dibaca dari URL, bukan dari prop halaman; selama
 * navigasi berjalan, mondai tujuan yang disorot.
 *
 * Tautannya `prefetch={true}`. Prefetch bawaan (`auto`) tidak mengambil apa pun
 * untuk halaman mondai: router sudah mengenal pola route-nya dari halaman yang
 * sedang dibuka dan memperlakukannya seperti route dinamis tanpa `loading.tsx`
 * (diamati di build produksi, Next 16.3.5). Prefetch penuh mengambil isi
 * mondai dari cache prerender (`.rsc`) di CDN, jadi tidak memakan CPU function.
 */
export function ReadingModeNavList({
  testPackageId,
  items,
}: {
  testPackageId: number;
  items: NavMondaiItem[];
}) {
  const { mondaiId } = useParams<{ mondaiId?: string }>();
  const pendingPath = use(PendingMondaiContext);
  const pendingMatch = pendingPath?.match(/\/mondai\/(\d+)$/);
  const requested = pendingPath !== null ? Number(pendingMatch?.[1]) : Number(mondaiId);
  // Tanpa segmen mondai (halaman paket) yang tampil mondai pertama.
  const activeId = items.some((item) => item.id === requested) ? requested : items[0].id;

  return (
    <QuestionNavList
      items={items}
      activeId={activeId}
      buildHref={(itemId) => readingModeHref(testPackageId, itemId)}
      prefetch
    />
  );
}

/**
 * Wadah isi mondai. Selama navigasi ke mondai lain belum selesai, isi lama
 * diredupkan dan label "Memuat mondai" muncul di atasnya. Keduanya baru terlihat
 * bila navigasi lebih lama dari ±150 ms, jadi perpindahan dari prefetch tidak
 * berkedip.
 */
export function ReadingModeContent({ children }: { children: React.ReactNode }) {
  const pending = use(PendingMondaiContext) !== null;

  return (
    <div className="min-w-0 flex-1" aria-busy={pending || undefined}>
      <div aria-hidden className="pointer-events-none sticky top-24 z-20 flex h-0 justify-center">
        <span
          className={cn(
            "mt-4 inline-flex items-center gap-2 rounded-md border-2 border-neo-ink bg-white px-3 py-1.5 font-mono text-xs font-black text-neo-ink shadow-neo-sm transition-opacity duration-150",
            pending ? "opacity-100 delay-150" : "opacity-0",
          )}
        >
          <Loader2 className={cn("size-3.5", pending && "animate-spin")} />
          Memuat mondai…
        </span>
      </div>
      <div
        className={cn(
          "transition-opacity duration-200",
          pending && "pointer-events-none opacity-40 delay-150",
        )}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Prefetch semua mondai paket saat browser senggang, hanya di layar lebar.
 * <Link> hanya mem-prefetch tautan yang terlihat, sedangkan mondai bagian bawah
 * (choukai) tersembunyi di area scroll sidebar. Halaman per mondai statis (ISR)
 * jadi dilayani dari cache CDN. Di layar kecil daftar mondai ada di sheet dan
 * ter-prefetch begitu sheet dibuka, jadi kuota data tidak dihabiskan di muka;
 * mode hemat data juga dihormati.
 */
export function ReadingModePrefetch({
  testPackageId,
  mondaiIds,
}: {
  testPackageId: number;
  mondaiIds: number[];
}) {
  const router = useRouter();

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;
    if (!window.matchMedia("(min-width: 1024px)").matches) return;

    const prefetchAll = () => {
      for (const mondaiId of mondaiIds) {
        // Penuh, sama seperti tautannya (lihat ReadingModeNavList).
        router.prefetch(readingModeHref(testPackageId, mondaiId), { kind: PrefetchKind.FULL });
      }
    };
    if (typeof window.requestIdleCallback === "function") {
      const handle = window.requestIdleCallback(prefetchAll, { timeout: 4000 });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = window.setTimeout(prefetchAll, 2000);
    return () => window.clearTimeout(timer);
  }, [router, testPackageId, mondaiIds]);

  return null;
}
