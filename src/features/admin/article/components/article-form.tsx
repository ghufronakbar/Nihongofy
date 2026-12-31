"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, FileText, Plus, Save, Send, Trash2 } from "lucide-react";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { ARTICLE_LEVELS, ArticleBodySchema, ArticleImageSchema } from "@/features/article/schemas";
import { ArticleReader } from "@/features/article/components/article-reader";
import { slugifyArticleValue } from "@/features/article/lib/body-text";
import { cn } from "@/lib/utils";
import { createArticleAction, updateArticleAction } from "../actions";
import { CreateArticleSchema, type CreateArticleInput } from "../schemas";
import { ArticleBlockEditor } from "./article-block-editor";
import { ArticleImageField } from "./article-image-field";
import {
  EditorCheckbox,
  EditorIconButton,
  EditorInput,
  EditorSelect,
  EditorTextarea,
} from "./fields";

const EMPTY: CreateArticleInput = {
  slug: "",
  title: "",
  excerpt: "",
  titleJa: "",
  excerptJa: "",
  readingLevel: "",
  bodyJson: JSON.stringify([{ type: "paragraph", key: "opening", text: "", japanese: "" }]),
  glossary: [],
  coverImage: "",
  coverAlt: "",
  coverCredit: "",
  coverCreditUrl: "",
  authorName: "Redaksi Nihongofy",
  authorRole: "Tim editorial",
  category: "Kehidupan Sehari-hari",
  tags: [],
  readTime: 5,
  isFeatured: false,
  discussionEnabled: true,
  status: "DRAFT",
};
const SECTION = "neo-surface grid gap-5 p-5 sm:p-6 [&_[data-slot=field-label]]:font-bold";
const SECTION_TITLE = "text-xl font-black";
const TAB =
  "inline-flex min-h-11 cursor-pointer items-center gap-2 px-4 text-sm font-extrabold transition-colors focus-visible:-outline-offset-4 disabled:cursor-not-allowed disabled:opacity-50";

