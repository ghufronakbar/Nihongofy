"use client";

import { useEffect, useRef } from "react";

/**
 * Shortcut keyboard Gentsuki: V = benar/hafal, X = salah/belum hafal, panah
 * kiri/kanan = soal atau kartu sebelumnya/berikutnya, Spasi/Enter = aksi utama
 * (balik kartu, soal berikutnya).
 */
export type ShortcutKey = "v" | "x" | "ArrowLeft" | "ArrowRight" | "Space" | "Enter";
export type ShortcutHandlers = Partial<Record<ShortcutKey, () => void>>;

export function shortcutKeyOf(key: string): ShortcutKey | null {
  if (key === " " || key === "Spacebar") return "Space";
  if (key === "Enter" || key === "ArrowLeft" || key === "ArrowRight") return key;
  const lower = key.toLowerCase();
  return lower === "v" || lower === "x" ? lower : null;
}

// Checkbox (mis. "Lanjut otomatis") tidak boleh mematikan V/X setelah diklik.
const CLICKABLE_INPUT_TYPES = new Set(["checkbox", "radio", "button", "submit", "reset", "range"]);

/**
 * `true` bila shortcut tidak boleh jalan untuk target ini: sedang mengetik,
 * berada di dialog (mis. lightbox gambar), atau Spasi/Enter pada tombol/tautan
 * yang punya aksi bawaannya sendiri.
 */
export function shortcutBlockedFor(target: EventTarget | null, key: ShortcutKey): boolean {
  if (!(target instanceof Element)) return false;
  if (target instanceof HTMLElement && target.isContentEditable) return true;
  if (target instanceof HTMLInputElement && !CLICKABLE_INPUT_TYPES.has(target.type)) return true;
  if (target.tagName === "TEXTAREA" || target.tagName === "SELECT") return true;
  if (target.closest('[role="dialog"], [role="alertdialog"], dialog')) return true;
  if ((key === "Space" || key === "Enter") && target.closest("button, a, summary, input, [role='button']")) return true;
  return false;
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers, enabled = true) {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });

  useEffect(() => {
    if (!enabled) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      const key = shortcutKeyOf(event.key);
      if (!key || shortcutBlockedFor(event.target, key)) return;
      // Lightbox gambar dirender lewat portal; fokus bisa tetap di luar dialognya.
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const handler = latest.current[key];
      if (!handler) return;
      event.preventDefault();
      handler();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled]);
}

/** Petunjuk shortcut kecil; disembunyikan di layar sempit (umumnya tanpa keyboard). */
export function ShortcutHint({ items }: { items: { keys: string[]; label: string }[] }) {
  return (
    <p className="hidden flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-foreground/60 md:flex">
      <span className="font-mono tracking-[0.06em] uppercase">Keyboard</span>
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1">
          {item.keys.map((key) => (
            <kbd
              key={key}
              className="rounded border-2 border-neo-ink bg-white px-1.5 py-0.5 font-mono text-[11px] leading-none text-black"
            >
              {key}
            </kbd>
          ))}
          {item.label}
        </span>
      ))}
    </p>
  );
}
