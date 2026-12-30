import { EXAMPLE_ARTICLE } from "./example-article";

// Teks yang dibaca agen, bukan pengunjung. `SERVER_INSTRUCTIONS` dikirim sekali
// saat agen terhubung, jadi dibuat pendek; rinciannya di panduan, yang dibaca
// agen lewat tool saat akan menulis.

export const SERVER_INSTRUCTIONS = `Server ini mengelola artikel di Nihongofy (nihongofy.id), aplikasi belajar bahasa Jepang dan persiapan JLPT untuk pelajar Indonesia.

Urutan kerja:
1. Sebelum menulis atau mengubah isi, panggil get_writing_guide. Di sana ada format blok, aturan bahasa Jepang, gaya tulisan, serta kategori dan tag yang sudah dipakai.
2. Panggil list_articles supaya topik dan judulnya tidak mengulang artikel yang ada.
3. Unggah gambar dengan create_image_upload, lalu simpan artikel dengan create_draft. Tunjukkan editUrl ke pengguna agar mereka bisa memeriksanya.
4. Jalankan publish_article, archive_article, atau delete_draft hanya bila pengguna memintanya untuk artikel itu.

Setiap perubahan memakai "version" dari hasil baca terakhir. Bila ditolak karena artikel sudah berubah, panggil get_article lagi dan ulangi perubahan pada isi terbaru. Jangan menimpa suntingan pengguna.`;

export type WritingGuideContext = {
  categories: string[];
  tags: string[];
  links: { path: string; label: string }[];
  articlePublic: boolean;
};

const list = (values: string[]) => (values.length > 0 ? values.join(", ") : "belum ada");

