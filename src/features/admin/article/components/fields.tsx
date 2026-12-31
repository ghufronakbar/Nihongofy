import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const CONTROL =
  "rounded-lg border-2 border-neo-ink bg-white text-neo-ink shadow-neo-sm transition-[translate,box-shadow] focus-visible:-translate-px focus-visible:ring-0 focus-visible:shadow-neo";

export function EditorInput({ className, ...props }: ComponentProps<typeof Input>) {
  return (
    <Input
      className={cn(CONTROL, "h-11 px-3 read-only:bg-muted read-only:shadow-none", className)}
      {...props}
    />
  );
}

export function EditorTextarea({ className, ...props }: ComponentProps<typeof Textarea>) {
  return <Textarea className={cn(CONTROL, "px-3 py-2.5", className)} {...props} />;
}

// `className` milik NativeSelect jatuh ke pembungkusnya, jadi gaya select lewat anaknya.
export function EditorSelect({ className, ...props }: ComponentProps<typeof NativeSelect>) {
  return (
    <NativeSelect
      className={cn(
        "w-full [&>select]:h-11 [&>select]:cursor-pointer [&>select]:border-2 [&>select]:border-neo-ink [&>select]:bg-white [&>select]:pl-3 [&>select]:font-semibold [&>select]:text-neo-ink [&>select]:shadow-neo-sm [&>select]:focus-visible:ring-0 [&>select]:focus-visible:shadow-neo [&>svg]:text-neo-ink",
        className,
      )}
      {...props}
    />
  );
}

export function EditorCheckbox({
  label,
  className,
  ...props
}: Omit<ComponentProps<"input">, "type"> & { label: string }) {
  return (
    <label
      className={cn(
        "inline-flex min-h-11 w-fit cursor-pointer items-center gap-2.5 rounded-lg border-2 border-neo-ink bg-white px-3.5 text-sm font-bold text-neo-ink shadow-neo-sm transition-colors hover:bg-neo-paper has-checked:bg-neo-yellow has-disabled:cursor-not-allowed",
        className,
      )}
    >
      <input type="checkbox" className="size-4.5 cursor-[inherit] accent-neo-ink" {...props} />
      {label}
    </label>
  );
}

export function EditorIconButton({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border-2 border-neo-ink bg-white text-neo-ink shadow-neo-sm transition-[translate,box-shadow,background-color] hover:bg-neo-yellow active:translate-0.5 active:shadow-none disabled:cursor-not-allowed disabled:bg-white disabled:opacity-35 disabled:shadow-none sm:size-10",
        className,
      )}
      {...props}
    />
  );
}
