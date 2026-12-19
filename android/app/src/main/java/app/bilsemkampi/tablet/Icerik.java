package app.bilsemkampi.tablet;

import android.content.Context;
import android.content.SharedPreferences;
import android.text.TextUtils;
import android.util.Base64;
import android.util.Log;
import android.webkit.WebResourceResponse;

import androidx.webkit.WebViewAssetLoader;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;

/**
 * Kendiliğinden içerik güncellemesi: sorular, sesler, yazılar (assets/www) APK yeniden kurulmadan yenilenir.
 *
 * Akış: GitHub Pages'taki icerik.json + icerik.sig indirilir; imza (ECDSA P-256) gömülü açık anahtarla,
 * her dosya SHA-256 özetiyle doğrulanır. Yalnız APK içindekinden farklı dosyalar files/ota/&lt;sürüm&gt;/ altına iner.
 * Yeni sürüm bir sonraki açılışta (ya da 30 dk arka plandan dönüşte, ya da veli "Şimdi geç" deyince) etkin olur.
 * Sayfa açılınca web tarafı hazır mı denetlenir (BS.app ve BS.yazi); açılmazsa sürüm reddedilir, öncekine dönülür.
 * Bildirimdeki "yerel" özet APK'nınkinden farklıysa içerik inmez: yeni APK'nın elle kurulması gerekir.
 */
final class Icerik {
    /** İçerik durumu değişince (indirme bitti, hata) çağrılır; arka plan iş parçacığından gelir. */
    interface Dinleyici { void degisti(); }

    private static final String TAG = "BilsemWeb";
    static final String VARSAYILAN_ADRES = "https://arslanburak58.github.io/bilsem-kampi/";
    /** android/icerik_acik.pem; özel anahtar yalnız GitHub gizli değerinde (ICERIK_IMZA_ANAHTARI) ve Anahtar Zinciri'nde. */
    private static final String ACIK_ANAHTAR =
            "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEiFyU+1MiZk959BoCNAVUWTCC1grT"
            + "z1OwZAlY+XzSKFroLDNvwXRNeV097RAP6EEOIzDnz5E2tLUYCtTG+TCqQg==";
    private static final long EN_COK_BAYT = 100L * 1024 * 1024;
    private static final int EN_COK_DOSYA = 5000;
    private static final long ARALIK_MS = 3L * 3600 * 1000;   // kendiliğinden denetim en sık bu kadar
    private static final int EN_COK_DENEME = 3;                // onaylanmadan bu kadar açılış: reddet
    private static final Pattern YOL = Pattern.compile("^[A-Za-z0-9_\\-][A-Za-z0-9_.\\-]*(/[A-Za-z0-9_\\-][A-Za-z0-9_.\\-]*)*$");
    private static final Pattern OZET = Pattern.compile("^[0-9a-f]{64}$");

    /** Etkin içerik klasörü ve onu sunan işleyici birlikte değişir. */
    private static final class Etkin {
        final File klasor;
        final WebViewAssetLoader.InternalStoragePathHandler isleyici;
        Etkin(File k, WebViewAssetLoader.InternalStoragePathHandler h) { klasor = k; isleyici = h; }
    }

    private static volatile String adres = VARSAYILAN_ADRES;

    private final Context ctx;
    private final File kok;
    private final SharedPreferences p;
    private final Dinleyici dinleyici;
    private final ExecutorService is = Executors.newSingleThreadExecutor();
    private final AtomicBoolean calisiyor = new AtomicBoolean(false);
    private final AtomicBoolean yine = new AtomicBoolean(false); // sürerken zorla istendi: bitince bir daha
    private final Map<String, String> paketOzet = new HashMap<>();
    private final int paketSurum;
    private final String paketYerel;
    private volatile Etkin etkin = null; // null: APK içindeki içerik

