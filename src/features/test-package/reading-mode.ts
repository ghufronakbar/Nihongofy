/**
 * Alamat mode baca paket soal. Tanpa `mondaiId` = halaman paket (tampil mondai
 * pertama); dengan `mondaiId` = halaman statis per mondai.
 *
 * Sengaja berbasis path, bukan `?mondai=<id>`. Router Next 16 menebak struktur
 * route dari pathname saja (optimistic routing) dan diam-diam mem-prefetch URL
 * tanpa query sebagai templatnya, sehingga rewrite berbasis query membuat klik
 * ke mondai yang belum ter-prefetch menampilkan mondai pertama. URL lama
 * `?mondai=` diarahkan ke sini oleh redirect di next.config.ts.
 */
export function readingModeHref(testPackageId: number, mondaiId?: number) {
  const base = `/test-package/${testPackageId}/questions`;
  return mondaiId === undefined ? base : `${base}/mondai/${mondaiId}`;
}
