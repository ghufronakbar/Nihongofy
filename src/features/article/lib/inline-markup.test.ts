import { describe, expect, it } from "vitest";
import {
  articleInlineToPlainText,
  findInvalidArticleHref,
  isArticleHref,
  parseArticleInline,
  type ArticleInline,
} from "./inline-markup";

/** Bentuk ringkas supaya struktur bersarang mudah dibaca di ekspektasi. */
function show(nodes: ArticleInline[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case "text":
          return node.value;
        case "japanese":
          return `<jp:${node.markup}>`;
        case "link":
          return `<a ${node.href}>${show(node.children)}</a>`;
        case "bold":
          return `<b>${show(node.children)}</b>`;
        case "italic":
          return `<i>${show(node.children)}</i>`;
        case "underline":
          return `<u>${show(node.children)}</u>`;
      }
    })
    .join("");
}
const render = (source: string) => show(parseArticleInline(source));

describe("format teks artikel", () => {
  it.each([
    ["Ini **tebal** dan *miring*.", "Ini <b>tebal</b> dan <i>miring</i>."],
    ["***keduanya***", "<i><b>keduanya</b></i>"],
    ["**tebal *miring* lagi**", "<b>tebal <i>miring</i> lagi</b>"],
    ["*miring **tebal***", "<i>miring <b>tebal</b></i>"],
    ["**tebal *miring***", "<b>tebal <i>miring</i></b>"],
    ["**satu**, **dua**", "<b>satu</b>, <b>dua</b>"],
    ["*a**b**c*", "<i>a<b>b</b>c</i>"],
  ])("%s", (source, expected) => {
    expect(render(source)).toBe(expected);
  });

  it("menempel pada tanda baca Jepang tanpa perlu spasi", () => {
    expect(render("これは**「大切」**です。")).toBe("これは<b>「大切」</b>です。");
  });

  it("berpadu dengan furigana, garis bawah, dan slot", () => {
    expect(render("**{勉強|べんきょう}**する")).toBe("<b><jp:{勉強|べんきょう}></b>する");
    expect(render("__{勉強|べんきょう}する__")).toBe("<u><jp:{勉強|べんきょう}>する</u>");
    expect(render("__**kata**__ [_] [★]")).toBe("<u><b>kata</b></u> <jp:[_]> <jp:[★]>");
  });

  it.each([
    "5 * 3 * 2 = 30",
    "Harga *belum termasuk pajak",
    "nama_file_panjang dan ____",
    "**tanpa penutup",
    "** teks **",
    "{tanpa pipa}",
  ])("membiarkan tanda tanpa pasangan: %s", (source) => {
    expect(render(source)).toBe(source);
  });

  it("tanda yang di-escape tampil apa adanya", () => {
    expect(render("\\*bukan miring\\* dan \\[bukan](/tautan)")).toBe(
      "*bukan miring* dan [bukan](/tautan)",
    );
  });

  it("tetap cepat untuk tanda tanpa pasangan sepanjang batas blok", () => {
    const started = performance.now();
    for (const unit of ["*a ", "[", "__a ", "[a](", "{a|"])
      parseArticleInline(unit.repeat(Math.floor(6_000 / unit.length)));
    expect(performance.now() - started).toBeLessThan(2_000);
  });
});

describe("tautan artikel", () => {
  it("menerima alamat luar dan halaman situs, dengan format di dalam teksnya", () => {
    expect(render("Baca [**panduan** JLPT](https://www.jlpt.jp/e/)!")).toBe(
      "Baca <a https://www.jlpt.jp/e/><b>panduan</b> JLPT</a>!",
    );
    expect(render("**[Bunpou](/bunpou)**")).toBe("<b><a /bunpou>Bunpou</a></b>");
  });

  it("menjaga kurung dan tanda di dalam alamat", () => {
    expect(render("[Jepang](https://ja.wikipedia.org/wiki/日本_(曖昧さ回避)) ya")).toBe(
      "<a https://ja.wikipedia.org/wiki/日本_(曖昧さ回避)>Jepang</a> ya",
    );
    expect(render("*[a](https://x.test/a*b)*")).toBe("<i><a https://x.test/a*b>a</a></i>");
  });

  it.each([
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "data:text/html,x",
    "//evil.test",
    "/\\evil.test",
    "https://",
    "www.jlpt.jp",
  ])("menolak alamat %s", (href) => {
    expect(isArticleHref(href)).toBe(false);
    expect(parseArticleInline(`[x](${href})`).some((node) => node.type === "link")).toBe(false);
    expect(findInvalidArticleHref(`Lihat [x](${href}).`)).toBe(href);
  });

  it("tidak menuduh cara baca, teks biasa, atau tautan yang benar", () => {
    for (const text of [
      "[食べる](たべる)",
      "[catatan](lihat bagian bawah)",
      "[JLPT](https://www.jlpt.jp)",
      "[Bunpou](/bunpou)",
      "\\[x](www.jlpt.jp)",
    ])
      expect(findInvalidArticleHref(text)).toBeNull();
  });
});

describe("teks polos", () => {
  it("membuang semua tanda dan alamat tautan", () => {
    expect(
      articleInlineToPlainText("**{日本|にほん}** itu *indah*, [baca](https://x.test) __ini__"),
    ).toBe("日本 itu indah, baca ini");
  });
});
