import { markupToPlainText } from "@/lib/japanese-plain-text";
import type { ArticleBodyBlock } from "../schemas";

/**
 * Format teks di dalam blok artikel: `**tebal**`, `*miring*`, `[teks](url)`,
 * ditambah markup Jepang yang sudah ada (`{漢字|かんじ}`, `__garis bawah__`,
 * `[_]`, `[★]`). `\` di depan tanda membuatnya tampil apa adanya.
 *
 * Parser ini terpisah dari `parseJapaneseMarkup` karena `*` dan `[...](...)`
 * pada teks soal harus tetap literal.
 */
export type ArticleInline =
  | { type: "text"; value: string }
  /** Furigana atau slot, masih berupa markup asli untuk `renderInlineJapanese`. */
  | { type: "japanese"; markup: string }
  | { type: "bold" | "italic" | "underline"; children: ArticleInline[] }
  | { type: "link"; href: string; children: ArticleInline[] };

type Delimiter = {
  type: "delimiter";
  char: "*" | "_";
  count: number;
  length: number;
  canOpen: boolean;
  canClose: boolean;
};
type Node = ArticleInline | Delimiter;

const ESCAPABLE = new Set(["\\", "*", "_", "[", "]", "(", ")", "{", "}"]);
const FURIGANA = /\{[^{}|\n]+\|[^{}|\n]+\}/y;
const SLOT = /\[[_★]\]/y;

