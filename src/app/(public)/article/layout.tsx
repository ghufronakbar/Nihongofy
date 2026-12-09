import { articleJapaneseFont } from "@/features/article/fonts";
import "@/features/article/article.css";
import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";

export default async function ArticleLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.article) notFound();

  return <div className={articleJapaneseFont.variable}>{children}</div>;
}
