/* bireysel.js — Müzik bireysel değerlendirme (jüri) provası.
   Resmî görev sırası (MEB örnek uygulama videosu 2022/2024): tek ses ×4, aynı anda iki ses ×4, aynı anda üç ses ×2,
   ezgi tekrarı ×3 (piyano ve bağlama), ritim tekrarı ×2, "Yaşasın Okulumuz" verilen sesten iki farklı tonda,
   farklı olanı bul (3 ezgi + 1 ritim). Sesler hoparlörden ~1,5 m uzaktan dinletilir, çocuk "na/la" ile söyler,
   ritmi kalemle masaya vurur. Mikrofon varsa uygulama perdeyi ölçer; yoksa değerlendirmeyi veli yapar. */
'use strict';
{
  const { makeMelody, makeRhythm, playRhythm, rhythmPic, SPK } = BS.mz;
  const A = BS.audio;

  /* ---------- Perde analizi ---------- */
  const median = a => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
  /** Kare dizisinden kararlı nota bölütleri çıkarır: [{t0, t1, m}] */
  function segments(frames) {
    const sm = frames.map((f, i) => {
      if (f.m == null) return { t: f.t, m: null };
      const w = frames.slice(Math.max(0, i - 2), i + 3).map(x => x.m).filter(x => x != null);
      return { t: f.t, m: w.length >= 3 ? median(w) : null };
    });
    const segs = []; let c = null;
    const push = x => { if (x.last - x.t0 >= 0.18) segs.push({ t0: x.t0, t1: x.last, m: median(x.ms) }); };
    for (const f of sm) {
      if (f.m == null) { if (c && f.t - c.last > 0.09) { push(c); c = null; } continue; }
      if (c && Math.abs(f.m - median(c.ms.slice(-12))) < 0.8) { c.ms.push(f.m); c.last = f.t; }
      else { if (c) push(c); c = { t0: f.t, last: f.t, ms: [f.m] }; }
    }
    if (c) push(c);
    return segs;
  }
  /** Oktav farkını (çocuk bir oktav aşağı/yukarı söyleyebilir) en iyi kapatan kaydırma */
  function octaveFit(sung, target) {
    let best = 0, err = 1e9;
    for (const o of [-24, -12, 0, 12, 24]) {
      const e = sung.reduce((a, s) => a + Math.min(...target.map(t => Math.abs(s + o - t))), 0);
      if (e < err) { err = e; best = o; }
    }
    return best;
  }
  /** Sıralı eşleme (düzenleme uzaklığı): eşleşen nota sayısı */
  function alignCount(S, T, tol = 0.75) {
    const n = S.length, m = T.length, D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
      const hit = Math.abs(S[i - 1] - T[j - 1]) <= tol ? 1 : 0;
      D[i][j] = Math.max(D[i - 1][j], D[i][j - 1], D[i - 1][j - 1] + hit);
    }
    return D[n][m];
  }

  /* ---------- Ortak görev arayüzü ---------- */
  const KEYS = [60, 62, 64, 65, 67, 69, 71, 72, 74];
  /** Küçük piyano klavyesi: hedef notalar işaretli (sonuçta gösterilir) */
  function keyboard(targets) {
    const lo = 55, hi = 79, white = [];
    for (let m = lo; m <= hi; m++) if (![1, 3, 6, 8, 10].includes(m % 12)) white.push(m);
    const W = 28, body = white.map((m, i) => `<rect x="${i * W}" y="0" width="${W - 2}" height="90" rx="4" fill="${targets.includes(m) ? '#ffc43d' : '#fff'}" stroke="#9aa0a6"/>` +
      (m % 12 === 0 ? `<text x="${i * W + 13}" y="82" font-size="11" text-anchor="middle" fill="#4a6283">Do</text>` : '')).join('') +
      white.map((m, i) => [1, 3, 6, 8, 10].includes((m + 1) % 12) && m + 1 <= hi ? `<rect x="${i * W + 18}" y="0" width="18" height="56" rx="3" fill="${targets.includes(m + 1) ? '#ff9f1c' : '#1d1d1f'}"/>` : '').join('');
    return BS.svg(white.length * W, 92, body, 'kb');
  }

  /* Koçluk cümleleri sabit tutulur: doğal sesle önceden kaydedilir (araclar/liste_sec.py SABIT listesinde). */
  const KOC = {
    duyamadim: 'Sesini duyamadım. Biraz daha yüksek sesle, tableti yakına alarak dene.',
    ince: 'Biraz daha "ince" söyle. Bir daha dinle.',
    kalin: 'Biraz daha "kalın" söyle. Bir daha dinle.',
    yakinInce: 'Çok yaklaştın! Biraz daha "ince" söyle. Bir daha dinle.',
    yakinKalin: 'Çok yaklaştın! Biraz daha "kalın" söyle. Bir daha dinle.',
    basInce: 'Biraz daha "ince" başla. Sesi bir daha dinle.',
    basKalin: 'Biraz daha "kalın" başla. Sesi bir daha dinle.',
    kalinYok: '"Kalın" sesi bulamadın. Bir daha dinle.',
    inceYok: '"İnce" sesi bulamadın. Bir daha dinle.',
    ortaYok: '"Ortadaki" sesi bulamadın. Bir daha dinle.',
    sesYok: 'Sesleri tam bulamadın. Bir daha dinle.',
    ezgiYok: 'Ezginin bazı seslerini bulamadın. Bir daha dinle.',
    ipucu: 'Bulamadığın ses bu. İyi dinle.',
    bitti1: 'Bu sefer tam bulamadık. Doğru ses klavyede sarı renkte.',
    bittiN: 'Bu sefer tam bulamadık. Doğru sesler klavyede sarı renkte.',
    sarkiOk: 'Şarkıya doğru sesten başladın!',
    tamIlk: 'Tam isabet! Sesi doğru söyledin.',
    tamSonra: 'Şimdi buldun! Tam isabet.'
  };
  const DENEME = 3; // bir görevde en çok kaç kez söyler (koçlukla)
  const bekle = ms => new Promise(r => setTimeout(r, ms));
  const fark = d => Math.abs(d) <= 0.6 ? 'tam' : `${Math.abs(d).toFixed(1).replace('.', ',')} yarım ses ${d < 0 ? 'kalın' : 'ince'}`;

  /** Şarkı söyleme görevi: uyaranı çalar, mikrofonla dinler, değerlendirir. Yanlışsa yönünü söyleyip
      ("biraz daha ince/kalın") uyaranı yeniden çalar ve yeniden dinler (en çok DENEME kez).
      Mikrofon açılamazsa nedenini söyler, izin düğmesi ve veli değerlendirmesi sunar.
      o = {targets:[midi], mode:'tek'|'kume'|'ezgi'|'sarki', play:(A)=>Promise, maxSec} */
  function singTask(o) {
    return async (box, api) => {
      box.innerHTML = `<div class="sing">
        <div class="row"><div class="spk" data-k="s">${SPK}<span>Dinle</span></div></div>
        <div class="tracewrap"><canvas class="trace" height="200"></canvas><div class="okyon" hidden></div><div class="mikrozet" hidden>🎤</div></div>
        <p class="sstat">Önce dikkatle dinle…</p>
        <div class="btnrow sbtns"></div>
        <div class="skb"></div>
      </div>`;
      const T = o.targets;
      const cv = box.querySelector('.trace'), st = box.querySelector('.sstat'), btns = box.querySelector('.sbtns');
      const okyon = box.querySelector('.okyon'), mikrozet = box.querySelector('.mikrozet');
      const W = cv.width = Math.min(box.clientWidth || 800, 900) * 2, H = cv.height = 400;
      cv.style.width = W / 2 + 'px'; cv.style.height = H / 2 + 'px';
      const g = cv.getContext('2d');
      const lo = Math.min(...T) - 6, hi = Math.max(...T) + 6;
      const fold = m => { while (m < lo - 1) m += 12; while (m > hi + 1) m -= 12; return m; };
      const y = m => H - 20 - (Math.max(lo, Math.min(hi, m)) - lo) * (H - 40) / (hi - lo);
      let frames = [], t0 = 0, done = false, deneme = 0, sessiz = 0, kayitNo = 0, son = null;
      const gecmis = [];
      const alive = () => !done && box.isConnected;

      function draw() {
        g.clearRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
        T.forEach(m => { g.fillStyle = '#ffe9a8'; g.fillRect(0, y(m) - 10, W, 20); g.fillStyle = '#8a6a00'; g.font = 'bold 22px Nunito, sans-serif'; g.fillText(A.name(m), 8, y(m) + 8); });
        const span = Math.max(o.maxSec, 3);
        frames.forEach(f => { if (f.m == null) return; const fm = fold(f.m), ok = T.some(t => Math.abs(fm - t) < 0.6); g.fillStyle = ok ? '#2b9348' : '#fb8500'; g.beginPath(); g.arc(60 + (f.t / span) * (W - 80), y(fm), 6, 0, 7); g.fill(); });
        // Yanlış tek seste: söylenen yerden hedefe büyük ok
        if (son && !son.ok && son.from != null) {
          const x = Math.round(W * 0.6), y1 = y(son.from), y2 = y(T[0]), yon = y2 < y1 ? -1 : 1;
          g.strokeStyle = '#e85d04'; g.fillStyle = '#e85d04'; g.lineWidth = 10; g.lineCap = 'round';
          g.beginPath(); g.moveTo(x, y1); g.lineTo(x, y2 - yon * 18); g.stroke();
          g.beginPath(); g.moveTo(x - 24, y2 - yon * 26); g.lineTo(x + 24, y2 - yon * 26); g.lineTo(x, y2 + yon * 6); g.closePath(); g.fill();
          g.beginPath(); g.arc(x, y1, 12, 0, 7); g.fill();
        }
      }
      draw();
      const mark = k => box.querySelectorAll('[data-k]').forEach(el => el.classList.toggle('on', String(el.dataset.k) === String(k)));
      async function stim() { mark('s'); await o.play(A); mark(null); }
      function yonGoster(v) {
        okyon.hidden = !v || v.ok || !v.yon;
        if (!okyon.hidden) { okyon.className = 'okyon ' + (v.yon > 0 ? 'yukari' : 'asagi'); okyon.innerHTML = v.yon > 0 ? '⬆<b>ince</b>' : '<b>kalın</b>⬇'; }
      }
      function finish(ok, note) {
        if (done) return; done = true;
        A.micStop(); mikrozet.hidden = true; BS.yazi.goster(st, note);
        box.querySelector('.skb').innerHTML = keyboard(T) + `<p class="small">Çalınan ses${T.length > 1 ? 'ler' : ''}: ${T.map(A.name).join(', ')}</p>`;
        btns.innerHTML = '';
        api.done({ ok, note, veli: gecmis.join(' · ') });
      }
      async function soyle(metin) { BS.yazi.goster(st, metin); await A.say(metin, { el: st }); }

      /** Söylenen notaları hedefle karşılaştırır: {ok, koc, yon, from, eksik, veli} */
      function degerlendir(segs) {
        const S = segs.map(s => s.m), off = octaveFit(S, T), Sf = S.map(s => s + off);
        if (o.mode === 'tek' || o.mode === 'sarki') {
          const t = T[0], s = o.mode === 'tek' ? Sf.reduce((a, x) => Math.abs(x - t) < Math.abs(a - t) ? x : a, Sf[0]) : Sf[0], d = s - t;
          const ok = Math.abs(d) <= (o.mode === 'tek' ? 0.6 : 0.8);
          const koc = o.mode === 'sarki' ? (d < 0 ? KOC.basInce : KOC.basKalin)
            : Math.abs(d) <= 1.3 ? (d < 0 ? KOC.yakinInce : KOC.yakinKalin) : (d < 0 ? KOC.ince : KOC.kalin);
          return { ok, koc, yon: ok ? 0 : d < 0 ? 1 : -1, from: s, veli: `hedef ${A.name(t)}, söylediği ${fark(d)}` };
        }
        if (o.mode === 'kume') {
          const hit = T.map(t => Sf.some(s => Math.abs(s - t) <= 0.75)), eksik = T.filter((t, i) => !hit[i]);
          const i = eksik.length === 1 ? T.indexOf(eksik[0]) : -1;
          const koc = i === 0 ? KOC.kalinYok : i === T.length - 1 ? KOC.inceYok : i > 0 ? KOC.ortaYok : KOC.sesYok;
          return { ok: !eksik.length, koc, eksik, veli: `${T.length} sesten ${T.length - eksik.length} doğru (${T.map((t, k) => A.name(t) + (hit[k] ? '✓' : '✗')).join(' ')})` };
        }
        const c = alignCount(Sf, T);
        return { ok: c / T.length >= 0.75 && Sf.length <= T.length + 3, koc: KOC.ezgiYok, veli: `${T.length} sesten ${c} doğru` };
      }

      function micHata(e) {
        const ad = (e && e.name) || 'Hata', izin = /NotAllowed|Security|PermissionDenied/.test(ad), android = !!window.AndroidApp;
        let neden = 'Mikrofon açılamadı.';
        if (izin) neden = android ? 'Mikrofon izni kapalı. "Mikrofon iznini aç" düğmesine basın, İzinler bölümünden mikrofona izin verin, sonra geri dönün.'
          : 'Tarayıcı mikrofona izin vermedi. Adres çubuğundaki kilit simgesinden mikrofona izin verin. Claude içinden açıldıysa mikrofon çalışmaz; tabletteki uygulamayı kullanın.';
        else if (/NotFound|Overconstrained/.test(ad)) neden = 'Bu cihazda mikrofon bulunamadı.';
        else if (/NotReadable|Abort/.test(ad)) neden = 'Mikrofonu başka bir uygulama kullanıyor olabilir. Onu kapatıp tekrar deneyin.';
        gecmis.push(`mikrofon açılamadı (${ad})`);
        mikrozet.hidden = true;
        BS.yazi.goster(st, neden + ' Şimdilik çocuğunuz söylesin, siz değerlendirin.');
        btns.innerHTML = (izin && android && window.AndroidApp.uygulamaAyarlari ? '<button class="bigbtn alt" data-v="ayar">Mikrofon iznini aç</button>' : '') +
          '<button class="bigbtn alt" data-v="tekrar">Mikrofonu tekrar dene</button><button class="bigbtn" data-v="1">Doğru söyledi ✓</button><button class="bigbtn alt" data-v="0">Tam olmadı</button>';
        btns.querySelectorAll('button').forEach(b => b.onclick = () => {
          const v = b.dataset.v;
          if (v === 'ayar') { try { window.AndroidApp.uygulamaAyarlari(); } catch (x) { } return; }
          if (v === 'tekrar') return again();
          gecmis.push('veli değerlendirdi');
          finish(v === '1', v === '1' ? 'Veli değerlendirmesi: doğru.' : 'Veli değerlendirmesi: bir daha deneyelim.');
        });
      }
      function veliKarar(txt) {
        BS.yazi.goster(st, txt);
        btns.innerHTML = `<button class="bigbtn" data-v="1">Doğru söyledi ✓</button><button class="bigbtn alt" data-v="0">Tam olmadı</button>`;
        btns.querySelectorAll('button').forEach(b => b.onclick = () => { gecmis.push('veli değerlendirdi (mikrofon yok)'); finish(b.dataset.v === '1', b.dataset.v === '1' ? 'Veli değerlendirmesi: doğru.' : 'Veli değerlendirmesi: bir daha deneyelim.'); });
      }

      async function record() {
        if (!alive()) return;
        const no = ++kayitNo;
        btns.innerHTML = '<button class="bigbtn alt" id="sStop">Bitirdim</button>';
        BS.yazi.goster(st, o.mode === 'sarki' ? 'Şimdi şarkıyı bu sesten başlayarak söyle!' : o.mode === 'ezgi' ? 'Şimdi sen söyle: "na na"' : o.mode === 'kume' ? 'Şimdi sesleri tek tek söyle: "na", "na"' : 'Şimdi sen söyle: "naaa"');
        frames = []; t0 = performance.now(); son = null; yonGoster(null); draw();
        let voicedAt = 0, lastVoice = 0, stopped = false;
        const stop = () => { if (stopped || no !== kayitNo) return; stopped = true; A.micStop(); mikrozet.hidden = true; analyse(); };
        box.querySelector('#sStop').onclick = stop;
        try {
          await A.micStart((m, rms) => {
            if (no !== kayitNo || !box.isConnected) { A.micStop(); return; }
            const t = (performance.now() - t0) / 1000;
            frames.push({ t, m }); if (m != null) { if (!voicedAt) voicedAt = t; lastVoice = t; }
            draw();
            if (t > o.maxSec || (voicedAt && t - lastVoice > 1.4 && o.mode !== 'sarki')) stop();
          });
          mikrozet.hidden = false;
        } catch (e) { stopped = true; if (no === kayitNo) micHata(e); }
      }

      async function analyse() {
        if (!alive()) return;
        const segs = segments(frames).filter(s => s.t1 - s.t0 >= (o.mode === 'tek' ? 0.3 : 0.18));
        if (!segs.length) {
          sessiz++;
          btns.innerHTML = `<button class="bigbtn" id="sAgain">Tekrar dene</button><button class="bigbtn alt" id="sSkip">Geç</button>`;
          box.querySelector('#sAgain').onclick = again;
          box.querySelector('#sSkip').onclick = () => { gecmis.push('ses duyulmadı'); finish(false, 'Bir dahaki sefere daha yüksek sesle söyleyelim.'); };
          await soyle(KOC.duyamadim);
          return;
        }
        deneme++;
        const v = son = degerlendir(segs);
        gecmis.push(`${deneme}. deneme: ${v.veli}`);
        draw(); yonGoster(v);
        if (o.mode === 'sarki' && (v.ok || deneme >= DENEME)) return sarkiSonu(v);
        if (v.ok) return finish(true, deneme === 1 ? KOC.tamIlk : KOC.tamSonra);
        if (deneme >= DENEME) {
          return finish(false, T.length > 1 ? KOC.bittiN : KOC.bitti1);
        }
        // Koçluk: yönü söyle, uyaranı yeniden çal, yeniden dinle
        btns.innerHTML = `<button class="bigbtn alt" id="sSkip">Geç</button>`;
        box.querySelector('#sSkip').onclick = () => { A.hush(); finish(false, T.length > 1 ? KOC.bittiN : KOC.bitti1); };
        await soyle(v.koc);
        if (!alive()) return;
        if (deneme === DENEME - 1 && v.eksik && v.eksik.length && v.eksik.length < T.length) {
          await soyle(KOC.ipucu);
          if (!alive()) return;
          mark('s'); await A.melody(v.eksik, 1.1); mark(null);
          await bekle(400);
        }
        if (!alive()) return;
        await stim(); await bekle(250);
        if (alive()) record();
      }

      function sarkiSonu(v) {
        const msg = (v.ok ? KOC.sarkiOk : 'Başlangıç sesi tam olmadı.') + ' Şarkının geri kalanını siz dinleyerek değerlendirin.';
        BS.yazi.goster(st, msg);
        if (v.ok) A.say(KOC.sarkiOk);
        btns.innerHTML = `<button class="bigbtn" data-v="1">Tonu korudu ✓</button><button class="bigbtn alt" data-v="0">Kaydı</button><button class="bigbtn alt" data-v="r">Bir daha</button>`;
        btns.querySelectorAll('button').forEach(b => b.onclick = () => {
          if (b.dataset.v === 'r') { deneme = 0; return again(); }
          gecmis.push(b.dataset.v === '1' ? 'veli: tonu korudu' : 'veli: ton kaydı');
          finish(b.dataset.v === '1' && v.ok, v.ok ? KOC.sarkiOk : 'Şarkıya verilen sesten başlamayı bir daha deneyelim.');
        });
      }
      async function again() {
        if (!alive()) return;
        kayitNo++; A.micStop(); mikrozet.hidden = true; btns.innerHTML = ''; son = null; yonGoster(null); draw();
        BS.yazi.goster(st, 'Tekrar dinle…'); await stim(); await bekle(300);
        if (!alive()) return;
        if (A.micAvailable()) record(); else veliKarar('Şimdi söyle. Sonra veli değerlendirsin.');
      }
      box.querySelector('[data-k="s"]').onclick = () => { if (alive()) again(); };
      await bekle(200);
      await stim();
      await bekle(250);
      if (!alive()) return;
      if (A.micAvailable()) record(); else veliKarar('Şimdi söyle. Bu ortamda mikrofon kapalı; doğru söyleyip söylemediğini veli işaretlesin.');
    };
  }

  /* ---------- Ritim vurma görevi ---------- */
  function tapTask(durs, tempo) {
    return async (box, api) => {
      const T = durs.slice(0, -1).map(d => d * tempo), need = durs.length;
      box.innerHTML = `<div class="tapz"><div class="row"><div class="spk" data-k="s">${SPK}<span>Dinle</span></div></div>
        <button class="pad" id="tPad" disabled>Dinle…</button>
        <p class="sstat" id="tSt">Önce ritmi dinle. Sonra turuncu davula aynı ritimle vur.</p>
        <div id="tCmp"></div><div class="btnrow" id="tBtns"></div></div>`;
      const pad = box.querySelector('#tPad'), st = box.querySelector('#tSt');
      let taps = [], timer = 0, done = false;
      const mark = k => box.querySelectorAll('[data-k]').forEach(el => el.classList.toggle('on', String(el.dataset.k) === String(k)));
      async function stim() { pad.disabled = true; pad.textContent = 'Dinle…'; mark('s'); await playRhythm(A, durs, tempo); mark(null); pad.disabled = false; pad.textContent = 'Vur!'; taps = []; }
      const hitPad = e => {
        e.preventDefault(); if (pad.disabled || done) return;
        taps.push(performance.now()); A.hit('tahta', A.ensure().currentTime + 0.005, .8);
        pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 90);
        clearTimeout(timer);
        if (taps.length >= need) timer = setTimeout(evaluate, 450); else timer = setTimeout(evaluate, 2200);
      };
      pad.addEventListener('pointerdown', hitPad);
      function evaluate() {
        if (!taps.length) return;
        pad.disabled = true; pad.textContent = '✓';
        const U = taps.slice(1).map((t, i) => (t - taps[i]) / 1000);
        let ok = false, msg;
        if (taps.length !== need) msg = `Ritimde ${need} vuruş vardı, sen ${taps.length} vuruş yaptın.`;
        else {
          const sT = T.reduce((a, b) => a + b, 0), sU = U.reduce((a, b) => a + b, 0);
          const errs = T.map((t, i) => Math.abs(U[i] / sU - t / sT) / (t / sT));
          const mean = errs.reduce((a, b) => a + b, 0) / errs.length, max = Math.max(...errs);
          ok = mean < 0.28 && max < 0.5;
          const speed = sU / sT;
          msg = ok ? 'Harika, ritmi doğru vurdun!' + (speed > 1.5 ? ' Biraz yavaş vurdun, hızı da aynı tutmaya çalış.' : speed < 0.66 ? ' Biraz hızlı vurdun.' : '') : 'Vuruş sayısı doğru ama uzun ve kısa vuruşların yeri tam tutmadı.';
        }
        const sU0 = U.reduce((a, b) => a + b, 0), sT0 = T.reduce((a, b) => a + b, 0);
        // Kullanıcının aralıklarını ritmin toplam süresine ölçekle (vuruş birimi), son nota ritimdeki gibi
        const ud = taps.length > 1 ? U.map(u => u * sT0 / sU0 / tempo).concat([durs[durs.length - 1]]) : [1];
        box.querySelector('#tCmp').innerHTML = `<div class="cmp"><span>Ritim</span>${rhythmPic(durs, 320, 44)}<span>Sen</span>${rhythmPic(ud, 320, 44)}</div>`;
        BS.yazi.goster(st, msg);
        const bb = box.querySelector('#tBtns');
        bb.innerHTML = '<button class="bigbtn" id="tOk">Tamam</button><button class="bigbtn alt" id="tAgain">Bir daha dene</button>';
        box.querySelector('#tOk').onclick = () => { done = true; bb.innerHTML = ''; api.done({ ok, note: msg }); };
        box.querySelector('#tAgain').onclick = () => { bb.innerHTML = ''; box.querySelector('#tCmp').innerHTML = ''; BS.yazi.goster(st, 'Tekrar dinle…'); stim(); };
      }
      box.querySelector('[data-k="s"]').onclick = () => { if (!done && !taps.length) stim(); };
      await A.wait(200); await stim();
    };
  }

  /* ---------- Görevler ---------- */
  const RANGE = { 1: [62, 69], 2: [60, 71], 3: [59, 74] };
  BS.register({
    id: 'j-tek-ses', area: 'bireysel', group: 'Jüri görevleri (resmî sırayla)', title: '1. Tek sesi söyle', short: 'Duyduğun sesi "na" diye söyle (jüride 4 kez)', noExam: true,
    make(level, R) {
      const m = R.int(...RANGE[level]);
      return {
        kind: 'task', waitSay: true, say: 'Bir ses duyacaksın. Sonra o sesi "na" diye söyle.', explain: 'Sesi dinlerken içinden mırıldanmak, sonra rahatça söylemek işe yarar.',
        render: singTask({ targets: [m], mode: 'tek', maxSec: 6, play: A => A.melody([m], 1.6) })
      };
    }
  });
  const DY = { 1: [5, 7, 9], 2: [3, 4, 8, 9], 3: [2, 6, 10, 11] };
  BS.register({
    id: 'j-iki-ses', area: 'bireysel', group: 'Jüri görevleri (resmî sırayla)', title: '2. İki sesi söyle', short: 'Aynı anda çalan iki sesi tek tek söyle (jüride 4 kez)', noExam: true,
    make(level, R) {
      const iv = R.pick(DY[level]), lo = R.int(60, 72 - iv), t = [lo, lo + iv];
      return {
        kind: 'task', waitSay: true, say: 'İki ses aynı anda çalacak. Sonra o iki sesi tek tek söyle. Önce kalın olanı, sonra ince olanı.', explain: 'Önce kalın sesi bul, sonra inceye çık.',
        render: singTask({ targets: t, mode: 'kume', maxSec: 9, play: A => A.play([{ t: 0, m: t, d: 2.2 }]) })
      };
    }
  });
  BS.register({
    id: 'j-uc-ses', area: 'bireysel', group: 'Jüri görevleri (resmî sırayla)', title: '3. Üç sesi söyle', short: 'Aynı anda çalan üç sesi tek tek söyle (jüride 2 kez)', noExam: true,
    make(level, R) {
      const shp = level === 1 ? [0, 4, 7] : R.pick([[0, 4, 7], [0, 3, 7], [0, 5, 9], [0, 4, 9]]), lo = R.int(60, 65), t = shp.map(x => lo + x);
      return {
        kind: 'task', waitSay: true, say: 'Üç ses aynı anda çalacak. Sonra o üç sesi tek tek söyle. Kalından inceye doğru.', explain: 'Ortadaki sesi atlamamaya dikkat et.',
        render: singTask({ targets: t, mode: 'kume', maxSec: 11, play: A => A.play([{ t: 0, m: t, d: 2.6 }]) })
      };
    }
  });
  BS.register({
    id: 'j-ezgi', area: 'bireysel', group: 'Jüri görevleri (resmî sırayla)', title: '4. Ezgiyi tekrarla', short: 'Kısa ezgiyi dinle, aynen söyle (jüride 3 ezgi)', noExam: true,
    make(level, R) {
      const n = level === 1 ? 4 : level === 2 ? 6 : 8, tim = R.chance(.33) ? 'baglama' : 'piyano';
      const mel = makeMelody(R, n, 0, level > 1).map(m => Math.min(74, Math.max(60, m)));
      const durs = level === 1 ? mel.map(() => .6) : mel.map((_, i) => i === n - 1 ? 1 : R.pick([.5, .5, .25, .75]));
      let t = 0; const ev = mel.map((m, i) => { const e = { t, m, d: durs[i] * .95, tim }; t += durs[i]; return e; });
      return {
        kind: 'task', waitSay: true, say: `Bir ezgi dinleyeceksin${tim === 'baglama' ? '. Bu kez bağlama çalacak' : ''}. Sonra ezgiyi "na na" diye aynen söyle.`, explain: 'Ezgiyi yarıda bırakma; hatırladığın kadarını sonuna kadar söyle.',
        render: singTask({ targets: mel, mode: 'ezgi', maxSec: 4 + n * 1.2, play: A => A.play(ev) })
      };
    }
  });
  BS.register({
    id: 'j-ritim', area: 'bireysel', group: 'Jüri görevleri (resmî sırayla)', title: '5. Ritmi tekrarla', short: 'Ritmi dinle, davula aynen vur (jüride 2 ritim)', noExam: true,
    make(level, R) {
      const d = makeRhythm(R, level), tempo = level === 3 ? .27 : .32;
      return {
        kind: 'task', say: 'Bir ritim dinleyeceksin. Sonra aynı ritmi turuncu davula vur. Jüride bunu kalemle masaya vuracaksın.', explain: 'Vuruşları say ve uzun-kısa sırasını aklında tut.',
        render: tapTask(d, tempo)
      };
    }
  });
  BS.register({
    id: 'j-sarki', area: 'bireysel', group: 'Jüri görevleri (resmî sırayla)', title: '6. Şarkıyı verilen sesten söyle', short: '"Yaşasın Okulumuz"u farklı seslerden başlat', noExam: true,
    make(level, R) {
      const m = R.pick(level === 1 ? [62, 64, 65] : [60, 62, 64, 65, 67, 69]);
      return {
        kind: 'task', waitSay: true, say: 'Sana bir ses vereceğim. "Yaşasın Okulumuz" şarkısını bu sesten başlayarak söyle.', text: 'Verilen sesten başlayarak "Yaşasın Okulumuz" şarkısını söyle.',
        explain: 'Jüri şarkıyı iki farklı sesten başlatmanı ister. Önemli olan başlangıç sesini yakalamak ve şarkı boyunca sesi kaydırmamak.',
        render: singTask({ targets: [m], mode: 'sarki', maxSec: 25, play: A => A.melody([m, m], .9) })
      };
    }
  });

  /* Isınma: jüri öncesi ses açma oyunları */
  BS.register({
    id: 'j-isinma', area: 'bireysel', group: 'Isınma', title: 'Merdiven şarkısı', short: 'Do-re-mi basamaklarını birlikte söyle', noExam: true,
    make(level, R) {
      const start = R.pick([60, 62]), up = [0, 2, 4, 5, 7].slice(0, level + 2).map(x => start + x);
      const mel = up.concat(up.slice(0, -1).reverse());
      return {
        kind: 'task', waitSay: true, say: 'Basamakları çıkıp ineceğiz. Önce dinle, sonra "la la" diye sen söyle.', explain: 'Isınma sesini açar; jüriden önce yapmak iyi gelir.',
        render: singTask({ targets: mel, mode: 'ezgi', maxSec: 4 + mel.length * 1.1, play: A => A.melody(mel, .55) })
      };
    }
  });

  /** Jüri provası tam tur listesi (app.js kullanır) */
  BS.juriTur = ['j-tek-ses', 'j-tek-ses', 'j-tek-ses', 'j-tek-ses', 'j-iki-ses', 'j-iki-ses', 'j-iki-ses', 'j-iki-ses', 'j-uc-ses', 'j-uc-ses',
    'j-ezgi', 'j-ezgi', 'j-ezgi', 'j-ritim', 'j-ritim', 'j-sarki', 'j-sarki', 'farkli-ezgi', 'farkli-ezgi', 'farkli-ezgi', 'farkli-ritim'];
}
