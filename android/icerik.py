#!/usr/bin/env python3
"""İçerik bildirimi (icerik.json): tablete kendiliğinden inen web içeriğinin listesi.

Kullanım (yalnız standart kütüphane; CI'da ve emülatör testinde çalışır):
  python3 android/icerik.py yerel android
      -> Android'in yerel (Java/manifest/gradle) kaynaklarının özeti. Bu değişirse içerik
         tablete inmez; yeni APK elle kurulmalıdır.
  python3 android/icerik.py hazirla <kaynak> <hedef> --surum N --yerel H [--site]
      -> kaynağı hedefe kopyalar, index.html'deki içerik sürümünü yazar, icerik.json üretir.
         --site: sw.js de kopyalanır (bildirime girmez); yoksa APK için kopyalanmaz.

icerik.json biçimi: {"v":1,"surum":N,"yerel":"<sha256>","dosyalar":{"yol":["<sha256>",bayt],...}}
İmza (icerik.sig) CI'da openssl ile atılır: ECDSA P-256, SHA-256, DER, base64.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

DISARIDA = {"ARAYUZ.md", "icerik.json", "icerik.sig"}  # hiçbir yere kopyalanmaz
BILDIRIM_DISI = {"sw.js"}                            # sitede durur, bildirime ve APK'ya girmez
YOL = re.compile(r"^[A-Za-z0-9_\-][A-Za-z0-9_.\-]*(/[A-Za-z0-9_\-][A-Za-z0-9_.\-]*)*$")
META = re.compile(r'(<meta name="icerik-surum" content=")[^"]*(")')
YEREL_DOSYALAR = ["app/build.gradle", "build.gradle", "settings.gradle", "gradle.properties"]


def ozet(yol: Path) -> str:
    """Dosyanın SHA-256 özeti (onaltılık)."""
    h = hashlib.sha256()
    with open(yol, "rb") as f:
        for parca in iter(lambda: f.read(1 << 16), b""):
            h.update(parca)
    return h.hexdigest()


def yerel(android: Path) -> str:
    """Android yerel kaynaklarının (assets hariç) tek özeti; sıralı ve yola bağlı."""
    dosyalar = [android / d for d in YEREL_DOSYALAR if (android / d).is_file()]
    ana = android / "app/src/main"
    for p in sorted(ana.rglob("*")):
        if p.is_file() and "assets" not in p.relative_to(ana).parts:
            dosyalar.append(p)
    h = hashlib.sha256()
    for p in sorted(dosyalar, key=lambda x: x.relative_to(android).as_posix()):
        h.update(p.relative_to(android).as_posix().encode() + b"\0" + ozet(p).encode() + b"\n")
    return h.hexdigest()


def hazirla(kaynak: Path, hedef: Path, surum: int, yerel_ozet: str, site: bool) -> dict:
    """Kaynağı hedefe kopyalar, sürümü index.html'e yazar, icerik.json'u üretip döndürür."""
    if hedef.exists() and any(hedef.iterdir()):
        sys.exit(f"hedef boş değil: {hedef}")
    hedef.mkdir(parents=True, exist_ok=True)
    dosyalar: dict[str, list] = {}
    for p in sorted(kaynak.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(kaynak).as_posix()
        if rel in DISARIDA or any(s.startswith(".") for s in rel.split("/")):
            continue
        if rel in BILDIRIM_DISI and not site:
            continue
        if not YOL.match(rel) or ".." in rel:
            sys.exit(f"izin verilmeyen dosya adı: {rel!r}")
        h = hedef / rel
        h.parent.mkdir(parents=True, exist_ok=True)
        if rel == "index.html":
            metin = p.read_text(encoding="utf-8")
            yeni, n = META.subn(rf"\g<1>{surum}\g<2>", metin)
            if n != 1:
                sys.exit("index.html'de icerik-surum meta etiketi yok")
            h.write_text(yeni, encoding="utf-8")
        else:
            shutil.copyfile(p, h)
        if rel not in BILDIRIM_DISI:
            dosyalar[rel] = [ozet(h), h.stat().st_size]
    bildirim = {"v": 1, "surum": surum, "yerel": yerel_ozet, "dosyalar": dosyalar}
    (hedef / "icerik.json").write_text(json.dumps(bildirim, sort_keys=True, separators=(",", ":")), encoding="utf-8")
    return bildirim


def main() -> None:
    """Komut satırı girişi."""
    ap = argparse.ArgumentParser(description=(__doc__ or "").splitlines()[0])
    alt = ap.add_subparsers(dest="komut", required=True)
    y = alt.add_parser("yerel")
    y.add_argument("android", type=Path)
    h = alt.add_parser("hazirla")
    h.add_argument("kaynak", type=Path)
    h.add_argument("hedef", type=Path)
    h.add_argument("--surum", type=int, required=True)
    h.add_argument("--yerel", required=True)
    h.add_argument("--site", action="store_true")
    a = ap.parse_args()
    if a.komut == "yerel":
        print(yerel(a.android))
    else:
        if not re.fullmatch(r"[0-9a-f]{64}", a.yerel):
            sys.exit("--yerel 64 haneli onaltılık özet olmalı")
        b = hazirla(a.kaynak, a.hedef, a.surum, a.yerel, a.site)
        toplam = sum(v[1] for v in b["dosyalar"].values())
        print(f"icerik {a.surum}: {len(b['dosyalar'])} dosya, {toplam / 1e6:.1f} MB", file=sys.stderr)


if __name__ == "__main__":
    main()
