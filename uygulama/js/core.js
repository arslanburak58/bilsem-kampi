/* core.js — soru motoru: rastgele sayı, kayıt defteri, SVG şekil kütüphanesi, seçenek üretici, ilerleme kaydı.
   Tüm soru üreticileri BS.register({...}) ile kaydolur. Arayüz sözleşmesi: ARAYUZ.md */
'use strict';
window.BS = (() => {
  const reg = [];

  /* ---------- Rastgele sayı (tohumlu, tekrar üretilebilir) ---------- */
  function rng(seed) {
    let a = (seed >>> 0) || (Date.now() ^ (Math.random() * 1e9)) >>> 0;
    const f = () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const R = {
      f,
      int: (lo, hi) => lo + Math.floor(f() * (hi - lo + 1)),
      pick: arr => arr[Math.floor(f() * arr.length)],
      chance: p => f() < p,
      shuffle(arr) {
        const b = arr.slice();
        for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
        return b;
      },
      sample(arr, n) { return R.shuffle(arr).slice(0, n); },
      /** Farklı n değer: arr içinden ya da lo..hi aralığından */
      distinct(lo, hi, n) { const s = []; for (let i = lo; i <= hi; i++) s.push(i); return R.sample(s, n); }
    };
    return R;
  }

  /* ---------- Seçenek üretici ----------
     correct: doğru değer, pool: çeldirici adayları (doğruyla aynı olanlar ayıklanır),
     n: seçenek sayısı, key: eşitlik anahtarı. Dönen: {items, answer} */
  function choices(R, correct, pool, n = 4, key = v => JSON.stringify(v)) {
    const seen = new Set([key(correct)]);
    const ds = [];
    for (const c of R.shuffle(pool)) {
      const k = key(c);
      if (!seen.has(k)) { seen.add(k); ds.push(c); }
      if (ds.length >= n - 1) break;
    }
    const items = R.shuffle([correct, ...ds]);
    return { items, answer: items.findIndex(v => key(v) === key(correct)) };
  }

  /* ---------- Renkler (çocuk dostu, renk körlüğünde de ayrışan tonlar) ---------- */
  const C = {
    kirmizi: '#e5383b', mavi: '#1f6feb', sari: '#ffc400', yesil: '#2b9348',
    mor: '#8338ec', turuncu: '#fb8500', pembe: '#ff5d8f', kahve: '#8d5524', siyah: '#1d1d1f', gri: '#9aa0a6'
  };
  const RENK_ADI = { kirmizi: 'kırmızı', mavi: 'mavi', sari: 'sarı', yesil: 'yeşil', mor: 'mor', turuncu: 'turuncu', pembe: 'pembe', kahve: 'kahverengi', siyah: 'siyah', gri: 'gri' };
  const ANA_RENKLER = ['kirmizi', 'mavi', 'sari', 'yesil', 'mor', 'turuncu'];

  /* ---------- Şekil geometrisi (birim çember içinde, merkez 0,0, yukarı = -y) ---------- */
  const poly = (n, r = 1, rot = -90) => Array.from({ length: n }, (_, i) => {
    const a = (rot + i * 360 / n) * Math.PI / 180;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  const star = (n = 5, r1 = 1, r2 = 0.45) => Array.from({ length: n * 2 }, (_, i) => {
    const a = (-90 + i * 180 / n) * Math.PI / 180, r = i % 2 ? r2 : r1;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  const P = {
    kare: [[-.82, -.82], [.82, -.82], [.82, .82], [-.82, .82]],
    ucgen: poly(3, 1, -90).map(([x, y]) => [x * 1.05, y * 1.05 + .18]),
    besgen: poly(5, .98),
    altigen: poly(6, .95, 0),
    yildiz: star(5, 1, .44),
    elmas: [[0, -1], [.7, 0], [0, 1], [-.7, 0]],
    arti: [[-.3, -.95], [.3, -.95], [.3, -.3], [.95, -.3], [.95, .3], [.3, .3], [.3, .95], [-.3, .95], [-.3, .3], [-.95, .3], [-.95, -.3], [-.3, -.3]],
    ok: [[0, -1], [.75, -.2], [.28, -.2], [.28, .95], [-.28, .95], [-.28, -.2], [-.75, -.2]],
    // Ayna görüntüsü kendinden farklı (kiral) şekiller — döndürme/ayna sorularında kullanılır
    bayrak: [[-.55, -.95], [.75, -.55], [-.3, -.15], [-.3, .95], [-.55, .95]],
    L: [[-.6, -.95], [-.15, -.95], [-.15, .5], [.65, .5], [.65, .95], [-.6, .95]],
    F: [[-.55, -.95], [.65, -.95], [.65, -.55], [-.1, -.55], [-.1, -.15], [.4, -.15], [.4, .25], [-.1, .25], [-.1, .95], [-.55, .95]],
    kanca: [[-.7, -.95], [.7, -.95], [.7, .95], [-.2, .95], [-.2, .5], [.25, .5], [.25, -.5], [-.7, -.5]],
    cizme: [[-.45, -.95], [.05, -.95], [.05, .35], [.8, .35], [.8, .95], [-.45, .95]],
    simsek: [[.15, -1], [-.55, .1], [-.05, .1], [-.2, 1], [.6, -.2], [.1, -.2], [.35, -1]]
  };
  const KIRAL = ['bayrak', 'L', 'F', 'kanca', 'cizme', 'simsek'];
  const SEKILLER = ['daire', 'kare', 'ucgen', 'yildiz', 'kalp', 'elmas', 'altigen', 'besgen', 'arti', 'ay'];
  const SEKIL_ADI = {
    daire: 'daire', kare: 'kare', ucgen: 'üçgen', yildiz: 'yıldız', kalp: 'kalp', elmas: 'eşkenar dörtgen',
    altigen: 'altıgen', besgen: 'beşgen', arti: 'artı', ay: 'hilal', ok: 'ok', bayrak: 'bayrak', L: 'L şekli',
    F: 'F şekli', kanca: 'kanca', cizme: 'çizme', simsek: 'şimşek'
  };

  let uid = 0;
  const pts = p => p.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(' ');

  /** Birim koordinatta yalnız şekil yolu (fill/stroke dışarıdan) */
  function shapePath(t, attrs) {
    if (t === 'daire') return `<circle cx="0" cy="0" r=".92" ${attrs}/>`;
    if (t === 'kalp') return `<path d="M0,.9 C-.2,.72 -1,.25 -1,-.28 C-1,-.78 -.42,-.98 0,-.5 C.42,-.98 1,-.78 1,-.28 C1,.25 .2,.72 0,.9Z" ${attrs}/>`;
    if (t === 'ay') return `<path d="M.25,-.92 A.92,.92 0 1,0 .25,.92 A.7,.7 0 1,1 .25,-.92Z" ${attrs}/>`;
    if (t === 'damla') return `<path d="M0,-1 C.35,-.45 .75,0 .75,.3 A.75,.7 0 1,1 -.75,.3 C-.75,0 -.35,-.45 0,-1Z" ${attrs}/>`;
    return `<polygon points="${pts(P[t] || P.kare)}" ${attrs}/>`;
  }

  /** Tek şekil çizer.
     s = {t:şekil, x,y: merkez, r: yarıçap, c: renk anahtarı ya da #hex, f:'dolu'|'bos'|'cizgili'|'noktali'|'yarim',
          rot: derece, mir: yatay ayna (bool), sw: çizgi kalınlığı (px)} */
  function shape(s) {
    const r = s.r || 30, col = C[s.c] || s.c || C.mavi, sw = (s.sw || 3) / r;
    const tf = `translate(${s.x || 0} ${s.y || 0}) rotate(${(((s.rot || 0) % 360) + 360) % 360}) scale(${s.mir ? -r : r} ${r})`; // 0 ile 360 aynı dize olsun
    const f = s.f || 'dolu';
    let inner = '';
    const stroke = `stroke="${C.siyah}" stroke-width="${sw}" stroke-linejoin="round"`;
    if (f === 'dolu') inner = shapePath(s.t, `fill="${col}" ${stroke}`);
    else if (f === 'bos') inner = shapePath(s.t, `fill="#fff" ${stroke}`);
    else {
      const id = 'k' + (++uid);
      let fillEl = '';
      if (f === 'cizgili') fillEl = Array.from({ length: 9 }, (_, i) => `<line x1="${-1.2 + i * .3}" y1="-1.2" x2="${-1.2 + i * .3}" y2="1.2" stroke="${col}" stroke-width=".13"/>`).join('');
      else if (f === 'noktali') { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) fillEl += `<circle cx="${i * .38}" cy="${j * .38}" r=".09" fill="${col}"/>`; }
      else if (f === 'yarim') fillEl = `<rect x="-1.2" y="-1.2" width="1.2" height="2.4" fill="${col}"/>`;
      inner = `<clipPath id="${id}">${shapePath(s.t, '')}</clipPath>` + shapePath(s.t, 'fill="#fff"') +
        `<g clip-path="url(#${id})">${fillEl}</g>` + shapePath(s.t, `fill="none" ${stroke}`);
    }
    return `<g transform="${tf}">${inner}</g>`;
  }

  /** SVG sarmalayıcı */
  const svg = (w, h, body, cls = '') => `<svg class="fig ${cls}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img">${body}</svg>`;
  /** Tek şekilli kart görseli (100x100) */
  const one = s => svg(100, 100, shape({ x: 50, y: 50, r: 36, ...s }));
  /** Boş/soru kutusu */
  const qbox = (x, y, w, h) => `<rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${h - 8}" rx="10" fill="#fff7d6" stroke="#f0a500" stroke-width="3" stroke-dasharray="8 6"/><text x="${x + w / 2}" y="${y + h / 2 + 14}" text-anchor="middle" font-size="${Math.min(w, h) * .45}" font-weight="800" fill="#f0a500" font-family="Baloo 2, system-ui">?</text>`;
  /** Hücre çerçevesi */
  const cell = (x, y, w, h, fill = '#fff') => `<rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" rx="10" fill="${fill}" stroke="#c9d3e3" stroke-width="2"/>`;
  /** Resim (emoji) karesi — sözel/kavramsal sorularda içerik resmi olarak */
  const pic = (e, size = 64) => `<span class="pic" style="font-size:${size}px">${e}</span>`;

  /* ---------- Kayıt defteri ---------- */
  /** g = {id, area:'genel'|'muzik'|'bireysel', group, title, short, levels:3, make(level, R) => soru} */
  function register(g) {
    if (reg.some(x => x.id === g.id)) throw new Error('Aynı id: ' + g.id);
    // Ortak güvence: bir çeldirici doğru cevapla birebir aynı çizildiyse soru belirsizdir, yeniden üret.
    const mk = g.make;
    const make = (lv, R) => {
      let q;
      for (let t = 0; t < 30; t++) {
        q = mk(lv, R);
        if (!q || !Array.isArray(q.options)) return q;
        const a = q.options[q.answer];
        if (q.options.filter(o => o === a).length === 1) return q;
      }
      return q;
    };
    reg.push({ levels: 3, ...g, make });
  }
  const byArea = a => reg.filter(g => g.area === a);
  const get = id => reg.find(g => g.id === id);

  /* ---------- İlerleme kaydı (yalnız bu tablette) ---------- */
  const KEY = 'bilsem-kamp-v1';
  const blank = () => ({ stats: {}, stars: 0, days: {}, exams: [], settings: { rate: 0.95, autoRead: true, voice: '', sessionMin: 20, timer: true } });
  let store;
  try { store = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { store = blank(); }
  store.settings = Object.assign(blank().settings, store.settings || {});
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* depolama yoksa sessizce devam */ } }
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function stat(id) { return store.stats[id] || (store.stats[id] = { n: 0, ok: 0, lvl: 1, run: 0, miss: 0, last: '' }); }
  /** Cevabı kaydeder, uyarlanabilir seviyeyi günceller. Dönen: yeni seviye */
  function record(id, ok, ms, levels = 3) {
    const s = stat(id);
    s.n++; if (ok) s.ok++; s.last = today();
    if (ok) { s.run++; s.miss = 0; if (s.run >= 3 && s.lvl < levels) { s.lvl++; s.run = 0; } }
    else { s.miss++; s.run = 0; if (s.miss >= 2 && s.lvl > 1) { s.lvl--; s.miss = 0; } }
    const d = store.days[today()] || (store.days[today()] = { n: 0, ok: 0, ms: 0 });
    d.n++; if (ok) d.ok++; d.ms += Math.min(ms || 0, 120000);
    save();
    return s.lvl;
  }

  return {
    reg, register, byArea, get, rng, choices, shape, shapePath, svg, one, qbox, cell, pic,
    C, RENK_ADI, ANA_RENKLER, SEKILLER, SEKIL_ADI, KIRAL, P,
    store, save, stat, record, today,
    esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  };
})();
