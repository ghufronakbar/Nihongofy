import { z } from "zod";
import { CreateArticleSchema } from "@/features/admin/article/schemas";
import {
  ArticleBodyBlockSchema,
  ArticleGlossarySchema,
  blockHasJapanese,
  blockHasJapaneseTranslation,
  type ArticleBodyBlock,
} from "@/features/article/schemas";
import { slugifyArticleValue } from "@/features/article/lib/body-text";
import {
  articleFormattedTexts,
  articleInlineToPlainText,
  findInvalidArticleHref,
  parseArticleInline,
  type ArticleInline,
} from "@/features/article/lib/inline-markup";

// Bentuk data artikel di MCP. Batas panjang dan formatnya diambil dari schema
// admin, jadi tidak ada aturan kedua; yang ditambahkan di sini hanya keterangan
// per kolom untuk agen, `blocks` sebagai array (bukan string JSON), dan pesan
// kesalahan yang menyebut nomor bloknya.

const [heading, paragraph, list, quote, example, callout, image] = ArticleBodyBlockSchema.options;

const BLOCK_NAMES: Record<ArticleBodyBlock["type"], string> = {
  heading: "subjudul",
  paragraph: "paragraf",
  list: "daftar",
  quote: "kutipan",
  example: "contoh",
  callout: "catatan",
  image: "gambar",
};

// `strict`: kolom yang salah eja harus ditolak, bukan dibuang diam-diam.
export const McpBlockSchema = z.discriminatedUnion("type", [
  heading
    .strict()
    .describe(
      "Subjudul. level 2 untuk bagian utama, 3 untuk bagian di dalamnya. text polos tanpa format. japanese: versi Jepang, boleh furigana.",
    ),
  paragraph
    .strict()
    .describe("Paragraf. text boleh memakai format teks. japanese: versi Jepang, opsional."),
  list
    .strict()
    .describe(
      "Daftar. ordered true untuk langkah berurutan, selain itu poin. japaneseItems harus sebanyak items bila diisi.",
    ),
  quote
    .strict()
    .describe("Kutipan dari sumber nyata. attribution: sumbernya, teks polos."),
  example
    .strict()
    .describe(
      "Contoh kalimat atau dialog Jepang beserta artinya. japanese memakai furigana, translation arti Indonesia, note penjelasan singkat. Baris baru untuk pergantian pembicara.",
    ),
  callout
    .strict()
    .describe(
      "Catatan berkotak untuk hal penting. title teks polos. tone: blue info, yellow tips, green anjuran, coral peringatan.",
    ),
  image
    .strict()
    .describe(
      "Gambar di dalam artikel. src: publicUrl dari create_image_upload. alt menjelaskan isi gambar. caption opsional.",
    ),
]);

const shape = CreateArticleSchema.shape;

