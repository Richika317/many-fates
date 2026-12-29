// 動作確認用: 操作や状態を与えて、体の動きを 1 段ずつ並べて撮る。node tools/act.mjs <出力> <キャラ> <場面,...>
import {page, browser, errors, adv} from './shot.mjs';
import fs from 'node:fs';
const [, , out, char, list] = process.argv; await page.setViewportSize({width: 420, height: 420});
await page.evaluate(c => { const G = window.__game; G.cfg.chars = [c, 'elfin']; G.cfg.slots[0].kind = G.cfg.slots[1].kind = 'human'; G.quick(); }, char);
await page.waitForFunction(() => window.__game.state !== null, null, {timeout: 120000}); await adv(320);
await page.evaluate(() => { document.querySelector('.hud').style.display = 'none'; window.__game.controls.poll = n => { const o = new Array(n).fill(0); o[0] = window.__p1 || 0; o[1] = window.__p2 || 0; return o; }; });
const L = 1, R = 2, U = 4, D = 8, A = 16, J = 64, S = 128, shots = [];
// set: 始めの状態、inp: [[コマ, 入力], …]、n: 枚数、e: 何コマおき、cam: カメラが追うか
const fly = {st: 'tumble', y: 1800, vx: 60, vy: -120, ground: false, plat: -2, hitstun: 40, dmg: 600};
const SC = {
  rollF: {inp: [[0, S], [4, S | R], [6, 0]], from: 4, n: 14, e: 2.4}, rollB: {inp: [[0, S], [4, S | L], [6, 0]], from: 4, n: 14, e: 2.4}, spot: {inp: [[0, S], [4, S | D], [6, 0]], from: 4, n: 14, e: 2},
  airN: {set: {st: 'air', y: 2600, vy: 60, ground: false, plat: -2}, inp: [[0, S], [2, 0]], n: 14, e: 3}, airF: {set: {st: 'air', y: 1900, vy: 60, ground: false, plat: -2}, inp: [[0, S | R], [2, 0]], n: 14, e: 3}, airU: {set: {st: 'air', y: 900, vy: 60, ground: false, plat: -2}, inp: [[0, S | U | L], [2, 0]], n: 14, e: 3},
  down: {set: fly, inp: [], from: 4, n: 14, e: 3}, downO: {set: {...fly, vx: -60}, inp: [], from: 4, n: 14, e: 3},
  riseS: {set: {st: 'down', t: 30, ground: true}, inp: [[3, U], [6, 0]], n: 14, e: 2.6}, riseF: {set: {st: 'down', t: 30, ground: true}, inp: [[3, R], [6, 0]], n: 14, e: 3}, riseB: {set: {st: 'down', t: 30, ground: true}, inp: [[3, L], [6, 0]], n: 14, e: 3}, riseA: {set: {st: 'down', t: 30, ground: true}, inp: [[3, A], [6, 0]], n: 14, e: 3.6},
  techS: {set: fly, inp: [[2, S], [5, 0]], from: 4, n: 14, e: 2.6}, techF: {set: fly, inp: [[2, S | R], [30, 0]], from: 4, n: 14, e: 3.4}, techB: {set: fly, inp: [[2, S | L], [30, 0]], from: 4, n: 14, e: 3.4},
  ledge: {set: {st: 'ledge', t: 0, x: -7350, y: -1650, ground: false, plat: -2, face: 1}, inp: [[26, U], [28, 0]], from: 20, n: 14, e: 3}, ledgeR: {set: {st: 'ledge', t: 0, x: -7350, y: -1650, ground: false, plat: -2, face: 1}, inp: [[26, S], [28, 0]], from: 24, n: 14, e: 3.6}, 
  aN: {inp: [[0, 32], [2, 0]], n: 14, e: 2.2, foe: 3000, wide: 2.2}, aS: {inp: [[0, 32 | R], [2, 0]], from: 4, n: 28, e: 3.2, foe: 1700, wide: 2.0}, aSmiss: {inp: [[0, 32 | R], [2, 0]], from: 4, n: 14, e: 3.4, wide: 1.5}, aSgrd: {inp: [[0, 32 | R], [2, 0]], from: 4, n: 14, e: 3.4, foe: 1700, guard: 1, wide: 1.6}, aU: {inp: [[0, 32 | U], [2, 0]], from: 4, n: 28, e: 2.8, foe: 700, wide: 2.0}, aD: {inp: [[0, 32 | D], [2, 0]], from: 2, n: 14, e: 3.2, foe: 2400, wide: 1.8}, aDr: {inp: [[0, 32 | D], [2, 0]], from: 2, n: 14, e: 2, shot: 1, wide: 1.8},
  eN: {inp: [[0, 32], [2, 0]], n: 14, e: 2.4, foe: 3000, wide: 2.2}, eNc: {inp: [[0, 32], [70, 0]], from: 10, n: 14, e: 6.5, foe: 3000, wide: 2.2}, eS: {inp: [[0, 32 | R], [2, 0]], from: 2, n: 14, e: 2.2, foe: 2000, wide: 2.2}, eSc: {inp: [[0, 32 | R], [71, 0]], from: 14, n: 14, e: 5.4, foe: 4300, wide: 3}, eD: {inp: [[0, 32 | D], [2, 0]], from: 2, n: 14, e: 2.6, foe: 3000, wide: 2.2}, eT: {inp: [[0, 32 | D], [82, 0]], from: 60, n: 28, e: 4.2, foe: 2400, wide: 2.8}, eF: {inp: [], frz: 1, foe: 1200, n: 14, e: 7.5, wide: 1.6},
  idle: {inp: [], n: 14, e: 10}, walk: {inp: [[0, R]], walk: true, from: 20, n: 14, e: 3}, run: {inp: [[0, 8192 | R]], n: 14, e: 3}, skid: {inp: [[0, 8192 | R], [26, 0]], from: 22, n: 14, e: 2}, turn: {inp: [[0, 8192 | R], [26, 8192 | L]], from: 22, n: 14, e: 2}, crouch: {inp: [[0, D], [26, 0]], n: 14, e: 3},
  jump: {inp: [[0, J], [12, 0]], n: 14, e: 4}, short: {inp: [[0, J], [2, 0]], n: 14, e: 3}, djump: {inp: [[0, J], [12, 0], [20, J], [30, 0]], from: 18, n: 14, e: 3}, tumble: {set: {...fly, y: 3000, vy: 200, vx: 100}, inp: [], n: 14, e: 2}, stun: {set: {st: 'stun', t: 0, lag: 200}, inp: [], n: 14, e: 8}, land: {set: {st: 'air', y: 1200, vy: -200, ground: false, plat: -2}, inp: [], n: 14, e: 2},
};
for (const id of list.split(',')) {
  const c = SC[id]; await page.evaluate(() => { window.__p1 = 0; }); await adv(60, true);
  await page.evaluate(({set, walk}) => { const g = window.__game, s = g.state; s.projs = []; const base = {vx: 0, vy: 0, hitlag: 0, hitstun: 0, lag: 0, inv: 0, dmg: 0, sh: 5000, partner: -1, move: '', t: 0, dk: '', stale: 0, staleT: 0, tkL: 0, tkT: 0, airDodged: false, jumps: 1, lgT: 0, bt: 0};
    Object.assign(s.fighters[1], base, {x: 6400, y: 0, st: 'idle', ground: true, face: -1}); Object.assign(s.fighters[0], base, {x: 0, y: 0, face: 1, ground: true, plat: -1, st: 'idle'}); g.state = s; }, c);
  await adv(20, true); await page.evaluate(({foe, guard, shot, frz}) => { const g = window.__game, s = g.state; window.__p2 = guard ? 128 : 0; if (foe) Object.assign(s.fighters[1], {x: foe, face: -1, dmg: 300}); if (shot) s.projs.push({id: 900, owner: 1, kind: 'fire', x: 3000, y: 1000, dir: -1, t: 0, hit: [], pw: 1000}); if (frz) Object.assign(s.fighters[1], {st: 'frozen', t: 0, lag: 90}); g.state = s; }, c); if (c.guard) await adv(8, true); if (c.set) { await page.evaluate(({set}) => { const g = window.__game, s = g.state; Object.assign(s.fighters[0], set); g.state = s; }, c); if (c.set.st === 'down') await adv(1, true); }
  let q = 0, t = 0; const row = [], marks = Array.from({length: c.n}, (_, i) => Math.round((c.from || 0) + i * c.e)), end = marks[marks.length - 1];
  for (; t <= end; t++) { while (q < c.inp.length && c.inp[q][0] <= t) { await page.evaluate(v => { window.__p1 = v; }, c.inp[q][1]); q++; }
    await page.evaluate(w => { const f = window.__game.state.fighters[0]; window.__game.cam = w ? {x: Math.max(.2, f.x / 1000 * .5) + w * .55, y: Math.max(.9, f.y / 1000 * .6 + .9), d: 3 + w * 1.9} : {x: f.x / 1000, y: Math.max(.6, f.y / 1000 + .8), d: 5}; }, c.wide || 0); await adv(1, true);
    if (marks.includes(t)) { const st = await page.evaluate(() => { const f = window.__game.state.fighters[0]; return f.st + ' ' + f.t; }); row.push({b: (await page.screenshot()).toString('base64'), st}); } }
  shots.push({name: id, row: row.map(r => r.b), st: row.map(r => r.st)});
}
fs.writeFileSync(out + '.json', JSON.stringify(shots)); console.log('errors', errors.filter(e => !/404/.test(e)).slice(0, 4)); await browser.close();
