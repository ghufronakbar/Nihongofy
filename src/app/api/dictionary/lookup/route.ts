import { dictionaryLookupBodySchema } from "@/features/dictionary/schemas";
import { lookupDictionaryRequest } from "@/features/dictionary/service";
import type { DictionaryResponse } from "@/features/dictionary/types";

export const runtime = "nodejs";

// Lookup kamus memakai Route Handler, bukan Server Action — pengecualian yang
// sama seperti `/api/account/export` dan `/api/conversation/.../turn`. Server
// Action berjalan di function halaman pemanggilnya, jadi shard kamus (16,5 MB)
// dulu harus dibundel ke semua route. Sekarang shard hanya di-include untuk
// route ini (lihat `outputFileTracingIncludes` di next.config.ts).
//
// POST, bukan GET: kata yang dipilih user tidak boleh muncul di URL atau log
// request. Seluruh guard (flag, zod, limiter, timeout) ada di service.

const STATUS: Record<Exclude<DictionaryResponse, { ok: true }>["code"], number> = {
  disabled: 404,
  invalid: 400,
  busy: 429,
  unavailable: 503,
};

export async function POST(request: Request) {
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    // Body bukan JSON: diteruskan sebagai query kosong agar service tetap
    // memeriksa flag lebih dulu, lalu menolaknya sebagai `invalid`.
  }
  const parsed = dictionaryLookupBodySchema.safeParse(body);
  const response = await lookupDictionaryRequest(
    parsed.success ? parsed.data.query : null,
    request.headers.get("x-forwarded-for"),
  );
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (!response.ok && response.retryAfterSeconds) headers.set("Retry-After", String(response.retryAfterSeconds));
  return Response.json(response, { status: response.ok ? 200 : STATUS[response.code], headers });
}
