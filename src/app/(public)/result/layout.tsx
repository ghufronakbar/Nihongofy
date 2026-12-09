import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";
import type { Metadata } from "next";

// Halaman hasil terikat attempt tertentu dan sering ditempel ke chat. Tidak
// diindeks, tapi preview share default dari root tetap berlaku.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function ResultLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.testPackage) notFound();

  return children;
}
