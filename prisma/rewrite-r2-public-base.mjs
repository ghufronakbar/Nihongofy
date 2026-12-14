// Ganti awalan URL publik R2 yang tersimpan di database dari custom domain lama
// ke custom domain baru, untuk migrasi nihongofy.lans.my.id -> nihongofy.id
// (Desember 2026). Bucket dan object key tidak berubah: kedua domain melayani
// bucket yang sama, jadi URL lama tetap terbuka selama domain lama terpasang.
//
// Default dry-run: hitung baris per kolom, lalu cek setiap URL hasil rewrite
// benar-benar terbuka di domain baru (HEAD). --apply menulis semua kolom dalam
// satu transaksi. Script idempoten: dijalankan ulang tidak mengubah apa-apa.
//
// Riwayat bebas (Report.message, KotobaClashRound.snapshot) sengaja tidak
// disentuh: itu teks user dan potret masa lalu, bukan referensi aset aktif.
import { PrismaClient } from "@prisma/client";

const DEFAULT_FROM = "https://cdn-nihongofy.lans.my.id";
const DEFAULT_TO = "https://assets.nihongofy.id";
const HEAD_CONCURRENCY = 8;
const HEAD_TIMEOUT_MS = 20_000;

// Kolom teks tunggal dan kolom text[] yang berisi URL publik R2.
const SCALAR_COLUMNS = [
  ["User", "avatarUrl"],
  ["QuestionContext", "storyImage"],
  ["QuestionContext", "storyAudio"],
  ["Question", "questionImage"],
  ["Question", "questionAudio"],
  ["QuestionChoice", "answerImage"],
];
const ARRAY_COLUMNS = [
  ["QuestionComment", "commentImages"],
  ["Post", "images"],
];

function log(message) {
  console.log(`[rewrite:r2-base] ${message}`);
}

function usage() {
  return [
    "Penggunaan:",
    "  npm run rewrite:r2-base -- [--dry-run] [--from URL] [--to URL] [--skip-head]",
    "  npm run rewrite:r2-base -- --apply [--from URL] [--to URL]",
    "",
    `Default --from ${DEFAULT_FROM} --to ${DEFAULT_TO}.`,
    "Tanpa --apply script hanya menghitung dan memeriksa URL, tidak menulis apa pun.",
  ].join("\n");
}

function normalizeBase(value, flag) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${flag} bukan URL: ${value}`);
  }
  if (url.protocol !== "https:") throw new Error(`${flag} harus HTTPS`);
  if (url.pathname !== "/" || url.search || url.hash) {
    throw new Error(`${flag} harus origin saja, tanpa path/query: ${value}`);
  }
  return url.origin;
}

function parseArguments(argv) {
  const options = { apply: false, from: DEFAULT_FROM, to: DEFAULT_TO, head: true };
  let modeWasSet = false;

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--apply" || argument === "--dry-run") {
      if (modeWasSet) throw new Error("pilih tepat satu dari --apply atau --dry-run");
      options.apply = argument === "--apply";
      modeWasSet = true;
    } else if (argument === "--from" || argument === "--to") {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`${argument} membutuhkan URL`);
      options[argument.slice(2)] = value;
      index += 1;
    } else if (argument === "--skip-head") {
      options.head = false;
    } else if (argument === "--help" || argument === "-h") {
      console.log(usage());
      process.exit(0);
    } else {
      throw new Error(`argumen tidak dikenal: ${argument}`);
    }
  }

  options.from = normalizeBase(options.from, "--from");
  options.to = normalizeBase(options.to, "--to");
  if (options.from === options.to) throw new Error("--from dan --to tidak boleh sama");
  return options;
}

const quote = (identifier) => `"${identifier.replaceAll('"', '""')}"`;

// $1 = awalan lama dengan slash, $2 = awalan baru dengan slash. Query `count`
// hanya memakai $1, jadi dipanggil dengan satu parameter.
function scalarStatements(table, column) {
  const t = quote(table);
  const c = quote(column);
  return {
    count: `SELECT count(*)::int AS n FROM ${t} WHERE starts_with(${c}, $1)`,
    urls: `SELECT DISTINCT $2 || substr(${c}, length($1) + 1) AS url FROM ${t} WHERE starts_with(${c}, $1)`,
    update: `UPDATE ${t} SET ${c} = $2 || substr(${c}, length($1) + 1) WHERE starts_with(${c}, $1)`,
  };
}

