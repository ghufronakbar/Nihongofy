import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";

export default async function AnalyticsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.analytics) notFound();

  return children;
}
