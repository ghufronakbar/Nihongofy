"use client";

import { useSyncExternalStore } from "react";
import { hasSessionHint } from "@/lib/session-hint";

const subscribe = () => () => {};

/**
 * Status login menurut cookie penanda (src/lib/session-hint.ts), untuk halaman
 * publik yang dirender statis. `null` saat prerender dan hydration (server tidak
 * tahu), lalu `true`/`false` di browser.
 *
 * Hanya untuk memutuskan apakah data pribadi perlu diminta: `false` berarti tamu
 * sehingga tidak ada request ke server sama sekali. Data yang diminta tetap
 * diotorisasi dengan sesi asli di Server Action-nya.
 */
export function useSignedInHint(): boolean | null {
  return useSyncExternalStore(
    subscribe,
    () => hasSessionHint(document.cookie),
    () => null,
  );
}
