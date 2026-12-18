/* muzik.js — Müzik dinleme soruları (grup tarama / ön değerlendirme ve jürideki "farklı olanı bul" tarzı).
   Tüm sesler Web Audio ile üretilir; kulaklıkla da hoparlörle de çalışılabilir. */
'use strict';
{
  const { svg, choices } = BS;
  const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];

  /* ---------- Görsel parçalar ---------- */
  const SPK = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 24h12l14-12v40L22 40H10z" fill="#1e88e5"/><path d="M44 22a14 14 0 0 1 0 20M50 16a22 22 0 0 1 0 32" stroke="#1e88e5" stroke-width="5" fill="none" stroke-linecap="round"/></svg>';
  const spk = (k, label) => `<div class="spk" data-k="${k}">${SPK}<span>${label}</span></div>`;
  const stemSpk = (labels) => `<div class="row">${labels.map((l, k) => spk(k, l)).join('')}</div>`;
  const numOpt = (n, sub = '') => `<span class="lbl" style="font-size:44px">${n}</span>${sub ? `<small>${sub}</small>` : ''}`;
  const SIRA = ['Birinci', 'İkinci', 'Üçüncü', 'Dördüncü', 'Beşinci', 'Altıncı'];
  const ordOpt = k => `<span class="lbl" style="font-size:46px">${k + 1}</span><small>${SIRA[k]}</small>`;
  const sameDiff = ['<span class="lbl">Aynı</span><svg class="fig" viewBox="0 0 120 60"><circle cx="35" cy="30" r="20" fill="#2b9348"/><circle cx="85" cy="30" r="20" fill="#2b9348"/></svg>',
    '<span class="lbl">Farklı</span><svg class="fig" viewBox="0 0 120 60"><circle cx="35" cy="30" r="20" fill="#2b9348"/><rect x="66" y="11" width="38" height="38" rx="4" fill="#e5383b"/></svg>'];

  /** Ezgiyi noktalı çizgi olarak çizer (yükseklik = perde) */
  function contour(ms, w = 160, h = 80) {
    const lo = Math.min(...ms), hi = Math.max(...ms), span = Math.max(4, hi - lo);
    const pts = ms.map((m, i) => [16 + i * (w - 32) / Math.max(1, ms.length - 1), h - 14 - (m - lo) * (h - 28) / span]);
    return svg(w, h, `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#9aa0a6" stroke-width="3" stroke-dasharray="5 4"/>` +
      pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#e5383b"/>`).join(''));
  }
  /** Ritmi uzun-kısa çubuklarla çizer (çubuk uzunluğu = süre) */
  function rhythmPic(durs, w = 200, h = 50) {
    const tot = durs.reduce((a, b) => a + b, 0); let x = 6;
    return svg(w, h, durs.map(d => { const bw = d / tot * (w - 12); const r = `<rect x="${x + 2}" y="${h / 2 - 10}" width="${Math.max(6, bw - 6)}" height="20" rx="10" fill="#1e88e5"/>`; x += bw; return r; }).join(''));
  }

  /* ---------- Rastgele ezgi / ritim ---------- */
  /** Do majörde, adım ağırlıklı kısa ezgi. key: transpoze (yarım ses) */
  function makeMelody(R, n, key = 0, leaps = false) {
    let d = R.int(0, 4); const out = [d];
    for (let i = 1; i < n; i++) {
      let step = leaps && R.chance(.35) ? R.pick([-3, -2, 2, 3, 4]) : R.pick([-1, -1, 1, 1, 2, -2, 0]);
      d = Math.max(0, Math.min(MAJ.length - 1, d + step));
      out.push(d);
    }
    return out.map(x => 60 + key + MAJ[x]);
  }
  /** Bir notası değiştirilmiş ezgi. size: 'buyuk' | 'adim' | 'yarim' */
  function alterMelody(R, ms, size) {
    const b = ms.slice(), i = R.int(1, ms.length - 1);
    const delta = size === 'buyuk' ? R.pick([-5, -4, 4, 5]) : size === 'adim' ? R.pick([-2, 2]) : R.pick([-1, 1]);
    b[i] = Math.max(55, Math.min(81, b[i] + delta));
    return { mel: b, at: i };
  }
  /** Ritim: sekizlik birimli süreler (1 = sekizlik). level 1: dörtlük/sekizlik, 3: onaltılık ve noktalı */
  function makeRhythm(R, level) {
    const parts = level === 1 ? [[2], [1, 1], [2], [4]] : level === 2 ? [[2], [1, 1], [4], [3, 1], [1, 1]] : [[2], [1, 1], [0.5, 0.5, 1], [1, 0.5, 0.5], [3, 1], [1.5, 0.5]];
    const target = level === 1 ? 6 : 8; let tot = 0; const out = [];
    while (tot < target) { const p = R.pick(parts); if (tot + p.reduce((a, b) => a + b, 0) > target) { out.push(target - tot); break; } out.push(...p); tot += p.reduce((a, b) => a + b, 0); }
    if (out.length < 3) return makeRhythm(R, level);
    return out;
  }
  function alterRhythm(R, ds) {
    for (let k = 0; k < 20; k++) {
      const b = ds.slice(), i = R.int(0, b.length - 2), how = R.int(0, 2);
      if (how === 0 && b[i] !== b[i + 1]) { [b[i], b[i + 1]] = [b[i + 1], b[i]]; return b; }
      if (how === 1 && b[i] >= 2) { b.splice(i, 1, b[i] / 2, b[i] / 2); return b; }
      if (how === 2 && b[i] === b[i + 1] && b[i] <= 1) { b.splice(i, 2, b[i] * 2); if (b.length >= 3) return b; }
    }
    const b = ds.slice(); b[0] = b[0] === 2 ? 1 : 2; return b;
  }
  const playRhythm = (A, ds, tempo = .3, hit = 'tahta') => { const iois = ds.slice(0, -1).map(d => d * tempo); return A.rhythm(iois, { hit }); };
  BS.mz = { makeMelody, alterMelody, makeRhythm, alterRhythm, playRhythm, contour, rhythmPic, SPK, MAJ };
  const SES = 'Önce dikkatle dinle.';

  /* ================= SORULAR ================= */

  BS.register({
    id: 'ince-kalin', area: 'muzik', group: 'Isınma oyunları (sınav dışı)', noExam: true, title: 'İnce mi kalın mı?', short: 'İki sesten hangisi daha ince/kalın',
    make(level, R) {
      const gap = level === 1 ? R.int(7, 12) : level === 2 ? R.int(3, 5) : R.int(1, 2);
      const lo = R.int(55, 72 - gap), up = R.chance(.5), a = up ? lo : lo + gap, b = up ? lo + gap : lo;
      const askThin = R.chance(.5), ans = askThin ? (a > b ? 0 : 1) : (a < b ? 0 : 1);
      const tim = level === 3 ? R.pick(['piyano', 'flut', 'ksilofon']) : 'piyano';
      return {
        say: `İki ses dinleyeceksin. Hangisi daha ${askThin ? 'ince' : 'kalın'}?`, stem: stemSpk(['1. ses', '2. ses']),
        options: [ordOpt(0), ordOpt(1)], answer: ans, cols: 2, time: 25,
        play: async (A, mark) => { mark(0); await A.melody([a], .9, { tim }); mark(1); await A.melody([b], .9, { tim }); },
        explain: `${ans === 0 ? 'Birinci' : 'İkinci'} ses daha ${askThin ? 'ince, yani daha tiz' : 'kalın, yani daha pes'}. İnce ses kuş cıvıltısı gibi, kalın ses ayı homurtusu gibi düşünebilirsin.`
      };
    }
  });

  BS.register({
    id: 'ses-ayni', area: 'muzik', group: 'Isınma oyunları (sınav dışı)', noExam: true, title: 'Sesler aynı mı?', short: 'İki ses aynı mı farklı mı',
    make(level, R) {
      const a = R.int(57, 74), same = R.chance(.5);
      const gap = level === 1 ? R.int(5, 9) : level === 2 ? R.int(2, 3) : 1;
      const b = same ? a : a + R.pick([-gap, gap]);
      return {
        say: 'İki ses dinleyeceksin. Bu iki ses aynı mı, farklı mı?', stem: stemSpk(['1. ses', '2. ses']), options: sameDiff, answer: same ? 0 : 1, cols: 2, time: 25,
        play: async (A, mark) => { mark(0); await A.melody([a], .9); mark(1); await A.melody([b], .9); },
        explain: same ? 'İki ses de aynı yükseklikteydi.' : `İkinci ses birinciden daha ${b > a ? 'inceydi' : 'kalındı'}.`
      };
    }
  });

  BS.register({
    id: 'ezgi-ayni', area: 'muzik', group: 'Isınma oyunları (sınav dışı)', noExam: true, title: 'Ezgiler aynı mı?', short: 'İki ezgiyi karşılaştır',
    make(level, R) {
      const n = level === 1 ? 3 : level === 2 ? 5 : 7, key = R.int(-3, 4);
      const m1 = makeMelody(R, n, key, level > 1), same = R.chance(.5);
      const m2 = same ? m1 : alterMelody(R, m1, level === 1 ? 'buyuk' : level === 2 ? 'adim' : R.pick(['adim', 'yarim'])).mel;
      const step = level === 3 ? .42 : .5, tim = R.pick(['piyano', 'piyano', 'baglama']);
      return {
        say: 'İki ezgi dinleyeceksin. Bu iki ezgi aynı mı, farklı mı?', stem: stemSpk(['1. ezgi', '2. ezgi']), options: sameDiff, answer: same ? 0 : 1, cols: 2, time: 35,
        play: async (A, mark) => { mark(0); await A.melody(m1, step, { tim }); await A.wait(500); mark(1); await A.melody(m2, step, { tim }); },
        explain: same ? 'İki ezgi notası notasına aynıydı.' : 'İkinci ezgide bir ses değişti. Ezgiyi içinden mırıldanarak dinlersen farkı daha kolay yakalarsın.'
      };
    }
  });

  BS.register({
    id: 'ritim-ayni', area: 'muzik', group: 'Isınma oyunları (sınav dışı)', noExam: true, title: 'Ritimler aynı mı?', short: 'İki ritmi karşılaştır',
    make(level, R) {
      const r1 = makeRhythm(R, level), same = R.chance(.5), r2 = same ? r1 : alterRhythm(R, r1);
      const tempo = level === 3 ? .24 : .3;
      return {
        say: 'İki ritim dinleyeceksin. Bu iki ritim aynı mı, farklı mı?', stem: stemSpk(['1. ritim', '2. ritim']), options: sameDiff, answer: same ? 0 : 1, cols: 2, time: 35,
        play: async (A, mark) => { mark(0); await playRhythm(A, r1, tempo); await A.wait(700); mark(1); await playRhythm(A, r2, tempo); },
        explain: same ? 'İki ritim de aynı vuruşlardan oluşuyordu.' : 'İkinci ritimde uzun ve kısa vuruşların yeri değişti. Ritmi içinden "ta, ti-ti" diye sayarak dinleyebilirsin.'
      };
    }
  });



  BS.register({
    id: 'ezgi-yonu', area: 'muzik', group: 'Isınma oyunları (sınav dışı)', noExam: true, title: 'Ezgi nereye gidiyor?', short: 'Çıkıyor mu, iniyor mu, aynı mı',
    make(level, R) {
      const n = level === 1 ? 3 : level === 2 ? 4 : 5, start = R.int(60, 67);
      const kinds = level === 1 ? ['cik', 'in'] : level === 2 ? ['cik', 'in', 'duz'] : ['cik', 'in', 'cikin', 'incik'];
      const kind = R.pick(kinds);
      const st = level === 3 ? 1 : 2;
      const mk = k => Array.from({ length: n }, (_, i) => {
        if (k === 'cik') return start + i * st; if (k === 'in') return start + 8 - i * st; if (k === 'duz') return start;
        const mid = Math.floor(n / 2); const up = i <= mid ? i : 2 * mid - i;
        return k === 'cikin' ? start + up * 2 : start + 8 - up * 2;
      });
      const mel = mk(kind);
      const opts = kinds.map(k => ({ k, pic: contour(mk(k)) }));
      const ans = opts.findIndex(o => o.k === kind);
      const AD = { cik: 'merdiven çıkar gibi inceliyor', in: 'merdiven iner gibi kalınlaşıyor', duz: 'hep aynı seste kalıyor', cikin: 'önce çıkıp sonra iniyor', incik: 'önce inip sonra çıkıyor' };
      return {
        say: 'Bir ezgi dinle. Bu ezgi hangi resme benziyor?', stem: stemSpk(['Ezgi']), options: opts.map(o => o.pic), answer: ans, cols: opts.length, time: 30,
        play: async (A, mark) => { mark(0); await A.melody(mel, .5); },
        explain: `Ezgi ${AD[kind]}.`
      };
    }
  });

  BS.register({
    id: 'ses-sayisi', area: 'muzik', group: 'Isınma oyunları (sınav dışı)', noExam: true, title: 'Kaç ses duydun?', short: 'Art arda çalan sesleri say',
    make(level, R) {
      const n = level === 1 ? R.int(2, 4) : level === 2 ? R.int(3, 6) : R.int(4, 7);
      const mel = level === 3 ? makeMelody(R, n, 0).map((m, i, a) => i && R.chance(.3) ? a[i - 1] : m) : makeMelody(R, n, 0, true);
      const step = level === 3 ? .32 : .5;
      const ch = choices(R, n, [n - 1, n + 1, n + 2, n - 2].filter(x => x > 0), 4, String);
      return {
        say: 'Sesleri dikkatle say. Kaç ses duydun?', stem: stemSpk(['Dinle']), options: ch.items.map(x => numOpt(x)), answer: ch.answer, cols: 4, time: 30,
        play: async (A, mark) => { mark(0); await A.melody(mel, step); },
        explain: `${n} ses çaldı. Her ses için içinden bir parmağını kaldırarak sayabilirsin.`
      };
    }
  });

  BS.register({
    id: 'akor-sayisi', area: 'muzik', group: 'Isınma oyunları (sınav dışı)', noExam: true, title: 'Aynı anda kaç ses?', short: 'Birlikte çalan sesleri say (jürideki iki-üç ses)',
    make(level, R) {
      const n = level === 1 ? R.pick([1, 2]) : level === 2 ? R.pick([1, 2, 3]) : R.pick([2, 3]);
      const root = R.int(57, 64);
      const shapes = { 1: [[0]], 2: level === 1 ? [[0, 7], [0, 12], [0, 9]] : [[0, 3], [0, 4], [0, 5], [0, 7], [0, 9]], 3: [[0, 4, 7], [0, 3, 7], [0, 5, 9], [0, 4, 9]] };
      const ch = R.pick(shapes[n]).map(x => root + x);
      return {
        say: 'Bazen bir ses, bazen birkaç ses aynı anda çalar. Şimdi aynı anda kaç ses çaldı?', stem: stemSpk(['Dinle']),
        options: [1, 2, 3].map(x => numOpt(x)), answer: n - 1, cols: 3, time: 30,
        play: async (A, mark) => { mark(0); await A.play([{ t: 0, m: ch, d: 1.8 }]); },
        explain: n === 1 ? 'Tek bir ses çaldı.' : `${n} ses birlikte çaldı. Kalından inceye doğru içinden mırıldanmayı dene.`
      };
    }
  });

  BS.register({
    id: 'degisen-nota', area: 'muzik', group: 'Isınma oyunları (sınav dışı)', noExam: true, title: 'Hangi ses değişti?', short: 'İkinci ezgide değişen sesin yeri',
    make(level, R) {
      const n = level === 1 ? 3 : 4, key = R.int(-2, 3);
      const m1 = makeMelody(R, n, key, true);
      const { mel: m2, at } = alterMelody(R, m1, level === 1 ? 'buyuk' : level === 2 ? 'adim' : 'yarim');
      return {
        say: `İki ezgi dinle. İkinci ezgide bir ses değişti. Kaçıncı ses değişti?`, stem: stemSpk(['1. ezgi', '2. ezgi']),
        options: Array.from({ length: n }, (_, k) => ordOpt(k)), answer: at, cols: n, time: 40,
        play: async (A, mark) => { mark(0); await A.melody(m1, .6); await A.wait(500); mark(1); await A.melody(m2, .6); },
        explain: `${SIRA[at]} ses değişti.`
      };
    }
  });

  BS.register({
    id: 'ritim-resim', area: 'muzik', group: 'Isınma oyunları (sınav dışı)', noExam: true, title: 'Ritmin resmi', short: 'Duyduğun ritmi çubuklarla eşleştir',
    make(level, R) {
      const r = makeRhythm(R, level);
      const pool = Array.from({ length: 8 }, () => alterRhythm(R, r)).concat([makeRhythm(R, level), makeRhythm(R, level)]);
      const ch = choices(R, r, pool, level === 1 ? 3 : 4);
      return {
        say: 'Bir ritim dinle. Uzun çubuk uzun vuruş, kısa çubuk kısa vuruş demek. Duyduğun ritim hangisi?', text: 'Duyduğun ritim hangisi? Uzun çubuk = uzun vuruş.',
        stem: stemSpk(['Ritim']), options: ch.items.map(x => rhythmPic(x)), answer: ch.answer, cols: 2, time: 40,
        play: async (A, mark) => { mark(0); await playRhythm(A, r, .32, 'tahta'); },
        explain: 'Vuruşları sayıp uzun ve kısa olanları sırayla eşleştirdik.'
      };
    }
  });

  BS.register({
    id: 'ezgi-resim', area: 'muzik', group: 'Isınma oyunları (sınav dışı)', noExam: true, title: 'Ezginin resmi', short: 'Duyduğun ezgiyi çizgiyle eşleştir',
    make(level, R) {
      const n = level === 1 ? 3 : level === 2 ? 4 : 5;
      const mel = makeMelody(R, n, 0, true);
      const pool = Array.from({ length: 10 }, () => level === 3 ? alterMelody(R, mel, 'adim').mel : makeMelody(R, n, 0, true));
      const key = ms => ms.map((m, i) => i ? Math.sign(m - ms[i - 1]) : 0).join(',') + (level === 3 ? '|' + ms.join(',') : '');
      const ch = choices(R, mel, pool, 3, key);
      return {
        say: 'Bir ezgi dinle. Yukarıdaki nokta ince ses, aşağıdaki nokta kalın ses. Duyduğun ezgi hangisi?', text: 'Duyduğun ezgi hangisi? Yukarı = ince, aşağı = kalın.',
        stem: stemSpk(['Ezgi']), options: ch.items.map(m => contour(m)), answer: ch.answer, cols: 3, time: 40,
        play: async (A, mark) => { mark(0); await A.melody(mel, .55); },
        explain: 'Seslerin inceleşip kalınlaştığı yerleri çizgiyle takip ettik.'
      };
    }
  });

  BS.register({
    id: 'hiz-gurluk', area: 'muzik', group: 'Isınma oyunları (sınav dışı)', noExam: true, title: 'Hızlı mı, yüksek mi?', short: 'Hız ve ses gücü farkı',
    make(level, R) {
      const kind = R.pick(['hiz', 'gurluk']);
      const mel = makeMelody(R, 5, 0);
      if (kind === 'hiz') {
        const f = level === 1 ? 2 : level === 2 ? 1.5 : 1.25, faster = R.int(0, 1);
        const s = [.5, .5]; s[faster] = .5 / f;
        return {
          say: 'İki ezgi dinle. Hangisi daha hızlı çaldı?', stem: stemSpk(['1. ezgi', '2. ezgi']), options: [ordOpt(0), ordOpt(1)], answer: faster, cols: 2, time: 30,
          play: async (A, mark) => { mark(0); await A.melody(mel, s[0]); await A.wait(400); mark(1); await A.melody(mel, s[1]); },
          explain: `${SIRA[faster]} ezgi daha hızlıydı; sesler daha sık geldi.`
        };
      }
      const ratio = level === 1 ? .25 : level === 2 ? .45 : .65, louder = R.int(0, 1), v = [ratio, ratio]; v[louder] = 1;
      return {
        say: 'İki ezgi dinle. Hangisi daha yüksek sesle, yani daha güçlü çaldı?', stem: stemSpk(['1. ezgi', '2. ezgi']), options: [ordOpt(0), ordOpt(1)], answer: louder, cols: 2, time: 30,
        play: async (A, mark) => { mark(0); await A.melody(mel, .45, { vol: v[0] }); await A.wait(400); mark(1); await A.melody(mel, .45, { vol: v[1] }); },
        explain: `${SIRA[louder]} ezgi daha güçlü çaldı. Ses gücü ile ince-kalınlık farklı şeylerdir.`
      };
    }
  });

  BS.register({
    id: 'tini', area: 'muzik', group: 'Isınma oyunları (sınav dışı)', noExam: true, title: 'Aynı çalgı mı?', short: 'Tını farkını duy',
    make(level, R) {
      const pairs = level === 1 ? [['piyano', 'flut'], ['piyano', 'baglama'], ['can', 'flut']] : level === 2 ? [['piyano', 'ksilofon'], ['flut', 'org'], ['baglama', 'piyano']] : [['piyano', 'can'], ['org', 'keman'], ['flut', 'keman']];
      const [t1, t2x] = R.pick(pairs), same = R.chance(.5), t2 = same ? t1 : t2x;
      const mel = makeMelody(R, 4, 0);
      return {
        say: 'Aynı ezgiyi iki kez dinleyeceksin. İkisini aynı çalgı mı çaldı, farklı çalgılar mı?', stem: stemSpk(['1. çalgı', '2. çalgı']), options: sameDiff, answer: same ? 0 : 1, cols: 2, time: 30,
        play: async (A, mark) => { mark(0); await A.melody(mel, .5, { tim: t1 }); await A.wait(400); mark(1); await A.melody(mel, .5, { tim: t2 }); },
        explain: same ? 'İkisini de aynı çalgı çaldı.' : 'Ezgi aynıydı ama sesin rengi farklıydı: iki ayrı çalgı çaldı.'
      };
    }
  });
}
