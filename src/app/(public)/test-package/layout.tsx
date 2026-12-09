import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";

export default async function TestPackageLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.testPackage) notFound();

  return children;
}
