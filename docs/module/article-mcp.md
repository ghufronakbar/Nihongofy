# MCP Artikel

Agen AI (Claude di web, Claude Code, dan sejenisnya) dapat menulis dan mengelola artikel lewat
satu alamat: `https://nihongofy.id/api/mcp`. Aturan isi, terbit, arsip, dan hapus sama dengan editor
admin karena keduanya memakai `src/features/admin/article/service.ts`.

## Menghubungkan agen

Petunjuk yang sama ada di `/admin/article/mcp`, lengkap dengan tombol salin.

- **Claude di web, desktop, ponsel:** Settings, Connectors, Add custom connector, tempel alamatnya,
  Connect, masuk dengan akun admin, lalu tekan Izinkan.
- **Claude Code:** `claude mcp add --transport http nihongofy https://nihongofy.id/api/mcp`, lalu
  buka `/mcp` untuk masuk.

Akses berakhir 30 hari setelah terakhir dipakai. Cabut kapan saja di `/admin/article/mcp`.

## Tool

| Tool | Fungsi |
|---|---|
| `get_writing_guide` | Panduan penulisan, kategori dan tag yang sudah dipakai, halaman yang boleh ditautkan, dan contoh lengkap |
| `list_articles` | Daftar artikel semua status, 50 per halaman |
| `get_article` | Isi lengkap dan `version` |
| `create_draft` | Simpan artikel baru sebagai draf |
| `update_draft` | Ubah kolom yang dikirim saja; pada artikel terbit menjadi revisi privat |
| `publish_article` | Terbitkan draf, revisi, atau artikel arsip |
| `archive_article` | Tarik dari situs tanpa menghapus isi dan komentar |
| `delete_draft` | Hapus permanen; hanya draf yang belum pernah terbit dan tanpa komentar |
| `create_image_upload` | Alamat unggah R2 untuk satu gambar |

- Perubahan wajib menyertakan `version` dari hasil baca terakhir. Bila artikel sudah disunting orang
  lain, simpanannya ditolak dan agen diminta membaca ulang. `version` adalah hash isi, bukan
  `updatedAt`, karena jumlah pembaca dan suka juga mengubah `updatedAt`.
- Kesalahan menyebut nomor blok dan kolomnya, misalnya `Blok 4 (paragraf), tautan "www.jlpt.jp"
  harus diawali https:// atau /`.
- Selain aturan editor, MCP juga menolak tanda format di kolom teks polos (judul, ringkasan,
  subjudul, judul catatan, sumber kutipan), furigana yang tidak lengkap, dan gambar R2 yang belum
  benar-benar terunggah.
- Ejaan kategori dan tag mengikuti yang sudah ada, supaya agen tidak mengganti label artikel lain.
- Batas per akun: 60 perubahan per jam dan 300 per hari, 40 unggahan per jam dan 150 per hari.
- Penulis bawaan "Redaksi Nihongofy" / "Tim editorial".

## Panduan penulisan

Teksnya di `src/features/article-mcp/lib/guide.ts`, contohnya di `lib/example-article.ts`. Ubah gaya
tulisan atau aturan di sana; agen membacanya setiap kali akan menulis, jadi tidak perlu memasang
ulang connector. Contoh dan daftar blok diuji terhadap schema artikel yang sebenarnya.

## Unggah gambar

`create_image_upload` meminta tipe (JPG, PNG, WebP) dan ukuran persis file, lalu mengembalikan
alamat PUT yang berlaku 10 menit dan `publicUrl`. File dikirim agen langsung ke R2, tidak melewati
server kita, di `jlpt-exam/articles/<uuid>.<ext>`, maksimal 5 MB.

Claude chat mengirim file dari sandbox-nya. Domain R2 (`<account>.r2.cloudflarestorage.com`) perlu
diizinkan dulu di Settings, Capabilities, bagian akses jaringan. **Alur ini belum dicoba.** Claude Code
tidak punya batasan itu.

Gambar yang diunggah tetapi tidak jadi dipakai belum dibersihkan otomatis.

## Login dan keamanan

OAuth 2.1 dengan Nihongofy sebagai penerbit sekaligus pemilik data.

| Route | Fungsi |
|---|---|
| `/.well-known/oauth-protected-resource/api/mcp` | Metadata resource (juga di akar) |
| `/.well-known/oauth-authorization-server` | Metadata penerbit |
| `/oauth/register` | Pendaftaran agen; tidak menyimpan apa pun |
| `/oauth/authorize` | Halaman persetujuan |
| `/oauth/token` | Tukar kode dan perbarui token |

- Hanya akun ber-role ADMIN yang dapat memberi izin. Role dibaca dari database di **setiap**
  permintaan, jadi mencabut role langsung menutup akses.
- Kode akses hanya dikirim ke alamat di `ALLOWED_REDIRECT_URIS` (callback Claude) atau ke
  `http://localhost`. Tanpa daftar ini, tautan izin buatan orang lain bisa mengirim akses ke server
  mereka. **Menghubungkan aplikasi lain** berarti menambah alamat callback-nya di
  `src/features/article-mcp/lib/oauth-client.ts`.
- PKCE S256 wajib, kode berlaku 2 menit dan sekali pakai, token akses 1 jam, refresh token berganti
  setiap dipakai. Refresh token bekas yang muncul lagi mencabut koneksinya.
- Token hanya disimpan di Redis sebagai hash (`src/lib/mcp-connection.ts`). Tidak ada tabel baru.
- Ganti atau reset password, "keluar dari perangkat lain", pencabutan session oleh admin, dan
  penghapusan akun ikut memutus semua agen akun itu.
- Setiap perubahan, izin, dan pencabutan tercatat di audit admin atas nama pemberi izin, dengan
  keterangan "Lewat MCP (nama agen)".
- `/api/mcp` dikecualikan dari redirect login di `src/proxy.ts`; ia menjawab 401 sendiri.

## Pengujian

```sh
npx vitest run src/features/article-mcp src/lib/mcp-connection.test.ts
ARTICLE_TEST_DATABASE_URL=postgresql://...@127.0.0.1:PORT/nihongofy_article_qa \
  npx vitest run src/features/article-mcp/mcp.integration.test.ts
```

Tes kedua menjalankan seluruh alur (temukan, daftar, izinkan, token, semua tool) memakai client MCP
resmi. Hanya menerima PostgreSQL lokal bernama `nihongofy_article_*`.