    Icerik(Context c, Dinleyici d) {
        ctx = c.getApplicationContext();
        dinleyici = d;
        kok = new File(ctx.getFilesDir(), "ota");
        if (!kok.isDirectory() && !kok.mkdirs()) Log.w(TAG, "ICERIK klasör açılamadı");
        p = ctx.getSharedPreferences("icerik", Context.MODE_PRIVATE);
        int s = 0;
        String y = "";
        try (InputStream in = ctx.getAssets().open("www/icerik.json")) {
            JSONObject b = new JSONObject(new String(oku(in, 4L * 1024 * 1024), StandardCharsets.UTF_8));
            s = b.getInt("surum");
            y = b.getString("yerel");
            paketOzet.putAll(ozetler(b));
        } catch (Exception e) {
            Log.w(TAG, "ICERIK paket bildirimi yok; kendiliğinden güncelleme kapalı", e);
        }
        paketSurum = s;
        paketYerel = y;
    }

    /** Yalnız emülatör testi: içerik localhost'tan alınır (imza yine zorunlu). */
    static void adresAyarla(String a) {
        if (a != null && a.endsWith("/") && (a.startsWith("http://localhost:") || a.startsWith("http://127.0.0.1:"))) {
            adres = a;
            Log.i(TAG, "ICERIK test adresi " + a);
        }
    }

    // ------------------------------------------------------------------ açılış, geçiş, sağlık

    /** Açılışta, sayfa yüklenmeden önce: bekleyen sürüme geçer; onaylanmadan açılıp duran sürümü reddeder. */
    synchronized void baslat() {
        gecis();
        int aktif = p.getInt("aktif", 0);
        if (aktif != 0 && aktif != p.getInt("saglam", 0)) {
            int d = p.getInt("deneme", 0) + 1;
            p.edit().putInt("deneme", d).commit();
            if (d > EN_COK_DENEME) reddet(aktif, EN_COK_DENEME + " açılışta sayfa onaylanmadı");
        }
        etkinAyarla();
    }

    /** İnmiş, bekleyen sürüm varsa etkin yapar. true: geçildi, sayfa yeniden yüklenmeli. */
    synchronized boolean gecis() {
        int hazir = p.getInt("hazir", 0);
        if (hazir == 0) return false;
        if (hazir <= Math.max(paketSurum, p.getInt("aktif", 0)) || !klasorGecerli(hazir)) {
            p.edit().putInt("hazir", 0).commit();
            return false;
        }
        p.edit().putInt("hazir", 0).putInt("aktif", hazir).putInt("deneme", 0).commit();
        Log.i(TAG, "ICERIK gecis " + hazir);
        etkinAyarla();
        return true;
    }

    synchronized boolean hazirVar() { return p.getInt("hazir", 0) != 0; }

    /** Sayfa açıldıktan sonra web tarafının hazır olup olmadığı. true dönerse sayfa yeniden yüklenmeli (geri dönüldü). */
    synchronized boolean saglik(boolean iyi) {
        int aktif = p.getInt("aktif", 0);
        if (aktif == 0 || aktif == p.getInt("saglam", 0)) return false;
        if (iyi) {
            p.edit().putInt("saglam", aktif).putInt("deneme", 0).commit();
            Log.i(TAG, "ICERIK saglam " + aktif);
            String hazir = String.valueOf(p.getInt("hazir", 0));
            for (File f : liste(kok)) {
                String ad = f.getName();
                if (!ad.equals(String.valueOf(aktif)) && !ad.equals(hazir) && !ad.endsWith(".tmp")) sil(f);
            }
            return false;
        }
        reddet(aktif, "sayfa açılmadı");
        etkinAyarla();
        return true;
    }

    private void reddet(int n, String neden) {
        Set<String> red = new HashSet<>(Arrays.asList(p.getString("red", "").split(",")));
        red.remove("");
        red.add(String.valueOf(n));
        int saglam = p.getInt("saglam", 0);
        int geri = (saglam != n && saglam > paketSurum && klasorGecerli(saglam)) ? saglam : 0;
        p.edit().putString("red", TextUtils.join(",", red)).putInt("aktif", geri).putInt("deneme", 0)
                .putString("hata", "içerik " + n + " geri alındı (" + neden + ")").commit();
        Log.i(TAG, "ICERIK geri " + n + " -> " + (geri == 0 ? "paket" : String.valueOf(geri)) + " (" + neden + ")");
        sil(new File(kok, String.valueOf(n)));
    }

