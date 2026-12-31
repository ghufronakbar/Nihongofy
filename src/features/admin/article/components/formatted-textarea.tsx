"use client";

import { useId, useRef, type KeyboardEvent } from "react";
import { Bold, Italic, Link2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatSelection, type InlineFormat } from "../lib/inline-format";
import { EditorTextarea } from "./fields";

const FORMATS = [
  { format: "bold", label: "Tebal", key: "b", Icon: Bold },
  { format: "italic", label: "Miring", key: "i", Icon: Italic },
  { format: "link", label: "Tautan", key: "k", Icon: Link2 },
] as const;

export function FormattedTextarea({
  label,
  value,
  onChange,
  ja = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  ja?: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);

  function apply(format: InlineFormat) {
    const element = ref.current;
    if (!element) return;
    const edit = formatSelection(
      element.value,
      element.selectionStart,
      element.selectionEnd,
      format,
    );
    element.focus();
    element.setSelectionRange(edit.from, edit.to);
    // `execCommand` menjaga riwayat Ctrl+Z; mengganti `value` langsung menghapusnya.
    if (!document.execCommand("insertText", false, edit.insert)) {
      onChange(element.value.slice(0, edit.from) + edit.insert + element.value.slice(edit.to));
      requestAnimationFrame(() =>
        element.setSelectionRange(edit.selectionStart, edit.selectionEnd),
      );
      return;
    }
    element.setSelectionRange(edit.selectionStart, edit.selectionEnd);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    const match = FORMATS.find((item) => item.key === event.key.toLowerCase());
    if (!match) return;
    event.preventDefault();
    apply(match.format);
  }

  return (
    <div className="grid content-start gap-2">
      <label htmlFor={id} className="text-sm font-bold">
        {label}
      </label>
      <div className="rounded-lg border-2 border-neo-ink bg-white shadow-neo-sm transition-[translate,box-shadow] has-[textarea:focus-visible]:-translate-px has-[textarea:focus-visible]:shadow-neo">
        <div
          role="group"
          aria-label={`Format teks: ${label}`}
          className="flex border-b-2 border-neo-ink bg-neo-paper"
        >
          {FORMATS.map(({ format, label: name, key, Icon }) => (
            <button
              key={format}
              type="button"
              aria-label={name}
              aria-keyshortcuts={`Control+${key.toUpperCase()} Meta+${key.toUpperCase()}`}
              title={`${name} (Ctrl/⌘ + ${key.toUpperCase()})`}
              // Fokus tetap di teks supaya pilihannya tidak hilang saat tombol ditekan.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => apply(format)}
              className="grid size-11 cursor-pointer place-items-center border-r-2 border-neo-ink bg-white text-neo-ink transition-colors first:rounded-tl-md hover:bg-neo-yellow focus-visible:-outline-offset-4 active:bg-neo-blue disabled:cursor-not-allowed disabled:opacity-40 sm:size-9"
            >
              <Icon className="size-4" strokeWidth={2.5} aria-hidden="true" />
            </button>
          ))}
        </div>
        <EditorTextarea
          id={id}
          ref={ref}
          value={value}
          rows={ja ? 4 : 3}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          lang={ja ? "ja" : "id"}
          className={cn(
            "border-0 shadow-none focus-visible:translate-none focus-visible:shadow-none",
            ja ? "font-japanese leading-8" : "leading-7",
          )}
        />
      </div>
    </div>
  );
}
