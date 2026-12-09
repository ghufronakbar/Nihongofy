import { describe, expect, it, vi } from "vitest";

// Semua route /bunpou (katalog, pola, perbandingan, diskusi) berada di bawah
// satu layout segmen; flag yang mati harus membuat semuanya 404.

const features = vi.hoisted(() => ({ bunpou: true }));

vi.mock("@/constants", () => ({}));
vi.mock("@/lib/app-config", () => ({ getFeatures: async () => features }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const { default: BunpouLayout } = await import("@/app/(public)/bunpou/layout");

describe("flag bunpou", () => {
  it("404s the /bunpou segment when the flag is off", async () => {
    features.bunpou = false;
    await expect(BunpouLayout({ children: "isi" })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("renders the segment when the flag is on", async () => {
    features.bunpou = true;
    await expect(BunpouLayout({ children: "isi" })).resolves.toBe("isi");
  });
});
