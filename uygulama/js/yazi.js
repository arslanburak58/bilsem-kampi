/* Okumayı yeni öğrenen çocuk için yazı: sesli okunurken kelime kelime parlar, önemli kelimeler vurgulanır,
   başa ne yapılacağını gösteren küçük resimler (👂 dinle, 🎤 söyle…) eklenir. Her kelimeye dokununca okunur.
   Vurgu işaretleri: "tırnak içi" ya da *yıldız arası* → güçlü vurgu (ayrı ve yavaş okunur, renkli kutu).
   Anahtar kelimeler (farklı, aynı, olmayan, en ince…) → hafif vurgu (yalnız görsel). */
window.BS = window.BS || {};
BS.yazi = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tr = s => s.toLocaleLowerCase('tr');

  // Hafif vurgu alacak kavramlar (soru metninde). Uzun olanlar önce denenir.
  const ANAHTAR = ['aynısı olmayan', 'en ince', 'en kalın', 'en yüksek', 'en alçak', 'en uzun', 'en kısa', 'en büyük', 'en küçük',
    'daha ince', 'daha kalın', 'daha hızlı', 'daha yavaş', 'farklı', 'farklıdır', 'aynı', 'aynısı', 'aynısını', 'olmayan', 'değil',
    'ince', 'kalın', 'hızlı', 'yavaş', 'gür', 'hafif', 'yukarı', 'aşağı', 'eksik', 'fazla', 'kaç', 'kaç tane', 'değişen', 'değişti',
    'önce', 'sonra', 'ilk', 'sağ', 'sol', 'ayna', 'döndür', 'katla'];

  // Yönerge resimleri: metinde geçen fiile göre
  const IKON = [
    [/(?<!\p{L})(dinle|duyacaks|dinleyeceks|duy(?!\p{L})|duyduğ|çal(acak|ınacak|ar|dı|ındı|an|ınan)(?!\p{L}))/iu, '👂', 'dinle'],
    [/söyle|şarkı/iu, '🎤', 'söyle'],
    [/(?<!\p{L})(vur|alkış|davul)/iu, '🥁', 'vur'],
    [/(?<!\p{L})(çiz|boya)|resmini/iu, '✏️', 'çiz'],
    [/hatırla|aklında tut|ezberle|iyi bak/iu, '🧠', 'hatırla'],
    [/(?<!\p{L})(say|kaç)(?!\p{L})/iu, '🔢', 'say'],
    [/dokun|(?<!\p{L})seç|(?<!\p{L})bul(?!\p{L})|hangisi|hangi(?!\p{L})/iu, '👆', 'seç'],
  ];

  /** Metni parçalara böler: [{t, v}] — v: 2 güçlü vurgu, 0 düz. Cümleler ayrı parça olur. */
  function parcala(metin) {
    const out = [];
    const cumle = s => s.split(/(?<=[.!?…])\s+/).map(x => x.trim()).filter(Boolean).forEach(t => out.push({ t, v: 0 }));
    const re = /"([^"]+)"|“([^”]+)”|\*([^*]+)\*/g;
    let son = 0, m;
    while ((m = re.exec(metin))) {
      if (m.index > son) cumle(metin.slice(son, m.index));
      out.push({ t: (m[1] || m[2] || m[3]).trim(), v: 2 });
      son = re.lastIndex;
    }
    if (son < metin.length) cumle(metin.slice(son));
    return out;
  }

  /** Bir kelime dizisinde anahtar kavramların hangi kelimelerde olduğunu bulur. */
  function anahtarlar(kel) {
    const isa = new Array(kel.length).fill(false);
    const temiz = kel.map(k => tr(k).replace(/[^a-zçğıöşü0-9]/g, ''));
    const kal = ANAHTAR.map(a => a.split(' ')).sort((a, b) => b.length - a.length);
    for (let i = 0; i < kel.length; i++) {
      for (const a of kal) {
        // son sözcük ek alabilir (farklı → farklıdır, olmayan → olmayanı); öncekiler birebir
        if (a.every((p, j) => temiz[i + j] != null && (j === a.length - 1 ? temiz[i + j].startsWith(p) : temiz[i + j] === p))) { for (let j = 0; j < a.length; j++) isa[i + j] = true; break; }
      }
    }
    return isa;
  }

  /** Metni kelime kelime (data-w) HTML'e çevirir. opt.anahtar: kavram vurgusu, opt.ikon: yönerge resimleri */
  function html(metin, opt = {}) {
    const parca = parcala(metin || '');
    let w = 0;
    const govde = parca.map(p => {
      const kel = p.t.split(/\s+/).filter(Boolean);
      const isa = p.v ? kel.map(() => false) : opt.anahtar ? anahtarlar(kel) : kel.map(() => false);
      const ic = kel.map((k, i) => `<span class="k${isa[i] ? ' anahtar' : ''}" data-w="${w++}">${esc(k)}</span>`).join(' ');
      return p.v ? `<mark class="vurgu">${ic}</mark>` : ic;
    }).join(' ');
    let ik = '';
    if (opt.ikon) {
      const bul = IKON.map(([re, e, ad]) => { const m = re.exec(metin || ''); return m ? [m.index, e, ad] : null; }).filter(Boolean).sort((a, b) => a[0] - b[0]).slice(0, 3);
      if (bul.length) ik = `<span class="ikonlar" aria-hidden="true">${bul.map(b => `<i title="${b[2]}">${b[1]}</i>`).join('')}</span>`;
    }
    return ik + govde;
  }

  /** Öğeye metni yazar (kelime kelime), okuma sırasında parlatma için hazırlar. */
  function goster(el, metin, opt = {}) {
    if (!el) return;
    metin = metin || '';
    el.innerHTML = html(metin, opt);
    el.dataset.yazi = metin;
    el.classList.add('yazi');
  }

  // Herhangi bir kelimeye dokununca o kelime (ya da vurgulu kutu) okunur
  document.addEventListener('click', e => {
    const k = e.target.closest('.yazi .k');
    if (!k || !BS.audio) return;
    const kutu = k.closest('mark.vurgu');
    const metin = kutu ? kutu.textContent : k.textContent.replace(/[.,!?;:…]+$/, '');
    BS.audio.hush();
    k.classList.add('simdi'); setTimeout(() => k.classList.remove('simdi'), 700);
    BS.audio.say(metin, { tek: true });
  });

  return { parcala, html, goster, temizle: s => String(s || '').replace(/[*"“”]/g, '') };
})();
