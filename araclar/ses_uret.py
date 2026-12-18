#!/usr/bin/env python3
"""Uygulamanın sabit yönergelerini Gemini TTS ile doğal sesle kaydeder.

Kullanım:
  python3 ses_uret.py ornek --cikti KLASOR --ses tr-tr-tutor-1 --ses Leda ...   # ses denemesi
  python3 ses_uret.py uret --liste secim.json --cikti ../uygulama/ses [--butce 2.5] [--is 3]

- Anahtar: GEMINI_API_KEY ortamı ya da macOS Anahtar Zinciri "gemini-api-key". Hiçbir yere yazılmaz.
- Kaldığı yerden devam eder: dosyası olan metin yeniden istenmez.
- Bütçe aşılınca durur (USD, istek yanıtındaki jeton sayımından hesaplanır).
- Çıktı: <fnv1a>.ogg (Opus) + dizin.json {metin: [dosya, süre_ms, [[sessizlik_bas, son], ...]]}
"""
from __future__ import annotations

import argparse
import base64
import json
import math
import os
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

MODEL = "gemini-3.8-flash-tts"
AYIRAC = " <long pause> <long pause> "  # toplu istekte metinler arası


class GunlukKota(RuntimeError):
    """Modelin günlük istek kotası doldu: yeniden denemenin anlamı yok."""
# 2026 sonuna kadar: girdi 0,50 $/M metin jetonu, çıktı 9 $/M ses jetonu (2027'de iki katı)
FIYAT_GIRDI, FIYAT_CIKTI = 0.50e-6, 9.00e-6
STIL = ("Sıcak, neşeli ve sabırlı bir sınıf öğretmeni; altı yaşında, okumayı yeni öğrenen bir çocuğa konuşuyor. "
        "Sakin, yavaş ve çok anlaşılır. Tırnak içindeki sözcükleri üstüne basarak, biraz daha yavaş söyle; tırnak işaretini okuma.")
ffmpeg = "/opt/homebrew/bin/ffmpeg"


def anahtar() -> str:
    """API anahtarını ortamdan ya da Anahtar Zinciri'nden okur."""
    k = os.environ.get("GEMINI_API_KEY", "").strip()
    if not k:
        k = subprocess.run(["security", "find-generic-password", "-s", "gemini-api-key", "-w"],
                           capture_output=True, text=True).stdout.strip()
    if not k:
        sys.exit("Gemini anahtarı yok (GEMINI_API_KEY ya da Anahtar Zinciri 'gemini-api-key').")
    return k


def fnv1a(s: str) -> str:
    """JS tarafıyla aynı 32 bit FNV-1a (UTF-16 kod birimleri üzerinden), 8 haneli onaltılık."""
    h = 0x811C9DC5
    b = s.encode("utf-16-le")
    for i in range(0, len(b), 2):
        h ^= b[i] | (b[i + 1] << 8)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def tts_metni(t: str) -> str:
    """Ekrandaki yazıyı konuşma metnine çevirir: *yıldız* işaretlerini atar, düz tırnakları Türkçe tırnağa çevirir."""
    t = t.replace("*", "")
    out, ac = [], True
    for c in t:
        if c == '"':
            out.append("“" if ac else "”"); ac = not ac
        else:
            out.append(c)
    return "".join(out)


ESKI_MODELLER = ("gemini-3.1", "gemini-2.5")  # speech_metadata desteklemez: stil metnin başına yönerge olarak yazılır
ESKI_STIL = ("Read the following Turkish text aloud. Speak slowly, warmly and cheerfully, like a kind, patient teacher "
             "talking to a six-year-old child. Do not read these instructions or any quotation marks. Text:\n")


def parca_yap(metin: str, stil: str, model: str) -> dict:
    """İstek parçası: yeni modellerde stil speech_metadata'da, eski modellerde metnin başında."""
    if model.startswith(ESKI_MODELLER):
        return {"text": ESKI_STIL + metin}
    return {"text": metin, "speech_metadata": {"style": stil}}


