import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from '@vercel/analytics/next';
import { SITE_URL } from "@/constants";
import { getFeatures } from "@/lib/app-config";
import { JsonLd } from "@/components/seo/json-ld";
import { organizationJsonLd, websiteJsonLd } from "@/lib/json-ld";
import { SESSION_HINT_SCRIPT } from "@/lib/session-hint";
import { X_HANDLE } from "@/lib/seo";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#facc00",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: {
    default: "Nihongofy - Belajar Bahasa Jepang & Simulasi JLPT",
    template: "%s | Nihongofy",
  },
  description:
    "Platform belajar bahasa Jepang dan simulasi JLPT (N5 - N1) yang interaktif, terarah, dan menyenangkan. Lengkap dengan Kana, kosakata, latihan cepat, mock test, dan analitik.",
  applicationName: "Nihongofy",
  keywords: [
    "Nihongofy",
    "belajar bahasa Jepang",
    "JLPT N5",
    "JLPT N4",
    "JLPT N3",
    "JLPT N2",
    "JLPT N1",
    "mock test JLPT",
    "latihan JLPT",
    "hiragana",
    "katakana",
    "kosakata jepang",
    "dokkai",
    "bunpou",
    "choukai",
  ],
  authors: [{ name: "Nihongofy" }],
  creator: "Nihongofy",
  publisher: "Nihongofy",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  // JANGAN tambahkan `alternates.canonical` di sini. Field metadata diwarisi
  // oleh segmen di bawahnya, jadi canonical root akan menempel di setiap
  // halaman yang tidak menyetelnya sendiri dan menyatakan halaman itu duplikat
  // dari homepage. Canonical selalu per halaman, lewat `pageMetadata()`.
  openGraph: {
    title: "Nihongofy - Belajar Bahasa Jepang & Simulasi JLPT",
    description:
      "Platform belajar bahasa Jepang dan simulasi JLPT (N5 - N1) dengan cara yang menyenangkan, tegas, dan terarah.",
    url: SITE_URL,
    siteName: "Nihongofy",
    locale: "id_ID",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    site: X_HANDLE,
    title: "Nihongofy - Belajar Bahasa Jepang & Simulasi JLPT",
    description:
      "Platform belajar bahasa Jepang dan simulasi JLPT (N5 - N1) dengan cara yang menyenangkan, tegas, dan terarah.",
  },
  icons: {
    // `favicon.ico` (16–64 px) ditambahkan otomatis oleh file convention.
    // PNG 192 px (kelipatan 48 px, sesuai panduan favicon Google Search) dipasang
    // sebelum SVG supaya Google mengambil raster yang sudah jadi. Semua ikon
    // berasal dari `src/lib/brand-logo.ts`.
    icon: [
      { url: "/app-icon/192", sizes: "192x192", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      // Skrip di <head> menambah `data-auth` sebelum hydration; lihat
      // src/lib/session-hint.ts. Hanya berlaku untuk atribut <html> ini.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SESSION_HINT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <JsonLd data={[organizationJsonLd(), websiteJsonLd(features.article)]} />
        {children}
        {/* Mengirim Core Web Vitals ke Vercel Speed Insights (hanya aktif di
            deployment Vercel; di `next dev` hanya mode debug di console). */}
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}
