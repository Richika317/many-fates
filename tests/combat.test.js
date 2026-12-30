import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ATTACK, RIGHT, LEFT} from '../js/sim/input.js';
import {MOVES} from '../js/sim/moves.js';
import {CHARS} from '../js/sim/chars.js';
import {knockback} from '../js/sim/combat.js';
import {createMatch, step} from '../js/sim/match.js';
// 0 番(アストラル)を x=0、1 番を x=gap に置いた試合を作る
const duel = (gap = 1100, other = 'elfin') => { const s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: other}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = gap; return s; };
const play = (s, n, a = 0, b = 0) => { for (let i = 0; i < n; i++) s = step(s, [a, b]); return s; };
const jab = MOVES.astral.jab1.hits[0];
test('当たる距離で弱攻撃を出すと、相手の％が技のぶん増え、両者にヒットストップが入る', () => {
  let s = play(duel(), 1, ATTACK); s = play(s, jab.f0, 0);
  const [a, v] = s.fighters;
  assert.equal(v.dmg, Math.trunc(jab.dmg * 1.05)); assert.ok(a.hitlag > 0 && v.hitlag === a.hitlag); assert.equal(v.st, 'hitstun'); assert.ok(v.hitstun > 0);
  assert.deepEqual(a.hitIds, [1]); assert.ok(s.events.some(e => e.k === 'hit' && e.slot === 1 && e.v === Math.trunc(jab.dmg * 1.05)));
});
test('同じ技は 1 人に 1 回しか当たらない', () => { let s = play(duel(), 1, ATTACK); s = play(s, 14, 0); assert.equal(s.fighters[1].dmg, Math.trunc(jab.dmg * 1.05)); });
test('届かない距離では当たらない', () => { let s = play(duel(4000), 1, ATTACK); s = play(s, 16, 0); assert.equal(s.fighters[1].dmg, 0); assert.equal(s.fighters[0].hitlag, 0); });
test('無敵中の相手には当たらない', () => { let s = duel(); s.fighters[1].inv = 100; s = play(s, 1, ATTACK); s = play(s, 10, 0); assert.equal(s.fighters[1].dmg, 0); });
test('％が高い相手ほど大きく吹っ飛ぶ', () => {
  const h = MOVES.astral.fsmash.hits[0];
  const lo = knockback(h.dmg, 100, h, 1000), hi = knockback(1500 + h.dmg, 100, h, 1000);
  assert.ok(lo >= h.kb); assert.ok(hi > lo * 2, `lo=${lo} hi=${hi}`); assert.ok(Number.isInteger(hi));
});
test('軽いキャラほど大きく吹っ飛ぶ', () => { const h = MOVES.astral.fsmash.hits[0]; assert.ok(knockback(1000, CHARS.elfin.weight, h, 1000) > knockback(1000, CHARS.astral.weight, h, 1000)); });
test('吹っ飛びは「ダメージ・伸び(kbg)・基本値(kb)・相手の重さ・相手の％」から決まる', () => {
  // KB = ((0.1 + ダメージ × 0.05) × 相手の％ ÷ W × 1.4 + 18) × kbg ÷ 100 + kb、 W = (100 + 重さ) ÷ 200
  const f = (pct, w, d, kbg, bkb) => ((0.1 + d * 0.05) * pct / ((100 + w) / 200) * 1.4 + 18) * kbg / 100 + bkb;
  for (const [pct, w, d, kbg, bkb] of [[117, 100, 17, 108, 48], [17, 100, 17, 108, 48], [60, 86, 9.5, 85, 42], [200, 100, 3, 20, 25], [0, 120, 12, 95, 43]]) {
    const got = knockback(pct * 10, w, {dmg: d * 10, kb: bkb, kbg}, 1000); assert.ok(Math.abs(got - f(pct, w, d, kbg, bkb)) <= 1, `${pct}% w${w}: ${got} vs ${f(pct, w, d, kbg, bkb)}`);
  }
});
test('しゃがんでいる相手は吹っ飛びにくい（0.85 倍）', () => {
  const run2 = crouch => { let s = duel(1300); s.fighters[1].dmg = 600; if (crouch) s = play(s, 4, 0, 8); s = play(s, 8, RIGHT); s = play(s, 1, RIGHT | ATTACK, crouch ? 8 : 0); for (let i = 0; i < 40 && s.fighters[1].dmg === 600; i++) s = play(s, 1, 0, crouch ? 8 : 0); assert.ok(s.fighters[1].dmg > 600, '当たること'); return Math.hypot(s.fighters[1].vx, s.fighters[1].vy); };
  const a = run2(false), b = run2(true); assert.ok(b < a * 0.9 && b > a * 0.8, `${b} / ${a}`);
});
test('前へ飛ばす技は攻撃側の向きの方向へ飛ばす', () => {
  let s = duel(1500); s.fighters[1].dmg = 800; s = play(s, 1, RIGHT | ATTACK); while (s.fighters[1].dmg === 800) s = play(s, 1);
  assert.ok(s.fighters[1].vx > 0 && s.fighters[1].vy > 0); assert.equal(s.fighters[1].ground, false); assert.equal(s.fighters[1].st, 'tumble');
  let t = duel(-1500); t.fighters[1].dmg = 800; t = play(t, 1, LEFT | ATTACK); while (t.fighters[1].dmg === 800) t = play(t, 1);
  assert.ok(t.fighters[1].vx < 0); assert.equal(t.fighters[1].vx, -s.fighters[1].vx);
});
test('最大までためたスマッシュは 1.4 倍のダメージになる', () => {
  const m = MOVES.astral.fsmash; let s = duel(1500); s = play(s, 1, RIGHT | ATTACK); s = play(s, m.charge.from + m.charge.max, ATTACK); s = play(s, 20, 0);
  assert.equal(s.fighters[1].dmg, Math.trunc(m.hits[0].dmg * 1.4 * 1.05));   // ため 1.4 倍 × 使っていない技の 1.05 倍
});
test('同じフレームに当て合うと相打ちになり、両方が％を受ける', () => {
  let s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'astral'}]});
  s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = 1100; s.fighters[1].face = -1;
  s = play(s, 1, ATTACK, ATTACK); s = play(s, jab.f0, 0, 0);
  assert.equal(s.fighters[0].dmg, Math.trunc(jab.dmg * 1.05)); assert.equal(s.fighters[1].dmg, Math.trunc(jab.dmg * 1.05));
});
test('ヒットストップ中は両者とも動かない', () => {
  let s = play(duel(), 1, ATTACK); s = play(s, jab.f0, 0); const [a, v] = s.fighters; const lag = a.hitlag;
  const n = play(s, 1, 0); assert.equal(n.fighters[0].t, a.t); assert.equal(n.fighters[1].x, v.x); assert.equal(n.fighters[0].hitlag, lag - 1);
});
test('ひるみが終わると動けるようになる', () => {
  let s = play(duel(), 1, ATTACK); s = play(s, jab.f0, 0); s = play(s, 60, 0);
  assert.equal(s.fighters[1].hitstun, 0); assert.ok(['idle', 'air', 'land'].includes(s.fighters[1].st), s.fighters[1].st);
});
test('しゃがむと、頭の高さを通る攻撃が当たらなくなる', () => {
  const high = MOVES.astral.utilt; let s = duel(300); s = play(s, 6, 0, 8); assert.equal(s.fighters[1].st, 'crouch');
  s.fighters[0].st = 'attack'; s.fighters[0].move = 'fair'; s.fighters[0].t = MOVES.astral.fair.hits[0].f0 - 1; s.fighters[0].y = 60; s.fighters[0].ground = false; s.fighters[0].plat = -2; s.fighters[0].x = -600;
  const t = play(s, 1, 0, 8); assert.equal(t.fighters[1].dmg, 0, 'しゃがみなら当たらない');
  const u = duel(300); Object.assign(u.fighters[0], s.fighters[0]); const v = play(u, 1, 0, 0); assert.ok(v.fighters[1].dmg > 0, '立っていれば当たる');
});
// 1P が 2P に弱攻撃 1 段目だけを n 回当て、毎回のダメージを返す（2P は毎回同じ場所へ戻す）
const jabs = n => { let s = duel(); const out = []; for (let i = 0; i < n; i++) { const before = s.fighters[1].dmg; Object.assign(s.fighters[1], {x: 1100, y: 0, vx: 0, vy: 0, ground: true, plat: -1, st: 'idle', hitstun: 0}); s.fighters[0].x = 0; s = play(s, 1, ATTACK); s = play(s, MOVES.astral.jab1.total + 14, 0); out.push(s.fighters[1].dmg - before); } return {out, s}; };
test('同じ技を続けて当てると、当てるたびにダメージが下がり、下限で止まる', () => {
  const {out, s} = jabs(12);
  assert.equal(out[0], Math.trunc(jab.dmg * 1.05), '使っていない技は 1.05 倍'); assert.ok(out[1] < out[0] && out[2] < out[1]); assert.equal(out[11], Math.trunc(jab.dmg * 0.4695)); assert.equal(out[11], out[10], '下がり続けない');
  assert.equal(s.fighters[0].q.length, 9, '覚えているのは直近 9 回');
});
test('別の技を当てているあいだに、前の技の威力は戻っていく', () => {
  let {s} = jabs(3); const stale = s.fighters[0].q.filter(m => m === 'jab1').length; assert.equal(stale, 3);
  s.fighters[0].q = ['ftilt', 'ftilt', 'ftilt', 'ftilt', 'ftilt', 'ftilt', 'ftilt', 'ftilt', 'jab1'];   // 直近 9 回のうち jab1 は 1 回だけ
  const before = s.fighters[1].dmg; Object.assign(s.fighters[1], {x: 1100, y: 0, vx: 0, vy: 0, ground: true, plat: -1, st: 'idle', hitstun: 0}); s.fighters[0].x = 0;
  s = play(s, 1, ATTACK); s = play(s, MOVES.astral.jab1.total + 14, 0); assert.equal(s.fighters[1].dmg - before, Math.trunc(jab.dmg * 0.91));
});
test('同じ技を続けると、吹っ飛ばす力も下がる', () => {
  const h = MOVES.astral.fsmash.hits[0]; assert.ok(knockback(1000 + h.dmg * 0.7, 100, h, 700) < knockback(1000 + h.dmg, 100, h, 1000));
});
test('自分の％が高いほど吹っ飛ばす力が上がる（35％ から伸び、150％ で最大 1.1 倍）', () => {
  const v = own => { let s = duel(1500); s.fighters[1].dmg = 800; s.fighters[0].dmg = own; s = play(s, 1, RIGHT | ATTACK); for (let i = 0; i < 40 && s.fighters[1].dmg === 800; i++) s = play(s, 1); return Math.hypot(s.fighters[1].vx, s.fighters[1].vy); };
  const a = v(0), b = v(350), c = v(1500), d = v(3000);
  assert.equal(a, b); assert.ok(c > a * 1.07 && c < a * 1.13, `${c} / ${a}`); assert.equal(c, d);
});
test('撃墜されると、続けて当てた記録は消える', () => { let {s} = jabs(2); Object.assign(s.fighters[0], {x: 20000, ground: false, plat: -2, st: 'air'}); s = play(s, 2); assert.deepEqual(s.fighters[0].q, []); });

test('アストラルの下スマッシュ: 崖の外の相手は斜め下へ、地上の相手は床で跳ねて斜め前へ飛ぶ。％が高くてもその場で止まらない', () => {
  for (const pct of [0, 60, 120]) for (const air of [false, true]) { let s = createMatch({stage: 'altar', stocks: 2, players: [{char: 'astral'}, {char: 'elfin'}]}); Object.assign(s.fighters[0], {x: air ? 6300 : 0, face: 1, st: 'attack', move: 'dsmash', t: 24}); Object.assign(s.fighters[1], {x: air ? 7700 : 1300, y: air ? -300 : 0, dmg: pct * 10, ...(air ? {st: 'air', ground: false, plat: -2, vy: 0} : {})});
    let v = null; for (let i = 0; i < 60; i++) { s = step(s, [0, 0]); const w = s.fighters[1]; if (w.dmg > pct * 10 && w.hitlag === 0) { v = w; break; } } assert.ok(v, '当たる'); assert.ok(v.vx > 100); assert.ok(air ? v.vy < -60 : v.vy > 60, `${pct}% ${air} vy=${v.vy}`); }
});
