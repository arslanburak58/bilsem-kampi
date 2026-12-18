/* plan.js — süreç takvimine göre kendi kendine ilerleyen günlük plan.
   Veli yalnız sınav bilgilerini girer (alanlar, tablet sınav tarihi, sonuç). Uygulama aşamayı tarihten ve bu
   bilgilerden çıkarır; günün görevini o aşamaya, aday gösterilen alanlara ve çocuğun zayıf türlerine göre kurar. */
'use strict';
BS.plan = (() => {
  const S = BS.store;
  // 2026-2027 MEB takvimi (kılavuz). Gelecek yıl için yalnız bu tarihler güncellenir.
  const T = { tabletBas: '2026-12-21', tabletSon: '2027-02-26', sonuc1: '2027-03-05', birBas: '2027-04-12', birSon: '2027-06-25', sonuc2: '2027-07-09' };
  const P = S.plan = Object.assign({ alanlar: ['muzik', 'genel', 'resim'], ana: 'muzik', tabletTarih: '', tabletSonuc: 'bekliyor', bireyselTarih: '', hedef: 15 }, S.plan || {});
  const has = a => P.alanlar.includes(a);
  const dayNum = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
  const diff = (a, b) => dayNum(b) - dayNum(a);
  const ALAN_AD = { muzik: 'müzik', genel: 'genel yetenek', resim: 'resim' };

  /** Bugünkü aşama: {key, title, msg, gun (sınava kalan gün ya da null), veli} */
  function phase(td = BS.today()) {
    if (P.tabletSonuc === 'kalmadi') return { key: 'yeniyil', title: 'Oyun zamanı', msg: 'Her gün biraz oyna, kulağın ve gözün güçlensin.', gun: null, veli: 'Tablet aşaması geçilemedi. 2. ve 3. sınıfta yeniden aday gösterilebilir. Uygulama hafif ve eğlenceli tekrar moduna geçti (günde 10 soru).' };
    if (P.tabletSonuc === 'gecti') {
      const bt = P.bireyselTarih || T.birSon;
      if (td <= bt) {
        const gun = P.bireyselTarih ? diff(td, bt) : null;
        if (gun === 0) return { key: 'gun', sinav: 'juri', title: 'Bugün jüri günü!', msg: 'Biraz ısınalım, sonra dinlen. Sen harikasın!', gun, veli: 'Bugün bireysel değerlendirme günü: yalnız kısa bir ses ısınması.' };
        return { key: 'juri', title: 'Jüri provası dönemi', msg: has('muzik') ? 'Bugün şarkı söyleyip ritim vuracağız.' : 'Bugün resim ve dikkat çalışıyoruz.', gun, veli: `Tablet aşaması geçildi. Bireysel değerlendirme ${P.bireyselTarih ? P.bireyselTarih + ' tarihinde' : '12 Nisan - 25 Haziran 2027 arasında'}. Günün görevi ağırlıkla jüri görevleri (${has('muzik') ? 'tek/iki/üç ses, ezgi, ritim, şarkı' : 'çizim'}) ve kulak eğitimi.` };
      }
      return { key: 'sonra', title: 'Serbest çalışma', msg: 'Çok çalıştın! Şimdi keyfine göre oyna.', gun: null, veli: 'Bireysel değerlendirme geride kaldı. Sonuç 9 Temmuz 2027. Uygulama hafif tekrar modunda.' };
    }
    const tt = P.tabletTarih || T.tabletSon;
    if (td <= tt) {
      const gun = P.tabletTarih ? diff(td, tt) : null;
      if (gun === 0) return { key: 'gun', sinav: 'tablet', title: 'Bugün sınav günü!', msg: 'Sadece birkaç kolay soru. Öğretmeni dinle, "başla" deyince başla.', gun, veli: 'Bugün tablet sınavı: yalnız 5 kolay ısınma sorusu. Giriş belgesi, 15 dakika erken, üzerinde telefon/saat yok.' };
      return { key: 'tablet', title: 'Tablet sınavına hazırlık', msg: gun === 1 ? 'Yarın sınav! Bugün az ve kolay çalışıp erken yatalım.' : 'Dinle, bak, düşün, dokun.', gun, veli: `Tablet ön değerlendirme ${P.tabletTarih ? P.tabletTarih + ' tarihinde' : '(21 Aralık - 26 Şubat arası; giriş belgesindeki tarihi girin)'}. Günün görevi ${P.alanlar.map(a => ALAN_AD[a]).join(', ')} tablet sorularından; zayıf türler daha sık. Haftada bir deneme sınavı önerilir, son 2 haftada haftada iki.` };
    }
    if (td < T.sonuc1) return { key: 'bekleme', title: 'Sonucu bekliyoruz', msg: 'Sınav bitti, aferin! Şimdi şarkı ve oyun zamanı.', gun: null, veli: 'Tablet sınavı geride kaldı, sonuçlar 5 Mart 2027. Bu arada jüri görevlerine yumuşak giriş yapılıyor.' };
    return { key: 'bekleme', title: 'Sonuç açıklandı', msg: 'Bugün de biraz oynayalım.', gun: null, veli: 'Sonuçlar açıklandı (5 Mart). Veli köşesinde "Tablet sonucu"nu işaretleyin; uygulama planı ona göre değiştirir.' };
  }

  /* ---------- Tür havuzları ---------- */
  const pools = () => {
    const by = a => BS.byArea(a);
    return {
      muzikT: by('muzik').filter(g => !g.noExam),
      isinma: by('muzik').filter(g => g.noExam),
      juri: by('bireysel'),
      genel: by('genel').filter(g => !g.noExam),
      algi: by('resim').filter(g => !g.noExam && !/Çizim|Jüri/.test(g.group)),
      cizim: by('resim').filter(g => /Çizim|Jüri/.test(g.group))
    };
  };
  /** Aşamaya göre grup ağırlıkları */
  function weights(ph) {
    const m = has('muzik'), ge = has('genel'), r = has('resim'), ana = a => P.ana === a ? 1 : 0;
    switch (ph.key) {
      case 'tablet': return { muzikT: m ? 3 + ana('muzik') : 0.3, isinma: m ? 0.4 : 0.2, juri: m ? 0.5 : 0, genel: ge ? 2.2 + ana('genel') : 0.6, algi: r ? 1.6 + ana('resim') : 0.4 };
      case 'bekleme': return { muzikT: m ? 1.5 : 0.3, isinma: 0.6, juri: m ? 2 : 0, genel: ge ? 1 : 0.4, algi: r ? 0.8 : 0.3 };
      case 'juri': return { muzikT: m ? 1.5 : 0.2, isinma: m ? 0.6 : 0.2, juri: m ? 4 : 0, genel: ge ? 0.8 : 0.3, algi: r ? 1.2 : 0.3 };
      case 'gun': return ph.sinav === 'juri' ? { juri: 1, isinma: 0.5 } : { muzikT: m ? 2 : 0, genel: ge ? 1 : 0, algi: r ? 1 : 0 };
      default: return { muzikT: m ? 1 : 0.4, isinma: 0.8, juri: m ? 0.6 : 0, genel: 1, algi: r ? 1 : 0.5 };
    }
  }
  function soruSayisi(ph) {
    if (ph.key === 'gun') return 5;
    if (ph.key === 'tablet' && ph.gun === 1) return 8;
    if (ph.key === 'sonra' || ph.key === 'yeniyil') return 10;
    return P.hedef || 15;
  }
  const since = d => d ? diff(d, BS.today()) : 999;
  /** Günün görevi: {ids, n, title, levels?} */
  function gunluk() {
    const ph = phase(), W = weights(ph), PO = pools();
    const items = [];
    Object.entries(W).forEach(([k, w]) => {
      const list = PO[k] || []; if (!w || !list.length) return;
      list.forEach(g => {
        const s = S.stats[g.id];
        let f = !s || s.n < 5 ? 2 : 1 + 2.5 * (1 - s.ok / s.n);
        if (s && since(s.last) >= 7) f *= 1.5; // bir haftadır görülmeyen tür
        items.push({ id: g.id, w: w / list.length * f });
      });
    });
    const R = BS.rng(), picked = [];
    const want = Math.min(10, items.length);
    while (picked.length < want && items.length) {
      let tot = items.reduce((a, b) => a + b.w, 0), x = R.f() * tot, k = 0;
      while (k < items.length - 1 && x > items[k].w) { x -= items[k].w; k++; }
      picked.push(items.splice(k, 1)[0].id);
    }
    const o = { ids: picked, n: soruSayisi(ph), title: ph.key === 'gun' ? 'Isınma' : 'Günün görevi' };
    if (ph.key === 'gun' || (ph.key === 'tablet' && ph.gun === 1)) o.levels = () => 1;
    return o;
  }

  /* ---------- Öneriler: deneme sınavı ve çizim günü ---------- */
  const EXAM_AREA = { muzik: 'muzik', genel: 'genel', resim: 'resim' };
  function lastExam(key) {
    const e = S.exams.find(x => x.k === key || (!x.k && new RegExp(key === 'genel' ? 'Genel' : key === 'muzik' ? 'Müzik' : 'Resim').test(x.title)));
    return e ? e.d : '';
  }
  /** Bugün için öneri: {kind:'sinav'|'cizim', key|id, label} ya da null */
  function oneri() {
    const ph = phase(), td = BS.today();
    if (ph.key === 'gun' || (ph.key === 'tablet' && ph.gun === 1)) return null;
    if (ph.key === 'tablet') {
      const aralik = ph.gun != null && ph.gun <= 14 ? 3 : 7;
      const due = P.alanlar.map(a => EXAM_AREA[a]).filter(Boolean)
        .map(k => ({ k, g: since(lastExam(k)) })).filter(x => x.g >= aralik).sort((a, b) => b.g - a.g);
      // en çok çalışılan aday alan önce gelsin
      due.sort((a, b) => (b.k === P.ana) - (a.k === P.ana));
      if (due.length) return { kind: 'sinav', key: due[0].k, label: { muzik: 'Bu haftanın müzik denemesi', genel: 'Bu haftanın genel yetenek denemesi', resim: 'Bu haftanın resim algı denemesi' }[due[0].k] };
    }
    if (has('resim')) {
      const PO = pools(), juri = PO.cizim.filter(g => /Jüri/.test(g.group)), serbest = PO.cizim.filter(g => !/Jüri/.test(g.group));
      const lastDraw = Math.min(...PO.cizim.map(g => since(S.stats[g.id] && S.stats[g.id].last)));
      const aralik = ph.key === 'juri' ? 2 : 4;
      if (lastDraw >= aralik) {
        const list = ph.key === 'juri' || ph.key === 'bekleme' ? juri : serbest;
        if (list.length) { const g = list[dayNum(td) % list.length]; return { kind: 'cizim', id: g.id, label: 'Çizim zamanı: ' + g.title }; }
      }
    }
    if (ph.key === 'juri' && has('muzik') && since(S.juriTur) >= 7) return { kind: 'juritur', label: 'Haftalık jüri provası: tam tur' };
    return null;
  }

  /* ---------- Ana sayfa kartı ---------- */
  const $ = s => document.querySelector(s);
  function homeCard() {
    if (!$('#planCard')) return;
    const ph = phase(), d = S.days[BS.today()] || { n: 0, ok: 0 }, hedef = soruSayisi(ph);
    $('#planTitle').textContent = ph.title;
    $('#planCount').textContent = ph.gun != null && ph.gun > 0 ? `Sınava ${ph.gun} gün` : '';
    $('#planCount').hidden = !(ph.gun > 0);
    $('#planMsg').textContent = ph.msg;
    const p = Math.min(1, d.n / hedef);
    $('#goalBar').style.width = Math.round(100 * p) + '%';
    $('#goalTxt').textContent = d.n >= hedef ? `Bugünkü hedef tamam: ${d.n} soru! İstersen biraz daha oyna, dinlenmek de çok önemli.` : `Bugün ${d.n} / ${hedef} soru`;
    $('#planGo').textContent = d.n >= hedef ? 'Biraz daha oyna' : d.n ? 'Kaldığın yerden devam' : 'Bugünkü göreve başla';
    const o = oneri();
    $('#planExtra').hidden = !o;
    if (o) { $('#planExtra').textContent = o.label; $('#planExtra').dataset.o = JSON.stringify(o); }
  }

  /* ---------- Veli köşesi: sınav bilgileri ---------- */
  function veliForm() {
    const box = $('#planForm'); if (!box) return;
    ['muzik', 'genel', 'resim'].forEach(a => { $('#pA-' + a).checked = has(a); });
    $('#pTablet').value = P.tabletTarih; $('#pSonuc').value = P.tabletSonuc; $('#pBir').value = P.bireyselTarih; $('#pHedef').value = P.hedef;
    const ph = phase();
    $('#planNow').innerHTML = `<b>Şu anki aşama: ${BS.esc(ph.title)}.</b> ${BS.esc(ph.veli)}`;
  }
  function wire() {
    if (!$('#planForm')) return;
    const upd = () => {
      P.alanlar = ['muzik', 'genel', 'resim'].filter(a => $('#pA-' + a).checked);
      if (!P.alanlar.length) { P.alanlar = ['muzik']; $('#pA-muzik').checked = true; }
      if (!P.alanlar.includes(P.ana)) P.ana = P.alanlar[0];
      P.tabletTarih = $('#pTablet').value; P.tabletSonuc = $('#pSonuc').value; P.bireyselTarih = $('#pBir').value;
      P.hedef = Math.max(5, Math.min(40, +$('#pHedef').value || 15));
      BS.save(); veliForm();
    };
    for (const id of ['pA-muzik', 'pA-genel', 'pA-resim', 'pTablet', 'pSonuc', 'pBir', 'pHedef']) $('#' + id).addEventListener('change', upd);
  }

  return { T, P, phase, gunluk, oneri, homeCard, veliForm, wire, weights, pools };
})();
