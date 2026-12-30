"use client";

import { useFormStatus } from "react-dom";

/** Dua jawaban dalam satu form; nilai tombol yang ditekan ikut terkirim. */
export function ConsentButtons() {
  const { pending, data } = useFormStatus();
  const decision = pending ? data?.get("decision") : null;

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <button
        type="submit"
        name="decision"
        value="allow"
        disabled={pending}
        className="neo-button flex-1 cursor-pointer bg-neo-green text-black"
      >
        {decision === "allow" ? "Menghubungkan…" : "Izinkan"}
      </button>
      <button
        type="submit"
        name="decision"
        value="deny"
        disabled={pending}
        className="neo-button flex-1 cursor-pointer bg-white text-black"
      >
        {decision === "deny" ? "Membatalkan…" : "Tolak"}
      </button>
    </div>
  );
}
