#!/usr/bin/env python3
"""Impor paket Anki Gentsuki Menkyo (.apkg) ke data statis halaman /gentsuki.

Pemakaian (dari root repo, butuh CLI `zstd`):

    python3 -I scripts/gentsuki/import-apkg.py <paket.apkg> <folder-gambar-keluaran>

Hasil:
- `src/features/gentsuki/data/bab-NN.json` (kotoba + soal per bab) dan
  `src/features/gentsuki/data/simulasi.json` (3 tes simulasi buku).
- Gambar ditulis ke <folder-gambar-keluaran> dengan nama ber-hash isi
  (`gm_b01_sig_red-1a2b3c4d.png`), lalu diunggah ke R2 lewat
  `npm run gentsuki:upload-media -- <folder-gambar-keluaran>`. Nama ber-hash membuat
  cache `immutable` di CDN aman saat gambar diganti: gambar baru = nama baru.

HTML kartu Anki diubah menjadi markup internal: `<ruby>漢字<rt>かんじ</rt></ruby>` →
`{漢字|かんじ}` (dirender `JapaneseText`), sisanya dipecah ke blok bertipe. Tag
HTML yang tidak dikenal menggagalkan impor supaya tidak ada markup yang bocor ke UI.
"""

import hashlib
import html
import json
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import zipfile

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA_DIR = os.path.join(REPO, "src", "features", "gentsuki", "data")

# Romaji judul bab, dari peta bab paket (PETA_BAB.md / chapter_map.json).
ROMAJI = {
    1: "Shingou", 2: "Hyoushiki", 3: "Hyouji", 4: "Kousaten", 5: "Oikoshi Oinuki",
    6: "Shinro Henkou", 7: "Chuuteisha", 8: "Sokudo Bureeki", 9: "Tsuukou Kinshi Basho",
    10: "Hokousha no Hogo", 11: "Tsuukou Basho", 12: "Jousha Sekisai", 13: "Keionki Aizu",
    14: "Yuusen Sharyou", 15: "Kuruma no Shurui Unten Menkyo", 16: "Jousha Shisei Fukusou",
    17: "Koutsuu Jiko", 18: "Shikaku Shizen no Chikara", 19: "Tenken", 20: "Untensha no Kokoroe",
    21: "Kinkyuu Jitai", 22: "Kiken na Basho", 23: "Yakan Touka", 24: "Akutenkou",
}


class ImportError_(Exception):
    pass


def fail(msg):
    raise ImportError_(msg)


# ---------------------------------------------------------------- apkg
def zstd_decompress(data):
    return subprocess.run(["zstd", "-d", "-c"], input=data, capture_output=True, check=True).stdout


def varint(b, i):
    r = s = 0
    while True:
        x = b[i]
        i += 1
        r |= (x & 0x7F) << s
        s += 7
        if not x & 0x80:
            return r, i


def proto_fields(b):
    i, out = 0, []
    while i < len(b):
        key, i = varint(b, i)
        fn, wt = key >> 3, key & 7
        if wt == 2:
            ln, i = varint(b, i)
            out.append((fn, b[i : i + ln]))
            i += ln
        elif wt == 0:
            v, i = varint(b, i)
            out.append((fn, v))
        else:
            fail(f"wire type protobuf tidak dikenal: {wt}")
    return out


