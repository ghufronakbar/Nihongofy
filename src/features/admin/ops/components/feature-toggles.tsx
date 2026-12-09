"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Switch } from "@/components/ui/switch";
import type { FeatureToggleName } from "@/lib/app-config";
import { updateFeatureToggleAction, type OpsActionResult } from "../actions";

export type FeatureToggleRow = {
  name: FeatureToggleName;
  /** Nilai kolom `AppConfig`. */
  enabled: boolean;
  /** Nilai yang dipakai aplikasi setelah ketergantungan antarmodul. */
  effective: boolean;
  /** Alasan flag yang dinyalakan tetap mati, bila ada. */
  reason: string | null;
  /** Modul turunan yang ikut mati bila flag ini dimatikan. */
  dependents: FeatureToggleName[];
};

function confirmMessage(row: FeatureToggleRow, enabled: boolean) {
  if (enabled) return `Nyalakan "${row.name}" untuk semua pengunjung?`;
  const dependents =
    row.dependents.length > 0 ? `\n\nIkut mati: ${row.dependents.join(", ")}.` : "";
  return (
    `Matikan "${row.name}"? Halaman, menu, dan tombol modul ini hilang untuk semua pengunjung ` +
    `(halaman publik statis menyusul sekitar satu menit).${dependents}`
  );
}

export function FeatureToggles({ rows }: { rows: FeatureToggleRow[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingName, setPendingName] = useState<FeatureToggleName | null>(null);
  const [notice, setNotice] = useState<OpsActionResult | null>(null);

  function toggle(row: FeatureToggleRow, enabled: boolean) {
    if (!window.confirm(confirmMessage(row, enabled))) return;
    setNotice(null);
    setPendingName(row.name);
    startTransition(async () => {
      try {
        setNotice(await updateFeatureToggleAction({ name: row.name, enabled }));
        router.refresh();
      } catch {
        setNotice({ ok: false, message: "Flag gagal disimpan. Coba lagi." });
      } finally {
        setPendingName(null);
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.name}
            className="flex items-center justify-between gap-3 border-b-2 border-neo-ink/10 py-1.5"
          >
            <div className="min-w-0">
              <span className="font-mono text-xs font-bold">{row.name}</span>
              {row.reason && (
                <p className="font-mono text-[10px] font-semibold text-neo-coral">
                  efektif mati: {row.reason}
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={`inline-flex items-center border-2 border-neo-ink px-2 py-0 font-mono text-[10px] font-black uppercase ${
                  row.effective ? "bg-neo-paper" : "bg-neo-coral text-white"
                }`}
              >
                {row.effective ? "aktif" : "mati"}
              </span>
              <Switch
                checked={row.enabled}
                disabled={isPending}
                aria-label={`Flag ${row.name}`}
                aria-busy={pendingName === row.name}
                onCheckedChange={(checked) => toggle(row, checked)}
              />
            </div>
          </div>
        ))}
      </div>
      {notice && (
        <p
          role="status"
          className={`text-xs font-bold ${notice.ok ? "text-foreground/70" : "text-neo-coral"}`}
        >
          {notice.message}
        </p>
      )}
    </div>
  );
}
