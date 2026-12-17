#!/usr/bin/env bash
# Ignored Build Step Vercel (`ignoreCommand` di vercel.json).
# Exit 0 = build dilewati, exit 1 = build dijalankan.
#
# Setiap deployment memulai cache ISR dari nol, sehingga ±900 halaman publik
# dirender dan ditulis ulang oleh crawler. Push yang hanya mengubah dokumentasi
# tidak layak membayar itu.
#
# Ragu = build: SHA deployment terakhir tidak diketahui, di luar shallow clone
# Vercel (10 commit), atau tidak ada perubahan file sama sekali. Yang terakhir
# disengaja: redeploy lewat commit kosong tetap harus jalan.
set -u

previous="${VERCEL_GIT_PREVIOUS_SHA:-}"
if [ -z "$previous" ]; then
  echo "Deployment sebelumnya tidak diketahui: build."
  exit 1
fi

if ! changed="$(git diff --name-only --no-renames "$previous" HEAD --)"; then
  echo "Commit $previous tidak terjangkau: build."
  exit 1
fi

if [ -z "$changed" ]; then
  echo "Tidak ada perubahan file (redeploy): build."
  exit 1
fi

# Dokumentasi: docs/, plan/, .claude/, dan Markdown di root.
if relevant="$(printf '%s\n' "$changed" | grep -vE '^(docs/|plan/|\.claude/|[^/]+\.md$)')"; then
  echo "Ada perubahan aplikasi: build."
  printf '%s\n' "$relevant" | head -n 20
  exit 1
fi

echo "Hanya dokumentasi yang berubah: build dilewati."
exit 0
