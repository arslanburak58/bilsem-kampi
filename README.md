# Bilsem kampı

1. sınıf öğrencileri için BİLSEM tarzı alıştırma uygulaması: müzik dinleme soruları (A-B-C), müzik jüri provası,
genel yetenek (şekil, örüntü, uzamsal, hafıza), resim görsel algı soruları ve çizim atölyesi. Sorular her açılışta
yeniden üretilen özgün sorulardır; MEB sınav soruları değildir.

**Resmî değildir. MEB ile bir bağı yoktur.** Kişisel kullanım için hazırlanmıştır.

- Web sürümü: https://arslanburak58.github.io/bilsem-kampi/
- Android APK (son sürüm): https://github.com/arslanburak58/bilsem-kampi/releases/latest/download/bilsem-kampi.apk

## Yapı
- `uygulama/`: web uygulaması (HTML/CSS/JS, derleme adımı yok, çevrimdışı çalışır).
- `android/`: web dosyalarını içine alıp tam ekran açan Android kabuğu (WebView, Türkçe metin okuma köprüsü, mikrofon izni).
- `.github/workflows/yayinla.yml`: her gönderimde site + APK + sürüm.
- `.github/workflows/emulator.yml`: APK'yı emülatörde açıp ekran görüntüsü alır.
- `uygulama/ses/`: sık duyulan yönergelerin doğal sesli kayıtları (Ogg Opus) ve `dizin.json` (metin → dosya, süre, duraklamalar).
  Kaydı olmayan metin cihazın Türkçe sesiyle okunur.
- `araclar/`: kayıtları üreten ve denetleyen betikler.
  - `metin_topla.js`: soru üreticilerini çalıştırıp uygulamanın okuduğu bütün metinleri sıklığıyla toplar.
  - `ses_uret.py`: seçilen metinleri Gemini TTS (ses: Sulafat; ilk kayıtlar gemini-3.8-flash-tts, kalanlar gemini-3.8-flash-lite-tts)
    ile kaydeder; kaldığı yerden sürer, bütçede ve günlük istek kotasında (model başına 100 istek) durur.
    `--toplu 12`: bir istekte 12 metin, aralarında uzun duraklama; kayıt, metin uzunluğuna göre seçilen duraklamalardan bölünür,
    bölünemezse yığın ikiye ayrılıp yeniden istenir. `onar`: dosyası olup dizinde olmayan kayıtları dizine ekler.
    Anahtar `GEMINI_API_KEY` ya da macOS Anahtar Zinciri'nden okunur, depoya girmez.
  - `liste_sec.py`: kaydedilecek metinleri seçer; şarkı söyleme koçluğu cümlelerini doğrudan `bireysel.js` içindeki `KOC`'tan okur.
  - `ses_denetle.py`: kayıtları yerelde whisper.cpp ile yazıya döküp beklenen metinle karşılaştırır.
  - Yönerge metni değişirse: `node araclar/metin_topla.js uygulama 400 metinler.json`, `python3 araclar/liste_sec.py metinler.json araclar/ses_listesi.json`, sonra `ses_uret.py uret` yalnız yeni metinleri kaydeder.

Çocuğun çalışma sonuçları bu depoya girmez; yalnız velinin özel deposuna, velinin verdiği anahtarla gönderilir.

Fontlar: Baloo 2 ve Nunito, SIL Open Font License 1.1 (`uygulama/fonts/OFL-*.txt`).
