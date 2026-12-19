#!/usr/bin/env bash
# Kendiliğinden içerik güncellemesi: emülatörde uçtan uca deneme (duman.sh'den sonra çalışır).
# Bilgisayardaki yerel sunucudan (adb reverse ile tabletin localhost'u) imzalı test içerikleri sunulur:
#   A) doğru imzalı yeni içerik     -> iner; yeniden açılışta etkin olur ve onaylanır
#   B) indirilen dosyası kurcalanmış -> "özet tutmadı", inmez
#   C) imzası başka bildirimin       -> "imza geçersiz", inmez
#   D) doğru imzalı ama bozuk JS     -> iner; açılışta sayfa kurulamaz, A'ya geri dönülür
#   E) yerel kodu farklı bildirim    -> içerik inmez, "yeni APK gerekli" der
set -uo pipefail
PKG=app.bilsemkampi.tablet
PORT=8765
mkdir -p ekran
test -n "${ICERIK_IMZA_ANAHTARI:-}" || { echo "OTA: ICERIK_IMZA_ANAHTARI yok"; exit 1; }
K=$(mktemp -d) || exit 1
[ -d "$K" ] || exit 1
ANAHTAR=$(mktemp) || exit 1
chmod 600 "$ANAHTAR"
printf '%s\n' "$ICERIK_IMZA_ANAHTARI" > "$ANAHTAR"
SRV=
bitir() { [ -n "$SRV" ] && kill "$SRV" 2>/dev/null; rm -f "$ANAHTAR"; }
trap bitir EXIT

unzip -q bilsem-kampi.apk 'assets/www/*' -d "$K/apk" || { echo "OTA: APK açılamadı"; exit 1; }
TABAN="$K/apk/assets/www"
read -r PAKET YEREL < <(python3 -c "import json,sys;d=json.load(open(sys.argv[1]));print(d['surum'],d['yerel'])" "$TABAN/icerik.json") \
  || { echo "OTA: APK'da icerik.json yok"; exit 1; }
echo "paket içerik $PAKET, yerel ${YEREL:0:12}"
A=$((PAKET + 1000)); B=$((PAKET + 1001)); C=$((PAKET + 1002)); D=$((PAKET + 1003)); E=$((PAKET + 1004))

S="$K/sun"; mkdir -p "$S"
yap() { python3 android/icerik.py hazirla "$1" "$S/$2" --surum "$3" --yerel "$4" 2>&1 | tail -1 || exit 1; }
imzala() {
  openssl dgst -sha256 -sign "$ANAHTAR" -out "$K/s.der" "$S/$1/icerik.json" || exit 1
  base64 -w0 "$K/s.der" > "$S/$1/icerik.sig"; rm -f "$K/s.der"
}
yap "$TABAN" A $A "$YEREL"; imzala A
yap "$TABAN" B $B "$YEREL"; imzala B; echo "<!-- kurcalandı -->" >> "$S/B/index.html"
yap "$TABAN" C $C "$YEREL"; cp "$S/A/icerik.sig" "$S/C/icerik.sig"
cp -R "$TABAN" "$K/bozuk"; echo "throw new Error('ota deneme: bozuk içerik');" > "$K/bozuk/js/app.js"
yap "$K/bozuk" D $D "$YEREL"; imzala D
yap "$TABAN" E $E "$(printf '0%.0s' $(seq 64))"; imzala E
rm -f "$ANAHTAR"

python3 -m http.server $PORT --bind 127.0.0.1 --directory "$S" > "$K/sunucu.log" 2>&1 &
SRV=$!
sleep 2
adb reverse tcp:$PORT tcp:$PORT || { echo "OTA: adb reverse olmadı"; exit 1; }

HATA=0
gunluk() { adb logcat -d -s BilsemWeb:I; }
sakla() { adb logcat -d -s BilsemWeb:I >> ekran/ota-konsol.txt; adb logcat -d >> ekran/ota-logcat.txt; }
: > ekran/ota-konsol.txt; : > ekran/ota-logcat.txt
bekle() { local i; for i in $(seq 1 "$2"); do gunluk | grep -qE "$1" && return 0; sleep 1; done; return 1; }
olmali() { if bekle "$1" "$2"; then echo "  tamam: $3"; else echo "  OLMADI: $3"; HATA=1; fi; }
olmamali() { if gunluk | grep -qE "$1"; then echo "  OLMAMALIYDI: $2"; HATA=1; else echo "  tamam: $2"; fi; }
ac() { sakla; adb shell am force-stop $PKG; adb logcat -c; adb shell am start -n $PKG/.AnaEkran > /dev/null; }
sun() { sakla; adb logcat -c; adb shell am start -n $PKG/.AnaEkran --es ota_adres "http://localhost:$PORT/$1/" > /dev/null; }

echo "== 0) temiz açılış (APK içeriği)"
ac
olmali "HAZIR .*bs.*true" 90 "sayfa açıldı"
olmali "ICERIK aktif paket $PAKET" 2 "APK içeriği etkin"

echo "== A) doğru imzalı yeni içerik"
sun A
olmali "ICERIK hazir $A" 120 "indi ve doğrulandı"
ac
olmali "ICERIK gecis $A" 30 "açılışta geçildi"
olmali "HAZIR .*bs.*true.*icerik[^0-9]*$A" 60 "yeni içerikle sayfa açıldı"
olmali "ICERIK saglam $A" 10 "onaylandı"
adb exec-out screencap -p > ekran/7-ota-a.png

echo "== B) kurcalanmış dosya"
sun B
olmali "ICERIK hata .*özet tutmadı" 60 "reddedildi"
olmamali "ICERIK hazir $B" "kurcalanmış içerik inmedi"

echo "== C) sahte imza"
sun C
olmali "ICERIK hata imza geçersiz" 60 "reddedildi"
olmamali "ICERIK hazir $C" "imzasız içerik inmedi"

echo "== D) bozuk içerik -> geri dönüş"
sun D
olmali "ICERIK hazir $D" 120 "indi"
ac
olmali "ICERIK gecis $D" 30 "açılışta geçildi"
olmali "ICERIK geri $D -> $A" 60 "sayfa kurulamadı, geri alındı"
olmali "HAZIR .*bs.*true.*icerik[^0-9]*$A" 60 "önceki içerikle yeniden açıldı"
adb exec-out screencap -p > ekran/8-ota-geri.png

echo "== D') reddedilen sürüm yeniden inmez"
sun D
olmali "ICERIK reddedilmis $D" 60 "atlandı"

echo "== E) yerel kodu farklı bildirim"
sun E
olmali "ICERIK apk gerekli $E" 60 "yeni APK gerektiği anlaşıldı"
olmamali "ICERIK hazir $E" "içerik inmedi"

sakla
if grep -q "FATAL EXCEPTION" ekran/ota-logcat.txt; then echo "UYGULAMA ÇÖKTÜ"; grep -A20 "FATAL EXCEPTION" ekran/ota-logcat.txt; HATA=1; fi
echo "--- sunucu istekleri ---"; grep -c "GET" "$K/sunucu.log" || true
[ "$HATA" = 0 ] || { echo "İÇERİK GÜNCELLEME TESTİ GEÇMEDİ"; exit 1; }
echo "İÇERİK GÜNCELLEME TESTİ GEÇTİ"
