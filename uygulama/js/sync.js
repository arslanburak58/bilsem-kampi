/* sync.js — tabletteki sonuçları velinin ÖZEL GitHub deposuna gönderir (çevrimdışı öncelikli).
   - Her cevap önce taslağa yazılır; oturum bitince (ya da uygulama yarıda kapanırsa bir sonraki açılışta)
     taslak "giden kutusu"na geçer.
   - İnternet varken giden kutusu sırayla depoya yazılır; olmazsa bekler, sonra yeniden dener.
   - Çocuk hiçbir hata görmez. Durum yalnız veli köşesinde görünür.
   Anahtar (fine-grained token) yalnız bu cihazda durur; uygulama koduna ya da herkese açık depoya girmez. */
'use strict';
BS.sync = (() => {
  const S = BS.store;
  const CFG = 'bilsem-esitle-v1', OUT = 'bilsem-giden-v1', DRAFT = 'bilsem-taslak-v1';
  const VARSAYILAN_DEPO = 'arslanburak58/bilsem-kampi-veri';
  const APP_DEPO = 'arslanburak58/bilsem-kampi';
  const AND = window.AndroidApp || null;
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const cfg = Object.assign({ token: '', repo: VARSAYILAN_DEPO, api: 'https://api.github.com', cihaz: AND ? 'tablet' : 'tarayici', son: 0, hata: '', fails: 0, next: 0, sha: '', surumKontrol: 0, yeniSurum: '' }, load(CFG, {}));
  let out = load(OUT, []);
  const saveCfg = () => { try { localStorage.setItem(CFG, JSON.stringify(cfg)); } catch (e) { } };
  function saveOut() {
    for (let k = 0; k < 40; k++) {
      try { localStorage.setItem(OUT, JSON.stringify(out)); return; }
      catch (e) { // yer kalmadıysa önce en eski resmi, sonra en eski kaydı at
        const i = out.findIndex(x => x.tur === 'resim');
        out.splice(i >= 0 ? i : 0, 1);
      }
    }
  }
  const pad = n => String(n).padStart(2, '0');
  function stamp(d = new Date()) {
    const off = -d.getTimezoneOffset(), sg = off >= 0 ? '+' : '-';
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${sg}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`;
  }
  const rid = () => Math.random().toString(36).slice(2, 6);
  const fileTs = t => t.slice(0, 19).replace(/:/g, '-');
  const surum = () => { try { return AND && AND.surum ? String(AND.surum()) : 'web'; } catch (e) { return 'web'; } };
  const ICERIK = (document.querySelector('meta[name="icerik-surum"]') || {}).content || 'gelistirme';
  /** Android kabuğundaki kendiliğinden içerik güncellemesinin durumu (eski kabukta null) */
  const icerikDurum = () => { try { return AND && AND.icerikDurum ? JSON.parse(AND.icerikDurum()) : null; } catch (e) { return null; } };

  /* ---------- Oturum taslağı: her cevap anında kalıcı ---------- */
  let draft = load(DRAFT, null);
  function basla(ses) {
    if (draft && draft.sorular.length) kapat(true);
    draft = { v: 1, t: stamp(), mod: ses.mode, baslik: ses.title, faz: BS.plan ? BS.plan.phase().key : '', sorular: [] };
    try { localStorage.setItem(DRAFT, JSON.stringify(draft)); } catch (e) { }
  }
  /** l = {id, ok, k, lvl, ms, note, answer} */
  function cevap(l) {
    if (!draft) return;
    const g = BS.get(l.id) || {};
    const r = { id: l.id, alan: g.area, ok: !!l.ok, lvl: l.lvl, ms: Math.round(l.ms || 0) };
    if (l.k != null && l.k >= 0) r.k = l.k;
    if (l.answer != null) r.dogru = l.answer;
    if (l.note) r.not = String(l.note).slice(0, 300);
    draft.sorular.push(r);
    try { localStorage.setItem(DRAFT, JSON.stringify(draft)); } catch (e) { }
  }
  /** Taslağı giden kutusuna taşır. yarim=true: oturum bitmeden kesildi */
  function kapat(yarim = false) {
    if (!draft) return;
    const d = draft; draft = null;
    try { localStorage.removeItem(DRAFT); } catch (e) { }
    if (!d.sorular.length) return;
    d.bitis = stamp(); d.yarim = !!yarim; d.cihaz = cfg.cihaz; d.surum = surum(); d.icerik = ICERIK;
    d.n = d.sorular.length; d.ok = d.sorular.filter(x => x.ok).length;
    out.push({ tur: 'oturum', yol: `${cfg.cihaz}/oturum/${d.t.slice(0, 7)}/${fileTs(d.t)}-${rid()}.json`, veri: d });
    saveOut();
    dene(true);
  }
  /** Çizim atölyesinden gelen resim: {d, p, m, s, img} */
  function resim(r) {
    const t = stamp();
    out.push({ tur: 'resim', yol: `${cfg.cihaz}/resim/${t.slice(0, 7)}/${fileTs(t)}-${rid()}.json`, veri: { v: 1, t, cihaz: cfg.cihaz, gorev: r.p, dk: r.m, puan: r.s ?? null, img: r.img } });
    // en çok 20 resim beklesin
    while (out.filter(x => x.tur === 'resim').length > 20) out.splice(out.findIndex(x => x.tur === 'resim'), 1);
    saveOut();
  }

  /* ---------- GitHub istekleri ---------- */
  function b64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function unb64(s) {
    const bin = atob(s.replace(/\s/g, '')), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  class HttpErr extends Error { constructor(st, m) { super(m); this.st = st; } }
  async function gh(method, path, body, token = cfg.token, repo = cfg.repo) {
    const ac = new AbortController(), to = setTimeout(() => ac.abort(), 25000);
    try {
      const res = await fetch(`${cfg.api}/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`, {
        method, signal: ac.signal, cache: 'no-store',
        headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined
      });
      let js = null; try { js = await res.json(); } catch (e) { }
      if (!res.ok) throw new HttpErr(res.status, (js && js.message) || ('HTTP ' + res.status));
      return js;
    } catch (e) {
      if (e instanceof HttpErr) throw e;
      throw new HttpErr(0, 'Bağlantı yok');
    } finally { clearTimeout(to); }
  }
  async function putNew(it) {
    try { await gh('PUT', it.yol, { message: `${it.tur}: ${it.yol.split('/').pop()}`, content: b64(JSON.stringify(it.veri)) }); }
    catch (e) { if (e.st === 422 && /sha/i.test(e.message)) return; throw e; } // önceki denemede yazılmış: tamam
  }
  function snapshot() {
    const turler = {};
    BS.reg.forEach(g => { turler[g.id] = { t: g.title, a: g.area, g: g.group, l: g.levels }; });
    const { settings, ...rest } = S;
    return { v: 1, t: stamp(), cihaz: cfg.cihaz, surum: surum(), icerik: ICERIK, ...rest, ayarlar: settings, turler, bekleyen: out.length };
  }
  async function putSnapshot() {
    const path = `${cfg.cihaz}/durum.json`, content = b64(JSON.stringify(snapshot()));
    for (let k = 0; k < 2; k++) {
      try {
        const r = await gh('PUT', path, { message: 'durum', content, ...(cfg.sha ? { sha: cfg.sha } : {}) });
        cfg.sha = r && r.content ? r.content.sha : ''; return;
      } catch (e) {
        if (e.st !== 409 && e.st !== 422 || k) throw e;
        try { const cur = await gh('GET', path); cfg.sha = cur.sha; } catch (e2) { if (e2.st === 404) cfg.sha = ''; else throw e2; }
      }
    }
  }
  const ERR = { 0: 'İnternet yok, sonra yeniden denenecek.', 401: 'Anahtar geçersiz ya da süresi dolmuş. Yeni anahtarla yeniden eşleştirin.', 403: 'Anahtarın bu depoya yazma izni yok (Contents: Read and write olmalı).', 404: 'Depo bulunamadı ya da anahtar bu depoyu görmüyor.' };
  const errText = e => ERR[e.st] || e.message || 'Bilinmeyen hata';

  /* ---------- Gönderim döngüsü ---------- */
  let busy = false;
  /** force=false: bekleme süresi dolmadıysa denemez */
  async function dene(force = false) {
    if (busy || !cfg.token) return;
    if (!force && Date.now() < cfg.next) return;
    busy = true;
    try {
      while (out.length) { await putNew(out[0]); out.shift(); saveOut(); }
      await putSnapshot();
      cfg.son = Date.now(); cfg.hata = ''; cfg.fails = 0; cfg.next = 0;
    } catch (e) {
      cfg.hata = errText(e); cfg.fails++;
      cfg.next = Date.now() + Math.min(30, 2 ** Math.min(cfg.fails, 5)) * 60000;
    } finally { busy = false; saveCfg(); render(); }
  }

  /* ---------- Eşleştirme ---------- */
  /** Metni çözer: "BK1|sahip/depo|anahtar" ya da yalnız anahtar */
  function parse(txt) {
    txt = String(txt || '').trim();
    const p = txt.split('|');
    if (p[0] === 'BK1' && p.length === 3) return { repo: p[1].trim(), token: p[2].trim() };
    if (/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(txt)) return { repo: VARSAYILAN_DEPO, token: txt };
    return null;
  }
  /** Anahtarı dener (depoya küçük bir dosya yazar), başarılıysa kaydeder. Dönen: hata metni ya da '' */
  async function esles(txt) {
    const p = parse(txt);
    if (!p) return 'Bu bir eşleştirme kodu değil.';
    try {
      await gh('PUT', `${cfg.cihaz}/eslesme/${fileTs(stamp())}.json`, { message: 'eşleştirme', content: b64(JSON.stringify({ t: stamp(), surum: surum() })) }, p.token, p.repo);
    } catch (e) { return errText(e); }
    cfg.token = p.token; cfg.repo = p.repo; cfg.sha = ''; cfg.hata = ''; cfg.fails = 0; cfg.next = 0; saveCfg();
    await dene(true);
    return '';
  }
  function birak() { cfg.token = ''; cfg.sha = ''; cfg.hata = ''; saveCfg(); render(); }

  /** Depodaki son durumu bu cihaza geri yükler (tablet sıfırlandıysa). Dönen: hata metni ya da '' */
  async function geriYukle() {
    if (!cfg.token) return 'Önce eşleştirin.';
    let r;
    try { r = await gh('GET', `${cfg.cihaz}/durum.json`); } catch (e) { return e.st === 404 ? 'Depoda bu cihaza ait kayıt yok.' : errText(e); }
    let d; try { d = JSON.parse(unb64(r.content)); } catch (e) { return 'Kayıt okunamadı.'; }
    ['stats', 'stars', 'days', 'exams', 'plan'].forEach(k => { if (d[k] != null) S[k] = d[k]; });
    cfg.sha = r.sha; saveCfg(); BS.save();
    return '';
  }

  /* ---------- Yeni sürüm kontrolü (günde bir) ---------- */
  async function surumBak() { // yalnız içerik güncellemesi olmayan eski kabuk için; yenisinde bunu Android yapar
    if (icerikDurum()) return;
    if (!AND || Date.now() - cfg.surumKontrol < 20 * 3600e3) return;
    cfg.surumKontrol = Date.now(); saveCfg();
    try {
      const res = await fetch(`https://api.github.com/repos/${APP_DEPO}/releases/latest`, { cache: 'no-store' });
      if (!res.ok) return;
      const js = await res.json(), son = String(js.tag_name || '').replace(/^v/, '');
      cfg.yeniSurum = son && son !== surum() && +son.split('.').pop() > +surum().split('.').pop() ? son : '';
      saveCfg(); render();
    } catch (e) { }
  }
  const APK_URL = `https://github.com/${APP_DEPO}/releases/latest/download/bilsem-kampi.apk`;

  /* ---------- Veli köşesindeki durum kutusu ---------- */
  const $ = s => document.querySelector(s);
  function zaman(ms) {
    if (!ms) return 'henüz yok';
    const d = new Date(ms), now = new Date();
    const gun = d.toDateString() === now.toDateString() ? 'bugün' : `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
    return `${gun} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  function render() {
    const box = $('#syncState'); if (!box) return;
    const bekl = out.length + (draft && draft.sorular.length ? 1 : 0);
    box.innerHTML = cfg.token
      ? `<b class="${cfg.hata ? 'warn' : 'okc'}">${cfg.hata ? 'Gönderilemedi' : 'Bağlı'}</b> · depo: ${BS.esc(cfg.repo)} · son gönderim: ${zaman(cfg.son)} · bekleyen: ${bekl}${cfg.hata ? `<br><small>${BS.esc(cfg.hata)}</small>` : ''}`
      : `<b class="warn">Eşleştirilmedi.</b> Sonuçlar yalnız bu cihazda duruyor (bekleyen: ${bekl}). Mac'te "Tableti eşleştir" ile çıkan kodu okutun.`;
    $('#syncPair').hidden = !!cfg.token; $('#syncOn').hidden = !cfg.token;
    $('#syncScan').hidden = !(AND && AND.qrTara);
    const v = $('#verState'), id = icerikDurum();
    if (v && id) {
      let t = `Uygulama ${BS.esc(surum())} · içerik ${BS.esc(ICERIK)}. `;
      if (id.apk) t += `<a href="${APK_URL}" id="apkLink"><b>Yeni uygulama sürümü var: indir</b></a> (bu bir kez elle kurulur; ilerleme silinmez).`;
      else if (id.hazir) t += `<b>Yeni içerik (${+id.hazir}) indi.</b> Uygulama bir dahaki açılışta kendisi geçer.`;
      else if (id.calisiyor) t += 'Güncelleme denetleniyor...';
      else t += 'Sorular, sesler ve düzeltmeler internete bağlanınca kendiliğinden iner.';
      v.innerHTML = t + `<br>Son denetim: ${zaman(id.kontrol)}${id.hata ? ' · ' + BS.esc(id.hata) : ''}`;
    } else if (v) v.innerHTML = AND ? `Uygulama sürümü ${BS.esc(surum())}.` + (cfg.yeniSurum ? ` <a href="${APK_URL}" id="apkLink"><b>Yeni sürüm var (${BS.esc(cfg.yeniSurum)}): indir</b></a>` : '') : `Tarayıcı sürümü, içerik ${BS.esc(ICERIK)} (her açılışta güncel).`;
    const ib = $('#icerikBtn');
    if (ib) {
      ib.hidden = !id;
      $('#icerikUygula').hidden = !(id && id.hazir && !id.apk);
      $('#icerikDenetle').disabled = !!(id && id.calisiyor);
    }
    const al = $('#apkLink'); if (al && AND && AND.ac) al.onclick = e => { e.preventDefault(); AND.ac(APK_URL); };
  }
  function msg(t) { const m = $('#syncMsg'); if (m) m.textContent = t; }
  function wire() {
    if (!$('#syncState')) return;
    if ($('#icerikBtn')) {
      $('#icerikDenetle').onclick = () => { AND.icerikDenetle(); setTimeout(render, 300); };
      $('#icerikUygula').onclick = () => AND.icerikUygula();
    }
    $('#syncNow').onclick = async () => { msg('Gönderiliyor...'); await dene(true); msg(cfg.hata ? '' : 'Gönderildi.'); };
    $('#syncScan').onclick = () => { msg('Kamera açılıyor...'); AND.qrTara(); };
    $('#syncPaste').onclick = async () => {
      const v = $('#syncCode').value; msg('Deneniyor...');
      const e = await esles(v); $('#syncCode').value = '';
      msg(e ? 'Olmadı: ' + e : 'Eşleşti. Sonuçlar artık Mac\'e gidecek.');
    };
    $('#syncOff').onclick = () => { birak(); msg('Bağlantı kaldırıldı. Sonuçlar bu cihazda birikmeye devam eder.'); };
    $('#syncRestore').onclick = async () => {
      if (!$('#syncRestore').dataset.sure) { $('#syncRestore').dataset.sure = 1; $('#syncRestore').textContent = 'Eminim, depodakini yükle'; msg('Bu cihazdaki ilerleme, depodaki son kayıtla değiştirilecek.'); return; }
      delete $('#syncRestore').dataset.sure; $('#syncRestore').textContent = 'Depodan geri yükle';
      msg('Yükleniyor...'); const e = await geriYukle(); msg(e ? 'Olmadı: ' + e : 'Geri yüklendi.');
    };
    render();
  }
  window.__icerik = () => render();
  window.__qrSonuc = async txt => {
    if (!txt) return msg('Kod okunamadı. Kodu yapıştırarak da eşleştirebilirsiniz.');
    msg('Deneniyor...'); const e = await esles(txt); msg(e ? 'Olmadı: ' + e : 'Eşleşti. Sonuçlar artık Mac\'e gidecek.');
  };

  /* ---------- Tetikleyiciler ---------- */
  if (draft && draft.sorular.length) kapat(true); else draft = null; // önceki açılışta yarım kalan oturum
  window.addEventListener('online', () => dene(true));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) dene(); });
  setInterval(() => dene(), 10 * 60000);
  setTimeout(() => { dene(true); surumBak(); }, 3000);
  window.__agGeldi = () => dene(true); // Android: ağ bağlantısı geldi

  return { basla, cevap, kapat, resim, dene, esles, birak, geriYukle, wire, render, cfg, parse, get bekleyen() { return out.length; } };
})();
