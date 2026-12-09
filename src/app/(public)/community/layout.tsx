import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";

export default async function CommunityLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.community) notFound();

  return children;
}
