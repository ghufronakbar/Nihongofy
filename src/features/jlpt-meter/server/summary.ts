import "server-only";
import { getSession } from "@/lib/auth";
import { getMeterHistory, type MeterHistory } from "./history";

/** Riwayat JLPT Meter milik user yang sedang login, untuk dashboard. */
export async function getViewerMeterHistory(): Promise<MeterHistory | null> {
  const session = await getSession();
  return session ? getMeterHistory(session.userId) : null;
}
