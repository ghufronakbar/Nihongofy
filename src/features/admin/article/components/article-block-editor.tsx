"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  ArticleEditorBodySchema,
  type ArticleBodyBlock,
} from "@/features/article/schemas";
import { cn } from "@/lib/utils";
import { ArticleImageField } from "./article-image-field";
import {
  EditorCheckbox,
  EditorIconButton,
  EditorInput,
  EditorSelect,
  EditorTextarea,
} from "./fields";
import { FormattedTextarea } from "./formatted-textarea";
const TYPES = {
  paragraph: "Paragraf",
  heading: "Subjudul",
  list: "Daftar",
  example: "Contoh percakapan",
  callout: "Catatan",
  quote: "Kutipan",
  image: "Gambar",
} as const;
type BlockType = keyof typeof TYPES;
// Warna kepala blok memudahkan mencari jenis blok di artikel panjang.
const HEADER_COLORS: Record<BlockType, string> = {
  paragraph: "bg-white",
  heading: "bg-neo-yellow",
  list: "bg-white",
  example: "bg-neo-green",
  callout: "bg-neo-coral",
  quote: "bg-white",
  image: "bg-neo-blue",
};
function newBlock(type: BlockType): ArticleBodyBlock {
  const key = crypto.randomUUID();
  switch (type) {
    case "heading":
      return { type, key, level: 2, text: "", japanese: "" };
    case "list":
      return { type, key, ordered: false, items: [""], japaneseItems: [] };
    case "example":
      return { type, key, japanese: "", translation: "", note: "" };
    case "callout":
      return {
        type,
        key,
        title: "",
        text: "",
        japaneseTitle: "",
        japanese: "",
        tone: "blue",
      };
    case "image":
      return { type, key, src: "", alt: "", caption: "", japaneseCaption: "" };
    case "quote":
      return { type, key, text: "", japanese: "", attribution: "" };
    case "paragraph":
      return { type, key, text: "", japanese: "" };
  }
}
// Editors allow incomplete blocks while typing. The shared schema validates on save.
export function ArticleBlockEditor({
  value,
  onChange,
  isUploading,
  onUploadingChange,
}: {
  value: string;
  onChange: (value: string) => void;
  isUploading: boolean;
  onUploadingChange: (uploading: boolean) => void;
}) {
  const [nextType, setNextType] = useState<BlockType>("paragraph");
  let blocks: ArticleBodyBlock[];
  try {
    const raw: unknown = JSON.parse(value);
    blocks = ArticleEditorBodySchema.safeParse(raw).data ?? [];
  } catch {
    blocks = [];
  }
  function commit(next: ArticleBodyBlock[]) {
    onChange(JSON.stringify(next));
  }
  function patch(index: number, data: Partial<ArticleBodyBlock>) {
    commit(
      blocks.map((block, i) =>
        i === index ? ({ ...block, ...data } as ArticleBodyBlock) : block,
      ),
    );
  }
  function move(index: number, delta: number) {
    const next = [...blocks];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    commit(next);
  }
  function area(
    label: string,
    text: string | undefined,
    change: (text: string) => void,
    ja = false,
    formatted = true,
  ) {
    if (formatted)
      return <FormattedTextarea label={label} value={text ?? ""} onChange={change} ja={ja} />;
    return (
      <label className="grid content-start gap-2 text-sm font-bold">
        {label}
        <EditorTextarea
          value={text ?? ""}
          rows={ja ? 4 : 3}
          onChange={(e) => change(e.target.value)}
          lang={ja ? "ja" : "id"}
          className={cn("font-normal", ja ? "font-japanese leading-8" : "leading-7")}
        />
      </label>
    );
  }
  return (
    <div className="grid gap-6">
      {blocks.map((block, index) => (
        <section
          key={block.key ?? `legacy-${index}`}
          aria-label={`Blok ${index + 1}, ${TYPES[block.type]}`}
          className="neo-surface min-w-0 overflow-clip"
        >
          <div
            className={cn(
              "flex items-center justify-between gap-3 border-b-[3px] border-neo-ink px-4 py-2.5 text-neo-ink sm:px-5",
              HEADER_COLORS[block.type],
            )}
          >
            <strong className="flex min-w-0 items-center gap-3 text-base font-black">
              <span className="grid h-7 min-w-7 shrink-0 place-items-center bg-neo-ink px-1.5 font-mono text-xs text-white tabular-nums">
                {index + 1}
              </span>
              {TYPES[block.type]}
            </strong>
            {/* Blok dari agen tidak punya `key`, jadi blok yang berpindah selama
                unggahan akan membuat gambarnya masuk ke blok lain. */}
            <div className="flex shrink-0 gap-2">
              <EditorIconButton
                aria-label={`Naikkan blok ${index + 1}`}
                disabled={index === 0 || isUploading}
                onClick={() => move(index, -1)}
              >
                <ArrowUp className="size-4" strokeWidth={2.5} aria-hidden="true" />
              </EditorIconButton>
              <EditorIconButton
                aria-label={`Turunkan blok ${index + 1}`}
                disabled={index === blocks.length - 1 || isUploading}
                onClick={() => move(index, 1)}
              >
                <ArrowDown className="size-4" strokeWidth={2.5} aria-hidden="true" />
              </EditorIconButton>
              <EditorIconButton
                aria-label={`Hapus blok ${index + 1}`}
                disabled={blocks.length === 1 || isUploading}
                onClick={() => commit(blocks.filter((_, i) => i !== index))}
                className="hover:bg-neo-coral"
              >
                <Trash2 className="size-4" strokeWidth={2.5} aria-hidden="true" />
              </EditorIconButton>
            </div>
          </div>
          <div className="grid gap-5 p-4 sm:p-5">
            {block.type === "heading" && (
              <label className="grid max-w-64 gap-2 text-sm font-bold">
                Tingkat subjudul
                <EditorSelect
                  value={block.level}
                  onChange={(e) =>
                    patch(index, { level: e.target.value === "3" ? 3 : 2 })
                  }
                >
                  <option value={2}>Subjudul utama (H2)</option>
                  <option value={3}>Subjudul bagian (H3)</option>
                </EditorSelect>
              </label>
            )}
            {block.type === "callout" && (
              <div className="grid gap-5 lg:grid-cols-2">
                {area(
                  "Judul catatan · Indonesia",
                  block.title,
                  (text) => patch(index, { title: text }),
                  false,
                  false,
                )}
                {area(
                  "Judul catatan · Jepang",
                  block.japaneseTitle,
                  (text) => patch(index, { japaneseTitle: text }),
                  true,
                  false,
                )}
              </div>
            )}
            {"text" in block && (
              <div className="grid gap-5 lg:grid-cols-2">
                {area(
                  "Indonesia",
                  block.text,
                  (text) => patch(index, { text }),
                  false,
                  block.type !== "heading",
                )}
                {area(
                  "Jepang · opsional untuk artikel Indonesia",
                  block.japanese,
                  (text) => patch(index, { japanese: text }),
                  true,
                  block.type !== "heading",
                )}
              </div>
            )}
            {block.type === "quote" && (
              <label className="grid gap-2 text-sm font-bold">
                Sumber kutipan
                <EditorInput
                  className="font-normal"
                  value={block.attribution ?? ""}
                  onChange={(e) => patch(index, { attribution: e.target.value })}
                />
              </label>
            )}
            {block.type === "list" && (
              <>
                <div className="grid gap-5 lg:grid-cols-2">
                  {area(
                    "Indonesia · satu butir per baris",
                    block.items.join("\n"),
                    (text) => patch(index, { items: text.split("\n") }),
                  )}
                  {area(
                    "Jepang · urutan dan jumlah butir harus sama",
                    block.japaneseItems?.join("\n"),
                    (text) =>
                      patch(index, {
                        japaneseItems: text ? text.split("\n") : [],
                      }),
                    true,
                  )}
                </div>
                <EditorCheckbox
                  label="Daftar bernomor"
                  checked={block.ordered ?? false}
                  onChange={(e) => patch(index, { ordered: e.target.checked })}
                />
              </>
            )}
            {block.type === "example" && (
              <>
                <div className="grid gap-5 lg:grid-cols-2">
                  {area(
                    "Percakapan atau kalimat Jepang",
                    block.japanese,
                    (text) => patch(index, { japanese: text }),
                    true,
                  )}
                  {area("Terjemahan Indonesia", block.translation, (text) =>
                    patch(index, { translation: text }),
                  )}
                </div>
                {area("Catatan penggunaan · opsional", block.note, (text) =>
                  patch(index, { note: text }),
                )}
              </>
            )}
            {block.type === "image" && (
              <div className="grid gap-5 lg:grid-cols-2">
                <ArticleImageField
                  label="Gambar"
                  value={block.src}
                  onChange={(src) => patch(index, { src })}
                  onUploadingChange={onUploadingChange}
                />
                <div className="grid content-start gap-5">
                  <label className="grid content-start gap-2 text-sm font-bold">
                    Deskripsi gambar untuk pembaca layar
                    <EditorTextarea
                      value={block.alt}
                      rows={2}
                      maxLength={240}
                      onChange={(e) => patch(index, { alt: e.target.value })}
                      className="leading-7 font-normal"
                    />
                  </label>
                  {area("Keterangan Indonesia · opsional", block.caption, (text) =>
                    patch(index, { caption: text }),
                  )}
                  {area(
                    "Keterangan Jepang · opsional",
                    block.japaneseCaption,
                    (text) => patch(index, { japaneseCaption: text }),
                    true,
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      ))}
      <div className="flex flex-wrap items-end gap-4 rounded-lg border-[3px] border-dashed border-neo-ink bg-neo-paper p-4 sm:p-5">
        <label className="grid min-w-48 flex-1 gap-2 text-sm font-bold">
          Jenis blok baru
          <EditorSelect
            value={nextType}
            onChange={(e) => setNextType(e.target.value as BlockType)}
          >
            {Object.entries(TYPES).map(([type, label]) => (
              <option key={type} value={type}>
                {label}
              </option>
            ))}
          </EditorSelect>
        </label>
        <button
          type="button"
          disabled={blocks.length >= 120}
          onClick={() => commit([...blocks, newBlock(nextType)])}
          className="neo-button cursor-pointer bg-neo-yellow"
        >
          <Plus className="size-4" strokeWidth={2.5} aria-hidden="true" />
          Tambah blok
        </button>
      </div>
    </div>
  );
}
