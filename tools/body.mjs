// 体の当たり: 技の間の 足・腰・頭の場所を画面から測り、js/sim/body.js を作る（武器の tools/blades.mjs と同じやり方）
// node tools/body.mjs <出力フォルダ>   （先に python3 -m http.server 8765）
import {page, browser} from './shot.mjs';
import fs from 'node:fs';
page.setDefaultTimeout(580000); await page.setViewportSize({width: 64, height: 64}); await page.waitForTimeout(300);
await page.evaluate(() => { const G = window.__game; G.cfg.slots.forEach(s => s.kind = 'human'); G.cfg.stage = 'summit'; G.quick(); }); await page.waitForFunction(() => window.__game.state);
const r = await page.evaluate(async () => {
  const G = window.__game, T = await import('three'), M = (await import('/js/sim/moves.js')).MOVES, out = {}; window.__still = true; G.tick = () => {}; G.controls.poll = n => new Array(n).fill(0); G.advance(330, false); G.scene().visible = false;
  for (const c of [0, 1]) { const ch = ['astral', 'elfin'][c], O = out[ch] = {};
    const rec = () => { const f = G.state.fighters[c], k = G.view().views[c].k, N = k.nodes; k.root.updateMatrixWorld(true); const W = (n, y = 0) => { const p = N[n].localToWorld(new T.Vector3(0, y, 0)); return [(p.x * 1000 - f.x) * f.face, p.y * 1000 - f.y]; }, a = W('footR'), b = W('footL'), h = W('hips'), d = W('head', .14); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ...h, ...d].map(v => Math.round(v / 10) * 10); };
    for (const id of Object.keys(M[ch])) { const m = M[ch][id]; if (!m.total || id === 'getupatk' || ch === 'astral' && id === 'sspecial') continue; const air = /air$/.test(id), A = G.state.fighters;
      Object.assign(A[1 - c], {st: 'idle', move: '', x: 6000, y: 0, vx: 0, vy: 0, ground: true, plat: -1}); Object.assign(A[c], {st: air ? 'air' : 'idle', move: '', t: 0, x: -1000, y: air ? 9000 : 0, vx: 0, vy: 0, ground: !air, plat: air ? -2 : -1, face: 1, hitlag: 0, hitstun: 0, lag: 0, dk: '', jumps: 1, inv: 0, bt: 0, charge: 0}); G.advance(air ? 6 : 30, true);
      Object.assign(G.state.fighters[c], {st: 'attack', move: id, t: 0, hitIds: [], charge: 0, shot: false, vx: 0, vy: 0}); const L = [], at = new Map(); for (let q = 0; q < m.total + 2; q++) { G.advance(1, true); const f = G.state.fighters[c]; if (f.st !== 'attack' || f.move !== id) break; if (!at.has(f.t)) at.set(f.t, rec()); }
      for (let t = 1; t <= m.total; t += 2) { const v = at.get(t) || at.get(t + 1) || at.get(t - 1); if (!v) break; L.push(v); } O[id] = L; }
    // 倒れている姿
    Object.assign(G.state.fighters[c], {st: 'down', t: 45, move: '', x: -1000, y: 0, vx: 0, vy: 0, ground: true, plat: -1, lag: 0, face: 1}); G.advance(2, true); O.down = [rec()]; Object.assign(G.state.fighters[c], {st: 'idle', t: 0}); G.advance(30, true); }
  return out; });
fs.writeFileSync('/home/claude/many-fates/js/sim/body.js', '// 自動で作ったファイル（tools/body.mjs）。手で直さない。技の間の体の場所 [足x, 足y, 腰x, 腰y, 頭x, 頭y] を 2 コマおきに（1 コマ目から。前が正）\nexport const BODY = {\n' + Object.entries(r).map(([c, O]) => `  ${c}: {\n` + Object.entries(O).map(([k, L]) => `    ${k}: ${JSON.stringify(L)},\n`).join('') + '  },\n').join('') + '};\n');
for (const c in r) for (const k in r[c]) { const L = r[c][k]; console.log(c.padEnd(7), k.padEnd(10), L.length, '頭x', Math.min(...L.map(v => v[4])), Math.max(...L.map(v => v[4])), '頭y', Math.min(...L.map(v => v[5])), Math.max(...L.map(v => v[5])), '腰x', Math.min(...L.map(v => v[2])), Math.max(...L.map(v => v[2])), '腰y', Math.min(...L.map(v => v[3])), Math.max(...L.map(v => v[3]))); }
await browser.close();
