import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BUNPOU_REVALIDATE_SECONDS } from "@/constants/cache-key";

// Satu pengunjung layar lebar mem-prefetch semua mondai paket, jadi umur pendek
// merender ulang ±18 halaman sekaligus. Mode baca juga membaca tautan pola
// (`getCachedTestPackageBunpouPoints`), dan Next memakai nilai terkecil, sehingga
// umurnya harus sama dengan cache bunpou.
describe("umur cache mode baca", () => {
  it.each([
    "src/app/(public)/test-package/[id]/questions/page.tsx",
    "src/app/(public)/test-package/[id]/questions/mondai/[mondaiId]/page.tsx",
  ])("%s memakai umur 7 hari", (path) => {
    const source = readFileSync(resolve(process.cwd(), path), "utf8");
    const value = source.match(/^export const revalidate = (\d+);$/m)?.[1];
    expect(Number(value)).toBe(BUNPOU_REVALIDATE_SECONDS);
  });
});
