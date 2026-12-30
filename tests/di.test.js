import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, UP, DOWN, ATTACK} from '../js/sim/input.js';
import {createMatch, step, hash, clone} from '../js/sim/match.js';
import {applyDI, land, SDI} from '../js/sim/combat.js';
import {spawn} from './helpers.js';
const fly = (la, ls = 1000) => Object.assign(spawn(), {la, ls, ground: false, plat: -2, st: 'tumble', vx: 0, vy: 0});
const ang = f => Math.round(Math.atan2(f.vy, f.vx) * 180 / Math.PI), spd = f => Math.round(Math.hypot(f.vx, f.vy));
test('ベクトル変更: 吹っ飛ぶ向きに対して垂直に倒すと、角度が最大 10° 変わる', () => {
  const up = fly(90); applyDI(up, RIGHT); assert.equal(ang(up), 80); const upL = fly(90); applyDI(upL, LEFT); assert.equal(ang(upL), 100);
  const none = fly(90); applyDI(none, 0); assert.equal(ang(none), 90); assert.equal(spd(none), 1000);
  const para = fly(90); applyDI(para, UP); assert.equal(ang(para), 90); assert.equal(spd(para), 1000, '65° 以上では速さは変わらない');
  const side = fly(30); applyDI(side, UP); assert.ok(ang(side) >= 37 && ang(side) <= 39, String(ang(side)));
  const back = fly(150); applyDI(back, UP); assert.ok(ang(back) >= 141 && ang(back) <= 143, '左へ飛ぶときも上で角度が上がる ' + ang(back));
});
test('速度変更: 変更後の角度が 65° 未満のとき、上で少し速く、下で少し遅くなる', () => {
  const up = fly(30); applyDI(up, UP); assert.ok(spd(up) > 1080 && spd(up) < 1110, String(spd(up)));
  const dn = fly(30); applyDI(dn, DOWN); assert.ok(spd(dn) > 905 && spd(dn) < 935, String(spd(dn))); assert.ok(ang(dn) >= 21 && ang(dn) <= 23);
});
test('ベクトル変更は 1 回の吹っ飛びに 1 回だけ。対象でない吹っ飛びには効かない', () => {
  const f = fly(90); applyDI(f, RIGHT); assert.equal(f.ls, 0); const vx = f.vx; applyDI(f, LEFT); assert.equal(f.vx, vx);
  const g = fly(90, 0); g.vx = 5; g.vy = 7; applyDI(g, RIGHT); assert.deepEqual([g.vx, g.vy], [5, 7]);
});
test('対象になるのは、強く（80 より大きく）飛ばされて空中にいて、角度が 10° 以上のとき', () => {
  const hit = (h, dmg = 1200) => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}), [a, v] = s.fighters; v.dmg = dmg; land(s, a, v, {dmg: 150, kb: 60, kbg: 100, ...h}, 1000, 1, v.x, v.y + 1000); return v; };
  const strong = hit({angle: 45}); assert.ok(strong.ls > 0); assert.equal(strong.la, 45);
  assert.equal(hit({angle: 45, kb: 20, kbg: 30}, 0).ls, 0, '弱い吹っ飛び'); assert.equal(hit({angle: 5}).ls, 0, 'ほぼ真横');
  const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}), [a, v] = s.fighters; v.dmg = 1200; land(s, a, v, {dmg: 150, kb: 60, kbg: 100, angle: 45}, 1000, -1, v.x, v.y + 1000); assert.equal(v.la, 135);
});
// 2P が強く吹っ飛ぶ攻撃を受けた直後（ヒットストップ中）の状態
const launched = () => { let s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = 1500; s.fighters[1].dmg = 1200; s = step(s, [RIGHT | ATTACK, 0]); for (let i = 0; i < 60 && s.fighters[1].hitlag === 0; i++) s = step(s, [0, 0]); assert.ok(s.fighters[1].hitlag > 6); assert.ok(s.fighters[1].ls > 0); return s; };
const until = (s, b) => { while (s.fighters[1].hitlag > 0) s = step(s, [0, b]); return s; };
test('試合の中でも、ヒットストップが終わる瞬間の方向でベクトル変更がかかる', () => {
  const a = until(launched(), 0), b = until(launched(), UP).fighters[1]; assert.notEqual(b.vy, a.fighters[1].vy); assert.ok(b.vy > a.fighters[1].vy);
});
test('ヒットストップずらし（原作と同じ 1 回 2 単位）: 止まっている間に方向を入れ直すと、その向きへ少し動く。次は 4F 後から', () => {
  assert.deepEqual([SDI.shift, SDI.gap, SDI.auto], [200, 4, 266]);
  const s = launched(), x = s.fighters[1].x, y = s.fighters[1].y;
  let t = step(s, [0, LEFT]); assert.equal(t.fighters[1].x, x - 200); assert.equal(t.fighters[1].y, y);
  t = step(t, [0, 0]); t = step(t, [0, UP]); assert.equal(t.fighters[1].y, y, '4F たつまでは動かない'); t = step(t, [0, 0]); t = step(t, [0, 0]); t = step(t, [0, UP]); assert.equal(t.fighters[1].y, y + 200);
  const d = step(s, [0, LEFT | UP]); assert.equal(d.fighters[1].x, x - 141); assert.equal(d.fighters[1].y, y + 141);
});
test('自動ずらし: 原作と同じく電撃の攻撃だけ。ふつうの攻撃は、倒しているだけではずれない', () => {
  let s = launched(); while (s.fighters[1].hitlag > 1) s = step(s, [0, 0]); const x = s.fighters[1].x; s.fighters[1].lastInp = LEFT;
  assert.equal(step(s, [0, LEFT]).fighters[1].x, x); s.fighters[1].ae = 1; assert.equal(step(s, [0, LEFT]).fighters[1].x, x - 266); assert.equal(step(s, [0, 0]).fighters[1].x, x);
});
test('ずらしの状態も指紋に入る', () => { const s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); for (const k of ['la', 'ls', 'sdT', 'ae']) { const c = clone(s); c.fighters[0][k] = 3; assert.notEqual(hash(c), hash(s), k); } });
