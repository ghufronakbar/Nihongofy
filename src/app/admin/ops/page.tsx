import Link from "next/link";
import type { Metadata } from "next";
import { Info } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import {
  FEATURE_TOGGLE_NAMES,
  FEATURE_TOGGLE_PARENTS,
  featureFlagsFrom,
  readFeatureToggles,
} from "@/lib/app-config";
import { INVALIDATABLE_TAGS, type InvalidatableTag } from "@/features/admin/ops/cache-tags";
import {
  getAuditLogTotal,
  listAdminAuditLog,
  listTestPackageCacheOptions,
} from "@/features/admin/ops/queries";
import { CacheInvalidator } from "@/features/admin/ops/components/cache-invalidator";
import { TestPackageCacheInvalidator } from "@/features/admin/ops/components/test-package-cache-invalidator";
import {
  FeatureToggles,
  type FeatureToggleRow,
} from "@/features/admin/ops/components/feature-toggles";

export const metadata: Metadata = { title: "Operasional - Admin" };

// Mengubah flag menjadwalkan pembatalan halaman statis ~65 detik kemudian lewat
// `after()`; function halaman ini harus tetap hidup selama itu.
export const maxDuration = 120;

export default async function AdminOpsPage() {
  await requireAdmin();

  const [auditLog, auditTotal, { toggles, stored }, testPackages] = await Promise.all([
    listAdminAuditLog(),
    getAuditLogTotal(),
    readFeatureToggles(),
    listTestPackageCacheOptions(),
  ]);
  const effective = featureFlagsFrom(toggles);
  const flagRows: FeatureToggleRow[] = FEATURE_TOGGLE_NAMES.map((name) => {
    const parent = FEATURE_TOGGLE_PARENTS[name];
    let reason: string | null = null;
    if (toggles[name] && !effective[name]) {
      reason =
        parent && !effective[parent] ? `butuh ${parent}` : "provider conversation produksi belum siap";
    }
    return {
      name,
      enabled: toggles[name],
      effective: effective[name],
      reason,
      dependents: FEATURE_TOGGLE_NAMES.filter((other) => FEATURE_TOGGLE_PARENTS[other] === name),
    };
  });
  const tags = (Object.keys(INVALIDATABLE_TAGS) as InvalidatableTag[]).map((key) => ({
    key,
    value: INVALIDATABLE_TAGS[key],
  }));

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-black uppercase text-neo-ink sm:text-3xl">Operasional</h1>
        <p className="mt-1 text-sm font-semibold text-foreground/70">
          Status feature flag, invalidasi cache manual, dan jejak aksi admin.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-mono text-xs font-black uppercase tracking-wider text-foreground/60">
          Feature flag
        </h2>
        <p className="flex items-start gap-2 text-xs font-semibold text-foreground/70">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          <span>
            Tersimpan di tabel <code className="font-mono">AppConfig</code> (satu baris). Setiap
            perubahan tercatat di jejak aksi admin, berlaku di halaman dinamis paling lambat 1
            menit, dan halaman publik statis dirender ulang sekitar 1 menit setelahnya. Badge
            menunjukkan nilai efektif: flag turunan ikut mati bila induknya mati.
            {!stored &&
              " Baris AppConfig belum ada, jadi yang tampil nilai default; perubahan pertama membuat barisnya."}
          </span>
        </p>
        <div className="neo-surface border-[3px] border-neo-ink bg-white p-5 shadow-neo">
          <FeatureToggles rows={flagRows} />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-mono text-xs font-black uppercase tracking-wider text-foreground/60">
          Invalidasi cache
        </h2>
        <p className="text-xs font-semibold text-foreground/70">
          Diperlukan setelah seed dari terminal. Perubahan lewat halaman admin membatalkan cache-nya
          sendiri.
        </p>
        <div className="neo-surface flex flex-col gap-6 border-[3px] border-neo-ink bg-white p-5 shadow-neo">
          <div className="flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-black">Satu paket soal</h3>
              <p className="mt-1 text-xs font-semibold text-foreground/70">
                Merender ulang mode baca dan detail paket itu, daftar paket, serta katalog latihan.
                Mode baca paket lain tidak tersentuh.
              </p>
            </div>
            <TestPackageCacheInvalidator packages={testPackages} />
          </div>
          <div className="flex flex-col gap-3 border-t-2 border-neo-ink/10 pt-5">
            <div>
              <h3 className="text-sm font-black">Tag global</h3>
              <p className="mt-1 text-xs font-semibold text-foreground/70">
                <code className="font-mono">{INVALIDATABLE_TAGS.testPackageQuestionBank}</code> dan{" "}
                <code className="font-mono">{INVALIDATABLE_TAGS.bunpouCatalog}</code> masing-masing
                merender ulang mode baca semua paket dan memakan kuota CPU Vercel. Pakai hanya bila
                banyak paket berubah atau setelah <code className="font-mono">seed:bunpou</code>.
              </p>
            </div>
            <CacheInvalidator tags={tags} />
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-mono text-xs font-black uppercase tracking-wider text-foreground/60">
          Jejak aksi admin ({auditTotal})
        </h2>
        <p className="text-xs font-semibold text-foreground/70">
          Ditulis di transaksi yang sama dengan mutasinya bila aksinya menyentuh database, jadi
          tidak ada perubahan yang tersimpan tanpa catatannya. Baris log tidak pernah diubah atau
          dihapus oleh aplikasi.
        </p>
        {auditLog.length === 0 ? (
          <div className="neo-surface border-[3px] border-neo-ink bg-white p-6 text-sm font-semibold text-foreground/70 shadow-neo">
            Belum ada aksi admin yang tercatat.
          </div>
        ) : (
          <div className="neo-surface min-w-0 overflow-x-auto border-[3px] border-neo-ink bg-white shadow-neo">
            <table className="w-full min-w-2xl border-collapse text-sm">
              <thead>
                <tr className="border-b-[3px] border-neo-ink bg-neo-paper text-left">
                  <th className="px-4 py-3 font-mono text-[10px] font-black uppercase">Waktu</th>
                  <th className="px-4 py-3 font-mono text-[10px] font-black uppercase">Aktor</th>
                  <th className="px-4 py-3 font-mono text-[10px] font-black uppercase">Aksi</th>
                  <th className="px-4 py-3 font-mono text-[10px] font-black uppercase">Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {auditLog.map((row) => (
                  <tr key={row.id} className="border-b-2 border-neo-ink/15 align-top last:border-b-0">
                    <td className="px-4 py-2 font-mono text-[11px] whitespace-nowrap">
                      {row.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                    </td>
                    <td className="px-4 py-2 text-xs font-bold">
                      {row.actorId ? (
                        <Link
                          href={`/admin/user/${row.actorId}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {row.actorName}
                        </Link>
                      ) : (
                        // Hanya terjadi bila baris User benar-benar hilang. Alur
                        // normal menganonimkan, bukan menghapus, sehingga actorId
                        // tetap ada dan actorName sudah diganti oleh anonimisasi.
                        <span className="text-foreground/50">{row.actorName} (akun hilang)</span>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <span className="inline-flex items-center border-2 border-neo-ink bg-white px-1.5 py-0 font-mono text-[10px] font-black">
                        {row.action}
                      </span>
                      {row.targetId && (
                        <span className="ml-1.5 font-mono text-[10px] text-foreground/50">
                          {row.targetType} #{row.targetId}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-xs font-semibold text-foreground/80">
                      {row.summary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