def read_apkg(path, workdir):
    with zipfile.ZipFile(path) as z:
        z.extractall(workdir)
    col = os.path.join(workdir, "collection.anki21b")
    if not os.path.exists(col):
        fail("collection.anki21b tidak ada; ekspor ulang dari Anki 23.10+ (format terbaru)")
    sqlite_path = os.path.join(workdir, "col.sqlite")
    with open(col, "rb") as f, open(sqlite_path, "wb") as g:
        g.write(zstd_decompress(f.read()))

    db = sqlite3.connect(sqlite_path)
    decks = {i: n.replace("\x1f", "::") for i, n in db.execute("select id, name from decks")}
    models = {i: n for i, n in db.execute("select id, name from notetypes")}
    notes = []
    for nid, mid, flds, tags, did in db.execute(
        "select n.id, n.mid, n.flds, n.tags, c.did from notes n join cards c on c.nid = n.id"
    ):
        notes.append(
            {"nid": nid, "model": models[mid], "deck": decks[did], "fields": flds.split("\x1f"), "tags": tags.split()}
        )
    # ID note = waktu dibuat; urutannya mengikuti urutan buku (dicek: 問1 → 問48).
    notes.sort(key=lambda n: n["nid"])
    db.close()

    with open(os.path.join(workdir, "media"), "rb") as f:
        manifest = zstd_decompress(f.read())
    media = {}
    for idx, (fn, entry) in enumerate((fn, v) for fn, v in proto_fields(manifest) if fn == 1):
        name = dict(proto_fields(entry))[1].decode()
        with open(os.path.join(workdir, str(idx)), "rb") as f:
            raw = f.read()
        if raw[:4] == b"\x28\xb5\x2f\xfd":
            raw = zstd_decompress(raw)
        media[name] = raw
    return notes, media


# ---------------------------------------------------------------- HTML → markup
class Media:
    def __init__(self, files, out_dir):
        self.files, self.out_dir, self.used = files, out_dir, {}

    def ref(self, name):
        if name in self.used:
            return self.used[name]
        if name not in self.files:
            fail(f"gambar {name} dirujuk kartu tetapi tidak ada di paket")
        raw = self.files[name]
        stem, ext = os.path.splitext(name)
        hashed = f"{stem}-{hashlib.sha256(raw).hexdigest()[:10]}{ext.lower()}"
        with open(os.path.join(self.out_dir, hashed), "wb") as f:
            f.write(raw)
        self.used[name] = hashed
        return hashed


RUBY = re.compile(r"<ruby>([^<]*)<rt>([^<]*)</rt></ruby>")


def inline(fragment, where):
    """Fragmen inline (teks + ruby) → markup `{kanji|reading}` tanpa tag HTML lain."""
    text = RUBY.sub(lambda m: "{" + m.group(1) + "|" + m.group(2) + "}", fragment)
    if "<" in text:
        fail(f"tag HTML tidak dikenal di {where}: {text[:160]}")
    text = html.unescape(text)
    if re.search(r"__|\[_\]|\[★\]", text):
        fail(f"teks bertabrakan dengan sintaks markup di {where}: {text[:160]}")
    return text.strip()


def single(pattern, source, where, required=True):
    m = re.search(pattern, source, re.S)
    if not m:
        if required:
            fail(f"pola {pattern!r} tidak ditemukan di {where}")
        return None
    return m


def img_src(fragment):
    m = re.fullmatch(r'\s*<img src="([^"]+)">\s*', fragment)
    return m.group(1) if m else None


def blocks(source, media, where):
    """Penjelasan / dasar peraturan → daftar blok bertipe (satu blok per baris)."""
    out = []
    for seg in re.split(r"<br\s*/?>", source):
        seg = seg.strip()
        if not seg:
            continue
        m = re.fullmatch(
            r'<span style="font-size:13px;font-weight:700">([^<]*)</span>\s*<img src="([^"]+)">', seg
        )
        if m:
            out.append({"type": "image", "caption": inline(m.group(1), where).rstrip(":"), "image": media.ref(m.group(2))})
            continue
        for kind, pat in (
            ("translation", r'<span class="exid">(.*)</span>'),
            ("label", r'<span class="mondai-lbl">(.*)</span>'),
            ("meta", r'<span style="font-size:12px">(.*)</span>'),
            ("note", r"<b>(.*)</b>"),
        ):
            m = re.fullmatch(pat, seg, re.S)
            if m:
                text = inline(m.group(1), where)
                if kind == "label":
                    text = text.rstrip(":：")
                out.append({"type": kind, "text": text})
                break
        else:
            out.append({"type": "text", "text": inline(seg, where)})
    return out