export function buildWritingGuide({ categories, tags, links, articlePublic }: WritingGuideContext) {
  return `# Panduan menulis artikel Nihongofy

## Yang sudah ada
- Kategori: ${list(categories)}
- Tag: ${list(tags)}

Pakai kategori dan tag di atas bila cocok. Buat yang baru hanya bila memang topik baru.${
    articlePublic
      ? ""
      : "\n\nHalaman artikel sedang dimatikan untuk umum. Artikel yang diterbitkan tersimpan sebagai terbit, tetapi baru bisa dibuka pengunjung setelah fiturnya dinyalakan."
  }

## Struktur artikel
1. Paragraf pembuka: langsung ke masalah atau situasi pembaca, 2 sampai 3 kalimat.
2. Beberapa bagian dengan subjudul level 2. Pakai level 3 hanya untuk membagi bagian yang panjang.
3. Penutup: satu langkah yang bisa langsung dicoba pembaca.

- Judul artikel diisi di title dan menjadi H1. Jangan ulangi di blocks.
- Daftar isi dibuat otomatis dari subjudul level 2, dan baru tampil bila ada minimal 3.
- Panjang wajar: 500 sampai 1.200 kata. Satu paragraf membahas satu hal, maksimal sekitar 4 kalimat.

## Jenis blok
| type | Kapan dipakai | Kolom |
|---|---|---|
| heading | Subjudul | level (2 atau 3), text |
| paragraph | Penjelasan | text |
| list | Poin, atau langkah berurutan dengan ordered: true | items |
| example | Kalimat atau dialog Jepang beserta artinya | japanese, translation, note |
| callout | Satu hal penting per bagian, jangan berlebihan | title, text, tone |
| quote | Kutipan dari sumber nyata | text, attribution |
| image | Gambar yang membantu penjelasan | src, alt, caption |

## Format teks
| Tulis | Hasil |
|---|---|
| \`**teks**\` | tebal |
| \`*teks*\` | miring |
| \`[teks](https://alamat)\` | tautan luar |
| \`[teks](/kotoba)\` | tautan ke halaman Nihongofy |
| \`{漢字|かんじ}\` | furigana di atas kanji |
| \`__teks__\` | garis bawah |
| \`\\*\` | tanda bintang apa adanya |

- Berlaku di paragraf, butir daftar, kutipan, isi catatan, contoh, dan caption.
- title, excerpt, teks subjudul, judul catatan, dan sumber kutipan adalah teks polos: tanda format akan ditolak.
- Tidak ada HTML, tabel, blok kode, atau judul dengan tanda #. Tulis baris baru biasa di dalam blok, bukan \\n tertulis.

Halaman Nihongofy yang boleh ditautkan:
${links.map((link) => `- ${link.path}: ${link.label}`).join("\n")}

## Bahasa Jepang
- Setiap kanji diberi furigana dengan \`{漢字|かんじ}\`, per kata. Okurigana ditulis di luar kurung: \`{食|た}べる\`, bukan \`{食べる|たべる}\`.
- Kanji di title, excerpt, dan teks subjudul ditulis tanpa furigana.
- Setiap ungkapan Jepang disertai arti Indonesia.
- Periksa cara baca satu per satu, terutama bacaan khusus seperti {四時|よじ} atau {今日|きょう}. Bila ragu, katakan kepada pengguna dan jangan menebak.
- Jangan memakai atau menyalin soal JLPT asli. Buat contoh dan soal baru.

## Gaya tulisan
- Bahasa Indonesia sehari-hari, santai dan akrab. Sapa pembaca dengan "kamu".
- Kalimat pendek, kata kerja aktif, contoh nyata. Jelaskan istilah tata bahasa saat pertama kali muncul.
- Jangan mengarang angka, hasil riset, testimoni, atau kutipan. Sebutkan sumber dengan tautan bila memakai fakta dari luar.
- Hindari tanda pisah panjang (—), pembuka klise seperti "Di era digital ini", dan kata promosi yang kosong.
- Jangan menjanjikan kelulusan atau fitur yang tidak ada di daftar halaman di atas.

## Artikel dua bahasa
Bawaannya artikel berbahasa Indonesia dengan contoh Jepang. Buat versi Jepang hanya bila pengguna memintanya, dan bila dibuat harus lengkap sebelum terbit:
- titleJa, excerptJa, dan readingLevel (N5 sampai N1);
- japanese di setiap heading, paragraph, dan quote;
- japanese dan japaneseTitle di setiap callout;
- japaneseItems sebanyak items di setiap list;
- japaneseCaption di setiap image yang punya caption.

\`\`\`json
${JSON.stringify(
  [
    {
      type: "heading",
      level: 2,
      text: "Jam: angka ditambah 時",
      japanese: "{時間|じかん}の{言|い}い{方|かた}",
    },
    {
      type: "paragraph",
      text: "Sebagian besar jam dibaca lurus, misalnya jam 3.",
      japanese: "{三時|さんじ}のように、ほとんどの{時間|じかん}はそのまま{読|よ}みます。",
    },
  ],
  null,
  2,
)}
\`\`\`

## Gambar
- Sampul wajib ada, juga untuk draf. Rasio 16:9, idealnya 1600x900, JPG, PNG, atau WebP, maksimal 5 MB.
- Panggil create_image_upload dengan ukuran file dalam byte, unggah filenya dengan PUT ke uploadUrl, lalu pakai publicUrl.
- alt menjelaskan apa yang terlihat, bukan mengulang judul.
- Gambar dari orang lain harus berlisensi. Isi coverCredit dan coverCreditUrl.
- Bila gambarnya belum ada atau kamu tidak bisa mengunggah file, minta pengguna menyediakannya. Jangan memakai alamat gambar karangan.

## Kolom yang boleh dilewati
slug (dari judul), readTime (dihitung), authorName ("Redaksi Nihongofy"), authorRole ("Tim editorial"), tags, glossary, dan semua kolom versi Jepang. Isi glossary dengan 3 sampai 10 kata bila artikelnya memperkenalkan kosakata.

## Sebelum menyimpan
- Judul dan topiknya belum ada di list_articles.
- Semua cara baca dan arti sudah diperiksa ulang.
- Setiap tautan memakai alamat yang benar-benar ada.

## Contoh lengkap untuk create_draft
\`\`\`json
${JSON.stringify(EXAMPLE_ARTICLE, null, 2)}
\`\`\`
`;
}
