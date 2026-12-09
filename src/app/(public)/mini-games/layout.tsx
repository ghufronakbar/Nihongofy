import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";

export default async function MiniGamesLayout({ children }: { children: React.ReactNode }) {
  const features = await getFeatures();
  if (!features.miniGames) notFound();
  return children;
}
