import type { MeterKind, MeterLevel } from "./data";

export const METER_PATH = "/jlpt-meter";

export function meterLevelLabel(level: MeterLevel | null): string {
  return level ?? "Menuju N5";
}

export const METER_INSTRUCTIONS: Record<MeterKind, string> = {
  reading: "Pilih cara baca kata yang digarisbawahi.",
  context: "Pilih kata yang paling tepat untuk mengisi （　）.",
  grammar: "Pilih bentuk yang paling tepat untuk mengisi （　）.",
  dokkai: "Baca teksnya, lalu jawab pertanyaannya.",
};

export const METER_NAME_MAX = 32;

/** Nama boleh memakai huruf apa pun; dipotong per karakter, bukan per unit UTF-16. */
export function clipMeterName(name: string): string {
  return Array.from(name).slice(0, METER_NAME_MAX).join("");
}

/** Kalimat hasil dan level yang sebaiknya dipelajari berikutnya. */
export const METER_RESULT_COPY: Record<MeterLevel | "none", { summary: string; target: MeterLevel }> = {
  none: { summary: "Dasarnya masih perlu dikuatkan. Mulai dari kosakata dan pola kalimat N5, lalu coba lagi.", target: "N5" },
  N5: { summary: "Kamu sudah memahami kosakata dan kalimat dasar. Berikutnya, materi N4.", target: "N4" },
  N4: { summary: "Kamu bisa mengikuti bahasa Jepang sehari-hari yang sederhana. Berikutnya, materi N3.", target: "N3" },
  N3: { summary: "Kamu sudah melewati tingkat menengah. Berikutnya, bacaan dan ungkapan N2.", target: "N2" },
  N2: { summary: "Kamu nyaman dengan bahasa Jepang untuk kerja dan berita umum. Berikutnya, N1.", target: "N1" },
  N1: { summary: "Kamu lulus semua level di tes ini. Buktikan dengan mock test N1 penuh.", target: "N1" },
};
