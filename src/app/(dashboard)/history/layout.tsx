import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";

export default async function HistoryLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.history) notFound();

  return children;
}