const fields = {
  title: shape.title.describe("Judul artikel, teks polos. Usahakan di bawah 70 karakter."),
  slug: shape.slug.describe(
    "Alamat artikel: huruf kecil, angka, dan tanda hubung. Tidak dapat diubah setelah terbit.",
  ),
  excerpt: shape.excerpt.describe(
    "Ringkasan 1 sampai 2 kalimat, teks polos. Tampil di kartu artikel dan hasil pencarian.",
  ),
  blocks: z
    .array(McpBlockSchema)
    .min(1)
    .max(120)
    .describe("Isi artikel sebagai daftar blok, berurutan dari atas. Lihat get_writing_guide."),
  category: shape.category.describe(
    "Satu kategori berbahasa Indonesia. Pakai yang sudah ada di get_writing_guide bila cocok.",
  ),
  tags: shape.tags.describe("Topik berbahasa Indonesia, 2 sampai 5 tag. Pakai yang sudah ada bila cocok."),
  coverImage: shape.coverImage.describe(
    "Gambar sampul, publicUrl dari create_image_upload. Rasio 16:9, idealnya 1600x900.",
  ),
  coverAlt: shape.coverAlt.describe("Penjelasan isi gambar sampul untuk pembaca layar."),
  coverCredit: shape.coverCredit.describe(
    "Kredit gambar sampul bila bukan milik Nihongofy. Kosongkan dengan \"\".",
  ),
  coverCreditUrl: shape.coverCreditUrl.describe("Tautan sumber gambar sampul, https."),
  titleJa: shape.titleJa.describe("Judul Jepang, hanya untuk artikel dua bahasa. Boleh furigana."),
  excerptJa: shape.excerptJa.describe(
    "Ringkasan Jepang, hanya untuk artikel dua bahasa. Boleh furigana.",
  ),
  readingLevel: shape.readingLevel.describe(
    "Perkiraan level bacaan versi Jepang. Isi hanya bila artikelnya dua bahasa lengkap.",
  ),
  glossary: ArticleGlossarySchema.describe(
    "Kosakata pilihan dari artikel. word memakai furigana, meaning arti Indonesia.",
  ),
  readTime: shape.readTime.describe("Estimasi menit membaca."),
  authorName: shape.authorName.describe("Nama penulis yang tampil."),
  authorRole: shape.authorRole.describe("Keterangan penulis yang tampil di bawah namanya."),
  isFeatured: shape.isFeatured.describe("Tampilkan sebagai pilihan redaksi."),
  discussionEnabled: shape.discussionEnabled.describe("Buka kolom diskusi."),
};

const REQUIRED_ON_CREATE = [
  "title",
  "excerpt",
  "blocks",
  "category",
  "coverImage",
  "coverAlt",
] as const;

/** Nilai yang dipakai bila agen tidak mengisinya; penulis sama dengan editor admin. */
const CREATE_DEFAULTS = {
  tags: [] as string[],
  coverCredit: "",
  coverCreditUrl: "" as const,
  titleJa: "",
  excerptJa: "",
  readingLevel: "" as const,
  glossary: [],
  authorName: "Redaksi Nihongofy",
  authorRole: "Tim editorial",
  isFeatured: false,
  discussionEnabled: true,
};

export const McpArticleSchema = z.strictObject(fields);
export const McpArticlePatchSchema = McpArticleSchema.partial();
export const McpCreateArticleSchema = McpArticlePatchSchema.required(
  Object.fromEntries(REQUIRED_ON_CREATE.map((name) => [name, true])) as {
    [Name in (typeof REQUIRED_ON_CREATE)[number]]: true;
  },
);

export type McpArticle = z.infer<typeof McpArticleSchema>;
export type McpArticlePatch = z.infer<typeof McpArticlePatchSchema>;
export type McpCreateArticle = z.infer<typeof McpCreateArticleSchema>;

const WORDS_PER_MINUTE = 200;
// Teks Jepang tidak berspasi, jadi dihitung per huruf.
const JAPANESE_CHARS_PER_MINUTE = 400;

export function estimateReadTime(blocks: ArticleBodyBlock[]) {
  const text = blocks
    .flatMap((block) => {
      if (block.type === "heading") return [block.text];
      if (block.type === "image") return [];
      if (block.type === "list") return block.items;
      if (block.type === "example") return [block.japanese, block.translation, block.note ?? ""];
      return [block.text];
    })
    .map(articleInlineToPlainText)
    .join(" ");
  const japanese = text.match(/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/gu)?.length ?? 0;
  const words = text.match(/[\p{Script=Latin}\d]+/gu)?.length ?? 0;
  return Math.min(
    120,
    Math.max(1, Math.round(words / WORDS_PER_MINUTE + japanese / JAPANESE_CHARS_PER_MINUTE)),
  );
}

export function withCreateDefaults(input: McpCreateArticle): McpArticle {
  return {
    ...CREATE_DEFAULTS,
    slug: slugifyArticleValue(input.title).slice(0, 120).replace(/-+$/, ""),
    readTime: estimateReadTime(input.blocks),
    ...input,
  };
}

const indonesian = z.locales.id().localeError;

