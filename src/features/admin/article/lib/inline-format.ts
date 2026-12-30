export type InlineFormat = "bold" | "italic" | "link";

/** Ganti `value.slice(from, to)` dengan `insert`, lalu pilih rentang yang baru. */
export type InlineEdit = {
  from: number;
  to: number;
  insert: string;
  selectionStart: number;
  selectionEnd: number;
};

const MARKER = { bold: "**", italic: "*" } as const;
const PLACEHOLDER = { bold: "teks tebal", italic: "teks miring", link: "teks tautan" } as const;
const URL_PLACEHOLDER = "https://";

function asterisksBefore(value: string, index: number) {
  let count = 0;
  while (value[index - 1 - count] === "*") count += 1;
  return count;
}
function asterisksAfter(value: string, index: number) {
  let count = 0;
  while (value[index + count] === "*") count += 1;
  return count;
}
function hasFormat(before: number, after: number, format: "bold" | "italic") {
  const run = Math.min(before, after);
  return format === "bold" ? run >= 2 : run === 1 || run >= 3;
}

function linkEdit(value: string, from: number, to: number): InlineEdit {
  const label = value.slice(from, to);
  const insert = `[${label || PLACEHOLDER.link}](${URL_PLACEHOLDER})`;
  // Tanpa pilihan, teksnya yang perlu diisi lebih dulu; dengan pilihan, alamatnya.
  const selectionStart = label ? from + label.length + 3 : from + 1;
  const length = label ? URL_PLACEHOLDER.length : PLACEHOLDER.link.length;
  return { from, to, insert, selectionStart, selectionEnd: selectionStart + length };
}

/** Penanda tidak berlaku melintasi butir daftar, jadi tiap baris dibungkus sendiri. */
function linesEdit(
  value: string,
  from: number,
  to: number,
  format: "bold" | "italic",
): InlineEdit {
  const marker = MARKER[format];
  const lines = value.slice(from, to).split("\n");
  const formatted = (line: string) => {
    const text = line.trim();
    return hasFormat(asterisksAfter(text, 0), asterisksBefore(text, text.length), format);
  };
  const remove = lines.every((line) => !line.trim() || formatted(line));
  const insert = lines
    .map((line) => {
      const text = line.trim();
      if (!text || (!remove && formatted(line))) return line;
      const next = remove
        ? text.slice(marker.length, -marker.length)
        : `${marker}${text}${marker}`;
      return line.replace(text, () => next);
    })
    .join("\n");
  return { from, to, insert, selectionStart: from, selectionEnd: from + insert.length };
}

/** Memasang format pada pilihan, atau melepasnya bila sudah terpasang. */
export function formatSelection(
  value: string,
  start: number,
  end: number,
  format: InlineFormat,
): InlineEdit {
  let from = start;
  let to = end;
  // Spasi di tepi dikeluarkan: `** teks **` tidak dibaca sebagai tebal.
  while (from < to && /\s/.test(value[from])) from += 1;
  while (to > from && /\s/.test(value[to - 1])) to -= 1;
  // Pilihan yang seluruhnya spasi diperlakukan sebagai kursor tanpa pilihan.
  if (from === to) from = to = end;

  const newline = value.slice(from, to).indexOf("\n");
  if (format === "link") return linkEdit(value, from, newline === -1 ? to : from + newline);
  if (newline !== -1) return linesEdit(value, from, to, format);

  // Pilihan boleh ikut memuat penandanya (`**teks**`), hasilnya sama.
  while (to - from > 2 && value[from] === "*" && value[to - 1] === "*") {
    from += 1;
    to -= 1;
  }
  const marker = MARKER[format];
  const text = value.slice(from, to);
  if (text && hasFormat(asterisksBefore(value, from), asterisksAfter(value, to), format)) {
    const selectionStart = from - marker.length;
    return {
      from: selectionStart,
      to: to + marker.length,
      insert: text,
      selectionStart,
      selectionEnd: selectionStart + text.length,
    };
  }
  const content = text || PLACEHOLDER[format];
  const selectionStart = from + marker.length;
  return {
    from,
    to,
    insert: `${marker}${content}${marker}`,
    selectionStart,
    selectionEnd: selectionStart + content.length,
  };
}