    private void etkinAyarla() {
        int aktif = p.getInt("aktif", 0);
        Etkin e = null;
        if (aktif != 0) {
            if (aktif > paketSurum && klasorGecerli(aktif)) {
                File k = new File(kok, String.valueOf(aktif));
                try {
                    e = new Etkin(k, new WebViewAssetLoader.InternalStoragePathHandler(ctx, k));
                } catch (Exception x) {
                    Log.w(TAG, "ICERIK klasör sunulamadı", x);
                }
            }
            if (e == null) {
                Log.i(TAG, "ICERIK " + aktif + " kullanılamaz; APK içeriğine dönülüyor");
                p.edit().putInt("aktif", 0).commit();
            }
        }
        etkin = e;
        Log.i(TAG, "ICERIK aktif " + (e == null ? "paket " + paketSurum : e.klasor.getName()));
    }

    /** Klasör var, bildirimi bu sürüme ait ve bu APK'nın yerel özetiyle aynı mı? */
    private boolean klasorGecerli(int n) {
        File b = new File(new File(kok, String.valueOf(n)), "icerik.json");
        if (!b.isFile() || paketYerel.isEmpty()) return false;
        try (InputStream in = new FileInputStream(b)) {
            JSONObject o = new JSONObject(new String(oku(in, 4L * 1024 * 1024), StandardCharsets.UTF_8));
            return o.getInt("surum") == n && paketYerel.equals(o.getString("yerel"));
        } catch (Exception e) {
            return false;
        }
    }

    /** WebView isteklerini önce etkin içerik klasöründen, yoksa APK'dan karşılar. */
    WebViewAssetLoader.PathHandler isleyici(final WebViewAssetLoader.PathHandler paket) {
        return yol -> {
            Etkin e = etkin;
            if (e != null && yol.startsWith("www/")) {
                String rel = yol.substring(4);
                if (YOL.matcher(rel).matches() && !rel.contains("..") && new File(e.klasor, rel).isFile()) {
                    WebResourceResponse r = e.isleyici.handle(rel);
                    if (r != null && r.getData() != null) return r;
                }
            }
            return paket.handle(yol);
        };
    }

