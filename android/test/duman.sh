#!/usr/bin/env bash
# Emülatörde duman testi: kur, aç, birkaç ekrana geç, ekran görüntüsü al, çökme/JS hatası ara.
set -uo pipefail
mkdir -p ekran
PKG=app.bilsemkampi.tablet
adb install -r bilsem-kampi.apk || exit 1
adb shell wm size 1280x800
adb shell wm density 200
adb shell settings put system accelerometer_rotation 0
adb shell settings put system user_rotation 1
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell pm grant $PKG android.permission.RECORD_AUDIO || true  # izin penceresi çıkmasın; WebView izin zinciri sınanır
adb logcat -c
adb shell am start -n $PKG/.AnaEkran
sleep 20

foto() { adb exec-out screencap -p > "ekran/$1.png"; }
# Erişilebilirlik ağacında metni bulup ortasına dokunur
dokun() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb shell cat /sdcard/ui.xml > ekran/ui.xml
  local b
  b=$(python3 - "$1" <<'PY'
import re, sys
x = open('ekran/ui.xml', encoding='utf-8', errors='ignore').read()
for m in re.finditer(r'<node [^>]*>', x):
    n = m.group(0)
    if sys.argv[1] in n:
        bb = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n)
        if bb:
            a, b, c, d = map(int, bb.groups()); print((a + c) // 2, (b + d) // 2); break
PY
)
  if [ -z "$b" ]; then echo "BULUNAMADI: $1"; return 1; fi
  echo "dokun $1 -> $b"; adb shell input tap $b
}

# WebView içeriği UI ağacında görünmez: 1280x800 (CSS 1024x640) ekranda sabit konumlara dokunulur,
# her dokunuştan sonra ekranın gerçekten değiştiği (görüntü özeti) denetlenir.
HATA=0
ozet() { md5sum "ekran/$1.png" | cut -d' ' -f1; }
degisti() { if [ "$(ozet "$1")" = "$(ozet "$2")" ]; then echo "DEĞİŞMEDİ: $1 -> $2"; HATA=1; else echo "değişti: $1 -> $2"; fi; }
foto 1-ana
adb shell input tap 398 553; sleep 7; foto 2-soru; sleep 5; foto 2b-soru
degisti 1-ana 2-soru
adb shell input keyevent KEYCODE_BACK; sleep 3; foto 3-geri
degisti 2b-soru 3-geri
onde() { adb shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp" | grep -q "$PKG"; }
juri() {
  adb shell input tap 490 730; sleep 3; foto 4-juri
  degisti 3-geri 4-juri
  adb shell input tap 190 430; sleep 3; foto 5-tek-ses; sleep 6; foto 5b-tek-ses
  degisti 4-juri 5-tek-ses
}
juri
# Emülatörde Google Play Hizmetleri kendini güncellerken uygulamayı kapatabiliyor (v1.6 testinde oldu): bir kez yeniden dene
if ! adb logcat -d -s BilsemWeb:I | grep -q 'MIK ' && ! onde; then
  echo "UYARI: uygulama sistemce kapatılmış; yeniden açılıp jüri görevi bir kez daha deneniyor"
  adb logcat -d | grep -E "Killing .*$PKG" | tail -2
  adb shell am start -n $PKG/.AnaEkran; sleep 20; foto 3-geri
  juri
fi
adb shell input keyevent KEYCODE_BACK; sleep 2; adb shell input keyevent KEYCODE_BACK; sleep 3; foto 6-ana-donus
adb logcat -d -s BilsemWeb:I > ekran/konsol.txt
adb logcat -d > ekran/logcat.txt
adb shell dumpsys activity activities | grep -i "mResumedActivity" > ekran/etkinlik.txt || true
echo "--- konsol ---"; cat ekran/konsol.txt | tail -40
grep -q 'HAZIR .*bs.*true' ekran/konsol.txt || { echo "UYGULAMA YÜKLENMEDİ (HAZIR satırı yok)"; exit 1; }
grep -q 'KAYIT ok' ekran/konsol.txt || { echo "KAYITLI SES ÇÖZÜLEMEDİ"; grep 'KAYIT' ekran/konsol.txt; exit 1; }
grep 'KAYIT' ekran/konsol.txt | head -1
grep 'MIK ' ekran/konsol.txt | head -3 || echo "MIK satırı yok"
if grep -qE "MIK hata (NotAllowed|Security|PermissionDenied)" ekran/konsol.txt; then echo "MİKROFON İZNİ WebView'e GEÇMEDİ"; exit 1; fi
[ "$HATA" = 0 ] || { echo "EKRAN BEKLENDİĞİ GİBİ DEĞİŞMEDİ"; exit 1; }
if grep -q "FATAL EXCEPTION" ekran/logcat.txt; then echo "UYGULAMA ÇÖKTÜ"; grep -A20 "FATAL EXCEPTION" ekran/logcat.txt; exit 1; fi
if grep -qE "ERROR .*(Uncaught|TypeError|ReferenceError|SyntaxError)" ekran/konsol.txt; then echo "JS HATASI"; exit 1; fi
echo "DUMAN TESTİ GEÇTİ"
