import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";
import "@/features/kana/kana.css";

export default async function KanaLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.kana) notFound();

  return children;
}
