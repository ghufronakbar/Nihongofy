"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Bookmark, Heart, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { recordArticleViewAction, toggleArticleInteractionAction } from "../actions";
import { formatArticleCount } from "../lib/format";

const actionClass = "neo-button min-h-11 px-3 text-xs text-neo-ink sm:px-4 sm:text-sm";

async function copyUrl(url: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(url);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = url;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  document.body.removeChild(textarea);
  if (!copied) throw new Error("copy-failed");
}

export function ArticleActions({
  slug,
  title,
  excerpt,
  initialSaved,
  initialFavorited,
  initialFavoriteCount,
  isAuthenticated,
}: {
  slug: string;
  title: string;
  excerpt: string;
  initialSaved: boolean;
  initialFavorited: boolean;
  initialFavoriteCount: number;
  isAuthenticated: boolean;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [favorited, setFavorited] = useState(initialFavorited);
  const [favoriteCount, setFavoriteCount] = useState(initialFavoriteCount);
  const [notice, setNotice] = useState("");
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [isPending, startTransition] = useTransition();
  const loginHref = `/login?next=${encodeURIComponent(`/article/${slug}`)}`;

  useEffect(() => {
    if (!isAuthenticated) return;
    void recordArticleViewAction({ slug }).catch(() => undefined);
  }, [isAuthenticated, slug]);

  function toggle(kind: "saved" | "favorited") {
    setNotice("");
    setRequiresAuth(false);

    startTransition(async () => {
      try {
        const result = await toggleArticleInteractionAction({
          slug,
          kind,
          value: kind === "saved" ? !saved : !favorited,
        });
        if (!result.ok) {
          setNotice(result.message);
          setRequiresAuth("requiresAuth" in result && result.requiresAuth === true);
          return;
        }

        if (kind === "saved") {
          setSaved(result.value);
          setNotice(
            result.value ? "Artikel disimpan ke akunmu." : "Artikel dihapus dari simpanan.",
          );
        } else {
          setFavorited(result.value);
          setFavoriteCount(result.favoriteCount);
          setNotice(result.value ? "Artikel disukai." : "Artikel tidak lagi disukai.");
        }
      } catch {
        setNotice("Perubahan belum tersimpan. Periksa koneksi dan coba lagi.");
      }
    });
  }

  async function shareArticle() {
    const url = new URL(`/article/${slug}`, window.location.origin).href;
    setNotice("");
    setRequiresAuth(false);

    if (navigator.share) {
      try {
        await navigator.share({ title, text: excerpt, url });
        setNotice("Menu berbagi sudah dibuka.");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }

    try {
      await copyUrl(url);
      setNotice("Tautan artikel sudah disalin.");
    } catch {
      setNotice("Tautan belum dapat disalin. Salin alamat halaman dari browser.");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => toggle("favorited")}
          disabled={isPending}
          aria-pressed={favorited}
          className={cn(actionClass, favorited ? "bg-neo-coral" : "bg-white hover:bg-neo-paper")}
        >
          <Heart className={cn("size-5", favorited && "fill-current")} aria-hidden="true" />
          {favorited ? "Disukai" : "Sukai"}
          <span className="font-mono">{formatArticleCount(favoriteCount)}</span>
        </button>
        <button
          type="button"
          onClick={() => toggle("saved")}
          disabled={isPending}
          aria-pressed={saved}
          className={cn(actionClass, saved ? "bg-neo-blue" : "bg-white hover:bg-neo-paper")}
        >
          <Bookmark className={cn("size-5", saved && "fill-current")} aria-hidden="true" />
          {saved ? "Tersimpan" : "Simpan"}
        </button>
        <button
          type="button"
          onClick={shareArticle}
          className={cn(actionClass, "bg-white hover:bg-neo-paper")}
        >
          <Share2 className="size-5" aria-hidden="true" />
          Bagikan
        </button>
      </div>

      <div className="mt-3 min-h-5 text-xs font-semibold text-foreground/70" aria-live="polite">
        {notice}
        {requiresAuth ? (
          <>
            {" "}
            <Link href={loginHref} prefetch={false} className="font-black underline decoration-2 underline-offset-4">
              Masuk sekarang
            </Link>
          </>
        ) : null}
      </div>
    </div>
  );
}