export function ArticleForm({
  articleId,
  defaultValues,
  knownTags,
  liveStatus,
  slugLocked = false,
  hasDraft = false,
}: {
  articleId?: number;
  defaultValues?: CreateArticleInput;
  knownTags: string[];
  liveStatus?: string;
  slugLocked?: boolean;
  hasDraft?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [preview, setPreview] = useState(false);
  const [activeUploads, setActiveUploads] = useState(0);
  const isUploading = activeUploads > 0;
  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CreateArticleInput>({
    resolver: zodResolver(CreateArticleSchema),
    defaultValues: defaultValues ?? EMPTY,
  });
  const values = useWatch({ control });
  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(values.bodyJson ?? "[]");
  } catch {
    parsedBody = null;
  }
  const body = ArticleBodySchema.safeParse(parsedBody);
  const cover = ArticleImageSchema.safeParse(values.coverImage);
  const versionState = hasDraft
    ? { text: "Ada perubahan yang belum terbit", color: "bg-neo-yellow" }
    : liveStatus === "PUBLISHED"
      ? { text: "Sudah terbit", color: "bg-neo-green" }
      : { text: "Draf, hanya terlihat admin", color: "bg-white" };
  function onUploadingChange(uploading: boolean) {
    setActiveUploads((count) => count + (uploading ? 1 : -1));
  }
  function onSubmit(data: CreateArticleInput) {
    setNotice(null);
    startTransition(async () => {
      try {
        const result = articleId
          ? await updateArticleAction({ ...data, id: articleId })
          : await createArticleAction(data);
        if (!result.ok) {
          setNotice({ ok: false, text: result.message });
          return;
        }
        reset(data);
        setNotice({
          ok: true,
          text:
            data.status === "PUBLISHED"
              ? "Artikel berhasil diterbitkan."
              : "Draf tersimpan. Perubahan draf tetap privat.",
        });
        if (!articleId) router.replace(`/admin/article/${result.id}`);
        else router.refresh();
      } catch {
        setNotice({
          ok: false,
          text: "Artikel belum tersimpan. Coba kembali; isianmu tetap ada.",
        });
      }
    });
  }
  function save(status: "DRAFT" | "PUBLISHED") {
    setValue("status", status);
    void handleSubmit(onSubmit, () => {
      setPreview(false);
      setNotice({
        ok: false,
        text: "Periksa field yang ditandai sebelum menyimpan.",
      });
    })();
  }
  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      // Gambar yang meleset dari area unggah tidak boleh dibuka browser, karena
      // halaman editor akan tergantikan dan isian yang belum disimpan hilang.
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "none";
      }}
      className="grid gap-6"
    >
      <div className="neo-surface flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex overflow-clip rounded-lg border-2 border-neo-ink bg-white text-neo-ink shadow-neo-sm">
          <button
            type="button"
            aria-pressed={!preview}
            onClick={() => setPreview(false)}
            className={cn(TAB, !preview ? "bg-neo-yellow" : "hover:bg-neo-paper")}
          >
            <FileText className="size-4" aria-hidden="true" />
            Tulis
          </button>
          <button
            type="button"
            aria-pressed={preview}
            disabled={isUploading}
            onClick={() => setPreview(true)}
            className={cn(
              TAB,
              "border-l-2 border-neo-ink",
              preview ? "bg-neo-yellow" : "enabled:hover:bg-neo-paper",
            )}
          >
            <Eye className="size-4" aria-hidden="true" />
            Pratinjau
          </button>
        </div>
        <span
          className={cn(
            "border-2 border-neo-ink px-2.5 py-1 text-xs font-extrabold text-neo-ink",
            versionState.color,
          )}
        >
          {versionState.text}
        </span>
      </div>
      <fieldset disabled={isPending} className="contents">
        {preview ? (
          <div className="grid gap-6">
            <div className="neo-surface p-5 sm:p-6">
              <p className="text-sm font-bold text-foreground/75">
                Pratinjau, hanya terlihat olehmu
              </p>
              <h2 className="mt-3 text-3xl">{values.title || "Judul artikel"}</h2>
              <p className="mt-3 max-w-3xl leading-7 text-foreground/80">{values.excerpt}</p>
            </div>
            {cover.success && (
              // Potongannya sama dengan halaman artikel publik.
              <div className="relative aspect-[16/8] overflow-hidden rounded-lg border-[3px] border-neo-ink bg-neo-blue shadow-neo sm:aspect-[16/6.5]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cover.data}
                  alt={values.coverAlt ?? ""}
                  className="absolute inset-0 size-full object-cover object-[center_58%]"
                />
              </div>
            )}
            {body.success ? (
              <ArticleReader
                blocks={body.data}
                hasJapanese={Boolean(values.titleJa)}
                glossary={values.glossary?.filter(
                  (
                    entry,
                  ): entry is NonNullable<typeof entry> & {
                    word: string;
                    meaning: string;
                  } => Boolean(entry?.word && entry.meaning),
                )}
                contextKey="admin-preview"
                preview
              />
            ) : (
              <p className="border-[3px] border-neo-ink bg-neo-yellow p-5 text-sm font-bold text-neo-ink shadow-neo-sm">
                Lengkapi isi setiap blok untuk melihat pratinjau.
              </p>
            )}
          </div>
        ) : (
          <>
            <section className={SECTION}>
              <h2 className={SECTION_TITLE}>Identitas artikel</h2>
              <Field>
                <FieldLabel htmlFor="title">Judul Indonesia</FieldLabel>
                <EditorInput
                  id="title"
                  aria-invalid={Boolean(errors.title)}
                  {...register("title")}
                />
                <FieldError errors={[errors.title]} />
              </Field>
              <Field>
                <FieldLabel htmlFor="excerpt">Ringkasan Indonesia</FieldLabel>
                <EditorTextarea
                  id="excerpt"
                  rows={3}
                  aria-invalid={Boolean(errors.excerpt)}
                  {...register("excerpt")}
                />
                <FieldError errors={[errors.excerpt]} />
              </Field>
              <Field>
                <FieldLabel htmlFor="slug">Alamat artikel</FieldLabel>
                <div className="flex flex-wrap gap-3 sm:flex-nowrap">
                  <EditorInput
                    id="slug"
                    readOnly={slugLocked}
                    aria-invalid={Boolean(errors.slug)}
                    {...register("slug")}
                  />
                  {!slugLocked && (
                    <button
                      type="button"
                      onClick={() =>
                        setValue("slug", slugifyArticleValue(values.title ?? ""), {
                          shouldValidate: true,
                        })
                      }
                      className="neo-button shrink-0 cursor-pointer bg-white px-4 text-xs"
                    >
                      Buat dari judul
                    </button>
                  )}
                </div>
                {slugLocked && (
                  <FieldDescription>
                    Alamat dikunci karena artikel ini sudah pernah terbit.
                  </FieldDescription>
                )}
                <FieldError errors={[errors.slug]} />
              </Field>
            </section>
            <section className={SECTION}>
              <h2 className={SECTION_TITLE}>Sampul</h2>
              <div className="grid gap-5 lg:grid-cols-2">
                <Controller
                  control={control}
                  name="coverImage"
                  render={({ field }) => (
                    <ArticleImageField
                      label="Gambar sampul"
                      hint="Paling pas 1600 × 900. Halaman artikel memotong bagian atas dan bawahnya."
                      value={field.value}
                      onChange={field.onChange}
                      onUploadingChange={onUploadingChange}
                      error={errors.coverImage?.message}
                      inputRef={field.ref}
                    />
                  )}
                />
                <div className="grid content-start gap-5">
                  <Field>
                    <FieldLabel htmlFor="coverAlt">
                      Deskripsi sampul untuk pembaca layar
                    </FieldLabel>
                    <EditorTextarea
                      id="coverAlt"
                      rows={2}
                      aria-invalid={Boolean(errors.coverAlt)}
                      {...register("coverAlt")}
                    />
                    <FieldError errors={[errors.coverAlt]} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="coverCredit">Kredit foto · opsional</FieldLabel>
                    <EditorInput
                      id="coverCredit"
                      aria-invalid={Boolean(errors.coverCredit)}
                      {...register("coverCredit")}
                    />
                    <FieldError errors={[errors.coverCredit]} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="coverCreditUrl">
                      Tautan sumber atau lisensi · opsional
                    </FieldLabel>
                    <EditorInput
                      id="coverCreditUrl"
                      placeholder="https://"
                      aria-invalid={Boolean(errors.coverCreditUrl)}
                      {...register("coverCreditUrl")}
                    />
                    <FieldError errors={[errors.coverCreditUrl]} />
                  </Field>
                </div>
              </div>
            </section>
            <section className={SECTION}>
              <div>
                <h2 className={SECTION_TITLE}>Versi Jepang</h2>
                <p className="mt-1 max-w-3xl text-sm leading-6 text-foreground/75">
                  Opsional. Untuk bacaan bilingual, lengkapi judul, ringkasan, dan pasangan Jepang
                  pada setiap blok.
                </p>
              </div>
              <Field>
                <FieldLabel htmlFor="titleJa">Judul Jepang</FieldLabel>
                <EditorInput
                  id="titleJa"
                  lang="ja"
                  aria-invalid={Boolean(errors.titleJa)}
                  {...register("titleJa")}
                />
                <FieldError errors={[errors.titleJa]} />
              </Field>
              <Field>
                <FieldLabel htmlFor="excerptJa">Ringkasan Jepang</FieldLabel>
                <EditorTextarea
                  id="excerptJa"
                  lang="ja"
                  rows={3}
                  aria-invalid={Boolean(errors.excerptJa)}
                  {...register("excerptJa")}
                />
                <FieldError errors={[errors.excerptJa]} />
              </Field>
              <Field>
                <FieldLabel htmlFor="readingLevel">Perkiraan level bacaan Jepang</FieldLabel>
                <EditorSelect
                  id="readingLevel"
                  aria-invalid={Boolean(errors.readingLevel)}
                  {...register("readingLevel")}
                  className="max-w-sm"
                >
                  <option value="">Tanpa level / Indonesia saja</option>
                  {ARTICLE_LEVELS.map((level) => (
                    <option key={level}>{level}</option>
                  ))}
                </EditorSelect>
                <FieldDescription>
                  Level mengikuti kesulitan teks Jepang, bukan topik ujiannya.
                </FieldDescription>
                <FieldError errors={[errors.readingLevel]} />
              </Field>
            </section>
            <section className="grid gap-5">
              <div>
                <h2 className={SECTION_TITLE}>Isi bacaan</h2>
                <p className="mt-1 max-w-3xl text-sm leading-6 text-foreground/75">
                  Furigana: tulis {"{漢字|かんじ}"}. Pasangan Indonesia dan Jepang tetap berada
                  dalam satu blok.
                </p>
                <p className="mt-1 max-w-3xl text-sm leading-6 text-foreground/75">
                  Pilih teks lalu tekan tombol format, atau tulis langsung: **tebal**, *miring*,
                  [teks](https://alamat). Untuk halaman di situs ini cukup [Bunpou](/bunpou).
                </p>
              </div>
              <Controller
                control={control}
                name="bodyJson"
                render={({ field }) => (
                  <ArticleBlockEditor
                    value={field.value}
                    onChange={field.onChange}
                    isUploading={isUploading}
                    onUploadingChange={onUploadingChange}
                  />
                )}
              />
              <FieldError
                errors={[errors.bodyJson]}
                className="border-2 border-neo-ink bg-neo-coral px-4 py-3 font-bold text-neo-ink"
              />
            </section>
            <section className={SECTION}>
              <h2 className={SECTION_TITLE}>Kosakata pilihan</h2>
              <Controller
                control={control}
                name="glossary"
                render={({ field }) => (
                  <div className="grid gap-5">
                    {field.value.map((entry, index) => (
                      <div
                        key={index}
                        className="grid items-end gap-4 border-b-2 border-neo-ink pb-5 sm:grid-cols-[1fr_1fr_auto]"
                      >
                        <label className="grid gap-2 text-sm font-bold">
                          Kata Jepang
                          <EditorInput
                            className="font-normal"
                            lang="ja"
                            value={entry.word}
                            onChange={(e) =>
                              field.onChange(
                                field.value.map((item, i) =>
                                  i === index ? { ...item, word: e.target.value } : item,
                                ),
                              )
                            }
                          />
                        </label>
                        <label className="grid gap-2 text-sm font-bold">
                          Arti Indonesia
                          <EditorInput
                            className="font-normal"
                            value={entry.meaning}
                            onChange={(e) =>
                              field.onChange(
                                field.value.map((item, i) =>
                                  i === index ? { ...item, meaning: e.target.value } : item,
                                ),
                              )
                            }
                          />
                        </label>
                        <label className="grid gap-2 text-sm font-bold sm:col-span-2">
                          Catatan · opsional
                          <EditorInput
                            className="font-normal"
                            value={entry.note ?? ""}
                            onChange={(e) =>
                              field.onChange(
                                field.value.map((item, i) =>
                                  i === index ? { ...item, note: e.target.value } : item,
                                ),
                              )
                            }
                          />
                        </label>
                        <EditorIconButton
                          aria-label={`Hapus kosakata ${index + 1}`}
                          onClick={() => field.onChange(field.value.filter((_, i) => i !== index))}
                          className="hover:bg-neo-coral sm:size-11"
                        >
                          <Trash2 className="size-4" strokeWidth={2.5} aria-hidden="true" />
                        </EditorIconButton>
                      </div>
                    ))}
                    <button
                      type="button"
                      disabled={field.value.length >= 40}
                      onClick={() => field.onChange([...field.value, { word: "", meaning: "" }])}
                      className="neo-button w-fit cursor-pointer bg-neo-yellow"
                    >
                      <Plus className="size-4" strokeWidth={2.5} aria-hidden="true" />
                      Tambah kosakata
                    </button>
                  </div>
                )}
              />
              <FieldError errors={[errors.glossary]} />
            </section>
            <section className={cn(SECTION, "sm:grid-cols-2")}>
              <h2 className={cn(SECTION_TITLE, "sm:col-span-2")}>Penulis dan pengelompokan</h2>
              {(
                [
                  { name: "authorName", label: "Nama penulis" },
                  { name: "authorRole", label: "Peran penulis" },
                  { name: "category", label: "Kategori utama" },
                ] as const
              ).map((item) => (
                <Field key={item.name}>
                  <FieldLabel htmlFor={item.name}>{item.label}</FieldLabel>
                  <EditorInput
                    id={item.name}
                    aria-invalid={Boolean(errors[item.name])}
                    {...register(item.name)}
                  />
                  <FieldError errors={[errors[item.name]]} />
                </Field>
              ))}
              <Field>
                <FieldLabel htmlFor="readTime">Estimasi menit membaca</FieldLabel>
                <EditorInput
                  id="readTime"
                  aria-invalid={Boolean(errors.readTime)}
                  type="number"
                  min={1}
                  max={120}
                  {...register("readTime", { valueAsNumber: true })}
                />
                <FieldError errors={[errors.readTime]} />
              </Field>
              <Controller
                control={control}
                name="tags"
                render={({ field }) => (
                  <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="tags">Tag topik</FieldLabel>
                    <EditorInput
                      id="tags"
                      defaultValue={field.value.join(", ")}
                      onChange={(e) =>
                        field.onChange(
                          e.target.value
                            .split(",")
                            .map((tag) => tag.trim())
                            .filter(Boolean),
                        )
                      }
                    />
                    <FieldDescription>
                      Pisahkan dengan koma. Tag tersedia: {knownTags.join(", ") || "belum ada"}.
                    </FieldDescription>
                    <FieldError errors={[errors.tags]} />
                  </Field>
                )}
              />
              <div className="flex flex-wrap gap-4 sm:col-span-2">
                <EditorCheckbox label="Pilihan redaksi" {...register("isFeatured")} />
                <EditorCheckbox label="Buka diskusi pembaca" {...register("discussionEnabled")} />
              </div>
            </section>
          </>
        )}
        <div className="neo-surface grid gap-4 p-4 sm:p-5">
          {notice && (
            <p
              role="status"
              className={cn(
                "border-2 border-neo-ink px-4 py-3 text-sm font-bold text-neo-ink",
                notice.ok ? "bg-neo-green" : "bg-neo-coral",
              )}
            >
              {notice.text}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-sm text-sm leading-6 text-foreground/75">
              {isUploading
                ? "Tunggu unggahan gambar selesai sebelum menyimpan."
                : "Menyimpan draf tidak mengubah versi artikel yang sedang dibaca publik."}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={isPending || isUploading}
                onClick={() => save("DRAFT")}
                className="neo-button cursor-pointer bg-white"
              >
                <Save className="size-4" aria-hidden="true" />
                Simpan draf
              </button>
              <button
                type="button"
                disabled={isPending || isUploading}
                onClick={() => save("PUBLISHED")}
                className="neo-button cursor-pointer bg-neo-blue text-neo-ink"
              >
                <Send className="size-4" aria-hidden="true" />
                {isPending ? "Menyimpan..." : "Terbitkan"}
              </button>
            </div>
          </div>
        </div>
      </fieldset>
    </form>
  );
}
