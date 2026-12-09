import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";
import type { Metadata } from "next";

// Sesi ujian tidak boleh diindeks: isinya soal, dan URL-nya terikat attempt.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function ExamLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.testPackage) notFound();

  return children;
}
