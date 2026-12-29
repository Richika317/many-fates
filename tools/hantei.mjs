// 判定と武器のずれのチェック: 攻撃判定が出ているフレームごとに、武器（刃・杖）が判定の円の中を通っているかを測る
// node tools/hantei.mjs <出力フォルダ>   （先に python3 -m http.server 8765）
import {page, browser, adv} from './shot.mjs';
const only = process.argv[3];
await page.evaluate(() => { const c = window.__game.cfg; c.count = 2; c.chars = ['astral', 'elfin']; for (const s of c.slots) s.kind = 'human'; window.__game.quick(); });
await page.waitForFunction(() => window.__game.state !== null, null, {timeout: 120000}); await adv(320);
const rows = await page.evaluate(async only => {
  const {MOVES, PROJ} = await import('./js/sim/moves.js'), G = window.__game, {views} = G.view(), V = views[0].g.position.constructor, out = [];
  G.controls.poll = n => new Array(n).fill(0);
  for (const slot of [0, 1]) for (const id in MOVES[G.state.fighters[slot].char]) {
    const v = views[slot], ch = G.state.fighters[slot].char, m0 = MOVES[ch][id], pj = m0.shoot && PROJ[m0.shoot.kind], m = pj && pj.kind !== 'wall' && m0.shoot.kind !== 'wall' ? {...m0, hits: [{f0: m0.shoot.f, f1: m0.shoot.f, x: pj.off, y: pj.y, r: pj.r}]} : m0; if (!m.hits.length || (only && !only.split(',').includes(id))) continue;
    const air = /air|uspecial/.test(id), put = o => { const s = G.state; Object.assign(s.fighters[1 - slot], {x: 6000, y: 1900, plat: 1, ground: true, st: 'idle', move: '', vx: 0}); Object.assign(s.fighters[slot], {x: -1000, y: air ? 3000 : 0, vx: 0, vy: air ? 60 : 0, ground: !air, plat: air ? -2 : -1, face: 1, hitlag: 0, hitstun: 0, inv: 0, noUp: false, bt: 0}, o); G.state = s; };
    put({st: air ? 'air' : 'idle', move: '', t: 0}); for (let i = 0; i < 24; i++) { put({st: air ? 'air' : 'idle', move: ''}); G.step1(); v.sync(G.state.fighters[slot], 1 / 60); }
    put({st: 'attack', move: id, t: 0, hitIds: [], charge: 0, shot: false}); v.sync(G.state.fighters[slot], 1 / 60);
    const per = m.hits.map(() => []);
    for (let i = 0; i < m.total + 2; i++) {
      G.step1(); const f = G.state.fighters[slot]; if (f.st !== 'attack') break; v.sync(f, 1 / 60);
      const w = v.k.nodes.weaponR, a = w.localToWorld(new V(0, 0, 0)), b = w.localToWorld(new V(0, -.03, 1.12)), pt = p => [p.x - f.x / 1000, p.y - f.y / 1000];
      const [ax, ay] = pt(a), [bx, by] = pt(b);
      m.hits.forEach((h, k) => { if (f.t < h.f0 || f.t > h.f1) return; const cx = h.x / 1000, cy = h.y / 1000, dx = bx - ax, dy = by - ay, u = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / (dx * dx + dy * dy || 1))); per[k].push([Math.hypot(ax + dx * u - cx, ay + dy * u - cy) / (h.r / 1000), bx, by]); });
    }
    m.hits.forEach((h, k) => { const p = per[k]; if (!p.length) return; const d = p.map(q => q[0]); out.push({ch, id: id + (m.hits.length > 1 ? '#' + k : ''), box: `${h.x},${h.y} r${h.r}`, best: Math.min(...d), avg: d.reduce((a, b) => a + b) / d.length, tips: p.map(q => q[1].toFixed(1) + ',' + q[2].toFixed(1)).join(' ')}); });
  }
  return out;
}, only);
console.log('判定の円の中心から武器までの距離 ÷ 円の半径（1 より小さければ円の中を通っている）');
for (const r of rows) console.log((r.best < .6 && r.avg < 1 ? 'OK ' : 'NG ') + r.ch.padEnd(7) + r.id.padEnd(12) + r.box.padEnd(20) + ` いちばん近い ${r.best.toFixed(2)} 平均 ${r.avg.toFixed(2)}  先端 ${r.tips}`);
console.log('NG', rows.filter(r => !(r.best < .6 && r.avg < 1)).length, '/', rows.length); await browser.close();
