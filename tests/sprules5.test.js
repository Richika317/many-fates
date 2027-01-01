import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, UP, DOWN, ATTACK, SPECIAL, JUMP, SHIELD, GRAB, RUN, C_RIGHT, C_UP} from '../js/sim/input.js';
import {CHARS} from '../js/sim/chars.js';
import {createMatch, step} from '../js/sim/match.js';
import {spawn, run, altar} from './helpers.js';
const CH = ['astral', 'elfin'];
// 大ジャンプが落ち始めるコマ（跳ぶ入力から）
const peak = c => { const f = spawn(c); let n = 0; run(f, 1, JUMP); while (f.ground || f.vy >= 0) { run(f, 1, JUMP); n++; } return n; };
test('急降下: 頂点の 3F 前から下を入れて押し続ければ、落ち始めに急降下になる。早すぎると出ない', () => {
  for (const c of CH) { const n = peak(c), t = (d, len = 99) => { const f = spawn(c); run(f, 1, JUMP); let ff = false; for (let i = 1; i < n + 8; i++) { run(f, 1, i >= n + d && i < n + d + len ? DOWN : JUMP); ff ||= f.ff; } return ff; };
    for (const d of [-3, -2, -1, 0, 1, 4]) assert.equal(t(d), true, c + ' ' + d); for (const d of [-8, -12]) assert.equal(t(d), false, c + ' ' + d); assert.equal(t(-3, 2), false, '落ちる前に離したら出ない'); }
});
test('急降下: 空中攻撃を当てて止まっている間に下を入れても、動き出したら急降下になる', () => {
  let s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); Object.assign(s.fighters[0], {x: 0, y: 1200, vy: -40, ground: false, plat: -2, st: 'air', face: 1}); Object.assign(s.fighters[1], {x: 700, dmg: 300});
  s = step(s, [ATTACK, 0]); let n = 0; while (s.fighters[0].hitlag === 0 && n++ < 30) s = step(s, [0, 0]); assert.ok(s.fighters[0].hitlag > 2); while (s.fighters[0].hitlag > 0) s = step(s, [DOWN, 0]); s = step(s, [DOWN, 0]); assert.equal(s.fighters[0].ff, true);
});
test('急降下: 床を降りただけ・空中の下必殺技では、勝手に急降下しない', () => {
  const p = altar.platforms[0], f = spawn('astral', (p.x0 + p.x1) >> 1, p.y); f.plat = 0; run(f, 12, DOWN); assert.equal(f.ground, false); assert.equal(f.ff, false);
  const g = spawn('elfin'); Object.assign(g, {y: 6000, vy: -50, ground: false, plat: -2, st: 'air'}); run(g, 6, DOWN | SPECIAL); assert.equal(g.move, 'dspecial'); assert.equal(g.ff, false);
});
test('ジャンプを押したまま空中攻撃をしても、勝手に空中ジャンプは出ない。攻撃中に押し直せば出る', () => {
  for (const c of CH) for (const b of [ATTACK, C_RIGHT, C_UP]) {
    const f = spawn(c); run(f, 8, JUMP); run(f, 1, JUMP | b); while (!f.ground) { run(f, 1, JUMP); assert.equal(f.jumps, 1, c); }
    const g = spawn(c); Object.assign(g, {y: 20000, ground: false, plat: -2, st: 'air'}); run(g, 1, b); assert.equal(g.st, 'attack'); let n = 0; while (g.jumps === 1 && n++ < 90) run(g, 1, n > 5 ? JUMP : 0); assert.equal(g.jumps, 0, '押し直して押し続けた');
  }
});
test('跳ぶボタンの直後（踏み切り中）に攻撃を押すと、押し続けていても小ジャンプ攻撃になる', () => {
  for (const c of CH) for (const at of [1, 2]) for (const [b, id] of [[ATTACK, 'nair'], [RIGHT | ATTACK, 'fair'], [C_RIGHT, 'fair']]) {
    const f = spawn(c); let top = 0, vy = 0, mv = ''; for (let i = 0; i < 40; i++) { const g0 = f.ground; run(f, 1, JUMP | (i >= at ? b : 0)); if (g0 && !f.ground) vy = f.vy; if (f.st === 'attack' && !mv) mv = f.move; top = Math.max(top, f.y); }
    assert.equal(mv, id); assert.equal(vy, CHARS[c].shortV - CHARS[c].gravity); assert.equal(f.jumps, 1);
  }
});
// つかみの空振り（隙の長い動き）の途中から hold を押し、動けるようになるまで押し続ける。early: 終わりの何コマ前に押したか、keep: 何コマ押したか
const after = (hold, early, keep = 999, c = 'astral') => { const f = spawn(c); run(f, 1, GRAB); const T = 34; let out = ''; for (let i = 1; i <= T + 4 && !out; i++) { run(f, 1, i > T - early && i <= T - early + keep ? hold : 0); if (i > T - early && f.st !== 'grab' && f.st !== 'idle' && f.st !== 'walk') out = f.st === 'attack' ? f.move : f.st === 'dodge' ? f.dk : f.st; } return [out, f]; };
test('長押し: 早くから押し続けても、動ける最初のコマに出る。早くに離したら出ない', () => {
  for (const [b, id] of [[ATTACK, 'jab1'], [RIGHT | ATTACK, 'fsmash'], [C_UP, 'usmash'], [SPECIAL, 'nspecial'], [RIGHT | SPECIAL, 'sspecial'], [UP | SPECIAL, 'uspecial'], [JUMP, 'jumpsquat'], [SHIELD, 'shield'], [SHIELD | RIGHT, 'rollF'], [SHIELD | DOWN, 'spot']]) {
    assert.equal(after(b, 25)[0], id, '長押し ' + id); assert.equal(after(b, 5, 1)[0], id, '短く ' + id); assert.equal(after(b, 25, 4)[0], '', '早すぎる ' + id);
  }
  const [, f] = after(C_RIGHT, 25); run(f, 20, C_RIGHT); assert.ok(f.charge > 0, '押し続けたスマッシュは溜め始める');
});
test('長押しは空中でも効く（空中攻撃・必殺技・空中回避）', () => { for (const [b, id] of [[RIGHT | ATTACK, 'fair'], [SPECIAL, 'nspecial'], [SHIELD, 'air']]) { const f = spawn(); Object.assign(f, {y: 20000, ground: false, plat: -2, st: 'air'}); run(f, 1, C_UP); let got = ''; for (let i = 0; i < 80 && !got; i++) { run(f, 1, i > 3 ? b : 0); if (f.move !== 'uair' && f.st !== 'air') got = f.st === 'dodge' ? f.dk : f.move; } assert.equal(got, id); } });
test('2 つ押したときの優先: 地上は つかみ > 盾 > 必殺技 > 攻撃 > ジャンプ、空中は 必殺技 > 回避 > 攻撃', () => {
  const two = (p, q) => { const r = []; for (const [x, y] of [[p, q], [q, p]]) { const f = spawn(); run(f, 1, GRAB); run(f, 28, 0); run(f, 1, x); run(f, 1, y); let o = ''; for (let i = 0; i < 10 && !o; i++) { run(f, 1, 0); if (f.st !== 'grab' && f.st !== 'idle') o = f.st === 'attack' ? f.move : f.st; } r.push(o); } return r; };
  assert.deepEqual(two(SPECIAL, ATTACK), ['nspecial', 'nspecial']); assert.deepEqual(two(SPECIAL, JUMP), ['nspecial', 'nspecial']); assert.deepEqual(two(GRAB, ATTACK), ['grab', 'grab'].map(() => two(GRAB, ATTACK)[0])); assert.deepEqual(two(SHIELD, SPECIAL), ['shield', 'shield']);
  const air = (p, q) => { const f = spawn(); Object.assign(f, {y: 20000, ground: false, plat: -2, st: 'hitstun', hitstun: 20}); run(f, 11, 0); run(f, 1, p); run(f, 1, q); for (let i = 0; i < 12 && f.st !== 'attack' && f.st !== 'dodge'; i++) run(f, 1, 0); return f.st === 'attack' ? f.move : f.dk; };
  for (const [a, b] of [[SPECIAL, SHIELD], [SHIELD, SPECIAL]]) assert.equal(air(a, b), 'nspecial'); for (const [a, b] of [[ATTACK, SHIELD], [SHIELD, ATTACK]]) assert.equal(air(a, b), 'air');
});
test('動けない間にジャンプと攻撃を両方押すと、小ジャンプ攻撃になる', () => { for (const [x, y] of [[JUMP, ATTACK], [ATTACK, JUMP]]) { const f = spawn(); run(f, 1, GRAB); run(f, 28, 0); run(f, 1, x); run(f, 1, y); let mv = ''; for (let i = 0; i < 16 && !mv; i++) { run(f, 1, 0); if (f.st === 'attack') mv = f.move; } assert.equal(mv, 'nair'); assert.equal(f.jumps, 1); } });
test('盾を押したまま攻撃を押すと、硬直のあと、つかみになる', () => { const f = spawn(); run(f, 1, C_UP); let t = 0; while (f.st === 'attack' && t++ < 200) run(f, 1, t < 20 ? 0 : SHIELD | (t > 24 ? ATTACK : 0)); run(f, 1, SHIELD | ATTACK); assert.equal(f.st, 'grab'); });
test('崖で関係ないボタンを押し続けていても、上がる操作は効く', () => { const G = altar.ground, f = spawn(); Object.assign(f, {st: 'ledge', t: 0, face: 1, x: G.x0 - 350, y: G.y - 1650, ground: false, plat: -2, lc: 1}); run(f, 30, SPECIAL); assert.equal(f.st, 'ledge'); run(f, 1, SPECIAL | RIGHT); assert.equal(f.st, 'getup'); });
test('盾を傾けるために必殺技ボタンを押していても、盾を解いたあとに必殺技は出ない', () => { const f = spawn(); run(f, 10, SHIELD); run(f, 10, SHIELD | SPECIAL | RIGHT); assert.equal(f.st, 'shield'); run(f, 20, SPECIAL); assert.equal(f.st, 'idle'); });
