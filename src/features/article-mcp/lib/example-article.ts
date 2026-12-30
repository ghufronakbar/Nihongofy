import type { McpCreateArticle } from "./article-input";

/**
 * Contoh di panduan penulisan. Diuji memakai schema dan pemeriksaan yang sama
 * dengan artikel sungguhan, jadi contoh yang rusak menggagalkan test.
 */
export const EXAMPLE_ARTICLE: McpCreateArticle = {
  title: "Cara Membaca Jam dalam Bahasa Jepang",
  slug: "cara-membaca-jam-bahasa-jepang",
  excerpt:
    "Polanya cuma angka ditambah 時 dan 分, tetapi ada tiga jam yang cara bacanya tidak biasa. Kenali polanya, lalu coba lewat contoh singkat.",
  category: "Kosakata",
  tags: ["waktu", "angka"],
  coverImage: "https://assets.nihongofy.id/jlpt-exam/articles/ISI-DARI-publicUrl.webp",
  coverAlt: "Jam dinding bulat menunjukkan pukul setengah delapan.",
  blocks: [
    {
      type: "paragraph",
      text: "Mau janjian, naik kereta, atau menonton film, kamu akan bertemu jam. Untungnya polanya cuma satu: angka ditambah {時|じ} untuk jam dan {分|ふん} untuk menit.",
    },
    { type: "heading", level: 2, text: "Jam: angka ditambah 時" },
    {
      type: "paragraph",
      text: "Sebagian besar jam dibaca lurus, misalnya {三時|さんじ} untuk jam 3. **Tiga jam ini pengecualian** dan perlu dihafal:",
    },
    {
      type: "list",
      items: [
        "{四時|よじ}: jam 4, bukan *yonji*",
        "{七時|しちじ}: jam 7, lazimnya bukan *nanaji*",
        "{九時|くじ}: jam 9, bukan *kyuuji*",
      ],
    },
    { type: "heading", level: 2, text: "Menit: ふん atau ぷん" },
    {
      type: "paragraph",
      text: "Bunyi {分|ふん} berubah mengikuti angkanya. Menit 5 dibaca {五分|ごふん}, sedangkan menit 10 dibaca {十分|じゅっぷん}. Untuk lewat 30 menit, cukup tambahkan {半|はん}.",
    },
    {
      type: "example",
      japanese:
        "A：すみません、{今|いま}{何時|なんじ}ですか。\nB：{七時半|しちじはん}です。",
      translation: "A: Permisi, sekarang jam berapa?\nB: Jam setengah delapan.",
      note: "{七時半|しちじはん} berarti jam 7 lewat 30 menit.",
    },
    {
      type: "callout",
      tone: "yellow",
      title: "Awas tertukar dengan setengah",
      text: "Bahasa Indonesia menghitung *menuju* jam berikutnya, bahasa Jepang menghitung dari jam yang sudah lewat. Jadi {三時半|さんじはん} adalah setengah empat.",
    },
    { type: "heading", level: 2, text: "Coba sendiri" },
    {
      type: "list",
      ordered: true,
      items: [
        "Baca jam di ponselmu keras-keras dalam bahasa Jepang.",
        "Ulangi setiap kali kamu membuka ponsel hari ini.",
        "Cek lagi tiga jam pengecualian di atas.",
      ],
    },
    {
      type: "paragraph",
      text: "Kalau angkanya masih terasa lambat, latih kosakatanya dulu di [Tebak Kotoba](/kotoba).",
    },
  ],
  glossary: [
    { word: "{今|いま}", meaning: "sekarang" },
    { word: "{何時|なんじ}", meaning: "jam berapa" },
    { word: "{半|はん}", meaning: "setengah; lewat 30 menit", note: "Diletakkan setelah jam." },
  ],
};