    /** Veli köşesi için durum: {paket, aktif, hazir, uzak, apk, hata, kontrol, calisiyor} */
    synchronized String durum() {
        try {
            int aktif = p.getInt("aktif", 0);
            return new JSONObject()
                    .put("paket", paketSurum)
                    .put("aktif", aktif == 0 ? paketSurum : aktif)
                    .put("hazir", p.getInt("hazir", 0))
                    .put("uzak", p.getInt("uzak", 0))
                    .put("apk", p.getBoolean("apk", false))
                    .put("hata", p.getString("hata", ""))
                    .put("kontrol", p.getLong("kontrol", 0))
                    .put("calisiyor", calisiyor.get())
                    .toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    // ------------------------------------------------------------------ denetim ve indirme

    /** Yeni içerik var mı bakar, varsa indirir. zorla=false iken en sık 3 saatte bir. */
    void denetle(final boolean zorla) {
        if (paketYerel.isEmpty()) return;
        if (!zorla && System.currentTimeMillis() - p.getLong("kontrol", 0) < ARALIK_MS) return;
        if (!calisiyor.compareAndSet(false, true)) { if (zorla) yine.set(true); return; }
        dinleyici.degisti();
        is.execute(() -> {
            try {
                indir();
            } catch (Exception e) {
                String m = (e instanceof UnknownHostException || e instanceof java.net.ConnectException
                        || e instanceof java.net.SocketTimeoutException)
                        ? "internete ulaşılamadı" : (e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage());
                p.edit().putString("hata", m).commit();
                Log.i(TAG, "ICERIK hata " + m);
            } finally {
                calisiyor.set(false);
                dinleyici.degisti();
                if (yine.getAndSet(false)) denetle(true);
            }
        });
    }

    private void indir() throws Exception {
        final String a = adres;
        final long t = System.currentTimeMillis();
        byte[] ham = getir(a + "icerik.json?t=" + t, 4L * 1024 * 1024);
        byte[] imza = Base64.decode(new String(getir(a + "icerik.sig?t=" + t, 4096), StandardCharsets.UTF_8).trim(), Base64.DEFAULT);
        if (!imzaDogru(ham, imza)) throw new IOException("imza geçersiz");
        JSONObject b = new JSONObject(new String(ham, StandardCharsets.UTF_8));
        if (b.getInt("v") != 1) throw new IOException("bilinmeyen bildirim biçimi");
        final int surum = b.getInt("surum");
        final boolean apk = !paketYerel.equals(b.getString("yerel")) && surum > paketSurum;
        p.edit().putLong("kontrol", t).putInt("uzak", surum).putBoolean("apk", apk).putString("hata", "").commit();
        if (apk) { Log.i(TAG, "ICERIK apk gerekli " + surum); return; }
        synchronized (this) {
            int en = Math.max(paketSurum, Math.max(p.getInt("aktif", 0), p.getInt("hazir", 0)));
            if (surum <= en) { Log.i(TAG, "ICERIK guncel " + en); return; }
        }
        if (Arrays.asList(p.getString("red", "").split(",")).contains(String.valueOf(surum))) {
            Log.i(TAG, "ICERIK reddedilmis " + surum);
            return;
        }

        Map<String, String> yeni = ozetler(b);
        JSONObject d = b.getJSONObject("dosyalar");
        if (d.length() > EN_COK_DOSYA) throw new IOException("bildirimde çok fazla dosya");
        Etkin e = etkin;
        Map<String, String> eski = e == null ? Collections.emptyMap() : ozetler(new File(e.klasor, "icerik.json"));
        List<String> gerek = new ArrayList<>();
        long toplam = 0;
        for (Map.Entry<String, String> k : yeni.entrySet()) {
            if (k.getValue().equals(paketOzet.get(k.getKey()))) continue; // APK'dakiyle aynı: oradan sunulur
            gerek.add(k.getKey());
            toplam += d.getJSONArray(k.getKey()).getLong(1);
        }
        if (toplam > EN_COK_BAYT) throw new IOException("içerik çok büyük");
        if (kok.getUsableSpace() < toplam + 50L * 1024 * 1024) throw new IOException("tablette yer yok");

        File tmp = new File(kok, surum + ".tmp");
        for (File f : liste(kok)) if (f.getName().endsWith(".tmp") && !f.equals(tmp)) sil(f);
        int indi = 0;
        long bayt = 0;
        for (String yol : gerek) {
            String oz = yeni.get(yol);
            long n = d.getJSONArray(yol).getLong(1);
            File h = new File(tmp, yol);
            if (h.isFile() && h.length() == n && oz.equals(ozet(h))) continue; // yarım kalan önceki denemeden
            File ust = h.getParentFile();
            if (ust != null && !ust.isDirectory() && !ust.mkdirs()) throw new IOException("klasör açılamadı");
            File g = new File(h.getPath() + ".part");
            if (e != null && oz.equals(eski.get(yol)) && new File(e.klasor, yol).isFile()) {
                try (InputStream in = new FileInputStream(new File(e.klasor, yol))) { yazDogrula(in, g, n, oz, yol); }
            } else {
                HttpURLConnection c = baglan(a + yol + "?v=" + oz.substring(0, 12));
                try (InputStream in = c.getInputStream()) { yazDogrula(in, g, n, oz, yol); } finally { c.disconnect(); }
                indi++;
                bayt += n;
            }
            if (!g.renameTo(h)) throw new IOException("yazılamadı: " + yol);
        }
        try (OutputStream o = new FileOutputStream(new File(tmp, "icerik.json"))) { o.write(ham); }
        File son = new File(kok, String.valueOf(surum));
        sil(son);
        if (!tmp.renameTo(son)) throw new IOException("klasör taşınamadı");
        synchronized (this) { p.edit().putInt("hazir", surum).commit(); }
        Log.i(TAG, "ICERIK hazir " + surum + " (" + gerek.size() + " dosya APK'dan farklı, " + indi + " indirildi, " + bayt + " bayt)");
    }

    /** Akışı g dosyasına yazar; boyut ve SHA-256 tutmazsa siler ve hata verir. */
    private static void yazDogrula(InputStream in, File g, long n, String oz, String yol) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        long say = 0;
        try (OutputStream o = new FileOutputStream(g)) {
            byte[] tam = new byte[1 << 16];
            int r;
            while ((r = in.read(tam)) > 0) {
                say += r;
                if (say > n) break;
                md.update(tam, 0, r);
                o.write(tam, 0, r);
            }
        }
        if (say != n || !oz.equals(hex(md.digest()))) {
            sil(g);
            throw new IOException("özet tutmadı: " + yol);
        }
    }

    private static boolean imzaDogru(byte[] veri, byte[] imza) {
        try {
            PublicKey k = KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(Base64.decode(ACIK_ANAHTAR, Base64.DEFAULT)));
            Signature s = Signature.getInstance("SHA256withECDSA");
            s.initVerify(k);
            s.update(veri);
            return s.verify(imza);
        } catch (Exception e) {
            return false;
        }
    }

