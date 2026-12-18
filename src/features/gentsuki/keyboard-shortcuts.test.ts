import { describe, expect, it } from "vitest";
import { shortcutKeyOf } from "./components/use-keyboard-shortcuts";

describe("shortcutKeyOf", () => {
  it("mengenali V/X tanpa peduli huruf besar, panah, Spasi, dan Enter", () => {
    expect(shortcutKeyOf("v")).toBe("v");
    expect(shortcutKeyOf("V")).toBe("v");
    expect(shortcutKeyOf("X")).toBe("x");
    expect(shortcutKeyOf("ArrowLeft")).toBe("ArrowLeft");
    expect(shortcutKeyOf("ArrowRight")).toBe("ArrowRight");
    expect(shortcutKeyOf(" ")).toBe("Space");
    expect(shortcutKeyOf("Enter")).toBe("Enter");
  });

  it("mengabaikan tombol lain", () => {
    expect(shortcutKeyOf("a")).toBeNull();
    expect(shortcutKeyOf("ArrowUp")).toBeNull();
    expect(shortcutKeyOf("Escape")).toBeNull();
  });
});
