"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

/** Teks yang perlu disalin utuh. Bila clipboard ditolak browser, teksnya disorot. */
export function CopyText({ value, label }: { value: string; label: string }) {
  const textRef = useRef<HTMLElement>(null);
  const [status, setStatus] = useState<"idle" | "copied" | "selected">("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), 2500);
    return () => clearTimeout(timer);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
    } catch {
      if (textRef.current) window.getSelection()?.selectAllChildren(textRef.current);
      setStatus("selected");
    }
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <code
        ref={textRef}
        className="min-w-0 flex-1 border-2 border-neo-ink bg-neo-paper px-3 py-2.5 font-mono text-sm font-bold break-all"
      >
        {value}
      </code>
      <button
        type="button"
        onClick={copy}
        aria-label={`Salin ${label}`}
        className="neo-button cursor-pointer bg-white text-black"
      >
        {status === "copied" ? (
          <Check className="size-4" aria-hidden="true" />
        ) : (
          <Copy className="size-4" aria-hidden="true" />
        )}
        <span role="status">
          {status === "copied" ? "Tersalin" : status === "selected" ? "Salin manual" : "Salin"}
        </span>
      </button>
    </div>
  );
}
