"use client";

import { useCallback, useEffect, useState } from "react";
import { useSignedInHint } from "@/hooks/use-signed-in-hint";
import { syncSessionHint } from "@/lib/session-hint";

/**
 * Data pribadi untuk halaman /gentsuki yang dirender statis: diminta dari
 * browser lewat Server Action hanya bila ada penanda login. Tamu tidak memanggil
 * server sama sekali.
 *
 * - `loading`: prerender/hydration atau request masih berjalan.
 * - `guest`: tidak login, atau penanda basi (action mengembalikan `null`).
 * - `error`: request gagal; data lokal tetap bisa dipakai.
 */
export type SignedInData<T> =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "error" }
  | { status: "ready"; data: T };

type Fetched<T> = { key: string } & ({ value: T | null } | { error: true });

/** `load` harus stabil (useCallback atau fungsi modul); `key` membedakan data yang diminta. */
export function useSignedInData<T>(key: string, load: () => Promise<T | null>) {
  const signedIn = useSignedInHint();
  const [fetched, setFetched] = useState<Fetched<T> | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    load().then(
      (value) => {
        if (cancelled) return;
        // Penanda basi: action sudah menghapus cookie-nya, samakan atribut <html>.
        if (value === null) syncSessionHint();
        setFetched({ key, value });
      },
      () => {
        if (!cancelled) setFetched({ key, error: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [signedIn, key, load]);

  /** Perbarui data yang sudah dimuat (mis. setelah menjawab), tanpa request ulang. */
  const update = useCallback(
    (updater: (current: T) => T) => {
      setFetched((previous) =>
        previous && previous.key === key && "value" in previous && previous.value !== null
          ? { key, value: updater(previous.value) }
          : previous,
      );
    },
    [key],
  );

  let state: SignedInData<T>;
  if (signedIn === null) state = { status: "loading" };
  else if (!signedIn) state = { status: "guest" };
  else if (!fetched || fetched.key !== key) state = { status: "loading" };
  else if ("error" in fetched) state = { status: "error" };
  else if (fetched.value === null) state = { status: "guest" };
  else state = { status: "ready", data: fetched.value };

  return [state, update] as const;
}

/** Tautan login yang kembali ke halaman ini. */
export function loginHref(path: string): string {
  return `/login?next=${encodeURIComponent(path)}`;
}