def tag_value(tags, prefix):
    for t in tags:
        if t.startswith(prefix + "::"):
            return t.split("::", 1)[1]
    return None


# ---------------------------------------------------------------- kartu
def kotoba(note, media):
    front, back, reading, romaji, meaning, example, image = note["fields"][:7]
    where = f"kotoba {note['nid']} ({front})"
    src = single(r'<div class="src">(.*?)</div>\s*$', back, where)
    item = {
        "id": str(note["nid"]),
        "word": inline(front, where),
        "reading": inline(reading, where),
        "romaji": inline(romaji, where),
        "meaning": inline(meaning, where),
        "kind": tag_value(note["tags"], "jenis") or fail(f"tag jenis:: hilang di {where}"),
        "note": inline(back[: src.start()], where),
        "source": inline(src.group(1), where).removeprefix("Sumber: "),
    }
    if example.strip():
        jp = single(r'<div class="exjp">(.*?)</div>', example, where)
        idn = single(r'<div class="exid">(.*?)</div>', example, where)
        item["example"] = {"ja": inline(jp.group(1), where).removeprefix("例："), "id": inline(idn.group(1), where)}
    if image.strip():
        item["image"] = media.ref(img_src(image) or fail(f"kolom gambar tidak dikenal di {where}"))
    return item


def soal(note, media):
    front, back, answer, explanation, reference, image = note["fields"][:6]
    where = f"soal {note['nid']}"
    if answer not in ("O", "X"):
        fail(f"jawaban {answer!r} di {where}")
    stars = single(r'<div class="stars">([^<]*)</div>', front, where, required=False)
    label = single(r'<div class="mondai-lbl">([^<]*)</div>', front, where).group(1)
    statement = single(r'<div class="qjp">(.*?)</div>', front, where).group(1)
    translation = single(r"<details><summary>[^<]*</summary>(.*?)</details>", front, where).group(1)
    verdict = single(r'<div class="verdict">Jawaban: (Benar|Salah)</div>', back, where).group(1)
    if (verdict == "Benar") != (answer == "O"):
        fail(f"verdict {verdict} tidak cocok dengan jawaban {answer} di {where}")
    row = single(r'<div class="row"><span class="lbl">([^<]*)</span>(.*?)</div>', back, where)

    item = {
        "id": str(note["nid"]),
        "stars": (stars.group(1).count("⭐") if stars else 0),
        "statement": inline(statement, where),
        "translation": "",
        "answer": answer,
        "keyLabel": inline(row.group(1), where),
        "keyText": inline(row.group(2), where),
        "explanation": blocks(explanation, media, where),
        "reference": blocks(reference, media, where),
    }
    trans_parts = [p for p in re.split(r"<br\s*/?>\s*<br\s*/?>", translation) if p.strip()]
    item["translation"] = inline(trans_parts[-1], where)
    if image.strip():
        item["image"] = media.ref(img_src(image) or fail(f"kolom gambar tidak dikenal di {where}"))
    category = tag_value(note["tags"], "kategori")
    if category:
        item["category"] = category
    if "pembaruan::2026" in note["tags"] or "catatan::2026" in note["tags"]:
        item["update2026"] = True

    sim = re.fullmatch(r"問題（第(\d)回・問(\d+)(・イラスト問題)?）：", label)
    if sim:
        item["test"], item["number"] = int(sim.group(1)), int(sim.group(2))
        topic = tag_value(note["tags"], "topik")
        if topic:
            item["topic"] = topic.replace("_", " ")
        if sim.group(3):
            prompt = single(r'<div class="exjp">(.*?)</div>', front, where).group(1)
            scene = single(r'<img src="([^"]+)">', front, where).group(1)
            m = re.match(r"（(\d)）", item["statement"])
            if not m:
                fail(f"nomor pernyataan ilustrasi tidak ada di {where}")
            item["statement"] = item["statement"][m.end():].strip()
            item["translation"] = re.sub(r"^\(\d\)\s*", "", item["translation"])
            item["illustration"] = {
                "prompt": inline(prompt, where),
                "promptTranslation": inline(trans_parts[0], where),
                "scene": media.ref(scene),
                "part": int(m.group(1)),
            }
    elif label != "問題：":
        fail(f"label soal tidak dikenal di {where}: {label}")
    return item


