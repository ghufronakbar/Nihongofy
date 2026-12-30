import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/marketing/brand-mark";
import { MCP_AUTHORIZE_PATH } from "@/constants/mcp";
import { decideMcpAccessAction, switchMcpAccountAction } from "@/features/article-mcp/actions";
import { ConsentButtons } from "@/features/article-mcp/components/consent-buttons";
import {
  AUTHORIZE_PARAMS,
  readAuthorizeParams,
  type AuthorizeParams,
} from "@/features/article-mcp/lib/authorize-request";
import { readAuthorizeRequest } from "@/features/article-mcp/oauth";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Izinkan agen",
  robots: { index: false, follow: false },
};

const PERMISSIONS = [
  "Membaca semua artikel, termasuk draf dan arsip",
  "Membuat, mengubah, menerbitkan, dan mengarsipkan artikel",
  "Menghapus draf yang belum pernah terbit",
  "Mengunggah gambar artikel",
];

function authorizePath(params: AuthorizeParams) {
  return `${MCP_AUTHORIZE_PATH}?${new URLSearchParams(params as Record<string, string>)}`;
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="neo-grid-paper flex min-h-[100dvh] flex-1 flex-col items-center justify-center gap-6 p-4 sm:p-6">
      <BrandMark />
      <section
        className="neo-surface w-full max-w-lg bg-white p-6 text-black sm:p-8"
        aria-labelledby="authorize-title"
      >
        <h1 id="authorize-title" className="text-2xl leading-tight font-black break-words sm:text-3xl">
          {title}
        </h1>
        {children}
      </section>
    </main>
  );
}

export default async function AuthorizePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = readAuthorizeParams(await searchParams);
  const result = readAuthorizeRequest(params);

  if (!params || result.kind === "untrusted")
    return (
      <Shell title="Permintaan tidak dapat diproses">
        <p className="mt-4 font-medium">
          {result.kind === "untrusted"
            ? result.message
            : "Permintaan ini tidak dikenali. Mulai lagi dari aplikasi agen kamu."}
        </p>
      </Shell>
    );
  if (result.kind === "rejected") redirect(result.redirectTo);

  const sessionUser = await getSessionUser();
  if (!sessionUser) redirect(`/login?next=${encodeURIComponent(authorizePath(params))}`);

  const hiddenInputs = AUTHORIZE_PARAMS.map((name) =>
    params[name] === undefined ? null : (
      <input key={name} type="hidden" name={name} value={params[name]} />
    ),
  );

  if (sessionUser.user.role !== "ADMIN")
    return (
      <Shell title="Akun ini tidak bisa mengelola artikel">
        <p className="mt-4 font-medium break-words">
          Kamu masuk sebagai <strong>{sessionUser.user.displayName}</strong>. Hanya akun admin yang
          bisa menghubungkan agen artikel.
        </p>
        <form action={switchMcpAccountAction} className="mt-6">
          {hiddenInputs}
          <button type="submit" className="neo-button w-full cursor-pointer bg-neo-yellow text-black">
            Keluar dan pakai akun lain
          </button>
        </form>
      </Shell>
    );

  const { request } = result;
  return (
    <Shell title={`Izinkan ${request.clientName} mengelola artikel?`}>
      <dl className="mt-5 grid gap-3 border-y-2 border-neo-ink/20 py-4 text-sm">
        <div>
          <dt className="font-bold text-slate-600">Akses dikirim ke</dt>
          <dd className="text-base font-extrabold break-words">{request.destination}</dd>
        </div>
        <div>
          <dt className="font-bold text-slate-600">Akun admin</dt>
          <dd className="text-base font-extrabold break-words">{sessionUser.user.displayName}</dd>
        </div>
      </dl>

      <h2 className="mt-5 font-extrabold">Yang bisa dilakukan agen ini</h2>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm font-medium">
        {PERMISSIONS.map((permission) => (
          <li key={permission}>{permission}</li>
        ))}
      </ul>
      <p className="mt-4 text-sm font-medium">
        Agen tidak bisa membuka soal, akun, atau data pengguna. Setiap perubahan artikel tercatat
        atas nama kamu, dan aksesnya bisa dicabut di Admin, bagian Artikel.
      </p>
      <p className="mt-4 border-2 border-neo-ink bg-neo-yellow px-3 py-2 text-sm font-bold">
        Nama agen ditulis oleh aplikasinya sendiri. Izinkan hanya bila kamu yang baru saja memulai
        sambungan ini.
      </p>

      <form action={decideMcpAccessAction} className="mt-6">
        {hiddenInputs}
        <ConsentButtons />
      </form>
    </Shell>
  );
}
