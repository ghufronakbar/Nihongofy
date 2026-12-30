import { NextRequest } from "next/server";
import { getRedirectUrl, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Matcher Proxy ditulis literal (dibaca statis saat build) sehingga tidak bisa
// diturunkan dari PROTECTED_ROUTES/PROTECTED_PREFIXES. Test ini mencegah keduanya
// bergeser: route terlindungi yang lupa masuk matcher kehilangan redirect
// `?next=`, sedangkan halaman publik yang ikut masuk matcher kembali memakan
// invocation Vercel di setiap kunjungan.

const mocks = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@/lib/session", () => ({ getSession: mocks.getSession }));

const { config, proxy, PROTECTED_PREFIXES, PROTECTED_ROUTES } = await import("./proxy");

function matches(url: string) {
  return unstable_doesMiddlewareMatch({ config, url });
}

function protectedByLists(pathname: string) {
  return PROTECTED_ROUTES.includes(pathname) || PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

// Halaman publik dan aset yang tidak boleh lagi melewati Proxy.
const PUBLIC_PATHS = [
  "/",
  "/login",
  "/register",
  "/gentsuki",
  "/gentsuki/bab/1",
  "/gentsuki/bab/24/soal",
  "/gentsuki/bab/3/flashcard",
  "/gentsuki/mock-test/1",
  "/privacy",
  "/bunpou",
  "/bunpou/te-iru",
  "/bunpou/discussion",
  "/test-package",
  "/test-package/abc123",
  "/test-package/abc123/questions",
  "/article",
  "/article/cara-belajar",
  "/discussion/question/q1",
  "/kana/hiragana",
  "/kotoba",
  "/mini-games/kotoba-clash",
  "/mini-games/kotoba-clash/room/ABCD",
  "/flashcard",
  "/flashcard/try/n5-core",
  "/flashcard/discussion/v1",
  // Hanya prefix `/flashcard/deck/` yang dilindungi, bukan path persisnya.
  "/flashcard/deck",
  "/community",
  "/u/someone",
  "/post/p1",
  "/conversation",
  "/speaking",
  "/result/guest",
  "/sitemap.xml",
  "/robots.txt",
  "/oauth/authorize",
  "/oauth/token",
  "/.well-known/oauth-protected-resource/api/mcp",
  "/favicon.ico",
  "/_next/static/chunks/main.js",
  "/_next/image",
];

const PROTECTED_SAMPLES = [
  ...PROTECTED_ROUTES,
  ...PROTECTED_PREFIXES.flatMap((prefix) => [`${prefix}x`, `${prefix}x/y`]),
];

describe("proxy matcher", () => {
  it.each(PROTECTED_SAMPLES)("menjalankan Proxy di route terlindungi %s", (path) => {
    expect(matches(path)).toBe(true);
  });

  it.each(PUBLIC_PATHS)("tidak menjalankan Proxy di %s", (path) => {
    expect(protectedByLists(path)).toBe(false);
    expect(matches(path)).toBe(false);
  });
});

describe("proxy handler", () => {
  beforeEach(() => {
    mocks.getSession.mockReset();
  });

  it("mengalihkan tamu ke /login dengan path dan query asal", async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await proxy(new NextRequest("https://example.test/flashcard/deck/n5/study?mode=review"));
    const redirect = new URL(getRedirectUrl(response)!);
    expect(redirect.pathname).toBe("/login");
    expect(redirect.searchParams.get("next")).toBe("/flashcard/deck/n5/study?mode=review");
  });

  it("meneruskan user yang punya sesi", async () => {
    mocks.getSession.mockResolvedValue({ userId: "u1" });
    const response = await proxy(new NextRequest("https://example.test/dashboard"));
    expect(getRedirectUrl(response)).toBeNull();
  });

  // Penanda login untuk tampilan halaman publik statis (src/lib/session-hint.ts).
  function withCookie(path: string, cookie?: string) {
    return new NextRequest(`https://example.test${path}`, cookie ? { headers: { cookie } } : undefined);
  }

  it("menghapus penanda login basi saat tamu dialihkan ke /login", async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await proxy(withCookie("/dashboard", "signed_in=1"));
    expect(getRedirectUrl(response)).not.toBeNull();
    const cleared = response.cookies.get("signed_in");
    expect(cleared?.value).toBe("");
    expect(cleared?.expires && new Date(cleared.expires).getTime()).toBeLessThanOrEqual(Date.now());
  });

  it("tidak menyentuh cookie tamu yang memang tanpa penanda", async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await proxy(withCookie("/dashboard"));
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("memasang penanda untuk sesi lama yang belum memilikinya", async () => {
    mocks.getSession.mockResolvedValue({ userId: 1 });
    const response = await proxy(withCookie("/dashboard"));
    const hint = response.cookies.get("signed_in");
    expect(hint).toMatchObject({ value: "1", httpOnly: false, path: "/", sameSite: "lax", secure: true });
    expect(hint?.maxAge).toBeGreaterThan(0);
  });

  it("tidak menulis ulang penanda yang sudah ada", async () => {
    mocks.getSession.mockResolvedValue({ userId: 1 });
    const response = await proxy(withCookie("/dashboard", "signed_in=1"));
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it.each([
    "/api/ping",
    "/api/cron/auth-cleanup",
    "/api/auth/google/start",
    "/api/mini-games/kotoba-clash/ws",
    "/api/mini-games/kana-word-race/ws",
    "/api/internal/kotoba-clash-probe",
    "/api/dictionary/lookup",
    "/api/mcp",
  ])("tidak meminta sesi untuk API publik %s", async (path) => {
    const response = await proxy(new NextRequest(`https://example.test${path}`));
    expect(getRedirectUrl(response)).toBeNull();
    expect(mocks.getSession).not.toHaveBeenCalled();
  });
});