    private static HttpURLConnection baglan(String u) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setUseCaches(false);
        c.setInstanceFollowRedirects(true);
        int kod = c.getResponseCode();
        if (kod != 200) { c.disconnect(); throw new IOException("sunucu " + kod + " döndü"); }
        return c;
    }

    private static byte[] getir(String u, long enCok) throws IOException {
        HttpURLConnection c = baglan(u);
        try (InputStream in = c.getInputStream()) { return oku(in, enCok); } finally { c.disconnect(); }
    }

    private static byte[] oku(InputStream in, long enCok) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] tam = new byte[1 << 16];
        int r;
        while ((r = in.read(tam)) > 0) {
            if (o.size() + r > enCok) throw new IOException("yanıt çok büyük");
            o.write(tam, 0, r);
        }
        return o.toByteArray();
    }

    /** Bildirimdeki yol -> özet; yolları ve özetleri doğrular. */
    private static Map<String, String> ozetler(JSONObject b) throws Exception {
        Map<String, String> m = new HashMap<>();
        JSONObject d = b.getJSONObject("dosyalar");
        Iterator<String> it = d.keys();
        while (it.hasNext()) {
            String yol = it.next();
            if (!YOL.matcher(yol).matches() || yol.contains("..")) throw new IOException("geçersiz yol: " + yol);
            JSONArray v = d.getJSONArray(yol);
            String oz = v.getString(0);
            if (!OZET.matcher(oz).matches() || v.getLong(1) < 0) throw new IOException("geçersiz kayıt: " + yol);
            m.put(yol, oz);
        }
        return m;
    }

    private static Map<String, String> ozetler(File f) {
        try (InputStream in = new FileInputStream(f)) {
            return ozetler(new JSONObject(new String(oku(in, 4L * 1024 * 1024), StandardCharsets.UTF_8)));
        } catch (Exception e) {
            return Collections.emptyMap();
        }
    }

    private static String ozet(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(f)) {
            byte[] tam = new byte[1 << 16];
            int r;
            while ((r = in.read(tam)) > 0) md.update(tam, 0, r);
        }
        return hex(md.digest());
    }

    private static String hex(byte[] b) {
        StringBuilder s = new StringBuilder(b.length * 2);
        for (byte x : b) s.append(String.format("%02x", x));
        return s.toString();
    }

    private static File[] liste(File k) {
        File[] l = k.listFiles();
        return l == null ? new File[0] : l;
    }

    private static void sil(File f) {
        if (f.isDirectory()) for (File c : liste(f)) sil(c);
        if (f.exists() && !f.delete()) Log.w(TAG, "ICERIK silinemedi " + f.getName());
    }
}
