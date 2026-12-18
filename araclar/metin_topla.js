// Uygulamanın konuştuğu bütün metinleri toplar: tür başına çok örnek, sıklıkla.
const fs = require('fs'), vm = require('vm'), path = require('path');
const kok = process.argv[2], N = +(process.argv[3] || 400);
globalThis.window = globalThis; globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { addEventListener() {}, createElement: () => ({ getContext: () => null, style: {} }) };
const html = fs.readFileSync(path.join(kok, 'index.html'), 'utf8');
const betikler = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]).filter(s => !/app\.js|audio\.js|sync\.js|plan\.js/.test(s));
for (const b of betikler) { try { vm.runInThisContext(fs.readFileSync(path.join(kok, b), 'utf8'), { filename: b }); } catch (e) { console.error('YÜKLENEMEDİ', b, e.message); } }
const say = new Map(), tur = {};
const ekle = (t, id, nerede) => { if (!t || typeof t !== 'string') return; t = t.trim(); if (!t) return; const o = say.get(t) || { n: 0, idler: new Set(), nerede }; o.n++; o.idler.add(id); say.set(t, o); };
let hata = 0;
for (const g of BS.reg) {
  const once = say.size; let yeni = [];
  for (let lv = 1; lv <= (g.levels || 1); lv++) {
    for (let i = 0; i < N; i++) {
      let q; try { q = g.make(lv, BS.rng(1000 * lv + i + 7)); } catch (e) { hata++; continue; }
      const s0 = say.size;
      ekle(q.say, g.id, 'say'); ekle(q.explain, g.id, 'explain'); if (q.memory) ekle(q.memory.say, g.id, 'memory');
      if (i >= N - 50) yeni.push(say.size - s0);
    }
  }
  tur[g.id] = { area: g.area, group: g.group, farkli: say.size - once, sonYeni: yeni.reduce((a, b) => a + b, 0) };
}
const liste = [...say].map(([t, o]) => ({ t, n: o.n, idler: [...o.idler], nerede: o.nerede })).sort((a, b) => b.n - a.n);
fs.writeFileSync(process.argv[4], JSON.stringify({ liste, tur }, null, 1));
console.log('tür', BS.reg.length, 'farklı metin', liste.length, 'karakter', liste.reduce((a, b) => a + b.t.length, 0), 'hata', hata);
const doymayan = Object.entries(tur).filter(([, v]) => v.sonYeni > 0).map(([k, v]) => `${k}:${v.farkli}(+${v.sonYeni})`);
console.log('doymayan türler (son 50 örnekte hâlâ yeni metin):', doymayan.length); console.log(doymayan.join(' '));
