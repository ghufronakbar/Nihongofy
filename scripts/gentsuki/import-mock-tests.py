"""Impor paket JA-ID dari arsip Semua-Soal-JA-ID.zip, terpisah dari impor Anki."""

import argparse
import hashlib
import json
import re
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "src/features/gentsuki/data/simulasi-tambahan.json"
MEDIA = ROOT / "public/gentsuki/media"

# Nomor tes menjadi identitas riwayat pengguna. Pertahankan meski urutan ZIP berubah.
PACKS = {
    "jmpsa-1": (4, "JMPSA 第1回"),
    "jmpsa-2": (5, "JMPSA 第2回"),
    "jmpsa-3": (6, "JMPSA 第3回"),
    "jmpsa-4": (7, "JMPSA 第4回"),
    "gentsuki-1": (8, "原付免許の練習問題１"),
    "gentsuki-2": (9, "原付免許の練習問題２"),
    "gentsuki-3": (10, "原付免許の練習問題３"),
    "gentsuki-4": (11, "原付免許の練習問題４"),
    "menkyoblog-1": (12, "MENKYOBLOG 1"),
    "menkyoblog-2": (13, "MENKYOBLOG 2"),
}


def statement(row):
    raw = row["soal_ja"]
    markup = re.sub(r"｜([^《》｜]+)《([^《》]+)》", r"{\1|\2}", row.get("soal_ja_furigana") or raw)
    if re.sub(r"\{([^|{}]+)\|[^{}]+\}", r"\1", markup) != raw:
        raise ValueError(f"Furigana tidak cocok pada {row['id_soal']}")
    return markup


def feedback(row):
    source = row["sumber_pembahasan"]
    blocks = [
        {"type": "text", "text": row["pembahasan_ja"]},
        {"type": "translation", "text": row["pembahasan_id"]},
    ]
    refs = []
    if source["jenis"] == "JMPSA":
        credit = f"Pembahasan JMPSA · Paket {source['paket']} · Soal {source['nomor']}"
    elif source["jenis"] == "PDF":
        credit = f"Pembahasan asli · PDF halaman {source['halaman_pdf']}"
    elif source["jenis"] == "tambahan":
        credit = "Pembahasan tambahan"
        refs.extend([source, *source.get("referensi_lain", [])])
        if "url_rambu" in source:
            refs.append({"acuan": source["acuan_rambu"], "url": source["url_rambu"]})
    else:
        raise ValueError(f"Sumber tidak dikenal pada {row['id_soal']}")
    blocks.append({"type": "meta", "text": credit})

    note = row.get("catatan_tambahan")
    if note:
        blocks.append({"type": "text", "text": note["ja"]})
        blocks.append({"type": "note", "text": note["id"]})
        refs.extend([note, *note.get("referensi_lain", [])])
    if row.get("catatan_furigana_id"):
        blocks.append({"type": "meta", "text": row["catatan_furigana_id"]})
    return blocks, [{"type": "link", "text": ref["acuan"], "url": ref["url"]} for ref in refs]


def convert(archive):
    rows = json.loads(archive.read("Semua-Soal-JA-ID.json"))["soal"]
    if {r["id_paket"] for r in rows} != set(PACKS):
        raise ValueError("Daftar paket berubah. Periksa nomor tes di PACKS.")
    tests = []
    images = {}

    def media(path):
        ext = Path(path).suffix.lower()
        if ext not in (".png", ".jpg", ".jpeg", ".webp"):
            raise ValueError(f"Format gambar tidak didukung: {path}")
        content = archive.read(path)
        name = f"mock-{hashlib.sha256(content).hexdigest()[:10]}{ext}"
        if images.setdefault(name, content) != content:
            raise ValueError(f"Nama gambar bentrok: {name}")
        return name

    for pack, (test, title) in PACKS.items():
        subset = [r for r in rows if r["id_paket"] == pack]
        entries = {r["nomor"]: r for r in subset}
        is_jmpsa = pack.startswith("jmpsa-")
        numbers = [str(n) for n in range(1, 47 if is_jmpsa else 51)]
        if is_jmpsa:
            numbers.extend(f"{n}-{part}" for n in (47, 48) for part in (1, 2, 3))
        if len(subset) != len(numbers) or set(entries) != set(numbers):
            raise ValueError(f"Nomor soal hilang atau ganda pada {pack}")

        items = []
        for key in numbers:
            row = entries[key]
            number, _, part = key.partition("-")
            answer = {"○": "O", "×": "X"}[row["kunci_ja"]]
            if (answer == "O") != row["benar"] or row.get("kunci_form", answer) != answer:
                raise ValueError(f"Kunci tidak konsisten pada {pack} soal {key}")
            explanation, reference = feedback(row)
            item = {
                # 90 + tes (2 digit) + nomor (2 digit) + subsoal (0 bila tunggal).
                "id": f"90{test:02}{int(number):02}{part or '0'}",
                "test": test, "number": int(number), "stars": 0,
                "statement": statement(row), "translation": row["soal_id"], "answer": answer,
                "keyLabel": "Sumber soal", "keyText": f"{title} · 問{key}",
                "explanation": explanation, "reference": reference,
            }
            if part:
                # Ketiga pernyataan berbagi satu situasi dan ilustrasi.
                first = entries[number + "-1"]
                if any(row[k] != first[k] for k in ("skenario_ja", "skenario_id")):
                    raise ValueError(f"Skenario tidak konsisten pada {pack} soal {key}")
                item["illustration"] = {
                    "part": int(part), "scene": media(first["gambar_lokal"]),
                    "prompt": first["skenario_ja"], "promptTranslation": first["skenario_id"],
                }
            elif row["gambar_lokal"]:
                item["image"] = media(row["gambar_lokal"])
            items.append(item)
        tests.append({"number": test, "titleJa": title, "items": items})
    return tests, images


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    args = parser.parse_args()
    with ZipFile(args.zip) as archive:
        tests, images = convert(archive)
    MEDIA.mkdir(parents=True, exist_ok=True)
    for name, image in images.items():
        (MEDIA / name).write_bytes(image)
    DATA.write_text(json.dumps({"tests": tests}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(tests)} tes · {sum(len(t['items']) for t in tests)} butir · {len(images)} gambar")


if __name__ == "__main__":
    main()
