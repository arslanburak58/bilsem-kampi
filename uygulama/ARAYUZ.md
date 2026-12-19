# Soru üreticisi arayüzü (Bilsem kampı)

Her soru türü bir dosyada `BS.register({...})` ile kaydolur. Dosyalar `js/gen/` altında, `index.html` içinde
`core.js` ve `audio.js`'ten SONRA, `app.js`'ten ÖNCE yüklenir. Derleme yok; düz tarayıcı JavaScript'i
(ES2020), modül yok. Her dosya `'use strict'; {  ...  }` bloğu içinde yazılır (global sızdırmaz).

## Kayıt

```js
BS.register({
  id: 'matris',            // benzersiz, küçük harf ASCII
  area: 'genel',           // 'genel' | 'muzik' | 'bireysel'
  group: 'Şekil ve örüntü',// aynı alandaki kutucuk başlığı
  title: 'Matris',         // kısa ad (Türkçe)
  short: 'Eksik kareyi bul',// kutucuk alt yazısı
  levels: 3,               // 1 kolay … 3 zor (varsayılan 3)
  noExam: false,           // true ise deneme sınavına girmez (etkileşimli görevler)
  make(level, R) { return soru; }
});
```

`make` her çağrıda YENİ, rastgele bir soru döndürür (R tohumlu rastgele sayı üretecidir; Math.random KULLANMA).
Aynı seviyede yüzlerce farklı soru üretebilmelidir. Hata fırlatırsa uygulama o soruyu atlar.

## Çoktan seçmeli soru nesnesi

```js
{
  say: 'Soru işaretli yere hangisi gelmeli?', // sesli okunur (Türkçe, 1. sınıfa uygun, kısa)
  text: '...',            // isteğe bağlı; ekranda yazacak metin (yoksa say)
  stem: '<svg ...>',      // sorunun gövdesi (HTML/SVG dizesi). Boş olabilir.
  options: ['<svg>', ...],// 2–6 seçenek, HTML/SVG dizeleri
  answer: 2,              // doğru seçeneğin indeksi
  cols: 4,                // isteğe bağlı seçenek sütun sayısı (2–5)
  optClass: 'text',       // isteğe bağlı: seçenekler metin ise 'text'
  explain: 'Her satırda ...', // yanlışta gösterilip okunur: çocuğa anlatır gibi, 1-2 cümle
  time: 45,               // isteğe bağlı: deneme sınavında süre (sn)
  memory: { show: '<svg>', ms: 5000, say: 'Bu resimlere iyi bak!' }, // isteğe bağlı ezber aşaması
  play: async (A, mark) => { ... } // isteğe bağlı ses uyaranı (müzik soruları)
}
```

- Seçenek eşitliğini önlemek için `BS.choices(R, dogru, celdiriciAdaylari, n, key)` kullan →
  `{items, answer}`. Önce değer (nesne) olarak seç, sonra her birini SVG'ye çevir.
- `memory`: önce `show` `ms` milisaniye gösterilir, sonra `stem` + `options` gelir.
- `play(A, mark)`: `A` ses motoru (aşağıda). `mark(k)` gövdedeki `data-k="k"` özniteliği olan öğeyi
  vurgular (`mark(null)` temizler). Örn. iki hoparlör simgesi `data-k="0"`, `data-k="1"`; birinci ses
  çalarken `mark(0)`. `play` bitince çözülen Promise döndürmeli. "Tekrar dinle" düğmesi `play`'i yeniden çağırır.

## Etkileşimli görev (bireysel/jüri provası)

```js
{ kind: 'task', say: '...', stem: '...', explain: '...',
  render(box, api) { /* box: boş div. api.A ses motoru, api.say(metin), api.mark(k),
                        api.done({ok:true|false, note:'çocuğa geri bildirim'}) bir kez çağrılır */ } }
```

## Yardımcılar (BS)

