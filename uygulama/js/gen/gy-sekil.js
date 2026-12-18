/* gy-sekil.js — Genel yetenek: şekil ve örüntü soruları
   matris, örüntü (dizi), şekil analojisi, farklı olanı bul, aynısını bul */
'use strict';
{
  const { shape, svg, cell, qbox, choices, ANA_RENKLER, SEKILLER, KIRAL, RENK_ADI, SEKIL_ADI } = BS;
  const BASIT = ['daire', 'kare', 'ucgen', 'yildiz', 'kalp', 'elmas'];
  const DOLGU = ['dolu', 'bos', 'cizgili', 'noktali'];

  /* Bir hücre içeriği: {t, c, f, rot, mir, n(adet), s(boyut 0.6–1)} */
  const LAY = {
    1: [[0, 0]], 2: [[-.45, 0], [.45, 0]], 3: [[-.45, .38], [.45, .38], [0, -.4]],
    4: [[-.42, -.42], [.42, -.42], [-.42, .42], [.42, .42]], 5: [[-.45, -.45], [.45, -.45], [0, 0], [-.45, .45], [.45, .45]]
  };
  function drawItem(it, cx, cy, w) {
    const n = it.n || 1, r = (n === 1 ? w * .36 : n === 2 ? w * .2 : w * .17) * (it.s || 1);
    return LAY[n].map(([dx, dy]) => shape({ t: it.t, c: it.c, f: it.f || 'dolu', rot: it.rot || 0, mir: it.mir, x: cx + dx * w * .5, y: cy + dy * w * .5, r, sw: n > 2 ? 2.5 : 3 })).join('') +
      (it.dot !== undefined ? `<circle cx="${cx + [-.3, .3, .3, -.3][it.dot] * w}" cy="${cy + [-.3, -.3, .3, .3][it.dot] * w}" r="${w * .08}" fill="#1d1d1f"/>` : '');
  }
  const card = it => svg(100, 100, drawItem(it, 50, 50, 92));
  const key = it => JSON.stringify([it.t, it.c, it.f || 'dolu', ((it.rot || 0) % 360 + 360) % 360, !!it.mir, it.n || 1, it.s || 1, it.dot]);

  /** Bir özelliği değiştirilmiş çeldiriciler */
  function variants(R, it, props = ['t', 'c', 'f', 'n']) {
    const out = [];
    for (const p of props) {
      for (let k = 0; k < 3; k++) {
        const v = { ...it };
        if (p === 't') v.t = R.pick(BASIT.filter(x => x !== it.t));
        if (p === 'c') v.c = R.pick(ANA_RENKLER.filter(x => x !== it.c));
        if (p === 'f') v.f = R.pick(DOLGU.filter(x => x !== (it.f || 'dolu')));
        if (p === 'n') v.n = Math.max(1, Math.min(5, (it.n || 1) + R.pick([-1, 1])));
        if (p === 'rot') v.rot = (it.rot || 0) + R.pick([90, 180, 270]);
        if (p === 'mir') v.mir = !it.mir;
        if (p === 's') v.s = (it.s || 1) === 1 ? .6 : 1;
        out.push(v);
      }
    }
    return out;
  }

  /* ---------------- MATRİS ---------------- */
  BS.register({
    id: 'matris', area: 'genel', group: 'Şekil ve örüntü', title: 'Matris', short: 'Tablodaki eksik kareyi bul',
    make(level, R) {
      const N = level === 1 ? 2 : 3;
      const sh = R.sample(level === 3 ? [...BASIT, 'altigen', 'arti'] : BASIT, N);
      const co = R.sample(ANA_RENKLER, N);
      const fi = R.sample(DOLGU, N);
      let rule = level === 1 ? R.pick(['satirSekil', 'satirRenk']) : level === 2 ? R.pick(['latin', 'adet', 'satirSekil']) : R.pick(['latin2', 'donme', 'adetLatin']);
      const rotShape = R.pick(KIRAL), rotStep = R.pick([90, 45]);
      const p2 = R.shuffle([0, 1, 2]);
      const at = (i, j) => {
        switch (rule) {
          case 'satirSekil': return { t: sh[i], c: co[j], f: 'dolu' };
          case 'satirRenk': return { t: sh[j], c: co[i], f: 'dolu' };
          case 'latin': return { t: sh[(i + j) % N], c: co[i], f: 'dolu' };
          case 'adet': return { t: sh[i], c: co[0], n: j + 1 };
          case 'latin2': return { t: sh[(i + j) % N], c: co[(i + 2 * j + 1) % N], f: fi[i] };
          case 'donme': return { t: rotShape, c: co[i], rot: j * rotStep, f: 'dolu' };
          case 'adetLatin': return { t: sh[(i + j) % N], c: co[p2[i]], n: ((i + j * 2) % N) + 1 };
        }
      };
      const W = 110, grid = [];
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const x = j * W, y = i * W;
        grid.push(cell(x, y, W, W) + (i === N - 1 && j === N - 1 ? qbox(x, y, W, W) : drawItem(at(i, j), x + W / 2, y + W / 2, W * .86)));
      }
      const ans = at(N - 1, N - 1);
      const pool = [...variants(R, ans, rule === 'donme' ? ['rot', 'c', 'mir'] : rule.includes('adet') ? ['n', 't', 'c'] : ['t', 'c', ...(level === 3 ? ['f'] : [])]), at(N - 1, N - 2), at(N - 2, N - 1)];
      const ch = choices(R, ans, pool, 4, key);
      const why = {
        satirSekil: 'Her satırda şekil aynı kalıyor, sütunlarda renk aynı kalıyor.',
        satirRenk: 'Her satırda renk aynı, her sütunda şekil aynı.',
        latin: 'Her satırda üç şekil de birer kez var; eksik olan şekil gelir. Renk satır boyunca aynı.',
        adet: 'Satırda şekil aynı; soldan sağa sayı bir artıyor.',
        latin2: 'Her satırda ve sütunda her şekil ve her renk birer kez kullanılıyor; eksik olanı bul.',
        donme: 'Şekil her adımda aynı yöne biraz daha dönüyor. Renk satır boyunca aynı.',
        adetLatin: 'Her satırda her şekil ve her sayı birer kez var.'
      }[rule];
      return { say: 'Soru işaretli kareye hangisi gelmeli?', stem: svg(N * W, N * W, grid.join(''), 'sm'), options: ch.items.map(card), answer: ch.answer, explain: why, time: 50 + level * 10 };
    }
  });

  /* ---------------- ÖRÜNTÜ (DİZİ) ---------------- */
  BS.register({
    id: 'oruntu', area: 'genel', group: 'Şekil ve örüntü', title: 'Örüntü', short: 'Sıradaki şekli bul',
    make(level, R) {
      const sh = R.sample(BASIT, 3), co = R.sample(ANA_RENKLER, 3);
      const kinds = level === 1 ? ['AB', 'AABB', 'renkAB'] : level === 2 ? ['ABC', 'ABB', 'buyume', 'donme', 'adet'] : ['ikiKat', 'donmeAyna', 'kose', 'adetRenk', 'ABCBA'];
      const kind = R.pick(kinds);
      const L = level === 1 ? 6 : 7;
      const rs = R.pick(KIRAL);
      const f = i => {
        switch (kind) {
          case 'AB': return { t: sh[i % 2], c: co[i % 2] };
          case 'AABB': return { t: sh[Math.floor(i / 2) % 2], c: co[0] };
          case 'renkAB': return { t: sh[0], c: co[i % 2] };
          case 'ABC': return { t: sh[i % 3], c: co[i % 3] };
          case 'ABB': return { t: sh[i % 3 === 0 ? 0 : 1], c: co[i % 3 === 0 ? 0 : 1] };
          case 'buyume': return { t: sh[0], c: co[0], s: [.45, .7, 1][i % 3] };
          case 'donme': return { t: 'ok', c: co[0], rot: i * 90 };
          case 'adet': return { t: sh[0], c: co[0], n: (i % 4) + 1 };
          case 'ikiKat': return { t: sh[i % 3], c: co[i % 2] };
          case 'donmeAyna': return { t: rs, c: co[0], rot: i * 90, mir: i % 2 === 1 };
          case 'kose': return { t: 'kare', c: '#ffffff', f: 'bos', dot: i % 4, s: .9 };
          case 'adetRenk': return { t: sh[0], c: co[i % 2], n: (i % 3) + 1 };
          case 'ABCBA': return { t: sh[[0, 1, 2, 1][i % 4]], c: co[[0, 1, 2, 1][i % 4]] };
        }
      };
      const W = 96, items = [];
      for (let i = 0; i < L; i++) {
        const x = i * W;
        items.push(cell(x, 0, W, W) + (i === L - 1 ? qbox(x, 0, W, W) : drawItem(f(i), x + W / 2, W / 2, W * .86)));
      }
      const ans = f(L - 1);
      const pool = [f(L - 2), f(L - 3), f(L), ...variants(R, ans, kind.includes('donme') ? ['rot', 'mir'] : kind === 'kose' ? [] : ['t', 'c', 'n'])];
      if (kind === 'kose') [0, 1, 2, 3].forEach(d => pool.push({ ...ans, dot: d }));
      if (kind === 'buyume') [.45, .7, 1].forEach(s => pool.push({ ...ans, s }));
      const ch = choices(R, ans, pool, 4, key);
      const why = {
        AB: 'İki şekil sırayla tekrar ediyor.', AABB: 'Her şekil ikişer kez geliyor, sonra öbürüne geçiyor.', renkAB: 'Renkler sırayla değişiyor.',
        ABC: 'Üç şekil hep aynı sırayla tekrar ediyor.', ABB: 'Bir tane birinci şekil, iki tane ikinci şekil, sonra yeniden başlıyor.',
        buyume: 'Şekil küçük, orta, büyük diye büyüyor, sonra yeniden küçülüyor.', donme: 'Ok her seferinde saat yönünde bir çeyrek dönüyor.',
        adet: 'Şekil sayısı 1, 2, 3, 4 diye artıyor, sonra yeniden 1.', ikiKat: 'Şekiller üçlü, renkler ikili tekrar ediyor; ikisine ayrı ayrı bak.',
        donmeAyna: 'Şekil her adımda dönüyor ve bir ters bir düz geliyor.', kose: 'Nokta karenin köşelerinde saat yönünde dolaşıyor.',
        adetRenk: 'Sayı 1, 2, 3 diye artıyor, renk ise bir o bir bu.', ABCBA: 'Dizi gidip geri dönüyor: birinci, ikinci, üçüncü, ikinci, sonra yeniden birinci.'
      }[kind];
      return { say: 'Sırada hangisi gelmeli?', stem: svg(L * W, W, items.join('')), options: ch.items.map(card), answer: ch.answer, explain: why, time: 40 + level * 10 };
    }
  });

  /* ---------------- ŞEKİL ANALOJİSİ ---------------- */
  const DONUSUM = {
    renk: { ad: 'rengi değişiyor', f: (it, p) => ({ ...it, c: p.c }) },
    bosalt: { ad: 'içi boşalıyor', f: it => ({ ...it, f: 'bos' }) },
    kucul: { ad: 'küçülüyor', f: it => ({ ...it, s: .55 }) },
    cogal: { ad: 'sayısı ikiye çıkıyor', f: it => ({ ...it, n: 2 }) },
    don: { ad: 'çeyrek tur dönüyor', f: it => ({ ...it, rot: (it.rot || 0) + 90 }) },
    ters: { ad: 'baş aşağı dönüyor', f: it => ({ ...it, rot: (it.rot || 0) + 180 }) },
    ayna: { ad: 'aynadaki gibi ters dönüyor', f: it => ({ ...it, mir: !it.mir }) },
    cizgili: { ad: 'içi çizgili oluyor', f: it => ({ ...it, f: 'cizgili' }) }
  };
  BS.register({
    id: 'analoji', area: 'genel', group: 'Şekil ve örüntü', title: 'Şekil analojisi', short: 'İlk çiftteki değişimi uygula',
    make(level, R) {
      const pool1 = ['renk', 'bosalt', 'kucul', 'cogal'], pool2 = ['don', 'ters', 'ayna', 'cizgili', 'cogal'];
      const ts = level === 1 ? [R.pick(pool1)] : level === 2 ? [R.pick(pool2)] : R.sample(['renk', 'bosalt', 'kucul', 'don', 'ayna', 'cogal'], 2);
      if (ts.includes('don') && ts.includes('ayna')) ts[1] = 'kucul';
      const needChiral = ts.some(t => ['don', 'ters', 'ayna'].includes(t));
      const base = () => ({ t: needChiral ? R.pick(KIRAL) : R.pick(BASIT), c: R.pick(ANA_RENKLER), f: 'dolu' });
      const p = { c: R.pick(ANA_RENKLER) };
      const a = base(); let c = base();
      while (c.t === a.t) c = base();
      if (ts.includes('renk')) { while (a.c === p.c) a.c = R.pick(ANA_RENKLER); c.c = a.c; }
      const tf = it => ts.reduce((acc, t) => DONUSUM[t].f(acc, p), it);
      const b = tf(a), ans = tf(c);
      // "Çoğal" tek başınaysa küçük çizilen ikili, küçülme sanılabilir: o durumda boyut çeldiricisi verme
      const vk = needChiral ? ['rot', 'mir', 'c'] : ts.includes('cogal') && !ts.includes('kucul') ? ['c', 'f', 'n'] : ['c', 'f', 'n', 's'];
      const pool = [c, { ...ans, t: a.t }, ...variants(R, ans, vk)];
      const ch = choices(R, ans, pool, 4, key);
      const W = 100;
      const arrow = x => `<path d="M${x + 18} 50 H${x + 70} M${x + 56} 36 L${x + 72} 50 L${x + 56} 64" stroke="#4a6283" stroke-width="6" fill="none" stroke-linecap="round"/>`;
      const body = cell(0, 0, W, W) + drawItem(a, 50, 50, 90) + arrow(W) + cell(190, 0, W, W) + drawItem(b, 240, 50, 90) +
        `<line x1="318" y1="10" x2="318" y2="90" stroke="#c9d3e3" stroke-width="4" stroke-dasharray="6 6"/>` +
        cell(346, 0, W, W) + drawItem(c, 396, 50, 90) + arrow(446) + cell(536, 0, W, W) + qbox(536, 0, W, W);
      return {
        say: 'Birinci şekil nasıl değiştiyse, üçüncü şekil de öyle değişmeli. Soru işaretine hangisi gelir?',
        text: 'İlk şekil nasıl değiştiyse üçüncü de öyle değişsin.',
        stem: svg(636, 100, body), options: ch.items.map(card), answer: ch.answer,
        explain: 'İlk çiftte şekil ' + ts.map(t => DONUSUM[t].ad).join(' ve ') + '. Aynısını üçüncü şekle yapıyoruz.', time: 45 + level * 10
      };
    }
  });

  /* ---------------- FARKLI OLANI BUL ---------------- */
  BS.register({
    id: 'farkli', area: 'genel', group: 'Şekil ve örüntü', title: 'Farklı olan', short: 'Diğerlerine benzemeyeni bul',
    make(level, R) {
      const n = level === 1 ? 4 : 5;
      let items, odd, why;
      if (level === 1) {
        const base = { t: R.pick(BASIT), c: R.pick(ANA_RENKLER), f: 'dolu' };
        const p = R.pick(['t', 'c']);
        items = Array.from({ length: n }, () => ({ ...base }));
        odd = { ...base, [p]: p === 't' ? R.pick(BASIT.filter(x => x !== base.t)) : R.pick(ANA_RENKLER.filter(x => x !== base.c)) };
        why = p === 't' ? 'Hepsi aynı şekil, yalnız biri farklı şekil.' : 'Hepsi aynı renk, yalnız biri farklı renk.';
      } else if (level === 2) {
        const kind = R.pick(['dolgu', 'adet', 'kategori']);
        if (kind === 'kategori') { // hepsi farklı ama biri yuvarlak/köşeli kuralını bozar
          const koseli = ['kare', 'ucgen', 'elmas', 'altigen', 'besgen', 'yildiz'], yuvarlak = ['daire', 'kalp', 'ay'];
          const flip = R.chance(.5);
          const many = flip ? koseli : yuvarlak, one = flip ? yuvarlak : koseli;
          items = R.sample(many, Math.min(n - 1, many.length)).map(t => ({ t, c: R.pick(ANA_RENKLER), f: 'dolu' }));
          while (items.length < n - 1) items.push({ ...items[0], c: R.pick(ANA_RENKLER) });
          odd = { t: R.pick(one), c: R.pick(ANA_RENKLER), f: 'dolu' };
          why = flip ? 'Diğerlerinin hepsi köşeli, bu yuvarlak.' : 'Diğerlerinin hepsi yuvarlak, bunun köşeleri var.';
        } else {
          const base = { t: R.pick(BASIT), c: R.pick(ANA_RENKLER), f: R.pick(['dolu', 'cizgili']), n: kind === 'adet' ? R.int(2, 3) : 1 };
          items = Array.from({ length: n - 1 }, () => ({ ...base, c: R.pick(ANA_RENKLER) }));
          odd = kind === 'adet' ? { ...base, n: base.n + 1, c: R.pick(ANA_RENKLER) } : { ...base, f: base.f === 'dolu' ? 'noktali' : 'dolu', c: R.pick(ANA_RENKLER) };
          why = kind === 'adet' ? 'Renkler önemli değil; diğerlerinde ' + base.n + ' şekil var, bunda farklı sayıda.' : 'Renkler önemli değil; diğerlerinin içi aynı desende, bunun deseni farklı.';
        }
      } else { // döndürülmüş kopyalar arasında ayna görüntüsü
        const t = R.pick(KIRAL), c = R.pick(ANA_RENKLER);
        const rots = R.sample([0, 45, 90, 135, 180, 225, 270, 315], n);
        items = rots.slice(0, n - 1).map(rot => ({ t, c, rot }));
        odd = { t, c, rot: rots[n - 1], mir: true };
        why = 'Hepsi aynı şeklin döndürülmüş hâli. Biri ise aynadaki gibi ters çevrilmiş; döndürerek diğerlerine benzetemezsin.';
      }
      const all = R.shuffle([...items, odd]);
      return { say: 'Hangisi diğerlerinden farklı?', options: all.map(card), answer: all.indexOf(odd), cols: n, explain: why, time: 40 + level * 10 };
    }
  });

  /* ---------------- AYNISINI BUL (DİKKAT) ---------------- */
  BS.register({
    id: 'aynisi', area: 'genel', group: 'Dikkat ve hafıza', title: 'Aynısını bul', short: 'Örnekle tıpatıp aynı olanı seç',
    make(level, R) {
      const k = level === 1 ? 2 : level === 2 ? 4 : 6; // parça sayısı
      const pos = [[25, 25], [75, 25], [25, 75], [75, 75], [50, 50], [50, 12]].slice(0, k);
      const parts = pos.map(() => ({ t: R.pick([...BASIT, 'arti', 'ay']), c: R.pick(ANA_RENKLER), f: level === 3 ? R.pick(['dolu', 'bos']) : 'dolu' }));
      const draw = ps => svg(100, 100, `<rect x="3" y="3" width="94" height="94" rx="10" fill="#fff" stroke="#c9d3e3" stroke-width="2"/>` +
        ps.map((p, i) => shape({ ...p, x: pos[i][0], y: pos[i][1], r: k > 4 ? 11 : 15, sw: 2 })).join(''));
      const mutate = () => {
        const ps = parts.map(p => ({ ...p })), i = R.int(0, k - 1), what = R.pick(level === 1 ? ['t', 'c'] : ['t', 'c', 'swap', 'f']);
        if (what === 'swap' && k > 1) { let j = R.int(0, k - 1); while (j === i) j = R.int(0, k - 1);[ps[i], ps[j]] = [ps[j], ps[i]]; }
        else if (what === 'f' && level === 3) ps[i].f = ps[i].f === 'dolu' ? 'bos' : 'dolu';
        else if (what === 't' || what === 'f' || what === 'swap') ps[i].t = R.pick(BASIT.filter(x => x !== ps[i].t));
        else ps[i].c = R.pick(ANA_RENKLER.filter(x => x !== ps[i].c));
        return ps;
      };
      const ch = choices(R, parts, Array.from({ length: 12 }, mutate), 4);
      return { say: 'Yukarıdaki resmin tıpatıp aynısı hangisi?', stem: draw(parts).replace('class="fig ', 'class="fig sm '), options: ch.items.map(draw), answer: ch.answer, explain: 'Her parçanın şekline, rengine ve yerine tek tek bakarak karşılaştırıyoruz.', time: 30 + level * 10 };
    }
  });
}