function arrayStatements(table, column) {
  const t = quote(table);
  const c = quote(column);
  const matches = `EXISTS (SELECT 1 FROM unnest(${c}) AS item WHERE starts_with(item, $1))`;
  return {
    count: `SELECT count(*)::int AS n FROM ${t} WHERE ${matches}`,
    urls: `SELECT DISTINCT $2 || substr(item, length($1) + 1) AS url FROM ${t}, unnest(${c}) AS item WHERE starts_with(item, $1)`,
    // Urutan elemen dijaga lewat WITH ORDINALITY.
    update: `UPDATE ${t} SET ${c} = ARRAY(
      SELECT CASE WHEN starts_with(item, $1) THEN $2 || substr(item, length($1) + 1) ELSE item END
      FROM unnest(${c}) WITH ORDINALITY AS u(item, position)
      ORDER BY position
    ) WHERE ${matches}`,
  };
}

const TARGETS = [
  ...SCALAR_COLUMNS.map(([table, column]) => ({ table, column, ...scalarStatements(table, column) })),
  ...ARRAY_COLUMNS.map(([table, column]) => ({ table, column, ...arrayStatements(table, column) })),
];

async function headStatus(url) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: "HEAD",
        signal: AbortSignal.timeout(HEAD_TIMEOUT_MS),
        headers: { "user-agent": "nihongofy-r2-base-rewrite/1" },
      });
      if (response.ok || attempt === 3) return response.status;
    } catch (error) {
      if (attempt === 3) return `error: ${error.message}`;
    }
  }
  return "error";
}

async function checkUrls(urls) {
  const failures = [];
  let next = 0;
  async function worker() {
    while (next < urls.length) {
      const url = urls[next];
      next += 1;
      const status = await headStatus(url);
      if (status !== 200) failures.push({ url, status });
    }
  }
  await Promise.all(Array.from({ length: Math.min(HEAD_CONCURRENCY, urls.length) }, worker));
  return failures;
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const fromPrefix = `${options.from}/`;
  const toPrefix = `${options.to}/`;
  const prisma = new PrismaClient();

  try {
    log(`${options.apply ? "APPLY" : "dry-run"}: ${fromPrefix} -> ${toPrefix}`);

    let total = 0;
    const urls = new Set();
    for (const target of TARGETS) {
      const [{ n }] = await prisma.$queryRawUnsafe(target.count, fromPrefix);
      total += n;
      log(`${target.table}.${target.column}: ${n} baris`);
      if (n > 0 && options.head) {
        const rows = await prisma.$queryRawUnsafe(target.urls, fromPrefix, toPrefix);
        for (const row of rows) urls.add(row.url);
      }
    }
    log(`total ${total} baris`);
    if (total === 0) {
      log("tidak ada yang perlu diubah");
      return;
    }

    if (options.head) {
      log(`memeriksa ${urls.size} URL unik di ${options.to} ...`);
      const failures = await checkUrls([...urls]);
      if (failures.length > 0) {
        for (const failure of failures.slice(0, 20)) log(`  GAGAL ${failure.status} ${failure.url}`);
        throw new Error(
          `${failures.length} URL tidak terbuka di domain baru; periksa custom domain R2 sebelum --apply`,
        );
      }
      log("semua URL terbuka di domain baru");
    }

    if (!options.apply) {
      log("dry-run selesai; jalankan ulang dengan --apply untuk menulis");
      return;
    }

    const updated = await prisma.$transaction(
      TARGETS.map((target) => prisma.$executeRawUnsafe(target.update, fromPrefix, toPrefix)),
    );
    TARGETS.forEach((target, index) => log(`${target.table}.${target.column}: ${updated[index]} baris diubah`));
    log("selesai. URL lama tetap terbuka selama custom domain lama masih terpasang di R2.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(`[rewrite:r2-base] ${error.message}`);
  process.exit(1);
});
