import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";
import "@/features/onigiri-kitchen/kitchen.css";

export default async function OnigiriKitchenLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const features = await getFeatures();
  if (!features.onigiriKitchen) notFound();
  return children;
}
