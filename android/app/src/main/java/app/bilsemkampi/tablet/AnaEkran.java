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

import org.json.JSONObject;

import java.util.Locale;
import java.util.Set;

/**
 * Bilsem kampı: uygulamanın web dosyalarını (assets/www) çevrimdışı açan tam ekran WebView.
 * Köprü (window.AndroidApp): Türkçe metin okuma, kare kod okutma, mikrofon izni, sürüm, dış bağlantı.
 */
public class AnaEkran extends Activity {
    private static final String TAG = "BilsemWeb";
    private static final String ADRES = "https://appassets.androidplatform.net/www/index.html";
    private static final int MIK_IZIN = 7;

    private WebView web;
    private TextToSpeech tts;
    private volatile String sesDurumu = "bekliyor"; // bekliyor | hazir | dil-yok | motor-yok
    private PermissionRequest bekleyenIzin;
    private ConnectivityManager.NetworkCallback agDinleyici;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);

        final WebViewAssetLoader yukleyici = new WebViewAssetLoader.Builder()
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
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
            });
            sesDurumu = "hazir";
        });

        agDinle();
        web.loadUrl(ADRES);
    }

    /** Türkçe sesler içinden en kalitelisini seçer (ağ gerektirmeyen, yüksek kaliteli olan öncelikli). */
    private void enIyiSes() {
        try {
            Set<Voice> sesler = tts.getVoices();
            if (sesler == null) return;
            Voice en = null;
            int enPuan = -1;
            for (Voice v : sesler) {
                if (v.getLocale() == null || !"tr".equals(v.getLocale().getLanguage())) continue;
                if (v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                int puan = v.getQuality() * 10 + (v.isNetworkConnectionRequired() ? 0 : 5);
                if (puan > enPuan) { enPuan = puan; en = v; }
            }
            if (en != null) tts.setVoice(en);
        } catch (Exception e) {
            Log.w(TAG, "ses seçilemedi", e);
        }
    }

    /** Ağ gelince web tarafına haber verir (bekleyen sonuçları göndersin). */
    private void agDinle() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            agDinleyici = new ConnectivityManager.NetworkCallback() {
                @Override public void onAvailable(Network n) {
                    web.post(() -> { web.setNetworkAvailable(true); web.evaluateJavascript("window.__agGeldi && window.__agGeldi()", null); });
                }
                @Override public void onLost(Network n) { web.post(() -> web.setNetworkAvailable(false)); }
            };
            cm.registerDefaultNetworkCallback(agDinleyici);
        } catch (Exception e) {
            Log.w(TAG, "ağ dinlenemedi", e);
        }
    }

    /** fonksiyon(metin) çağrısını UI iş parçacığında çalıştırır; metin JSON olarak kaçışlanır. */
    private void js(final String fonksiyon, final String arg) {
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

        @JavascriptInterface public void sustur() { if (tts != null) tts.stop(); }

        @JavascriptInterface public void sesAyarlari() {
            runOnUiThread(() -> {
                try { startActivity(new Intent("com.android.settings.TTS_SETTINGS")); }
                catch (ActivityNotFoundException e) { Log.w(TAG, "TTS ayarı yok", e); }
            });
        }

        @JavascriptInterface public String surum() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
            catch (Exception e) { return "?"; }
        }

        @JavascriptInterface public void ac(String adres) { runOnUiThread(() -> disAc(adres)); }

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
    protected void onPause() {
        super.onPause();
        if (tts != null) tts.stop();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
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
