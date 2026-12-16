import { describe, expect, it } from "vitest";
import { testPackageSearchName } from "./seo";

describe("testPackageSearchName", () => {
  it("mengubah tanggal gaya Jepang menjadi bulan berbahasa Indonesia", () => {
    expect(testPackageSearchName("JLPT N1 - 2016年12月", "N1")).toEqual({
      label: "JLPT N1 Desember 2016",
      officialName: "JLPT N1 - 2016年12月",
    });
  });

  it("menerima bulan dengan atau tanpa nol di depan", () => {
    expect(testPackageSearchName("JLPT N2 - 2014年07月", "N2").label).toBe("JLPT N2 Juli 2014");
    expect(testPackageSearchName("JLPT N3 - 2019年7月", "N3").label).toBe("JLPT N3 Juli 2019");
  });

  it("memakai nama asli untuk format lain, ditambah level bila belum ada", () => {
    expect(testPackageSearchName("Paket Latihan Kanji", "N4")).toEqual({
      label: "Paket Latihan Kanji (JLPT N4)",
      officialName: null,
    });
    expect(testPackageSearchName("Tryout N5 Spesial", "N5")).toEqual({
      label: "Tryout N5 Spesial",
      officialName: null,
    });
  });

  it("tidak menebak bulan yang tidak ada", () => {
    expect(testPackageSearchName("JLPT N1 - 2016年13月", "N1")).toEqual({
      label: "JLPT N1 - 2016年13月",
      officialName: null,
    });
  });
});
