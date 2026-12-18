import Link from "next/link";
import { LogoMark } from "@/components/logo-mark";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn(
        "group inline-flex items-center gap-3 font-extrabold tracking-[-0.04em] text-neo-ink",
        className,
      )}
      aria-label="Nihongofy, kembali ke beranda"
    >
      <LogoMark className="size-11 shrink-0 drop-shadow-[2px_2px_0_var(--neo-ink)] transition-transform group-hover:-rotate-6" />
      <span className="leading-none">
        <span className="block text-xl font-black">Nihongofy</span>
        <span className="mt-1 block font-mono text-[0.58rem] font-bold tracking-[0.15em] uppercase text-foreground/75">
          日本語
        </span>
      </span>
    </Link>
  );
}
