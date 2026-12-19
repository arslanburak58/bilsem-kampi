package app.bilsemkampi.tablet;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanner;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;

import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Bilsem kampı: uygulamanın web dosyalarını (assets/www) çevrimdışı açan tam ekran WebView.
 * Köprü (window.AndroidApp): Türkçe metin okuma, kare kod okutma, mikrofon izni, sürüm, dış bağlantı,
 * kendiliğinden içerik güncellemesi (bkz. Icerik).
 */
public class AnaEkran extends Activity {
    private static final String TAG = "BilsemWeb";
    private static final String ADRES = "https://appassets.androidplatform.net/www/index.html";
    private static final int MIK_IZIN = 7;
    private static final long GECIS_ARA_MS = 30 * 60000L; // bu kadar arka planda kaldıysa yeni içeriğe geç
    /** Sayfa hazır mı (içerik güncellemesinin sağlık denetimi de buna bakar: BS.app ve BS.yazi şart). */
    private static final String HAZIR_JS = "JSON.stringify({bs: !!(window.BS && BS.app && BS.yazi), tur: window.BS && BS.reg ? Object.keys(BS.reg).length : 0, ses: AndroidApp.sesDurumu(), icerik: (document.querySelector('meta[name=icerik-surum]') || {}).content || ''})";

