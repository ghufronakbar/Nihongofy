"use client";

import { useSyncExternalStore } from "react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { DEFAULT_TIME_ZONE, formatInTimeZone } from "@/lib/time-zone";

const subscribeNever = () => () => {};

/**
 * "3 jam lalu" yang hanya dihitung di browser. Halaman statis (ISR) bisa berumur
 * berjam-jam: waktu relatif yang dihitung saat render akan basi, tidak cocok
 * saat hydration, dan membuat setiap regenerasi menghasilkan HTML berbeda (ISR
 * write baru). Server dan hydration memakai tanggal absolut dengan zona waktu
 * tetap, sehingga hasilnya sama di mana pun dirender.
 */
export function RelativeTime({ date }: { date: Date }) {
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const absolute = formatInTimeZone(date, DEFAULT_TIME_ZONE, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return (
    <time dateTime={date.toISOString()} title={hydrated ? absolute : undefined}>
      {hydrated ? formatDistanceToNow(date, { addSuffix: true, locale: idLocale }) : absolute}
    </time>
  );
}
