import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BrandMark } from "@/components/marketing/brand-mark";
import { PageContainer } from "@/components/marketing/page-container";
import type { FeatureName } from "@/constants";
import { getFeatures } from "@/lib/app-config";
import { SOCIAL_PROFILES } from "@/lib/seo";
import { PRIVACY_PATH, TERMS_PATH } from "@/features/legal/constants";

// `prefetch: false` untuk route yang dirender per request: footer tampil di setiap
// halaman publik, jadi prefetch-nya menjalankan Function di setiap kunjungan tanpa
// mempercepat apa pun (route-nya tidak punya loading.tsx untuk di-prefetch).
const FOOTER_LINKS: {
  label: string;
  href: string;
  feature?: FeatureName;
  prefetch?: false;
}[] = [
  { label: "Beranda", href: "/" },
  { label: "Artikel", href: "/article", feature: "article" },
  { label: "JLPT Meter", href: "/jlpt-meter" },
  { label: "Mock JLPT", href: "/test-package", feature: "testPackage" },
  { label: "SIM Gentsuki", href: "/gentsuki" },
  { label: "Masuk", href: "/login", prefetch: false },
  { label: "Daftar", href: "/register", prefetch: false },
  { label: "Laporkan masalah", href: "/report", feature: "report", prefetch: false },
  // Dokumen hukum sengaja tanpa feature flag: keduanya tidak boleh bisa dimatikan.
  { label: "Kebijakan Privasi", href: PRIVACY_PATH },
  { label: "Syarat & Ketentuan", href: TERMS_PATH },
];

export async function PublicFooter() {
  const features = await getFeatures();
  return (
    <footer className="border-t-[3px] border-neo-ink bg-white">
      <PageContainer className="grid gap-10 py-12 md:grid-cols-[1.3fr_0.7fr] md:py-16">
        <div>
          <BrandMark />
          <p className="mt-5 max-w-md text-base leading-7 text-foreground/70">
            Latihan JLPT yang tegas, terukur, dan mudah ditinjau kembali. Fokus pada
            soal, pola kesalahan, dan progres yang benar-benar milikmu.
          </p>
          {/* Tautan dua arah situs ↔ akun (ditambah `sameAs` di JSON-LD) membantu
              mesin pencari mengenali akun-akun ini sebagai milik Nihongofy. */}
          <ul className="mt-6 flex flex-wrap gap-3" aria-label="Media sosial Nihongofy">
            {SOCIAL_PROFILES.map((profile) => (
              <li key={profile.url}>
                <a
                  href={profile.url}
                  target="_blank"
                  rel="me noopener noreferrer"
                  className="neo-button min-h-9 bg-white px-3.5 py-1.5 text-black"
                >
                  {profile.label}
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </div>

        <nav className="grid grid-cols-2 gap-x-8 gap-y-3 md:justify-self-end" aria-label="Navigasi footer">
          {FOOTER_LINKS.filter((item) => !item.feature || features[item.feature]).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={item.prefetch}
              className="inline-flex items-center gap-1.5 font-bold underline decoration-2 underline-offset-4 hover:decoration-neo-blue"
            >
              {item.label}
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </PageContainer>
      <div className="border-t-[3px] border-neo-ink bg-neo-ink py-4 text-white">
        <PageContainer className="flex flex-col gap-1 font-mono text-xs sm:flex-row sm:items-center sm:justify-between">
          <span>NIHONGOFY / 日本語</span>
          <span>© {new Date().getFullYear()} Belajar bahasa Jepang dengan cara seru & terstruktur.</span>
        </PageContainer>
      </div>
    </footer>
  );
}
