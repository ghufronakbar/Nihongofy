"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  revokeAllMcpConnectionsAction,
  revokeMcpConnectionAction,
  type McpConnectionActionResult,
} from "../actions";

function useRevoke() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function revoke(question: string, action: () => Promise<McpConnectionActionResult>) {
    if (isPending || !window.confirm(question)) return;
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) toast.success(result.message);
        else toast.error(result.message);
        router.refresh();
      } catch {
        toast.error("Akses belum dicabut. Coba lagi.");
      }
    });
  }
  return { isPending, revoke };
}

const buttonClass = "neo-button cursor-pointer bg-white text-black";

export function RevokeConnectionButton({ id, name }: { id: string; name: string }) {
  const { isPending, revoke } = useRevoke();
  return (
    <button
      type="button"
      aria-disabled={isPending || undefined}
      aria-label={`Cabut akses ${name}`}
      className={buttonClass}
      onClick={() =>
        revoke(`Cabut akses ${name}? Agen ini langsung tidak bisa mengelola artikel.`, () =>
          revokeMcpConnectionAction({ connectionId: id }),
        )
      }
    >
      {isPending ? "Mencabut…" : "Cabut akses"}
    </button>
  );
}

export function RevokeAllConnectionsButton() {
  const { isPending, revoke } = useRevoke();
  return (
    <button
      type="button"
      aria-disabled={isPending || undefined}
      className={buttonClass}
      onClick={() =>
        revoke(
          "Cabut akses semua agen? Setiap agen harus dihubungkan ulang untuk mengelola artikel.",
          revokeAllMcpConnectionsAction,
        )
      }
    >
      {isPending ? "Mencabut…" : "Cabut semua"}
    </button>
  );
}
