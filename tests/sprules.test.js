// 原作の決まり: 踏み台ジャンプ、画面外のダメージ、星になる撃墜
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step, SCREEN, STAR_WAIT, suddenDeath} from '../js/sim/match.js';
import {CHARS} from '../js/sim/chars.js';
import {STAGES} from '../js/sim/stage.js';
import {JUMP} from '../js/sim/input.js';
const mk = (a, b = {}, o = {}) => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}], ...o}); Object.assign(s.fighters[0], a); Object.assign(s.fighters[1], {x: 0, face: -1}, b); return s; };
const AIR = {ground: false, plat: -2, st: 'air'}, top = CHARS.elfin.height;
test('踏み台ジャンプ: 頭の上でジャンプすると、空中ジャンプを使わずに跳び、地上の相手は固まる', () => {
  const s = step(mk({x: 100, y: top + 80, vy: -40, jumps: 1, ...AIR}), [JUMP, 0]), [a, v] = s.fighters; assert.ok(s.events.some(e => e.k === 'stomp')); assert.ok(a.vy > 120); assert.equal(a.jumps, 1); assert.equal(v.st, 'hitstun'); assert.equal(v.dmg, 0); assert.ok(v.hitstun > 15 && v.ground);
});
test('踏み台ジャンプ: 空中の相手は下へ落ちる。離れていれば、ふつうの空中ジャンプになる', () => {
  const s = step(mk({x: 100, y: 5000 + top + 80, vy: -40, ...AIR}, {y: 5000, vy: 0, ...AIR}), [JUMP, 0]); assert.equal(s.fighters[1].st, 'tumble'); assert.ok(s.fighters[1].vy < 0);
  const t = step(mk({x: 1500, y: top + 80, vy: -40, jumps: 1, ...AIR}), [JUMP, 0]); assert.equal(t.fighters[0].jumps, 0); assert.equal(t.fighters[1].st, 'idle');
});
test('画面の外にいると 1 秒ごとに 1％（1on1 は 1.2％）。150％ で止まる', () => {
  const go = (d, duel) => { let s = mk({x: 0}, {dmg: d}, {duel}); for (let i = 0; i < 60; i++) { Object.assign(s.fighters[1], {x: SCREEN.x + 800, y: 4000, vx: 0, vy: 0, ...AIR}); s = step(s, [0, 0]); } return s.fighters[1].dmg - d; };
  assert.equal(go(500, false), 10); assert.equal(go(500, true), 12); assert.equal(go(1500, true), 0);
});
test('上へ飛ばされた撃墜は、星になることがある（復活は約 2 秒後）。最後の 1 ストックは必ずその場で決着', () => {
  const up = {y: STAGES.summit.blast.y1 + 50, vy: 100, ground: false, plat: -2, st: 'tumble', hitstun: 50}; let star = 0, side = 0;
  for (let k = 0; k < 9; k++) { let s = mk({x: 4000}, {...up}); s.frame = k; s = step(s, [0, 0]); const f = s.fighters[1]; assert.equal(f.st, 'dead'); assert.equal(f.stocks, 2); if (f.star) { star++; let n = 0; while (s.fighters[1].st === 'dead' && n < 300) { s = step(s, [0, 0]); n++; } assert.equal(n, STAR_WAIT); } else side++; }
  assert.ok(star === 6 && side === 3, `${star} ${side}`);
  for (let k = 0; k < 3; k++) { let s = mk({x: 4000}, {...up, stocks: 1}); s.frame = k; s = step(s, [0, 0]); assert.equal(s.fighters[1].star, 0); assert.ok(s.over); }
});
test('サドンデス: 同点の人だけが 1 ストック・300％ で始まる。決着がついていれば無い', () => {
  const s = createMatch({stage: 'altar', stocks: 3, players: ['astral', 'elfin', 'astral'].map(char => ({char}))}); s.fighters[2].stocks = 1; s.timer = 1; const t = step(s, [0, 0, 0]); assert.equal(t.res.type, 'draw');
  const n = suddenDeath(t); assert.deepEqual(n.fighters.map(f => [f.stocks, f.dmg]), [[1, 3000], [1, 3000], [0, 0]]); assert.equal(step(n, [0, 0, 0]).over, false);
  const out = {x: 90000, ground: false, plat: -2, st: 'air'}; let u = mk({...out}, {...out}); for (const f of u.fighters) f.stocks = 1; u = step(u, [0, 0]); assert.equal(u.res.type, 'draw'); assert.equal(suddenDeath(u).fighters.length, 2);
  const w = mk({}, {dmg: 500}); w.timer = 1; const e = step(w, [0, 0]); assert.equal(e.res.type, 'win'); assert.equal(suddenDeath(e), null);
});
import {land, pokes} from '../js/sim/combat.js';
import {SHIELD, RIGHT, ATTACK} from '../js/sim/input.js';
test('ガード漏れ: 盾が満タンなら足元も守れる。小さくなると、はみ出た足に当たる', () => {
  const v = {char: 'astral', x: 0, y: 0, st: 'shield', sh: 5000, gx: 0, gy: 0}; assert.equal(pokes(v, -250, 60, 40), false); v.sh = 900; assert.equal(pokes(v, -250, 60, 40), true); assert.equal(pokes(v, -250, 850, 40), false); assert.equal(pokes({...v, st: 'idle'}, 0, 0, 0), false);
});
test('吹っ飛びのあと何もしないと、転がったまま落ちてダウンする。スティックを入れると立て直す', () => {
  const go = inp => { let s = mk({x: 5000}, {x: 0, y: 5000, vy: 0, ground: false, plat: -2, st: 'tumble', hitstun: 4}); for (let i = 0; i < 200; i++) { s = step(s, [0, i > 8 && i < 12 ? inp : 0]); const f = s.fighters[1]; if (f.ground) return f.st; } return ''; };
  assert.equal(go(0), 'down'); assert.equal(go(RIGHT), 'land');
});
test('ダウン連: 倒れている相手に弱い攻撃を当てると倒れたまま固まる。3 回まで。強い攻撃なら飛ぶ', () => {
  const s = mk({x: -900}), v = s.fighters[1], hit = h => { v.hitlag = 0; land(s, s.fighters[0], v, h, 1000, 1, v.x, v.y + 200); }, weak = {dmg: 20, angle: 361, kb: 18, kbg: 15}; Object.assign(v, {st: 'down', t: 30});
  for (let i = 1; i <= 3; i++) { hit(weak); assert.equal(v.st, 'down'); assert.equal(v.lk, i); assert.equal(v.t, 0); assert.ok(v.ground); } hit(weak); assert.equal(v.st, 'hitstun');
  Object.assign(v, {st: 'down', lk: 0, ground: true, plat: -1, dmg: 800}); hit({dmg: 150, angle: 45, kb: 60, kbg: 80}); assert.equal(v.st, 'tumble');
});
test('つかんでいる人が横から攻撃されたら、つかまれた人は必ず解放される（どちらの番号がつかんでいても）', () => {
  for (const [A, V] of [[0, 1], [1, 0]]) for (const mode of ['hold', 'throw']) for (const how of ['hit', 'frozen']) {
    let s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}, {char: 'astral'}]}); const a = s.fighters[A], v = s.fighters[V];
    Object.assign(a, {x: 0, face: 1, st: mode, dk: mode === 'throw' ? 'tb' : '', lag: mode === 'throw' ? 40 : 200, t: 1, partner: V}); Object.assign(v, {x: 500, face: -1, st: 'held', partner: A}); s.fighters[2].x = -900; s = step(s, [0, 0, 0]);
    if (how === 'hit') land(s, s.fighters[2], s.fighters[A], {dmg: 100, angle: 45, kb: 40, kbg: 60}, 1000, 1, 0, 900); else Object.assign(s.fighters[A], {st: 'frozen', lag: 60, t: 0});
    for (let i = 0; i < 30; i++) s = step(s, [0, 0, 0]); assert.notEqual(s.fighters[V].st, 'held', `${A} ${mode} ${how}`); assert.equal(s.fighters[V].partner, -1); assert.equal(s.fighters[A].partner, -1);
  }
});
test('起き上がり攻撃は、前にも後ろにも当たり、それぞれ外側へ飛ばす', () => {
  for (const c of ['astral', 'elfin']) for (const x of [-1000, 1000]) {
    let s = createMatch({stage: 'summit', stocks: 3, players: [{char: c}, {char: 'elfin'}]}); Object.assign(s.fighters[0], {x: 0, face: 1, st: 'attack', move: 'downatk', t: 0}); Object.assign(s.fighters[1], {x, dmg: 300});
    for (let i = 0; i < 45; i++) s = step(s, [0, 0]); assert.ok(s.fighters[1].dmg > 300, c + x); assert.ok(Math.abs(s.fighters[1].x) > 1300 && Math.sign(s.fighters[1].x) === Math.sign(x), c + x + ' → ' + s.fighters[1].x); }
});
