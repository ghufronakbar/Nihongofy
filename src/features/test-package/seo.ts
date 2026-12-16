const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

// Format nama paket hasil seed: "JLPT N1 - 2016年12月" / "JLPT N2 - 2014年07月".
const OFFICIAL_NAME = /^JLPT\s*(N[1-5])\s*-\s*(\d{4})\s*年\s*(\d{1,2})\s*月$/;

export type TestPackageSearchName = {
  /** Nama seperti yang diketik orang di Google, mis. "JLPT N1 Desember 2016". */
  label: string;
  /** Nama asli bila berbeda dari `label`, mis. "JLPT N1 - 2016年12月". */
  officialName: string | null;
};

/**
 * Nama paket disimpan dengan tanggal gaya Jepang ("2016年12月"), sedangkan orang
 * Indonesia mencarinya sebagai "soal JLPT N1 Desember 2016" — "12月" tidak pernah
 * cocok dengan "Desember". Metadata (judul, deskripsi, JSON-LD) memakai `label`;
 * tampilan halaman tetap memakai nama aslinya. Nama di luar format itu dipakai
 * apa adanya, ditambah level bila belum tersebut.
 */
export function testPackageSearchName(name: string, jlptLevel: string): TestPackageSearchName {
  const trimmed = name.trim();
  const match = OFFICIAL_NAME.exec(trimmed);
  const month = match ? MONTHS_ID[Number(match[3]) - 1] : undefined;

  if (!match || !month) {
    return {
      label: trimmed.includes(jlptLevel) ? trimmed : `${trimmed} (JLPT ${jlptLevel})`,
      officialName: null,
    };
  }

  return { label: `JLPT ${match[1]} ${month} ${match[2]}`, officialName: trimmed };
}
