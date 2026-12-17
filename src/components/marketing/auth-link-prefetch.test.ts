import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(process.cwd(), "src");

/** Tag pembuka `<Link …>` lengkap; `>` di dalam string atau `{…}` bukan akhir tag. */
function linkTags(source: string) {
  return [...source.matchAll(/<Link\b/g)].map(({ index }) => {
    let depth = 0;
    let quote = "";
    let end = index;
    for (; end < source.length; end += 1) {
      const char = source[end];
      if (quote) {
        if (char === quote) quote = "";
      } else if (char === '"') quote = char;
      else if (char === "{") depth += 1;
      else if (char === "}") depth -= 1;
      else if (char === ">" && depth === 0) break;
    }
    return source.slice(index, end);
  });
}

// `/login`, `/register`, dan `/report` dirender per request. Prefetch bawaan <Link>
// menjalankan Function setiap kali tautannya terlihat, padahal tautan ini ada di
// hampir semua halaman publik (13% Fluid Active CPU pada 17 Desember 2026).
describe("tautan ke halaman masuk, daftar, dan lapor", () => {
  it("tidak di-prefetch", () => {
    const tags = readdirSync(SRC, { recursive: true, encoding: "utf8" })
      .filter((path) => path.endsWith(".tsx") && !path.includes(".test."))
      .flatMap((path) =>
        linkTags(readFileSync(join(SRC, path), "utf8"))
          .filter((tag) => /["`]\/(login|register|report)\b|loginHref/.test(tag))
          .map((tag) => ({ path, tag })),
      );
    expect(tags.length).toBeGreaterThan(20);
    expect(tags.filter(({ tag }) => !tag.includes("prefetch={false}"))).toEqual([]);
  });

  it("footer mematikan prefetch untuk ketiganya", () => {
    const footer = readFileSync(join(SRC, "components/marketing/public-footer.tsx"), "utf8");
    for (const href of ["/login", "/register", "/report"]) {
      expect(footer).toMatch(new RegExp(`href: "${href}".*prefetch: false`));
    }
  });
});
