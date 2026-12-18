/* gy-kavram.js — Genel yetenek: hafıza, kavram ve akıl yürütme soruları
   Hafıza ve dikkat: hafiza-resim (görsel hafıza), hafiza-sekil (şekil/renk sırası), fark-bul
   Kavram ve akıl yürütme: resimli-analoji, siniflama, sifre, terazi, sayi-oruntu, konum, domino
   Kaynak notu: research_notes/BİLSEM süreci ve soru tipleri/genel_yetenek_soru_tipleri.md
   (bölüm 3.3, 3.4, 3.5, 3.15–3.21 ve "Inferences" zorluk/süre tablosu). Süreler o tablodan; MEB parametresi değildir.
   Emojiler Unicode 12 ve öncesinden seçildi. Rastgelelik yalnız R üzerinden. */
'use strict';
{
  const { shape, svg, cell, qbox, choices, pic, SEKIL_ADI } = BS;
  const BASIT = ['daire', 'kare', 'ucgen', 'yildiz', 'kalp', 'elmas'];
  const RENKLER = ['kirmizi', 'mavi', 'sari', 'yesil', 'mor', 'turuncu'];
  const KIRAL = BS.KIRAL;
  const FONT = 'Baloo 2, system-ui, sans-serif';

  /** SVG metin yardımcısı */
  const txt = (x, y, s, size = 30, fill = '#1d1d1f', anchor = 'middle') =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="800" fill="${fill}" font-family="${FONT}">${s}</text>`;
  /** Yatay ortalanmış HTML satırı */
  const rowHtml = (list, px, gap = 14) => `<div style="display:flex;gap:${gap}px;justify-content:center;flex-wrap:wrap;align-items:center">${list.join('')}</div>`;

  /** Soruyu üretip doğrular (4 farklı seçenek, geçerli answer); olmazsa yeniden dener. */
  function retry(fn) {
    let last = null;
    for (let i = 0; i < 80; i++) {
      let q = null;
      try { q = fn(); } catch (e) { last = e; continue; }
      if (q && Array.isArray(q.options) && q.options.length === 4 && new Set(q.options).size === 4 &&
        q.answer >= 0 && q.answer < 4 && q.say && q.explain) return q;
    }
    throw last || new Error('Soru üretilemedi');
  }

  /* =====================================================================
     HAFIZA-RESİM
     ===================================================================== */
  const EMO = ['🍎', '🍌', '🍇', '🍓', '🍊', '🍉', '🚗', '🚌', '🚲', '✈️', '🚂', '🐶', '🐱', '🐟', '🐦', '🐸', '🐘', '🦁', '🐢', '🌳',
    '🌸', '⭐', '🎈', '⚽', '🎁', '🔔', '🎩', '👕', '🍕', '🏠', '🌙', '☂️', '🐝', '🍦', '🎸', '🧸', '🍪', '🚀', '🦋', '🐰'];
  const gridHtml = (arr, px) => `<div style="display:grid;grid-template-columns:repeat(3,${px + 22}px);gap:8px;justify-content:center">` +
    arr.map(e => `<div style="width:${px + 22}px;height:${px + 22}px;display:flex;align-items:center;justify-content:center;background:#fff;border:2px solid #c9d3e3;border-radius:10px">${e ? pic(e, px) : ''}</div>`).join('') + '</div>';
  /** 3x3 boş ızgara, işaretli hücre */
  const markGrid = k => svg(120, 120, Array.from({ length: 9 }, (_, i) => {
    const x = (i % 3) * 40, y = Math.floor(i / 3) * 40;
    return cell(x, y, 40, 40) + (i === k ? shape({ t: 'daire', c: 'sari', x: x + 20, y: y + 20, r: 13, sw: 2.5 }) : '');
  }).join(''));

  BS.register({
    id: 'hafiza-resim', area: 'genel', group: 'Hafıza ve dikkat', title: 'Resim hafızası', short: 'Gördüğün resimleri hatırla', levels: 3,
    make(level, R) {
      return retry(() => {
        const ms = [8000, 7000, 6000][level - 1], px = [72, 60, 46][level - 1];
        let n, mode;
        if (level === 1) { n = R.int(2, 3); mode = n === 3 ? R.pick(['gordum', 'gormedim']) : 'gordum'; }
        else if (level === 2) { n = R.int(4, 5); mode = R.pick(['gordum', 'gormedim', 'ilk', 'son', ...(n === 5 ? ['orta'] : [])]); }
        else { n = R.int(6, 9); mode = R.pick(['konum', 'konum', 'gordum', 'gormedim']); }
        const seen = R.sample(EMO, n), unseen = EMO.filter(e => !seen.includes(e));
        let show, positions = null;
        if (level === 3) {
          positions = R.sample([0, 1, 2, 3, 4, 5, 6, 7, 8], n);
          const arr = Array(9).fill(''); seen.forEach((e, i) => { arr[positions[i]] = e; });
          show = gridHtml(arr, px);
        } else show = rowHtml(seen.map(e => pic(e, px)), px);
        const memory = { show, ms, say: 'Bu resimlere iyi bak!' };
        const op = e => pic(e, 60);
        if (mode === 'gordum') {
          const correct = R.pick(seen), ch = choices(R, correct, R.sample(unseen, 6), 4);
          return { say: 'Hangisini gördün?', stem: '', options: ch.items.map(op), answer: ch.answer, cols: 4, memory, time: 20,
            explain: 'Bu resim az önce ekrandaydı. Diğerleri hiç yoktu.' };
        }
        if (mode === 'gormedim') {
          const correct = R.pick(unseen), ch = choices(R, correct, R.sample(seen, Math.min(n, 6)), 4);
          return { say: 'Hangisini görmedin?', stem: '', options: ch.items.map(op), answer: ch.answer, cols: 4, memory, time: 20,
            explain: 'Üç resmi az önce gördün. Bu resim ekranda yoktu.' };
        }
        if (mode === 'ilk' || mode === 'son' || mode === 'orta') {
          const idx = mode === 'ilk' ? 0 : mode === 'son' ? n - 1 : 2, correct = seen[idx];
          const ch = choices(R, correct, seen.filter((_, i) => i !== idx), 4);
          const say = { ilk: 'En solda hangi resim vardı?', son: 'En sağda hangi resim vardı?', orta: 'Tam ortada hangi resim vardı?' }[mode];
          const why = { ilk: 'Resimler soldan sağa dizilmişti. En soldaki bu resimdi.', son: 'Resimler soldan sağa dizilmişti. En sağdaki bu resimdi.', orta: 'Beş resmin tam ortasındaki bu resimdi.' }[mode];
          return { say, stem: '', options: ch.items.map(op), answer: ch.answer, cols: 4, memory, time: 20, explain: why };
        }
        // konum
        const idx = R.int(0, n - 1), target = seen[idx], k = positions[idx];
        const ch = choices(R, k, [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(v => v !== k), 4, v => String(v));
        return { say: 'Bu resim hangi kutudaydı? İşaretli kutuyu seç.', stem: rowHtml([pic(target, 64)], 64), options: ch.items.map(markGrid),
          answer: ch.answer, cols: 2, memory, time: 20, explain: 'Bu resim ızgarada sarı noktayla gösterilen kutudaydı. Kutuların yerine bakmıştık.' };
      });
    }
  });

  /* =====================================================================
     HAFIZA-ŞEKİL
     ===================================================================== */
  const seqSvg = seq => svg(seq.length * 64, 64, seq.map((s, i) => cell(i * 64, 0, 64, 64) + shape({ t: s.t, c: s.c, x: i * 64 + 32, y: 32, r: 21, sw: 2.5 })).join(''));
  BS.register({
    id: 'hafiza-sekil', area: 'genel', group: 'Hafıza ve dikkat', title: 'Şekil sırası', short: 'Renkli şekillerin sırasını hatırla', levels: 3,
    make(level, R) {
      return retry(() => {
        const n = [3, 4, 5][level - 1], ms = [8000, 7000, 6000][level - 1];
        const sh = R.sample(BASIT, n), co = R.sample(RENKLER, n);
        const seq = sh.map((t, i) => ({ t, c: co[i] }));
        const mut = () => {
          const s = seq.map(x => ({ ...x }));
          const kinds = level === 1 ? ['swapAdj', 'recolor'] : level === 2 ? ['swapAdj', 'swapAny', 'recolor', 'reshape'] : ['swapAdj', 'swapAny', 'recolor', 'reshape', 'swapColors'];
          const k = R.pick(kinds), i = R.int(0, n - 1);
          let j = R.int(0, n - 1); while (j === i) j = R.int(0, n - 1);
          if (k === 'swapAdj') { const a = R.int(0, n - 2);[s[a], s[a + 1]] = [s[a + 1], s[a]]; }
          else if (k === 'swapAny') { [s[i], s[j]] = [s[j], s[i]]; }
          else if (k === 'swapColors') { const c = s[i].c; s[i].c = s[j].c; s[j].c = c; }
          else if (k === 'recolor') s[i].c = R.pick(RENKLER.filter(x => x !== s[i].c));
          else s[i].t = R.pick(BASIT.filter(x => x !== s[i].t));
          return s;
        };
        const ch = choices(R, seq, Array.from({ length: 14 }, mut), 4);
        return { say: 'Hangi sıra gösterilmişti?', stem: '', options: ch.items.map(seqSvg), answer: ch.answer, cols: 2, time: 20,
          memory: { show: seqSvg(seq), ms, say: 'Şekillerin sırasına ve renklerine iyi bak!' },
          explain: 'Soldan sağa her şekle bak: önce hangisi, sonra hangisi geliyordu, renkleri neydi? Doğru sıra bu.' };
      });
    }
  });

  /* =====================================================================
     FARK-BUL
     ===================================================================== */
  /** Kart: items=[{t,c,x,y,r,rot,mir}] ; tint=arka plan tonu (yalnız süs, seçenekleri ayırt eder) */
  const fbCard = (items, tint) => svg(100, 100, `<rect x="3" y="3" width="94" height="94" rx="10" fill="${tint}" stroke="#c9d3e3" stroke-width="2"/>` +
    items.map(it => shape({ sw: 2, ...it })).join(''));
  BS.register({
    id: 'fark-bul', area: 'genel', group: 'Hafıza ve dikkat', title: 'Farkı bul', short: 'Biraz farklı olan resmi bul', levels: 3,
    make(level, R) {
      // Üç kart birebir aynı olmalı (gerçek soru biçimi); bu yüzden "seçenekler farklı" denetimi yapan retry kullanılmaz
      for (let tries = 0; ; tries++) {
        let pos, r, pool, props;
        if (level === 1) { pos = [[30, 30], [70, 30], [50, 72]]; r = 18; pool = BASIT; props = ['c', 't']; }
        else if (level === 2) { pos = [[28, 28], [72, 28], [28, 72], [72, 72]]; r = 17; pool = [...KIRAL, 'ok']; props = ['c', 'rot', 'mir']; }
        else { pos = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) pos.push([20 + j * 30, 20 + i * 30]); r = 11; pool = [...KIRAL, 'ok', 'daire', 'kare', 'yildiz']; props = ['c', 'rot', 'mir']; }
        const m = pos.length;
        const base = pos.map(([x, y]) => ({ t: R.pick(pool), c: R.pick(RENKLER), x, y, r, rot: level === 1 ? 0 : R.pick([0, 90, 180, 270]) }));
        const i = R.int(0, m - 1), it = base[i], odd = base.map(b => ({ ...b }));
        let p = R.pick(props);
        if ((p === 'rot' || p === 'mir') && !KIRAL.includes(it.t) && it.t !== 'ok') p = 'c';
        if (p === 'mir' && it.t === 'ok') p = 'rot';
        if (p === 'c') odd[i].c = R.pick(RENKLER.filter(x => x !== it.c));
        else if (p === 't') odd[i].t = R.pick(BASIT.filter(x => x !== it.t));
        else if (p === 'rot') odd[i].rot = (it.rot + R.pick([90, 180, 270])) % 360;
        else odd[i].mir = true;
        const all = [base, base, base, odd];
        const order = R.shuffle([0, 1, 2, 3]);
        const options = order.map(o => fbCard(all[o], '#ffffff'));
        if (options[order.indexOf(3)] === options[order.indexOf(0)] && tries < 50) continue; // fark görünmüyorsa yeniden
        const why = p === 'c' ? 'Hepsi aynı resim, yalnız birinde bir şeklin rengi değişmiş.' : p === 't' ? 'Hepsi aynı resim, yalnız birinde bir şekil başka bir şekil olmuş.' :
          'Hepsi aynı resim, yalnız birinde bir şekil başka tarafa dönmüş. Küçük şekillere tek tek bak.';
        return { say: level === 3 ? 'Hangi ızgara ötekilerden biraz farklı? Küçük şekillere tek tek bak.' : 'Hangisi ötekilerden biraz farklı?',
          stem: '', options, answer: order.indexOf(3), cols: level === 3 ? 2 : 4, time: [20, 30, 40][level - 1], explain: why };
      }
    }
  });

  /* =====================================================================
     RESİMLİ ANALOJİ (A:B = C:?)  — çift biçimi [A, B, A adı, B adı]
     ===================================================================== */
  const REL = {
    yer: { ad: 'hayvan ve yaşadığı yer', L: [1, 2, 3], pairs: [['🐟', '🌊', 'balık', 'deniz'], ['🐪', '🏜️', 'deve', 'çöl'], ['🐧', '❄️', 'penguen', 'kar ve buz'], ['🐒', '🌴', 'maymun', 'palmiye'], ['🐦', '🌳', 'kuş', 'ağaç'], ['🐕', '🏠', 'köpek', 'ev'], ['🐻', '🌲', 'ayı', 'orman']] },
    yiyecek: { ad: 'hayvan ve yediği şey', L: [1, 2, 3], pairs: [['🐒', '🍌', 'maymun', 'muz'], ['🐰', '🥕', 'tavşan', 'havuç'], ['🐶', '🦴', 'köpek', 'kemik'], ['🐭', '🧀', 'fare', 'peynir'], ['🐼', '🎋', 'panda', 'bambu'], ['🐝', '🌸', 'arı', 'çiçek'], ['🐴', '🌾', 'at', 'saman'], ['🐛', '🍃', 'tırtıl', 'yaprak'], ['🐱', '🐟', 'kedi', 'balık'], ['🐔', '🌽', 'tavuk', 'mısır'], ['🐻', '🍯', 'ayı', 'bal']] },
    urun: { ad: 'yapan şey ve yaptığı ürün', L: [2, 3], pairs: [['🐄', '🥛', 'inek', 'süt'], ['🐝', '🍯', 'arı', 'bal'], ['🐔', '🥚', 'tavuk', 'yumurta'], ['🌳', '🍎', 'ağaç', 'elma'], ['🌾', '🍞', 'buğday', 'ekmek'], ['🐑', '🧶', 'koyun', 'yün'], ['🌽', '🍿', 'mısır', 'patlamış mısır'], ['🥛', '🧀', 'süt', 'peynir'], ['🥔', '🍟', 'patates', 'cips'], ['🌴', '🥥', 'palmiye', 'hindistan cevizi']] },
    gelisim: { ad: 'önceki hâli ve sonraki hâli', L: [2, 3], pairs: [['🐛', '🦋', 'tırtıl', 'kelebek'], ['🥚', '🐥', 'yumurta', 'civciv'], ['🌱', '🌳', 'fide', 'ağaç'], ['👶', '🧒', 'bebek', 'çocuk'], ['🐥', '🐔', 'civciv', 'tavuk']] },
    giyilir: { ad: 'vücudumuzun parçası ve ona takılan şey', L: [1, 2], pairs: [['🦶', '👟', 'ayak', 'ayakkabı'], ['🤚', '🧤', 'el', 'eldiven'], ['👂', '🎧', 'kulak', 'kulaklık'], ['👀', '👓', 'göz', 'gözlük']] },
    meslek: { ad: 'kişi ve onunla ilgili şey', L: [2, 3], pairs: [['👷', '🔨', 'inşaatçı', 'çekiç'], ['👮', '🚓', 'polis', 'polis arabası'], ['🤡', '🎪', 'palyaço', 'sirk çadırı'], ['👸', '👑', 'prenses', 'taç'], ['🚴', '🚲', 'bisikletçi', 'bisiklet']] },
    parca: { ad: 'bütün ve parçası', L: [2, 3], pairs: [['🏠', '🚪', 'ev', 'kapı'], ['🌳', '🍃', 'ağaç', 'yaprak'], ['🎄', '⭐', 'çam ağacı', 'yıldız'], ['🎂', '🕯️', 'pasta', 'mum'], ['🚢', '⚓', 'gemi', 'çapa']] },
    hava: { ad: 'hava durumu ve işimize yarayan şey', L: [2, 3], pairs: [['☀️', '🕶️', 'güneş', 'gözlük'], ['🌧️', '☔', 'yağmur', 'şemsiye'], ['❄️', '🧣', 'kar', 'atkı']] },
    dogal: { ad: 'birlikte görülen şeyler', L: [2, 3], pairs: [['☀️', '🌻', 'güneş', 'ayçiçeği'], ['🌧️', '🌈', 'yağmur', 'gökkuşağı'], ['🌙', '⭐', 'ay', 'yıldız'], ['⛄', '❄️', 'kardan adam', 'kar']] },
    tasit: { ad: 'taşıt ve gittiği yer', L: [1, 2], pairs: [['🚢', '🌊', 'gemi', 'deniz'], ['✈️', '☁️', 'uçak', 'gökyüzü'], ['🚂', '🛤️', 'tren', 'ray'], ['🚗', '🛣️', 'araba', 'yol'], ['🚀', '🌙', 'roket', 'ay']] },
    islev: { ad: 'alet ve onunla yapılan iş', L: [1, 2, 3], pairs: [['✂️', '📄', 'makas', 'kâğıt'], ['🖌️', '🖼️', 'fırça', 'resim'], ['🔑', '🚪', 'anahtar', 'kapı'], ['🎣', '🐟', 'olta', 'balık'], ['✏️', '📓', 'kalem', 'defter'], ['🥄', '🥣', 'kaşık', 'çorba kasesi']] },
    zit: { ad: 'birbirinin tersi olan şeyler', L: [1, 2], pairs: [['☀️', '🌙', 'gündüz', 'gece'], ['🔥', '❄️', 'sıcak', 'soğuk'], ['🐢', '🐇', 'yavaş', 'hızlı'], ['😀', '😢', 'gülen yüz', 'ağlayan yüz'], ['⬆️', '⬇️', 'yukarı', 'aşağı'], ['🔓', '🔒', 'açık kilit', 'kapalı kilit'], ['🐘', '🐭', 'büyük', 'küçük'], ['👴', '👶', 'yaşlı', 'bebek']] },
    renk: { ad: 'nesne ve rengi', L: [1, 2], pairs: [['🍎', '❤️', 'elma', 'kırmızı'], ['🍌', '💛', 'muz', 'sarı'], ['🍃', '💚', 'yaprak', 'yeşil'], ['🌊', '💙', 'deniz', 'mavi'], ['🍇', '💜', 'üzüm', 'mor'], ['🍊', '🧡', 'portakal', 'turuncu']] }
  };
  const REL_KEYS = Object.keys(REL);
  const ALLPAIRS = REL_KEYS.flatMap(k => REL[k].pairs.map(p => ({ rel: k, a: p[0], b: p[1], na: p[2], nb: p[3] })));
  const ALL_B = [...new Set(ALLPAIRS.map(p => p.b))];

  BS.register({
    id: 'resimli-analoji', area: 'genel', group: 'Kavram ve akıl yürütme', title: 'Resimli analoji', short: 'Birincideki ilgi ikincide de olsun', levels: 3,
    make(level, R) {
      return retry(() => {
        const rels = REL_KEYS.filter(k => REL[k].L.includes(level));
        const rk = R.pick(rels), list = ALLPAIRS.filter(p => p.rel === rk);
        const [p1, p2] = R.sample(list, 2);
        if (new Set([p1.a, p1.b, p2.a, p2.b]).size < 4) return null;
        const A1 = p1.a, B1 = p1.b, C = p2.a, B2 = p2.b;
        const forbid = new Set([A1, B1, C, B2]);
        // C ile (herhangi bir ilişkide) bağlantılı emojiler
        const relatedToC = new Set(ALLPAIRS.filter(p => p.a === C).map(p => p.b).concat(ALLPAIRS.filter(p => p.b === C).map(p => p.a)));
        const strongC = [...new Set(ALLPAIRS.filter(p => p.rel !== rk && p.a === C).map(p => p.b).concat(ALLPAIRS.filter(p => p.rel !== rk && p.b === C).map(p => p.a)))].filter(e => !forbid.has(e));
        const relatedAB = [...new Set(ALLPAIRS.filter(p => p.rel !== rk && (p.a === A1 || p.a === B1 || p.b === A1 || p.b === B1)).flatMap(p => [p.a, p.b]))].filter(e => !forbid.has(e) && e !== C);
        const sameRel = list.map(p => p.b).filter(e => !forbid.has(e));
        const randomB = ALL_B.filter(e => !forbid.has(e) && !relatedToC.has(e) && !sameRel.includes(e));
        const take = (arr, k) => R.sample(arr, Math.min(k, arr.length));
        let picks;
        if (level === 1) picks = [...take(randomB, 3)];
        else if (level === 2) picks = [...take(strongC, 1), ...take(relatedAB, 1), ...take(sameRel, 1), ...take(randomB, 2)];
        else picks = [...take(strongC, 2), ...take(sameRel, 2), ...take(relatedAB, 1), ...take(randomB, 1)];
        const uniq = [...new Set(picks)].filter(e => e !== B2);
        // önce seçilen çeldiriciler, sonra rastgele doldurma
        const final = [...uniq, ...R.shuffle(randomB.filter(e => !uniq.includes(e)))].slice(0, 3);
        if (final.length < 3) return null;
        const ch = choices(R, B2, final, 4, v => v);
        const sep = '<span style="display:inline-block;width:3px;height:56px;background:#c9d3e3;margin:0 8px;border-radius:2px"></span>';
        const arrow = '<span style="font-size:34px;font-weight:800;color:#4a6283">➜</span>';
        const stem = rowHtml([pic(A1, 60), arrow, pic(B1, 60), sep, pic(C, 60), arrow, pic('❓', 60)], 60, 8);
        return { say: 'Birinci resim ikinciyle nasıl ilgiliyse, üçüncü resim de hangisiyle öyle ilgilidir?', text: 'İlk çiftteki ilgi neyse, ikinci çiftte de o olsun.',
          stem, options: ch.items.map(e => pic(e, 60)), answer: ch.answer, cols: 4, time: 25,
          explain: `${p1.na[0].toLocaleUpperCase('tr') + p1.na.slice(1)} ile ${p1.nb} arasında bir ilgi var: ${REL[rk].ad}. Aynı ilgi ${p2.na} ile ${p2.nb} arasında da var.` };
      });
    }
  });

  /* =====================================================================
     SINIFLAMA
     ===================================================================== */
  const CATS = {
    meyve: { ad: 'meyve', e: ['🍎', '🍌', '🍇', '🍓', '🍊', '🍉', '🍑', '🍒', '🍍', '🥝', '🍐', '🍋'] },
    sebze: { ad: 'sebze', e: ['🥕', '🌽', '🥔', '🥦', '🥬', '🥒', '🍆'] },
    tasit: { ad: 'taşıt', e: ['🚗', '🚌', '🚲', '✈️', '🚂', '🚢', '🚁', '🚜', '🚑', '🚒', '🛵', '🚀'] },
    hayvan: { ad: 'hayvan', e: ['🐶', '🐱', '🐘', '🦁', '🐯', '🐴', '🐄', '🐑', '🐒', '🐰', '🐻', '🐷'] },
    giysi: { ad: 'giysi', e: ['👕', '👖', '👗', '🧦', '🧢', '👟', '🧥', '👒', '🎩', '🧣', '🧤'] },
    muzik: { ad: 'müzik aleti', e: ['🎸', '🎹', '🥁', '🎺', '🎻', '🎷'] },
    mutfak: { ad: 'mutfak eşyası', e: ['🍴', '🥄', '🍳', '🔪', '🥣', '🧂'] },
    oyuncak: { ad: 'oyuncak', e: ['⚽', '🧸', '🎈', '🎲', '🏀', '🧩', '🎯'] },
    okul: { ad: 'okul eşyası', e: ['✏️', '📓', '📏', '✂️', '🎒', '📚'] },
    gok: { ad: 'gökyüzünde görülen şey', e: ['☀️', '🌙', '⭐', '☁️', '🌈', '⚡'] }
  };
  const CAT_KEYS = Object.keys(CATS);
  const SUBS = [
    { good: { ad: 'uçan hayvan', e: ['🐦', '🦅', '🦆', '🦉', '🦋', '🐝', '🦇'] }, bad: { ad: 'uçamayan hayvan', e: ['🐧', '🐘', '🐶', '🐱', '🐄', '🐢', '🐟'] } },
    { good: { ad: 'suda yaşayan hayvan', e: ['🐟', '🐠', '🐬', '🐳', '🦈', '🐙', '🐡'] }, bad: { ad: 'karada yaşayan hayvan', e: ['🐶', '🐱', '🐘', '🦁', '🐴', '🐄', '🐑'] } },
    { good: { ad: 'evcil hayvan', e: ['🐶', '🐱', '🐄', '🐑', '🐴', '🐰'] }, bad: { ad: 'vahşi hayvan', e: ['🦁', '🐯', '🐻', '🐺', '🐘', '🦒'] } },
    { good: { ad: 'meyve', e: CATS.meyve.e }, bad: { ad: 'sebze', e: CATS.sebze.e } },
    { good: { ad: 'karada giden taşıt', e: ['🚗', '🚌', '🚲', '🚂', '🚜', '🛵'] }, bad: { ad: 'havada giden taşıt', e: ['✈️', '🚁', '🚀'] } }
  ];
  BS.register({
    id: 'siniflama', area: 'genel', group: 'Kavram ve akıl yürütme', title: 'Gruplama', short: 'Gruba uymayanı ya da uyanı bul', levels: 3,
    make(level, R) {
      return retry(() => {
        const mode = R.pick(['farkli', 'gibi']);
        const op = e => pic(e, 60);
        if (level < 3) {
          const [ka, kb] = R.sample(CAT_KEYS, 2), A = CATS[ka], B = CATS[kb];
          if (mode === 'farkli') {
            const three = R.sample(A.e, 3), odd = R.pick(B.e), ch = choices(R, odd, three, 4, v => v);
            return { say: 'Hangisi diğerlerine uymuyor?', stem: '', options: ch.items.map(op), answer: ch.answer, cols: 4, time: level === 1 ? 20 : 25,
              explain: `Üçü ${A.ad}, biri ${B.ad}. O yüzden ${B.ad} olan farklı.` };
          }
          const ex = R.sample(A.e, 3), correct = R.pick(A.e.filter(e => !ex.includes(e)));
          const others = R.sample(CAT_KEYS.filter(k => k !== ka), 3).map(k => R.pick(CATS[k].e));
          const ch = choices(R, correct, others, 4, v => v);
          return { say: 'Bunlar gibi olan hangisi?', stem: rowHtml(ex.map(e => pic(e, 60)), 60, 12), options: ch.items.map(op), answer: ch.answer, cols: 4, time: level === 1 ? 20 : 25,
            explain: `Yukarıdakilerin hepsi ${A.ad}. Seçeneklerden yalnız biri ${A.ad}.` };
        }
        const S = R.pick(SUBS);
        if (mode === 'farkli') {
          const flip = R.chance(.4) && S.bad.e.length >= 3, main = flip ? S.bad : S.good, minor = flip ? S.good : S.bad;
          const three = R.sample(main.e, 3), odd = R.pick(minor.e), ch = choices(R, odd, three, 4, v => v);
          if (S.good.e.includes(odd) && S.bad.e.includes(odd)) return null;
          if (three.some(e => minor.e.includes(e))) return null;
          return { say: 'Hangisi diğerlerine uymuyor?', stem: '', options: ch.items.map(op), answer: ch.answer, cols: 4, time: 25,
            explain: `Üçü ${main.ad}, bu ise ${minor.ad}. O yüzden farklı.` };
        }
        const ex = R.sample(S.good.e, 3), correct = R.pick(S.good.e.filter(e => !ex.includes(e)));
        const wrong = R.sample(S.bad.e.filter(e => !S.good.e.includes(e)), 3);
        if (wrong.length < 3) return null;
        const ch = choices(R, correct, wrong, 4, v => v);
        return { say: 'Bunlar gibi olan hangisi?', stem: rowHtml(ex.map(e => pic(e, 60)), 60, 12), options: ch.items.map(op), answer: ch.answer, cols: 4, time: 25,
          explain: `Örneklerin hepsi ${S.good.ad}. Doğru seçenek de ${S.good.ad}; ötekiler ${S.bad.ad}.` };
      });
    }
  });

  /* =====================================================================
     ŞİFRE
     ===================================================================== */
  const SYM = [{ t: 'daire', c: 'kirmizi' }, { t: 'kare', c: 'mavi' }, { t: 'ucgen', c: 'sari' }, { t: 'yildiz', c: 'yesil' }, { t: 'kalp', c: 'mor' }, { t: 'elmas', c: 'turuncu' }];
  const symG = (s, x, y, r = 20) => shape({ t: s.t, c: s.c, x, y, r, sw: 2.5 });
  const symKey = s => s.t;
  /** Örneklerle tutarlı tüm eşlemeler üzerinden sorgu kodlarının kümesini döndürür (benzersizse boyutu 1). */
  function solveCodes(examples, query) {
    const syms = [...new Set([...examples.flatMap(e => e.syms), ...query])];
    const out = new Set(), asg = {}, used = new Set();
    const consistent = () => examples.every(e => { const seen = {}; return e.syms.every((s, i) => { if (asg[s] !== undefined && asg[s] !== e.code[i]) return false; if (seen[s] !== undefined && seen[s] !== e.code[i]) return false; seen[s] = e.code[i]; return true; }); });
    const rec = i => {
      if (out.size > 1) return;
      if (i === syms.length) { out.add(query.map(s => asg[s]).join('')); return; }
      for (let d = 1; d <= 9; d++) {
        if (used.has(d)) continue;
        asg[syms[i]] = d; used.add(d);
        if (consistent()) rec(i + 1);
        used.delete(d); delete asg[syms[i]];
      }
    };
    rec(0);
    return out;
  }
  /** Bir satır: şekiller + '=' + (rakamlar | soru kutusu). Dönen {g, w} */
  function codeRow(syms, digits, x0, y, cw = 62) {
    let g = '';
    syms.forEach((s, i) => { g += cell(x0 + i * cw, y, cw, cw) + symG(s, x0 + i * cw + cw / 2, y + cw / 2, 18); });
    const ex = x0 + syms.length * cw;
    g += txt(ex + 20, y + cw / 2 + 12, '=', 36, '#4a6283');
    if (digits) { digits.forEach((d, i) => { g += cell(ex + 44 + i * 44, y, 44, cw) + txt(ex + 44 + i * 44 + 22, y + cw / 2 + 13, d, 36); }); return { g, w: ex + 44 + digits.length * 44 - x0 }; }
    g += qbox(ex + 44, y, 100, cw);
    return { g, w: ex + 144 - x0 };
  }
  BS.register({
    id: 'sifre', area: 'genel', group: 'Kavram ve akıl yürütme', title: 'Şifre', short: 'Şekillerin şifresini çöz', levels: 3,
    make(level, R) {
      return retry(() => {
        if (level === 1 || (level === 2 && R.chance(.5))) {
          // anahtar tablo verilir; şekil dizisi -> sayı
          const nk = level === 1 ? R.int(3, 4) : 4, nq = level === 1 ? 2 : R.int(3, 4);
          const ks = R.sample(SYM, nk), dg = R.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], nk);
          const q = R.sample(ks.map((_, i) => i), nq);
          const code = q.map(i => dg[i]).join('');
          let g = '';
          ks.forEach((s, i) => { g += cell(i * 74, 0, 70, 108) + symG(s, i * 74 + 35, 36, 22) + txt(i * 74 + 35, 92, dg[i], 40); });
          const qs = q.map(i => ks[i]);
          const row = codeRow(qs, null, 0, 120, 70);
          g += row.g;
          const W = Math.max(nk * 74, row.w), H = 192;
          const pool = [];
          for (let k = 0; k < 14; k++) {
            const a = q.map(i => dg[i]);
            const t = R.pick(['swap', 'other', 'other']);
            if (t === 'swap') { const i = R.int(0, nq - 2);[a[i], a[i + 1]] = [a[i + 1], a[i]]; }
            else { a[R.int(0, nq - 1)] = R.pick(dg); }
            pool.push(a.join(''));
          }
          const ch = choices(R, code, pool, 4, v => v);
          return { say: 'Her şeklin bir sayısı var. Alttaki şekillerin şifresi hangi sayı?', stem: svg(W, H, g, 'sm'), options: ch.items, answer: ch.answer, cols: 4, optClass: 'text', time: level === 1 ? 40 : 50,
            explain: 'Üstteki tabloya bak: her şeklin altında kendi sayısı yazıyor. Alttaki şekilleri soldan sağa okuyup sayılarını yan yana yazınca ' + code + ' çıkıyor.' };
        }
        if (level === 2) {
          // sayı -> şekil dizisi
          const nk = R.int(4, 5), nq = 3;
          const ks = R.sample(SYM, nk), dg = R.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], nk);
          const q = R.sample(ks.map((_, i) => i), nq), seq = q.map(i => ks[i]), num = q.map(i => dg[i]).join('');
          let g = '';
          ks.forEach((s, i) => { g += cell(i * 74, 0, 70, 108) + symG(s, i * 74 + 35, 36, 22) + txt(i * 74 + 35, 92, dg[i], 40); });
          g += cell(0, 120, 170, 70) + txt(85, 120 + 35 + 15, num, 44) + txt(190, 120 + 35 + 14, '=', 36, '#4a6283') + qbox(210, 120, 100, 70);
          const pool = Array.from({ length: 16 }, () => {
            const s = seq.slice(), t = R.pick(['swap', 'other', 'other']);
            if (t === 'swap') { const i = R.int(0, nq - 2);[s[i], s[i + 1]] = [s[i + 1], s[i]]; }
            else { const i = R.int(0, nq - 1); s[i] = R.pick(ks.filter(x => x !== s[i])); }
            return s;
          });
          const ch = choices(R, seq, pool, 4, v => v.map(symKey).join(','));
          const opt = s => svg(s.length * 64, 64, s.map((x, i) => cell(i * 64, 0, 64, 64) + symG(x, i * 64 + 32, 32, 20)).join(''));
          return { say: 'Bu şifre hangi şekillerden oluşuyor?', stem: svg(Math.max(nk * 74, 310), 192, g, 'sm'), options: ch.items.map(opt), answer: ch.answer, cols: 2, time: 50,
            explain: 'Sayıyı soldan sağa oku. Her sayının tablodaki şeklini bul ve sırayla yan yana koy: ' + num + ' bu şekil dizisi olur.' };
        }
        // Seviye 3: anahtar yok; iki örnekten çıkarım
        const five = R.sample(SYM, 5), dg = R.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], 5);
        const idx = R.shuffle([0, 1, 2, 3, 4]);
        const [a, b, c, d] = idx; // a,b,c: 1. örnek; b,d (+ isteğe bağlı e): 2. örnek
        const ex1 = [a, b, c], ex2 = R.chance(.5) ? [b, d] : [d, b];
        const e2 = R.chance(.4) ? [...ex2, idx[4]] : ex2;
        const examples = [ex1, e2].map(ix => ({ syms: ix.map(i => five[i].t), code: ix.map(i => dg[i]) }));
        const covered = new Set([...ex1, ...e2]);
        const qpool = [...covered];
        const nq = R.int(3, 4);
        const query = R.sample(qpool, Math.min(nq, qpool.length));
        // sorgu hem yalnız 1. örnekte hem yalnız 2. örnekte geçen bir şekil içersin (iki örneği de kullandırır)
        if (!query.some(i => ex1.includes(i) && !e2.includes(i)) || !query.some(i => e2.includes(i) && !ex1.includes(i))) return null;
        const qsym = query.map(i => five[i].t), code = query.map(i => dg[i]).join('');
        const sol = solveCodes(examples, qsym);
        if (sol.size !== 1 || !sol.has(code)) return null; // benzersiz çözülebilirlik doğrulaması
        const r1 = codeRow(ex1.map(i => five[i]), ex1.map(i => dg[i]), 0, 0);
        const r2 = codeRow(e2.map(i => five[i]), e2.map(i => dg[i]), 0, 76);
        const r3 = codeRow(query.map(i => five[i]), null, 0, 170);
        const W = Math.max(r1.w, r2.w, r3.w);
        const sep = `<line x1="0" y1="152" x2="${W}" y2="152" stroke="#c9d3e3" stroke-width="3" stroke-dasharray="8 6"/>`;
        const digs = query.map(i => dg[i]);
        const pool = Array.from({ length: 16 }, () => {
          const a2 = digs.slice(), t = R.pick(['swap', 'other', 'other']);
          if (t === 'swap') { const i = R.int(0, a2.length - 2);[a2[i], a2[i + 1]] = [a2[i + 1], a2[i]]; }
          else a2[R.int(0, a2.length - 1)] = R.pick(covered.size ? [...covered].map(i => dg[i]) : dg);
          return a2.join('');
        });
        const ch = choices(R, code, pool, 4, v => v);
        return { say: 'Üstteki iki şifreye bak. Ortak şekilden her şeklin sayısını bul. Sonra alttaki şifreyi çöz.', stem: svg(W, 240, r1.g + r2.g + sep + r3.g, 'sm'),
          options: ch.items, answer: ch.answer, cols: 4, optClass: 'text', time: 60,
          explain: 'İki satırda da bulunan şekle bak: onun sayısı iki satırda da aynı. Böylece her şeklin sayısını bulursun. Alttaki şekillerin sayılarını sırayla yazınca ' + code + ' çıkar.' };
      });
    }
  });

  /* =====================================================================
     TERAZİ
     ===================================================================== */
  const TSH = [{ t: 'daire', c: 'mavi' }, { t: 'kare', c: 'kirmizi' }, { t: 'ucgen', c: 'sari' }, { t: 'yildiz', c: 'yesil' }];
  /** Bir terazi çizer (x0 sol kenar). left/right: şekil listeleri; right=null ise soru kutusu */
  function scaleG(x0, left, right) {
    const lc = x0 + 45, rc = x0 + 165, mid = x0 + 105;
    let g = `<rect x="${mid - 36}" y="132" width="72" height="10" rx="5" fill="#4a6283"/><rect x="${mid - 5}" y="26" width="10" height="110" fill="#4a6283"/>` +
      `<line x1="${lc}" y1="30" x2="${rc}" y2="30" stroke="#4a6283" stroke-width="7" stroke-linecap="round"/><circle cx="${mid}" cy="30" r="9" fill="#f0a500" stroke="#1d1d1f" stroke-width="2"/>`;
    const pan = (cx, items, isQ) => {
      let s = `<line x1="${cx}" y1="30" x2="${cx - 44}" y2="104" stroke="#8a9bb5" stroke-width="2"/><line x1="${cx}" y1="30" x2="${cx + 44}" y2="104" stroke="#8a9bb5" stroke-width="2"/>`;
      if (isQ) s += qbox(cx - 40, 46, 80, 58);
      else {
        const n = items.length, per = Math.min(4, n), sp = Math.min((n <= 3 ? 14 : 10.5) * 2 + 3, 84 / per), r = Math.min(n <= 3 ? 14 : 10.5, (sp - 3) / 2);
        items.forEach((it, i) => {
          const row = Math.floor(i / per), inRow = Math.min(per, n - row * per), col = i % per;
          s += shape({ t: it.t, c: it.c, x: cx + (col - (inRow - 1) / 2) * sp, y: 102 - r - 2 - row * (2 * r + 2), r, sw: 2 });
        });
      }
      return s + `<path d="M${cx - 46} 104 Q${cx} 130 ${cx + 46} 104 Z" fill="#dbe4f2" stroke="#4a6283" stroke-width="3"/>`;
    };
    return g + pan(lc, left, false) + pan(rc, right || [], !right);
  }
  const rep = (s, n) => Array.from({ length: n }, () => s);
  const groupSvg = (s, n) => {
    const cols = n <= 3 ? n : n <= 4 ? 2 : n <= 6 ? 3 : 4, rows = Math.ceil(n / cols), r = Math.min(20, 44 / cols * 1.0, 44 / rows * 1.0);
    return svg(100, 100, Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), col = i % cols;
      return shape({ t: s.t, c: s.c, x: 50 + (col - (inRow - 1) / 2) * (r * 2 + 4), y: 50 + (row - (rows - 1) / 2) * (r * 2 + 4), r, sw: 2 });
    }).join(''));
  };
  BS.register({
    id: 'terazi', area: 'genel', group: 'Kavram ve akıl yürütme', title: 'Terazi', short: 'Dengedeki teraziden şekil say', levels: 3,
    make(level, R) {
      return retry(() => {
        const sh = R.sample(TSH, 3), A = sh[0], B = sh[1], K = sh[2];
        const ad = s => SEKIL_ADI[s.t];
        let stem, ans, say, explain, groupOpt = false, poolFn;
        if (level === 1) {
          const k = R.int(2, 4), n = R.int(2, 3);
          if (n * k > 9) return null;
          ans = n * k; groupOpt = R.chance(.5);
          stem = svg(450, 150, scaleG(0, [A], rep(B, k)) + scaleG(240, rep(A, n), null));
          say = `Terazi dengede. ${n} ${ad(A)} kaç ${ad(B)} eder?`;
          explain = `1 ${ad(A)} tam ${k} ${ad(B)} ediyor. ${n} tane olunca ${n} kere ${k} yani ${ans} ${ad(B)} eder.`;
          poolFn = () => [ans - 1, ans + 1, ans + 2, ans - 2, k, n + k, k + 1];
        } else if (level === 2) {
          const a = R.int(2, 3), b = R.int(2, 3);
          ans = a * b;
          stem = svg(690, 150, scaleG(0, [K], rep(A, a)) + scaleG(230, [A], rep(B, b)) + scaleG(460, [K], null));
          say = `Terazi dengede. 1 ${ad(K)} kaç ${ad(B)} eder?`;
          explain = `1 ${ad(K)} ${a} ${ad(A)} ediyor. 1 ${ad(A)} da ${b} ${ad(B)} ediyor. ${a} ${ad(A)} için ${a} kere ${b} yani ${ans} ${ad(B)} eder.`;
          poolFn = () => [ans - 1, ans + 1, a + b, a, b, ans + 2, ans - 2];
        } else {
          const combos = [];
          for (let x = 2; x <= 4; x++) for (let d = 1; d <= 2; d++) for (let r = 1; r <= 2; r++) for (let q = 0; q <= 2; q++) {
            const p = r + d, s = q + d * x;
            if (p + q <= 8 && r + s <= 8) combos.push({ x, d, r, q, p, s });
          }
          const c = R.pick(combos);
          ans = c.x;
          const L = [...rep(A, c.p), ...rep(B, c.q)], Rr = [...rep(A, c.r), ...rep(B, c.s)];
          stem = svg(450, 150, scaleG(0, L, Rr) + scaleG(240, [A], null));
          say = `Terazi dengede. 1 ${ad(A)} kaç ${ad(B)} eder?`;
          explain = `İki kefede de ortak şekilleri çıkar: ${c.r} ${ad(A)}${c.q ? ' ve ' + c.q + ' ' + ad(B) : ''} gider. ${c.d} ${ad(A)} ile ${c.s - c.q} ${ad(B)} kalır. Demek 1 ${ad(A)} ${c.x} ${ad(B)} eder.`;
          poolFn = () => [c.x - 1, c.x + 1, c.s, c.s - c.q, c.p, c.s + 1, c.d + c.x];
          // aritmetik kontrol: dengeyi doğrula
          if (c.p * c.x + c.q !== c.r * c.x + c.s) return null;
        }
        const pool = poolFn().filter(v => v >= 1 && v <= 12 && v !== ans);
        const ch = choices(R, ans, pool, 4, v => String(v));
        const options = ch.items.map(v => groupOpt ? groupSvg(B, v) : String(v));
        return { say, stem, options, answer: ch.answer, cols: 4, optClass: groupOpt ? undefined : 'text', time: [45, 50, 60][level - 1], explain,
          meta: { ans } };
      });
    }
  });

  /* =====================================================================
     SAYI-ÖRÜNTÜ
     ===================================================================== */
  const countG = (n, s, cx, cy, w) => {
    const cols = n <= 3 ? n : n <= 4 ? 2 : n <= 6 ? 3 : 4, rows = Math.ceil(n / cols);
    const r = Math.min(15, w / cols * .4, w / rows * .4), sx = w / cols, sy = Math.min(w / rows, sx);
    return Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), col = i % cols;
      return shape({ t: s.t, c: s.c, x: cx + (col - (inRow - 1) / 2) * sx, y: cy + (row - (rows - 1) / 2) * sy, r, sw: 2 });
    }).join('');
  };
  BS.register({
    id: 'sayi-oruntu', area: 'genel', group: 'Kavram ve akıl yürütme', title: 'Sayı örüntüsü', short: 'Kaç tane olmalı?', levels: 3,
    make(level, R) {
      return retry(() => {
        let seq, holeIdx, why;
        const kinds = level === 1 ? ['art1', 'art2'] : level === 2 ? ['art', 'art', 'azal'] : ['ucgen', 'zipla', 'katla', 'ortada'];
        const kind = R.pick(kinds);
        const mk = (start, step, len) => Array.from({ length: len }, (_, i) => start + i * step);
        if (kind === 'art1') { seq = mk(R.int(1, 5), 1, 4); why = 'Her seferinde bir tane daha ekleniyor.'; }
        else if (kind === 'art2') { seq = mk(R.int(1, 3), 2, 4); why = 'Her seferinde iki tane daha ekleniyor.'; }
        else if (kind === 'art') { const st = R.int(1, 3); seq = mk(R.int(1, 3), st, 5); why = `Her seferinde ${st} tane daha ekleniyor.`; }
        else if (kind === 'azal') { const st = R.int(1, 2); seq = mk(R.int(9, 12), -st, 5); why = `Her seferinde ${st} tane azalıyor.`; }
        else if (kind === 'ucgen') { seq = [1, 3, 6, 10]; why = 'Eklenen sayı her seferinde bir artıyor: 2, 3, 4 tane eklendi.'; }
        else if (kind === 'zipla') { seq = [1, 2, 4, 5, 7, 8]; if (R.chance(.5)) seq = seq.map(v => v + 1); why = 'Sırayla bir tane, sonra iki tane ekleniyor.'; }
        else if (kind === 'katla') { seq = [1, 2, 4, 8]; why = 'Her seferinde sayı iki katına çıkıyor.'; }
        else { const st = R.int(1, 3); seq = mk(R.int(1, 3), st, 5); holeIdx = 2; why = `Her seferinde ${st} tane daha ekleniyor; boş kutu ortada.`; }
        if (holeIdx === undefined) holeIdx = seq.length - 1;
        if (seq.some(v => v < 1 || v > 12)) return null;
        const ans = seq[holeIdx];
        const s = { t: R.pick(BASIT), c: R.pick(RENKLER) };
        const W = 100, parts = seq.map((v, i) => cell(i * W, 0, W, W) + (i === holeIdx ? qbox(i * W, 0, W, W) : countG(v, s, i * W + W / 2, W / 2, 84)));
        const prev = holeIdx > 0 ? seq[holeIdx - 1] : ans + 1, next = seq[holeIdx + 1] !== undefined ? seq[holeIdx + 1] : ans + 3;
        const pool = [ans - 1, ans + 1, ans - 2, ans + 2, ans + 3, prev, next].filter(v => v >= 1 && v <= 12 && v !== ans);
        const ch = choices(R, ans, pool, 4, v => String(v));
        const opt = v => svg(100, 100, cell(0, 0, 100, 100) + countG(v, s, 50, 50, 84));
        return { say: 'Soru işaretli yerde kaç tane olmalı?', stem: svg(seq.length * W, W, parts.join('')), options: ch.items.map(opt), answer: ch.answer, cols: 4,
          time: [30, 40, 50][level - 1], explain: why + ` Böylece ${ans} tane olmalı.` };
      });
    }
  });

  /* =====================================================================
     KONUM
     ===================================================================== */
  const DIRS = [[0, -1, 0], [1, 0, 90], [0, 1, 180], [-1, 0, 270]]; // dx, dy, ok dönüşü: yukarı, sağ, aşağı, sol
  const inG = (x, y, n) => x >= 0 && y >= 0 && x < n && y < n;
  /** Mutlak yönlü adımları uygular; ızgara dışına çıkarsa null. */
  function simAbs(st, moves, n) {
    let [x, y] = st;
    for (const m of moves) { x += DIRS[m.d][0] * m.n; y += DIRS[m.d][1] * m.n; if (!inG(x, y, n)) return null; }
    return [x, y];
  }
  /** Göreli (ileri + dön) komutları uygular; yukarı bakarak başlar. */
  function simRel(st, cmds, n) {
    let [x, y] = st, f = 0;
    for (const c of cmds) {
      if (c.k === 'F') { x += DIRS[f][0] * c.n; y += DIRS[f][1] * c.n; if (!inG(x, y, n)) return null; }
      else f = (f + (c.k === 'R' ? 1 : 3)) % 4;
    }
    return [x, y];
  }
  const turnIcon = (cx, cy, right) => `<g transform="translate(${cx} ${cy}) scale(${right ? 1 : -1} 1)"><path d="M-9 14 V-4 H9" fill="none" stroke="#1f6feb" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><polygon points="8,-15 22,-4 8,7" fill="#1f6feb" stroke="#1d1d1f" stroke-width="2" stroke-linejoin="round"/></g>`;
  const star = (x, y, r) => shape({ t: 'yildiz', c: 'sari', x, y, r, sw: 2.5 });
  BS.register({
    id: 'konum', area: 'genel', group: 'Kavram ve akıl yürütme', title: 'Yön takibi', short: 'Oklara bak, nerede durur?', levels: 3,
    make(level, R) {
      return retry(() => {
        const n = level === 3 ? 4 : 3, CS = level === 3 ? 56 : 66;
        const rel = level === 3 && R.chance(.5);
        const nm = level === 1 ? R.int(1, 2) : level === 2 ? R.int(2, 3) : R.int(3, 4);
        const start = [R.int(0, n - 1), R.int(0, n - 1)];
        let moves = [], end = null, errs = [], icons;
        if (!rel) {
          let x = start[0], y = start[1], last = -1;
          for (let m = 0; m < nm; m++) {
            const dirs = [0, 1, 2, 3].filter(d => d !== last && d !== (last + 2) % 4 && inG(x + DIRS[d][0], y + DIRS[d][1], n));
            if (!dirs.length) return null;
            const d = R.pick(dirs); let cnt = R.int(1, 2);
            while (cnt > 1 && !inG(x + DIRS[d][0] * cnt, y + DIRS[d][1] * cnt, n)) cnt--;
            moves.push({ d, n: cnt }); x += DIRS[d][0] * cnt; y += DIRS[d][1] * cnt; last = d;
          }
          end = [x, y];
          const flip = (mv, f) => mv.map(m => ({ ...m, d: f[m.d] }));
          errs = [simAbs(start, moves.slice(0, -1), n), simAbs(start, moves.slice(1), n), simAbs(start, flip(moves, [0, 3, 2, 1]), n), simAbs(start, flip(moves, [2, 1, 0, 3]), n), simAbs(start, moves.map(m => ({ ...m, n: 1 })), n)];
          icons = moves.map(m => ({ w: m.n * 34, draw: x0 => Array.from({ length: m.n }, (_, i) => shape({ t: 'ok', c: 'mavi', x: x0 + 17 + i * 34, y: 24, r: 15, rot: DIRS[m.d][2], sw: 2.5 })).join('') }));
        } else {
          let x = start[0], y = start[1], f = 0;
          const segs = R.int(2, 3);
          for (let s = 0; s < segs; s++) {
            if (s > 0) { const right = R.chance(.5); moves.push({ k: right ? 'R' : 'L' }); f = (f + (right ? 1 : 3)) % 4; }
            let cnt = R.int(1, 2);
            while (cnt > 0 && !inG(x + DIRS[f][0] * cnt, y + DIRS[f][1] * cnt, n)) cnt--;
            if (cnt === 0) return null;
            moves.push({ k: 'F', n: cnt }); x += DIRS[f][0] * cnt; y += DIRS[f][1] * cnt;
          }
          end = [x, y];
          const sw = moves.map(m => m.k === 'R' ? { k: 'L' } : m.k === 'L' ? { k: 'R' } : m);
          errs = [simRel(start, moves.slice(0, -1), n), simRel(start, sw, n), simRel(start, moves.filter(m => m.k === 'F'), n), simRel(start, moves.map(m => m.k === 'F' ? { ...m, n: 1 } : m), n)];
          icons = moves.map(m => m.k === 'F' ? { w: m.n * 34, draw: x0 => Array.from({ length: m.n }, (_, i) => shape({ t: 'ok', c: 'mavi', x: x0 + 17 + i * 34, y: 24, r: 15, rot: 0, sw: 2.5 })).join('') } : { w: 44, draw: x0 => turnIcon(x0 + 22, 26, m.k === 'R') });
        }
        if (!end) return null;
        const G = n * CS;
        let aw = 0; icons.forEach(ic => { aw += ic.w + 22; }); aw -= 22;
        const W = Math.max(G, aw) + 10, ox = (W - G) / 2;
        let g = '';
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g += cell(ox + j * CS, i * CS, CS, CS);
        g += rel ? shape({ t: 'ok', c: 'mavi', x: ox + start[0] * CS + CS / 2, y: start[1] * CS + CS / 2, r: CS * .36, sw: 3 }) : star(ox + start[0] * CS + CS / 2, start[1] * CS + CS / 2, CS * .38);
        let x0 = (W - aw) / 2; const ay = G + 14;
        g += `<g transform="translate(0 ${ay})">` + icons.map(ic => { const s = ic.draw(x0); x0 += ic.w + 22; return s; }).join('') + '</g>';
        const stem = svg(W, G + ay + 50, g, 'sm');
        const O = n * 38;
        const optG = k => svg(O, O, Array.from({ length: n * n }, (_, i) => { const cx = (i % n) * 38, cy = Math.floor(i / n) * 38; return cell(cx, cy, 38, 38) + (k[0] === i % n && k[1] === Math.floor(i / n) ? star(cx + 19, cy + 19, 15) : ''); }).join(''));
        const ek = p => p[0] + ',' + p[1];
        const rnd = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) rnd.push([j, i]);
        const near = R.shuffle(errs.filter(Boolean));
        const pool = [...near, ...R.shuffle(rnd)];
        const ch = choices(R, end, pool, 4, ek);
        return { say: rel ? 'Ok yukarı bakıyor. Oklara bak. Yukarı ok ileri gitmek, bükülü ok dönmek demek. Ok nerede durur?' : 'Yıldız oklara göre kutuları gezer. Yıldız nerede durur?',
          stem, options: ch.items.map(optG), answer: ch.answer, cols: 2, time: [30, 40, 50][level - 1],
          explain: rel ? 'Ok ilk önce yukarı bakıyor. İleri oklarında bakılan yöne gider, bükülü okta sağa ya da sola döner. Adım adım izleyince işaretli kutuya varır.' :
            'Her ok bir kutu gitmek demek. Yıldızı başladığı yerden oklar nereyi gösteriyorsa o yöne birer birer kaydır. En son durduğu kutu doğru cevap.' };
      });
    }
  });

  /* =====================================================================
     DOMİNO
     ===================================================================== */
  const PIP = { 1: [[.5, .5]], 2: [[.3, .3], [.7, .7]], 3: [[.3, .3], [.5, .5], [.7, .7]], 4: [[.3, .3], [.7, .3], [.3, .7], [.7, .7]], 5: [[.3, .3], [.7, .3], [.5, .5], [.3, .7], [.7, .7]], 6: [[.3, .22], [.3, .5], [.3, .78], [.7, .22], [.7, .5], [.7, .78]] };
  /** Dikey domino taşı (w=60, h=108) */
  const dominoG = (x, y, top, bot) => {
    let g = `<rect x="${x}" y="${y}" width="60" height="108" rx="9" fill="#fffdf2" stroke="#1d1d1f" stroke-width="3"/><line x1="${x + 6}" y1="${y + 54}" x2="${x + 54}" y2="${y + 54}" stroke="#1d1d1f" stroke-width="3"/>`;
    [[top, 0], [bot, 54]].forEach(([v, oy]) => (PIP[v] || []).forEach(([px, py]) => { g += `<circle cx="${x + 6 + px * 48}" cy="${y + oy + 4 + py * 46}" r="5.5" fill="#1d1d1f"/>`; }));
    return g;
  };
  BS.register({
    id: 'domino', area: 'genel', group: 'Kavram ve akıl yürütme', title: 'Domino', short: 'Sıradaki domino taşını bul', levels: 3,
    make(level, R) {
      return retry(() => {
        const steps = level === 1 ? [[0, 1], [1, 0], [0, -1], [-1, 0]] : level === 2 ? [[1, 1], [-1, -1], [0, 2], [2, 0], [1, 1], [0, -2], [-2, 0], [2, 2], [1, 2], [2, 1]] : [[1, -1], [-1, 1], [2, 1], [1, 2], [2, -1], [1, -1]];
        const [st, sb] = R.pick(steps), len = level === 3 && R.chance(.5) ? 4 : 3;
        const starts = [];
        for (let a = 0; a <= 6; a++) for (let b = 0; b <= 6; b++) {
          const ok = Array.from({ length: len + 1 }, (_, i) => [a + i * st, b + i * sb]).every(([u, v]) => u >= 0 && u <= 6 && v >= 0 && v <= 6);
          if (ok) starts.push([a, b]);
        }
        if (!starts.length) return null;
        const [a, b] = R.pick(starts);
        const seq = Array.from({ length: len + 1 }, (_, i) => [a + i * st, b + i * sb]);
        const ans = seq[len], given = seq.slice(0, len);
        const parts = given.map((d, i) => cell(i * 76, 0, 76, 124) + dominoG(i * 76 + 8, 8, d[0], d[1])).join('') + qbox(len * 76, 0, 76, 124);
        const pool = [];
        [[0, 1], [0, -1], [1, 0], [-1, 0], [0, 2], [2, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].forEach(([du, dv]) => pool.push([ans[0] + du, ans[1] + dv]));
        pool.push([ans[1], ans[0]], given[len - 1], [given[len - 1][1], given[len - 1][0]]);
        const valid = pool.filter(([u, v]) => u >= 0 && u <= 6 && v >= 0 && v <= 6);
        const ch = choices(R, ans, valid, 4, d => d.join('-'));
        const opt = d => svg(76, 124, cell(0, 0, 76, 124) + dominoG(8, 8, d[0], d[1]));
        const t = st === 0 ? 'Üstteki nokta sayısı hep aynı kalıyor' : st > 0 ? `Üstteki nokta sayısı her taşta ${st} artıyor` : `Üstteki nokta sayısı her taşta ${-st} azalıyor`;
        const bt = sb === 0 ? 'alttaki nokta sayısı hep aynı kalıyor' : sb > 0 ? `alttaki nokta sayısı her taşta ${sb} artıyor` : `alttaki nokta sayısı her taşta ${-sb} azalıyor`;
        return { say: 'Sıradaki domino taşı hangisi olmalı?', stem: svg((len + 1) * 76, 124, parts), options: ch.items.map(opt), answer: ch.answer, cols: 4,
          time: [30, 40, 50][level - 1], explain: `${t}, ${bt}. Böylece üstte ${ans[0]}, altta ${ans[1]} nokta olan taş gelir.` };
      });
    }
  });
}
