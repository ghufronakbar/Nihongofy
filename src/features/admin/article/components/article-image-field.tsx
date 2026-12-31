"use client";

import { type DragEvent, type Ref, useEffect, useId, useRef, useState } from "react";
import { ImageOff, ImageUp, RefreshCw, Trash2, X } from "lucide-react";
import { ARTICLE_IMAGE_ACCEPT } from "@/constants/storage";
import { ArticleImageSchema } from "@/features/article/schemas";
import { cn } from "@/lib/utils";
import { createArticleImageUploadAction } from "../media-actions";
import { ArticleImageUploadSchema } from "../schemas";
import { EditorInput } from "./fields";

// XMLHttpRequest, bukan fetch: fetch tidak melaporkan kemajuan unggahan.
function putFile({
  uploadUrl,
  contentType,
  file,
  signal,
  onProgress,
}: {
  uploadUrl: string;
  contentType: string;
  file: File;
  signal: AbortSignal;
  onProgress: (percent: number) => void;
}) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    const fail = () => reject(new Error("Unggahan gagal."));
    request.open("PUT", uploadUrl);
    request.setRequestHeader("Content-Type", contentType);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : fail());
    request.onerror = fail;
    request.onabort = fail;
    signal.addEventListener("abort", () => request.abort(), { once: true });
    request.send(file);
  });
}

