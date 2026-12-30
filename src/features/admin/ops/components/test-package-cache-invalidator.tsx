"use client";

import { useState, useTransition } from "react";
import type { JlptLevel } from "@prisma/client";
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { invalidateTestPackageCacheAction, type OpsActionResult } from "../actions";

export type TestPackageCacheOption = { id: number; name: string; jlptLevel: JlptLevel };

export function TestPackageCacheInvalidator({ packages }: { packages: TestPackageCacheOption[] }) {
  const [isPending, startTransition] = useTransition();
  const [selected, setSelected] = useState("");
  const [notice, setNotice] = useState<OpsActionResult | null>(null);

  if (packages.length === 0) {
    return <p className="text-xs font-bold text-foreground/70">Belum ada paket soal.</p>;
  }

  const levels = [...new Set(packages.map((row) => row.jlptLevel))];

  function submit() {
    if (isPending) return;
    setNotice(null);
    startTransition(async () => {
      try {
        setNotice(await invalidateTestPackageCacheAction({ testPackageId: Number(selected) }));
      } catch {
        setNotice({ ok: false, message: "Cache paket gagal dihapus. Coba lagi." });
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-sm">
          <label htmlFor="ops-test-package" className="text-xs font-extrabold">
            Paket soal
          </label>
          <NativeSelect
            id="ops-test-package"
            className="w-full [&_select]:h-11 [&_select]:cursor-pointer [&_select]:border-2 [&_select]:border-neo-ink [&_select]:font-semibold"
            value={selected}
            disabled={isPending}
            onChange={(event) => {
              setSelected(event.target.value);
              setNotice(null);
            }}
          >
            <NativeSelectOption value="">Pilih paket</NativeSelectOption>
            {levels.map((level) => (
              <NativeSelectOptGroup key={level} label={level}>
                {packages
                  .filter((row) => row.jlptLevel === level)
                  .map((row) => (
                    <NativeSelectOption key={row.id} value={String(row.id)}>
                      {row.name}
                    </NativeSelectOption>
                  ))}
              </NativeSelectOptGroup>
            ))}
          </NativeSelect>
        </div>
        <button
          type="button"
          disabled={selected === ""}
          // Bukan `disabled` selama proses: tombol yang dinonaktifkan membuang fokus keyboard.
          aria-disabled={isPending || undefined}
          onClick={submit}
          className="neo-button cursor-pointer bg-white text-xs text-black"
        >
          {isPending ? "Menghapus cache…" : "Hapus cache paket"}
        </button>
      </div>
      {notice && (
        <p
          role="status"
          className={`text-xs font-bold ${notice.ok ? "text-foreground/70" : "text-destructive"}`}
        >
          {notice.message}
        </p>
      )}
    </div>
  );
}