- `BS.rng()` → `R.int(a,b)`, `R.pick(arr)`, `R.shuffle(arr)`, `R.sample(arr,n)`, `R.chance(p)`, `R.f()`, `R.distinct(lo,hi,n)`
- `BS.shape({t, x, y, r, c, f, rot, mir, sw})` → SVG `<g>`; t ∈ `BS.SEKILLER` (daire, kare, ucgen, yildiz,
  kalp, elmas, altigen, besgen, arti, ay) veya `BS.KIRAL` (bayrak, L, F, kanca, cizme, simsek: aynası farklı
  şekiller — döndürme/ayna soruları için) veya 'ok', 'damla'. c ∈ `BS.ANA_RENKLER` anahtarları ya da #hex.
  f ∈ 'dolu' | 'bos' | 'cizgili' | 'noktali' | 'yarim'. rot derece, mir yatay ayna.
- `BS.svg(w, h, icerik, sinif)` → `<svg viewBox="0 0 w h">`. Gövde için `sinif='sm'` küçük gösterir.
- `BS.one(spec)` → 100×100 tek şekilli seçenek görseli.
- `BS.cell(x,y,w,h)` hücre çerçevesi, `BS.qbox(x,y,w,h)` soru işaretli boş kutu.
- `BS.pic(emoji, px)` → resim (emoji) karesi; sözel/kavramsal sorularda içerik resmi olarak.
- `BS.C` renk kodları, `BS.RENK_ADI`, `BS.SEKIL_ADI` Türkçe adlar.

## Ses motoru (A = BS.audio)

- `A.melody([midi...], adimSn=0.55, {tim, vol, onEv})` → Promise. tim ∈ piyano, ksilofon, flut, can, org, keman.
- `A.play([{t, m, d, tim, vol} | {t, hit:'tahta'|'alkis'|'davul'|'tik', vol}], onEv)` → Promise.
  `m` dizi verilirse akor çalar. `t` saniye cinsinden göreli başlangıç.
- `A.rhythm([aralikSn...], {hit, vols, onEv})` → ilk vuruş + aralıklar.
- `A.note(m, t, d, opt)`, `A.hit(kind, t)`: düşük düzey (t = ctx.currentTime tabanlı).
- `A.wait(ms)`, `A.stop()`, `A.say(metin)` (Türkçe TTS, Promise), `A.hz(midi)`, `A.name(midi)` → 'Do'…
- `A.micAvailable()`, `A.micStart(cb(midiFloat|null, rms))`, `A.micStop()` — mikrofon perdesi.
- Çocuk ses aralığı: MIDI 60 (Do4) – 74 (Re5). Dinleme soruları için 55–79 arası kullan.

## Kurallar

- Sesli yönerge kısa ve 1. sınıf diliyle: "Hangisi daha ince?", "Soru işaretli yere hangisi gelmeli?".
- Okuma gerektirmesin: seçenekler resim/şekil; metin seçenek gerekirse 1-3 kelime.
- Seviye 1 gerçekten kolay (5-6 yaş), seviye 3 BİLSEM'in zor sorularına yakın.
- Renkler yalnız ayırt edici özellikse kullanılır; renk körlüğü için şekil/doku farkı da olsun.
- Doğru cevabın konumu rastgele olmalı (`BS.choices` bunu yapar).
- `explain` her soruda olsun: neden doğru olduğunu çocuğa anlatır gibi.

## Android kabuğu ve kendiliğinden içerik güncellemesi

- `index.html`'deki `<meta name="icerik-surum" content="gelistirme">` kalmalı: derlemede (android/icerik.py)
  sürüm numarası buraya yazılır; tablet ve Mac paneli içerik sürümünü buradan okur.
- Tablet her yeni içeriği açtıktan sonra `window.BS && BS.app && BS.yazi` var mı diye bakar. Yoksa içeriği
  bozuk sayar ve önceki içeriğe döner. Bu adlar değişirse `AnaEkran.HAZIR_JS` de değişmeli.
- Yeni bir `AndroidApp` işlevine ihtiyaç duyan web kodu, işlev yoksa çalışmaya devam etmeli (eski kabukta
  `AndroidApp.x` tanımsız olabilir). Android kodu (java, res, manifest, gradle) değişince içerik eski APK'ya
  inmez; tablette "Yeni uygulama sürümü var" çıkar ve APK bir kez elle kurulur.
- Köprü: `AndroidApp.icerikDurum()` (JSON: paket, aktif, hazir, uzak, apk, hata, kontrol, calisiyor),
  `icerikDenetle()`, `icerikUygula()`; değişince `window.__icerik()` çağrılır.
