/* muzik-sinav.js — Müzikal Yatkınlık Testi (tablet ön değerlendirme) biçimindeki sorular.
   Gerçek testteki gibi: üç SES şıkkı (A, B, C) art arda çalar, anlatıcı şıkkı söyler; çocuk şıkka dokunur.
   Gerçek testte her şey bir kez dinletilir: deneme sınavında "Tekrar dinle" kapalıdır.
   Ölçülen üç beceri (resmî): müzikal işitme, müzikal bellek, müzikal farkındalık. */
'use strict';
{
  const { makeMelody, alterMelody, makeRhythm, alterRhythm, playRhythm, rhythmPic, SPK } = BS.mz;
  const LET = ['A', 'B', 'C'];
  const audOpt = k => `<span class="lbl abc">${LET[k]}</span><span class="spkmini">${SPK}</span>`;

  /* Çalma yardımcıları: her biri (A) => Promise */
  const tone = (m, tim = 'piyano') => A => A.melody([m], 1.1, { tim });
  const chord = (ms, tim = 'piyano') => A => A.play([{ t: 0, m: ms, d: 1.7, tim }]);
  const seq = (ms, o = {}) => A => {
    const step = o.step || .5;
    return A.play(ms.map((m, i) => ({ t: i * step, m, d: step * (o.stac ? .3 : .92), vol: o.vol ?? 1, tim: o.tim || 'piyano' })));
  };
  const rhy = (ds, tempo = .3) => A => playRhythm(A, ds, tempo);

  /** Üç ses şıklı soru kurar. sample: örnek uyaran (yoksa null) */
  function abc(o) {
    return {
      say: o.say, text: o.text,
      stem: o.sample ? `<div class="row"><div class="spk" data-k="s">${SPK}<span>Örnek</span></div><p class="hint">Sonra A, B ve C şıklarını dinle.</p></div>`
        : `<div class="row"><p class="hint">A, B ve C şıklarını dikkatle dinle.</p></div>`,
      options: [0, 1, 2].map(audOpt), answer: o.answer, cols: 3, optClass: 'aud', time: o.time || 20, explain: o.explain, skill: o.skill,
      play: async (A, mark) => {
        if (o.sample) { mark('s'); await A.say('Örnek'); await o.sample(A); await A.wait(600); }
        for (let k = 0; k < 3; k++) { mark(k); await A.say(LET[k]); await o.clips[k](A); await A.wait(400); }
      }
    };
  }
  /** Doğru değeri ve çeldiricileri karıştırıp 3 şık yapar */
  function three(R, correct, d1, d2) {
    const arr = R.shuffle([{ v: correct, ok: 1 }, { v: d1 }, { v: d2 }]);
    return { vals: arr.map(x => x.v), answer: arr.findIndex(x => x.ok) };
  }
  const near = (R, m, gaps) => { const g = R.pick(gaps); return m + (R.chance(.5) ? g : -g); };
  const GAP = { 1: [4, 5, 7], 2: [2, 3], 3: [1] };

  /* ================= MÜZİKAL İŞİTME ================= */

  BS.register({
    id: 'tek-ses-esle', area: 'muzik', group: 'Müzikal işitme', title: 'Örnek sesi bul', short: 'Örnekteki tek sesin aynısı hangi şıkta',
    make(level, R) {
      const s = R.int(57, 74);
      let d1 = near(R, s, GAP[level]), d2 = near(R, s, GAP[level]);
      if (d2 === d1) d2 = s + (s - d1);
      const t = three(R, s, d1, d2);
      return abc({
        say: 'Önce örnek sesi dinle. Sonra A, B ve C şıklarını dinle. Örnek sesin aynısı hangisi?', sample: tone(s), clips: t.vals.map(m => tone(m)), answer: t.answer,
        explain: `Örnek ses ${LET[t.answer]} şıkkındaydı. Örnek sesi içinden "naaa" diye tutarsan şıklarla karşılaştırmak kolaylaşır.`
      });
    }
  });

  BS.register({
    id: 'en-ince-kalin', area: 'muzik', group: 'Müzikal işitme', title: 'En ince / en kalın ses', short: 'Üç sesten en ince ya da en kalını',
    make(level, R) {
      const g = R.pick(GAP[level]), base = R.int(57, 70);
      const ms = R.shuffle([base, base + g, base + g + R.pick(GAP[level])]);
      const thin = R.chance(.5), ans = ms.indexOf(thin ? Math.max(...ms) : Math.min(...ms));
      return abc({
        say: `A, B ve C şıklarında birer ses var. En ${thin ? 'ince' : 'kalın'} ses hangisi?`, clips: ms.map(m => tone(m)), answer: ans,
        explain: `En ${thin ? 'ince (tiz)' : 'kalın (pes)'} ses ${LET[ans]} şıkkındaydı.`
      });
    }
  });

  BS.register({
    id: 'farkli-ses', area: 'muzik', group: 'Müzikal işitme', title: 'Farklı ses hangisi?', short: 'İkisi aynı, biri farklı tek ses',
    make(level, R) {
      const s = R.int(57, 74), d = near(R, s, GAP[level]), odd = R.int(0, 2);
      return abc({
        say: 'A, B ve C şıklarını dinle. İki ses aynı, biri farklı. Farklı olan hangisi?', clips: [0, 1, 2].map(k => tone(k === odd ? d : s)), answer: odd,
        explain: `${LET[odd]} şıkkındaki ses ${d > s ? 'daha inceydi' : 'daha kalındı'}; diğer ikisi aynıydı.`
      });
    }
  });

  const DYAD = { 1: [3, 4, 5, 7, 8, 9, 12], 2: [3, 4, 5, 6, 7, 8, 9], 3: [1, 2, 6, 10, 11, 3, 4] };
  BS.register({
    id: 'iki-ses-esle', area: 'muzik', group: 'Müzikal işitme', title: 'Aynı anda iki ses', short: 'Birlikte çalan iki sesin aynısını bul',
    make(level, R) {
      const lo = R.int(55, 66), iv = R.pick(DYAD[level]), s = [lo, lo + iv];
      const mv = () => { const x = s.slice(), k = R.int(0, 1); x[k] = near(R, x[k], level === 3 ? [1] : level === 2 ? [1, 2] : [2, 3]); return x[0] === x[1] ? [x[0], x[1] + 2] : x; };
      let d1 = mv(), d2 = mv(); for (let i = 0; i < 10 && d2.join() === d1.join(); i++) d2 = mv();
      const t = three(R, s, d1, d2);
      return abc({
        say: 'Örnekte iki ses aynı anda çalacak. Aynısı hangi şıkta?', sample: chord(s), clips: t.vals.map(c => chord(c)), answer: t.answer, time: 22,
        explain: `${LET[t.answer]} şıkkı örnekle aynıydı. Diğerlerinde seslerden biri biraz değişmişti.`
      });
    }
  });

  BS.register({
    id: 'iki-ses-ayristir', area: 'muzik', group: 'Müzikal işitme', title: 'İki sesi ayır', short: 'Birlikte çalan sesler tek tek hangi şıkta',
    make(level, R) {
      const lo = R.int(55, 66), iv = R.pick(DYAD[level]), s = [lo, lo + iv];
      const mv = () => { const x = s.slice(), k = R.int(0, 1); x[k] = near(R, x[k], level === 3 ? [1, 2] : [2, 3, 4]); return x[0] === x[1] ? [x[0], x[1] + 3] : x; };
      let d1 = mv(), d2 = mv(); for (let i = 0; i < 10 && d2.join() === d1.join(); i++) d2 = mv();
      const t = three(R, s, d1, d2);
      return abc({
        say: 'Örnekte iki ses aynı anda çalacak. Şıklarda sesler tek tek çalacak. Örnekteki iki ses hangi şıkta tek tek çalıyor?',
        text: 'Örnekte birlikte çalan iki ses, hangi şıkta tek tek çalıyor?', sample: chord(s), clips: t.vals.map(c => seq(c.slice().sort((a, b) => a - b), { step: .7 })), answer: t.answer, time: 25,
        explain: `${LET[t.answer]} şıkkında örnekteki iki ses kalından inceye tek tek çaldı. Jüride de bu iki sesi ayrı ayrı söylemen istenir.`
      });
    }
  });

  const TRI = [[0, 4, 7], [0, 3, 7], [0, 4, 9], [0, 5, 9], [0, 3, 8]];
  const triad = (R, lo) => R.pick(TRI).map(x => lo + x);
  BS.register({
    id: 'akor-esle', area: 'muzik', group: 'Müzikal işitme', title: 'Üç sesi eşle (akor)', short: 'Birlikte çalan üç sesin aynısını bul',
    make(level, R) {
      const lo = R.int(55, 64), s = triad(R, lo);
      const mv = () => {
        if (level === 1) { const o = triad(R, lo + R.pick([-5, -4, 4, 5])); return o; }
        const x = s.slice(), k = R.int(0, 2); x[k] += R.pick(level === 2 ? [-2, 2] : [-1, 1]); return x;
      };
      let d1 = mv(), d2 = mv(); for (let i = 0; i < 10 && (d2.join() === d1.join() || d2.join() === s.join()); i++) d2 = mv();
      if (d1.join() === s.join()) d1 = s.map(x => x + 2);
      const t = three(R, s, d1, d2);
      return abc({
        say: 'Örnekte üç ses aynı anda çalacak. Aynısı hangi şıkta?', sample: chord(s), clips: t.vals.map(c => chord(c)), answer: t.answer, time: 22,
        explain: `${LET[t.answer]} şıkkı örnekle aynıydı.${level > 1 ? ' Diğerlerinde üç sesten biri biraz kaymıştı.' : ''}`
      });
    }
  });

  BS.register({
    id: 'farkli-akor', area: 'muzik', group: 'Müzikal işitme', title: 'Farklı akor hangisi?', short: 'Üç akordan farklı olanı',
    make(level, R) {
      const lo = R.int(55, 64), s = triad(R, lo), odd = R.int(0, 2);
      let d = s.slice(); const k = R.int(0, 2); d[k] += R.pick(level === 1 ? [-3, 3, 5] : level === 2 ? [-2, 2] : [-1, 1]);
      return abc({
        say: 'A, B ve C şıklarında üçer ses birlikte çalacak. Biri diğerlerinden farklı. Hangisi?', clips: [0, 1, 2].map(i => chord(i === odd ? d : s)), answer: odd, time: 22,
        explain: `${LET[odd]} şıkkındaki akorda bir ses değişikti.`
      });
    }
  });

  /* ================= MÜZİKAL BELLEK ================= */

  BS.register({
    id: 'ardisik-esle', area: 'muzik', group: 'Müzikal bellek', title: 'Art arda sesleri eşle', short: '2-4 sesin aynısını bul',
    make(level, R) {
      const n = level + 1, s = makeMelody(R, n, R.int(-3, 3), true);
      const negate = level === 3 && R.chance(.35);
      const alt = () => alterMelody(R, s, level === 1 ? 'buyuk' : level === 2 ? 'adim' : R.pick(['adim', 'yarim'])).mel;
      if (!negate) {
        let d1 = alt(), d2 = alt(); for (let i = 0; i < 10 && d2.join() === d1.join(); i++) d2 = alt();
        const t = three(R, s, d1, d2);
        return abc({ say: 'Örnekte birkaç ses art arda çalacak. Aynısı hangi şıkta?', sample: seq(s), clips: t.vals.map(m => seq(m)), answer: t.answer, explain: `${LET[t.answer]} şıkkı örneğin aynısıydı.` });
      }
      const odd = R.int(0, 2), d = alt();
      return abc({ say: 'Dikkat! Bu kez örneğin aynısı OLMAYAN şıkkı bul.', text: 'Örneğin aynısı OLMAYAN hangisi?', sample: seq(s), clips: [0, 1, 2].map(k => seq(k === odd ? d : s)), answer: odd, explain: `${LET[odd]} şıkkı örnekten farklıydı; soru "aynısı olmayan" diyordu.` });
    }
  });

  BS.register({
    id: 'ezgi-esle', area: 'muzik', group: 'Müzikal bellek', title: 'Ezgiyi eşle', short: 'Örnek ezginin aynısını bul',
    make(level, R) {
      const n = level === 1 ? R.int(3, 4) : level === 2 ? 5 : R.int(6, 7), s = makeMelody(R, n, R.int(-3, 4), level > 1), tim = R.pick(['piyano', 'piyano', 'baglama']);
      const alt = () => R.chance(.75) ? alterMelody(R, s, level === 1 ? 'buyuk' : level === 2 ? 'adim' : 'yarim').mel : (() => { const b = s.slice(), i = R.int(1, n - 2);[b[i], b[i + 1]] = [b[i + 1], b[i]]; return b[i] === b[i + 1] ? alterMelody(R, s, 'adim').mel : b; })();
      let d1 = alt(), d2 = alt(); for (let i = 0; i < 10 && d2.join() === d1.join(); i++) d2 = alt();
      const t = three(R, s, d1, d2);
      return abc({ say: 'Örnek ezgiyi dinle. Sonra şıkları dinle. Örnek ezginin aynısı hangisi?', sample: seq(s, { tim }), clips: t.vals.map(m => seq(m, { tim })), answer: t.answer, time: 25, explain: `${LET[t.answer]} şıkkı örnek ezginin aynısıydı. Diğerlerinde bir ya da iki ses değişmişti.` });
    }
  });

  BS.register({
    id: 'ritim-esle', area: 'muzik', group: 'Müzikal bellek', title: 'Ritmi eşle', short: 'Örnek ritmin aynısını bul',
    make(level, R) {
      const s = makeRhythm(R, level), tempo = level === 3 ? .25 : .3;
      let d1 = alterRhythm(R, s), d2 = alterRhythm(R, s); for (let i = 0; i < 10 && d2.join() === d1.join(); i++) d2 = alterRhythm(R, s);
      if (d2.join() === s.join()) d2 = makeRhythm(R, level);
      const t = three(R, s, d1, d2);
      return abc({ say: 'Örnek ritmi dinle. Sonra şıkları dinle. Örnek ritmin aynısı hangisi?', sample: rhy(s, tempo), clips: t.vals.map(r => rhy(r, tempo)), answer: t.answer, time: 25, explain: `${LET[t.answer]} şıkkı örnek ritmin aynısıydı.` });
    }
  });

  /* ================= MÜZİKAL FARKINDALIK ================= */
  const CALIS = {
    perde: { ad: 'bir sesi farklıydı' }, hiz: { ad: 'daha hızlı ya da yavaş çalındı' }, gurluk: { ad: 'daha güçlü ya da daha hafif çalındı' },
    kesik: { ad: 'kesik kesik çalındı' }, tini: { ad: 'başka bir çalgıyla çalındı' }
  };
  BS.register({
    id: 'farkli-ezgi', area: 'muzik', group: 'Müzikal farkındalık', title: 'Farklı çalınan ezgi', short: 'Üç ezgiden farklı çalınanı bul (resmî soru tipi)',
    make(level, R) {
      const n = level === 1 ? 4 : level === 2 ? 5 : 6, s = makeMelody(R, n, R.int(-3, 4), level > 1), odd = R.int(0, 2);
      const kind = R.pick(level === 1 ? ['perde', 'hiz', 'gurluk'] : level === 2 ? ['perde', 'hiz', 'gurluk', 'kesik', 'tini'] : ['perde', 'perde', 'hiz', 'kesik', 'gurluk']);
      const base = { step: .5, vol: 1 };
      let alt = { ...base }, mel = s;
      if (kind === 'perde') mel = alterMelody(R, s, level === 1 ? 'buyuk' : level === 2 ? 'adim' : 'yarim').mel;
      if (kind === 'hiz') alt.step = .5 * (R.chance(.5) ? [.5, .67, .8][level - 1] : [1.6, 1.4, 1.25][level - 1]);
      if (kind === 'gurluk') { const v = [.25, .4, .55][level - 1]; if (R.chance(.5)) alt.vol = v; else base.vol = v; }
      if (kind === 'kesik') alt.stac = true;
      if (kind === 'tini') alt.tim = R.pick(['flut', 'baglama', 'org']);
      return abc({
        say: 'Aynı ezgi üç kez çalacak. Biri diğerlerinden farklı çalınacak. Farklı olan hangisi?', clips: [0, 1, 2].map(k => k === odd ? seq(mel, alt) : seq(s, base)), answer: odd, time: 25,
        explain: `${LET[odd]} şıkkındaki ezgi ${CALIS[kind].ad}. Fark yalnız seslerde değil; hızda, güçte ya da çalış biçiminde de olabilir.`
      });
    }
  });

  BS.register({
    id: 'farkli-ritim', area: 'muzik', group: 'Müzikal farkındalık', title: 'Farklı ritim hangisi?', short: 'Üç ritimden farklı olanı',
    make(level, R) {
      const s = makeRhythm(R, level), odd = R.int(0, 2), d = alterRhythm(R, s), tempo = level === 3 ? .25 : .3;
      return abc({ say: 'A, B ve C şıklarında birer ritim var. İkisi aynı, biri farklı. Farklı olan hangisi?', clips: [0, 1, 2].map(k => rhy(k === odd ? d : s, tempo)), answer: odd, time: 25, explain: `${LET[odd]} şıkkındaki ritim farklıydı.` });
    }
  });

  BS.register({
    id: 'ayni-calinis', area: 'muzik', group: 'Müzikal farkındalık', title: 'Aynı çalınışı bul', short: 'Örnek ezgi aynı biçimde hangi şıkta',
    make(level, R) {
      const s = makeMelody(R, level + 3, R.int(-3, 3), true);
      const kinds = R.sample(level === 1 ? ['hiz', 'gurluk', 'perde'] : ['hiz', 'gurluk', 'kesik', 'perde', 'tini'], 2);
      const mk = kind => {
        const o = { step: .5, vol: 1 };
        if (kind === 'hiz') o.step = R.chance(.5) ? [.25, .33, .4][level - 1] : [1, .8, .65][level - 1];
        if (kind === 'gurluk') o.vol = [.25, .4, .55][level - 1];
        if (kind === 'kesik') o.stac = true;
        if (kind === 'tini') o.tim = R.pick(['flut', 'org']);
        return kind === 'perde' ? seq(alterMelody(R, s, level === 1 ? 'buyuk' : 'adim').mel, o) : seq(s, o);
      };
      const t = three(R, 'ok', 'a', 'b');
      const clips = t.vals.map(v => v === 'ok' ? seq(s) : mk(kinds[v === 'a' ? 0 : 1]));
      return abc({ say: 'Örnek ezgiyi dinle. Hangi şıkta ezgi tıpkı örnekteki gibi çalınıyor?', sample: seq(s), clips, answer: t.answer, time: 25, explain: `${LET[t.answer]} şıkkı örnekle aynı hızda, aynı güçte ve aynı seslerle çalındı.` });
    }
  });
}
