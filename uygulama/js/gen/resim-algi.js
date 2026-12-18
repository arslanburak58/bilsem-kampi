/* resim-algi.js — Resim alanı: tablet "Görsel Algı Testi" (BİLSEM GÖRSAT) soruları
   Kaynak: Göksu vd. (2023), Milli Eğitim Dergisi 52(238), "BİLSEM GÖRSAT" — 4 seçenek (2x2), madde başına 45 sn.
   Genel yetenek dosyalarında bulunmayan GÖRSAT alt becerileri:
   - gizli-sekil       : Görsel ayırt edicilik / ilişkilendirme — şeklin içindeki şekli çıkarma (embedded figure)
   - sekil-zemin       : Görsel ayırt edicilik — ön plan–arka plan (şekil-zemin) ilişkisi
   - pozitif-negatif   : Görsel ilişkilendirme — pozitif-negatif desen (renk yer değiştirme, ayna)
   - renk-sira-hafiza  : Görsel hatırlama — sıralı renk ve şekil hatırlama (memory aşamalı)
   - yon-hafiza        : Görsel hatırlama — yön ve biçim (uzun-kısa) hatırlama (memory aşamalı)
   - donusum           : Görsel ilişkilendirme — büyüme, küçülme, azalma, bölünme dönüşümleri
   - tamamla           : Görsel ayırt edicilik — şekil özelliğine dayalı tamamlama
   - kup-renk          : Görsel-uzamsal algı — 3B'de renk-konum (üstten görünüş, döndürme)
   Her üretici seçenekleri anahtar (key) ile benzersizler; doğru cevap yapısal olarak hesaplanır. */
