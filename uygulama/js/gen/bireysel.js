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

  /** Şarkı söyleme görevi: stimulus çalar, mikrofonla dinler, değerlendirir.
      o = {targets:[midi], mode:'tek'|'kume'|'ezgi'|'sarki', play:(A)=>Promise, maxSec, praise} */
  function singTask(o) {
    return async (box, api) => {
      box.innerHTML = `<div class="sing">
        <div class="row"><div class="spk" data-k="s">${SPK}<span>Dinle</span></div></div>
        <canvas class="trace" height="200"></canvas>
        <p class="sstat">Önce dikkatle dinle…</p>
        <div class="btnrow sbtns"></div>
        <div class="skb"></div>
      </div>`;
      const cv = box.querySelector('.trace'), st = box.querySelector('.sstat'), btns = box.querySelector('.sbtns');
      const W = cv.width = Math.min(box.clientWidth || 800, 900) * 2, H = cv.height = 400;
      cv.style.width = W / 2 + 'px'; cv.style.height = H / 2 + 'px';
      const g = cv.getContext('2d');
      const lo = Math.min(...o.targets) - 6, hi = Math.max(...o.targets) + 6;
      const fold = m => { while (m < lo - 1) m += 12; while (m > hi + 1) m -= 12; return m; };
      const y = m => H - 20 - (Math.max(lo, Math.min(hi, m)) - lo) * (H - 40) / (hi - lo);
      let frames = [], t0 = 0, done = false;
      function draw() {
        g.clearRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
        o.targets.forEach(m => { g.fillStyle = '#ffe9a8'; g.fillRect(0, y(m) - 10, W, 20); g.fillStyle = '#8a6a00'; g.font = 'bold 22px Nunito, sans-serif'; g.fillText(A.name(m), 8, y(m) + 8); });
        const span = Math.max(o.maxSec, 3);
        frames.forEach(f => { if (f.m == null) return; const fm = fold(f.m), ok = o.targets.some(t => Math.abs(fm - t) < 0.6); g.fillStyle = ok ? '#2b9348' : '#fb8500'; g.beginPath(); g.arc(60 + (f.t / span) * (W - 80), y(fm), 6, 0, 7); g.fill(); });
      }
      draw();
      const mark = k => box.querySelectorAll('[data-k]').forEach(el => el.classList.toggle('on', String(el.dataset.k) === String(k)));
      async function stim() { mark('s'); await o.play(A); mark(null); }
      const judge = (txt) => {
        btns.innerHTML = `<button class="bigbtn" data-v="1">Doğru söyledi ✓</button><button class="bigbtn alt" data-v="0">Tam olmadı</button>`;
        BS.yazi.goster(st, txt);
        btns.querySelectorAll('button').forEach(b => b.onclick = () => finish(b.dataset.v === '1', b.dataset.v === '1' ? 'Veli değerlendirmesi: doğru.' : 'Veli değerlendirmesi: bir daha deneyelim.'));
      };
      function finish(ok, note) {
        if (done) return; done = true;
        box.querySelector('.skb').innerHTML = keyboard(o.targets) + `<p class="small">Çalınan ses${o.targets.length > 1 ? 'ler' : ''}: ${o.targets.map(A.name).join(', ')}</p>`;
        btns.innerHTML = '';
        api.done({ ok, note });
      }
      async function record() {
        btns.innerHTML = '<button class="bigbtn alt" id="sStop">Bitirdim</button>';
        BS.yazi.goster(st, o.mode === 'sarki' ? 'Şimdi şarkıyı bu sesten başlayarak söyle!' : 'Şimdi sen söyle: "naaa"');
        frames = []; t0 = performance.now();
        let voicedAt = 0, lastVoice = 0, stopped = false;
        const stop = () => { if (stopped) return; stopped = true; A.micStop(); analyse(); };
        box.querySelector('#sStop').onclick = stop;
        try {
          await A.micStart((m, rms) => {
            const t = (performance.now() - t0) / 1000;
            frames.push({ t, m }); if (m != null) { if (!voicedAt) voicedAt = t; lastVoice = t; }
            draw();
            if (t > o.maxSec || (voicedAt && t - lastVoice > 1.4 && o.mode !== 'sarki')) stop();
          });
        } catch (e) { stopped = true; judge('Mikrofon açılamadı. Çocuğunuz söylesin, siz değerlendirin.'); }
      }
      function analyse() {
        const segs = segments(frames).filter(s => s.t1 - s.t0 >= (o.mode === 'tek' ? 0.3 : 0.18));
        if (!segs.length) { BS.yazi.goster(st, 'Sesini duyamadım. Biraz daha yüksek sesle, tableti yakına alarak dene.'); return retry(); }
        const S = segs.map(s => s.m), off = octaveFit(S, o.targets), Sf = S.map(s => s + off);
        let ok = false, msg = '';
        if (o.mode === 'tek') {
          const best = Sf.reduce((a, s) => Math.abs(s - o.targets[0]) < Math.abs(a - o.targets[0]) ? s : a, Sf[0]), d = best - o.targets[0];
          ok = Math.abs(d) <= 0.6;
          msg = ok ? 'Tam isabet! Sesi doğru söyledin.' : Math.abs(d) <= 1.3 ? `Çok yaklaştın, biraz daha ${d < 0 ? 'ince' : 'kalın'} söylemelisin.` : `Söylediğin ses biraz daha ${d < 0 ? 'kalındı' : 'inceydi'}. Önce içinden mırıldanıp sesi bulmayı dene.`;
        } else if (o.mode === 'kume') {
          const hit = o.targets.filter(t => Sf.some(s => Math.abs(s - t) <= 0.75)).length;
          ok = hit === o.targets.length;
          const order = Sf.filter(s => o.targets.some(t => Math.abs(s - t) <= .75));
          const lowFirst = order.length > 1 && order[0] <= order[order.length - 1];
          msg = ok ? `Harika! ${o.targets.length} sesi de buldun.${lowFirst ? '' : ' İpucu: önce kalın sesi söylemek daha kolaydır.'}` : `${o.targets.length} sesten ${hit} tanesini doğru söyledin. Önce en kalın sesi bul, sonra yukarı çık.`;
        } else if (o.mode === 'ezgi') {
          const c = alignCount(Sf, o.targets);
          ok = c / o.targets.length >= 0.75 && Sf.length <= o.targets.length + 3;
          msg = ok ? `Süper! ${o.targets.length} sesten ${c} tanesini doğru söyledin.` : `${o.targets.length} sesten ${c} tanesi doğruydu. Ezgiyi yarıda bırakma, hatırladığın kadar sonuna kadar söyle.`;
        } else {
          const first = Sf[0], d = first - o.targets[0];
          ok = Math.abs(d) <= 0.8;
          msg = (ok ? 'Şarkıya doğru sesten başladın. ' : `Şarkıya verilen sesten biraz ${d < 0 ? 'kalın' : 'ince'} başladın. `) + 'Şarkının geri kalanını siz dinleyerek değerlendirin.';
          BS.yazi.goster(st, msg); draw();
          btns.innerHTML = `<button class="bigbtn" data-v="1">Tonu korudu ✓</button><button class="bigbtn alt" data-v="0">Kaydı</button><button class="bigbtn alt" data-v="r">Bir daha</button>`;
          btns.querySelectorAll('button').forEach(b => b.onclick = () => b.dataset.v === 'r' ? again() : finish(b.dataset.v === '1' && ok, msg));
          return;
        }
        BS.yazi.goster(st, msg); draw();
        btns.innerHTML = `<button class="bigbtn" id="sOk">Tamam</button><button class="bigbtn alt" id="sAgain">Bir daha dene</button>`;
        box.querySelector('#sOk').onclick = () => finish(ok, msg);
        box.querySelector('#sAgain').onclick = again;
      }
      function retry() { btns.innerHTML = `<button class="bigbtn" id="sAgain">Tekrar dene</button><button class="bigbtn alt" id="sSkip">Geç</button>`; box.querySelector('#sAgain').onclick = again; box.querySelector('#sSkip').onclick = () => finish(false, 'Bir dahaki sefere daha yüksek sesle söyleyelim.'); }
      async function again() { btns.innerHTML = ''; BS.yazi.goster(st, 'Tekrar dinle…'); await stim(); await A.wait(300); if (A.micAvailable()) record(); else judge('Şimdi söyle. Sonra veli değerlendirsin.'); }
      box.querySelector('[data-k="s"]').onclick = async () => { if (!done) { A.micStop(); await stim(); } };
      await A.wait(200);
      await stim();
      await A.wait(250);
      if (A.micAvailable()) record(); else judge('Şimdi söyle. Bu ortamda mikrofon kapalı; doğru söyleyip söylemediğini veli işaretlesin.');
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
