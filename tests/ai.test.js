import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Cpu, cpuTraits} from '../js/app/ai.js';
import {createMatch, step} from '../js/sim/match.js';
import {STAGES} from '../js/sim/stage.js';
// CPU どうし（levels の強さ）で 1 試合する。null は動かない相手
const play = (levels, seed, {stage = 'altar', stocks = 2, chars = ['astral', 'elfin', 'astral', 'elfin'], max = 28800} = {}) => {
  let s = createMatch({stage, stocks, players: levels.map((_, i) => ({char: chars[i]}))});
  const cpus = levels.map((lv, i) => lv ? new Cpu(lv, seed * 10 + i + 1) : null);
  for (let i = 0; i < max && !s.over; i++) s = step(s, cpus.map((c, k) => c ? c.think(s, k) : 0));
  return s;
};
test('強さは 1〜9。数字が大きいほど反応が速く、よく守り、よく攻める', () => {
  for (let lv = 2; lv <= 9; lv++) { const a = cpuTraits(lv - 1), b = cpuTraits(lv); assert.ok(b.react <= a.react && b.guard >= a.guard && b.attack >= a.attack && b.recover >= a.recover); }
  assert.ok(cpuTraits(1).react >= 30); assert.ok(cpuTraits(9).react <= 4); assert.equal(new Cpu(99).lv, 9); assert.equal(new Cpu(0).lv, 1);
});
test('入力は整数で、同じ種なら毎回同じ動きになる', () => {
  const a = play([5, 5], 3, {max: 1500}), b = play([5, 5], 3, {max: 1500});
  assert.deepEqual(a.fighters.map(f => [f.x, f.y, f.dmg, f.stocks]), b.fighters.map(f => [f.x, f.y, f.dmg, f.stocks]));
  const c = new Cpu(5, 1), s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); assert.ok(Number.isInteger(c.think(s, 0)));
});
test('動かない相手には、どの強さでも攻撃を当てる。強いほど早く倒す', () => {
  const t = lv => { const s = play([lv, null], 1, {max: 10800}); return {dmg: s.fighters[1].dmg + (2 - s.fighters[1].stocks) * 2000, frame: s.frame, self: s.fighters[0].stocks}; };
  const a = t(1), b = t(5), c = t(9);
  assert.ok(a.dmg > 0, 'Lv1 も当てる'); assert.ok(c.dmg >= 4000, 'Lv9 は 3 分以内に倒しきる: ' + c.dmg); assert.ok(c.frame < b.frame || b.dmg < 4000, 'Lv9 のほうが早い'); assert.equal(c.self, 2, '自滅しない');
});
test('場外に出されても、台へ戻ってくる', () => {
  for (const lv of [5, 9]) for (const side of [-1, 1]) {
    let s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); const g = STAGES.altar.ground, cpu = new Cpu(lv, 7);
    Object.assign(s.fighters[0], {x: side < 0 ? g.x0 - 2600 : g.x1 + 2600, y: 600, vx: 0, vy: 0, ground: false, plat: -2, st: 'air', jumps: 1});
    for (let i = 0; i < 400; i++) s = step(s, [cpu.think(s, 0), 0]);
    assert.equal(s.fighters[0].stocks, 3, `Lv${lv} ${side}`); assert.ok(s.fighters[0].ground || s.fighters[0].st === 'ledge' || s.fighters[0].y > -500, 'x=' + s.fighters[0].x + ' y=' + s.fighters[0].y);
  }
});
test('Lv9 は Lv1 にほぼ勝ち、Lv9 は Lv5 に勝ち越す', () => {
  let w91 = 0, w95 = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const a = play([9, 1], seed), b = play(seed % 2 ? [9, 5] : [5, 9], seed + 20);
    if (a.res && a.res.type === 'win' && a.res.slot === 0) w91++;
    if (b.res && b.res.type === 'win' && b.res.slot === (seed % 2 ? 0 : 1)) w95++;
  }
  assert.ok(w91 >= 5, 'Lv9 対 Lv1: ' + w91 + '/6'); assert.ok(w95 >= 4, 'Lv9 対 Lv5: ' + w95 + '/6');
});
test('CPU だけの 4 人戦が、最後まで止まらずに決着する', () => {
  for (const stage of ['altar', 'summit']) { const s = play([3, 5, 7, 9], 2, {stage, stocks: 2}); assert.ok(s.over); assert.ok(s.res && (s.res.type === 'win' || s.res.type === 'draw')); assert.equal(s.fighters.length, 4); }
});
test('Lv9 は先読みで戦い、Lv8 にもほぼ勝つ。ひるんでいる相手に続けて当てる（コンボ）', () => {
  let wins = 0, combo = 0;
  for (let seed = 1; seed <= 4; seed++) {
    let s = createMatch({stage: seed % 2 ? 'altar' : 'summit', stocks: 2, players: [{char: 'elfin'}, {char: 'astral'}]}); const sw = seed % 2 === 0, cpus = sw ? [new Cpu(8, seed), new Cpu(9, seed + 9)] : [new Cpu(9, seed + 9), new Cpu(8, seed)], nine = sw ? 1 : 0;
    for (let i = 0; i < 28800 && !s.over; i++) { const pre = s; s = step(s, cpus.map((c, k) => c.think(s, k))); for (const e of s.events) if (e.k === 'hit' && e.slot !== nine) { const v = pre.fighters[e.slot]; if (v.st === 'hitstun' || v.st === 'tumble' || v.st === 'held') combo++; } }
    if (s.res && s.res.type === 'win' && s.res.slot === nine) wins++;
  }
  assert.ok(wins >= 3, 'Lv9 対 Lv8: ' + wins + '/4'); assert.ok(combo >= 4, '続けて当てた回数 ' + combo);
});

test('Lv9 は、相手がよくやる行動を覚える（人読み）。エルフィンは相手が遠くで動けないときに必殺を溜める', () => {
  const c = new Cpu(9, 3), me = {x: 0, y: 0}, f = st => ({x: 1500, y: 0, st}); for (let i = 0; i < 12; i++) { c.watch(f('idle'), me); c.watch(f('shield'), me); } assert.ok(c.habit.shield > c.habit.jump * 2 && c.habit.shield > c.habit.poke * 2);
  const names = x => c.options({char: 'elfin', st: 'idle', ground: true, x: 0, face: 1, tapX: 99}, {x, ground: true, st: 'frozen'}, 1).map(o => o.name); assert.ok(names(4000).includes('竜巻')); assert.ok(!names(1200).some(n => /溜め|竜巻/.test(n)));
});
