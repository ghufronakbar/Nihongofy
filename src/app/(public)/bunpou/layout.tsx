import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";

export default async function BunpouLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.bunpou) notFound();

  return children;
}
