import "server-only";
import { updateTag } from "next/cache";
import { CACHE_TAGS } from "@/constants/cache-key";

/**
 * Membatalkan cache satu paket soal beserta daftar yang memuatnya. Dipakai aksi
 * admin yang mengubah paket dan tombol per paket di /admin/ops (setelah seed dari
 * terminal, yang berjalan di luar app). Paket lain tidak ikut dirender ulang.
 */
export function updateTestPackageTags(packageId?: number) {
  updateTag(CACHE_TAGS.testPackageList);
  updateTag(CACHE_TAGS.practiceCatalog);
  if (packageId !== undefined) {
    updateTag(CACHE_TAGS.testPackageDetail(packageId));
    updateTag(CACHE_TAGS.testPackageQuestions(packageId));
  }
}
