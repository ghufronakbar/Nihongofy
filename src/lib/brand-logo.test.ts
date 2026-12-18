import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LOGO_PRESETS, logoSvg, logoSvgDataUri } from "./brand-logo";

describe("brand logo", () => {
  it("public/icon.svg sama dengan sumber bentuk (jalankan npm run brand:assets bila berubah)", () => {
    const file = readFileSync(path.join(process.cwd(), "public/icon.svg"), "utf8");
    expect(file).toBe(logoSvg(LOGO_PRESETS.app));
  });

  it("tidak bergantung pada font", () => {
    for (const preset of Object.values(LOGO_PRESETS)) {
      expect(logoSvg(preset)).not.toMatch(/<text|font-family/);
    }
  });

  it("latar mengikuti preset", () => {
    expect(logoSvg(LOGO_PRESETS.mark)).not.toContain("<rect");
    expect(logoSvg(LOGO_PRESETS.app)).toContain('rx="164"');
    expect(logoSvg(LOGO_PRESETS.profile)).toMatch(/<rect width="1024" height="1024" fill=/);
  });

  it("data URI bisa didekode kembali ke SVG", () => {
    const uri = logoSvgDataUri(LOGO_PRESETS.favicon);
    expect(uri.startsWith("data:image/svg+xml;charset=utf-8,")).toBe(true);
    expect(decodeURIComponent(uri.split(",")[1])).toBe(logoSvg(LOGO_PRESETS.favicon));
  });
});