export function ArticleImageField({
  label,
  value,
  onChange,
  onUploadingChange,
  hint,
  error,
  inputRef,
}: {
  label: string;
  value: string;
  onChange: (src: string) => void;
  onUploadingChange: (uploading: boolean) => void;
  hint?: string;
  error?: string;
  inputRef?: Ref<HTMLInputElement>;
}) {
  const id = useId();
  const [upload, setUpload] = useState<{ preview: string; percent: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  // Selama alamat diketik, pratinjau menahan gambar lama supaya alamat yang
  // belum selesai tidak ikut diminta ke server orang lain.
  const [heldSrc, setHeldSrc] = useState<string | null>(null);
  const activeUpload = useRef<AbortController | null>(null);
  // Isi artikel bisa berubah selama unggahan berjalan. Memakai `onChange` saat
  // unggahan dimulai akan menimpa perubahan itu dengan isi lama.
  const latestOnChange = useRef(onChange);

  useEffect(() => {
    latestOnChange.current = onChange;
  });
  useEffect(() => () => activeUpload.current?.abort(), []);

  async function uploadFile(file: File) {
    setProblem(null);
    const checked = ArticleImageUploadSchema.safeParse({
      contentType: file.type,
      byteLength: file.size,
    });
    if (!checked.success) {
      setProblem(checked.error.issues[0]?.message ?? "Gambar tidak valid.");
      return;
    }

    activeUpload.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    const preview = URL.createObjectURL(file);
    activeUpload.current = controller;
    setUpload({ preview, percent: 0 });
    onUploadingChange(true);
    try {
      const signed = await createArticleImageUploadAction(checked.data);
      if (signal.aborted) return;
      if (!signed.ok) {
        setProblem(signed.message);
        return;
      }
      await putFile({
        ...signed,
        file,
        signal,
        onProgress: (percent) => setUpload({ preview, percent }),
      });
      if (signal.aborted) return;
      setHeldSrc(null);
      setBrokenSrc(null);
      latestOnChange.current(signed.url);
    } catch {
      if (!signal.aborted) setProblem("Gambar gagal diunggah. Periksa koneksi, lalu coba lagi.");
    } finally {
      URL.revokeObjectURL(preview);
      onUploadingChange(false);
      if (activeUpload.current === controller) {
        activeUpload.current = null;
        setUpload(null);
      }
    }
  }

  function onDragOver(event: DragEvent) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "copy";
    setIsDragging(true);
  }
  function onDragLeave(event: DragEvent) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
  }
  function onDrop(event: DragEvent) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    const { files } = event.dataTransfer;
    if (files.length === 1) void uploadFile(files[0]);
    else setProblem("Lepaskan satu gambar saja.");
  }

  const src = heldSrc ?? value;
  const checkedSrc = src ? ArticleImageSchema.safeParse(src) : null;
  const imageSrc = upload?.preview ?? (checkedSrc?.success ? src : null);
  const message =
    problem ?? checkedSrc?.error?.issues[0]?.message ?? (src || upload ? undefined : error);
  const focusRing =
    "peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-4 peer-focus-visible:outline-neo-ink";

  return (
    <div role="group" aria-labelledby={`${id}-label`} className="grid min-w-0 content-start gap-4">
      <div className="relative grid gap-2">
        <span id={`${id}-label`} className="text-sm font-bold">
          {label}
        </span>
        <input
          id={`${id}-file`}
          type="file"
          accept={ARTICLE_IMAGE_ACCEPT}
          aria-label={`Pilih file untuk ${label.toLowerCase()}`}
          aria-describedby={`${id}-hint`}
          className="peer sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void uploadFile(file);
          }}
        />
        {imageSrc ? (
          <div
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            className={cn(
              "overflow-hidden rounded-lg border-[3px] border-neo-ink bg-white shadow-neo-sm",
              focusRing,
            )}
          >
            <div className="relative grid aspect-video place-items-center bg-neo-paper">
              {imageSrc === brokenSrc ? (
                <p className="flex max-w-xs flex-col items-center gap-3 p-4 text-center text-sm font-bold">
                  <ImageOff className="size-8" aria-hidden="true" />
                  Gambar tidak bisa dimuat. Unggah ulang atau periksa alamatnya.
                </p>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageSrc}
                  alt={`Pratinjau ${label.toLowerCase()}`}
                  loading="lazy"
                  onError={() => setBrokenSrc(imageSrc)}
                  className="absolute inset-0 size-full object-contain"
                />
              )}
              {isDragging && (
                <p className="pointer-events-none absolute inset-0 grid place-items-center bg-neo-yellow p-4 text-center text-base font-black">
                  Lepaskan untuk mengganti gambar
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t-[3px] border-neo-ink p-3">
              {upload ? (
                <>
                  <div className="grid min-w-32 flex-1 gap-1.5">
                    <span className="text-xs font-bold tabular-nums">
                      Mengunggah {upload.percent}%
                    </span>
                    <div
                      role="progressbar"
                      aria-label={`Mengunggah ${label.toLowerCase()}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={upload.percent}
                      className="h-4 border-2 border-neo-ink bg-white"
                    >
                      <div
                        className="h-full bg-neo-green transition-[width] motion-reduce:transition-none"
                        style={{ width: `${upload.percent}%` }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => activeUpload.current?.abort()}
                    className="neo-button cursor-pointer bg-white px-4 text-xs"
                  >
                    <X className="size-4" aria-hidden="true" />
                    Batalkan
                  </button>
                </>
              ) : (
                <>
                  <label
                    htmlFor={`${id}-file`}
                    className="neo-button cursor-pointer bg-neo-blue px-4 text-xs"
                  >
                    <RefreshCw className="size-4" aria-hidden="true" />
                    Ganti gambar
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setProblem(null);
                      onChange("");
                    }}
                    className="neo-button cursor-pointer bg-white px-4 text-xs"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Hapus
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <label
            htmlFor={`${id}-file`}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            className={cn(
              "flex min-h-56 cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-[3px] border-dashed border-neo-ink p-6 text-center transition-colors",
              isDragging ? "border-solid bg-neo-yellow" : "bg-neo-paper hover:bg-neo-yellow/30",
              focusRing,
            )}
          >
            <ImageUp className="size-9" aria-hidden="true" />
            <span className="text-base font-black">
              {isDragging ? "Lepaskan gambar di sini" : "Tarik gambar ke sini"}
            </span>
            <span className="neo-button bg-neo-blue px-4 text-xs">Pilih dari perangkat</span>
          </label>
        )}
        <p id={`${id}-hint`} className="text-xs leading-5 font-medium text-foreground/75">
          JPG, PNG, atau WebP, maksimal 5 MB. {hint}
        </p>
        {message && (
          <p role="alert" className="text-sm font-bold text-destructive">
            {message}
          </p>
        )}
      </div>
      <div className="grid gap-2">
        <label htmlFor={`${id}-src`} className="text-sm font-bold">
          Atau pakai alamat gambar
        </label>
        <EditorInput
          id={`${id}-src`}
          ref={inputRef}
          value={value}
          placeholder="https:// atau /articles/nama-file.jpg"
          onFocus={() => setHeldSrc(value)}
          onBlur={() => setHeldSrc(null)}
          onChange={(event) => {
            setProblem(null);
            onChange(event.target.value);
          }}
        />
      </div>
    </div>
  );
}
