import type { Metadata } from "next";
import { KanaPage } from "@/features/kana/components/kana-page";
import { JsonLd } from "@/components/seo/json-ld";
import { getFeatures } from "@/lib/app-config";
import { breadcrumbJsonLd, learningResourceJsonLd } from "@/lib/json-ld";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Tabel Hiragana Lengkap: Romaji, Audio & Flashcard",
  description:
    "Tabel 46 huruf hiragana lengkap dengan romaji, dakuten dan handakuten (ga, za, da, ba, pa), audio pelafalan, dan flashcard untuk review. Gratis di Nihongofy.",
  path: "/kana/hiragana",
});

export default async function HiraganaPage() {
  const { kotoba } = await getFeatures();
  return (
    <>
      <JsonLd
        data={[
          learningResourceJsonLd({
            path: "/kana/hiragana",
            name: "Tabel Hiragana Lengkap",
            description:
              "Flashcard hiragana lengkap dengan romaji, variasi bunyi, audio, dan sesi review.",
            resourceType: "Flashcard",
            educationalLevel: "Pemula / JLPT N5",
          }),
          breadcrumbJsonLd([
            { name: "Beranda", path: "/" },
            { name: "Hiragana", path: "/kana/hiragana" },
          ]),
        ]}
      />
      <KanaPage script="hiragana" kotobaEnabled={kotoba} />
    </>
  );
}
