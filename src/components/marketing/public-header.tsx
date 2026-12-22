"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useLayoutEffect, useState } from "react";
import { LayoutDashboard, LogIn, Menu } from "lucide-react";
import { BrandMark } from "@/components/marketing/brand-mark";
import { PageContainer } from "@/components/marketing/page-container";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { FeatureFlags, FeatureName } from "@/constants";
import { syncSessionHint } from "@/lib/session-hint";
import { cn } from "@/lib/utils";

const NAV_ITEMS: { label: string; href: string; feature?: FeatureName }[] = [
  { label: "Beranda", href: "/" },
  { label: "Kana", href: "/kana/hiragana", feature: "kana" },
  { label: "Kotoba", href: "/kotoba", feature: "kotoba" },
  { label: "Flashcard", href: "/flashcard", feature: "flashcard" },
  { label: "Bunpou", href: "/bunpou", feature: "bunpou" },
  { label: "Latihan Cepat", href: "/exercises", feature: "practice" },
  { label: "JLPT Meter", href: "/jlpt-meter" },
  { label: "Mock JLPT", href: "/test-package", feature: "testPackage" },
  { label: "Gentsuki", href: "/gentsuki" },
  { label: "Mini Games", href: "/mini-games", feature: "miniGames" },
  { label: "Artikel", href: "/article", feature: "article" },
  { label: "Diskusi", href: "/discussion", feature: "questionDiscussion" },
  { label: "Komunitas", href: "/community", feature: "community" },
  { label: "Percakapan", href: "/conversation", feature: "conversation" },
  { label: "Bicara", href: "/speaking", feature: "speaking" },
];

function isActivePath(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href.startsWith("/#")) return false;
  return pathname.startsWith(href.split("#")[0]);
}

function getLoginHref(pathname: string, searchParams?: URLSearchParams | null) {
  const search = searchParams?.toString();
  const currentPath = search ? `${pathname}?${search}` : pathname;
  if (!currentPath || currentPath === "/login" || currentPath === "/register") {
    return "/login";
  }
  return {
    pathname: "/login",
    query: { next: currentPath },
  };
}

// Halaman publik dirender statis, jadi server tidak tahu status login. Kedua
// versi tombol selalu dirender; varian `signed-in:` (lihat globals.css dan
// src/lib/session-hint.ts) menampilkan yang sesuai sebelum paint.
function HeaderAuthLinkView({
  variant,
  loginHref,
  onItemClick,
}: {
  variant: "desktop" | "mobile";
  loginHref: string | { pathname: string; query: { next: string } };
  onItemClick?: () => void;
}) {
  if (variant === "mobile") {
    return (
      <>
        <Link
          href="/dashboard"
          onClick={onItemClick}
          className="neo-button mt-3 hidden bg-neo-blue py-3 signed-in:inline-flex"
        >
          <LayoutDashboard />
          Buka dashboard
        </Link>
        <Link
          href={loginHref}
          prefetch={false}
          onClick={onItemClick}
          className="neo-button mt-3 bg-neo-blue py-3 signed-in:hidden"
        >
          <LogIn />
          Masuk ke akun
        </Link>
      </>
    );
  }

  return (
    <>
      <Link
        href="/dashboard"
        className="neo-button hidden min-h-10 bg-neo-green px-4 py-2 signed-in:inline-flex"
      >
        <LayoutDashboard />
        Dashboard
      </Link>
      <Link
        href={loginHref}
        prefetch={false}
        className="neo-button min-h-10 bg-white px-4 py-2 signed-in:hidden"
      >
        <LogIn />
        Masuk
      </Link>
    </>
  );
}

function HeaderAuthLinkWithParams({
  variant,
  onItemClick,
}: {
  variant: "desktop" | "mobile";
  onItemClick?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const loginHref = getLoginHref(pathname, searchParams);

  return (
    <HeaderAuthLinkView
      variant={variant}
      loginHref={loginHref}
      onItemClick={onItemClick}
    />
  );
}

function HeaderAuthLink({
  variant,
  onItemClick,
}: {
  variant: "desktop" | "mobile";
  onItemClick?: () => void;
}) {
  const pathname = usePathname();
  const fallbackHref = getLoginHref(pathname);

  return (
    <Suspense
      fallback={
        <HeaderAuthLinkView
          variant={variant}
          loginHref={fallbackHref}
          onItemClick={onItemClick}
        />
      }
    >
      <HeaderAuthLinkWithParams
        variant={variant}
        onItemClick={onItemClick}
      />
    </Suspense>
  );
}

export function PublicHeader({ features }: { features: FeatureFlags }) {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  // Root layout tidak dirender ulang saat navigasi client (mis. kembali dari
  // /login atau setelah logout), jadi atribut login di <html> disinkronkan di
  // sini sebelum paint.
  useLayoutEffect(() => {
    syncSessionHint();
  }, [pathname]);
  // Menu hanya memuat modul yang aktif, supaya nav tidak menjanjikan halaman
  // yang di-notFound() oleh route-nya.
  const navItems = NAV_ITEMS.filter((item) => !item.feature || features[item.feature]);

  return (
    <header className="sticky top-0 z-40 border-b-[3px] border-neo-ink bg-background/95 backdrop-blur-sm">
      <PageContainer className="flex h-[76px] items-center justify-between gap-6">
        <BrandMark />

        <nav className="hidden min-w-0 flex-1 items-center gap-4 overflow-x-auto whitespace-nowrap lg:flex" aria-label="Navigasi utama">
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              aria-current={isActivePath(pathname, item.href) ? "page" : undefined}
              className={cn(
                "relative shrink-0 py-2 text-sm font-extrabold text-neo-ink transition-transform hover:-translate-y-0.5",
                "after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:origin-left after:scale-x-0 after:bg-neo-blue after:transition-transform hover:after:scale-x-100",
                isActivePath(pathname, item.href) && "after:scale-x-100",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <HeaderAuthLink variant="desktop" />
        </div>

        <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
          <SheetTrigger
            render={
              <button
                type="button"
                className="neo-button min-h-10 px-3 py-2 lg:hidden"
                aria-label="Buka navigasi"
              />
            }
          >
            <Menu className="size-5" aria-hidden="true" />
          </SheetTrigger>
          <SheetContent
            side="right"
            className="w-[min(88vw,22rem)] border-l-[3px] border-neo-ink bg-background p-0 shadow-[-7px_0_0_0_#111]"
          >
            <SheetHeader className="border-b-[3px] border-neo-ink p-5 pr-14 text-left">
              <SheetTitle className="text-xl font-extrabold">Menu belajar</SheetTitle>
              <SheetDescription className="text-foreground/70">
                Pilih jalur belajar atau lanjutkan latihanmu.
              </SheetDescription>
            </SheetHeader>
            {/* Panel setinggi layar: nav harus scroll sendiri, kalau tidak tombol
                masuk di paling bawah terpotong di layar pendek. */}
            <nav
              className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-5 pb-8"
              aria-label="Navigasi mobile"
            >
              {navItems.map((item, index) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={cn(
                    "neo-surface neo-interactive flex items-center justify-between px-4 py-3 font-extrabold",
                    index === 1 && "bg-neo-yellow",
                    index === 2 && "bg-neo-coral",
                    index === 3 && "bg-neo-blue",
                    index === 4 && "bg-neo-green",
                  )}
                >
                  {item.label}
                </Link>
              ))}
              <HeaderAuthLink
                variant="mobile"
                onItemClick={() => setIsMobileMenuOpen(false)}
              />
            </nav>
          </SheetContent>
        </Sheet>
      </PageContainer>
    </header>
  );
}
