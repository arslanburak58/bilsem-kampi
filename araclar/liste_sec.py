#!/usr/bin/env python3
"""metin_topla.js çıktısından kaydedilecek metinleri seçer → ses_listesi.json ([metin, sıklık], sık olan önce).

Seçim: bütün soru yönergeleri (çok değişken iki tür hariç: juri-imgesel, cizim-donustur), tür başına en çok 60 farklı
açıklaması olan türlerin açıklamaları, uygulamadaki sabit cümleler ve "tırnak içi" vurgu ifadeleri.
Kullanım: python3 liste_sec.py metinler.json ses_listesi.json
"""
from __future__ import annotations

import collections
import json
from pathlib import Path
import re
import sys

ATLA_SAY = {"juri-imgesel", "cizim-donustur"}
SABIT = ["Harika!", "Süpersin!", "Aferin!", "Çok güzel!", "Bravo!", "Doğru!", "Olsun, birlikte bakalım.", "A", "B", "C", "Örnek",
         'Şimdi asıl sınav başlıyor. Artık doğru ya da yanlış gösterilmeyecek. Gerçek sınavda öğretmenin "başla" demesini bekle, sonra Başlat\'a dokun.',
         'Gerçek sınavda en sonda "Cevapları gönder" düğmesine dokunursun. Şimdi de dokun.',
         "Bu alanın deneme sınavı için soru türleri henüz eklenmedi.",
         'Merhaba! Ben Bilge. Bir ses duyacaksın. Sonra o sesi "na" diye söyle. Hadi başlayalım!',
         "Çok çalıştın! Biraz mola verelim mi? Su içip biraz hareket edebilirsin.", "Süre doldu. Resmini bitirebilirsin."]


def koc_cumleleri() -> list[str]:
    """Şarkı söyleme koçluğu cümlelerini (bireysel.js içindeki KOC nesnesi) okur; kod ile liste ayrışmasın diye."""
    js = (Path(__file__).resolve().parent.parent / "uygulama/js/gen/bireysel.js").read_text(encoding="utf-8")
    blok = re.search(r"const KOC = \{(.*?)\n  \};", js, re.S)
    if not blok:
        raise SystemExit("bireysel.js içinde KOC bulunamadı")
    return re.findall(r"^\s*\w+: '((?:[^'\\]|\\.)*)'", blok.group(1), re.M)


def main() -> None:
    """Seçimi yapar ve yazar."""
    giris, cikis = sys.argv[1], sys.argv[2]
    liste = json.load(open(giris, encoding="utf-8"))["liste"]
    ex_sayi: collections.Counter[str] = collections.Counter()
    for x in liste:
        if x["nerede"] == "explain":
            for i in x["idler"]: ex_sayi[i] += 1
    buyuk_ex = {k for k, v in ex_sayi.items() if v > 60}
    metin: dict[str, int] = {}
    for x in liste:
        ids = set(x["idler"])
        if (x["nerede"] in ("say", "memory") and not ids & ATLA_SAY) or (x["nerede"] == "explain" and not ids & buyuk_ex):
            metin[x["t"]] = x["n"]
    for s in SABIT + koc_cumleleri(): metin.setdefault(s, 10**6)
    vurgu: collections.Counter[str] = collections.Counter()
    for t, n in metin.items():
        for m in re.finditer(r'"([^"]+)"|“([^”]+)”|\*([^*]+)\*', t): vurgu[(m.group(1) or m.group(2) or m.group(3)).strip()] += n
    for v, n in vurgu.items(): metin.setdefault(v, n)
    json.dump(sorted(metin.items(), key=lambda kv: -kv[1]), open(cikis, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print(f"{len(metin)} metin, {sum(map(len, metin))} karakter")


if __name__ == "__main__":
    main()