'use strict';
{
  const { shape, shapePath, svg, cell, qbox, choices, C, ANA_RENKLER, SEKIL_ADI, RENK_ADI } = BS;
  const INK = '#1d1d1f';
  let uid = 0;
  const nid = () => 'rz' + (++uid);
  const f1 = n => Math.round(n * 100) / 100;
  /** 100x100 çerçeveli seçenek kartı */
  const box = inner => svg(100, 100, cell(0, 0, 100, 100) + inner);
  const hexMix = (hex, w) => { // beyazla karıştır (w: 0..1 beyaz payı)
    const n = parseInt(hex.slice(1), 16), ch = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(v + (255 - v) * w));
    return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join('');
  };
  const hexDark = (hex, k) => { // siyaha doğru koyulaştır (k: çarpan)
    const n = parseInt(hex.slice(1), 16), ch = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(v * k));
    return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join('');
  };

  /** Sorunun temel doğrulaması (seçenek sayısı, benzersizlik, say/explain dolu) */
  function valid(q) {
    return !!q && Array.isArray(q.options) && q.options.length === 4 && q.answer >= 0 && q.answer < 4 &&
      new Set(q.options).size === 4 && q.options.every(o => typeof o === 'string' && o.length > 0) &&
      typeof q.say === 'string' && q.say.length > 0 && typeof q.explain === 'string' && q.explain.length > 0 && typeof q.stem === 'string';
  }
  /** Üretici kaydı: build(level, R) null dönerse (çakışma) yeniden dener (sınırlı) */
  function reg(id, title, short, build) {
    BS.register({
      id, area: 'resim', group: 'Görsel algı (tablet testi)', title, short, levels: 3,
      make(level, R) {
        for (let i = 0; i < 120; i++) { const q = build(level, R); if (valid(q)) return q; }
        throw new Error(id + ': geçerli soru üretilemedi');
      }
    });
  }
  /** Seçenekleri kurar: doğru + çeldiriciler (key'e göre benzersiz), 2x2 düzen, 45 sn */
  function fin(R, correct, pool, key, render, q) {
    const ch = choices(R, correct, pool, 4, key);
    if (ch.items.length !== 4) return null;
    return { cols: 2, time: 45, ...q, options: ch.items.map(render), answer: ch.answer };
  }
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ve ' + a[a.length - 1];

  /* =====================================================================
     1) GİZLİ ŞEKİL — kafes çizgi figürleri; hedef şekil çizim içinde tam olarak var mı?
     ===================================================================== */
  // Her figür: çoklu çizgi listesi, kafes noktalarında (y aşağı); eksenel ve çapraz birim adımlar
  const TARGETS = [
    [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]],                                   // kare
    [[[0, 2], [2, 2], [2, 0], [0, 2]]],                                           // dik üçgen
    [[[0, 1], [2, 1], [2, 3], [0, 3], [0, 1]], [[0, 1], [1, 0], [2, 1]]],         // ev
    [[[1, 0], [2, 1], [1, 2], [0, 1], [1, 0]]],                                   // eşkenar dörtgen
    [[[0, 0], [1, 0], [1, 2], [2, 2], [2, 3], [0, 3], [0, 0]]],                   // L
    [[[0, 0], [0, 3]], [[0, 0], [2, 0], [1, 1], [0, 1]]],                         // bayrak
    [[[0, 1], [1, 0], [2, 1]], [[1, 0], [1, 3]]],                                 // ok
    [[[0, 0], [3, 0], [3, 1], [0, 1], [0, 0]]],                                   // dikdörtgen
    [[[0, 1], [1, 0], [2, 1], [3, 0]]],                                           // zikzak
    [[[0, 3], [0, 2], [1, 2], [1, 1], [2, 1], [2, 0], [3, 0]]],                   // merdiven
    [[[0, 1], [1, 1], [1, 0], [2, 0], [2, 1], [3, 1], [3, 2], [2, 2], [2, 3], [1, 3], [1, 2], [0, 2], [0, 1]]], // artı
    [[[0, 0], [3, 0], [3, 1], [2, 1], [2, 3], [1, 3], [1, 1], [0, 1], [0, 0]]],   // T
    [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]], [[0, 0], [2, 2]]],                 // kare + köşegen
    [[[0, 0], [0, 3]], [[0, 0], [2, 2], [0, 2]]],                                 // yelkenli
    [[[0, 0], [2, 2], [2, 0], [0, 2], [0, 0]]],                                   // papyon
    [[[0, 1], [1, 1], [1, 0], [3, 0], [3, 1], [2, 1], [2, 2], [0, 2], [0, 1]]],   // S
    [[[0, 0], [2, 2]], [[2, 0], [0, 2]], [[1, 0], [1, 2]], [[0, 1], [2, 1]]],     // yıldız çizgileri
    [[[0, 0], [2, 0], [2, 2], [1, 2], [1, 1]]],                                   // kanca
    [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]], [[1, 0], [1, 2]], [[0, 1], [2, 1]]] // pencere
  ];
  const sk = (a, b, c, d) => (a < c || (a === c && b <= d)) ? `${a},${b},${c},${d}` : `${c},${d},${a},${b}`;
  /** Çoklu çizgileri birim kenarlara böler */
  function figOf(polys) {
    const m = new Map();
    for (const pl of polys) {
      for (let i = 0; i < pl.length - 1; i++) {
        const [x0, y0] = pl[i], [x1, y1] = pl[i + 1], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        const sx = (x1 - x0) / n, sy = (y1 - y0) / n;
        for (let k = 0; k < n; k++) { const a = x0 + k * sx, b = y0 + k * sy, c = a + sx, d = b + sy; m.set(sk(a, b, c, d), [a, b, c, d]); }
      }
    }
    return [...m.values()];
  }
  const TG = TARGETS.map(figOf);
  const xf = (fig, k, mir) => fig.map(([a, b, c, d]) => { // k kez 90° döndür, istenirse yatay ayna
    let p = [a, b], q = [c, d];
    if (mir) { p = [-p[0], p[1]]; q = [-q[0], q[1]]; }
    for (let i = 0; i < k; i++) { p = [-p[1], p[0]]; q = [-q[1], q[0]]; }
    return [p[0], p[1], q[0], q[1]];
  });
  const normf = fig => {
    const mx = Math.min(...fig.map(s => Math.min(s[0], s[2]))), my = Math.min(...fig.map(s => Math.min(s[1], s[3])));
    return fig.map(([a, b, c, d]) => [a - mx, b - my, c - mx, d - my]);
  };
  const dims = fig => [Math.max(...fig.map(s => Math.max(s[0], s[2]))), Math.max(...fig.map(s => Math.max(s[1], s[3])))];
  const shiftf = (fig, dx, dy) => fig.map(([a, b, c, d]) => [a + dx, b + dy, c + dx, d + dy]);
  const keysOf = fig => fig.map(s => sk(...s));
  const skey = fig => keysOf(fig).sort().join('|');
  function unionf(figs) { const m = new Map(); for (const f of figs) for (const s of f) m.set(sk(...s), s); return [...m.values()]; }
  /** fig (normalleştirilmiş), set içindeki çizimde bir öteleme ile tamamen var mı */
  function containsFig(set, fig, G) {
    const [w, h] = dims(fig);
    for (let dx = 0; dx <= G - w; dx++) for (let dy = 0; dy <= G - h; dy++) {
      if (fig.every(([a, b, c, d]) => set.has(sk(a + dx, b + dy, c + dx, d + dy)))) return true;
    }
    return false;
  }
  function randPlaced(R, base, G) {
    const o = normf(xf(base, R.int(0, 3), R.chance(.5))), [w, h] = dims(o);
    return shiftf(o, R.int(0, Math.max(0, G - w)), R.int(0, Math.max(0, G - h)));
  }
  function lineSvg(fig, s, ox, oy, sw) {
    const d = fig.map(([a, b, c, e]) => `M${f1(ox + a * s)} ${f1(oy + b * s)}L${f1(ox + c * s)} ${f1(oy + e * s)}`).join('');
    return `<path d="${d}" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  }

  reg('gizli-sekil', 'Şeklin içindeki şekil', 'Saklı şekli bul', (level, R) => {
    const G = level === 3 ? 5 : 4, s = 84 / G, sw = level === 3 ? 2.8 : 3.2;
    const base = R.pick(TG);
    const stemFig = normf(xf(base, R.int(0, 3), R.chance(.5)));
    const rots = [0, 1, 2, 3].map(k => normf(xf(stemFig, k, false)));
    const nExtra = level; // toplam şekil: 2 / 3 / 4
    const yok = level > 1 && R.chance(.4);
    const extras = () => Array.from({ length: nExtra }, () => randPlaced(R, R.pick(TG), G));
    const hasAny = fig => { const st = new Set(keysOf(fig)); return rots.some(f => containsFig(st, f, G)); };
    const withs = [], withouts = [];
    for (let i = 0; i < 14; i++) {
      const o = level === 3 ? rots[R.int(0, 3)] : stemFig, [w, h] = dims(o);
      withs.push(unionf([shiftf(o, R.int(0, G - w), R.int(0, G - h)), ...extras()]));
    }
    for (let i = 0; i < 40 && withouts.length < 8; i++) {
      let fig; const m = R.int(0, 2);
      if (level === 3 && m < 2) { // benzer çeldirici: ayna görüntüsü ya da bir çizgisi eksik
        let t;
        if (m === 0) t = normf(xf(stemFig, R.int(0, 3), true));
        else { t = rots[R.int(0, 3)].slice(); t.splice(R.int(0, t.length - 1), 1); t = normf(t); }
        const [w, h] = dims(t);
        fig = unionf([shiftf(t, R.int(0, Math.max(0, G - w)), R.int(0, Math.max(0, G - h))), ...extras()]);
      } else fig = unionf(Array.from({ length: nExtra + 1 }, () => randPlaced(R, R.pick(TG), G)));
      if (!hasAny(fig)) withouts.push(fig);
    }
    const correct = yok ? withouts[0] : withs[0];
    if (!correct) return null;
    const pool = yok ? withs : withouts;
    const [sw0, sh0] = dims(stemFig);
    const stem = svg(100, 100, cell(0, 0, 100, 100, '#fff7d6') + lineSvg(stemFig, s, (100 - sw0 * s) / 2, (100 - sh0 * s) / 2, sw), 'sm');
    return fin(R, correct, pool, skey, f => box(lineSvg(f, s, 8, 8, sw)), {
      say: (yok ? 'Yukarıdaki şekil hangi resmin içinde yok?' : 'Yukarıdaki şekil hangi resmin içinde saklı?') + (level === 3 ? ' Şekil dönmüş olabilir.' : ''),
      stem,
      explain: yok
        ? 'Diğer üç resmin içinde yukarıdaki şeklin çizgilerini bulabilirsin. Yalnız bunda şeklin bütün çizgileri yok.'
        : 'Yukarıdaki şeklin bütün çizgileri bu resmin içinde saklı. Diğerlerinde bir çizgi eksik ya da şekil farklı.' + (level === 3 ? ' Şekil dönmüş olabilir; çevirerek bak.' : '')
    });
  });

  /* =====================================================================
     2) ŞEKİL-ZEMİN — üst üste binmiş kontur şekiller; hangi şekiller var?
     ===================================================================== */
  const ZS = ['daire', 'kare', 'ucgen', 'yildiz', 'elmas', 'altigen', 'besgen', 'kalp', 'arti'];
  const SIM = { kare: ['elmas', 'besgen'], elmas: ['kare', 'ucgen'], altigen: ['besgen', 'daire'], besgen: ['altigen', 'kare'], daire: ['altigen', 'kalp'], ucgen: ['elmas', 'besgen'], yildiz: ['arti', 'altigen'], arti: ['yildiz', 'kare'], kalp: ['daire', 'ucgen'] };
  const ZPOS = { 2: [[-30, 0], [30, 0]], 3: [[-30, -14], [30, -14], [0, 28]], 4: [[-27, -22], [27, -22], [-27, 22], [27, 22]] };
  const ordZ = a => a.slice().sort((x, y) => ZS.indexOf(x) - ZS.indexOf(y));
  const outline = (t, x, y, r, col, rot, sw) =>
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${r} ${r})">${shapePath(t, `fill="none" stroke="${col}" stroke-width="${sw / r}" stroke-linejoin="round"`)}</g>`;

  reg('sekil-zemin', 'Şekil-zemin', 'Resimde hangi şekiller var?', (level, R) => {
    const k = level + 1;
    const types = R.sample(ZS, k), cols = R.sample(ANA_RENKLER, k), pos = R.shuffle(ZPOS[k]);
    let body = cell(0, 0, 200, 170);
    types.forEach((t, i) => {
      const r = R.int(40 - (k - 2) * 3, 50 - (k - 2) * 3);
      const rot = level === 3 && (t === 'ucgen' || t === 'besgen') ? R.pick([0, 180]) : 0;
      body += outline(t, 100 + pos[i][0] + R.int(-6, 6), 85 + pos[i][1] + R.int(-6, 6), r, C[cols[i]], rot, 4.5);
    });
    const correct = ordZ(types);
    const pool = [];
    for (let i = 0; i < 24; i++) {
      const out = correct.slice(), n = R.int(1, Math.min(2, k));
      for (const idx of R.sample([...Array(k).keys()], n)) {
        const cand = ZS.filter(t => !correct.includes(t) && !out.includes(t));
        const sims = level === 3 ? SIM[out[idx]].filter(t => cand.includes(t)) : [];
        out[idx] = sims.length && R.chance(.7) ? R.pick(sims) : R.pick(cand);
      }
      pool.push(ordZ(out));
    }
    const P = { 2: [[30, 50, 20], [70, 50, 20]], 3: [[20, 50, 14], [50, 50, 14], [80, 50, 14]], 4: [[28, 28, 19], [72, 28, 19], [28, 72, 19], [72, 72, 19]] }[k];
    const render = set => box(set.map((t, i) => shape({ t, x: P[i][0], y: P[i][1], r: P[i][2], f: 'bos', sw: 2.2 })).join(''));
    return fin(R, correct, pool, a => a.join('-'), render, {
      say: 'Bu resimde hangi şekiller var?', stem: svg(200, 170, body, 'sm'),
      explain: `Resimde ${list(correct.map(t => SEKIL_ADI[t]))} var. Çizgileri ayrı ayrı izleyerek her şekli bulabilirsin; diğer seçeneklerde resimde olmayan bir şekil var.`
    });
  });

  /* =====================================================================
     3) POZİTİF-NEGATİF — iki renkli ızgara; renkler yer değiştirirse
     ===================================================================== */
  const PNPAL = [[C.mavi, '#ffffff'], [C.kirmizi, '#ffffff'], [C.mor, '#ffffff'], [C.yesil, '#ffffff'], [C.mavi, '#ffe08a'], [C.mor, '#ffe08a'], [C.yesil, '#ffe08a'], [C.kirmizi, '#ffe08a']];
  const neg = m => m.map(r => r.map(v => 1 - v));
  const mirr = m => m.map(r => r.slice().reverse());
  const rot180 = m => mirr(m.slice().reverse());
  const mkey = m => m.map(r => r.join('')).join('/');
  const flipCells = (R, m, n) => {
    const out = m.map(r => r.slice()), N = m.length;
    for (const i of R.sample([...Array(N * N).keys()], n)) out[Math.floor(i / N)][i % N] = 1 - out[Math.floor(i / N)][i % N];
    return out;
  };
  function gridG(m, pal, x, y, size) {
    const N = m.length, cs = (size - 16) / N;
    let s = '';
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      s += `<rect x="${f1(x + 8 + c * cs)}" y="${f1(y + 8 + r * cs)}" width="${f1(cs)}" height="${f1(cs)}" fill="${pal[m[r][c] === 1 ? 0 : 1]}" stroke="#7d8aa0" stroke-width="1.2"/>`;
    }
    return s;
  }
  reg('pozitif-negatif', 'Pozitif-negatif desen', 'Renkler yer değişirse', (level, R) => {
    const N = level === 1 ? 3 : level === 2 ? R.pick([3, 3, 4]) : 4;
    const pal = R.pick(PNPAL);
    const gen = () => {
      for (let t = 0; t < 60; t++) {
        const m = Array.from({ length: N }, () => Array.from({ length: N }, () => R.chance(.5) ? 1 : 0));
        const d = m.flat().reduce((a, b) => a + b, 0) / (N * N);
        if (d >= .35 && d <= .65 && (level < 3 || mkey(mirr(m)) !== mkey(m))) return m;
      }
      return null;
    };
    const m1 = gen(); if (!m1) return null;
    const T = level === 3 ? m => mirr(neg(m)) : neg;
    const analog = level > 1 && R.chance(.5);
    let m2 = m1;
    if (analog) { m2 = gen(); if (!m2 || mkey(m2) === mkey(m1)) return null; }
    const base = analog ? m2 : m1, ans = T(base);
    const pool = [neg(base), base, mirr(base), mirr(neg(base)), rot180(base), flipCells(R, ans, 1), flipCells(R, ans, 1), flipCells(R, ans, 2)];
    const arrow = x => `<path d="M${x + 18} 50 H${x + 70} M${x + 56} 36 L${x + 72} 50 L${x + 56} 64" stroke="#4a6283" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    let stem;
    if (!analog) stem = svg(100, 100, cell(0, 0, 100, 100) + gridG(m1, pal, 0, 0, 100), 'sm');
    else stem = svg(636, 100, cell(0, 0, 100, 100) + gridG(m1, pal, 0, 0, 100) + arrow(100) + cell(190, 0, 100, 100) + gridG(T(m1), pal, 190, 0, 100) +
      '<line x1="318" y1="10" x2="318" y2="90" stroke="#c9d3e3" stroke-width="4" stroke-dasharray="6 6"/>' +
      cell(346, 0, 100, 100) + gridG(m2, pal, 346, 0, 100) + arrow(446) + cell(536, 0, 100, 100) + qbox(536, 0, 100, 100));
    const how = level === 3 ? 'her karenin rengi öbür renge dönüyor, sonra resim aynadaki gibi sağdan sola çevriliyor' : 'her karenin rengi öbür renge dönüyor: koyu olan açık, açık olan koyu oluyor';
    return fin(R, ans, pool, mkey, mm => box(gridG(mm, pal, 0, 0, 100)), {
      say: analog ? 'İlk desen nasıl değiştiyse, üçüncü desen de öyle değişmeli. Soru işaretine hangisi gelir?'
        : level === 3 ? 'Renkler yer değişsin, sonra resim aynadaki gibi çevrilsin. Hangisi olur?' : 'Renkler yer değiştirirse hangisi olur?',
      stem, explain: (analog ? 'İlk çiftte ' : 'Bu soruda ') + how + '. Aynısını yukarıdaki desene yapıyoruz.'
    });
  });

  /* =====================================================================
     4) RENK-SIRA-HAFIZA — sıralı renk ve şekil hatırlama (memory)
     ===================================================================== */
  const SH8 = ['daire', 'kare', 'ucgen', 'yildiz', 'kalp', 'elmas', 'altigen', 'besgen'];
  const ORD = ['birinci', 'ikinci', 'üçüncü', 'dördüncü', 'beşinci', 'altıncı'];
  const ikey = it => it.t + '/' + it.c;
  const cardItem = it => BS.one({ t: it.t, c: it.c });
  function cloud(cx, cy) {
    const parts = [[cx - 15, cy + 8, 16], [cx + 15, cy + 8, 16], [cx - 7, cy - 8, 19], [cx + 10, cy - 6, 17]];
    const pass = (grow, fill) => parts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + grow}" fill="${fill}"/>`).join('') +
      `<rect x="${cx - 15 - grow}" y="${cy + 2 - grow}" width="${30 + 2 * grow}" height="${22 + 2 * grow}" fill="${fill}"/>`;
    return pass(2.2, '#6b7a90') + pass(0, '#f4f8ff');
  }
  /** Kutu/bulut içinde şekil dizisi; items null ise boş kutular, qpos soru kutusu */
  function boxRow(items, k, style, qpos) {
    let b = '';
    for (let i = 0; i < k; i++) {
      const x0 = 4 + i * 70, cx = x0 + 31, cy = 46;
      if (i === qpos) { b += qbox(x0, 8, 62, 76); continue; }
      if (style === 'bulut' && items) b += cloud(cx, cy);
      else b += `<rect x="${x0}" y="12" width="62" height="68" rx="12" fill="${items ? '#f4f8ff' : '#eef2f8'}" stroke="#6b7a90" stroke-width="3"${items ? '' : ' stroke-dasharray="6 5"'}/>`;
      if (items) b += shape({ t: items[i].t, c: items[i].c, x: cx, y: style === 'bulut' ? cy + 2 : cy, r: style === 'bulut' ? 17 : 20, sw: 2.6 });
    }
    return svg(k * 70 + 8, 92, b);
  }
  const rowSvg = items => {
    const k = items.length, W = k * 44 + 10;
    return svg(W, 56, cell(0, 0, W, 56) + items.map((it, i) => shape({ t: it.t, c: it.c, x: 32 + i * 44, y: 28, r: 17, sw: 2.4 })).join(''));
  };
  const swatch = cname => svg(120, 100, cell(0, 0, 120, 100) + shape({ t: 'daire', c: cname, f: 'dolu', x: 60, y: 42, r: 32, sw: 3 }) +
    `<text x="60" y="94" text-anchor="middle" font-size="15" font-weight="800" fill="#34425a" font-family="Baloo 2, system-ui">${RENK_ADI[cname]}</text>`, 'sm');

  reg('renk-sira-hafiza', 'Sıralı renk ve şekil hatırlama', 'Sırayı hatırla', (level, R) => {
    const k = level === 1 ? 3 : level === 2 ? 4 : R.int(5, 6);
    const ts = R.sample(SH8, k), cs = R.sample(ANA_RENKLER, k);
    const seq = ts.map((t, i) => ({ t, c: cs[i] }));
    const style = R.pick(['kutu', 'bulut']);
    const memory = { show: boxRow(seq, k, style), ms: level === 1 ? 8000 : level === 2 ? 7000 : 6000, say: 'Bu şekillere ve renklerine, sırasıyla iyi bak!' };
    const kinds = level === 1 ? ['sira', 'konum', 'renk'] : level === 2 ? ['sira', 'konum', 'renk', 'sonra'] : ['sira', 'sira', 'konum', 'renk', 'sonra'];
    const kind = R.pick(kinds);
    const unusedC = ANA_RENKLER.filter(c => !cs.includes(c)), unusedT = SH8.filter(t => !ts.includes(t));
    const mix = it => [{ t: it.t, c: R.pick(ANA_RENKLER.filter(c => c !== it.c)) }, { t: R.pick(SH8.filter(t => t !== it.t)), c: it.c }];
    let q;
    if (kind === 'sira') {
      const pool = [];
      for (let i = 0; i < k - 1; i++) { const a = seq.slice();[a[i], a[i + 1]] = [a[i + 1], a[i]]; pool.push(a); }
      pool.push(seq.slice().reverse(), seq.slice(1).concat(seq[0]));
      for (let i = 0; i < 4; i++) { // bir öğenin rengi ya da şekli değişmiş
        const a = seq.map(x => ({ ...x })), j = R.int(0, k - 1);
        if (i % 2 === 0 && unusedC.length) a[j].c = R.pick(unusedC); else if (unusedT.length) a[j].t = R.pick(unusedT);
        pool.push(a);
      }
      q = fin(R, seq, pool, a => a.map(ikey).join('|'), rowSvg, {
        say: 'Şekiller hangi sırayla gösterilmişti?', stem: '',
        explain: 'Sıra şöyleydi: ' + seq.map(it => `${RENK_ADI[it.c]} ${SEKIL_ADI[it.t]}`).join(', ') + '. Seçenekte sırası ya da rengi değişmiş olanlar yanlış.'
      });
    } else if (kind === 'konum') {
      const p = R.int(0, k - 1), it = seq[p];
      const pool = [...seq.filter((_, j) => j !== p), ...mix(it), ...mix(seq[(p + 1) % k])];
      q = fin(R, it, pool, ikey, cardItem, {
        say: `${ORD[p][0].toLocaleUpperCase('tr') + ORD[p].slice(1)} kutuda ne vardı?`, stem: boxRow(null, k, 'kutu', p),
        explain: `${ORD[p][0].toLocaleUpperCase('tr') + ORD[p].slice(1)} kutuda ${RENK_ADI[it.c]} ${SEKIL_ADI[it.t]} vardı.`
      });
    } else if (kind === 'renk') {
      const p = R.int(0, k - 1), it = seq[p];
      const pool = [...seq.filter((_, j) => j !== p), ...unusedT.map(t => ({ t, c: 'gri' }))];
      q = fin(R, it, pool, a => a.t, a => BS.one({ t: a.t, f: 'bos' }), {
        say: `${RENK_ADI[it.c][0].toLocaleUpperCase('tr') + RENK_ADI[it.c].slice(1)} olan hangi şekildi?`, stem: swatch(it.c),
        explain: `${RENK_ADI[it.c][0].toLocaleUpperCase('tr') + RENK_ADI[it.c].slice(1)} renkli olan ${SEKIL_ADI[it.t]} idi.`
      });
    } else { // sonra
      const p = R.int(0, k - 2), it = seq[p], nx = seq[p + 1];
      const pool = [...seq.filter((_, j) => j !== p + 1), ...mix(nx), ...mix(it)];
      q = fin(R, nx, pool, ikey, cardItem, {
        say: `${RENK_ADI[it.c][0].toLocaleUpperCase('tr') + RENK_ADI[it.c].slice(1)} şekilden hemen sonra hangisi vardı?`, stem: swatch(it.c),
        explain: `${RENK_ADI[it.c][0].toLocaleUpperCase('tr') + RENK_ADI[it.c].slice(1)} ${SEKIL_ADI[it.t]}den hemen sonra ${RENK_ADI[nx.c]} ${SEKIL_ADI[nx.t]} geliyordu.`
      });
    }
    if (q) q.memory = memory;
    return q;
  });

  /* =====================================================================
     5) YÖN-HAFIZA — yön ve biçim (uzun-kısa) hatırlama (memory)
     ===================================================================== */
  const YT = { balik: { ad: 'Balık', fiil: 'bakıyordu' }, ok: { ad: 'Ok', fiil: 'gösteriyordu' }, bayrak: { ad: 'Bayrak', fiil: 'bakıyordu' } };
  const DAD = ['sağa', 'aşağıya', 'sola', 'yukarıya']; // d: 0 sağ, 1 aşağı, 2 sol, 3 yukarı
  /** Yönlü nesne (balık siluet, ok, bayrak). len: uzunluk çarpanı (balık/ok). */
  function objG(type, d, len, x, y, r, c) {
    const col = C[c] || c, sw = 2.6 / r;
    if (type === 'balik') {
      const L = len, rot = d === 1 ? 90 : d === 3 ? 270 : 0, mir = d === 2;
      return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${mir ? -r : r} ${r})">` +
        `<path d="M${-.5 * L},0 L${-1.05 * L},-.5 L${-1.05 * L},.5Z" fill="${col}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>` +
        `<path d="M${.95 * L},0 C${.55 * L},-.6 ${-.35 * L},-.6 ${-.6 * L},0 C${-.35 * L},.6 ${.55 * L},.6 ${.95 * L},0Z" fill="${col}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>` +
        `<circle cx="${.6 * L}" cy="-.12" r=".09" fill="${INK}"/></g>`;
    }
    if (type === 'ok') {
      const rot = { 3: 0, 0: 90, 1: 180, 2: 270 }[d];
      const pts = BS.P.ok.map(([px, py]) => `${px},${f1(py * len * 100) / 100}`).join(' ');
      return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${r})"><polygon points="${pts}" fill="${col}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/></g>`;
    }
    return shape({ t: 'bayrak', x, y, r, c: col, rot: d === 1 ? 90 : d === 3 ? 270 : 0, mir: d === 2, sw: 2.6 });
  }
  reg('yon-hafiza', 'Yön ve biçim hatırlama', 'Hangi yöne bakıyordu?', (level, R) => {
    if (level < 3) {
      const types = R.shuffle(['balik', 'ok', 'bayrak']), cols = R.sample(ANA_RENKLER, 3);
      const dirs = types.map(() => level === 1 ? R.pick([0, 2]) : R.int(0, 3));
      let b = '';
      types.forEach((t, i) => { b += cell(i * 100, 0, 100, 100) + objG(t, dirs[i], 1, i * 100 + 50, 50, 30, cols[i]); });
      const qi = R.int(0, 2), t = types[qi];
      return fin(R, dirs[qi], [0, 1, 2, 3], d => d, d => box(objG(t, d, 1, 50, 50, 32, cols[qi])), {
        say: `${YT[t].ad} hangi yöne ${YT[t].fiil}?`, stem: '',
        explain: `${YT[t].ad} ${DAD[dirs[qi]]} ${YT[t].fiil}. Yanlış seçeneklerde başka yöne dönmüş.`,
        memory: { show: svg(300, 100, b), ms: level === 1 ? 6000 : 5500, say: 'Bu nesnelere ve baktıkları yöne iyi bak!' }
      });
    }
    const t = R.pick(['balik', 'ok']), [dl, ds] = R.sample([0, 1, 2, 3], 2), [cl, cs2] = R.sample(ANA_RENKLER, 2);
    const LONG = 1.5, SHORT = .6, order = R.chance(.5);
    const objs = [{ l: LONG, d: dl, c: cl }, { l: SHORT, d: ds, c: cs2 }];
    const placed = order ? objs : objs.slice().reverse();
    let b = '';
    placed.forEach((o, i) => { b += cell(i * 130, 0, 130, 100) + objG(t, o.d, o.l, i * 130 + 65, 50, 27, o.c); });
    const askLong = R.chance(.5), tgt = askLong ? objs[0] : objs[1];
    const combos = []; for (const l of [LONG, SHORT]) for (let d = 0; d < 4; d++) combos.push({ l, d });
    const nm = YT[t].ad.toLowerCase();
    return fin(R, { l: tgt.l, d: tgt.d }, combos, o => o.l + '-' + o.d, o => box(objG(t, o.d, o.l, 50, 50, 27, tgt.c)), {
      say: `${askLong ? 'Uzun' : 'Kısa'} olan ${nm} hangisiydi?`, stem: '',
      explain: `${askLong ? 'Uzun' : 'Kısa'} olan ${nm} ${DAD[tgt.d]} ${YT[t].fiil}. Hem yönü hem de uzun mu kısa mı olduğu doğru olmalı.`,
      memory: { show: svg(260, 100, b), ms: 6000, say: 'Uzun ve kısa nesnelere, baktıkları yöne iyi bak!' }
    });
  });

  /* =====================================================================
     6) DÖNÜŞÜM — büyüme, küçülme, azalma, bölünme; sıradaki hangisi?
     ===================================================================== */
  const DSH = ['daire', 'kare', 'ucgen', 'yildiz', 'kalp', 'elmas', 'altigen', 'besgen'];
  const LAYD = { 1: [[0, 0]], 2: [[-.45, 0], [.45, 0]], 3: [[-.45, .38], [.45, .38], [0, -.4]], 4: [[-.42, -.42], [.42, -.42], [-.42, .42], [.42, .42]], 5: [[-.45, -.45], [.45, -.45], [0, 0], [-.45, .45], [.45, .45]] };
  const cluster = (n, r, sp) => LAYD[n].map(([dx, dy]) => shape({ t: sp.t, c: sp.c, f: sp.f, x: 50 + dx * 43, y: 50 + dy * 43, r, sw: 2.6 })).join('');
  const DLINES = ['M0,-1.2 L0,1.2', 'M-1.2,0 L1.2,0', 'M-1.2,-1.2 L1.2,1.2', 'M-1.2,1.2 L1.2,-1.2'];
  const SHW = [.75, .5, .25, 0], RS = [12, 22, 32, 42];
  function divided(sp) {
    const id = nid(), lines = DLINES.filter((_, i) => sp.m >> i & 1).map(d => `<path d="${d}" stroke="${INK}" stroke-width=".07" fill="none" stroke-linecap="round"/>`).join('');
    return shape({ t: sp.t, c: hexMix(C[sp.c], .45), x: 50, y: 50, r: 36, sw: 3 }) +
      `<g transform="translate(50 50) scale(36)"><clipPath id="${id}">${shapePath(sp.t, '')}</clipPath><g clip-path="url(#${id})">${lines}</g></g>`;
  }
  reg('donusum', 'Büyüme, küçülme, azalma', 'Sıradaki hangisi?', (level, R) => {
    const t = R.pick(DSH), c = R.pick(ANA_RENKLER), f = R.pick(['dolu', 'cizgili', 'noktali']);
    const base = { t, c, f };
    const others = () => [{ ...base, t: R.pick(DSH.filter(x => x !== t)) }, { ...base, c: R.pick(ANA_RENKLER.filter(x => x !== c)) }];
    const kind = R.pick(level === 1 ? ['buyume', 'azalma'] : level === 2 ? ['bolunme', 'kucul', 'cogalma'] : ['golge', 'azalBuyu']);
    let steps, ans, pool, draw, say, why, key = a => JSON.stringify(a);
    const one = r => sp => shape({ t: sp.t, c: sp.c, f: sp.f, x: 50, y: 50, r: sp.r, sw: 3 });
    if (kind === 'buyume' || kind === 'kucul') {
      const up = kind === 'buyume', rs = up ? [12, 22, 32, 42] : [42, 32, 22, 12];
      steps = rs.slice(0, 3).map(r => ({ ...base, r })); ans = { ...base, r: rs[3] };
      pool = [...rs.slice(0, 3).map(r => ({ ...base, r })), ...others().map(o => ({ ...o, r: rs[3] })), ...others().map(o => ({ ...o, r: rs[3] }))];
      draw = one(); say = 'Sıradaki şekil hangisi olmalı?';
      why = up ? 'Şekil her adımda biraz daha büyüyor. Sıradaki, bir adım daha büyük olan.' : 'Şekil her adımda biraz daha küçülüyor. Sıradaki, bir adım daha küçük olan.';
    } else if (kind === 'azalma' || kind === 'cogalma') {
      const dec = kind === 'azalma', n0 = dec ? R.int(4, 5) : R.int(1, 2), d = dec ? -1 : 1;
      steps = [0, 1, 2].map(i => ({ ...base, n: n0 + d * i })); ans = { ...base, n: n0 + 3 * d };
      pool = [1, 2, 3, 4, 5].map(n => ({ ...base, n })).concat(others().map(o => ({ ...o, n: ans.n })));
      draw = sp => cluster(sp.n, 13, sp); say = 'Sıradaki resimde kaç şekil olmalı?';
      why = dec ? 'Her adımda bir şekil eksiliyor. Sıradakinde bir tane daha az olmalı.' : 'Her adımda bir şekil daha ekleniyor. Sıradakinde bir tane daha fazla olmalı.';
    } else if (kind === 'bolunme') {
      steps = [0, 1, 3].map(m => ({ ...base, m })); ans = { ...base, m: 15 };
      pool = [3, 12, 7, 11, 13, 14, 5, 10].map(m => ({ ...base, m }));
      draw = divided; say = 'Şekil parçalara bölünüyor. Sıradaki hangisi?';
      why = 'Şekil önce bir, sonra iki, sonra dört parçaya bölündü. Sıradakinde parçalar yine ikiye katlanıp sekiz parça olur.';
    } else if (kind === 'golge') {
      const up = R.chance(.5), idx = up ? [0, 1, 2, 3] : [3, 2, 1, 0], col = C[c];
      const sp = i => ({ ri: i, si: i });
      steps = idx.slice(0, 3).map(sp); ans = sp(idx[3]);
      pool = []; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) pool.push({ ri: a, si: b });
      draw = o => shape({ t, c: hexMix(col, SHW[o.si]), x: 50, y: 50, r: RS[o.ri], f: 'dolu', sw: 3 });
      say = 'Şekil hem değişiyor hem de renk değişiyor. Sıradaki hangisi?';
      why = up ? 'Şekil her adımda hem büyüyor hem de rengi koyulaşıyor. Sıradaki hem en büyük hem en koyu olmalı.'
        : 'Şekil her adımda hem küçülüyor hem de rengi açılıyor. Sıradaki hem en küçük hem en açık olmalı.';
    } else { // azalBuyu
      const rev = R.chance(.5), st = [[4, 14], [3, 16], [2, 19], [1, 34]], seqn = rev ? st.slice().reverse() : st;
      steps = seqn.slice(0, 3).map(([n, r]) => ({ ...base, n, r })); ans = { ...base, n: seqn[3][0], r: seqn[3][1] };
      pool = [[1, 14], [1, 19], [1, 26], [1, 34], [2, 16], [2, 19], [3, 12], [3, 16], [3, 19], [4, 12], [4, 14], [4, 18]].map(([n, r]) => ({ ...base, n, r }))
        .concat(others().map(o => ({ ...o, n: ans.n, r: ans.r })));
      draw = sp => cluster(sp.n, sp.r, sp); say = 'Şekillerin sayısı ve büyüklüğü değişiyor. Sıradaki hangisi?';
      why = rev ? 'Her adımda bir şekil daha ekleniyor ama şekiller küçülüyor. Sıradakinde şekiller daha çok ve daha küçük.'
        : 'Her adımda bir şekil azalıyor ama kalanlar büyüyor. Sıradakinde şekil daha az ve daha büyük.';
    }
    const arrow = x => `<path d="M${x + 5} 50 H${x + 22} M${x + 15} 42 L${x + 23} 50 L${x + 15} 58" stroke="#4a6283" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    let b = '';
    steps.forEach((sp, i) => { const x = i * 128; b += `<g transform="translate(${x} 0)">${cell(0, 0, 100, 100)}${draw(sp)}</g>${arrow(x + 100)}`; });
    b += `<g transform="translate(384 0)">${qbox(0, 0, 100, 100)}</g>`;
    return fin(R, ans, pool, key, sp => box(draw(sp)), { say, stem: svg(484, 100, b), explain: why });
  });

  /* =====================================================================
     7) TAMAMLA — yarısı/çeyreği gizlenmiş desenli şekil
     ===================================================================== */
  const TSH = ['daire', 'kare', 'altigen', 'yildiz', 'kalp', 'besgen', 'elmas'];
  const HID = { sol: [0, 2], sag: [1, 3], ust: [0, 1], alt: [2, 3], q0: [0], q1: [1], q2: [2], q3: [3] };
  const KIND_NEXT = { V: 'H', H: 'V', D1: 'D2', D2: 'D1', N: 'Q', Q: 'N', R: 'V' };
  const qrect = q => `<rect x="${q % 2 ? 0 : -2}" y="${q > 1 ? 0 : -2}" width="2" height="2"/>`;
  function patSvg(sp) {
    const { k, c1, c2, w, ph } = sp;
    let s = `<rect x="-2" y="-2" width="4" height="4" fill="${c2}"/>`;
    if (k === 'V' || k === 'H' || k === 'D1' || k === 'D2') {
      let r = '';
      for (let i = -10; i <= 10; i += 2) r += `<rect x="${f1((i * w + ph) * 1000) / 1000}" y="-3" width="${w}" height="6" fill="${c1}"/>`;
      s += `<g transform="rotate(${{ V: 0, H: 90, D1: 45, D2: -45 }[k]})">${r}</g>`;
    } else if (k === 'N') {
      const sp2 = w * 1.8;
      for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) s += `<circle cx="${f1((i * sp2 + ph) * 1000) / 1000}" cy="${f1((j * sp2 + ph) * 1000) / 1000}" r="${f1(w * 45) / 100}" fill="${c1}"/>`;
    } else if (k === 'Q') {
      for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) if (((i + j) & 1) === 0) s += `<rect x="${f1((i * w + ph) * 1000) / 1000}" y="${f1((j * w + ph) * 1000) / 1000}" width="${w}" height="${w}" fill="${c1}"/>`;
    } else {
      for (let i = 9; i >= 0; i--) { const r = i * w + ph; if (r > 0) s += `<circle cx="0" cy="0" r="${f1(r * 1000) / 1000}" fill="${i % 2 === 0 ? c1 : c2}"/>`; }
    }
    return s;
  }
  function tamamlaSvg(t, sp, hid, cand, id) {
    const vis = [0, 1, 2, 3].filter(q => !hid.includes(q));
    const hc = hid.reduce((a, q) => [a[0] + (q % 2 ? 1 : -1), a[1] + (q > 1 ? 1 : -1)], [0, 0]).map(v => v / hid.length * .55);
    return `<g transform="translate(50 50) scale(38)"><clipPath id="${id}a">${shapePath(t, '')}</clipPath>` +
      `<clipPath id="${id}v">${vis.map(qrect).join('')}</clipPath><clipPath id="${id}h">${hid.map(qrect).join('')}</clipPath>` +
      `<g clip-path="url(#${id}a)"><g clip-path="url(#${id}v)">${patSvg(sp)}</g>` +
      (cand ? `<g clip-path="url(#${id}h)">${patSvg(cand)}</g>` : `<g clip-path="url(#${id}h)"><rect x="-2" y="-2" width="4" height="4" fill="#fff7d6"/></g>`) + '</g>' +
      shapePath(t, `fill="none" stroke="${INK}" stroke-width="${3 / 38}" stroke-linejoin="round"`) +
      (cand ? '' : `<text x="${f1(hc[0] * 100) / 100}" y="${f1(hc[1] * 100) / 100 + .2}" text-anchor="middle" font-size=".6" font-weight="800" fill="#f0a500" font-family="Baloo 2, system-ui">?</text>`) + '</g>';
  }
  reg('tamamla', 'Şekli tamamla', 'Eksik parça hangisi?', (level, R) => {
    const kinds = level === 1 ? ['V', 'H', 'D1', 'D2'] : level === 2 ? ['V', 'H', 'D1', 'D2', 'N', 'Q'] : ['V', 'H', 'D1', 'D2', 'N', 'Q', 'R'];
    const k = R.pick(kinds), t = R.pick(TSH), w = f1(R.pick([.22, .26, .3]) * 100) / 100;
    const c1 = C[R.pick(['kirmizi', 'mavi', 'yesil', 'mor', 'turuncu'])];
    const c2 = R.pick(level === 1 ? ['#ffffff', '#ffe08a'] : ['#ffffff', '#ffe08a', '#d9f2d9']);
    const period = k === 'N' ? w * 1.8 : k === 'Q' ? w * 2 : w * 2;
    const ph = f1(R.f() * (k === 'N' ? w * 1.8 : w * 2) * 100) / 100;
    const sp = { k, c1, c2, w, ph };
    const hidKey = level === 3 ? R.pick(['q0', 'q1', 'q2', 'q3', 'sol', 'sag', 'ust', 'alt']) : R.pick(['sol', 'sag', 'ust', 'alt']);
    const hid = HID[hidKey];
    const rd = v => f1(v * 1000) / 1000;
    const shiftPh = k === 'N' ? rd(ph + w * .9) : k === 'Q' ? rd(ph + w * .5) : rd((ph + w * .5) % (w * 2));
    const pool = [{ ...sp, ph: shiftPh }, { ...sp, c1: c2, c2: c1 }, { ...sp, w: rd(w * 1.6) }, { ...sp, k: KIND_NEXT[k] }, { ...sp, k: KIND_NEXT[k], ph: shiftPh }];
    if (period <= 0) return null;
    const why = {
      V: 'Dikey çizgiler eksik kısımda da aynı aralıkla ve aynı renk sırasıyla devam eder.', H: 'Yatay çizgiler eksik kısımda da aynı aralıkla ve aynı renk sırasıyla devam eder.',
      D1: 'Eğik çizgiler eksik kısımda da aynı yönde ve aynı aralıkla devam eder.', D2: 'Eğik çizgiler eksik kısımda da aynı yönde ve aynı aralıkla devam eder.',
      N: 'Noktalar eksik kısımda da aynı aralıkla, sıra bozulmadan devam eder.', Q: 'Damalar eksik kısımda da sırayla devam eder.',
      R: 'Halkalar ortadan dışarı doğru aynı sırayla ve aynı kalınlıkta devam eder.'
    }[k];
    return fin(R, sp, pool, a => JSON.stringify(a), a => svg(100, 100, cell(0, 0, 100, 100) + tamamlaSvg(t, sp, hid, a, nid())), {
      say: 'Soru işaretli yere hangi parça gelmeli?', stem: svg(100, 100, cell(0, 0, 100, 100) + tamamlaSvg(t, sp, hid, null, nid()), 'sm'),
      explain: 'Görünen kısımdaki desene bak. ' + why + ' Diğer seçeneklerde desen kopuyor.'
    });
  });

  /* =====================================================================
     8) KÜP-RENK — izometrik küp yapıları; üstten görünüş / döndürme (yükseklik haritası + renk)
     ===================================================================== */
  const KC = [{ n: 'kirmizi', deco: 0 }, { n: 'mavi', deco: 1 }, { n: 'sari', deco: 2 }, { n: 'yesil', deco: 3 }];
  const kHex = i => C[KC[i].n];
  function decor(pts, deco) {
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const id = nid(), sp = Math.max(4, (x1 - x0) / 6), p = pts.map(q => `${f1(q[0])},${f1(q[1])}`).join(' ');
    let m = '';
    if (deco === 1) {
      for (let o = -(y1 - y0); o <= x1 - x0; o += sp) m += `M${f1(x0 + o)} ${f1(y1)}L${f1(x0 + o + (y1 - y0))} ${f1(y0)}`;
      m = `<path d="${m}" stroke="#000" stroke-opacity=".38" stroke-width="${f1(sp * .22)}" fill="none"/>`;
    } else if (deco === 2) {
      for (let x = x0 + sp / 2; x < x1; x += sp) for (let y = y0 + sp / 2; y < y1; y += sp) m += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(sp * .2)}" fill="#000" fill-opacity=".4"/>`;
    } else {
      for (let y = y0 + sp / 2; y < y1; y += sp * .9) m += `M${f1(x0)} ${f1(y)}H${f1(x1)}`;
      m = `<path d="${m}" stroke="#000" stroke-opacity=".38" stroke-width="${f1(sp * .22)}" fill="none"/>`;
    }
    return `<clipPath id="${id}"><polygon points="${p}"/></clipPath><g clip-path="url(#${id})">${m}</g>`;
  }
  const faceSvg = (pts, hex, deco, sw = 1.6) => {
    const p = pts.map(q => `${f1(q[0])},${f1(q[1])}`).join(' ');
    return `<polygon points="${p}" fill="${hex}"/>${deco ? decor(pts, deco) : ''}<polygon points="${p}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  };
  /** İzometrik çizim (arka→ön sırayla); n>0 ise zemin ızgarası. cubes: {x,y,z,c} */
  function isoInner(cubes, n, W, H, pad, maxSc) {
    const I = (x, y, z) => [(x - y) * .866, (x + y) * .5 - z], has = new Map(cubes.map(q => [`${q.x},${q.y},${q.z}`, q]));
    const faces = [];
    for (const q of cubes.slice().sort((a, b) => a.x - b.x || a.y - b.y || a.z - b.z)) {
      const { x, y, z, c } = q;
      if (!has.has(`${x},${y},${z + 1}`)) faces.push({ p: [I(x, y, z + 1), I(x + 1, y, z + 1), I(x + 1, y + 1, z + 1), I(x, y + 1, z + 1)], c, k: 1 });
      if (!has.has(`${x},${y + 1},${z}`)) faces.push({ p: [I(x, y + 1, z), I(x + 1, y + 1, z), I(x + 1, y + 1, z + 1), I(x, y + 1, z + 1)], c, k: .8 });
      if (!has.has(`${x + 1},${y},${z}`)) faces.push({ p: [I(x + 1, y, z), I(x + 1, y + 1, z), I(x + 1, y + 1, z + 1), I(x + 1, y, z + 1)], c, k: .62 });
    }
    const floor = n ? [I(0, 0, 0), I(n, 0, 0), I(n, n, 0), I(0, n, 0)] : [];
    const all = [...floor, ...faces.flatMap(f => f.p)];
    const mnx = Math.min(...all.map(a => a[0])), mxx = Math.max(...all.map(a => a[0])), mny = Math.min(...all.map(a => a[1])), mxy = Math.max(...all.map(a => a[1]));
    const sc = Math.min((W - 2 * pad) / (mxx - mnx), (H - 2 * pad) / (mxy - mny), maxSc);
    const ox = (W - (mxx - mnx) * sc) / 2 - mnx * sc, oy = (H - (mxy - mny) * sc) / 2 - mny * sc;
    const T = ([a, b]) => [ox + a * sc, oy + b * sc];
    let s = '';
    if (n) {
      s += `<polygon points="${floor.map(T).map(q => `${f1(q[0])},${f1(q[1])}`).join(' ')}" fill="#eef3fa" stroke="#aab8cf" stroke-width="1.4"/>`;
      for (let i = 1; i < n; i++) {
        const a = T(I(i, 0, 0)), b = T(I(i, n, 0)), c = T(I(0, i, 0)), d = T(I(n, i, 0));
        s += `<path d="M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}M${f1(c[0])} ${f1(c[1])}L${f1(d[0])} ${f1(d[1])}" stroke="#c9d3e3" stroke-width="1"/>`;
      }
    }
    for (const f of faces) s += faceSvg(f.p.map(T), f.k === 1 ? kHex(f.c) : hexDark(kHex(f.c), f.k), KC[f.c].deco, 1.5);
    return s;
  }
  /** Üstten görünüş: 45° döndürülmüş kare ızgara (izometrik görünümle aynı yönlenme) */
  function topInner(tv, n) {
    const q = 46 / n;
    let s = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const cx = 50 + (x - y) * q, cy = 4 + q + (x + y) * q, pts = [[cx, cy - q], [cx + q, cy], [cx, cy + q], [cx - q, cy]], c = tv[y][x];
      s += c < 0 ? `<polygon points="${pts.map(a => a.map(f1).join(',')).join(' ')}" fill="#f3f6fb" stroke="#c9d3e3" stroke-width="1.4" stroke-dasharray="3 3"/>` : faceSvg(pts, kHex(c), KC[c].deco, 1.8);
    }
    return s;
  }
  const tkey = m => m.map(r => r.join(',')).join('/');
  const grid = (n, f) => Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => f(x, y)));
  const gT = {
    transpose: m => grid(m.length, (x, y) => m[x][y]), rot180: m => grid(m.length, (x, y) => m[m.length - 1 - y][m.length - 1 - x]),
    flipX: m => grid(m.length, (x, y) => m[y][m.length - 1 - x]), flipY: m => grid(m.length, (x, y) => m[m.length - 1 - y][x]),
    cw: m => grid(m.length, (x, y) => m[m.length - 1 - x][y]), ccw: m => grid(m.length, (x, y) => m[x][m.length - 1 - y])
  };
  const colNames = i => RENK_ADI[KC[i].n];
  const kSwatch = i => svg(100, 100, cell(0, 0, 100, 100) + faceSvg([[18, 18], [82, 18], [82, 82], [18, 82]], kHex(i), KC[i].deco, 2.5));

  reg('kup-renk', 'Küp yapıları', 'Üstten bak, döndür', (level, R) => {
    if (level === 1) { // tek sütun: en üstteki küpün rengi
      const h = R.int(2, 4), cc = Array.from({ length: h }, () => R.int(0, 3));
      const cubes = cc.map((c, z) => ({ x: 0, y: 0, z, c })), top = cc[h - 1];
      return fin(R, top, [0, 1, 2, 3], i => i, kSwatch, {
        say: 'Bu yapıya tam üstten bakınca hangi rengi görürsün?', stem: svg(200, 170, isoInner(cubes, 0, 200, 170, 10, 46), 'sm'),
        explain: `Üstten bakınca yalnız en üstteki küp görünür. En üstteki küp ${colNames(top)}.`
      });
    }
    const plate = level === 3 && R.chance(.5);
    if (plate) { // düz yapı: saat yönünde çeyrek dönme
      const n = 3, pm = grid(n, () => -1), cnt = R.int(5, 7), cellsIdx = R.sample([...Array(9).keys()], cnt), pal = R.sample([0, 1, 2, 3], 3);
      for (const i of cellsIdx) pm[Math.floor(i / 3)][i % 3] = R.pick(pal);
      const ans = gT.cw(pm), mk = m => { const cb = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x] >= 0) cb.push({ x, y, z: 0, c: m[y][x] }); return cb; };
      // çeldirici: doğru cevapta tek karenin rengi değişik
      const wrongC = grid(n, (x, y) => ans[y][x]), wc = R.int(0, 8);
      if (wrongC[Math.floor(wc / 3)][wc % 3] >= 0) wrongC[Math.floor(wc / 3)][wc % 3] = R.pick([0, 1, 2, 3].filter(v => v !== wrongC[Math.floor(wc / 3)][wc % 3]));
      const pool = [gT.ccw(pm), gT.rot180(pm), gT.transpose(pm), gT.flipX(pm), gT.flipY(pm), wrongC];
      const arrowSvg = '<path d="M228 64.2 A24 24 0 1 1 219.2 97" stroke="#4a6283" stroke-width="5" fill="none" stroke-linecap="round"/><polygon points="214.7,89.2 214,100 224.4,94" fill="#4a6283" stroke="#4a6283" stroke-width="2" stroke-linejoin="round"/>';
      return fin(R, ans, pool, tkey, m => svg(100, 100, cell(0, 0, 100, 100) + isoInner(mk(m), n, 100, 100, 7, 40)), {
        say: 'Bu yapıyı yukarıdan bakınca saat yönünde çeyrek tur çevirirsek hangisi olur?',
        stem: svg(270, 170, isoInner(mk(pm), n, 200, 170, 8, 46) + arrowSvg, 'sm'),
        explain: 'Yapıyı, saatin dönen ibreleri gibi çeyrek tur çeviriyoruz. Her küp renkleriyle birlikte yer değiştirir; sağdaki sütun alta, alttaki sütun sola gelir.'
      });
    }
    // üstten görünüş: basamaklı yapı (arkadan öne yükseklik azalır; tüm üst yüzler görünür)
    const n = level === 2 ? 2 : 3, maxH = level === 2 ? 2 : 3;
    const h = grid(n, () => 0), cc = grid(n, () => []);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let v = (x === 0 && y === 0) ? R.int(1, maxH) : R.int(0, maxH);
      if (y > 0) v = Math.min(v, h[y - 1][x]);
      if (x > 0) v = Math.min(v, h[y][x - 1]);
      h[y][x] = v; cc[y][x] = Array.from({ length: v }, () => R.int(0, 3));
    }
    const occ = h.flat().filter(v => v > 0).length;
    if (occ < (n === 2 ? 3 : 5)) return null;
    const tv = grid(n, (x, y) => h[y][x] ? cc[y][x][h[y][x] - 1] : -1);
    if (new Set(tv.flat().filter(v => v >= 0)).size < 2) return null;
    const low = grid(n, (x, y) => h[y][x] >= 2 ? cc[y][x][h[y][x] - 2] : tv[y][x]);
    const one = tv.map(r => r.slice()), sw = tv.map(r => r.slice());
    const occCells = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (tv[y][x] >= 0) occCells.push([x, y]);
    const [px, py] = R.pick(occCells); one[py][px] = R.pick([0, 1, 2, 3].filter(v => v !== tv[py][px]));
    const [a, b] = R.sample(occCells, 2); [sw[a[1]][a[0]], sw[b[1]][b[0]]] = [sw[b[1]][b[0]], sw[a[1]][a[0]]];
    const cubes = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let z = 0; z < h[y][x]; z++) cubes.push({ x, y, z, c: cc[y][x][z] });
    const pool = [gT.transpose(tv), gT.rot180(tv), gT.flipX(tv), gT.flipY(tv), low, one, sw];
    return fin(R, tv, pool, tkey, m => svg(100, 100, cell(0, 0, 100, 100) + topInner(m, n)), {
      say: 'Bu yapıya tam yukarıdan bakınca hangisini görürsün?', stem: svg(200, 170, isoInner(cubes, n, 200, 170, 8, 46), 'sm'),
      explain: 'Yukarıdan bakınca her sütunun yalnız en üstteki küpü görünür; alttaki küpler görünmez. Küplerin yerleri yapıdaki gibi kalır, boş yerler boş görünür.'
    });
  });
}
