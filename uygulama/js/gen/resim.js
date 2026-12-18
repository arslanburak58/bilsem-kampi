/* resim.js — Resim alanı: süreli çizim görevleri (parmakla çizim tuvali).
   Bireysel değerlendirme (MEB EK-1 Resim Kriterleri, 1-2. sınıf): "Okunan hikâyeyi görsel olarak tamamlama" ve
   "İmgesel tasarım" (birbiriyle ilgisiz üç kavram tek resimde), her biri 40 dk, yalnız kurşun kalem, 35×50 kâğıt,
   5 kişilik jüri; puan: kompozisyon 20, oran 20, çizgi 20, perspektif 10, yaratıcılık 30.
   Görsel algı (tablet) soruları resim-algi.js içinde. */
'use strict';
{
  const CRAYON = ['#1d1d1f', '#6b4423', '#e5383b', '#ff8fab', '#fb8500', '#ffc400', '#2b9348', '#8bd450', '#1f6feb', '#56c8f5', '#8338ec', '#ffffff'];
  const KALEM = ['#1d1d1f', '#4a4a4a', '#8a8a8a', '#c4c4c4'];
  const GAL = 'bilsem-galeri-v1';
  const RUBRIK = [['Kompozisyon', 'Sayfanın tamamı kullanılmış, öğeler dengeli yerleşmiş', 20], ['Oran', 'Büyüklükler birbirine uygun', 20],
    ['Çizgi', 'Çizgiler kendinden emin, ayrıntı var', 20], ['Perspektif', 'Yakın büyük, uzak küçük; önde-arkada belli', 10],
    ['Yaratıcılık', 'Kimsenin aklına gelmeyecek, özgün fikir', 30]];

  /* Konu bankası: hayal gücü, gözlem, tamamlama, hikâye */
  const HAYAL = [
    'Bulutların üstünde kurulmuş bir şehir', 'Denizin altında bir doğum günü partisi', 'Uçabilen bir ev', 'Bir robotla bir günün',
    'Ormanda kaybolan bir oyuncak', 'Yağmurlu bir günde parkta oynayan çocuklar', 'Kendi icat ettiğin bir hayvan', 'Ay\'da piknik',
    'Bir gece yarısı oyuncakların canlanması', 'Rüyanda gördüğün en güzel yer', 'Karlı bir günde köyde yaşam', 'Bir sirk gösterisi',
    'Pazar yerinde bir sabah', 'Dev bir ağacın içindeki ev', 'Hayvanat bahçesinde bir gün', 'Kalabalık bir tren istasyonu',
    'Bir orkestrada çalan hayvanlar', 'Uzay gemisiyle yolculuk', 'Okul bahçesinde teneffüs', 'Denizde fırtınaya yakalanan bir gemi',
    'Bir ejderhanın mağarası', 'Ailecek pikniğe gidiyoruz', 'Su altındaki gizli şehir', 'Çiftlikte sabah işleri',
    'Gelecekte şehirler nasıl olacak', 'Bir masal ülkesinin kapısı', 'Kar topu savaşı', 'Bayram sabahı sokağımız'
  ];
  const GOZLEM = [
    'Yakınındaki bir bardağı ya da kupayı dikkatle incele ve gördüğün gibi çiz.', 'Bir ayakkabıyı önüne koy, bağcıklarına kadar çiz.',
    'Bir meyveyi (elma, muz ya da portakal) masaya koy ve çiz. Gölgesini de unutma.', 'Kendi elini masaya koy, parmaklarına bakarak çiz.',
    'Odandaki bir oyuncağı çiz. Küçük ayrıntılarını ekle.', 'Pencereden bak; gördüğün manzarayı çiz.',
    'Bir saksı bitkisini ya da çiçeği yapraklarını sayarak çiz.', 'Masadaki üç eşyayı yan yana koy; hangisi önde, hangisi arkada, öyle çiz.'
  ];
  const HIKAYE = [
    'Küçük bir kedi ağaca tırmanmış ve inemiyor. Sonra ne oldu? Çiz.', 'Bir çocuk bahçede sihirli bir tohum buldu ve ekti. Ertesi gün ne oldu? Çiz.',
    'Kaplumbağa ile tavşan yeniden yarışıyor. Bu kez yarış nerede? Çiz.', 'Bir balon satıcısının bütün balonları birden uçtu. Neler oldu? Çiz.',
    'Kardan adam yaz gelince tatile çıkmak istedi. Nereye gitti? Çiz.', 'Dedenin bahçesinde dev bir karpuz yetişti. Herkes ne yaptı? Çiz.'
  ];

  /* Tamamlama için başlangıç çizgisi: tuvale gri bir şekil konur, çocuk onu bir resme dönüştürür */
  const BASLANGIC = [
    (g, w, h) => { g.beginPath(); g.arc(w * .5, h * .5, h * .14, 0, Math.PI * 2); g.stroke(); },
    (g, w, h) => { g.beginPath(); g.moveTo(w * .2, h * .6); g.bezierCurveTo(w * .35, h * .2, w * .55, h * .9, w * .8, h * .4); g.stroke(); },
    (g, w, h) => { g.beginPath(); g.moveTo(w * .35, h * .7); g.lineTo(w * .5, h * .3); g.lineTo(w * .65, h * .7); g.stroke(); },
    (g, w, h) => { g.strokeRect(w * .4, h * .35, w * .2, h * .3); },
    (g, w, h) => { g.beginPath(); for (let i = 0; i <= 40; i++) { const x = w * (.2 + .6 * i / 40), y = h * (.5 + .12 * Math.sin(i / 3)); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); },
    (g, w, h) => { g.beginPath(); g.moveTo(w * .3, h * .3); g.lineTo(w * .7, h * .7); g.moveTo(w * .7, h * .3); g.lineTo(w * .3, h * .7); g.stroke(); },
    (g, w, h) => { g.beginPath(); g.ellipse(w * .5, h * .55, w * .16, h * .08, 0, 0, Math.PI * 2); g.moveTo(w * .5, h * .47); g.lineTo(w * .5, h * .2); g.stroke(); },
    (g, w, h) => { g.beginPath(); g.arc(w * .5, h * .7, h * .2, Math.PI, 0); g.stroke(); }
  ];

  /** Çizim tuvali kurar. o = {prompt, minutes, starter(fn|null), checklist:[...]} */
  function canvasTask(o) {
    return (box, api) => {
      box.innerHTML = `<div class="draw">
        <div class="dtools">
          <div class="crayons">${(o.pencil ? KALEM : CRAYON).map((c, i) => `<button class="cr ${i === 0 ? 'on' : ''}" data-c="${c}" style="--c:${c}" aria-label="${o.pencil ? 'kalem tonu' : 'renk'}"></button>`).join('')}</div>
          <div class="dbtns">
            <button data-s="4" class="sz">İnce</button><button data-s="10" class="sz on">Orta</button><button data-s="22" class="sz">Kalın</button>
            <button id="dEraser">Silgi</button><button id="dUndo">Geri al</button><button id="dClear">Temizle</button>
          </div>
        </div>
        <canvas id="dCanvas"></canvas>
        <div class="dfoot"><span id="dTime"></span><button id="dDone" class="bigbtn">Bitirdim</button></div>
      </div>`;
      const cv = box.querySelector('#dCanvas'), g = cv.getContext('2d');
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.min(box.clientWidth || 900, 1100), H = Math.round(Math.min(window.innerHeight * .62, W * .7)); // 50x35 kâğıt oranı
      cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
      g.scale(dpr, dpr); g.lineCap = 'round'; g.lineJoin = 'round';
      let color = (o.pencil ? KALEM : CRAYON)[0], size = o.pencil ? 4 : 10, eraser = false;
      if (o.pencil) box.querySelectorAll('.sz').forEach(b => b.classList.toggle('on', b.dataset.s === '4'));
      const strokes = [];
      function base() {
        g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
        if (o.starter) { g.save(); g.strokeStyle = '#9aa0a6'; g.lineWidth = 6; o.starter(g, W, H); g.restore(); }
      }
      function drawStroke(s) {
        g.strokeStyle = s.e ? '#fff' : s.c; g.lineWidth = s.w;
        g.beginPath(); const p = s.p;
        g.moveTo(p[0][0], p[0][1]);
        if (p.length === 1) g.lineTo(p[0][0] + .1, p[0][1]);
        for (let i = 1; i < p.length - 1; i++) { const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2; g.quadraticCurveTo(p[i][0], p[i][1], mx, my); }
        if (p.length > 1) g.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
        g.stroke();
      }
      const redraw = () => { base(); strokes.forEach(drawStroke); };
      base();
      let curS = null;
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
      cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); curS = { c: color, w: eraser ? size * 2.2 : size, e: eraser, p: [pos(e)] }; strokes.push(curS); drawStroke(curS); e.preventDefault(); });
      cv.addEventListener('pointermove', e => { if (!curS) return; curS.p.push(pos(e)); redraw(); e.preventDefault(); });
      const up = () => { curS = null; };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.style.touchAction = 'none';
      box.querySelectorAll('.cr').forEach(b => b.onclick = () => { color = b.dataset.c; eraser = false; box.querySelectorAll('.cr').forEach(x => x.classList.toggle('on', x === b)); box.querySelector('#dEraser').classList.remove('on'); });
      box.querySelectorAll('.sz').forEach(b => b.onclick = () => { size = +b.dataset.s; box.querySelectorAll('.sz').forEach(x => x.classList.toggle('on', x === b)); });
      box.querySelector('#dEraser').onclick = e => { eraser = !eraser; e.currentTarget.classList.toggle('on', eraser); };
      box.querySelector('#dUndo').onclick = () => { strokes.pop(); redraw(); };
      box.querySelector('#dClear').onclick = () => { strokes.length = 0; redraw(); };
      // Süre göstergesi (zorlamaz, yalnız bilgi verir)
      const t0 = Date.now(), lim = o.minutes * 60000;
      const tEl = box.querySelector('#dTime');
      const iv = setInterval(() => {
        if (!document.body.contains(cv)) return clearInterval(iv);
        const left = Math.max(0, lim - (Date.now() - t0)), m = Math.floor(left / 60000), s = Math.floor(left % 60000 / 1000);
        tEl.textContent = left ? `Kalan süre ${m}:${String(s).padStart(2, '0')}` : 'Süre doldu, istersen bitirebilirsin.';
        if (!left && !tEl.dataset.told) { tEl.dataset.told = 1; api.say('Süre doldu. Resmini bitirebilirsin.'); }
      }, 1000);
      box.querySelector('#dDone').onclick = () => {
        if (box.querySelector('.doneDraw')) return;
        clearInterval(iv);
        const used = Math.round((Date.now() - t0) / 60000);
        let entry = null;
        try { // küçük kopyayı galeriye kaydet (son 24 resim)
          const tc = document.createElement('canvas'), k = 480 / W; tc.width = 480; tc.height = Math.round(H * k);
          tc.getContext('2d').drawImage(cv, 0, 0, tc.width, tc.height);
          const gal = JSON.parse(localStorage.getItem(GAL) || '[]');
          entry = { d: BS.today(), p: o.prompt, m: used, img: tc.toDataURL('image/jpeg', .6) };
          gal.unshift(entry);
          localStorage.setItem(GAL, JSON.stringify(gal.slice(0, 24)));
        } catch (e) { /* yer yoksa kaydetmeden geç */ }
        box.querySelector('.draw').classList.add('doneDraw');
        const ok = strokes.length > 8;
        const note = ok ? 'Kendine sor: ' + o.checklist.join(' ') : 'Resim biraz boş kaldı. Bir dahaki sefere sayfanın her yerini kullanmayı dene.';
        if (!ok) { if (entry && BS.sync) BS.sync.resim(entry); return api.done({ ok, note }); }
        rubric(box, score => {
          if (score != null) try { const gal = JSON.parse(localStorage.getItem(GAL) || '[]'); if (gal[0]) { gal[0].s = score; localStorage.setItem(GAL, JSON.stringify(gal)); } } catch (e) { }
          if (entry && BS.sync) BS.sync.resim({ ...entry, s: score });
          api.done({ ok, note: (score != null ? `Veli puanı: ${score}/100. ` : '') + note });
        });
      };
    };
  }

  /** Veli puan cetveli (MEB resim kriterleri ağırlıklarıyla). cb(puan|null) */
  function rubric(box, cb) {
    const v = RUBRIK.map(() => 0);
    const el = document.createElement('div');
    el.className = 'rubrik';
    el.innerHTML = `<h4>Veli puanlaması (isteğe bağlı)</h4><p class="small">Jürinin baktığı beş ölçüt, resmî ağırlıklarıyla. Her ölçüte 1-5 verin. Çocuğa puanı değil, güçlü yanını söyleyin.</p>` +
      RUBRIK.map(([ad, ac, w], i) => `<div class="rrow"><div><b>${ad}</b> <small>(${w} puan)</small><br><small>${ac}</small></div><div class="rbtn" data-i="${i}">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}">${n}</button>`).join('')}</div></div>`).join('') +
      `<div class="btnrow"><button class="bigbtn" id="rSave" disabled>Kaydet</button><button class="bigbtn alt" id="rSkip">Puanlamadan geç</button></div>`;
    box.appendChild(el);
    el.querySelectorAll('.rbtn').forEach(r => r.querySelectorAll('button').forEach(b => b.onclick = () => {
      v[+r.dataset.i] = +b.dataset.n; r.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      el.querySelector('#rSave').disabled = v.some(x => !x);
    }));
    const close = s => { el.remove(); cb(s); };
    el.querySelector('#rSave').onclick = () => close(Math.round(RUBRIK.reduce((a, [, , w], i) => a + w * v[i] / 5, 0)));
    el.querySelector('#rSkip').onclick = () => close(null);
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* İmgesel tasarım için resimli kavram kartları (birbiriyle ilgisiz üçlü çekilir) */
  const KAVRAM = [['balina', '🐋'], ['gökdelen', '🏙️'], ['yaprak', '🍃'], ['karınca', '🐜'], ['şemsiye', '☂️'], ['fil', '🐘'], ['bisiklet', '🚲'],
    ['kitap', '📚'], ['ay', '🌙'], ['balon', '🎈'], ['salyangoz', '🐌'], ['piyano', '🎹'], ['kale', '🏰'], ['ahtapot', '🐙'], ['roket', '🚀'],
    ['ayakkabı', '👟'], ['kaktüs', '🌵'], ['çalar saat', '⏰'], ['gemi', '🚢'], ['zürafa', '🦒'], ['dondurma', '🍦'], ['şapka', '🎩'], ['anahtar', '🔑'],
    ['kelebek', '🦋'], ['tren', '🚂'], ['mantar', '🍄'], ['penguen', '🐧'], ['gitar', '🎸'], ['köprü', '🌉'], ['ampul', '💡'], ['fincan', '☕'],
    ['pasta', '🎂'], ['kurbağa', '🐸'], ['çadır', '⛺'], ['bulut', '☁️'], ['deniz kabuğu', '🐚'], ['horoz', '🐓'], ['makas', '✂️'], ['okul çantası', '🎒'],
    ['at', '🐴'], ['uçurtma', '🪁'], ['kirpi', '🦔'], ['şelale', '💧'], ['ağaç', '🌳'], ['yıldız', '⭐'], ['kurdele', '🎀'], ['çekiç', '🔨'], ['karpuz', '🍉']];
  const DONUSUM_KAYNAK = [['ahtapot', '🐙', 'Ahtapotu'], ['fil', '🐘', 'Fili'], ['zürafa', '🦒', 'Zürafayı'], ['salyangoz', '🐌', 'Salyangozu'], ['kirpi', '🦔', 'Kirpiyi'], ['timsah', '🐊', 'Timsahı'], ['balina', '🐋', 'Balinayı'], ['tavşan', '🐰', 'Tavşanı'], ['kaplumbağa', '🐢', 'Kaplumbağayı'], ['penguen', '🐧', 'Pengueni'], ['horoz', '🐓', 'Horozu'], ['kelebek', '🦋', 'Kelebeği']];
  const DONUSUM_HEDEF = ['bir ev eşyasına', 'bir taşıta', 'bir müzik aletine', 'bir binaya', 'bir oyun parkına', 'bir mutfak aletine', 'bir giysiye'];
  const HEDEF_AD = { 'bir ev eşyasına': 'ev eşyası', 'bir taşıta': 'taşıt', 'bir müzik aletine': 'müzik aleti', 'bir binaya': 'bina', 'bir oyun parkına': 'oyun parkı', 'bir mutfak aletine': 'mutfak aleti', 'bir giysiye': 'giysi' };
  /* Okunan hikâye başlangıçları (özgün metinler; sınavda hikâye okunur, çocuk devamını çizer) */
  const HIKAYE_UZUN = [
    'Ece ile kardeşi bodrumda kocaman bir karton kutu buldular. Kutuyu boyadılar, kanat taktılar ve içine oturdular. Bir düğmeye basınca kutu sallanmaya başladı ve gökyüzüne yükseldi. Bulutların arasından geçtiler ve hiç görmedikleri bir gezegene vardılar. Bu gezegende neler vardı, orada kimlerle karşılaştılar? Çiz.',
    'Bir sabah mahalledeki bütün kediler aynı anda kayboldu. Çocuklar iz sürdü ve parkın ortasındaki yaşlı ağacın kovuğuna kadar geldiler. Kovuğun içinden müzik sesi geliyordu. İçeri baktıklarında ne gördüler? Çiz.',
    'Deniz kenarında kumdan kale yapan Ali, kumun altında parlayan bir anahtar buldu. Anahtarı çevirince deniz ikiye ayrıldı ve aşağı inen bir merdiven çıktı. Ali merdivenden indi. Aşağıda neler vardı? Çiz.',
    'Okulun bahçesindeki çınar ağacı bir gece konuşmaya başladı. Sabah gelen çocuklara bir dilek hakkı verdi. Sınıfın dileği bütün okulu değiştirdi. Ertesi gün okul nasıl görünüyordu? Çiz.',
    'Mutfakta annesine pasta yapmaya yardım eden iki kardeş, un torbasını devirince bütün mutfak bembeyaz oldu. Tam o sırada oyuncakları da canlanıp yardıma geldi. Mutfakta neler oldu? Çiz.',
    'Ormanda sabah sporu yapan bir öğretmen ve öğrencilerine ormandaki hayvanlar da katıldı. Herkes bir hareket öğretti. Bu sabah sporu nasıl geçti? Çiz.',
    'Dedesinin tavan arasında eski bir dürbün bulan Zeynep, dürbünle baktığı her şeyin yüz yıl sonraki hâlini görüyordu. Önce kendi sokaklarına baktı. Ne gördü? Çiz.',
    'Yağmur o kadar çok yağdı ki şehirdeki bütün sokaklar dereye döndü. İnsanlar işe ve okula gitmenin yeni yollarını buldu. Şehir o gün nasıl görünüyordu? Çiz.'
  ];
  const JURI_CHECK = ['Kâğıdın her yerini kullandım mı?', 'Önce plan yaptım mı?', 'Yakındakini büyük, uzaktakini küçük çizdim mi?', 'Kalıp, çöp adam çizimlerden kaçındım mı?', 'Ayrıntı ekledim mi?'];

  const CHECK = ['Sayfanın her yerini kullandım mı?', 'Ayrıntı ekledim mi?', 'Renkleri düşünerek seçtim mi?', 'Başka kimsenin aklına gelmeyecek bir şey çizdim mi?'];

  BS.register({
    id: 'cizim-hayal', area: 'resim', group: 'Çizim atölyesi', title: 'Hayal et, çiz', short: 'Konulu resim (hayal gücü)', noExam: true,
    make(level, R) {
      const p = R.pick(HAYAL), min = [8, 12, 20][level - 1];
      return {
        kind: 'task', say: `Konu: ${p}. Aklına gelen ilk şeyi değil, en ilginç olanı çiz. ${min} dakikan var.`, text: `Konu: ${p}`,
        stem: `<p class="dprompt">${BS.esc(p)}</p>`, explain: 'Bol ayrıntı, dolu bir sayfa ve kendine özgü fikirler resmi güçlendirir.',
        render: canvasTask({ prompt: p, minutes: min, starter: null, checklist: CHECK })
      };
    }
  });
  BS.register({
    id: 'cizim-tamamla', area: 'resim', group: 'Çizim atölyesi', title: 'Çizgiyi resme dönüştür', short: 'Verilen şekli tamamla', noExam: true,
    make(level, R) {
      const k = R.int(0, BASLANGIC.length - 1), min = [6, 10, 15][level - 1];
      return {
        kind: 'task', say: `Ekrandaki gri çizgiyi bir resmin parçası yap. Ne olabilir? Bir hayvan mı, bir eşya mı, bir yer mi? ${min} dakikan var.`,
        text: 'Gri çizgiyi bir resme dönüştür.', stem: '', explain: 'Gri çizgiyi herkesin düşüneceği şeyden farklı bir şeye çevirmek yaratıcılığı gösterir.',
        render: canvasTask({ prompt: 'Tamamlama #' + (k + 1), minutes: min, starter: BASLANGIC[k], checklist: CHECK })
      };
    }
  });
  BS.register({
    id: 'cizim-gozlem', area: 'resim', group: 'Çizim atölyesi', title: 'Bak ve çiz', short: 'Gözlem çizimi', noExam: true,
    make(level, R) {
      const p = R.pick(GOZLEM), min = [8, 12, 15][level - 1];
      return {
        kind: 'task', say: p + ` ${min} dakikan var.`, text: p, stem: `<p class="dprompt">${BS.esc(p)}</p>`,
        explain: 'Gözlem çiziminde biçime, büyüklüğe ve ayrıntıya dikkat etmek önemlidir.',
        render: canvasTask({ prompt: p, minutes: min, starter: null, checklist: ['Eşyanın biçimini doğru çizdim mi?', 'Büyüklükleri birbirine göre doğru mu?', 'Ayrıntıları ekledim mi?'] })
      };
    }
  });
  BS.register({
    id: 'cizim-hikaye', area: 'resim', group: 'Çizim atölyesi', title: 'Hikâyeyi çiz', short: 'Dinle, sonrasını çiz', noExam: true,
    make(level, R) {
      const p = R.pick(HIKAYE), min = [8, 12, 15][level - 1];
      return {
        kind: 'task', say: p + ` ${min} dakikan var.`, text: p, stem: `<p class="dprompt">${BS.esc(p)}</p>`,
        explain: 'Hikâye resminde olayı, yeri ve kişilerin ne yaptığını göstermek önemlidir.',
        render: canvasTask({ prompt: p, minutes: min, starter: null, checklist: ['Olay anlaşılıyor mu?', 'Kişiler bir şey yapıyor mu?', 'Yer belli mi?', 'Ayrıntı ekledim mi?'] })
      };
    }
  });

  BS.register({
    id: 'juri-imgesel', area: 'resim', group: 'Jüri provası (bireysel değerlendirme)', title: 'Üç kavramı birleştir', short: 'İmgesel tasarım: ilgisiz 3 şey tek resimde', noExam: true,
    make(level, R) {
      const k = R.sample(KAVRAM, 3), min = [12, 25, 40][level - 1], ad = k.map(x => x[0]);
      const p = `${ad[0]}, ${ad[1]} ve ${ad[2]}`;
      return {
        kind: 'task', waitSay: true, say: `Üç şey söyleyeceğim: ${p}. Bu üçünü tek bir resimde birleştir. Yan yana dizme; birbirleriyle bir şey yapsınlar, bir hikâye olsun. ${min} dakikan var.${level === 3 ? ' Jürideki gibi yalnız kurşun kalem kullan.' : ''}`,
        text: 'Bu üçünü tek bir resimde birleştir.',
        stem: `<div class="kartlar">${k.map(([w, e]) => `<div class="kart"><span>${e}</span><b>${BS.esc(w)}</b></div>`).join('')}</div>`,
        explain: 'Jüri, üç şeyi birbirine bağlayan özgün bir fikir, dolu bir sayfa ve doğru oranlar arar.',
        render: canvasTask({ prompt: p, minutes: min, starter: null, pencil: level === 3, checklist: JURI_CHECK })
      };
    }
  });
  BS.register({
    id: 'juri-hikaye', area: 'resim', group: 'Jüri provası (bireysel değerlendirme)', title: 'Okunan hikâyeyi tamamla', short: 'Hikâyeyi dinle, devamını çiz (40 dk)', noExam: true,
    make(level, R) {
      const p = R.pick(HIKAYE_UZUN), min = [12, 25, 40][level - 1];
      return {
        kind: 'task', waitSay: true, say: p + ` ${min} dakikan var. Önce birkaç dakika düşün, sonra çiz.${level === 3 ? ' Yalnız kurşun kalem kullan.' : ''}`,
        text: 'Hikâyeyi dinle ve devamını çiz.', stem: `<p class="dprompt hik">${BS.esc(p)}</p>`,
        explain: 'Hikâye resminde olayın nerede geçtiği, kimlerin ne yaptığı ve senin eklediğin hayal ürünü ayrıntılar önemlidir.',
        render: canvasTask({ prompt: p.slice(0, 60) + '…', minutes: min, starter: null, pencil: level === 3, checklist: JURI_CHECK })
      };
    }
  });
  BS.register({
    id: 'cizim-donustur', area: 'resim', group: 'Çizim atölyesi', title: 'Dönüştür', short: 'Bir hayvanı bir eşyaya dönüştür', noExam: true,
    make(level, R) {
      const [a, e, acc] = R.pick(DONUSUM_KAYNAK), h = R.pick(DONUSUM_HEDEF), min = [8, 12, 20][level - 1];
      const p = `${acc} ${h} dönüştür`;
      return {
        kind: 'task', waitSay: true, say: `${p}. Hayvanın özelliklerini kullan: kolları, kulakları, kabuğu ne işe yarayabilir? ${min} dakikan var.`, text: p,
        stem: `<div class="kartlar"><div class="kart"><span>${e}</span><b>${BS.esc(a)}</b></div><div class="kart ok">➜</div><div class="kart"><span>❓</span><b>${BS.esc(HEDEF_AD[h])}</b></div></div>`,
        explain: 'İyi bir dönüşümde hayvanın tanınan parçaları yeni eşyada bir işe yarar.',
        render: canvasTask({ prompt: p, minutes: min, starter: null, checklist: ['Hayvan hâlâ tanınıyor mu?', 'Eşya gerçekten işe yarıyor mu?', 'Ayrıntı ekledim mi?'] })
      };
    }
  });

  BS.galeri = () => { try { return JSON.parse(localStorage.getItem(GAL) || '[]'); } catch (e) { return []; } };
}
