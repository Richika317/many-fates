// 振っている間のひじと手首を測る（10の試練 MANABI_3D 16〜17 章の合格の目安: ひじ 165° 以上、上腕と武器のずれは小さく）。node tools/hiji.mjs [キャラ]（先に python3 -m http.server 8765）
import {createRequire} from 'node:module'; const {chromium} = createRequire('/opt/npm-tools/node_modules/')('playwright');
import {MOVES} from '../js/sim/moves.js';
const c = process.argv[2] || 'astral', IDS = ['jab1', 'jab2', 'jab3', 'jab4', 'dash', 'ftilt', 'utilt', 'dtilt', 'fsmash', 'usmash', 'dsmash', 'nair', 'fair', 'bair', 'uair', 'dair', 'sspecial', 'uspecial'].filter(i => MOVES[c][i] && MOVES[c][i].hits.length), AIR = /air$/;
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']});
const p = await b.newPage({viewport: {width: 64, height: 64}}); await p.goto('http://localhost:8765/?manual'); await p.waitForFunction(() => window.__game?.tick);
await p.evaluate(c => { const G = window.__game; G.cfg.chars = [c, 'elfin']; G.cfg.slots[0].kind = G.cfg.slots[1].kind = 'human'; G.quick(); }, c); await p.waitForFunction(() => window.__game.mode === 'count', null, {timeout: 90000});
await p.evaluate(() => { window.__still = true; const g = window.__game; g.controls.poll = n => new Array(n).fill(0); g.advance(270, false); g.scene().visible = false; });
for (const id of IDS) {
  const f0 = MOVES[c][id].hits[0].f0, f1 = Math.max(...MOVES[c][id].hits.map(h => h.f1));
  const r = await p.evaluate(({id, air, a, z1}) => {
    const g = window.__game, z = {vx: 0, vy: 0, st: 'idle', t: 0, ground: true, plat: -1, move: '', hitlag: 0, charge: 0, hitIds: [], dk: '', lag: 0, noUp: false, help: 0, jumps: 1, ff: false};
    let s = structuredClone(g.state); Object.assign(s.fighters[1], z, {x: 5500, y: 0, stocks: 3, dmg: 0}); Object.assign(s.fighters[0], z, {x: 0, y: air ? 8000 : 0, face: 1}, air ? {st: 'air', ground: false, plat: -2} : {}); g.state = s; g.advance(air ? 4 : 30, true);
    s = structuredClone(g.state); Object.assign(s.fighters[0], {st: 'attack', move: id, t: 0, hitIds: [], charge: 0, shot: false, vx: 0, vy: 0, x: 0}); g.state = s; const O = [];
    for (let q = 0; q < 90; q++) { g.advance(1, true); const f = g.state.fighters[0]; if (f.st !== 'attack' || f.t > z1) break; if (f.t < a) continue; const N = g.view().views[0].k.nodes, V = N.weaponR.position.constructor, P = k => N[k].getWorldPosition(new V()), S = P('armR'), E = P('foreR'), H = P('handR'), T = N.weaponR.localToWorld(new V(0, 0, 1)), ang = (x, y) => Math.round(x.angleTo(y) * 180 / Math.PI);
      O.push([f.t, 180 - ang(E.clone().sub(S), H.clone().sub(E)), ang(H.clone().sub(S), T.clone().sub(H))]); }
    return O; }, {id, air: AIR.test(id), a: f0 - 2, z1: f1});
  console.log(id.padEnd(9), 'ひじ', r.map(x => x[0] + ':' + x[1]).join(' '), '| 腕と武器', r.map(x => x[2]).join(' '));
}
await b.close();
