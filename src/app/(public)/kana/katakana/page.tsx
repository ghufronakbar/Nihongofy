import type { Metadata } from "next";
import { KanaPage } from "@/features/kana/components/kana-page";
import { JsonLd } from "@/components/seo/json-ld";
import { getFeatures } from "@/lib/app-config";
import { breadcrumbJsonLd, learningResourceJsonLd } from "@/lib/json-ld";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Tabel Katakana Lengkap: Romaji, Audio & Flashcard",
  description:
    "Tabel 46 huruf katakana lengkap dengan romaji, dakuten dan handakuten (ga, za, da, ba, pa), audio pelafalan, dan flashcard untuk review. Gratis di Nihongofy.",
  path: "/kana/katakana",
});

export default async function KatakanaPage() {
  const { kotoba } = await getFeatures();
  return (
    <>
      <JsonLd
        data={[
          learningResourceJsonLd({
            path: "/kana/katakana",
            name: "Tabel Katakana Lengkap",
            description:
              "Flashcard katakana lengkap dengan romaji, variasi bunyi, audio, dan sesi review.",
            resourceType: "Flashcard",
            educationalLevel: "Pemula / JLPT N5",
          }),
          breadcrumbJsonLd([
            { name: "Beranda", path: "/" },
            { name: "Katakana", path: "/kana/katakana" },
          ]),
        ]}
      />
      <KanaPage script="katakana" kotobaEnabled={kotoba} />
    </>
  );
}
