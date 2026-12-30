"use client";

import { useId, useRef, type KeyboardEvent } from "react";
import { Bold, Italic, Link2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { formatSelection, type InlineFormat } from "../lib/inline-format";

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
      <div className="flex items-end justify-between gap-3">
        <label htmlFor={id} className="text-xs font-semibold">
          {label}
        </label>
        <div role="group" aria-label={`Format teks: ${label}`} className="flex shrink-0 gap-1">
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
              className="grid size-11 cursor-pointer place-items-center rounded border border-neo-ink/20 hover:bg-muted active:bg-neo-yellow disabled:cursor-not-allowed disabled:opacity-40 sm:size-8"
            >
              <Icon className="size-4" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
      <Textarea
        id={id}
        ref={ref}
        value={value}
        rows={ja ? 4 : 3}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        lang={ja ? "ja" : "id"}
        className={ja ? "font-japanese leading-8" : "leading-7"}
      />
    </div>
  );
}
