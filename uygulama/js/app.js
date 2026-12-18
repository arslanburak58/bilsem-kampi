/* app.js — ekranlar: ana sayfa, alan listesi, soru ekranı (alıştırma / deneme sınavı / günün görevi),
   sonuç, veli köşesi. Soru üreticileri BS.register ile yüklenmiş olmalı. */
'use strict';
{
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const A = BS.audio, S = BS.store;
  const esc = BS.esc;

  const AREAS = {
    muzik: { title: 'Müzik: dinle ve bul', sub: 'Tablet sınavındaki gibi: örneği dinle, sonra A, B, C seçeneklerinden doğru olana dokun. Sınavda her ses yalnız bir kez çalar.' },
    bireysel: { title: 'Müzik: jüri provası', sub: 'Bireysel değerlendirmedeki gibi: sesi söyle, ritmi vur, ezgiyi tekrarla. Tableti 1-2 adım uzağa koyun, kulaklık takmayın.' },
    genel: { title: 'Genel yetenek', sub: 'Şekiller, örüntüler, hafıza ve dikkat oyunları.' },
    resim: { title: 'Resim: gör ve çiz', sub: 'Görsel algı soruları ve süreli çizim görevleri.' }
  };
  const AREA_AD = { genel: 'Genel', muzik: 'Müzik dinleme', bireysel: 'Jüri provası', resim: 'Resim' };
  const STICKERS = ['🦁', '🐼', '🦊', '🐧', '🦉', '🐬', '🦄', '🐢', '🐝', '🦋', '🐨', '🐯', '🐸', '🐙', '🦒', '🐘', '🦜', '🐳', '🦩', '🐞', '🦔', '🐿️', '🦓', '🐰'];
  const PER_STICKER = 20;

  /* ---------- Görünüm geçişi ---------- */
  function view(id) {
    A.hush(); A.stop();
    $$('.view').forEach(v => { v.hidden = v.id !== id; });
    window.scrollTo(0, 0);
  }

  /* ---------- Ana sayfa ---------- */
  function home() {
    $('#starCount').textContent = S.stars;
    const got = Math.min(STICKERS.length, Math.floor(S.stars / PER_STICKER));
    $('#stickers').innerHTML = STICKERS.map((e, i) => `<span class="${i < got ? 'got' : ''}" aria-label="${i < got ? 'kazanıldı' : 'kilitli'}">${i < got ? e : '?'}</span>`).join('');
    const left = PER_STICKER - (S.stars % PER_STICKER);
    $('#nextSticker').textContent = got >= STICKERS.length ? 'Bütün çıkartmaları topladın!' : `Yeni çıkartmaya ${left} yıldız kaldı`;
    const d = S.days[BS.today()];
    $('#todayLine').textContent = d ? `Bugün ${d.n} soru çözdün, ${d.ok} doğru.` : 'Bugün henüz başlamadın.';
    BS.plan.homeCard();
    view('home');
  }

  /* ---------- Alan ekranı: soru türleri ---------- */
  function area(a) {
    const gens = BS.byArea(a);
    $('#areaTitle').textContent = AREAS[a].title;
    $('#areaSub').textContent = AREAS[a].sub;
    const groups = [...new Set(gens.map(g => g.group))];
    $('#areaList').innerHTML = groups.map(gr => `<h3>${esc(gr)}</h3><div class="tiles">` + gens.filter(g => g.group === gr).map(g => {
      const s = S.stats[g.id];
      const pct = s && s.n ? Math.round(100 * s.ok / s.n) : null;
      const lvl = s ? s.lvl : 1;
      return `<button class="tile" data-id="${g.id}">
        <b>${esc(g.title)}</b><small>${esc(g.short || '')}</small>
        <span class="meta"><span class="lv">${'★'.repeat(lvl)}${'☆'.repeat(g.levels - lvl)}</span>${pct === null ? '<i>yeni</i>' : `<i>%${pct} · ${s.n} soru</i>`}</span>
      </button>`;
    }).join('') + '</div>').join('');
    $('#areaExtra').hidden = a !== 'bireysel';
    $('#areaExtra').onclick = juriTur;
    $('#areaMix').onclick = () => start({ mode: 'pratik', ids: gens.map(g => g.id), n: 12, title: AREAS[a].title + ' karışık' });
    $$('#areaList .tile').forEach(b => b.onclick = () => start({ mode: 'pratik', ids: [b.dataset.id], n: 10, title: BS.get(b.dataset.id).title }));
    view('area');
  }

  const juriTur = () => start({ mode: 'pratik', ids: BS.juriTur, n: BS.juriTur.length, ordered: true, title: 'Jüri provası: tam tur', levels: () => 2, juriTur: true });

  /* ---------- Oturum ---------- */
  let ses = null;
  /** o = {mode:'pratik'|'sinav'|'gunluk', ids, n, title, levels?: (i)=>seviye, time?: sn} */
  function start(o) {
    ses = { ...o, i: 0, ok: 0, log: [], t0: Date.now(), seed: Date.now() >>> 0 };
    ses.R = BS.rng(ses.seed);
    ses.order = o.ordered ? o.ids.slice(0, o.n) : buildOrder(o.ids, o.n, ses.R);
    ses.warm = o.mode === 'sinav' ? ses.R.sample(o.ids, Math.min(3, o.ids.length)) : [];
    ses.wi = 0;
    BS.sync.basla(ses);
    view('play');
    $('#playTitle').textContent = o.title;
    $('#dots').innerHTML = ses.order.map(() => '<i></i>').join('');
    $('#play').classList.toggle('exam', o.mode === 'sinav');
    next();
  }
  /** Türleri dengeli dağıtır (aynı tür art arda gelmesin) */
  function buildOrder(ids, n, R) {
    const out = []; let pool = [];
    while (out.length < n) {
      if (!pool.length) pool = R.shuffle(ids);
      let k = pool.findIndex(id => id !== out[out.length - 1]);
      if (k < 0) k = 0;
      out.push(pool.splice(k, 1)[0]);
    }
    return out;
  }

  let cur = null, timerRaf = 0, locked = true;
  async function next() {
    cancelAnimationFrame(timerRaf);
    A.hush(); A.stop();
    const warm = ses.wi < ses.warm.length;
    if (!warm && ses.warm.length && ses.wi === ses.warm.length) { ses.wi++; return modal('Alıştırma bitti', 'Şimdi asıl sınav başlıyor. Artık doğru ya da yanlış gösterilmeyecek. Gerçek sınavda öğretmenin "başla" demesini bekle, sonra Başlat\'a dokun.', 'Başlat', next); }
    if (ses.i >= ses.order.length) {
      if (ses.mode === 'sinav') return modal('Sınav bitti', 'Gerçek sınavda en sonda "Cevapları gönder" düğmesine dokunursun. Şimdi de dokun.', 'Cevapları gönder', finish);
      return finish();
    }
    const id = warm ? ses.warm[ses.wi] : ses.order[ses.i], g = BS.get(id);
    const lvl = warm ? 1 : ses.levels ? ses.levels(ses.i, ses.order.length) : BS.stat(id).lvl;
    $('#play').classList.toggle('warm', warm);
    let q;
    try { q = g.make(Math.min(lvl, g.levels), ses.R); }
    catch (e) { console.error('Üretici hatası', id, e); ses.order.splice(ses.i, 1); $('#dots').lastElementChild?.remove(); return next(); }
    cur = { q, g, id, lvl, t: Date.now(), answered: false, warm };
    $$('#dots i').forEach((d, k) => d.className = k < ses.i ? (ses.log[k]?.ok ? 'ok' : 'no') : k === ses.i ? 'now' : '');
    $('#qType').textContent = warm ? 'Alıştırma sorusu' : ses.mode === 'sinav' ? `Soru ${ses.i + 1} / ${ses.order.length}` : ses.mode === 'pratik' && ses.ids.length === 1 ? `Seviye ${lvl}` : g.title;
    $('#fb').hidden = true; $('#fb').className = 'fb';
    $('#opts').innerHTML = ''; $('#stem').innerHTML = ''; $('#task').innerHTML = '';
    BS.yazi.goster($('#qText'), q.text || q.say || '', SORU);
    $('#replay').hidden = !q.play || (ses.mode === 'sinav' && !warm);
    locked = true;

    if (q.memory) {
      $('#stem').innerHTML = `<div class="memo">${q.memory.show}</div><div class="memobar"><i></i></div>`;
      if (q.memory.say) BS.yazi.goster($('#qText'), q.memory.say, SORU);
      const bar = $('.memobar i');
      bar.style.transition = `width ${q.memory.ms}ms linear`;
      requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = '0%'; }));
      if (S.settings.autoRead && q.memory.say) A.say(q.memory.say, { el: $('#qText') });
      await A.wait(q.memory.ms);
      if (cur.q !== q) return;
      BS.yazi.goster($('#qText'), q.text || q.say || '', SORU);
    }
    $('#stem').innerHTML = q.stem || '';
    if (q.kind === 'task') { renderTask(q); return; }
    $('#opts').className = 'opts c' + (q.cols || Math.min(q.options.length, 4)) + (q.optClass ? ' ' + q.optClass : '');
    $('#opts').innerHTML = q.options.map((h, k) => `<button class="opt" data-k="${k}"><em>${'ABCDEF'[k]}</em>${h}</button>`).join('');
    $$('#opts .opt').forEach(b => b.onclick = () => answer(+b.dataset.k));
    if (S.settings.autoRead || ses.mode === 'sinav') await A.say(q.say, { el: $('#qText') });
    if (cur.q !== q) return;
    if (q.play) await playStim(q);
    if (cur.q !== q) return;
    locked = false;
    cur.t = Date.now();
    if (ses.mode === 'sinav' && !warm && S.settings.timer) runTimer(q.time || ses.time || 60);
  }
  /** Uyaran sesini çalar, stem içindeki [data-k] öğelerini sırayla vurgular */
  async function playStim(q) {
    const mark = k => $$('#stem [data-k], #opts [data-k]').forEach(el => el.classList.toggle('on', String(el.dataset.k) === String(k)));
    $('#replay').disabled = true; $('#stem').classList.add('listening');
    try { await q.play(A, mark); } catch (e) { console.error(e); }
    mark(null); $('#replay').disabled = false; $('#stem').classList.remove('listening');
    cur.plays = (cur.plays || 0) + 1;
  }
  function runTimer(sec) {
    const bar = $('#timer i'), t0 = performance.now();
    const tick = now => {
      const left = 1 - (now - t0) / (sec * 1000);
      bar.style.width = Math.max(0, left * 100) + '%';
      const secLeft = sec * left;
      bar.classList.toggle('late', secLeft <= 10);
      if (secLeft <= 10) {
        const s = Math.max(0, Math.ceil(secLeft));
        if (!cur.warned) { cur.warned = true; $('#late10').hidden = false; }
        if (s !== cur.lastS) { cur.lastS = s; $('#late10').textContent = s; if (s > 0) A.hit('tik', A.ensure().currentTime + .01, .5); }
      }
      if (left <= 0) { if (!cur.answered) answer(-1); return; }
      timerRaf = requestAnimationFrame(tick);
    };
    timerRaf = requestAnimationFrame(tick);
  }

  function answer(k) {
    if (!cur || cur.answered) return;
    $('#late10').hidden = true;
    if (locked && k >= 0) { // ses bitmeden dokunduysa: sesi kes, cevabı kabul et
      A.hush(); A.stop();
    }
    cur.answered = true; cancelAnimationFrame(timerRaf);
    const q = cur.q, ok = k === q.answer, ms = Date.now() - cur.t;
    const btns = $$('#opts .opt');
    if (cur.warm) {
      ses.wi++;
      btns.forEach(b => b.disabled = true);
      btns[q.answer]?.classList.add('right');
      if (!ok && k >= 0) btns[k].classList.add('wrong');
      return feedback(ok, q.explain);
    }
    BS.record(cur.id, ok, ms, cur.g.levels);
    ses.log.push({ id: cur.id, ok, k, q, lvl: cur.lvl, ms });
    BS.sync.cevap({ id: cur.id, ok, k, lvl: cur.lvl, ms, answer: q.answer });
    if (ok) { ses.ok++; if (ses.mode !== 'sinav') { S.stars++; BS.save(); } }
    if (ses.mode === 'sinav') {
      if (k >= 0) btns[k].classList.add('picked');
      setTimeout(() => { ses.i++; next(); }, 450);
      return;
    }
    btns.forEach(b => b.disabled = true);
    btns[q.answer]?.classList.add('right');
    if (!ok && k >= 0) btns[k].classList.add('wrong');
    feedback(ok, q.explain);
  }
  const SORU = { anahtar: true, ikon: true };
  let fbSoz = 0;
  function feedback(ok, explain) {
    const fb = $('#fb');
    fb.hidden = false; fb.className = 'fb ' + (ok ? 'good' : 'bad');
    const praise = ['Harika!', 'Süpersin!', 'Aferin!', 'Çok güzel!', 'Bravo!', 'Doğru!'];
    const msg = ok ? ses.R.pick(praise) : 'Olsun, birlikte bakalım.';
    BS.yazi.goster($('#fbMsg'), msg);
    const task = cur && cur.q && cur.q.kind === 'task';
    BS.yazi.goster($('#fbWhy'), (!ok || task) && explain ? explain : '');
    if (ok) A.melody([72, 76, 79], 0.09, { tim: 'ksilofon', vol: 0.6 }); else A.melody([60, 58], 0.16, { tim: 'ksilofon', vol: 0.4 });
    if (S.settings.autoRead) {
      const q0 = cur && cur.q, benim = ++fbSoz;
      setTimeout(async () => {
        if (benim !== fbSoz || !cur || cur.q !== q0 || $('#fb').hidden) return;
        await A.say(msg, { el: $('#fbMsg') });
        if (!ok && explain && benim === fbSoz && cur && cur.q === q0 && !$('#fb').hidden) A.say(explain, { el: $('#fbWhy') });
      }, ok ? 250 : 450);
    }
    if (ok && !task) setTimeout(() => { if (ses && cur.answered && !$('#play').hidden && $('#fb').classList.contains('good')) advance(); }, 1300);
  }
  const advance = () => { if (!cur.warm) ses.i++; next(); };
  $('#fbNext').onclick = advance;
  /** Oyun içi bilgi penceresi (alert yerine) */
  function modal(title, text, btn, then) {
    $('#infoT').textContent = title; BS.yazi.goster($('#infoP'), text); $('#infoB').textContent = btn;
    $('#info').hidden = false; A.say(text, { el: $('#infoP') });
    $('#infoB').onclick = () => { $('#info').hidden = true; A.hush(); then(); };
  }

  /* Etkileşimli görevler (ritim vurma, ses söyleme) */
  function renderTask(q) {
    $('#opts').className = 'opts';
    const api = {
      A, say: A.say, mark: k => $$('#stem [data-k]').forEach(el => el.classList.toggle('on', String(el.dataset.k) === String(k))),
      done: res => {
        if (cur.q !== q || cur.answered) return;
        cur.answered = true;
        const ok = !!res.ok;
        BS.record(cur.id, ok, Date.now() - cur.t, cur.g.levels);
        const not = res.veli ? `${res.note || ''} [${res.veli}]` : res.note; // veli ayrıntısı yalnız kayda ve Mac paneline
        ses.log.push({ id: cur.id, ok, k: -1, q, lvl: cur.lvl, note: not });
        BS.sync.cevap({ id: cur.id, ok, lvl: cur.lvl, ms: Date.now() - cur.t, note: not });
        if (ok) { ses.ok++; S.stars++; BS.save(); }
        feedback(ok, res.note || q.explain);
      }
    };
    locked = false; cur.t = Date.now();
    (async () => {
      if (S.settings.autoRead || q.waitSay) await A.say(q.say, { el: $('#qText') });
      if (cur.q !== q) return;
      q.render($('#task'), api);
    })();
  }

  $('#replay').onclick = () => { if (cur?.q?.play && !$('#replay').disabled) { A.hush(); playStim(cur.q); } };
  $('#readAgain').onclick = () => { if (cur?.q) { A.hush(); A.say($('#qText').dataset.yazi || $('#qText').textContent, { el: $('#qText') }); } };
  $('#quit').onclick = () => { if (ses && ses.log.length) finish(); else home(); };

  /* ---------- Sonuç ---------- */
  function finish() {
    cancelAnimationFrame(timerRaf); A.hush(); A.stop();
    const n = ses.log.length, ok = ses.ok, min = Math.round((Date.now() - ses.t0) / 60000);
    BS.sync.kapat(false);
    if (ses.juriTur && n >= ses.order.length - 2) { S.juriTur = BS.today(); BS.save(); }
    if (ses.mode === 'sinav') {
      S.exams.unshift({ d: BS.today(), k: ses.examKey, title: ses.title, n, ok, min });
      S.exams = S.exams.slice(0, 30);
      if (n) { S.stars += Math.round(ok / 2); }
      BS.save();
    }
    $('#resTitle').textContent = n ? (ok / n >= 0.8 ? 'Muhteşemsin!' : ok / n >= 0.5 ? 'Çok güzel çalıştın!' : 'Her çalışma seni güçlendiriyor!') : 'Görüşürüz!';
    $('#resScore').textContent = `${ok} / ${n}`;
    $('#resStars').innerHTML = Array.from({ length: Math.min(n, 30) }, (_, k) => `<span class="${k < ok ? 'on' : ''}">★</span>`).join('');
    const byType = {};
    ses.log.forEach(l => { const b = byType[l.id] || (byType[l.id] = { n: 0, ok: 0 }); b.n++; if (l.ok) b.ok++; });
    $('#resTypes').innerHTML = Object.entries(byType).map(([id, b]) =>
      `<div class="bar"><span>${esc(BS.get(id).title)}</span><b style="--p:${Math.round(100 * b.ok / b.n)}%"></b><em>${b.ok}/${b.n}</em></div>`).join('');
    const wrong = ses.log.filter(l => !l.ok && l.q.kind !== 'task');
    $('#review').hidden = !wrong.length || ses.mode !== 'sinav';
    $('#reviewList').innerHTML = wrong.map(l => `<div class="rv"><p>${esc(l.q.text || l.q.say)}</p>
      ${l.q.memory ? `<div class="rvmemo">${l.q.memory.show}</div>` : ''}<div class="rvstem">${l.q.stem || ''}</div>
      <div class="opts c${Math.min(l.q.options.length, 4)}${l.q.optClass ? ' ' + l.q.optClass : ''}">${l.q.options.map((h, k) => `<div class="opt ${k === l.q.answer ? 'right' : k === l.k ? 'wrong' : ''}" data-k="${k}"><em>${'ABCDEF'[k]}</em>${h}</div>`).join('')}</div>
      ${l.q.play ? `<button class="replay rvplay" data-i="${ses.log.indexOf(l)}">Soruyu yeniden dinle</button>` : ''}
      ${l.q.explain ? `<small>${esc(l.q.explain)}</small>` : ''}</div>`).join('');
    $$('#reviewList .rvplay').forEach(b => b.onclick = async () => {
      const q = ses.log[+b.dataset.i].q, box = b.closest('.rv');
      A.hush(); A.stop(); b.disabled = true;
      const mark = k => box.querySelectorAll('[data-k]').forEach(el => el.classList.toggle('on', String(el.dataset.k) === String(k)));
      try { await q.play(A, mark); } catch (e) { } mark(null); b.disabled = false;
    });
    view('result');
    if (n) A.melody(ok / n >= 0.5 ? [72, 76, 79, 84] : [67, 72, 76], 0.14, { tim: 'ksilofon', vol: 0.6 });
  }

  /* ---------- Deneme sınavları ve günün görevi ---------- */
  const EXAMS = {
    muzik: { title: 'Müzik deneme sınavı', area: 'muzik', n: 30, time: 20 },
    genel: { title: 'Genel yetenek deneme sınavı', area: 'genel', n: 40, time: 60 },
    // Resim tablet testi (Görsel Algı Testi): 4 seçenek 2x2, soru başına 45 sn, ~26 soru. GÖRSAT faktörleri genel
    // yetenekteki görsel türlerle örtüştüğü için onlar da karışır.
    resim: { title: 'Resim algı denemesi', area: 'resim', n: 26, time: 45, extra: ['matris', 'oruntu', 'analoji', 'farkli', 'aynisi', 'golge', 'parca-butun', 'ustten-bakis', 'dondurme', 'hafiza-resim', 'hafiza-sekil', 'fark-bul'] }
  };
  function exam(key) {
    const e = EXAMS[key];
    const ids = BS.byArea(e.area).filter(g => !g.noExam).map(g => g.id).concat((e.extra || []).filter(id => BS.get(id)));
    if (!ids.length) return modal('Yakında', 'Bu alanın deneme sınavı için soru türleri henüz eklenmedi.', 'Tamam', home);
    start({ mode: 'sinav', examKey: key, ids, n: e.n, title: e.title, time: e.time, levels: (i, n) => 1 + Math.min(2, Math.floor(3 * i / n)) });
  }
  /** Günün görevi: aşamaya, aday alanlara ve zayıf türlere göre plan.js kurar */
  function daily() { start({ mode: 'gunluk', ...BS.plan.gunluk() }); }
  $('#planGo').onclick = () => { A.ensure(); daily(); };
  $('#planExtra').onclick = () => {
    A.ensure();
    const o = JSON.parse($('#planExtra').dataset.o || 'null'); if (!o) return;
    if (o.kind === 'sinav') exam(o.key);
    else if (o.kind === 'cizim') start({ mode: 'pratik', ids: [o.id], n: 1, title: BS.get(o.id).title });
    else if (o.kind === 'juritur') juriTur();
  };

  /* ---------- Veli köşesi ---------- */
  function gate() {
    const a = 3 + Math.floor(Math.random() * 6), b = 4 + Math.floor(Math.random() * 5);
    $('#gateQ').textContent = `${a} × ${b} = ?`;
    $('#gateIn').value = ''; $('#gate').hidden = false; $('#gateIn').focus();
    $('#gateOk').onclick = () => { if (+$('#gateIn').value === a * b) { $('#gate').hidden = true; veli(); } else { $('#gateIn').value = ''; $('#gateIn').placeholder = 'Tekrar dene'; } };
  }
  $('#gateNo').onclick = () => { $('#gate').hidden = true; };
  $('#gateIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('#gateOk').click(); });

  function veli() {
    // Son 7 gün
    const days = [];
    for (let k = 6; k >= 0; k--) { const d = new Date(); d.setDate(d.getDate() - k); const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; days.push([d, S.days[key]]); }
    const maxN = Math.max(10, ...days.map(([, v]) => v ? v.n : 0));
    const GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
    $('#week').innerHTML = days.map(([d, v]) => `<div class="day"><b style="height:${v ? Math.round(100 * v.n / maxN) : 0}%"><i style="height:${v && v.n ? Math.round(100 * v.ok / v.n) : 0}%"></i></b><span>${GUN[d.getDay()]}</span><em>${v ? v.n : 0}</em></div>`).join('');
    const tot = Object.values(S.days).reduce((a, v) => ({ n: a.n + v.n, ok: a.ok + v.ok, ms: a.ms + v.ms }), { n: 0, ok: 0, ms: 0 });
    $('#vSum').textContent = tot.n ? `Toplam ${tot.n} soru, %${Math.round(100 * tot.ok / tot.n)} doğru, yaklaşık ${Math.round(tot.ms / 60000)} dakika düşünme süresi.` : 'Henüz çözülmüş soru yok.';
    const rows = BS.reg.map(g => ({ g, s: S.stats[g.id] })).filter(r => r.s && r.s.n);
    rows.sort((x, y) => x.s.ok / x.s.n - y.s.ok / y.s.n);
    $('#vTypes').innerHTML = rows.length ? `<table class="stack"><thead><tr><th>Tür</th><th>Alan</th><th>Soru</th><th>Doğru</th><th>Seviye</th></tr></thead><tbody>` +
      rows.map(({ g, s }) => { const p = Math.round(100 * s.ok / s.n); return `<tr class="${p < 50 && s.n >= 5 ? 'weak' : ''}"><td>${esc(g.title)}</td><td>${AREA_AD[g.area] || g.area}</td><td>${s.n}</td><td>%${p}</td><td>${s.lvl}/${g.levels}</td></tr>`; }).join('') + '</tbody></table>'
      : '<p>Çalışıldıkça burada tür tür başarı görünecek. %50 altı türler kırmızıyla işaretlenir.</p>';
    // Süreçte bugünkü adımı işaretle
    const td = BS.today();
    let curStep = null;
    $$('#steps li').forEach(li => { li.classList.remove('now', 'past'); if (td > li.dataset.b) li.classList.add('past'); else if (!curStep) curStep = li; });
    curStep?.classList.add('now');
    const gal = BS.galeri ? BS.galeri() : [];
    $('#vGal').innerHTML = gal.length ? gal.map(r => `<figure><img src="${r.img}" alt="${esc(r.p)}" loading="lazy"><figcaption>${esc(r.d)} · ${esc(r.p)} · ${r.m} dk${r.s != null ? ` · <b>${r.s}/100</b>` : ''}</figcaption></figure>`).join('') : '<p>Çizim atölyesinde "Bitirdim" denilen resimler burada birikir (son 24).</p>';
    $('#vExams').innerHTML = S.exams.length ? S.exams.map(e => `<li>${esc(e.d)} · ${esc(e.title)}: <b>${e.ok}/${e.n}</b> (${e.min} dk)</li>`).join('') : '<li>Henüz deneme sınavı yok.</li>';
    // Ayarlar
    const vs = A.voices();
    $('#setVoice').innerHTML = vs.length ? vs.map(v => `<option value="${esc(v.name)}" ${v.name === S.settings.voice ? 'selected' : ''}>${esc(v.label || v.name)}</option>`).join('') : '<option value="">Türkçe ses bulunamadı</option>';
    $('#setKayit').checked = S.settings.kayitliSes !== false; $('#setRate').value = S.settings.rate; $('#setAuto').checked = S.settings.autoRead; $('#setTimer').checked = S.settings.timer;
    $('#setMin').value = S.settings.sessionMin;
    BS.plan.veliForm(); BS.sync.render();
    const andV = window.AndroidApp && window.AndroidApp.sesDurumu ? window.AndroidApp.sesDurumu() : '';
    $('#voiceState').innerHTML = andV === 'hazir' ? 'Türkçe sesli okuma hazır.' : andV === 'dil-yok' ? '<b>Türkçe ses bulunamadı.</b> Tablette Ayarlar > Erişilebilirlik (ya da Sistem) > Metin okuma çıkışı > Google motoru > Türkçe ses verisini yükleyin. <button id="ttsSet">Ses ayarlarını aç</button>' : andV === 'motor-yok' ? '<b>Metin okuma motoru yok.</b> Play Store\'dan "Google Konuşma Hizmetleri"ni yükleyin.' : '';
    const ts = $('#ttsSet'); if (ts) ts.onclick = () => window.AndroidApp.sesAyarlari();
    $('#micState').textContent = A.micAvailable() ? 'Mikrofon kullanılabilir (izin istenecek).' : 'Bu ortamda mikrofon kapalı: şarkı/ses tekrarı görevlerinde değerlendirmeyi siz yaparsınız.';
    view('veli');
  }
  $('#setVoice').onchange = e => { S.settings.voice = e.target.value; A.pickVoice(); BS.save(); };
  $('#setKayit').onchange = e => { S.settings.kayitliSes = e.target.checked; BS.save(); };
  $('#setRate').oninput = e => { S.settings.rate = +e.target.value; BS.save(); };
  $('#setAuto').onchange = e => { S.settings.autoRead = e.target.checked; BS.save(); };
  $('#setTimer').onchange = e => { S.settings.timer = e.target.checked; BS.save(); };
  $('#setMin').onchange = e => { S.settings.sessionMin = +e.target.value; BS.save(); };
  $('#testVoice').onclick = () => { A.hush(); A.say('Merhaba! Ben Bilge. Bir ses duyacaksın. Sonra o sesi "na" diye söyle. Hadi başlayalım!'); };
  $('#testSound').onclick = () => A.melody([60, 64, 67, 72], 0.4);
  $('#resetAll').onclick = () => { $('#resetBox').hidden = false; };
  $('#resetNo').onclick = () => { $('#resetBox').hidden = true; };
  $('#resetYes').onclick = () => { Object.assign(S, { stats: {}, stars: 0, days: {}, exams: [] }); BS.save(); $('#resetBox').hidden = true; veli(); };

  /* ---------- Mola hatırlatıcısı ---------- */
  let playStart = 0;
  setInterval(() => {
    if ($('#play').hidden) { playStart = 0; return; }
    if (!playStart) playStart = Date.now();
    if (Date.now() - playStart > S.settings.sessionMin * 60000 && $('#mola').hidden) { $('#mola').hidden = false; A.say('Çok çalıştın! Biraz mola verelim mi? Su içip biraz hareket edebilirsin.'); }
  }, 15000);
  $('#molaOk').onclick = () => { $('#mola').hidden = true; playStart = Date.now(); home(); };
  $('#molaGo').onclick = () => { $('#mola').hidden = true; playStart = Date.now(); };

  /* ---------- Bağlantılar ---------- */
  $$('[data-go]').forEach(b => b.onclick = () => {
    A.ensure();
    const g = b.dataset.go;
    if (g === 'home') home(); else if (g === 'veli') gate(); else if (g === 'gunluk') daily();
    else if (g.startsWith('sinav-')) exam(g.slice(6)); else area(g);
  });
  $('#resHome').onclick = home;
  $('#resAgain').onclick = () => { const o = { ...ses }; start({ mode: o.mode, examKey: o.examKey, ids: o.ids, n: o.n, title: o.title, time: o.time, levels: o.levels, ordered: o.ordered, juriTur: o.juriTur }); };
  document.addEventListener('pointerdown', () => A.ensure(), { once: true });

  // Sayfa yeniden yüklenirse ana sayfaya dön
  /** Android geri tuşu: ana sayfada değilse ana sayfaya döner (true), ana sayfadaysa false */
  function geri() {
    if (!$('#gate').hidden) { $('#gate').hidden = true; return true; }
    if (!$('#info').hidden || !$('#mola').hidden) return true;
    if (!$('#home').hidden) return false;
    if (!$('#play').hidden && ses && ses.log.length) { finish(); return true; }
    home(); return true;
  }
  BS.plan.wire(); BS.sync.wire();
  BS.app = { home, area, start, exam, daily, view, geri };
  home();
}