    private WebView web;
    private TextToSpeech tts;
    private volatile String sesDurumu = "bekliyor"; // bekliyor | hazir | dil-yok | motor-yok
    private PermissionRequest bekleyenIzin;
    private ConnectivityManager.NetworkCallback agDinleyici;
    private Icerik icerik;
    private long durduAn = 0;
    private boolean ilkAcilis = true;
    private boolean testZorla = false;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);

        icerik = new Icerik(this, () -> js("window.__icerik", null));
        String test = getIntent() == null ? null : getIntent().getStringExtra("ota_adres");
        if (test != null) { Icerik.adresAyarla(test); testZorla = true; }
        icerik.baslat();
        final WebViewAssetLoader yukleyici = new WebViewAssetLoader.Builder()
                .addPathHandler("/", icerik.isleyici(new WebViewAssetLoader.AssetsPathHandler(this)))
                .build();

        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return yukleyici.shouldInterceptRequest(r.getUrl());
            }

            @Override
            public void onPageFinished(WebView v, String adres) {
                v.evaluateJavascript(HAZIR_JS, deger -> {
                    Log.i(TAG, "HAZIR " + deger);
                    if (hazirMi(deger)) { saglikBildir(true); return; }
                    // Yavaş cihazda bir kez daha bak; yine hazır değilse yeni içerik geri alınır
                    v.postDelayed(() -> v.evaluateJavascript(HAZIR_JS, d2 -> {
                        Log.i(TAG, "HAZIR2 " + d2);
                        saglikBildir(hazirMi(d2));
                    }), 4000);
                });
                // Kayıtlı doğal ses bu cihazda çözülebiliyor mu (Ogg Opus)? Sonuç konsola: "KAYIT ok n=…"
                v.evaluateJavascript("window.BS && BS.audio && BS.audio.kayitSina && BS.audio.kayitSina().then(r => console.log('KAYIT ' + r))", null);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                disAc(u.toString());
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest istek) {
                boolean ses = false;
                for (String r : istek.getResources()) if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) ses = true;
                if (!ses) { istek.deny(); return; }
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    istek.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                } else {
                    bekleyenIzin = istek;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIK_IZIN);
                }
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i(TAG, m.messageLevel() + " " + m.message() + " @" + m.sourceId() + ":" + m.lineNumber());
                return true;
            }
        });
        web.addJavascriptInterface(new Kopru(), "AndroidApp");

        tts = new TextToSpeech(getApplicationContext(), durum -> {
            if (durum != TextToSpeech.SUCCESS) { sesDurumu = "motor-yok"; return; }
            int dil = tts.setLanguage(new Locale("tr", "TR"));
            if (dil < TextToSpeech.LANG_AVAILABLE) { sesDurumu = "dil-yok"; return; }
            enIyiSes();
            tts.setPitch(1.05f);
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { }
                @Override public void onDone(String id) { js("window.__ttsBitti", id); }
                @Override public void onError(String id) { js("window.__ttsBitti", id); }
                @Override public void onStop(String id, boolean kesildi) { js("window.__ttsBitti", id); }
                @Override public void onRangeStart(String id, int bas, int son, int kare) {
                    final String a = JSONObject.quote(id);
                    web.post(() -> web.evaluateJavascript("(window.__ttsAralik||function(){})(" + a + "," + bas + ")", null));
                }
            });
            sesDurumu = "hazir";
        });

        agDinle();
        web.loadUrl(ADRES);
    }

    /** Kurulu Türkçe sesler, en kaliteliden başlayarak (eşitlikte internetsiz olan önce). */
    private List<Voice> turkceSesler() {
        List<Voice> l = new ArrayList<>();
        try {
            Set<Voice> sesler = tts.getVoices();
            if (sesler == null) return l;
            for (Voice v : sesler) {
                if (v.getLocale() == null || !"tr".equals(v.getLocale().getLanguage())) continue;
                if (v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                l.add(v);
            }
        } catch (Exception e) { Log.w(TAG, "sesler okunamadı", e); }
        Collections.sort(l, (a, b) -> {
            int pa = a.getQuality() * 10 + (a.isNetworkConnectionRequired() ? 0 : 5);
            int pb = b.getQuality() * 10 + (b.isNetworkConnectionRequired() ? 0 : 5);
            return pb != pa ? pb - pa : a.getName().compareTo(b.getName());
        });
        return l;
    }

    /** Türkçe sesler içinden en kalitelisini seçer. */
    private void enIyiSes() {
        List<Voice> l = turkceSesler();
        if (!l.isEmpty()) try { tts.setVoice(l.get(0)); } catch (Exception e) { Log.w(TAG, "ses seçilemedi", e); }
    }

    /** Ağ gelince web tarafına haber verir (bekleyen sonuçları göndersin). */
    private void agDinle() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            agDinleyici = new ConnectivityManager.NetworkCallback() {
                @Override public void onAvailable(Network n) {
                    web.post(() -> { web.setNetworkAvailable(true); web.evaluateJavascript("window.__agGeldi && window.__agGeldi()", null); });
                    icerik.denetle(false);
                }
                @Override public void onLost(Network n) { web.post(() -> web.setNetworkAvailable(false)); }
            };
            cm.registerDefaultNetworkCallback(agDinleyici);
        } catch (Exception e) {
            Log.w(TAG, "ağ dinlenemedi", e);
        }
    }

    /** HAZIR_JS sonucu: evaluateJavascript JSON metnini bir kez daha tırnaklar. */
    private static boolean hazirMi(String deger) {
        try {
            Object o = new JSONTokener(deger).nextValue();
            return o instanceof String && new JSONObject((String) o).optBoolean("bs", false);
        } catch (Exception e) {
            return false;
        }
    }

    /** Sayfanın açılıp açılmadığını içerik güncellemesine bildirir; ilk açılıştan sonra güncelleme denetimini başlatır. */
    private void saglikBildir(boolean iyi) {
        if (icerik.saglik(iyi)) { web.post(() -> web.loadUrl(ADRES)); return; }
        if (ilkAcilis) {
            ilkAcilis = false;
            final boolean z = testZorla;
            web.postDelayed(() -> icerik.denetle(z), z ? 1000 : 8000);
        }
    }

    /** fonksiyon(metin) çağrısını UI iş parçacığında çalıştırır; metin JSON olarak kaçışlanır. */
    private void js(final String fonksiyon, final String arg) {
        if (web == null) return;
        final String a = arg == null ? "null" : JSONObject.quote(arg);
        web.post(() -> web.evaluateJavascript("(" + fonksiyon + "||function(){})(" + a + ")", null));
    }

    private void disAc(String adres) {
        if (adres == null || !(adres.startsWith("https://") || adres.startsWith("http://"))) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(adres))); } catch (ActivityNotFoundException e) { Log.w(TAG, "açılamadı", e); }
    }

    /** window.AndroidApp: web tarafının çağırdığı yerel işlevler */
    private class Kopru {
        @JavascriptInterface public boolean sesHazir() { return "hazir".equals(sesDurumu); }
        @JavascriptInterface public String sesDurumu() { return sesDurumu; }

        @JavascriptInterface public void konus(String metin, float hiz, String id) {
            if (!"hazir".equals(sesDurumu) || metin == null) { js("window.__ttsBitti", id); return; }
            tts.setSpeechRate(Math.max(0.5f, Math.min(1.5f, hiz)));
            Bundle p = new Bundle();
            p.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC);
            tts.speak(metin, TextToSpeech.QUEUE_FLUSH, p, id);
        }

        /** Tonu da ayarlanabilen okuma (vurgulu sözcükler biraz daha tiz ve yavaş okunur). */
        @JavascriptInterface public void konus2(String metin, float hiz, float ton, String id) {
            if ("hazir".equals(sesDurumu)) tts.setPitch(Math.max(0.7f, Math.min(1.5f, ton)));
            konus(metin, hiz, id);
        }

        /** Seçilebilir Türkçe sesler: [{ad, etiket, kalite, ag}] */
        @JavascriptInterface public String sesler() {
            JSONArray a = new JSONArray();
            if (!"hazir".equals(sesDurumu)) return a.toString();
            int n = 0;
            for (Voice v : turkceSesler()) {
                n++;
                try {
                    String k = v.getQuality() >= Voice.QUALITY_HIGH ? "yüksek kalite" : "normal kalite";
                    String etiket = "Ses " + n + " (" + k + (v.isNetworkConnectionRequired() ? ", internetle" : ", internetsiz") + ")";
                    a.put(new JSONObject().put("ad", v.getName()).put("etiket", etiket).put("kalite", v.getQuality()).put("ag", v.isNetworkConnectionRequired()));
                } catch (Exception e) { Log.w(TAG, "ses listesi", e); }
            }
            return a.toString();
        }

        @JavascriptInterface public boolean sesSec(String ad) {
            if (!"hazir".equals(sesDurumu) || ad == null) return false;
            for (Voice v : turkceSesler()) if (ad.equals(v.getName())) { try { tts.setVoice(v); return true; } catch (Exception e) { return false; } }
            return false;
        }

        @JavascriptInterface public void sustur() { if (tts != null) tts.stop(); }

        @JavascriptInterface public void sesAyarlari() {
            runOnUiThread(() -> {
                try { startActivity(new Intent("com.android.settings.TTS_SETTINGS")); }
                catch (ActivityNotFoundException e) { Log.w(TAG, "TTS ayarı yok", e); }
            });
        }

        /** Uygulamanın Android ayar sayfası (İzinler → Mikrofon); izin "bir daha sorma" ile reddedildiyse tek yol budur */
        @JavascriptInterface public void uygulamaAyarlari() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.fromParts("package", getPackageName(), null)));
                } catch (ActivityNotFoundException e) { Log.w(TAG, "uygulama ayarı açılamadı", e); }
            });
        }

        @JavascriptInterface public String surum() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
            catch (Exception e) { return "?"; }
        }

        @JavascriptInterface public void ac(String adres) { runOnUiThread(() -> disAc(adres)); }

        /** İçerik güncellemesi: {paket, aktif, hazir, uzak, apk, hata, kontrol, calisiyor} */
        @JavascriptInterface public String icerikDurum() { return icerik.durum(); }
        @JavascriptInterface public void icerikDenetle() { icerik.denetle(true); }
        /** İnmiş yeni içeriğe hemen geçer (sayfa yeniden açılır). */
        @JavascriptInterface public void icerikUygula() { runOnUiThread(() -> { if (icerik.gecis()) web.loadUrl(ADRES); }); }

        @JavascriptInterface public void qrTara() {
            runOnUiThread(() -> {
                try {
                    GmsBarcodeScannerOptions secenek = new GmsBarcodeScannerOptions.Builder()
                            .setBarcodeFormats(Barcode.FORMAT_QR_CODE).build();
                    GmsBarcodeScanner tarayici = GmsBarcodeScanning.getClient(AnaEkran.this, secenek);
                    tarayici.startScan()
                            .addOnSuccessListener(kod -> js("window.__qrSonuc", kod.getRawValue()))
                            .addOnCanceledListener(() -> js("window.__qrSonuc", null))
                            .addOnFailureListener(e -> { Log.w(TAG, "kare kod", e); js("window.__qrSonuc", null); });
                } catch (Exception e) {
                    Log.w(TAG, "kare kod okutulamadı", e);
                    js("window.__qrSonuc", null);
                }
            });
        }
    }

    @Override
    public void onRequestPermissionsResult(int kod, String[] izinler, int[] sonuc) {
        if (kod == MIK_IZIN && bekleyenIzin != null) {
            if (sonuc.length > 0 && sonuc[0] == PackageManager.PERMISSION_GRANTED)
                bekleyenIzin.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else bekleyenIzin.deny();
            bekleyenIzin = null;
        }
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.BS && BS.app && BS.app.geri) ? BS.app.geri() : false", deger -> {
            if (!"true".equals(deger)) moveTaskToBack(true);
        });
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onWindowFocusChanged(boolean odak) {
        super.onWindowFocusChanged(odak);
        if (odak) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_FULLSCREEN);
        }
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        String test = i.getStringExtra("ota_adres");
        if (test != null) { Icerik.adresAyarla(test); icerik.denetle(true); }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (tts != null) tts.stop();
        web.onPause();
        durduAn = System.currentTimeMillis();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        if (durduAn > 0 && System.currentTimeMillis() - durduAn >= GECIS_ARA_MS && icerik.gecis()) web.loadUrl(ADRES);
        durduAn = 0;
        if (!ilkAcilis) icerik.denetle(false);
    }

    @Override
    protected void onDestroy() {
        try {
            if (agDinleyici != null) ((ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE)).unregisterNetworkCallback(agDinleyici);
        } catch (Exception e) { Log.w(TAG, "ağ dinleyici", e); }
        if (tts != null) tts.shutdown();
        web.destroy();
        super.onDestroy();
    }
}