/** Tautan luar http(s) atau path di situs ini. Skema lain (`javascript:`) ditolak. */
export function isArticleHref(href: string): boolean {
  if (/^\/(?![/\\])/.test(href)) return true;
  if (!/^https?:\/\//i.test(href)) return false;
  // Bukan `URL.canParse`: kode ini ikut berjalan di browser pembaca, dan Safari
  // sebelum 17 belum memilikinya.
  try {
    return Boolean(new URL(href));
  } catch {
    return false;
  }
}

function matchAt(pattern: RegExp, source: string, index: number): string | null {
  pattern.lastIndex = index;
  return pattern.exec(source)?.[0] ?? null;
}

/** Mencari penutup yang seimbang, mis. `)` pada `.../日本_(曖昧さ回避)`. */
function findClosing(source: string, start: number, open: string, close: string): number {
  let depth = 0;
  for (let i = start; i < source.length; i += 1) {
    const char = source[i];
    if (char === "\n") return -1;
    if (char === "\\") i += 1;
    else if (char === open) depth += 1;
    else if (char === close) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function matchLink(source: string, index: number) {
  if (source[index] !== "[") return null;
  const labelEnd = findClosing(source, index, "[", "]");
  if (labelEnd === -1 || source[labelEnd + 1] !== "(") return null;
  const hrefEnd = findClosing(source, labelEnd + 1, "(", ")");
  if (hrefEnd === -1) return null;
  const label = source.slice(index + 1, labelEnd);
  const href = source.slice(labelEnd + 2, hrefEnd).trim();
  if (!label.trim() || !href || /\s/.test(href)) return null;
  return { label, href, end: hrefEnd + 1 };
}

function tokenize(source: string, allowLinks: boolean): Node[] {
  const nodes: Node[] = [];
  let buffer = "";
  let i = 0;
  const push = (node: Node) => {
    if (buffer) nodes.push({ type: "text", value: buffer });
    buffer = "";
    nodes.push(node);
  };

  while (i < source.length) {
    const char = source[i];

    if (char === "\\" && ESCAPABLE.has(source[i + 1])) {
      buffer += source[i + 1];
      i += 2;
      continue;
    }

    const japanese = matchAt(FURIGANA, source, i) ?? matchAt(SLOT, source, i);
    if (japanese) {
      push({ type: "japanese", markup: japanese });
      i += japanese.length;
      continue;
    }

    const link = allowLinks ? matchLink(source, i) : null;
    if (link && isArticleHref(link.href)) {
      push({ type: "link", href: link.href, children: parse(link.label, false) });
      i = link.end;
      continue;
    }

    if (char === "*" || char === "_") {
      let end = i;
      while (source[end] === char) end += 1;
      const length = end - i;
      // Garis bawah hanya `__`; `_` tunggal lazim di nama file dan `____` dipakai
      // sebagai isian kosong.
      if (char === "*" || length === 2) {
        const before = source[i - 1];
        const after = source[end];
        push({
          type: "delimiter",
          char,
          count: length,
          length,
          canOpen: after !== undefined && !/\s/.test(after),
          canClose: before !== undefined && !/\s/.test(before),
        });
      } else buffer += source.slice(i, end);
      i = end;
      continue;
    }

    buffer += char;
    i += 1;
  }

  if (buffer) nodes.push({ type: "text", value: buffer });
  return nodes;
}

/** Tanda yang tidak punya pasangan kembali menjadi teks biasa. */
function settle(nodes: Node[]): ArticleInline[] {
  const result: ArticleInline[] = [];
  for (const node of nodes) {
    const next: ArticleInline =
      node.type === "delimiter" ? { type: "text", value: node.char.repeat(node.count) } : node;
    if (next.type === "text") {
      if (!next.value) continue;
      const last = result.at(-1);
      if (last?.type === "text") {
        result[result.length - 1] = { type: "text", value: last.value + next.value };
        continue;
      }
    }
    result.push(next);
  }
  return result;
}

function canPair(opener: Node, closer: Delimiter): opener is Delimiter {
  if (opener.type !== "delimiter" || opener.char !== closer.char) return false;
  if (!opener.canOpen || opener.count === 0) return false;
  // Aturan kelipatan tiga CommonMark: `*a**b*` tidak menutup `*` dengan `**`.
  const ambiguous = opener.canClose || closer.canOpen;
  return !(
    ambiguous &&
    (opener.length + closer.length) % 3 === 0 &&
    (opener.length % 3 !== 0 || closer.length % 3 !== 0)
  );
}

function parse(source: string, allowLinks: boolean): ArticleInline[] {
  const nodes = tokenize(source, allowLinks);
  for (let c = 0; c < nodes.length; c += 1) {
    const closer = nodes[c];
    if (closer.type !== "delimiter" || !closer.canClose) continue;
    while (closer.count > 0) {
      let o = c - 1;
      while (o >= 0 && !canPair(nodes[o], closer)) o -= 1;
      if (o < 0) break;
      const opener = nodes[o] as Delimiter;
      const size = opener.count >= 2 && closer.count >= 2 ? 2 : 1;
      const children = settle(nodes.slice(o + 1, c));
      const type = closer.char === "_" ? "underline" : size === 2 ? "bold" : "italic";
      nodes.splice(o + 1, c - o - 1, { type, children });
      opener.count -= size;
      closer.count -= size;
      c = o + 2;
    }
  }
  return settle(nodes);
}

export function parseArticleInline(source: string): ArticleInline[] {
  return parse(source, true);
}

function toPlainText(nodes: ArticleInline[]): string {
  return nodes
    .map((node) => {
      if (node.type === "text") return node.value;
      if (node.type === "japanese") return markupToPlainText(node.markup);
      return toPlainText(node.children);
    })
    .join("");
}

export function articleInlineToPlainText(source: string): string {
  return toPlainText(parseArticleInline(source));
}

/** Seluruh teks blok yang dirender dengan format. Judul sengaja tidak termasuk. */
export function articleFormattedTexts(block: ArticleBodyBlock): string[] {
  const texts = (() => {
    switch (block.type) {
      case "heading":
        return [];
      case "paragraph":
      case "quote":
      case "callout":
        return [block.text, block.japanese];
      case "list":
        return [...block.items, ...(block.japaneseItems ?? [])];
      case "example":
        return [block.japanese, block.translation, block.note];
      case "image":
        return [block.caption, block.japaneseCaption];
    }
  })();
  return texts.filter((text): text is string => Boolean(text));
}

/**
 * Alamat tautan pertama yang tidak dapat dipakai, supaya kesalahannya terlihat
 * saat menyimpan dan bukan sebagai teks mentah di halaman. Hanya yang tampak
 * seperti alamat: `[食べる](たべる)` adalah cara baca, bukan tautan.
 */
export function findInvalidArticleHref(source: string): string | null {
  for (let i = source.indexOf("["); i !== -1; i = source.indexOf("[", i + 1)) {
    if (source[i - 1] === "\\") continue;
    const link = matchLink(source, i);
    if (link && /[.:/#]/.test(link.href) && !isArticleHref(link.href)) return link.href;
  }
  return null;
}
