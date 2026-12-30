import { describe, expect, it } from "vitest";
import { formatSelection, type InlineFormat } from "./inline-format";

/** `|` menandai kursor atau kedua tepi pilihan, sebelum dan sesudah format. */
function run(marked: string, format: InlineFormat) {
  const start = marked.indexOf("|");
  const last = marked.lastIndexOf("|");
  const value = marked.replaceAll("|", "");
  const end = last === start ? start : last - 1;
  const edit = formatSelection(value, start, end, format);
  const next = value.slice(0, edit.from) + edit.insert + value.slice(edit.to);
  return `${next.slice(0, edit.selectionStart)}|${next.slice(edit.selectionStart, edit.selectionEnd)}|${next.slice(edit.selectionEnd)}`;
}

describe("tombol format editor artikel", () => {
  it.each<[string, InlineFormat, string]>([
    ["kata |penting| ini", "bold", "kata **|penting|** ini"],
    ["kata |penting| ini", "italic", "kata *|penting|* ini"],
    ["kata| penting |ini", "bold", "kata **|penting|** ini"],
    ["kata **|penting|** ini", "bold", "kata |penting| ini"],
    ["kata |**penting**| ini", "bold", "kata |penting| ini"],
    ["kata *|penting|* ini", "italic", "kata |penting| ini"],
    ["kata **|penting|** ini", "italic", "kata ***|penting|*** ini"],
    ["kata ***|penting|*** ini", "bold", "kata *|penting|* ini"],
    ["kata ***|penting|*** ini", "italic", "kata **|penting|** ini"],
    ["awal | akhir", "bold", "awal **|teks tebal|** akhir"],
  ])("%s + %s", (before, format, after) => {
    expect(run(before, format)).toBe(after);
  });

  it("membungkus tiap butir daftar sendiri dan bisa melepasnya lagi", () => {
    expect(run("|satu\n\ndua|", "bold")).toBe("|**satu**\n\n**dua**|");
    expect(run("|**satu**\n**dua**|", "bold")).toBe("|satu\ndua|");
    expect(run("|**satu**\ndua|", "bold")).toBe("|**satu**\n**dua**|");
  });

  it("tautan memilih bagian yang masih perlu diisi", () => {
    expect(run("baca |panduan| ini", "link")).toBe("baca [panduan](|https://|) ini");
    expect(run("baca | ini", "link")).toBe("baca [|teks tautan|](https://) ini");
    expect(run("|satu\ndua|", "link")).toBe("[satu](|https://|)\ndua");
  });
});
