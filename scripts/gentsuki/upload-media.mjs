// Unggah gambar Gentsuki hasil `scripts/gentsuki/import-apkg.py` ke R2.
//
//   npm run gentsuki:upload-media -- <folder-gambar>
//
// Kunci object: `gentsuki/media/<nama-ber-hash>`. Nama file sudah memuat hash isi,
// jadi object yang sudah ada dengan ukuran sama dilewati dan cache `immutable`
// aman. Tidak ada object yang dihapus: gambar versi lama tetap tersedia untuk
// halaman yang masih ter-cache sampai deploy berikutnya.
import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const PREFIX = "gentsuki/media/";
const CACHE_CONTROL = "public, max-age=31536000, immutable";
const CONTENT_TYPES = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };
const HASHED_NAME = /^[\w.-]+-[0-9a-f]{10}\.(png|jpe?g|webp)$/;

function requireEnvironment(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} belum diisi`);
  return value;
}

function isNotFound(error) {
  return typeof error === "object" && error !== null && error.$metadata?.httpStatusCode === 404;
}

async function main() {
  const dir = process.argv[2];
  if (!dir) throw new Error("Pemakaian: npm run gentsuki:upload-media -- <folder-gambar>");

  const bucket = requireEnvironment("R2_BUCKET");
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${requireEnvironment("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: requireEnvironment("R2_ACCESS_KEY_ID"),
      secretAccessKey: requireEnvironment("R2_SECRET_ACCESS_KEY"),
    },
    forcePathStyle: true,
  });

  const names = (await readdir(dir)).filter((name) => !name.startsWith(".")).sort();
  let uploaded = 0;
  let reused = 0;
  for (const name of names) {
    const contentType = CONTENT_TYPES[extname(name).toLowerCase()];
    if (!contentType || !HASHED_NAME.test(name)) {
      throw new Error(`Nama file bukan keluaran import-apkg.py: ${name}`);
    }
    const body = await readFile(join(dir, name));
    const key = PREFIX + name;

    let head = null;
    try {
      head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    } catch (error) {
      if (!isNotFound(error)) throw error;
    }
    if (head?.ContentLength === body.length && head.ContentType === contentType) {
      reused += 1;
      continue;
    }

    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentLength: body.length,
        ContentType: contentType,
        CacheControl: CACHE_CONTROL,
      }),
    );
    uploaded += 1;
  }
  console.log(`${names.length} gambar: ${uploaded} diunggah, ${reused} sudah ada → ${PREFIX}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
