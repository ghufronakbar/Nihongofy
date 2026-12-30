import { describe, expect, it } from "vitest";
import { ArticleBodyBlockSchema } from "@/features/article/schemas";
import {
  estimateReadTime,
  findArticleProblems,
  findPublishBlockers,
  McpCreateArticleSchema,
  toolInput,
  withCreateDefaults,
  type McpArticle,
  type McpCreateArticle,
} from "./article-input";
import { EXAMPLE_ARTICLE } from "./example-article";
import { buildWritingGuide } from "./guide";

const schema = toolInput(McpCreateArticleSchema)["~standard"];
function messageFor(input: unknown) {
  const result = schema.validate(input);
  return "issues" in result ? (result.issues?.[0]?.message ?? "") : "";
}
const article = (change: Partial<McpCreateArticle> = {}): McpArticle =>
  withCreateDefaults({ ...EXAMPLE_ARTICLE, ...change });
const withBlocks = (...blocks: McpArticle["blocks"]) => findArticleProblems(article({ blocks }));

describe("contoh di panduan", () => {
  it("lolos semua pemeriksaan sampai siap terbit", () => {
    expect(messageFor(EXAMPLE_ARTICLE)).toBe("");
    expect(findArticleProblems(article())).toEqual([]);
    expect(findPublishBlockers(article())).toEqual([]);
  });

  it("mengikuti aturan panduannya sendiri: furigana pada kanji di dalam isi", () => {
    const withoutFurigana = JSON.stringify(
      EXAMPLE_ARTICLE.blocks.filter((block) => block.type !== "heading"),
    ).replace(/\{[^{}|]+\|[^{}|]+\}/g, "");
    expect(withoutFurigana.match(/\p{Script=Han}+/gu) ?? []).toEqual([]);
  });

  it("panduan menyebut semua jenis blok dan tidak menawarkan yang tidak ada", () => {
    const guide = buildWritingGuide({
      categories: ["Kosakata"],
      tags: [],
      links: [{ path: "/kotoba", label: "Tebak Kotoba" }],
      articlePublic: false,
    });
    const documented = [...guide.matchAll(/^\| (\w+) \| /gm)]
      .map((match) => match[1])
      .filter((name) => name !== "type" && name !== "Tulis");
    expect(documented.toSorted()).toEqual(
      ArticleBodyBlockSchema.options.map((option) => option.shape.type.value).toSorted(),
    );
    expect(guide).toContain("Tag: belum ada");
    expect(guide).toContain("sedang dimatikan");
    expect(guide).toContain("- /kotoba: Tebak Kotoba");
  });
});

describe("pesan kesalahan", () => {
  it("menyebut nomor, jenis, dan kolom bloknya", () => {
    const message = messageFor({
      ...EXAMPLE_ARTICLE,
      blocks: [
        { type: "paragraph", text: "" },
        { type: "heading", level: 1, text: "Judul" },
        { type: "tabel", text: "x" },
        { type: "paragraph", text: "a", warna: "merah" },
        { type: "list", items: ["ada", ""] },
      ],
    });
    expect(message).toContain("Blok 1 (paragraf), text:");
    expect(message).toContain("Blok 2 (subjudul), level:");
    expect(message).toContain("Blok 3");
    expect(message).toContain("jenis blok tidak dikenal. Pilih: heading, paragraph");
    expect(message).toContain('Blok 4 (paragraf): kolom tidak dikenal: "warna".');
    expect(message).toContain("Blok 5 (daftar), items butir 2:");
  });

  it("menyebut kolom wajib, slug yang salah, dan kolom asing", () => {
    const message = messageFor({ title: "Judul", slug: "Tidak Valid", bodyJson: "[]" });
    for (const name of ["excerpt", "blocks", "category", "coverImage", "coverAlt"])
      expect(message).toContain(`${name}: wajib diisi.`);
    expect(message).toContain("slug: hanya huruf kecil");
    expect(message).toContain('kolom tidak dikenal: "bodyJson".');
  });

  it("menghasilkan JSON Schema dengan keterangan untuk agen", () => {
    const json = schema.jsonSchema.input({ target: "draft-2020-12" }) as {
      required: string[];
      properties: Record<string, { description?: string }>;
    };
    expect(json.required.toSorted()).toEqual(
      ["title", "excerpt", "blocks", "category", "coverImage", "coverAlt"].toSorted(),
    );
    for (const [name, property] of Object.entries(json.properties))
      expect(property.description, name).toBeTruthy();
  });
});

describe("pemeriksaan isi", () => {
  it("menyebut blok dengan tautan yang salah", () => {
    expect(
      withBlocks(
        { type: "paragraph", text: "Aman." },
        { type: "paragraph", text: "Lihat [JLPT](www.jlpt.jp)." },
      ),
    ).toEqual([
      'Blok 2 (paragraf), tautan "www.jlpt.jp" harus diawali https:// atau /, misalnya /bunpou.',
    ]);
  });

  it("menolak format di kolom yang tampil apa adanya", () => {
    expect(
      withBlocks(
        { type: "heading", level: 2, text: "**Penting**" },
        { type: "heading", level: 2, text: "Jam {時|じ}" },
        { type: "callout", tone: "blue", title: "*Tips*", text: "**boleh** di sini" },
        { type: "quote", text: "Isi", attribution: "[Situs](https://a.test)" },
      ),
    ).toHaveLength(4);
    expect(findArticleProblems(article({ title: "Belajar **cepat**" }))).toHaveLength(1);
    expect(findArticleProblems(article({ excerpt: "Jam {時|じ}" }))).toHaveLength(1);
  });

  it("menolak furigana yang tidak lengkap", () => {
    expect(withBlocks({ type: "paragraph", text: "Kata {漢字} ini" })).toHaveLength(1);
    expect(withBlocks({ type: "paragraph", text: "Kata {漢字|かんじ ini" })).toHaveLength(1);
    expect(withBlocks({ type: "paragraph", text: "Kata {漢字|かんじ} ini" })).toEqual([]);
  });

  it("menyebut bagian Jepang yang kurang sebelum terbit", () => {
    const blockers = findPublishBlockers(
      article({
        titleJa: "{時計|とけい}",
        blocks: [
          { type: "paragraph", text: "Satu", japanese: "いち" },
          { type: "paragraph", text: "Dua" },
        ],
      }),
    );
    expect(blockers).toEqual([
      "excerptJa belum diisi.",
      "readingLevel belum diisi.",
      "Versi Jepang belum lengkap di blok 2.",
    ]);
  });

  it("mengisi nilai bawaan", () => {
    const { slug, ...rest } = EXAMPLE_ARTICLE;
    void slug;
    expect(withCreateDefaults(rest)).toMatchObject({
      slug: "cara-membaca-jam-dalam-bahasa-jepang",
      authorName: "Redaksi Nihongofy",
      authorRole: "Tim editorial",
      discussionEnabled: true,
      isFeatured: false,
    });
    expect(estimateReadTime([{ type: "paragraph", text: "kata ".repeat(1000) }])).toBe(5);
    expect(estimateReadTime([{ type: "paragraph", text: "kata" }])).toBe(1);
  });
});
