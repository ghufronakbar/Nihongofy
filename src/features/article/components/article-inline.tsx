import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { renderInlineJapanese } from "@/components/japanese-text";
import { parseArticleInline, type ArticleInline } from "../lib/inline-markup";

function renderNodes(nodes: ArticleInline[]): ReactNode {
  return nodes.map((node, index) => {
    switch (node.type) {
      case "text":
        return <Fragment key={index}>{node.value}</Fragment>;
      case "japanese":
        return <Fragment key={index}>{renderInlineJapanese(node.markup)}</Fragment>;
      case "bold":
        return <strong key={index}>{renderNodes(node.children)}</strong>;
      case "italic":
        return <em key={index}>{renderNodes(node.children)}</em>;
      case "underline":
        return (
          <span key={index} className="underline underline-offset-4">
            {renderNodes(node.children)}
          </span>
        );
      case "link":
        return node.href.startsWith("/") ? (
          <Link key={index} href={node.href} className="article-link">
            {renderNodes(node.children)}
          </Link>
        ) : (
          <a
            key={index}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer"
            className="article-link"
          >
            {renderNodes(node.children)}
            <span className="sr-only"> (buka di tab baru)</span>
          </a>
        );
    }
  });
}

export function ArticleInlineText({ text }: { text: string }) {
  return <>{renderNodes(parseArticleInline(text))}</>;
}