DECK = re.compile(r"^Gentsuki Menkyo::Bab (\d\d) - (.+?) \((.+)\)::(Kotoba|Shiken Mondai)$")
SIM_DECK = re.compile(r"^Gentsuki Menkyo::Simulasi Buku::Tes (\d) \((.+)\)$")


def main(apkg, media_out):
    os.makedirs(media_out, exist_ok=True)
    work = tempfile.mkdtemp(prefix="gentsuki-apkg-")
    try:
        notes, files = read_apkg(apkg, work)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    media = Media(files, media_out)

    chapters, tests = {}, {}
    for note in notes:
        m = DECK.match(note["deck"])
        if m:
            num = int(m.group(1))
            ch = chapters.setdefault(
                num,
                {"number": num, "titleJa": m.group(2), "titleId": m.group(3), "romaji": ROMAJI[num], "kotoba": [], "soal": []},
            )
            if m.group(4) == "Kotoba":
                if note["model"] != "Gentsuki Kotoba":
                    fail(f"note {note['nid']} di deck Kotoba bukan tipe Gentsuki Kotoba")
                ch["kotoba"].append(kotoba(note, media))
            else:
                ch["soal"].append(soal(note, media))
            continue
        m = SIM_DECK.match(note["deck"])
        if m:
            t = int(m.group(1))
            test = tests.setdefault(t, {"number": t, "titleJa": m.group(2), "items": []})
            item = soal(note, media)
            if item.get("test") != t:
                fail(f"soal {item['id']} ada di Tes {t} tetapi labelnya tes {item.get('test')}")
            test["items"].append(item)
            continue
        fail(f"deck tidak dikenal: {note['deck']}")

    if sorted(chapters) != list(range(1, 25)):
        fail(f"bab tidak lengkap: {sorted(chapters)}")
    if sorted(tests) != [1, 2, 3]:
        fail(f"tes simulasi tidak lengkap: {sorted(tests)}")
    for t in tests.values():
        nums = sorted({i["number"] for i in t["items"]})
        if nums != list(range(1, 49)):
            fail(f"Tes {t['number']} tidak berisi 問1–問48")
        for n in (47, 48):
            parts = [i["illustration"]["part"] for i in t["items"] if i["number"] == n]
            if parts != [1, 2, 3]:
                fail(f"Tes {t['number']} 問{n} harus punya pernyataan (1)–(3), dapat {parts}")

    os.makedirs(DATA_DIR, exist_ok=True)
    for old in os.listdir(DATA_DIR):
        if re.fullmatch(r"bab-\d\d\.json|simulasi\.json", old):
            os.remove(os.path.join(DATA_DIR, old))

    def dump(name, value):
        with open(os.path.join(DATA_DIR, name), "w", encoding="utf-8") as f:
            json.dump(value, f, ensure_ascii=False, indent=1)
            f.write("\n")

    for num, ch in sorted(chapters.items()):
        dump(f"bab-{num:02d}.json", ch)
    dump("simulasi.json", {"tests": [tests[t] for t in sorted(tests)]})

    k = sum(len(c["kotoba"]) for c in chapters.values())
    s = sum(len(c["soal"]) for c in chapters.values())
    sim = sum(len(t["items"]) for t in tests.values())
    print(f"{len(chapters)} bab · {k} kotoba · {s} soal · {sim} butir simulasi · {len(media.used)} gambar → {media_out}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    try:
        main(sys.argv[1], sys.argv[2])
    except ImportError_ as e:
        sys.exit(f"Impor gagal: {e}")
