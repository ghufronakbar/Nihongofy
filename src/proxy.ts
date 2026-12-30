import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import {
  SESSION_HINT_COOKIE_NAME,
  SESSION_HINT_COOKIE_OPTIONS,
  SESSION_HINT_MAX_AGE_SECONDS,
} from "@/lib/session-hint";

// Optimistic check only. Every protected layout and Server Action still verifies
// the session because Proxy must not be the only authorization boundary.
//
// `/flashcard` dan `/flashcard/try/*` sengaja publik: guest boleh mencoba deck
// bawaan tanpa akun (progres tidak disimpan). Yang dilindungi hanya halaman
// milik user: /flashcard/deck/*, /flashcard/add, /flashcard/settings,
// /flashcard/stats.
//
// `/conversation/*` juga sengaja tidak di sini: halamannya boleh dibuka tanpa
// akun supaya guest melihat penjelasan dan CTA masuk, bukan langsung dilempar
// ke /login. Aksesnya tetap hanya untuk user login — dijaga di halaman dan di
// Server Action, bukan oleh proxy.
//
// `/admin/*` sengaja TIDAK terdaftar di sini. Proxy tidak membaca database, jadi
// ia hanya bisa membedakan "ada session" dan "tidak ada" — dan itu justru
// membocorkan keberadaan area admin: guest akan dilempar ke /login (bukti route
// itu ada dan dilindungi) sementara user biasa mendapat 404. `requireAdmin()` di
// layout memberi 404 yang sama untuk guest maupun non-admin.
export const PROTECTED_ROUTES = [
  "/analytics",
  "/dashboard",
  "/flashcard/add",
  "/flashcard/settings",
  "/flashcard/stats",
  "/history",
  "/profile",
  "/progress",
];

export const PROTECTED_PREFIXES = [
  "/analytics/",
  "/api/",
  "/dashboard/",
  "/flashcard/add/",
  "/flashcard/deck/",
  "/history/",
  "/profile/",
  "/progress/",
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (
    pathname === "/api/ping" ||
    // Probe operator memiliki guard secret/Origin/expiry sendiri, bukan session user.
    pathname === "/api/internal/kotoba-clash-probe" ||
    // Guest game auth, Origin, membership and capacity are verified by this exact handler.
    pathname === "/api/mini-games/kotoba-clash/ws" ||
    pathname === "/api/mini-games/kana-word-race/ws" ||
    // Kamus seleksi dipakai guest di halaman publik; flag, zod, dan limiter
    // per IP dijalankan handler-nya sendiri.
    pathname === "/api/dictionary/lookup" ||
    // MCP artikel memakai token OAuth sendiri dan harus menjawab 401, bukan redirect.
    pathname === "/api/mcp" ||
    pathname.startsWith("/api/cron/") ||
    pathname.startsWith("/api/auth/google/")
  ) {
    return NextResponse.next();
  }

  const isProtectedRoute =
    PROTECTED_ROUTES.includes(pathname) ||
    PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (!isProtectedRoute) {
    return NextResponse.next();
  }

  const session = await getSession();

  // Penanda login untuk tampilan halaman publik (src/lib/session-hint.ts):
  // dihapus bila sesinya sudah tidak berlaku, dipasang untuk sesi yang dibuat
  // sebelum penanda ini ada.
  const hasHint = request.cookies.get(SESSION_HINT_COOKIE_NAME)?.value === "1";

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    const response = NextResponse.redirect(loginUrl);
    if (hasHint) response.cookies.delete(SESSION_HINT_COOKIE_NAME);
    return response;
  }

  const response = NextResponse.next();
  if (!hasHint) {
    response.cookies.set(SESSION_HINT_COOKIE_NAME, "1", {
      ...SESSION_HINT_COOKIE_OPTIONS,
      maxAge: SESSION_HINT_MAX_AGE_SECONDS,
    });
  }
  return response;
}

// Matcher sengaja hanya mencakup route terlindungi. Di Vercel, Proxy berjalan
// sebagai Function (runtime Node.js), jadi setiap path yang cocok memakan satu
// invocation dan Active CPU, termasuk prefetch RSC dan POST Server Action di
// path itu. Matcher lama yang mencakup semua halaman ikut menghabiskan kuota
// Hobby (team di-pause 8 Desember 2026). Halaman publik tidak butuh Proxy.
//
// Nilai matcher harus literal (dibaca statis saat build), jadi tidak bisa
// diturunkan dari PROTECTED_ROUTES/PROTECTED_PREFIXES. src/proxy.test.ts
// menjaga keduanya tetap sinkron: tambah route terlindungi di sana DAN di sini.
export const config = {
  matcher: [
    "/analytics/:path*",
    "/api/:path*",
    "/dashboard/:path*",
    "/flashcard/add/:path*",
    "/flashcard/deck/:path+",
    "/flashcard/settings",
    "/flashcard/stats",
    "/history/:path*",
    "/profile/:path*",
    "/progress/:path*",
  ],
};
