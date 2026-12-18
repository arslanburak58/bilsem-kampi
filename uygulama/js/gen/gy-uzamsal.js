/* gy-uzamsal.js — Genel yetenek: uzamsal düşünme soruları
   dondurme, ayna, simetri, golge, parca-butun, kup-sayma, ustten-bakis, kagit-katlama, sekil-sayma
   Kaynak: research_notes/BİLSEM süreci ve soru tipleri/genel_yetenek_soru_tipleri.md
   (bölüm 3.6–3.14, 3.17 ve "Inferences" altındaki zorluk/süre tablosu).
   Seçenek benzersizliği: her seçenek geometrik/mantıksal bir anahtarla karşılaştırılır (şekil köşe noktaları,
   ızgara dizesi, delik kümesi); çakışan çeldirici elenir, yetmezse soru yeniden üretilir (deneme sınırı var). */
'use strict';
{
  const { shape, svg, cell, qbox, ANA_RENKLER, KIRAL, P, C, RENK_ADI, SEKIL_ADI } = BS;
  const INK = '#1d1d1f', GROUP = 'Uzamsal düşünme';
  const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const colOf = n => C[n] || n;
  const num = n => `<span style="font-size:2.6em;font-weight:800;line-height:1">${n}</span>`;
  const sum2 = g => g.flat().reduce((a, b) => a + b, 0);

  /* ---------------- Ortak yardımcılar ---------------- */

  /** Doğru + 3 çeldirici seçer. must: her listeden en az bir çeldirici (farklı türler), extra: ek havuz.
      key: eşitlik anahtarı; çakışanlar elenir. Yetmezse hata fırlatır (gen yeniden dener). */
  function pick3(R, correct, key, must, extra = [], n = 4) {
    const ck = key(correct), seen = new Set([ck]), ds = [];
    const take = c => { const k = key(c); if (seen.has(k)) return false; seen.add(k); ds.push(c); return true; };
    for (const lst of R.shuffle(must.filter(l => l.length))) {
      if (ds.length >= n - 1) break;
      for (const c of R.shuffle(lst)) if (take(c)) break;
    }
    for (const c of R.shuffle([...must.flat(), ...extra])) { if (ds.length >= n - 1) break; take(c); }
    if (ds.length < n - 1) throw new Error('yetersiz çeldirici');
    const items = R.shuffle([correct, ...ds]);
    return { items, answer: items.findIndex(v => key(v) === ck) };
  }

  /** make işlevini deneme sınırıyla sarar: hata ya da geçersiz soru olursa yeniden üretir. */
  function gen(fn) {
    return function (level, R) {
      let err = null;
      for (let i = 0; i < 60; i++) {
        try {
          const q = fn(level, R);
          if (q && Array.isArray(q.options) && q.options.length === 4 && new Set(q.options).size === 4 &&
            Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4 && q.say && q.explain) return q;
        } catch (e) { err = e; }
      }
      throw err || new Error('geçerli soru üretilemedi');
    };
  }

  /** Köşeleri #rrggbb olan rengi beyaza (f>0) ya da siyaha (f<0) doğru karıştırır. */
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16), t = f < 0 ? 0 : 255, k = Math.abs(f);
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.round(v + (t - v) * k).toString(16).padStart(2, '0')).join('');
  }

  /** Renk körlüğü için küçük işaret (g: 0-5). sy: dikey ölçek (izometrik üst yüz için). */
  function glyph(g, cx, cy, s, sy = 1) {
    const st = `fill="#fff" stroke="${INK}" stroke-width="1.2"`;
    const b = [
      `<circle r="${s * .55}" ${st}/>`,
      `<rect x="${-s * .5}" y="${-s * .5}" width="${s}" height="${s}" ${st}/>`,
      `<polygon points="0,${-s * .65} ${s * .6},${s * .45} ${-s * .6},${s * .45}" ${st}/>`,
      `<polygon points="0,${-s * .7} ${s * .6},0 0,${s * .7} ${-s * .6},0" ${st}/>`,
      `<path d="M${-s * .6} 0H${s * .6}M0 ${-s * .6}V${s * .6}" stroke="${INK}" stroke-width="2.4" fill="none"/>`,
      `<path d="M${-s * .55} ${-s * .55}L${s * .55} ${s * .55}M${s * .55} ${-s * .55}L${-s * .55} ${s * .55}" stroke="${INK}" stroke-width="2.4" fill="none"/>`
    ][g % 6];
    return `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(1 ${sy})">${b}</g>`;
  }
  const glyphOfColor = name => Math.max(0, ANA_RENKLER.indexOf(name));

  /** Ok çizer (düz çizgi + uç). */
  function arrowLine(x1, y1, x2, y2, color = '#4a6283', w = 3.5) {
    const a = Math.atan2(y2 - y1, x2 - x1), hs = 8;
    const p = (da, d) => `${(x2 - Math.cos(a + da) * d).toFixed(1)},${(y2 - Math.sin(a + da) * d).toFixed(1)}`;
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>` +
      `<polygon points="${x2.toFixed(1)},${y2.toFixed(1)} ${p(.45, hs + 2)} ${p(-.45, hs + 2)}" fill="${color}"/>`;
  }

  /* ---------------- Parça (şekil) geometrisi: döndürme / ayna / gölge anahtarları ---------------- */
  const KP = { // eğri şekiller için anahtar noktalar
    kalp: [[0, .9], [-1, -.28], [1, -.28], [0, -.5], [-.5, -.85], [.5, -.85]],
    ay: [[.25, -.92], [.25, .92], [-.92, 0], [-.45, .6], [-.45, -.6]],
    damla: [[0, -1], [.75, .3], [-.75, .3], [0, .95]],
    daire: [[0, 0]]
  };
  const ptsOf = t => P[t] || KP[t] || [[0, 0]];

  /** Parçanın köşe noktaları (kök koordinat). p = {t,x,y,r,rot,mir} */
  function partPts(p) {
    const th = (p.rot || 0) * Math.PI / 180, cs = Math.cos(th), sn = Math.sin(th), m = p.mir ? -1 : 1;
    return ptsOf(p.t).map(([u, v]) => {
      const a = u * m * p.r, b = v * p.r;
      return [p.x + a * cs - b * sn, p.y + a * sn + b * cs];
    });
  }
  /** Parça anahtarı (köşe kümesi + yarıçap(daire) + renk). */
  function partKey(p, noColor = false) {
    const e = v => Math.round((v + 0.0137) * 10);
    const pts = partPts(p).map(([x, y]) => e(x) + ',' + e(y)).sort().join(';');
    return (p.t === 'daire' ? 'o' + e(p.r) : 'p') + ':' + pts + (noColor ? '' : ':' + (p.c || ''));
  }
  const sceneKey = (parts, noColor = false) => parts.map(p => partKey(p, noColor)).sort().join('#');

  /** Şekil kümesini (100x100 hücre, merkez 50,50) önce yatay aynalar, sonra saat yönünde döndürür. */
  function xfParts(parts, o) {
    const th = (o.rot || 0) * Math.PI / 180, cs = Math.cos(th), sn = Math.sin(th);
    return parts.map(p => {
      let { x, y, rot = 0, mir = false } = p;
      if (o.mir) { x = 100 - x; rot = -rot; mir = !mir; }
      const dx = x - 50, dy = y - 50;
      return { ...p, x: 50 + dx * cs - dy * sn, y: 50 + dx * sn + dy * cs, rot: rot + (o.rot || 0), mir };
    });
  }
  const drawParts = (parts, ink = false) => parts.map(p => shape({ ...p, c: ink ? INK : p.c, sw: ink ? 1 : (p.sw || 3) })).join('');
  const frame = (parts, ink) => svg(100, 100, cell(0, 0, 100, 100) + drawParts(parts, ink));

  /* ---------------- Izgara çizimi ---------------- */
  /** g: 2 boyutlu dizi; v>0 → cols[v-1] renk; v=0 boş; v<0 beyaz boşluk (parça kesiği). */
  function gridBody(g, x0, y0, cs, cols, o = {}) {
    let s = '';
    g.forEach((row, r) => row.forEach((v, c) => {
      const x = x0 + c * cs, y = y0 + r * cs;
      const hide = o.hide && o.hide(r, c);
      const fill = v > 0 ? colOf(cols[v - 1]) : (hide ? '#eef1f6' : '#fff');
      s += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cs.toFixed(1)}" height="${cs.toFixed(1)}" fill="${fill}" stroke="#7d8da6" stroke-width="1"/>`;
      if (v > 0 && o.glyph && o.glyph(v) != null) s += glyph(o.glyph(v), x + cs / 2, y + cs / 2, cs * .2);
    }));
    return s;
  }
  const gkey = g => g.length + 'x' + g[0].length + ':' + g.map(r => r.join(',')).join('/');

  /* =====================================================================================
     DÖNDÜRME
     ===================================================================================== */
  /** Dönme oku: deg derece, cw=true saat yönü. 300x100 şeridin ortasına (150,50) çizilir. */
  function turnIcon(deg, cw) {
    const cx = 150, cy = 50, r = 26, a0 = cw ? -70 : 250, a1 = cw ? a0 + 290 : a0 - 290;
    const pt = a => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
    const [x0, y0] = pt(a0), [x1, y1] = pt(a1), rad = a1 * Math.PI / 180;
    const tx = cw ? -Math.sin(rad) : Math.sin(rad), ty = cw ? Math.cos(rad) : -Math.cos(rad), nx = -ty, ny = tx;
    const f = v => v.toFixed(1);
    return `<path d="M${f(x0)} ${f(y0)} A${r} ${r} 0 1 ${cw ? 1 : 0} ${f(x1)} ${f(y1)}" fill="none" stroke="#4a6283" stroke-width="5" stroke-linecap="round"/>` +
      `<polygon points="${f(x1 + tx * 11)},${f(y1 + ty * 11)} ${f(x1 + nx * 8)},${f(y1 + ny * 8)} ${f(x1 - nx * 8)},${f(y1 - ny * 8)}" fill="#4a6283"/>` +
      `<text x="150" y="57" text-anchor="middle" font-size="18" font-weight="800" fill="#4a6283" font-family="Baloo 2, system-ui">${deg}°</text>`;
  }

  BS.register({
    id: 'dondurme', area: 'genel', group: GROUP, title: 'Döndürme', short: 'Döndürülmüş şekli bul', levels: 3,
    make: gen((level, R) => {
      const cA = R.pick(ANA_RENKLER);
      let parts;
      if (level < 3) {
        const t = R.pick(KIRAL), v = R.pick(P[t]); // siyah nokta: şeklin bir köşesi (izlemeyi kolaylaştırır)
        parts = [{ t, x: 50, y: 50, r: 34, c: cA, rot: 0 }, { t: 'daire', x: 50 + v[0] * 34, y: 50 + v[1] * 34, r: 6, c: INK }];
      } else {
        const [t1, t2] = R.sample(KIRAL, 2), cB = R.pick(ANA_RENKLER.filter(c => c !== cA));
        parts = [{ t: t1, x: 29, y: 50 + R.int(-8, 8), r: 20, c: cA, rot: R.pick([0, 90, 180, 270]) },
          { t: t2, x: 71, y: 50 + R.int(-8, 8), r: 20, c: cB, rot: R.pick([0, 90, 180, 270]) }];
      }
      const turn = level === 1 ? 180 : R.pick([90, 270]);
      const correct = { rot: turn, mir: false };
      const key = tf => sceneKey(xfParts(parts, tf));
      const rots = [0, 90, 180, 270];
      const same = rots.filter(r => r !== turn).map(r => ({ rot: r, mir: false }));
      const mirs = rots.map(r => ({ rot: r, mir: true }));
      const must = level === 1 ? [same] : level === 2 ? [same, mirs] : [[{ rot: turn, mir: true }], mirs, same];
      const ch = pick3(R, correct, key, must);
      const cw = turn !== 270;
      const stem = svg(300, 100, cell(0, 0, 100, 100) + drawParts(parts) + turnIcon(turn === 270 ? 90 : turn, cw) + cell(200, 0, 100, 100) + qbox(200, 0, 100, 100));
      const say = level === 1 ? 'Şekil baş aşağı dönünce hangisi olur?' : turn === 90 ? 'Şekil sağa doğru çeyrek tur dönünce hangisi olur?' : 'Şekil sola doğru çeyrek tur dönünce hangisi olur?';
      const explain = level === 1 ? 'Baş aşağı dönünce şeklin üstü alta, altı üste gelir. Siyah noktaya bak: o da yukarıdan aşağıya geçer.'
        : 'Şekli kâğıttan kaldırmadan çeviriyoruz; ayna gibi ters çevrilmiş olanlar yanlış. Parçaların birbirine göre yeri döndükten sonra da aynı kalır.';
      return { say, stem, options: ch.items.map(tf => frame(xfParts(parts, tf))), answer: ch.answer, cols: 4, explain, time: [30, 38, 45][level - 1] };
    })
  });

  /* =====================================================================================
     AYNA
     ===================================================================================== */
  BS.register({
    id: 'ayna', area: 'genel', group: GROUP, title: 'Ayna görüntüsü', short: 'Aynadaki şekli bul', levels: 3,
    make: gen((level, R) => {
      const axis = level === 1 ? 'v' : R.pick(['v', 'h']); // v: dikey ayna çizgisi, h: yatay
      const n = level === 3 ? 2 : 1, ts = R.sample(KIRAL, n), cs = R.sample(ANA_RENKLER, n);
      const items = ts.map((t, i) => {
        const along = n === 1 ? R.int(38, 62) : (i ? 74 : 26) + R.int(-4, 4); // çizgiye paralel konum
        const away = n === 1 ? R.int(42, 66) : R.int(34, 68);                  // çizgiye uzaklık (büyük = yakın)
        return { t, c: cs[i], r: n === 1 ? 24 : 17, rot: level === 1 ? 0 : R.pick([0, 90, 180, 270]), mir: false,
          x: axis === 'v' ? away : along, y: axis === 'v' ? along : away };
      });
      const mirrorOf = (its, ax) => its.map(p => ax === 'v' ? { ...p, x: 100 - p.x, rot: -(p.rot || 0), mir: !p.mir } : { ...p, y: 100 - p.y, rot: 180 - (p.rot || 0), mir: !p.mir });
      const correct = mirrorOf(items, axis);
      const move = (its, ax) => its.map(p => ax === 'v' ? { ...p, x: 100 - p.x } : { ...p, y: 100 - p.y });
      const noMir = move(items, axis);
      const sameSide = correct.map((p, i) => ({ ...p, x: items[i].x, y: items[i].y }));
      const wrongAxis = mirrorOf(items, axis === 'v' ? 'h' : 'v');
      const pointRefl = items.map(p => ({ ...p, x: 100 - p.x, y: 100 - p.y, rot: (p.rot || 0) + 180 }));
      const extra = [];
      if (n === 2) {
        extra.push([{ ...correct[0], x: correct[1].x, y: correct[1].y }, { ...correct[1], x: correct[0].x, y: correct[0].y }]); // yer değişmiş
        const far = d => correct.map((p, i) => i === 0 ? { ...p, x: Math.min(86, Math.max(14, p.x + (axis === 'v' ? d : 0))), y: Math.min(86, Math.max(14, p.y + (axis === 'h' ? d : 0))) } : p);
        extra.push(far(16), far(-16));
        extra.push([correct[0], noMir[1]], [noMir[0], correct[1]]); // yalnız biri ayna
      }
      const key = its => sceneKey(its);
      const ch = pick3(R, correct, key, [[noMir], [sameSide], [wrongAxis, pointRefl]], extra);
      const line = axis === 'v'
        ? `<line x1="100" y1="2" x2="100" y2="98" stroke="${C.kirmizi}" stroke-width="4" stroke-dasharray="9 6"/>`
        : `<line x1="2" y1="100" x2="98" y2="100" stroke="${C.kirmizi}" stroke-width="4" stroke-dasharray="9 6"/>`;
      const stem = axis === 'v'
        ? svg(200, 100, cell(0, 0, 100, 100) + drawParts(items) + cell(100, 0, 100, 100) + qbox(100, 0, 100, 100) + line)
        : svg(100, 200, cell(0, 0, 100, 100) + drawParts(items) + cell(0, 100, 100, 100) + qbox(0, 100, 100, 100) + line);
      const say = level === 3 ? 'Kırmızı çizgi bir ayna. Şekillerin aynadaki görüntüsü hangisi?' : 'Kırmızı çizgi bir ayna. Şeklin aynadaki görüntüsü hangisi?';
      const explain = (axis === 'v' ? 'Ayna çizgisi dikey: şeklin sağı sola, solu sağa geçer.' : 'Ayna çizgisi yatay: şeklin üstü alta, altı üste geçer.') +
        (n === 2 ? ' Her şekil çizgiden aynı uzaklıkta kalır.' : ' Şekil çizgiden aynı uzaklıkta görünür.');
      return { say, stem: stem.replace('class="fig ', 'class="fig sm '), options: ch.items.map(its => frame(its)), answer: ch.answer, cols: 4, explain, time: [30, 35, 40][level - 1] };
    })
  });

  /* =====================================================================================
     SİMETRİ TAMAMLAMA
     ===================================================================================== */
  BS.register({
    id: 'simetri', area: 'genel', group: GROUP, title: 'Simetri', short: 'Resmin diğer yarısını bul', levels: 3,
    make: gen((level, R) => {
      const n = level === 3 ? 6 : 4;
      const axis = level === 1 ? 'v' : level === 2 ? R.pick(['v', 'h']) : R.pick(['v', 'h', 'd']);
      const cols = R.sample(ANA_RENKLER, level === 1 ? 1 : 2), k = cols.length;
      const given = (r, c) => axis === 'v' ? c < n / 2 : axis === 'h' ? r < n / 2 : r >= c;
      const refl = (r, c) => axis === 'v' ? [r, n - 1 - c] : axis === 'h' ? [n - 1 - r, c] : [c, r];
      const half = rep(n, r => rep(n, c => given(r, c) && R.chance(level === 1 ? .55 : .6) ? R.int(1, k) : 0));
      const complete = src => half.map((row, r) => row.map((v, c) => {
        if (given(r, c)) return v;
        const [sr, sc] = src(r, c);
        return sr >= 0 && sr < n && sc >= 0 && sc < n && given(sr, sc) ? half[sr][sc] : 0;
      }));
      const correct = complete(refl);
      const empties = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!given(r, c)) empties.push([r, c]);
      if (empties.filter(([r, c]) => correct[r][c] > 0).length < 3) throw new Error('desen çok boş');
      const shiftSrc = axis === 'v' ? (r, c) => [r, c - n / 2] : axis === 'h' ? (r, c) => [r - n / 2, c] : null;
      const shifted = shiftSrc ? [complete(shiftSrc)] : [];
      const rotated = [complete((r, c) => [n - 1 - r, n - 1 - c])];
      const oneOff = rep(8, () => {
        const g = correct.map(r => r.slice()), [r, c] = R.pick(empties);
        const alts = rep(k + 1, i => i).filter(v => v !== g[r][c]);
        g[r][c] = R.pick(alts);
        return g;
      });
      const emptyHalf = [half.map(r => r.slice())];
      const ch = pick3(R, correct, gkey, [shifted.length ? shifted : rotated, rotated, oneOff, oneOff], emptyHalf);
      const x0 = 10, y0 = 10, cs = 100 / n, W = 100;
      const opt = { glyph: v => k > 1 && v === 2 ? glyphOfColor(cols[1]) : null };
      const axisLine = (stroke, sw) => axis === 'v' ? `<line x1="${x0 + W / 2}" y1="${y0 - 6}" x2="${x0 + W / 2}" y2="${y0 + W + 6}" stroke="${stroke}" stroke-width="${sw}" stroke-dasharray="8 5"/>`
        : axis === 'h' ? `<line x1="${x0 - 6}" y1="${y0 + W / 2}" x2="${x0 + W + 6}" y2="${y0 + W / 2}" stroke="${stroke}" stroke-width="${sw}" stroke-dasharray="8 5"/>`
          : `<line x1="${x0 - 6}" y1="${y0 - 6}" x2="${x0 + W + 6}" y2="${y0 + W + 6}" stroke="${stroke}" stroke-width="${sw}" stroke-dasharray="8 5"/>`;
      const stem = svg(120, 120, gridBody(half, x0, y0, cs, cols, { ...opt, hide: (r, c) => !given(r, c) }) + axisLine(C.kirmizi, 3.5), 'sm');
      const options = ch.items.map(g => svg(120, 120, gridBody(g, x0, y0, cs, cols, opt) + axisLine('#9aa0a6', 2)));
      const where = axis === 'v' ? 'çizginin öbür yanında, sağ-sol ters' : axis === 'h' ? 'çizginin öbür yanında, alt-üst ters' : 'çizginin öbür yanında, çapraz ayna';
      return { say: 'Kırmızı çizgi bir ayna. Resmin diğer yarısı nasıl boyanmalı?', stem, options, answer: ch.answer, cols: 4,
        explain: `Boyalı kareler ${where} görünür. Yalnız kaydırılmış kopya ya da bir karesi yanlış olan resim doğru değil; kareleri çizgiden aynı uzaklıkta say.`, time: [35, 40, 50][level - 1] };
    })
  });

  /* =====================================================================================
     GÖLGE / SİLUET
     ===================================================================================== */
  const TPL = {
    vert: [[50, 22, 16], [50, 50, 18], [50, 78, 16]], horiz: [[22, 50, 16], [50, 50, 18], [78, 50, 16]],
    tri: [[50, 24, 18], [27, 68, 18], [73, 68, 18]], L: [[28, 26, 17], [28, 60, 17], [62, 60, 17]],
    step: [[24, 76, 16], [50, 50, 17], [76, 24, 16]]
  };
  const TPL4 = {
    sq4: [[30, 30, 19], [70, 30, 19], [30, 70, 19], [70, 70, 19]], T4: [[22, 26, 15], [50, 26, 15], [78, 26, 15], [50, 66, 19]],
    zig: [[20, 72, 15], [42, 44, 15], [64, 66, 15], [82, 34, 15]], chain: [[14, 50, 14], [38, 50, 14], [62, 50, 14], [86, 50, 14]]
  };
  const GOLGE_S = ['daire', 'kare', 'ucgen', 'yildiz', 'kalp', 'altigen', 'elmas'];

  BS.register({
    id: 'golge', area: 'genel', group: GROUP, title: 'Gölge', short: 'Şeklin gölgesini bul', levels: 3,
    make: gen((level, R) => {
      let slots;
      if (level === 1) slots = R.pick(Object.values(TPL)).slice(0, 2);
      else if (level === 2) slots = R.pick(Object.values(TPL));
      else if (R.chance(.7)) slots = R.pick([...Object.values(TPL4), 'plus']) === 'plus' ? [[50, 50, 17], ...R.sample([[50, 19, 14], [50, 81, 14], [19, 50, 14], [81, 50, 14]], 3)] : R.pick(Object.values(TPL4));
      else slots = R.pick(Object.values(TPL));
      const pool = level === 1 ? GOLGE_S : [...GOLGE_S, 'arti', 'besgen', ...KIRAL];
      const ts = R.sample(pool, slots.length), cs = R.sample(ANA_RENKLER, slots.length);
      const parts = slots.map(([x, y, r], i) => ({ t: ts[i], x, y, r, c: cs[i], rot: level === 1 ? 0 : R.pick([0, 90, 180, 270]) }));
      const sil = ps => sceneKey(ps, true);
      const mirror = xfParts(parts, { mir: true });
      if (level > 1 && sil(mirror) === sil(parts)) throw new Error('simetrik gölge');
      const clamp = v => Math.min(88, Math.max(12, v));
      const missing = parts.map((_, i) => parts.filter((__, j) => j !== i));
      const swapped = [], shifted = [], shrunk = [], gap = [];
      parts.forEach((p, i) => {
        for (let k = 0; k < 2; k++) swapped.push(parts.map((q, j) => j === i ? { ...q, t: R.pick(pool.filter(t => t !== p.t)) } : q));
        for (let k = 0; k < 2; k++) {
          const big = () => (R.chance(.5) ? 1 : -1) * R.int(14, 20), sm = () => (R.chance(.5) ? 1 : -1) * R.int(8, 11);
          shifted.push(parts.map((q, j) => j === i ? { ...q, x: clamp(q.x + big()), y: clamp(q.y + (R.chance(.5) ? big() : 0)) } : q));
          gap.push(parts.map((q, j) => j === i ? { ...q, x: clamp(q.x + sm()), y: clamp(q.y + (R.chance(.5) ? sm() : 0)) } : q));
        }
        shrunk.push(parts.map((q, j) => j === i ? { ...q, r: q.r * .62 } : q));
      });
      const rots = [90, 180, 270].map(r => xfParts(parts, { rot: r }));
      let must;
      if (level === 1) must = [missing, swapped, shifted];
      else if (level === 2) must = [[mirror], [...missing, ...shrunk], [...swapped, ...shifted]];
      else must = [[mirror], rots, gap];
      const ch = pick3(R, parts, sil, must, [...missing, ...swapped, ...shifted, ...gap]);
      // doğru cevap = parts'ın kendisi; seçeneklerde gölgesi çizilir
      const explain = level === 3
        ? 'Gölge yalnız siyah biçimdir. Parçaların yönüne, yerine ve aralarındaki boşluğa bak; ayna gibi ters ya da döndürülmüş olanlar yanlış.'
        : 'Gölge yalnız siyah biçimdir, renkler görünmez. Bütün parçalar yerinde ve aynı yönde olmalı; eksik, kaymış ya da ters olan gölge yanlış.';
      return { say: 'Bu şeklin gölgesi hangisi?', stem: svg(100, 100, cell(0, 0, 100, 100) + drawParts(parts), 'sm'),
        options: ch.items.map(ps => frame(ps, true)), answer: ch.answer, cols: 4, explain, time: [20, 25, 30][level - 1] };
    })
  });

  /* =====================================================================================
     EKSİK PARÇA (PARÇA-BÜTÜN)
     ===================================================================================== */
  /** Kural tabanlı desen (n x n, değerler 0..k-1). Kural bağlamdan çıkarılabilir; rastgele gürültü yok. */
  function pattern(type, n, k) {
    const f = {
      halvesV: (r, c) => c < n / 2 ? 0 : 1, halvesH: (r, c) => r < n / 2 ? 0 : 1,
      quad: (r, c) => (r < n / 2 ? 0 : 1) + (c < n / 2 ? 0 : 2), diag: (r, c) => (r + c) % k,
      rows: r => r % k, cols: (r, c) => c % k, tilt: (r, c) => (r * 2 + c) % k,
      rings: (r, c) => Math.min(r, c, n - 1 - r, n - 1 - c) % k, blocks: (r, c) => ((r >> 1) + (c >> 1)) % k
    }[type];
    return rep(n, r => rep(n, c => f(r, c)));
  }
  const rot90 = g => g[0].map((_, c) => g.map(row => row[c]).reverse());
  const flipH = g => g.map(r => r.slice().reverse());
  const flipV = g => g.slice().reverse();
  const nColors = g => new Set(g.flat()).size;

  BS.register({
    id: 'parca-butun', area: 'genel', group: GROUP, title: 'Eksik parça', short: 'Boşluğa uyan parçayı bul', levels: 3,
    make: gen((level, R) => {
      let n, k, type, w, h;
      if (level === 1) { n = 4; k = 2; type = R.pick(['halvesV', 'halvesH']); [w, h] = R.pick([[2, 2], [2, 1], [1, 2]]); if (type === 'halvesV' && w === 1) [w, h] = [2, 2]; if (type === 'halvesH' && h === 1) [w, h] = [2, 2]; }
      else if (level === 2) { n = 4; type = R.pick(['quad', 'diag', 'rows', 'cols', 'tilt']); k = type === 'quad' ? 4 : 3; [w, h] = [2, 2]; }
      else { n = 6; type = R.pick(['diag', 'rings', 'tilt', 'quad', 'blocks']); k = type === 'quad' ? 4 : R.pick([3, 4]); [w, h] = R.pick([[3, 3], [3, 3], [3, 3], [3, 2], [2, 3]]); }
      const names = R.sample(ANA_RENKLER, k), g = pattern(type, n, k);
      let r0, c0;
      if (level === 1) { // tek renk sınırını kesen parça
        if (type === 'halvesV') { c0 = 1; r0 = R.int(0, n - h); } else { r0 = 1; c0 = R.int(0, n - w); }
      } else { r0 = R.int(0, n - h); c0 = R.int(0, n - w); }
      const win = (rr, cc, ww = w, hh = h) => g.slice(rr, rr + hh).map(row => row.slice(cc, cc + ww).map(v => v + 1));
      const piece = win(r0, c0);
      if (nColors(piece) < (level === 1 ? 2 : level === 2 ? 2 : 3)) throw new Error('parça çok sade');
      const shifts = [];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if ((dr || dc) && r0 + dr >= 0 && c0 + dc >= 0 && r0 + dr + h <= n && c0 + dc + w <= n) shifts.push(win(r0 + dr, c0 + dc));
      }
      const oneCell = rep(8, () => { const q = piece.map(r => r.slice()), i = R.int(0, h - 1), j = R.int(0, w - 1); q[i][j] = R.pick(rep(k, v => v + 1).filter(v => v !== q[i][j])); return q; });
      const swaps = [];
      const present = [...new Set(piece.flat())];
      for (let a = 0; a < present.length; a++) for (let b = a + 1; b < present.length; b++) swaps.push(piece.map(r => r.map(v => v === present[a] ? present[b] : v === present[b] ? present[a] : v)));
      const turns = [rot90(piece), rot90(rot90(piece)), rot90(rot90(rot90(piece)))], flips = [flipH(piece), flipV(piece)];
      const must = level === 1 ? [oneCell, [...flips, ...turns]] : level === 2 ? [shifts, [...flips, ...turns], [...oneCell, ...swaps]] : [shifts, [...flips, ...turns], [...oneCell, ...swaps]];
      const ch = pick3(R, piece, gkey, must, [...shifts, ...flips, ...turns, ...swaps]);
      const gl = v => glyphOfColor(names[v - 1]);
      const cs = 100 / n, holeG = g.map((row, r) => row.map((v, c) => r >= r0 && r < r0 + h && c >= c0 && c < c0 + w ? -1 : v + 1));
      const stem = svg(120, 120, gridBody(holeG, 10, 10, cs, names, { glyph: gl }) + qbox(10 + c0 * cs, 10 + r0 * cs, w * cs, h * cs), 'sm');
      const optSvg = pc => {
        const ph = pc.length, pw = pc[0].length, s = Math.min(36, 78 / Math.max(ph, pw));
        return svg(100, 100, cell(0, 0, 100, 100) + gridBody(pc, 50 - pw * s / 2, 50 - ph * s / 2, s, names, { glyph: gl }));
      };
      const explain = level === 1 ? 'Boşlukta iki renk var ve renklerin yeri önemli. Parçayı resimdeki gibi çevirmeden yerine koyduğumuzda renkler devam etmeli.'
        : 'Boşluğun etrafındaki renklere bak: parçanın kenarlarındaki renkler aynı sırayla devam etmeli. Çevrilmiş, ters çevrilmiş ya da bir karesi farklı parça oturmaz.';
      return { say: 'Soru işaretli boşluğa hangi parça tam oturur?', stem, options: ch.items.map(optSvg), answer: ch.answer, cols: 4, explain, time: [30, 38, 45][level - 1] };
    })
  });

  /* =====================================================================================
     İZOMETRİK KÜP YIĞINI (küp sayma, üstten bakış ortak motoru)
     Yükseklik haritası h[y][x]; küp (x,y,z). Ekran: u=(x-y)*CW, v=(x+y)*CH - z*CZ.
     Görünen yüzler: üst, sol (+y), sağ (+x). Çizim sırası arkadan öne: x+y+z artan.
     ===================================================================================== */
  const CW = 17.32, CH = 10, CZ = 20;
  const pj = (x, y, z) => [(x - y) * CW, (x + y) * CH - z * CZ];
  function inQuad(q, px, py) {
    let pos = false, neg = false;
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = q[i], [bx, by] = q[(i + 1) & 3], cr = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
      if (cr > 0) pos = true; else if (cr < 0) neg = true;
    }
    return !(pos && neg);
  }
  /** Yığını çözümler: küp listesi (çizim sırasında), yüzler, her küpün görünen örnek sayısı, sütun tepe küpleri,
      boş hücrelerin zemininin görünüp görünmediği. */
  function stackAnalyze(h) {
    const gy = h.length, gx = h[0].length, cubes = [];
    for (let y = 0; y < gy; y++) for (let x = 0; x < gx; x++) for (let z = 0; z < h[y][x]; z++) cubes.push({ x, y, z });
    cubes.sort((a, b) => (a.x + a.y + a.z) - (b.x + b.y + b.z) || a.z - b.z || a.x - b.x);
    const fcs = [];
    cubes.forEach((c, i) => {
      const { x, y, z } = c;
      fcs.push({ i, k: 't', pts: [pj(x, y, z + 1), pj(x + 1, y, z + 1), pj(x + 1, y + 1, z + 1), pj(x, y + 1, z + 1)] });
      fcs.push({ i, k: 'l', pts: [pj(x, y + 1, z), pj(x + 1, y + 1, z), pj(x + 1, y + 1, z + 1), pj(x, y + 1, z + 1)] });
      fcs.push({ i, k: 'r', pts: [pj(x + 1, y, z), pj(x + 1, y + 1, z), pj(x + 1, y + 1, z + 1), pj(x + 1, y, z + 1)] });
    });
    const corners = [pj(0, 0, 0), pj(gx, 0, 0), pj(gx, gy, 0), pj(0, gy, 0)];
    const all = fcs.flatMap(f => f.pts).concat(corners);
    const minX = Math.min(...all.map(p => p[0])), maxX = Math.max(...all.map(p => p[0]));
    const minY = Math.min(...all.map(p => p[1])), maxY = Math.max(...all.map(p => p[1]));
    const nx = Math.ceil((maxX - minX) / 2) + 1, ny = Math.ceil((maxY - minY) / 2) + 1;
    const owner = new Int16Array(nx * ny).fill(-1), cnt = new Array(cubes.length).fill(0);
    for (let fi = fcs.length - 1; fi >= 0; fi--) { // öndekinden arkaya: ilk sahip kazanır
      const f = fcs[fi], xs = f.pts.map(p => p[0]), ys = f.pts.map(p => p[1]);
      const ix0 = Math.max(0, Math.ceil((Math.min(...xs) - minX) / 2)), ix1 = Math.min(nx - 1, Math.floor((Math.max(...xs) - minX) / 2));
      const iy0 = Math.max(0, Math.ceil((Math.min(...ys) - minY) / 2)), iy1 = Math.min(ny - 1, Math.floor((Math.max(...ys) - minY) / 2));
      for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) {
        if (owner[iy * nx + ix] >= 0) continue;
        if (inQuad(f.pts, minX + ix * 2, minY + iy * 2)) { owner[iy * nx + ix] = f.i; cnt[f.i]++; }
      }
    }
    const tops = [];
    cubes.forEach((c, i) => { if (c.z === h[c.y][c.x] - 1) tops.push(i); });
    let floorHidden = 0;
    for (let y = 0; y < gy; y++) for (let x = 0; x < gx; x++) if (h[y][x] === 0) {
      const [px, py] = pj(x + .5, y + .5, 0);
      if (fcs.some(f => inQuad(f.pts, px, py))) floorHidden++;
    }
    return { gx, gy, cubes, fcs, cnt, tops, floorHidden, minX, minY, maxX, maxY };
  }
  /** Koşullara uyan rastgele yükseklik haritası bulur (arka sütun, öndeki köşegen komşudan alçak olmaz). */
  function genHeights(R, o) {
    for (let t = 0; t < (o.tries || 200); t++) {
      const [gx, gy] = R.pick(o.dims);
      const h = rep(gy, () => rep(gx, () => { const u = R.f(); let a = 0; for (let v = 0; v < o.wts.length; v++) { a += o.wts[v]; if (u < a) return v; } return o.wts.length - 1; }));
      for (let y = gy - 2; y >= 0; y--) for (let x = gx - 2; x >= 0; x--) h[y][x] = Math.max(h[y][x], h[y + 1][x + 1]);
      const sum = sum2(h);
      if (sum < o.sumMin || sum > o.sumMax || Math.max(...h.flat()) < o.needMax) continue;
      const an = stackAnalyze(h);
      if (an.floorHidden > 0 || an.tops.some(i => an.cnt[i] < 12)) continue;
      if (o.allVis && an.cnt.some(v => v < 12)) continue;
      if (an.cnt.filter(v => v === 0).length < (o.minHidden || 0)) continue;
      return { h, gx, gy, an, sum };
    }
    throw new Error('yığın bulunamadı');
  }
  /** Yığını çizer. colorOf(küp) → {t,l,r}. gl(küp) → glyph indeksi ya da null (üst yüzde). */
  function isoDraw(an, colorOf, gl) {
    const m = 12, ox = -an.minX + m, oy = -an.minY + m, tp = p => `${(p[0] + ox).toFixed(1)},${(p[1] + oy).toFixed(1)}`;
    let body = '';
    for (let y = 0; y < an.gy; y++) for (let x = 0; x < an.gx; x++) {
      body += `<polygon points="${[pj(x, y, 0), pj(x + 1, y, 0), pj(x + 1, y + 1, 0), pj(x, y + 1, 0)].map(tp).join(' ')}" fill="#eef2f8" stroke="#c3cddd" stroke-width="1"/>`;
    }
    for (const f of an.fcs) {
      const c = an.cubes[f.i], col = colorOf(c);
      body += `<polygon points="${f.pts.map(tp).join(' ')}" fill="${f.k === 't' ? col.t : f.k === 'l' ? col.l : col.r}" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`;
      if (f.k === 't' && gl) {
        const g = gl(c);
        if (g != null) { const cx = (f.pts[0][0] + f.pts[2][0]) / 2 + ox, cy = (f.pts[0][1] + f.pts[2][1]) / 2 + oy; body += glyph(g, cx, cy, 5.5, .58); }
      }
    }
    return { w: Math.ceil(an.maxX - an.minX + 2 * m), h: Math.ceil(an.maxY - an.minY + 2 * m), body };
  }
  const tone = hex => ({ t: shade(hex, .45), l: hex, r: shade(hex, -.3) });

  /* =====================================================================================
     KÜP SAYMA
     ===================================================================================== */
  BS.register({
    id: 'kup-sayma', area: 'genel', group: GROUP, title: 'Küp sayma', short: 'Yığında kaç küp var?', levels: 3,
    make: gen((level, R) => {
      let st;
      if (level === 1) {
        const k = R.int(3, 8), [gx, gy] = R.pick([[3, 3], [4, 3], [3, 4], [4, 2], [2, 4]].filter(d => d[0] * d[1] >= k));
        const cells = R.sample(rep(gx * gy, i => i), k), h = rep(gy, () => rep(gx, () => 0));
        cells.forEach(i => { h[Math.floor(i / gx)][i % gx] = 1; });
        st = { h, gx, gy, an: stackAnalyze(h), sum: k };
      } else if (level === 2) {
        st = genHeights(R, { dims: [[3, 3], [3, 3], [4, 3], [3, 4]], wts: [.3, .45, .25], needMax: 2, sumMin: 6, sumMax: 12, allVis: true });
      } else {
        st = genHeights(R, { dims: [[4, 4], [4, 3], [3, 4], [5, 3]], wts: [.2, .2, .25, .2, .15], needMax: 3, sumMin: 12, sumMax: 24, minHidden: 2 });
      }
      const total = st.sum, visCount = st.an.cnt.filter(v => v > 0).length, cols = sum2(st.h.map(r => r.map(v => v > 0 ? 1 : 0)));
      const must = [[visCount, cols].filter(v => v !== total && v > 0)];
      const extra = [total - 1, total + 1, total - 2, total + 2, total + 3, total - 3].filter(v => v > 0);
      const ch = pick3(R, total, v => String(v), level === 1 ? [[total - 1, total + 1].filter(v => v > 0)] : must, extra);
      const hue = R.pick([C.mavi, C.turuncu, C.yesil, C.mor, C.kirmizi]), tn = tone(hue);
      const d = isoDraw(st.an, () => tn, null);
      const hiddenN = st.an.cnt.filter(v => v === 0).length;
      const explain = level === 1 ? `Küpleri tek tek sayıyoruz: ${total} küp var. Saydığın küpü aklında işaretle.`
        : level === 2 ? `Üstteki küplerin altında da küp var. Her sütunu aşağıdan yukarıya say ve topla: ${total} küp.`
          : `Önde duran sütunların arkasında kalan küpler de var; havada küp durmaz, altı hep dolu. Sütun sütun yüksekliği say ve topla: ${total} küp` + (hiddenN ? `, bunlardan ${hiddenN} tanesi görünmüyor.` : '.');
      return { say: 'Bu yığında kaç küp var?', stem: svg(d.w, d.h, cell(0, 0, d.w, d.h) + d.body), options: ch.items.map(num), answer: ch.answer, cols: 4, optClass: 'text', explain, time: [40, 50, 60][level - 1] };
    })
  });

  /* =====================================================================================
     ÜSTTEN BAKIŞ
     ===================================================================================== */
  /** Üstten görünüş: ızgara (g[y][x] = renk adı ya da null), eğik (izometrik tabanla aynı yönde) kare ızgara. */
  function topViewSvg(g, pal) {
    const gy = g.length, gx = g[0].length, a = Math.min(15, 92 / (gx + gy));
    const ox = 50 + (gy - gx) * a / 2, oy = 50 + a - (gx + gy) * a / 2;
    let s = cell(0, 0, 100, 100);
    for (let y = 0; y < gy; y++) for (let x = 0; x < gx; x++) {
      const cx = ox + (x - y) * a, cy = oy + (x + y) * a, v = g[y][x];
      s += `<polygon points="${cx.toFixed(1)},${(cy - a).toFixed(1)} ${(cx + a).toFixed(1)},${cy.toFixed(1)} ${cx.toFixed(1)},${(cy + a).toFixed(1)} ${(cx - a).toFixed(1)},${cy.toFixed(1)}" fill="${v ? colOf(v) : '#eef1f6'}" stroke="${INK}" stroke-width="1.2"/>`;
      if (v) s += glyph(glyphOfColor(v), cx, cy, a * .38);
    }
    return svg(100, 100, s);
  }
  const tvKey = g => g.length + 'x' + g[0].length + ':' + g.map(r => r.map(v => v || '-').join(',')).join('/');

  BS.register({
    id: 'ustten-bakis', area: 'genel', group: GROUP, title: 'Üstten görünüş', short: 'Yukarıdan bakınca ne görünür?', levels: 3,
    make: gen((level, R) => {
      if (level === 1) {
        const n = R.int(3, 4), tops = R.sample(ANA_RENKLER, n);
        let hs; do { hs = rep(n, () => R.int(1, 3)); } while (hs.filter(v => v > 1).length < 2);
        const towers = hs.map((hh, i) => { // tepeden aşağıya renkler; komşu küpler farklı renk
          const cs = [tops[i]];
          while (cs.length < hh) cs.push(R.pick(ANA_RENKLER.filter(c => c !== cs[cs.length - 1])));
          return cs;
        });
        const seq = towers.map(t => t[0]);
        const bottoms = towers.map(t => t[t.length - 1]), middles = towers.map(t => t[1] || t[0]);
        const reversed = seq.slice().reverse();
        const swaps = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const q = seq.slice();[q[i], q[j]] = [q[j], q[i]]; swaps.push(q); }
        const wrongs = rep(6, () => { const q = seq.slice(), i = R.int(0, n - 1); q[i] = R.pick(ANA_RENKLER.filter(c => c !== q[i])); return q; });
        const ch = pick3(R, seq, s => s.join(','), [[bottoms, middles], [reversed], [...swaps, ...wrongs]], []);
        const sq = 30, W = n * (sq + 8) + 20, H = 3 * sq + 30;
        const sqr = (c, x, y, s) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${colOf(c)}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` + glyph(glyphOfColor(c), x + s / 2, y + s / 2, s * .2);
        let body = cell(0, 0, W, H) + `<line x1="8" y1="${H - 12}" x2="${W - 8}" y2="${H - 12}" stroke="#7d8da6" stroke-width="3"/>`;
        towers.forEach((t, i) => t.forEach((c, j) => { body += sqr(c, 16 + i * (sq + 8), H - 12 - (t.length - j) * sq, sq); }));
        const row = s => { const w = s.length * 36 + 14; return svg(w, 52, cell(0, 0, w, 52) + s.map((c, i) => sqr(c, 10 + i * 36, 11, 30)).join('')); };
        return { say: 'Kulelere tepeden bakınca soldan sağa hangi renkler görünür?', stem: svg(W, H, body), options: ch.items.map(row), answer: ch.answer, cols: 2,
          explain: 'Yukarıdan bakınca her kulenin yalnız en üstteki küpü görünür. Soldan sağa kulelerin tepe renklerini sırayla söyle.', time: 40 };
      }
      const pal = R.sample(ANA_RENKLER, level === 2 ? 3 : 4);
      const st = level === 2
        ? genHeights(R, { dims: [[3, 3]], wts: [.3, .4, .3], needMax: 2, sumMin: 6, sumMax: 18 })
        : genHeights(R, { dims: [[4, 4]], wts: [.15, .25, .3, .3], needMax: 3, sumMin: 16, sumMax: 40, tries: 400 });
      const stack = st.h.map(row => row.map(hh => { const cs = []; for (let z = 0; z < hh; z++) cs.push(R.pick(pal.filter(c => c !== cs[z - 1]))); return cs; }));
      const topOf = (y, x, off = 0) => { const cs = stack[y][x]; return cs.length ? cs[Math.max(0, cs.length - 1 - off)] : null; };
      const top = rep(st.gy, y => rep(st.gx, x => topOf(y, x)));
      const lower = rep(st.gy, y => rep(st.gx, x => topOf(y, x, 1)));
      const gy = st.gy, gx = st.gx;
      const rot = top.map((row, y) => row.map((_, x) => top[gy - 1 - y][gx - 1 - x]));
      const trans = gx === gy ? [rep(gy, y => rep(gx, x => top[x][y]))] : [];
      const filled = []; top.forEach((row, y) => row.forEach((v, x) => { if (v) filled.push([y, x]); }));
      const swaps = rep(8, () => { const q = top.map(r => r.slice()), [a, b] = R.sample(filled, 2); [q[a[0]][a[1]], q[b[0]][b[1]]] = [q[b[0]][b[1]], q[a[0]][a[1]]]; return q; });
      const ones = rep(8, () => { const q = top.map(r => r.slice()), [y, x] = R.pick(filled); q[y][x] = R.pick(pal.filter(c => c !== q[y][x])); return q; });
      const ch = pick3(R, top, tvKey, [trans.length ? trans : [rot], [lower], [rot, ...swaps, ...ones]], [...swaps, ...ones, rot]);
      const colorMap = new Map(st.an.cubes.map((c, i) => [i, stack[c.y][c.x][c.z]]));
      const idx = new Map(st.an.cubes.map((c, i) => [`${c.x},${c.y},${c.z}`, i]));
      const d = isoDraw(st.an, c => tone(colOf(colorMap.get(idx.get(`${c.x},${c.y},${c.z}`)))), c => glyphOfColor(colorMap.get(idx.get(`${c.x},${c.y},${c.z}`))));
      return { say: 'Yığına tam tepeden bakınca hangisini görürüz?', stem: svg(d.w, d.h, cell(0, 0, d.w, d.h) + d.body),
        options: ch.items.map(g => topViewSvg(g)), answer: ch.answer, cols: 4,
        explain: 'Tepeden bakınca her sütunun yalnız en üstteki küpünün rengi görünür. Alttaki küpler üsttekilerin altında kalır. Boş yerler boş kalır; resimle aynı yönde bakıyoruz.', time: level === 2 ? 50 : 60 };
    })
  });

  /* =====================================================================================
     KÂĞIT KATLAMA - DELME
     Kâğıt n x n hücre; katlama = (a,b,c,s) doğrusu a*x+b*y=c ve tutulan taraf s*(a*x+b*y-c)>0.
     Delikler katlı kâğıtta tutulan bölgede; açarken her katlama tersten yansıtılır.
     ===================================================================================== */
  const gv = (f, x, y) => f.s * (f.a * x + f.b * y - f.c);
  const FOLD = {
    vR: n => ({ a: 1, b: 0, c: n / 2, s: 1 }), vL: n => ({ a: 1, b: 0, c: n / 2, s: -1 }),
    hB: n => ({ a: 0, b: 1, c: n / 2, s: 1 }), hT: n => ({ a: 0, b: 1, c: n / 2, s: -1 }),
    d1a: () => ({ a: -1, b: 1, c: 0, s: 1 }), d1b: () => ({ a: -1, b: 1, c: 0, s: -1 }),
    d2a: n => ({ a: 1, b: 1, c: n, s: -1 }), d2b: n => ({ a: 1, b: 1, c: n, s: 1 })
  };
  function clipHalf(poly, f, keep) {
    const sg = keep ? 1 : -1, out = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], gp = sg * gv(f, p[0], p[1]), gq = sg * gv(f, q[0], q[1]);
      if (gp >= 0) out.push(p);
      if ((gp > 0 && gq < 0) || (gp < 0 && gq > 0)) { const t = gp / (gp - gq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    return out;
  }
  function creaseSeg(poly, f) {
    const pts = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], gp = gv(f, p[0], p[1]), gq = gv(f, q[0], q[1]);
      if (Math.abs(gp) < 1e-9) pts.push(p); else if (gp * gq < 0) { const t = gp / (gp - gq); pts.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    let best = [pts[0], pts[1]], bd = -1;
    for (const p of pts) for (const q of pts) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d > bd) { bd = d; best = [p, q]; } }
    return best;
  }
  const refPt = (f, x, y) => { const d = (f.a * x + f.b * y - f.c) / (f.a * f.a + f.b * f.b); return [x - 2 * d * f.a, y - 2 * d * f.b]; };
  const reflCell = (f, [r, c]) => { const [x, y] = refPt(f, c + .5, r + .5); return [Math.round(y - .5), Math.round(x - .5)]; };
  const keepCell = (f, r, c) => gv(f, c + .5, r + .5) > 1e-9;
  const holeKey = hs => hs.map(h => h.join(':')).sort().join('|');
  /** Delik kümesini katlamaların tersine açar (son katlama önce). */
  function unfold(holes, folds) {
    let H = holes.map(h => h.slice());
    for (let i = folds.length - 1; i >= 0; i--) {
      const set = new Map(H.map(h => [h.join(':'), h]));
      H.forEach(h => { const q = reflCell(folds[i], h); set.set(q.join(':'), q); });
      H = [...set.values()];
    }
    return H;
  }
  const polyStr = (pl, ox, oy, cs) => pl.map(p => `${(ox + p[0] * cs).toFixed(1)},${(oy + p[1] * cs).toFixed(1)}`).join(' ');
  const centroid = pl => [pl.reduce((s, p) => s + p[0], 0) / pl.length, pl.reduce((s, p) => s + p[1], 0) / pl.length];

  BS.register({
    id: 'kagit-katlama', area: 'genel', group: GROUP, title: 'Kâğıt katlama', short: 'Delikler açılınca nerede?', levels: 3,
    make: gen((level, R) => {
      let n, names, nHoles;
      if (level === 1) { n = R.pick([4, 4, 6]); names = [R.pick(['vR', 'vL', 'hB', 'hT'])]; nHoles = 1; }
      else if (level === 2) {
        n = 4;
        if (R.chance(.5)) { names = [R.pick(['vR', 'vL', 'hB', 'hT'])]; nHoles = 2; }
        else { const v = R.pick(['vR', 'vL']), hh = R.pick(['hB', 'hT']); names = R.chance(.5) ? [v, hh] : [hh, v]; nHoles = 1; }
      } else {
        n = 6;
        const t = R.pick(['vh', 'vh', 'vh', 'dd', 'd']);
        if (t === 'vh') { const v = R.pick(['vR', 'vL']), hh = R.pick(['hB', 'hT']); names = R.chance(.5) ? [v, hh] : [hh, v]; }
        else if (t === 'dd') names = [R.pick(['d1a', 'd1b']), R.pick(['d2a', 'd2b'])];
        else names = [R.pick(['d1a', 'd1b'])];
        nHoles = R.int(2, 3);
      }
      const folds = names.map(nm => FOLD[nm](n));
      // d2 yalnız d1'den sonra anlamlı: d1a (y>=x) ile d2a/d2b, d1b (y<=x) ile d2b'nin tutulan tarafı farklı bölge → yine de çizgi şekli keser
      const allowed = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (folds.every(f => keepCell(f, r, c))) allowed.push([r, c]);
      if (allowed.length < nHoles + 1) throw new Error('bölge dar');
      const holes = R.sample(allowed, nHoles);
      const full = unfold(holes, folds);
      // çeldiriciler
      const noUnfold = [holes];
      const partial = [];
      if (folds.length === 2) { partial.push(unfold(holes, [folds[1]]), unfold(holes, [folds[0]])); }
      else {
        const f0 = names[0][0] === 'v' ? FOLD.hB(n) : names[0][0] === 'h' ? FOLD.vR(n) : FOLD.d2a(n);
        const H = new Map(holes.map(h => [h.join(':'), h])); holes.forEach(h => { const q = reflCell(f0, h); H.set(q.join(':'), q); });
        partial.push([...H.values()]);
      }
      const pr = new Map(holes.map(h => [h.join(':'), h])); holes.forEach(h => { const q = [n - 1 - h[0], n - 1 - h[1]]; pr.set(q.join(':'), q); });
      const pointRefl = [[...pr.values()]];
      const dropOne = full.length > 1 ? full.map((_, i) => full.filter((__, j) => j !== i)) : [];
      const moveOne = [];
      full.forEach((h, i) => [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dr, dc]) => {
        const q = [h[0] + dr, h[1] + dc];
        if (q[0] >= 0 && q[0] < n && q[1] >= 0 && q[1] < n && !full.some(o => o[0] === q[0] && o[1] === q[1])) moveOne.push(full.map((o, j) => j === i ? q : o));
      }));
      const ch = pick3(R, full, holeKey, [noUnfold, partial, pointRefl, [...dropOne, ...moveOne]], [...dropOne, ...moveOne]);
      // seçenek çizimi
      const paper = hs => {
        const s = 76 / n, x0 = 12, y0 = 12;
        let b = cell(0, 0, 100, 100) + `<rect x="${x0}" y="${y0}" width="76" height="76" fill="#fff" stroke="${INK}" stroke-width="2.5"/>`;
        for (let i = 1; i < n; i++) b += `<path d="M${x0 + i * s} ${y0}V${y0 + 76}M${x0} ${y0 + i * s}H${x0 + 76}" stroke="#dde3ee" stroke-width="1"/>`;
        hs.forEach(([r, c]) => { b += `<circle cx="${(x0 + (c + .5) * s).toFixed(1)}" cy="${(y0 + (r + .5) * s).toFixed(1)}" r="${(s * .3).toFixed(1)}" fill="${INK}"/>`; });
        return svg(100, 100, b);
      };
      // soru gövdesi: adımlar
      const cs = 70 / n, ox = 15, oy = 15, PW = 100, GAP = 24;
      const F = folds.length, panels = F + 2, W = panels * PW + (panels - 1) * GAP;
      let body = '', poly = [[0, 0], [n, 0], [n, n], [0, n]];
      for (let i = 0; i <= F; i++) {
        const px = i * (PW + GAP);
        const g = (x, y) => `translate(${px} 0)`;
        let p = cell(0, 0, PW, PW);
        if (i > 0) {
          p += `<polygon points="${polyStr([[0, 0], [n, 0], [n, n], [0, n]], ox, oy, cs)}" fill="none" stroke="#c9d3e3" stroke-width="1.5" stroke-dasharray="4 4"/>`;
          p += `<polygon points="${polyStr(poly, ox + 2.5, oy + 2.5, cs)}" fill="#c6d3ea" stroke="none"/>`;
        }
        p += `<polygon points="${polyStr(poly, ox, oy, cs)}" fill="${i === 0 ? '#fff' : '#eaf1ff'}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
        if (!folds.some(f => f.a * f.b !== 0) || i === 0) { // eksenli şekil: hücre çizgileri
          const xs = poly.map(q => q[0]), ys = poly.map(q => q[1]);
          if (!folds.slice(0, i).some(f => f.a * f.b !== 0)) {
            const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
            for (let k = Math.ceil(x0 + 1e-9); k < x1 - 1e-9; k++) p += `<line x1="${ox + k * cs}" y1="${oy + y0 * cs}" x2="${ox + k * cs}" y2="${oy + y1 * cs}" stroke="#dde3ee" stroke-width="1"/>`;
            for (let k = Math.ceil(y0 + 1e-9); k < y1 - 1e-9; k++) p += `<line x1="${ox + x0 * cs}" y1="${oy + k * cs}" x2="${ox + x1 * cs}" y2="${oy + k * cs}" stroke="#dde3ee" stroke-width="1"/>`;
          }
        }
        if (i < F) {
          const f = folds[i], [a, b] = creaseSeg(poly, f);
          p += `<line x1="${(ox + a[0] * cs).toFixed(1)}" y1="${(oy + a[1] * cs).toFixed(1)}" x2="${(ox + b[0] * cs).toFixed(1)}" y2="${(oy + b[1] * cs).toFixed(1)}" stroke="${C.kirmizi}" stroke-width="3" stroke-dasharray="7 5"/>`;
          const mv = clipHalf(poly, f, false), c0 = centroid(mv), c1 = refPt(f, c0[0], c0[1]);
          const dx = c1[0] - c0[0], dy = c1[1] - c0[1], L = Math.hypot(dx, dy) || 1, sh = Math.min(.12 * n, L / 2.5);
          p += arrowLine(ox + (c0[0] + dx / L * sh * .2) * cs, oy + (c0[1] + dy / L * sh * .2) * cs, ox + (c1[0] - dx / L * sh * .2) * cs, oy + (c1[1] - dy / L * sh * .2) * cs, C.mavi, 3.5);
          poly = clipHalf(poly, f, true);
        } else {
          holes.forEach(([r, c]) => { p += `<circle cx="${(ox + (c + .5) * cs).toFixed(1)}" cy="${(oy + (r + .5) * cs).toFixed(1)}" r="${(cs * .3).toFixed(1)}" fill="${INK}"/>`; });
        }
        body += `<g transform="translate(${px} 0)">${p}</g>`;
        body += `<path d="M${px + PW + 4} 50h14m-6 -7l7 7l-7 7" stroke="#8aa0bd" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
      }
      const qx = F + 1 > 0 ? (F + 1) * (PW + GAP) : 0;
      body += `<g transform="translate(${qx} 0)">${cell(0, 0, PW, PW)}${qbox(0, 0, PW, PW)}</g>`;
      const total = holes.length * Math.pow(2, F);
      const explain = F === 1 && nHoles === 1 ? 'Katlayınca kâğıt iki kat olur, delik iki katı da deler. Açınca delik katlama çizgisinin öbür tarafında da çıkar, ayna gibi.'
        : `Kâğıdı her açtığında delikler kat çizgisinin öbür yanına ayna gibi geçer. ${nHoles} delik, ${F} kez açılınca ${total} delik olur.`;
      return { say: 'Kâğıt katlanıp delindi. Kâğıdı açınca delikler nerede olur?', stem: svg(W, PW, body), options: ch.items.map(paper), answer: ch.answer, cols: 4, explain, time: [45, 55, 60][level - 1] };
    })
  });

  /* =====================================================================================
     ŞEKİL SAYMA
     ===================================================================================== */
  const SAY_S = ['daire', 'kare', 'ucgen', 'yildiz', 'kalp'];
  const pale = ['#dbe7ff', '#ffe6c7', '#d9f2dd', '#f0e0ff', '#ffe0e8', '#fff3b8'];

  BS.register({
    id: 'sekil-sayma', area: 'genel', group: GROUP, title: 'Şekil sayma', short: 'Kaç tane var?', levels: 3,
    make: gen((level, R) => {
      if (level < 3) {
        const mode = level === 1 ? R.pick(['sekil', 'renk']) : 'ikisi';
        const tT = R.pick(SAY_S), tC = R.pick(ANA_RENKLER);
        const target = level === 1 ? R.int(2, 5) : R.int(2, 4);
        const total = level === 1 ? R.int(Math.max(6, target + 3), 9) : R.int(9, 12);
        const items = [];
        const cols3 = () => R.pick(ANA_RENKLER), shp = () => R.pick(SAY_S);
        for (let i = 0; i < target; i++) items.push(mode === 'sekil' ? { t: tT, c: cols3() } : mode === 'renk' ? { t: shp(), c: tC } : { t: tT, c: tC });
        if (mode === 'ikisi') {
          const a = R.int(1, 3), b = R.int(1, 3);
          for (let i = 0; i < a; i++) items.push({ t: tT, c: R.pick(ANA_RENKLER.filter(c => c !== tC)) });
          for (let i = 0; i < b; i++) items.push({ t: R.pick(SAY_S.filter(t => t !== tT)), c: tC });
        }
        while (items.length < total) {
          if (mode === 'sekil') items.push({ t: R.pick(SAY_S.filter(t => t !== tT)), c: cols3() });
          else if (mode === 'renk') items.push({ t: shp(), c: R.pick(ANA_RENKLER.filter(c => c !== tC)) });
          else items.push({ t: R.pick(SAY_S.filter(t => t !== tT)), c: cols3() });
        }
        const match = it => mode === 'sekil' ? it.t === tT : mode === 'renk' ? it.c === tC : it.t === tT && it.c === tC;
        const answer = items.filter(match).length;
        if (answer !== target) throw new Error('sayım tutmadı');
        const slots = R.sample(rep(12, i => i), items.length);
        let field = cell(0, 80, 300, 200);
        R.shuffle(items).forEach((it, i) => {
          const s = slots[i], cx = 37.5 + (s % 4) * 75 + R.int(-8, 8), cy = 80 + 33 + Math.floor(s / 4) * 66 + R.int(-7, 7);
          field += shape({ t: it.t, c: it.c, x: cx, y: cy, r: 21, rot: R.pick([0, 0, 0, 15, -15]), sw: 2.5 });
        });
        const ref = mode === 'renk'
          ? `<rect x="119" y="6" width="62" height="62" rx="12" fill="${colOf(tC)}" stroke="${INK}" stroke-width="3"/>`
          : cell(115, 2, 70, 70) + shape({ t: tT, c: mode === 'sekil' ? '#ffffff' : tC, f: mode === 'sekil' ? 'bos' : 'dolu', x: 150, y: 37, r: 25, sw: 3 });
        const what = mode === 'sekil' ? SEKIL_ADI[tT] : mode === 'renk' ? RENK_ADI[tC] + ' şekil' : RENK_ADI[tC] + ' ' + SEKIL_ADI[tT];
        const must = [[items.filter(it => it.t === tT).length, items.filter(it => it.c === tC).length, total].filter(v => v !== answer && v > 0)];
        const extra = [answer - 1, answer + 1, answer - 2, answer + 2, answer + 3].filter(v => v > 0);
        const ch = pick3(R, answer, v => String(v), level === 1 ? [[answer - 1, answer + 1].filter(v => v > 0)] : must, extra);
        const explain = mode === 'ikisi' ? `Hem ${RENK_ADI[tC]} hem ${SEKIL_ADI[tT]} olanları sayıyoruz; yalnız birine uyanlar sayılmaz. Saydığını işaretle: ${answer} tane.`
          : `Yalnız ${what} olanları sayıyoruz, diğerlerine bakma. Saydığını aklında işaretle: ${answer} tane.`;
        return { say: `Kaç tane ${what} var?`, text: `Kaç tane ${what} var?`, stem: svg(300, 282, ref + field), options: ch.items.map(num), answer: ch.answer, cols: 4, optClass: 'text', explain, time: [25, 35][level - 1] };
      }
      // Seviye 3: iç içe çizgilerden oluşan figür; sayı formülle hesaplanır
      const tint = R.pick(pale), tint2 = R.pick(pale);
      if (R.chance(.5)) { // bölünmüş üçgen: tepeden inen k-1 çizgi + (isteğe) tabana paralel çizgi
        let k, extra;
        do { k = R.int(2, 5); extra = R.int(0, 1); } while ((1 + extra) * k * (k + 1) / 2 > 20);
        const small = R.int(0, 0);
        const slack = 160 - 26 * k, cuts = R.sample(rep(Math.max(slack, 1) + 1, i => i), k - 1).sort((a, b) => a - b);
        const xs = [20]; let acc = 20;
        for (let i = 0; i < k; i++) { acc += 26 + ((i < k - 1 ? cuts[i] : slack) - (i ? cuts[i - 1] : 0)); xs.push(acc); }
        const ay = 18, by = 170, ax = 100, th = R.pick([0, 90, 180, 270]);
        let g = `<polygon points="${ax},${ay} 20,${by} 180,${by}" fill="${tint}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;
        xs.slice(1, -1).forEach(x => { g += `<line x1="${ax}" y1="${ay}" x2="${x}" y2="${by}" stroke="${INK}" stroke-width="3"/>`; });
        let fr = 0;
        if (extra) { fr = R.pick([.4, .5, .6]); g += `<line x1="${(ax - 80 * fr).toFixed(1)}" y1="${(ay + 152 * fr).toFixed(1)}" x2="${(ax + 80 * fr).toFixed(1)}" y2="${(ay + 152 * fr).toFixed(1)}" stroke="${INK}" stroke-width="3"/>`; }
        const count = (1 + extra) * k * (k + 1) / 2;
        const base = k * (k + 1) / 2;
        const ch = pick3(R, count, v => String(v), [[extra ? base : k, k * (1 + extra)].filter(v => v !== count && v > 0)], [count - 1, count + 1, count - 2, count + 2, count + 3].filter(v => v > 0));
        const stem = svg(200, 190, cell(0, 0, 200, 190) + `<g transform="rotate(${th} 100 ${(ay + by) / 2})">${g}</g>`);
        const parts = Array.from({ length: k }, (_, i) => k - i).join(' + ');
        const explain = `Tepe noktasından başlayan üçgenleri say. Tabanda ${k} küçük parça var; yan yana parçalarla büyüyen üçgenler: ${parts} = ${base}.` + (extra ? ` Yatay çizgi aynı sayıda üçgeni bir kez daha oluşturuyor: ${base} + ${base} = ${count}.` : '');
        return { say: 'Bu şekilde kaç tane üçgen var? Küçük büyük hepsini say.', stem, options: ch.items.map(num), answer: ch.answer, cols: 4, optClass: 'text', explain, time: 50 + small };
      }
      // kare ızgara: her boyuttaki karelerin toplamı
      const [a, b] = R.pick([[1, 3], [3, 1], [1, 4], [2, 2], [2, 3], [3, 2], [3, 3], [2, 4], [4, 2]]);
      const per = []; let count = 0;
      for (let s = 1; s <= Math.min(a, b); s++) { const m = (a - s + 1) * (b - s + 1); per.push([s, m]); count += m; }
      const cs = Math.min(150 / a, 120 / b, 48), W = 200, H = 160, x0 = (W - a * cs) / 2, y0 = (H - b * cs) / 2 + 4;
      let g = '';
      for (let r = 0; r < b; r++) for (let c = 0; c < a; c++) g += `<rect x="${(x0 + c * cs).toFixed(1)}" y="${(y0 + r * cs).toFixed(1)}" width="${cs.toFixed(1)}" height="${cs.toFixed(1)}" fill="${R.chance(.4) ? (R.chance(.5) ? tint : tint2) : '#fff'}" stroke="${INK}" stroke-width="3"/>`;
      const small = a * b;
      const ch = pick3(R, count, v => String(v), [[small, count - 1, count + 1].filter(v => v !== count && v > 0)], [count + 2, count - 2, count + 3].filter(v => v > 0));
      const explain = 'Önce küçük kareleri say, sonra daha büyük kareleri ara: ' + per.map(([s, m]) => `${s}x${s} büyüklükte ${m}`).join(', ') + `. Toplam ${count}.`;
      return { say: 'Bu şekilde kaç tane kare var? Küçük büyük hepsini say.', stem: svg(W, H, cell(0, 0, W, H) + g), options: ch.items.map(num), answer: ch.answer, cols: 4, optClass: 'text', explain, time: 50 };
    })
  });
}
