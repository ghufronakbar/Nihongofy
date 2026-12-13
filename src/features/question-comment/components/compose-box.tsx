"use client";

import { useCallback, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { ImagePlus, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { CommentAvatar } from "./comment-body";
import { useCommentImageUpload } from "./comment-image-uploader";

/**
 * Kotak tulis ala media sosial: avatar, textarea tanpa bingkai yang tumbuh
 * mengikuti isi, pratinjau gambar, lalu satu baris alat (gambar, sisa karakter,
 * tombol kirim). Hanya tampilan; validasi dan pengiriman tetap milik form
 * pemanggil (react-hook-form + zod). Ctrl/Cmd+Enter mengirim form.
 */
export function ComposeBox({
  author,
  textarea,
  text,
  maxLength,
  placeholder,
  label,
  images,
  onImagesChange,
  submitLabel,
  pendingLabel = "Mengirim...",
  isPending,
  error,
  context,
  hint,
  onCancel,
  autoFocus = false,
  size = "default",
  inputId,
}: {
  /** Penulis yang sedang menulis; tanpa ini kotak tampil tanpa avatar (mis. balasan di dalam thread). */
  author?: { displayName: string; avatarUrl: string | null } | null;
  textarea: UseFormRegisterReturn;
  text: string;
  maxLength: number;
  placeholder: string;
  label: string;
  images: string[];
  onImagesChange: (urls: string[]) => void;
  submitLabel: string;
  pendingLabel?: string;
  isPending: boolean;
  error?: string;
  /** Baris kecil di atas textarea, mis. "Membalas @nama". */
  context?: ReactNode;
  /** Keterangan kecil di baris alat, mis. visibilitas akun. */
  hint?: ReactNode;
  onCancel?: () => void;
  autoFocus?: boolean;
  /** `large` untuk kotak postingan baru di atas feed. */
  size?: "default" | "large";
  /** Id textarea, mis. agar tombol "balas" di tempat lain bisa memfokuskannya. */
  inputId?: string;
}) {
  const element = useRef<HTMLTextAreaElement | null>(null);
  const upload = useCommentImageUpload({ value: images, onChange: onImagesChange });
  const { ref: registerRef } = textarea;

  const setRef = useCallback(
    (node: HTMLTextAreaElement | null) => {
      element.current = node;
      registerRef(node);
    },
    [registerRef],
  );

  // Tinggi mengikuti isi, termasuk saat form di-reset menjadi kosong.
  useLayoutEffect(() => {
    const node = element.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${node.scrollHeight}px`;
  }, [text]);

  const remaining = maxLength - text.length;
  const nearLimit = remaining <= Math.min(200, Math.round(maxLength * 0.1));
  // Teks wajib diisi (schema postingan dan komentar sama-sama `min(1)` setelah trim).
  const empty = text.trim().length === 0;

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <div className="flex gap-3">
      {author ? (
        <div className="pt-1">
          <CommentAvatar author={author} size="lg" />
        </div>
      ) : null}
      <div className="min-w-0 flex-1">
        {context ? <div className="mb-1 text-xs font-semibold text-foreground/60">{context}</div> : null}
        <textarea
          {...textarea}
          ref={setRef}
          id={inputId}
          rows={1}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-label={label}
          aria-invalid={Boolean(error)}
          autoFocus={autoFocus}
          onKeyDown={onKeyDown}
          className={cn(
            "block w-full resize-none overflow-hidden bg-transparent py-2 leading-7 text-neo-ink outline-none placeholder:text-foreground/45",
            size === "large" ? "min-h-14 text-lg" : "min-h-11 text-base",
          )}
        />
        {error ? <p className="mt-1 text-xs font-semibold text-destructive">{error}</p> : null}

        {images.length > 0 ? (
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {images.map((url) => (
              <div key={url} className="relative aspect-square overflow-hidden rounded-lg border-2 border-neo-ink">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" className="size-full object-cover" />
                <button
                  type="button"
                  onClick={() => upload.removeImage(url)}
                  className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full border-2 border-neo-ink bg-white text-neo-ink transition-colors hover:bg-neo-coral"
                  aria-label="Hapus gambar"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        ) : null}
        {upload.error ? <p className="mt-1 text-xs font-semibold text-destructive">{upload.error}</p> : null}

        <div className="mt-2 flex flex-wrap items-center gap-2 border-t-2 border-neo-ink/10 pt-2">
          <button
            type="button"
            onClick={upload.openPicker}
            disabled={upload.isUploading || !upload.canAddMore}
            title={upload.canAddMore ? "Tambah gambar" : "Gambar sudah maksimal"}
            aria-label="Tambah gambar"
            className="grid size-9 place-items-center rounded-full text-neo-blue transition-colors hover:bg-neo-paper disabled:opacity-40"
          >
            {upload.isUploading ? (
              <Loader2 className="size-5 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="size-5" aria-hidden="true" />
            )}
          </button>
          {upload.input}
          {hint ? <p className="min-w-0 flex-1 text-xs font-semibold text-foreground/55">{hint}</p> : <span className="flex-1" />}
          {nearLimit ? (
            <span
              className={cn("font-mono text-xs font-bold tabular-nums", remaining < 0 ? "text-destructive" : "text-foreground/60")}
              aria-live="polite"
            >
              {remaining}
            </span>
          ) : null}
          {onCancel ? (
            <button
              type="button"
              onClick={onCancel}
              disabled={isPending}
              className="min-h-9 rounded-full px-3 text-sm font-bold text-foreground/70 hover:bg-neo-paper"
            >
              Batal
            </button>
          ) : null}
          <button
            type="submit"
            disabled={isPending || upload.isUploading || empty}
            className="neo-button min-h-9 rounded-full bg-neo-blue px-5 py-1.5 text-sm"
          >
            {isPending ? pendingLabel : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
