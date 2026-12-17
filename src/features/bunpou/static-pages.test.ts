import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BUNPOU_REVALIDATE_SECONDS } from "@/constants/cache-key";

// `export const revalidate` wajib literal supaya terbaca saat build, jadi tidak
// bisa mengimpor konstanta. Next memakai nilai terkecil dari layout, halaman, dan
// `unstable_cache`: satu saja lebih kecil, ±800 halaman bunpou kembali dirender
// ulang sesering itu dan menghabiskan kuota Fluid Active CPU.
describe("umur cache halaman bunpou", () => {
  it.each([
    "src/app/(public)/layout.tsx",
    "src/app/(public)/bunpou/[key]/page.tsx",
  ])("%s memakai BUNPOU_REVALIDATE_SECONDS", (path) => {
    const source = readFileSync(resolve(process.cwd(), path), "utf8");
    const value = source.match(/^export const revalidate = (\d+);$/m)?.[1];
    expect(Number(value)).toBe(BUNPOU_REVALIDATE_SECONDS);
  });
});