def iste(k: str, metin: str, ses: str, stil: str = STIL, deneme: int = 6, model: str = MODEL, ham: bool = False) -> tuple[bytes, int, int]:
    """Tek metni seslendirir; (wav baytları, girdi jetonu, çıktı jetonu) döndürür. 429/5xx'te bekleyip yeniler."""
    govde = {
        "contents": [{"role": "user", "parts": [parca_yap(metin if ham else tts_metni(metin), stil, model)]}],
        "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"voice": ses}}},
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    bekle = 4.0
    for n in range(deneme):
        req = urllib.request.Request(url, data=json.dumps(govde).encode(), method="POST",
                                     headers={"x-goog-api-key": k, "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                d = json.load(r)
            parca = d["candidates"][0]["content"]["parts"][0]["inlineData"]["data"]
            u = d.get("usageMetadata", {})
            ses = base64.b64decode(parca)
            if not ses.startswith(b"RIFF"):  # eski modeller başlıksız ham PCM döndürür (24 kHz, tek kanal, 16 bit)
                import io, wave
                bb = io.BytesIO()
                with wave.open(bb, "wb") as w:
                    w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(ses)
                ses = bb.getvalue()
            return ses, int(u.get("promptTokenCount", 0)), int(u.get("candidatesTokenCount", 0))
        except urllib.error.HTTPError as e:
            tam = e.read().decode(errors="replace")
            mesaj = tam[:300]
            if e.code == 429 and "per_day" in tam:
                raise GunlukKota("günlük istek kotası doldu (" + model + ")") from None
            if e.code in (429, 500, 502, 503, 504) and n < deneme - 1:
                time.sleep(bekle); bekle = min(bekle * 2, 90); continue
            raise RuntimeError(f"HTTP {e.code}: {mesaj}") from None
        except (KeyError, IndexError) as e:
            if n < deneme - 1:
                time.sleep(bekle); bekle *= 2; continue
            raise RuntimeError(f"beklenmeyen yanıt: {str(d)[:300]}") from e
        except (urllib.error.URLError, TimeoutError) as e:
            if n < deneme - 1:
                time.sleep(bekle); bekle *= 2; continue
            raise RuntimeError(f"ağ: {e}") from None
    raise RuntimeError("deneme hakkı bitti")


def isle(wav: bytes, hedef: Path) -> tuple[int, list[list[int]]]:
    """WAV'ı kırpar, ses düzeyini eşitler, Opus'a çevirir. (süre_ms, iç sessizlikler) döndürür."""
    with tempfile.TemporaryDirectory() as td:
        g = Path(td) / "g.wav"; g.write_bytes(wav)
        k = Path(td) / "k.wav"
        kirp = ("silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,"
                "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse")
        subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(g), "-af", kirp, "-ac", "1", "-ar", "24000", str(k)], check=True)
        olc = subprocess.run([ffmpeg, "-hide_banner", "-i", str(k), "-af", "volumedetect,silencedetect=noise=-38dB:d=0.12", "-f", "null", "-"],
                             capture_output=True, text=True).stderr
        ort = tepe = None; ses_bas: list[float] = []; ses_son: list[float] = []
        for sat in olc.splitlines():
            if "mean_volume:" in sat: ort = float(sat.split("mean_volume:")[1].split()[0])
            if "max_volume:" in sat: tepe = float(sat.split("max_volume:")[1].split()[0])
            if "silence_start:" in sat: ses_bas.append(float(sat.split("silence_start:")[1].split()[0]))
            if "silence_end:" in sat: ses_son.append(float(sat.split("silence_end:")[1].split()[0]))
        kazanc = 0.0
        if ort is not None and tepe is not None:
            kazanc = max(-12.0, min(-19.0 - ort, -1.0 - tepe))
        subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(k), "-af", f"volume={kazanc:.2f}dB",
                        "-c:a", "libopus", "-b:a", "24k", "-application", "voip", "-ac", "1", str(hedef)], check=True)
        sure = float(subprocess.run(["/opt/homebrew/bin/ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(k)],
                                    capture_output=True, text=True).stdout.strip() or 0)
    sess = [[round(a * 1000), round(b * 1000)] for a, b in zip(ses_bas, ses_son) if 0.02 < a and b < sure - 0.02]
    return round(sure * 1000), sess


def olc(ogg: Path) -> tuple[int, list[list[int]]]:
    """Var olan kaydın süresini ve iç duraklamalarını ölçer (dizini onarmak için)."""
    c = subprocess.run([ffmpeg, "-hide_banner", "-i", str(ogg), "-af", "silencedetect=noise=-38dB:d=0.12", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    sure = float(subprocess.run(["/opt/homebrew/bin/ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(ogg)],
                                capture_output=True, text=True).stdout.strip() or 0)
    bas = [float(x.split("silence_start:")[1].split()[0]) for x in c.splitlines() if "silence_start:" in x]
    son = [float(x.split("silence_end:")[1].split()[0]) for x in c.splitlines() if "silence_end:" in x]
    return round(sure * 1000), [[round(a * 1000), round(b * 1000)] for a, b in zip(bas, son) if 0.02 < a and b < sure - 0.02]


def agirlik(m: str) -> float:
    """Metnin beklenen konuşma süresi için ağırlık: harf sayısı + cümle sonu ve virgül duraklamaları."""
    harf = sum(ch.isalnum() for ch in m)
    return harf + 6 * sum(m.count(x) for x in ".!?:…") + 3 * m.count(",") + 4


def kesim_sec(sess: list[tuple[float, float]], sure: float, w: list[float]) -> list[int] | None:
    """n metni ayıran n-1 duraklamayı dinamik programlamayla seçer.

    Maliyet: her parçanın süresi metin uzunluğuyla orantılı olmalı (log-oran karesi) ve kesim
    duraklaması uzun olmalı. Seçilen duraklamaların sıra numaralarını ya da güvenilir değilse None döner.
    """
    n, m = len(w), len(sess)
    if n == 1:
        return []
    if m < n - 1:
        return None
    L = [b - a for a, b in sess]
    konusma = sure - sum(sorted(L, reverse=True)[: n - 1])
    r = konusma / sum(w)
    INF = float("inf")

    def parca(t0: float, t1: float, wi: float) -> float:
        return 4.0 * math.log(max(0.05, t1 - t0) / (wi * r)) ** 2

    def durak(k: int) -> float:
        return 3.0 * max(0.0, 1.3 - L[k])

    f = [[INF] * m for _ in range(n - 1)]; geri = [[-1] * m for _ in range(n - 1)]
    for k in range(m):
        f[0][k] = parca(0.0, sess[k][0], w[0]) + durak(k)
    for j in range(1, n - 1):
        for k in range(j, m):
            for q in range(j - 1, k):
                if f[j - 1][q] < INF:
                    c = f[j - 1][q] + parca(sess[q][1], sess[k][0], w[j]) + durak(k)
                    if c < f[j][k]:
                        f[j][k], geri[j][k] = c, q
    son, sk = INF, -1
    for k in range(n - 2, m):
        if f[n - 2][k] < INF:
            c = f[n - 2][k] + parca(sess[k][1], sure, w[-1])
            if c < son:
                son, sk = c, k
    if sk < 0:
        return None
    yol = [sk]
    for j in range(n - 2, 0, -1):
        yol.append(geri[j][yol[-1]])
    yol.reverse()
    # doğrulama: kesimler gerçek ayraç kadar uzun, parçaların hızı makul
    sinir = [0.0] + [x for k in yol for x in sess[k]] + [sure]
    for i in range(n):
        oran = (sinir[2 * i + 1] - sinir[2 * i]) / (w[i] * r)
        if not 0.55 <= oran <= 1.8:
            return None
    if min(L[k] for k in yol) < 0.5:
        return None
    return yol


def duraklamalar(dosya: Path, esik_db: int = -40, en_az: float = 0.3) -> tuple[float, list[tuple[float, float]]]:
    """Dosyanın süresini ve iç duraklamalarını (baş/son hariç) saniye olarak verir."""
    c = subprocess.run([ffmpeg, "-hide_banner", "-i", str(dosya), "-af", f"silencedetect=noise={esik_db}dB:d={en_az}", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    sure = float(subprocess.run(["/opt/homebrew/bin/ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(dosya)],
                                capture_output=True, text=True).stdout.strip() or 0)
    bas = [float(x.split("silence_start:")[1].split()[0]) for x in c.splitlines() if "silence_start:" in x]
    son = [float(x.split("silence_end:")[1].split()[0]) for x in c.splitlines() if "silence_end:" in x]
    return sure, [(a, b) for a, b in zip(bas, son) if a > 0.05 and b < sure - 0.05]


def bol(wav: bytes, metinler: list[str], ham: Path | None = None) -> list[bytes] | None:
    """Toplu kaydı metinlere böler (kesim_sec). Ayrım belirsizse None (yığın ikiye bölünüp yeniden istenir)."""
    n = len(metinler)
    if ham is not None:
        ham.mkdir(parents=True, exist_ok=True)
        ad = fnv1a("|".join(metinler))
        (ham / f"{ad}.wav").write_bytes(wav)
        json.dump(metinler, open(ham / f"{ad}.json", "w", encoding="utf-8"), ensure_ascii=False)
    with tempfile.TemporaryDirectory() as td:
        g = Path(td) / "g.wav"; g.write_bytes(wav)
        sure, sess = duraklamalar(g)
        yol = kesim_sec(sess, sure, [agirlik(m) for m in metinler])
        if yol is None:
            return None
        sinir = [0.0] + [x for k in yol for x in sess[k]] + [sure]
        out = []
        for i in range(n):
            a, b = sinir[2 * i], sinir[2 * i + 1]
            p = Path(td) / f"p{i}.wav"
            subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(g), "-ss", f"{max(0, a - 0.04):.3f}", "-to", f"{min(sure, b + 0.06):.3f}", str(p)], check=True)
            out.append(p.read_bytes())
        return out


def onar(a: argparse.Namespace) -> None:
    """Dosyası olup dizinde olmayan kayıtları (ör. yarıda kesilen çalıştırma) dizine geri ekler."""
    cik = Path(a.cikti); dz_yol = cik / "dizin.json"
    dizin: dict[str, list] = json.load(open(dz_yol, encoding="utf-8")) if dz_yol.exists() else {}
    n = 0
    for t, _ in json.load(open(a.liste, encoding="utf-8")):
        ad = fnv1a(t); f = cik / f"{ad}.ogg"
        if t not in dizin and f.exists():
            sure, sess = olc(f); dizin[t] = [ad, sure, sess]; n += 1
    json.dump(dizin, open(dz_yol, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"{n} kayıt dizine geri eklendi; dizinde {len(dizin)}")


def ornek(a: argparse.Namespace) -> None:
    """Aynı birkaç cümleyi farklı seslerle kaydeder (karşılaştırma için)."""
    k = anahtar(); cik = Path(a.cikti); cik.mkdir(parents=True, exist_ok=True)
    metinler = a.metin or ['Merhaba! Ben Bilge. Bir ses duyacaksın. Sonra o sesi "na" diye söyle. Hadi başlayalım!']
    top = 0.0
    for ses in a.ses:
        for i, m in enumerate(metinler):
            wav, gi, ci = iste(k, m, ses, model=a.model)
            top += gi * FIYAT_GIRDI + ci * FIYAT_CIKTI
            (cik / f"{ses}_{i}.wav").write_bytes(wav)
            print(f"{ses}_{i}.wav  girdi {gi} çıktı {ci} jeton", flush=True)
    print(f"toplam ≈ {top:.4f} $")


def uret(a: argparse.Namespace) -> None:
    """Listedeki bütün metinleri (yoksa) kaydeder; dizin.json'u günceller; bütçede durur."""
    k = anahtar(); cik = Path(a.cikti); cik.mkdir(parents=True, exist_ok=True)
    liste = [t for t, _ in json.load(open(a.liste, encoding="utf-8"))]
    if a.ilk: liste = liste[: a.ilk]
    dz_yol = cik / "dizin.json"
    dizin: dict[str, list] = json.load(open(dz_yol, encoding="utf-8")) if dz_yol.exists() else {}
    kilit = threading.Lock(); harcanan = [0.0]; hata: list[str] = []; dur = threading.Event()
    gunluk = open(Path(__file__).with_name("ses_uret.log") if a.gunluk is None else a.gunluk, "a", encoding="utf-8")
    yap = [t for t in liste if t not in dizin or not (cik / f"{dizin[t][0]}.ogg").exists()]
    print(f"{len(liste)} metin, {len(yap)} kayıt yapılacak", flush=True)

    def kaydet(t: str, wav: bytes) -> None:
        ad = fnv1a(t)
        sure, sess = isle(wav, cik / f"{ad}.ogg")
        with kilit:
            dizin[t] = [ad, sure, sess]
            n = len(dizin)
            if n % 5 == 0:
                json.dump(dizin, open(dz_yol, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
            gunluk.write(f"{n}\t{harcanan[0]:.4f}$\t{sure}ms\t{t[:70]}\n"); gunluk.flush()

    def harca(gi: int, ci: int) -> None:
        with kilit:
            harcanan[0] += gi * FIYAT_GIRDI + ci * FIYAT_CIKTI
            if harcanan[0] >= a.butce: dur.set()

    def hata_yaz(ts: list[str], e: Exception) -> None:
        with kilit:
            for t in ts: hata.append(f"{t[:60]} → {str(e)[:160]}")
            gunluk.write(f"HATA {len(ts)} metin: {ts[0][:60]} … {str(e)[:200]}\n"); gunluk.flush()

    def yigin(ts: list[str]) -> None:
        if dur.is_set(): return
        try:
            if len(ts) == 1:
                wav, gi, ci = iste(k, ts[0], a.ses_adi, model=a.model); harca(gi, ci); kaydet(ts[0], wav); return
            metin = AYIRAC.join(tts_metni(t) for t in ts)
            wav, gi, ci = iste(k, metin, a.ses_adi, model=a.model, ham=True, stil=STIL + " Her yönerge ayrı; aralarındaki uzun duraklamalara uy.")
            harca(gi, ci)
            parca = bol(wav, ts, Path(a.ham) if a.ham else None)
            if parca is None:  # ayrım belirsiz: ikiye bölüp yeniden dene
                with kilit: gunluk.write(f"BÖLÜNEMEDİ {len(ts)} metin, ikiye ayrılıyor\n"); gunluk.flush()
                y = len(ts) // 2
                yigin(ts[:y]); yigin(ts[y:]); return
            for t, w in zip(ts, parca): kaydet(t, w)
        except GunlukKota as e:
            dur.set(); hata_yaz(ts, e)
        except Exception as e:  # noqa: BLE001 — bir yığının hatası işi durdurmasın
            hata_yaz(ts, e)

    yiginlar = [yap[i:i + a.toplu] for i in range(0, len(yap), a.toplu)]
    try:
        with ThreadPoolExecutor(a.is_) as ex:
            list(ex.map(yigin, yiginlar))
    finally:
        json.dump(dizin, open(dz_yol, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"bitti: dizinde {len(dizin)} kayıt, bu çalıştırmada ≈ {harcanan[0]:.3f} $, hata {len(hata)}"
          + ((" — BÜTÇE DOLDU, durduruldu" if harcanan[0] >= a.butce else " — GÜNLÜK KOTA DOLDU, durduruldu") if dur.is_set() else ""), flush=True)
    for h in hata[:10]: print("  ", h)


def main() -> None:
    """Komut satırı."""
    p = argparse.ArgumentParser(); s = p.add_subparsers(dest="k", required=True)
    o = s.add_parser("ornek"); o.add_argument("--cikti", required=True); o.add_argument("--ses", action="append", required=True)
    o.add_argument("--metin", action="append"); o.add_argument("--model", default=MODEL); o.set_defaults(f=ornek)
    u = s.add_parser("uret"); u.add_argument("--liste", required=True); u.add_argument("--cikti", required=True)
    u.add_argument("--ses-adi", dest="ses_adi", default="tr-tr-tutor-1"); u.add_argument("--butce", type=float, default=2.5)
    u.add_argument("--is", dest="is_", type=int, default=3); u.add_argument("--ilk", type=int); u.add_argument("--gunluk")
    u.add_argument("--toplu", type=int, default=1, help="bir istekte kaç metin (uzun duraklamayla ayrılıp bölünür)")
    u.add_argument("--model", default=MODEL)
    u.add_argument("--ham", help="toplu kayıtların ham hâlini (wav + metinler) bu klasöre de yaz (hata ayıklama)")
    u.set_defaults(f=uret)
    r = s.add_parser("onar"); r.add_argument("--liste", required=True); r.add_argument("--cikti", required=True); r.set_defaults(f=onar)
    a = p.parse_args(); a.f(a)


if __name__ == "__main__":
    main()
