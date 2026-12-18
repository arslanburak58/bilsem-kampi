#!/usr/bin/env python3
"""Kayıtlı sesleri yerelde Whisper (whisper.cpp) ile yazıya döküp beklenen metinle karşılaştırır.

Kullanım: python3 ses_denetle.py ../uygulama/ses [--esik 0.85] [--rapor denetim.json]
Benzerliği eşiğin altında kalanları listeler (kelime atlama, yanlış okuma, uydurma ekleme).
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
import subprocess
import tempfile
from pathlib import Path

WHISPER = "/opt/homebrew/bin/whisper-cli"
MODEL = str(Path.home() / ".cache/whisper/ggml-large-v3-turbo.bin")
SAYI = {"0": "sıfır", "1": "bir", "2": "iki", "3": "üç", "4": "dört", "5": "beş", "6": "altı", "7": "yedi", "8": "sekiz",
        "9": "dokuz", "10": "on"}


def norm(t: str) -> list[str]:
    """Türkçe küçük harf, noktalama atılmış kelime listesi (tek haneli sayılar yazıya)."""
    t = t.replace("I", "ı").replace("İ", "i").lower().replace("â", "a").replace("î", "i").replace("û", "u")
    t = re.sub(r"[^\wçğıöşü\s]", " ", t)
    return [SAYI.get(w, w) for w in t.split()]


def benzerlik(a: str, b: str) -> float:
    """Kelime dizileri arası benzerlik (0-1)."""
    return difflib.SequenceMatcher(None, norm(a), norm(b)).ratio()


def main() -> None:
    """Bütün kayıtları dök, karşılaştır, raporla."""
    p = argparse.ArgumentParser(); p.add_argument("klasor"); p.add_argument("--esik", type=float, default=0.85)
    p.add_argument("--rapor"); p.add_argument("--yigin", type=int, default=40)
    a = p.parse_args()
    k = Path(a.klasor); dizin = json.load(open(k / "dizin.json", encoding="utf-8"))
    ogeler = list(dizin.items()); sonuc = []
    with tempfile.TemporaryDirectory() as td:
        for i in range(0, len(ogeler), a.yigin):
            yigin = ogeler[i:i + a.yigin]; wavlar = []
            for metin, (ad, *_rest) in yigin:
                w = Path(td) / f"{ad}.wav"
                subprocess.run(["/opt/homebrew/bin/ffmpeg", "-v", "error", "-y", "-i", str(k / f"{ad}.ogg"), "-ar", "16000", "-ac", "1", str(w)], check=True)
                wavlar.append(str(w))
            komut = [WHISPER, "-m", MODEL, "-l", "tr", "-nt", "-np", "-otxt"]
            for w in wavlar: komut += ["-f", w]
            subprocess.run(komut, check=True, capture_output=True)
            for metin, (ad, *_rest) in yigin:
                duyulan = (Path(td) / f"{ad}.wav.txt").read_text(encoding="utf-8").strip()
                b = benzerlik(metin.replace('"', ""), duyulan)
                sonuc.append({"metin": metin, "dosya": ad, "duyulan": duyulan, "benzerlik": round(b, 3), "kisa": len(norm(metin)) <= 2})
            print(f"{min(i + a.yigin, len(ogeler))}/{len(ogeler)}", flush=True)
    # 1-2 kelimelik kayıtlarda Whisper uydurur ("C" → "Çeviri ve Altyazı"); bunlar ayrıca kulakla denetlenir
    kotu = sorted([s for s in sonuc if s["benzerlik"] < a.esik and not s["kisa"]], key=lambda s: s["benzerlik"])
    if a.rapor: json.dump({"hepsi": sonuc, "kotu": kotu}, open(a.rapor, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    uzun = [s for s in sonuc if not s["kisa"]]
    ort = sum(s["benzerlik"] for s in uzun) / max(1, len(uzun))
    print(f"uzun kayıtlar: ortalama benzerlik {ort:.3f}; eşik altı {len(kotu)}/{len(uzun)}; kısa (1-2 kelime, ayrıca dinlenmeli): {len(sonuc) - len(uzun)}")
    for s in kotu[:25]: print(f"  {s['benzerlik']:.2f} | {s['metin'][:70]} || {s['duyulan'][:70]}")


if __name__ == "__main__":
    main()