/** Pesan untuk aturan yang belum punya pesan sendiri di schema-nya. */
function describeIssue(issue: z.core.$ZodRawIssue): string | undefined {
  if (issue.code === "invalid_type" && issue.input === undefined) return "wajib diisi.";
  if (issue.code === "unrecognized_keys")
    return `kolom tidak dikenal: ${issue.keys.map((key) => `"${key}"`).join(", ")}.`;
  if (issue.code === "invalid_union" && issue.discriminator === "type")
    return `jenis blok tidak dikenal. Pilih: ${Object.keys(BLOCK_NAMES).join(", ")}.`;
  if (issue.code === "invalid_format" && issue.format === "regex")
    return "hanya huruf kecil, angka, dan tanda hubung.";
  const message = indonesian(issue);
  return typeof message === "string" ? message : message?.message;
}

function blockName(blocks: unknown, index: number) {
  const type = Array.isArray(blocks)
    ? (blocks[index] as { type?: ArticleBodyBlock["type"] } | null)?.type
    : undefined;
  const name = type ? BLOCK_NAMES[type] : undefined;
  return name ? `Blok ${index + 1} (${name})` : `Blok ${index + 1}`;
}

function issueLocation(path: PropertyKey[], input: unknown) {
  const [root, index, field, item] = path;
  if (root === undefined) return "";
  const source = (input as Record<string, unknown> | null)?.[String(root)];
  if (root === "blocks" && typeof index === "number")
    return [
      blockName(source, index),
      field === undefined ? "" : `, ${String(field)}`,
      typeof item === "number" ? ` butir ${item + 1}` : "",
    ].join("");
  if (root === "glossary" && typeof index === "number")
    return `Kosakata ${index + 1}${field === undefined ? "" : `, ${String(field)}`}`;
  if (root === "tags" && typeof index === "number") return `Tag ${index + 1}`;
  return String(root);
}

export function formatIssues(issues: readonly z.core.$ZodIssue[], input: unknown) {
  return issues.map((issue) => {
    const location = issueLocation(issue.path, input);
    return location ? `${location}: ${issue.message}` : issue.message;
  });
}

/**
 * Schema tool yang menolak dengan pesan berbahasa Indonesia per blok. JSON Schema
 * yang dilihat agen tetap berasal dari schema Zod yang sama.
 */
export function toolInput<Schema extends z.ZodObject>(schema: Schema) {
  return {
    "~standard": {
      version: 1 as const,
      vendor: "nihongofy",
      jsonSchema: schema["~standard"].jsonSchema,
      validate(value: unknown) {
        const result = schema.safeParse(value, { error: describeIssue });
        return result.success
          ? { value: result.data }
          : {
              issues: [{ message: `\n- ${formatIssues(result.error.issues, value).join("\n- ")}` }],
            };
      },
      types: undefined as { input: z.input<Schema>; output: z.output<Schema> } | undefined,
    },
  };
}

function hasNode(nodes: ArticleInline[], types: ReadonlySet<ArticleInline["type"]>): boolean {
  return nodes.some(
    (node) => types.has(node.type) || ("children" in node && hasNode(node.children, types)),
  );
}
const FORMAT_NODES = new Set<ArticleInline["type"]>(["bold", "italic", "underline", "link"]);
const FURIGANA_NODES = new Set<ArticleInline["type"]>(["japanese"]);

/** Kolom ini tampil apa adanya, jadi tanda format akan terbaca pembaca sebagai simbol. */
function plainTextProblem(value: string | undefined, furigana: "allowed" | "forbidden") {
  if (!value) return null;
  const nodes = parseArticleInline(value);
  if (hasNode(nodes, FORMAT_NODES)) return "tidak mendukung tebal, miring, atau tautan. Tulis teks polos.";
  if (furigana === "forbidden" && hasNode(nodes, FURIGANA_NODES))
    return "tidak mendukung furigana. Tulis huruf Jepangnya saja.";
  return null;
}

function furiganaProblem(value: string | undefined) {
  return value && /[{}]/.test(articleInlineToPlainText(value).replace(/\\[{}]/g, ""))
    ? "furigana tidak lengkap. Tulis {漢字|かんじ}, satu pasang kurung kurawal per kata."
    : null;
}

