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

HATA=0
foto 1-ana
dokun "göreve başla" || HATA=1; sleep 6; foto 2-soru; sleep 4; foto 2b-soru
adb shell input keyevent KEYCODE_BACK; sleep 3; foto 3-geri
dokun "Genel yetenek" || HATA=1; sleep 4; foto 4-genel
adb shell input keyevent KEYCODE_BACK; sleep 3
dokun "Müzik: jüri" || HATA=1; sleep 4; foto 5-juri
dokun "Tek sesi söyle" || HATA=1; sleep 5; foto 6-tek-ses; sleep 5; foto 6b-tek-ses
adb shell input keyevent KEYCODE_BACK; sleep 2; adb shell input keyevent KEYCODE_BACK; sleep 3
dokun "Veli köşesi" || HATA=1; sleep 2; foto 7-veli-kapisi

adb logcat -d -s BilsemWeb:I > ekran/konsol.txt
adb logcat -d > ekran/logcat.txt
adb shell dumpsys activity activities | grep -i "mResumedActivity" > ekran/etkinlik.txt || true
echo "--- konsol ---"; cat ekran/konsol.txt | tail -40
grep -q 'HAZIR .*bs.*true' ekran/konsol.txt || { echo "UYGULAMA YÜKLENMEDİ (HAZIR satırı yok)"; exit 1; }
[ "$HATA" = 0 ] || { echo "BAZI DÜĞMELER BULUNAMADI"; exit 1; }
if grep -q "FATAL EXCEPTION" ekran/logcat.txt; then echo "UYGULAMA ÇÖKTÜ"; grep -A20 "FATAL EXCEPTION" ekran/logcat.txt; exit 1; fi
if grep -qE "ERROR .*(Uncaught|TypeError|ReferenceError|SyntaxError)" ekran/konsol.txt; then echo "JS HATASI"; exit 1; fi
echo "DUMAN TESTİ GEÇTİ"
