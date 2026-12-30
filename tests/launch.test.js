// 吹っ飛びの見た目の選び方と、はじめが速い飛び方
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {launchKind, lean, Launch, LAUNCH_POSE} from '../js/view/launch.js';
import {createMatch, stepMut} from '../js/sim/match.js';
import {land} from '../js/sim/combat.js';
const F = (la, o = {}) => ({face: 1, dmg: 300, la, vx: -300, vy: 200, ...o});
test('当たった高さ・角度・向き・％で、飛び方が変わる', () => {
  assert.equal(launchKind(F(140), .9), 'flyHi'); assert.equal(launchKind(F(140), .5), 'flyN'); assert.equal(launchKind(F(140), .1), 'flyLw');
  assert.equal(launchKind(F(95), .5), 'flyTop'); assert.equal(launchKind(F(40), .5), 'flyBack', '背中から受けた'); assert.equal(launchKind(F(265, {dmg: 1200}), .5), 'flyMeteor'); assert.notEqual(launchKind(F(265), .5), 'flyMeteor');
  const n = [...Array(10).keys()].filter(d => launchKind(F(140, {dmg: 1000 + d}), .5) === 'flyRoll').length; assert.equal(n, 3, 'きりもみは 100％ 以上で 3 割');
  for (const k of ['flyN', 'flyHi', 'flyLw', 'flyTop', 'flyBack', 'flyMeteor', 'flyRoll', 'hurtN', 'hurtL']) assert.ok(LAUNCH_POSE[k].K.length >= 3);
});
test('飛び出してすぐは回らず、勢いが抜けてから回り始める。受けた瞬間は止まっている', () => {
  const L = new Launch(); L.start('flyN'); let r = 0; const f = F(140, {vx: -420, vy: 300}); assert.equal(L.update(f, .1, 1 / 60, true), .1);
  for (let i = 0; i < 12; i++) r = L.update(f, r, 1 / 60, false); assert.ok(Math.abs(r) < .75, '0.2 秒ではまだ回っていない ' + r); f.vx = -40; f.vy = -60; const a = L.s; for (let i = 0; i < 40; i++) r = L.update(f, r, 1 / 60, false); assert.ok(L.s - a > 90, '回り始める ' + (L.s - a));
  assert.ok(lean('flyN', 45) < 20 && lean('flyN', -45) > 40 && lean('flyHi', 45) > 40 && lean('flyTop', 90) < 25, '胴は体を起こして折れ、頭は後ろへ倒れ、真上は起きたまま');
});
test('強い吹っ飛びは、はじめが速く、飛ぶ道すじは変わらない', () => {
  const go = rush => { const s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}), [a, v] = s.fighters; Object.assign(a, {x: -5000}); Object.assign(v, {x: 0, y: 6000, ground: false, plat: -2, dmg: 900}); land(s, a, v, {dmg: 150, angle: 45, kb: 40, kbg: 90}, 1000, 1, v.x, v.y + 900); v.hitlag = 0; v.ls = 0; if (!rush) v.rush = 0; else assert.ok(v.rush > 3); const P = [], n0 = v.hitstun; let n = 0; while (v.st === 'tumble' && n < 500) { stepMut(s, [0, 0]); n++; P.push(v.x + ',' + v.y); } return {P, n, n0}; };
  const a = go(false), b = go(true); assert.ok(b.n < a.n, `${b.n} < ${a.n}`); const all = new Set(a.P); const low = +a.P[a.P.length - 1].split(',')[1]; assert.ok(b.P.every(q => all.has(q) || +q.split(',')[1] < low), '同じ道すじの上を進む');   // ひるみが数コマ長く残るぶん、終わりに真下へ少し長く落ちるのは構わない
});
