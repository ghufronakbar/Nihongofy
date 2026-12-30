"use server";

import { revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  APP_CONFIG_ID,
  FEATURE_TOGGLE_NAMES,
  FEATURES_CACHE_TTL_MS,
  invalidateFeaturesCache,
  readFeatureToggles,
  type FeatureToggles,
} from "@/lib/app-config";
import { recordAdminAction, recordAdminActionTx } from "../audit";
import { updateTestPackageTags } from "../test-package/cache";
import { INVALIDATABLE_TAGS, type InvalidatableTag } from "./cache-tags";

const InvalidateCacheSchema = z.object({
  tag: z.enum(Object.keys(INVALIDATABLE_TAGS) as [InvalidatableTag, ...InvalidatableTag[]]),
});

type InvalidateCacheInput = z.infer<typeof InvalidateCacheSchema>;
export type OpsActionResult = { ok: true; message: string } | { ok: false; message: string };

export async function invalidateCacheTagAction(
  input: InvalidateCacheInput,
): Promise<OpsActionResult> {
  const actor = await requireAdmin();

  const validated = InvalidateCacheSchema.safeParse(input);
  if (!validated.success) return { ok: false, message: "Tag tidak dikenal." };

  const tag = INVALIDATABLE_TAGS[validated.data.tag];
  updateTag(tag);

  await recordAdminAction({
    actor,
    action: "ops.cache_invalidate",
    targetType: "cache-tag",
    targetId: validated.data.tag,
    summary: `Menginvalidasi tag cache "${tag}" secara manual.`,
  });

  return { ok: true, message: `Tag "${tag}" diinvalidasi.` };
}

const InvalidateTestPackageCacheSchema = z.object({
  testPackageId: z.number().int().positive(),
});

type InvalidateTestPackageCacheInput = z.infer<typeof InvalidateTestPackageCacheSchema>;

/**
 * Untuk seed dan sinkronisasi dari terminal: hanya halaman paket itu yang
 * dirender ulang. Tag `testPackageQuestionBank` membatalkan mode baca semua paket.
 */
export async function invalidateTestPackageCacheAction(
  input: InvalidateTestPackageCacheInput,
): Promise<OpsActionResult> {
  const actor = await requireAdmin();

  const validated = InvalidateTestPackageCacheSchema.safeParse(input);
  if (!validated.success) return { ok: false, message: "Paket tidak dikenal." };

  const testPackage = await prisma.testPackage.findUnique({
    where: { id: validated.data.testPackageId },
    select: { id: true, name: true },
  });
  if (!testPackage) return { ok: false, message: "Paket tidak ditemukan." };

  updateTestPackageTags(testPackage.id);

  await recordAdminAction({
    actor,
    action: "ops.cache_invalidate",
    targetType: "test-package",
    targetId: testPackage.id,
    summary: `Menghapus cache paket "${testPackage.name}" secara manual.`,
  });

  return { ok: true, message: `Cache paket "${testPackage.name}" dihapus.` };
}

const UpdateFeatureToggleSchema = z.object({
  name: z.enum(FEATURE_TOGGLE_NAMES),
  enabled: z.boolean(),
});

type UpdateFeatureToggleInput = z.infer<typeof UpdateFeatureToggleSchema>;

// Jeda sebelum halaman statis dibatalkan: lebih lama dari cache flag per
// instance, supaya halaman yang dirender ulang setelahnya pasti membaca nilai
// baru dari instance mana pun.
const STATIC_PAGES_REVALIDATE_DELAY_MS = FEATURES_CACHE_TTL_MS + 5_000;

/**
 * Menyalakan atau mematikan satu kolom `AppConfig`. Perubahan dan catatan
 * audit-nya ditulis dalam satu transaksi. Halaman dinamis dan Server Action
 * memakai nilai baru paling lambat `FEATURES_CACHE_TTL_MS` (instance ini
 * langsung); seluruh halaman statis dibatalkan setelah jeda di atas dan
 * dirender ulang pada kunjungan berikutnya.
 */
export async function updateFeatureToggleAction(
  input: UpdateFeatureToggleInput,
): Promise<OpsActionResult> {
  const actor = await requireAdmin();

  const validated = UpdateFeatureToggleSchema.safeParse(input);
  if (!validated.success) return { ok: false, message: "Flag tidak dikenal." };
  const { name, enabled } = validated.data;
  const state = enabled ? "aktif" : "mati";

  const changed = await prisma.$transaction(async (tx) => {
    const { toggles } = await readFeatureToggles(tx);
    if (toggles[name] === enabled) return false;

    const patch: Partial<FeatureToggles> = { [name]: enabled };
    // Baris yang belum ada dibuat dengan default kolom untuk flag lain, yang
    // sama dengan FEATURE_TOGGLE_DEFAULTS (dijaga src/lib/app-config.test.ts).
    await tx.appConfig.upsert({
      where: { id: APP_CONFIG_ID },
      create: { id: APP_CONFIG_ID, ...patch },
      update: patch,
    });
    await recordAdminActionTx(tx, {
      actor,
      action: "ops.feature_toggle",
      targetType: "feature-flag",
      targetId: name,
      summary: `${enabled ? "Menyalakan" : "Mematikan"} flag "${name}".`,
    });
    return true;
  });

  if (!changed) return { ok: true, message: `Flag "${name}" sudah ${state}.` };

  invalidateFeaturesCache();
  after(async () => {
    await new Promise((resolve) => setTimeout(resolve, STATIC_PAGES_REVALIDATE_DELAY_MS));
    revalidatePath("/", "layout");
  });

  return {
    ok: true,
    message: `Flag "${name}" sekarang ${state}. Halaman publik statis ikut diperbarui sekitar satu menit lagi.`,
  };
}