type NamedText = [name: string, value: string | undefined];

function plainIndonesianTexts(block: ArticleBodyBlock): NamedText[] {
  if (block.type === "heading") return [["text", block.text]];
  if (block.type === "callout") return [["title", block.title]];
  if (block.type === "quote") return [["attribution", block.attribution]];
  return [];
}
function plainJapaneseTexts(block: ArticleBodyBlock): NamedText[] {
  if (block.type === "heading") return [["japanese", block.japanese]];
  if (block.type === "callout") return [["japaneseTitle", block.japaneseTitle]];
  return [];
}

function collect(
  location: string,
  texts: NamedText[],
  check: (value: string | undefined) => string | null,
) {
  return texts.flatMap(([name, value]) => {
    const problem = check(value);
    return problem ? [`${location}${name}: ${problem}`] : [];
  });
}

/**
 * Kesalahan yang lolos dari schema tetapi akan terlihat rusak di halaman.
 * Kembalian kosong berarti artikel dapat disimpan.
 */
export function findArticleProblems(article: McpArticle): string[] {
  const problems = [
    ...collect(
      "",
      [
        ["title", article.title],
        ["excerpt", article.excerpt],
      ],
      (value) => plainTextProblem(value, "forbidden"),
    ),
    ...collect(
      "",
      [
        ["titleJa", article.titleJa],
        ["excerptJa", article.excerptJa],
      ],
      (value) => plainTextProblem(value, "allowed") ?? furiganaProblem(value),
    ),
  ];
  article.glossary.forEach((entry, index) => {
    problems.push(
      ...collect(`Kosakata ${index + 1}, `, [["word", entry.word]], furiganaProblem),
    );
  });

  const keys = new Set<string>();
  article.blocks.forEach((block, index) => {
    const location = `${blockName(article.blocks, index)}, `;
    if (block.key) {
      if (keys.has(block.key)) problems.push(`${location}key: "${block.key}" sudah dipakai blok lain.`);
      keys.add(block.key);
    }
    problems.push(
      ...collect(location, plainIndonesianTexts(block), (value) =>
        plainTextProblem(value, "forbidden"),
      ),
      ...collect(
        location,
        plainJapaneseTexts(block),
        (value) => plainTextProblem(value, "allowed") ?? furiganaProblem(value),
      ),
    );
    if (block.type === "list" && block.japaneseItems && block.japaneseItems.length !== block.items.length)
      problems.push(
        `${location}japaneseItems: jumlahnya ${block.japaneseItems.length}, harus sama dengan items (${block.items.length}).`,
      );
    for (const text of articleFormattedTexts(block)) {
      const href = findInvalidArticleHref(text);
      if (href !== null)
        problems.push(
          `${location}tautan "${href.slice(0, 80)}" harus diawali https:// atau /, misalnya /bunpou.`,
        );
      const furigana = furiganaProblem(text);
      if (furigana) problems.push(`${location}${furigana}`);
    }
  });
  return problems;
}

/** Yang masih menghalangi penerbitan. Draf tetap boleh disimpan dalam keadaan ini. */
export function findPublishBlockers(article: McpArticle): string[] {
  const wantsJapanese = Boolean(
    article.titleJa || article.excerptJa || article.blocks.some(blockHasJapaneseTranslation),
  );
  if (!wantsJapanese)
    return article.readingLevel
      ? ["readingLevel hanya untuk artikel dua bahasa. Kosongkan, atau lengkapi versi Jepangnya."]
      : [];
  const missing = article.blocks.flatMap((block, index) =>
    blockHasJapanese(block) ? [] : [index + 1],
  );
  return [
    ...(article.titleJa ? [] : ["titleJa belum diisi."]),
    ...(article.excerptJa ? [] : ["excerptJa belum diisi."]),
    ...(article.readingLevel ? [] : ["readingLevel belum diisi."]),
    ...(missing.length > 0 ? [`Versi Jepang belum lengkap di blok ${missing.join(", ")}.`] : []),
  ];
}
