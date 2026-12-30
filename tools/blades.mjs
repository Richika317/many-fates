// 当たり判定の素: 画面に出ている武器の [手もと, 先] を 1 コマずつ測って js/sim/blades.js に書き出す。
// 技の動き・発生を変えたら、必ずこれをやり直す: node tools/blades.mjs（先に python3 -m http.server 8765）
import {createRequire} from 'node:module'; import fs from 'node:fs'; const {chromium} = createRequire('/opt/npm-tools/node_modules/')('playwright');
import {MOVES} from '../js/sim/moves.js';
const IDS = {astral: ['jab1', 'jab2', 'jab3', 'jab4', 'dash', 'ftilt', 'utilt', 'dtilt', 'getupatk', 'downatk', 'fsmash', 'usmash', 'dsmash', 'nair', 'fair', 'bair', 'uair', 'dair', 'uspecial'], elfin: ['dash', 'ftilt', 'utilt', 'dtilt', 'getupatk', 'downatk', 'nair', 'fair', 'bair', 'uair', 'dair']};
const AIR = new Set(['nair', 'fair', 'bair', 'uair', 'dair']), out = {}, dry = process.argv[2] === 'check';
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']});
for (const c of ['astral', 'elfin']) {
  const p = await b.newPage({viewport: {width: 64, height: 64}}); await p.goto('http://localhost:8765/?manual'); await p.waitForFunction(() => window.__game?.tick);
  await p.evaluate(c => { const G = window.__game; G.cfg.chars = [c, 'elfin']; G.cfg.slots[0].kind = G.cfg.slots[1].kind = 'human'; G.quick(); }, c); await p.waitForFunction(() => window.__game.mode === 'count', null, {timeout: 90000});
  await p.evaluate(() => { window.__still = true; const g = window.__game; g.controls.poll = n => new Array(n).fill(0); g.advance(270, false); g.scene().visible = false; });
  out[c] = {};
  for (const id of IDS[c]) {
    const hs = MOVES[c][id].hits.filter(h => !h.free), f0 = Math.min(...hs.map(h => h.f0)) - 1, f1 = Math.max(...hs.map(h => h.f1));
    const s = await p.evaluate(({id, air, f0, f1}) => {
      const g = window.__game, z = {vx: 0, vy: 0, st: 'idle', t: 0, ground: true, plat: -1, move: '', hitlag: 0, charge: 0, hitIds: [], dk: '', lag: 0, noUp: false, jumps: 1, ff: false};
      let s = structuredClone(g.state); Object.assign(s.fighters[1], z, {x: 5500, y: 0, stocks: 3, dmg: 0}); Object.assign(s.fighters[0], z, {x: 0, y: air ? 8000 : 0, face: 1}, air ? {st: 'air', ground: false, plat: -2} : {}); g.state = s; g.advance(air ? 4 : 30, true);
      s = structuredClone(g.state); Object.assign(s.fighters[0], {st: 'attack', move: id, t: 0, hitIds: [], charge: 0, shot: false, vx: 0, vy: 0, x: 0}); g.state = s; const O = []; let why = '';
      for (let q = 0; q < 90; q++) { g.advance(1, true); const f = g.state.fighters[0]; if (f.st !== 'attack' || f.t > f1) break; if (f.t < f0) continue; const w = g.view().views[0].k.nodes.weaponR, V = w.position.constructor, a = w.localToWorld(new V(0, 0, 0)), e = w.localToWorld(new V(0, -.03, 1.12)); O.push([f.t, Math.round((a.x * 1000 - f.x) * f.face), Math.round(a.y * 1000 - f.y), Math.round((e.x * 1000 - f.x) * f.face), Math.round(e.y * 1000 - f.y)]); }
      return O; }, {id, air: AIR.has(id), f0, f1});
    const S = []; for (let t = f0; t <= f1; t++) { const r = s.find(x => x[0] === t) || s.filter(x => x[0] < t).pop() || s[0]; if (!r) { throw new Error('測れない ' + c + '.' + id); } S.push(r.slice(1)); } out[c][id] = {f0, s: S};
  }
  await p.close();
}
await b.close();
const js = '// 自動で作ったファイル（tools/blades.mjs）。手で直さない。技ごとの、武器の [手もとの前, 上, 先の前, 上]。f0 コマ目から 1 コマずつ\nexport const BLADES = {\n' + Object.entries(out).map(([c, M]) => `  ${c}: {\n` + Object.entries(M).map(([k, v]) => `    ${k}: ${JSON.stringify(v).replace(/"/g, '')},\n`).join('') + '  },\n').join('') + '};\n';
if (dry) console.log(js); else fs.writeFileSync(new URL('../js/sim/blades.js', import.meta.url), js);
