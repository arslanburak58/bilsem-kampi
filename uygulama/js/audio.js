/* audio.js — ses motoru: piyano/ksilofon/flüt/çan sentezi, vurmalı sesler, sıralayıcı,
   mikrofonla ses yüksekliği (perde) algılama ve Türkçe sesli yönerge (TTS). */
'use strict';
BS.audio = (() => {
  let ctx = null, master = null;
  const NOTA = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const name = m => NOTA[((Math.round(m) % 12) + 12) % 12];

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* eski Safari */ }
      newMaster();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function newMaster() {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = 0.8;
    master.connect(comp); comp.connect(ctx.destination);
  }
  /** Çalan her şeyi keser */
  function stop() {
    if (!ctx) return;
    const old = master;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    setTimeout(() => { try { old.disconnect(); } catch (e) { } }, 200);
    newMaster();
    timers.forEach(clearTimeout); timers = [];
  }
  let timers = [];

  /* Tını tanımları: [kısmi oran, genlik], zarf */
  const TIMBRE = {
    piyano: { parts: [[1, 1], [2, .55], [3, .3], [4, .18], [5, .1], [6, .06]], a: .004, decay: 1.1, sus: 0 },
    ksilofon: { parts: [[1, 1], [3.93, .35], [9.2, .08]], a: .002, decay: .35, sus: 0 },
    flut: { parts: [[1, 1], [2, .18], [3, .06]], a: .06, decay: 0, sus: 1, vib: 5 },
    can: { parts: [[1, 1], [2.76, .45], [5.4, .25], [8.9, .1]], a: .002, decay: 2.2, sus: 0 },
    org: { parts: [[1, 1], [2, .5], [4, .25], [8, .12]], a: .02, decay: 0, sus: 1 },
    keman: { parts: [[1, 1], [2, .7], [3, .5], [4, .35], [5, .25], [6, .18], [7, .12]], a: .09, decay: 0, sus: 1, vib: 5.5 }
  };

  /** Tek nota (ya da akor için dizi). t: başlama zamanı (ctx saniyesi), d: süre, opt: {tim, vol} */
  function note(m, t, d, opt = {}) {
    const c = ensure(); if (!c) return;
    if (Array.isArray(m)) { m.forEach(x => note(x, t, d, opt)); return; }
    if (opt.tim === 'baglama') return pluck(m, t, d, opt.vol ?? 1);
    const T = TIMBRE[opt.tim || 'piyano'], f = hz(m), vol = (opt.vol ?? 1) * 0.22;
    const g = c.createGain(); g.gain.value = 0; g.connect(master);
    const end = t + d + (T.sus ? 0.12 : T.decay * 0.9 + 0.25);
    // Zarf
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + T.a);
    if (T.sus) { g.gain.setValueAtTime(vol, t + d); g.gain.linearRampToValueAtTime(0, t + d + 0.1); }
    else { g.gain.setTargetAtTime(0, t + T.a, Math.min(T.decay, d + 0.3) / 3); g.gain.setTargetAtTime(0, t + d, 0.06); }
    let lfo = null;
    if (T.vib) { lfo = c.createOscillator(); lfo.frequency.value = T.vib; const lg = c.createGain(); lg.gain.value = f * 0.004; lfo.connect(lg); lfo._g = lg; lfo.start(t + 0.15); lfo.stop(end); }
    T.parts.forEach(([ratio, amp]) => {
      if (f * ratio > 12000) return;
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * ratio;
      if (lfo) lfo._g.connect(o.frequency);
      const pg = c.createGain(); pg.gain.value = amp / (1 + ratio * 0.15);
      // Üst kısmiler daha hızlı söner (piyano/çan gerçekçiliği)
      if (!T.sus && ratio > 1.5) { pg.gain.setValueAtTime(amp, t); pg.gain.setTargetAtTime(0, t, T.decay / (ratio * 1.2)); }
      o.connect(pg); pg.connect(g); o.start(t); o.stop(end);
    });
  }

  /** Telli çalgı (bağlama benzeri) — Karplus-Strong tel modeli, metal tel parlaklığı için hafif tını */
  const pluckCache = new Map();
  function pluck(m, t, d, vol) {
    const c = ctx, sr = c.sampleRate, f = hz(m), len = Math.ceil(sr * Math.max(1.2, d + 0.6));
    const k = m + '|' + len;
    let buf = pluckCache.get(k);
    if (!buf) {
      buf = c.createBuffer(1, len, sr);
      const y = buf.getChannelData(0), N = Math.round(sr / f);
      let seed = 1234567;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
      for (let i = 0; i < N; i++) y[i] = rnd() * 0.9;
      for (let i = N; i < len; i++) y[i] = 0.4985 * (y[i - N] + y[i - N + 1 < i ? i - N + 1 : i - N]) + 0.004 * (y[i - N] - (y[i - N - 1] || 0));
      pluckCache.set(k, buf);
    }
    const s = c.createBufferSource(); s.buffer = buf;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 90;
    const pk = c.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 2400; pk.gain.value = 5; pk.Q.value = 1.2;
    const g = c.createGain(); g.gain.setValueAtTime(0.55 * vol, t); g.gain.setTargetAtTime(0, t + d, 0.08);
    s.connect(hp); hp.connect(pk); pk.connect(g); g.connect(master);
    s.start(t); s.stop(t + d + 0.5);
  }

  /** Vurmalı ses: 'tahta' (wood block), 'alkis', 'davul', 'tik' (metronom) */
  function hit(kind, t, vol = 1) {
    const c = ensure(); if (!c) return;
    const g = c.createGain(); g.connect(master);
    if (kind === 'davul') {
      const o = c.createOscillator(); o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.18);
      g.gain.setValueAtTime(0.9 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      o.connect(g); o.start(t); o.stop(t + 0.35); return;
    }
    const len = kind === 'alkis' ? 0.16 : 0.07;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1);
    const n = c.createBufferSource(); n.buffer = buf;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = kind === 'alkis' ? 1300 : kind === 'tik' ? 3500 : 2200; bp.Q.value = kind === 'alkis' ? 0.9 : 4;
    n.connect(bp); bp.connect(g);
    if (kind === 'alkis') { // üç küçük patlama = el çırpma
      g.gain.setValueAtTime(0, t);
      [0, 0.012, 0.024].forEach(dt => { g.gain.setValueAtTime(0.9 * vol, t + dt); g.gain.setTargetAtTime(0.05, t + dt + 0.002, 0.004); });
      g.gain.setTargetAtTime(0, t + 0.03, 0.03);
    } else {
      g.gain.setValueAtTime(1.2 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      const o = c.createOscillator(); o.frequency.value = kind === 'tik' ? 1800 : 880;
      const og = c.createGain(); og.gain.setValueAtTime(0.5 * vol, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      o.connect(og); og.connect(master); o.start(t); o.stop(t + 0.08);
    }
    n.start(t); n.stop(t + len);
  }

  /** Olay dizisi çalar. ev: [{t (sn, başlangıca göre), m: midi|[midi], d, tim, vol} | {t, hit:'tahta', vol}]
     onEv(i) her olay başlarken çağrılır (görsel vurgulama için). Bitince çözülen Promise döner. */
  function play(ev, onEv) {
    const c = ensure(); if (!c) return Promise.resolve();
    const t0 = c.currentTime + 0.08;
    let end = 0;
    ev.forEach((e, i) => {
      if (e.hit) hit(e.hit, t0 + e.t, e.vol ?? 1); else note(e.m, t0 + e.t, e.d || 0.5, e);
      end = Math.max(end, e.t + (e.d || 0.2));
      if (onEv) timers.push(setTimeout(() => onEv(i), (e.t + 0.08) * 1000));
    });
    return new Promise(res => timers.push(setTimeout(res, (end + 0.35) * 1000)));
  }
  /** Kolay kullanım: notaları eşit aralıkla çal. ms: [midi...], step: sn, tim */
  const melody = (ms, step = 0.55, opt = {}) => play(ms.map((m, i) => ({ t: i * step, m, d: step * 0.92, ...opt })), opt.onEv);
  /** Ritim: süreler dizisi (vuruşlar arası saniye) ile tahta/alkış sesi */
  function rhythm(iois, opt = {}) {
    let t = 0; const ev = [{ t: 0, hit: opt.hit || 'tahta', vol: opt.vols?.[0] }];
    iois.forEach((d, i) => { t += d; ev.push({ t, hit: opt.hit || 'tahta', vol: opt.vols?.[i + 1] }); });
    return play(ev, opt.onEv);
  }
  const wait = ms => new Promise(r => timers.push(setTimeout(r, ms)));

  /* ---------- Mikrofon + perde algılama (yalnız https ya da yerel sunucuda çalışır) ---------- */
  let mic = null;
  const micAvailable = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext);
  /** cb(midiFloat|null, rms) her karede çağrılır */
  async function micStart(cb) {
    const c = ensure();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const src = c.createMediaStreamSource(stream), an = c.createAnalyser();
    an.fftSize = 2048; src.connect(an);
    const buf = new Float32Array(an.fftSize);
    mic = { stream, src, an, raf: 0, on: true };
    const loop = () => {
      if (!mic || !mic.on) return;
      an.getFloatTimeDomainData(buf);
      const [f, rms] = detect(buf, c.sampleRate);
      cb(f ? 69 + 12 * Math.log2(f / 440) : null, rms);
      mic.raf = requestAnimationFrame(loop);
    };
    loop();
  }
  function micStop() {
    if (!mic) return;
    mic.on = false; cancelAnimationFrame(mic.raf);
    mic.stream.getTracks().forEach(t => t.stop());
    try { mic.src.disconnect(); } catch (e) { }
    mic = null;
  }
  /** Otokorelasyon ile temel frekans (çocuk sesi aralığı 150–1100 Hz). Dönen [hz|null, rms] */
  function detect(b, sr) {
    let rms = 0; for (let i = 0; i < b.length; i++) rms += b[i] * b[i];
    rms = Math.sqrt(rms / b.length);
    if (rms < 0.012) return [null, rms];
    const n = b.length, half = n >> 1, minLag = Math.floor(sr / 1100), maxLag = Math.floor(sr / 150);
    let best = -1, bestLag = -1, prev = 0, rising = false;
    const corr = new Float32Array(maxLag + 2);
    for (let lag = minLag; lag <= maxLag + 1; lag++) {
      let s = 0; for (let i = 0; i < half; i++) s += b[i] * b[i + lag];
      corr[lag] = s;
    }
    let e0 = 0; for (let i = 0; i < half; i++) e0 += b[i] * b[i];
    for (let lag = minLag + 1; lag <= maxLag; lag++) {
      const v = corr[lag];
      if (v > prev) rising = true;
      if (rising && v > best && v > corr[lag - 1] && v >= corr[lag + 1]) {
        best = v; bestLag = lag;
        if (v / e0 > 0.88) break; // ilk güçlü tepe = temel periyot (oktav hatasını azaltır)
      }
      prev = v;
    }
    if (bestLag < 0 || best / e0 < 0.5) return [null, rms];
    const y1 = corr[bestLag - 1], y2 = corr[bestLag], y3 = corr[bestLag + 1];
    const den = y1 - 2 * y2 + y3, shift = den ? (y1 - y3) / (2 * den) : 0;
    return [sr / (bestLag + shift), rms];
  }

  /* ---------- Sesli yönerge (TTS) ---------- */
  const synth = window.speechSynthesis;
  // Android uygulamasında WebView'de speechSynthesis yok: yerel TextToSpeech köprüsü kullanılır
  const AND = window.AndroidApp && typeof window.AndroidApp.konus === 'function' ? window.AndroidApp : null;
  const andReady = () => { try { return !!(AND && AND.sesHazir()); } catch (e) { return false; } };
  const andWait = {}, andAralik = {};
  window.__ttsBitti = id => { delete andAralik[id]; const f = andWait[id]; if (f) { delete andWait[id]; f(); } };
  window.__ttsAralik = (id, bas) => { const f = andAralik[id]; if (f) f(bas); };
  let andSecildi = false;
  let trVoice = null, claudeTts = null, ttsTried = false;
  function voices() {
    if (AND) {
      if (!andReady()) return [];
      try { if (AND.sesler) { const l = JSON.parse(AND.sesler()); if (l.length) return l.map(v => ({ name: v.ad, label: v.etiket, lang: 'tr-TR' })); } } catch (e) { }
      return [{ name: 'Android Türkçe ses', lang: 'tr-TR' }];
    }
    return synth ? synth.getVoices().filter(v => /^tr/i.test(v.lang)) : [];
  }
  function pickVoice() {
    const want = BS.store.settings.voice;
    if (AND) { if (andReady() && want && AND.sesSec) { try { AND.sesSec(want); } catch (e) { } } andSecildi = andReady(); return; }
    const vs = voices();
    // Doğallık sırası: yapay sinir ağı sesleri > Google (Chrome) > diğerleri > Yelda (kompakt)
    trVoice = vs.find(v => v.name === want) || vs.find(v => /neural|natural|doğal/i.test(v.name)) || vs.find(v => /google/i.test(v.name))
      || vs.find(v => /premium|enhanced|gelişmiş/i.test(v.name)) || vs.find(v => !/yelda/i.test(v.name)) || vs[0] || null;
  }
  if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }
  async function claudeVoice() {
    if (ttsTried) return claudeTts; ttsTried = true;
    try { claudeTts = window.claude?.use ? await Promise.race([window.claude.use('tts'), new Promise(r => setTimeout(() => r(null), 4000))]) : null; } catch (e) { claudeTts = null; }
    return claudeTts;
  }
  let sayToken = 0;
  const TON = 1.08; // biraz sıcak, çocukla konuşur gibi
  /** Tek parçayı seçili motorla okur. kelime(ci): o an okunan kelimenin karakter konumu */
  function soyle(text, rate, pitch, my, kelime) {
    if (andReady()) {
      if (!andSecildi) pickVoice();
      return new Promise(res => {
        const id = 'u' + my + '_' + Math.random().toString(36).slice(2, 7);
        const guard = setTimeout(() => { delete andWait[id]; delete andAralik[id]; res(); }, 2500 + text.length * 130 / rate);
        andWait[id] = () => { clearTimeout(guard); res(); };
        if (kelime) andAralik[id] = kelime;
        try { if (AND.konus2) AND.konus2(text, rate, pitch, id); else AND.konus(text, rate, id); } catch (e) { clearTimeout(guard); res(); }
      });
    }
    if (synth && !trVoice) pickVoice();
    if (synth && trVoice) {
      synth.cancel();
      return new Promise(res => {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'tr-TR'; u.voice = trVoice; u.rate = rate; u.pitch = pitch;
        const guard = setTimeout(res, 1500 + text.length * 120 / rate);
        u.onend = u.onerror = () => { clearTimeout(guard); res(); };
        if (kelime) u.onboundary = e => { if (e.name === 'word') kelime(e.charIndex); };
        synth.speak(u);
      });
    }
    return claudeVoice().then(t => {
      if (!t || my !== sayToken) return;
      return t.speak(text, { language: 'tr', rate }).catch(() => { });
    });
  }
  /** Metni Türkçe okur; bitince çözülür. Cümle cümle okur; "tırnak içi" sözcükleri ayrı, yavaş ve vurgulu söyler.
      opt.el: metni BS.yazi.goster ile yazılmış öğe → okunan kelime parlar. opt.tek: bölmeden tek seferde oku. */
  async function say(text, opt = {}) {
    const my = ++sayToken;
    if (!text) return;
    const el = opt.el && opt.el.dataset && opt.el.dataset.yazi === text ? opt.el : null;
    const parca = opt.tek || !BS.yazi ? [{ t: String(text).replace(/[*"“”]/g, ''), v: 0 }] : BS.yazi.parcala(text);
    const hiz = BS.store.settings.rate || 0.95;
    const spans = el ? [...el.querySelectorAll('[data-w]')] : [];
    if (el) el.classList.add('okunuyor');
    let w0 = 0;
    try {
      for (let i = 0; i < parca.length; i++) {
        if (my !== sayToken) return;
        const p = parca[i], kel = p.t.split(/\s+/).filter(Boolean), metin = kel.join(' ');
        const benim = spans.slice(w0, w0 + kel.length);
        w0 += kel.length;
        if (!metin) continue;
        const ofs = []; let o = 0; for (const k of kel) { ofs.push(o); o += k.length + 1; }
        benim.forEach(x => x.classList.add('cumle'));
        const kelime = benim.length ? ci => { let j = 0; while (j + 1 < ofs.length && ofs[j + 1] <= ci) j++; benim.forEach((x, n) => x.classList.toggle('simdi', n === j)); } : null;
        if (p.v && i > 0) await wait(160);
        if (my !== sayToken) return;
        // vurgulu sözcük: daha yavaş ve biraz daha tiz, öğretmenin üstüne basarak söylemesi gibi
        await soyle(p.v ? metin.replace(/\s*,\s*/g, ', ') : metin, p.v ? Math.max(0.6, hiz * 0.8) : hiz, p.v ? TON + 0.14 : TON, my, kelime);
        benim.forEach(x => x.classList.remove('cumle', 'simdi'));
        if (p.v && i < parca.length - 1) await wait(160);
      }
    } finally {
      if (el) { el.classList.remove('okunuyor'); spans.forEach(x => x.classList.remove('cumle', 'simdi')); }
    }
  }
  function hush() {
    sayToken++;
    document.querySelectorAll('.yazi .simdi, .yazi .cumle').forEach(x => x.classList.remove('simdi', 'cumle'));
    if (AND) { try { AND.sustur(); } catch (e) { } Object.keys(andWait).forEach(k => window.__ttsBitti(k)); }
    if (synth) synth.cancel(); if (claudeTts) try { claudeTts.stop(); } catch (e) { }
  }
  const hasVoice = () => andReady() || !!(synth && voices().length) || !!claudeTts;

  return { ensure, stop, note, hit, play, melody, rhythm, wait, hz, name, NOTA, micAvailable, micStart, micStop, say, hush, voices, pickVoice, hasVoice, claudeVoice };
})();
