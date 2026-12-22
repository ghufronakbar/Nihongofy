import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { withoutFurigana } from "@/lib/japanese-markup";
import { METER_KINDS, METER_LEVELS, METER_QUESTIONS } from ".";

const BANK_DIR = path.join(process.cwd(), "src/test-package-data");
/** Potongan sepanjang ini yang sama persis dianggap menyalin. */
const DOKKAI_SHINGLE = 18;
const STEM_SHINGLE = 14;

const normalize = (text: string) => withoutFurigana(text).replace(/[\s　、。，．・「」『』（）()＿_★\[\]…？?！!:：]/g, "");

function bankTexts(): string[] {
  const texts: string[] = [];
  const walk = (value: unknown, key: string) => {
    if (typeof value === "string") {
      if (key === "questionText" || key === "storyText") texts.push(normalize(value));
    } else if (Array.isArray(value)) value.forEach((item) => walk(item, key));
    else if (value && typeof value === "object") Object.entries(value).forEach(([childKey, child]) => walk(child, childKey));
  };
  for (const file of readdirSync(BANK_DIR).filter((name) => name.endsWith(".json"))) {
    walk(JSON.parse(readFileSync(path.join(BANK_DIR, file), "utf8")) as unknown, "");
  }
  return texts;
}

function sharedShingle(text: string, size: number, haystack: string): string | null {
  for (let index = 0; index + size <= text.length; index += 1) {
    const part = text.slice(index, index + size);
    if (haystack.includes(part)) return part;
  }
  return null;
}

describe("soal JLPT Meter", () => {
  it("punya id unik dan stok yang cukup untuk tiap level dan jenis", () => {
    expect(new Set(METER_QUESTIONS.map((question) => question.id)).size).toBe(METER_QUESTIONS.length);
    for (const level of METER_LEVELS) {
      const counts = METER_KINDS.map((kind) => METER_QUESTIONS.filter((question) => question.level === level && question.kind === kind).length);
      expect(counts, level).toEqual([8, 8, 12, 5]);
    }
  });

  it("punya empat pilihan berbeda, satu blank atau satu garis bawah, dan bacaan hanya untuk dokkai", () => {
    for (const question of METER_QUESTIONS) {
      expect(new Set([question.correct, ...question.wrong]).size, question.id).toBe(4);
      expect([question.text, question.correct, ...question.wrong].every((text) => text.trim() === text && text.length > 0), question.id).toBe(true);
      expect((question.text.match(/（　）/g) ?? []).length, question.id).toBe(question.kind === "context" || question.kind === "grammar" ? 1 : 0);
      expect((question.text.match(/__[^_]+__/g) ?? []).length, question.id).toBe(question.kind === "reading" ? 1 : 0);
      expect(Boolean(question.passage), question.id).toBe(question.kind === "dokkai");
    }
  });

  it("orisinal: tidak menyalin soal maupun bacaan dari bank soal paket ujian", () => {
    const bank = bankTexts();
    expect(bank.length).toBeGreaterThan(1000);
    const whole = new Set(bank);
    const haystack = bank.join("\n");
    const copied = METER_QUESTIONS.flatMap((question) => {
      const stem = normalize(question.text);
      // Pertanyaan bacaan ("筆者の考えに…") memang kalimat baku, jadi yang diperiksa bacaannya.
      const hit = question.passage
        ? sharedShingle(normalize(question.passage), DOKKAI_SHINGLE, haystack)
        : whole.has(stem) ? stem : sharedShingle(stem, STEM_SHINGLE, haystack);
      return hit ? [`${question.id}: ${hit}`] : [];
    });
    expect(copied).toEqual([]);
  });
});
