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

Çocuğun çalışma sonuçları bu depoya girmez; yalnız velinin özel deposuna, velinin verdiği anahtarla gönderilir.

Fontlar: Baloo 2 ve Nunito, SIL Open Font License 1.1 (`uygulama/fonts/OFL-*.txt`).
