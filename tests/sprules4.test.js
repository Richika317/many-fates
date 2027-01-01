import {test} from 'node:test';
import assert from 'node:assert/strict';
import {UP, DOWN, ATTACK, SPECIAL, JUMP, SHIELD, C_UP, C_RIGHT, GRAB, unpack} from '../js/sim/input.js';
import {createMatch, step, clone, hash} from '../js/sim/match.js';
import {land, stopFrames} from '../js/sim/combat.js';
import {Controls} from '../js/app/controls.js';
import {spawn, run} from './helpers.js';
const HIT = {dmg: 100, angle: 45, kb: 30, kbg: 80}, CH = ['astral', 'elfin'];
const duo = (c = 'elfin') => createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: c}]});
// 2 人目がガードで受ける。stun: 固まりが切れるまでのコマ数
const block = (c = 'elfin') => { let s = duo(c); for (let i = 0; i < 20; i++) s = step(s, [0, SHIELD]); const [a, v] = s.fighters; a.x = -5000; land(s, a, v, HIT, 1000, 1, v.x, v.y + 800); return {s, stun: v.hitlag + v.hitstun}; };
const until = (s, inp, done, n = 60) => { let i = 0; while (i < n) { i++; s = step(s, [0, inp(i)]); if (done(s.fighters[1])) break; } return [s, i]; };
test('ジャストガード: 攻めた側は 14F、守った側は 11F 長く止まる（差は 3F）。止まっている間は無敵', () => {
  const s = duo(), [a, v] = s.fighters, lag = stopFrames(100, HIT); v.st = 'shieldoff'; v.t = 1; v.lag = 11; land(s, a, v, HIT, 1000, 1, v.x, v.y + 900);
  assert.equal(a.hitlag, lag + 14); assert.equal(v.hitlag, lag + 11); assert.equal(v.st, 'idle'); assert.ok(v.inv > 0);
  let t = s; while (t.fighters[1].hitlag > 0) { assert.ok(t.fighters[1].inv > 0); t = step(t, [0, 0]); } t = step(t, [0, 0]); assert.equal(t.fighters[1].inv, 0, '動けるようになったら無敵は終わる');
});
test('ジャストガードで飛び道具を受けたときは、いつもより 1F 早く動ける', () => { const s = duo(), [a, v] = s.fighters; v.st = 'shieldoff'; v.t = 1; v.lag = 11; land(s, a, v, HIT, 1000, 1, v.x, v.y + 900, true); assert.equal(a.hitlag, 0); assert.equal(v.hitlag, stopFrames(100, HIT) - 1); });
test('ガードで受けた直後のつかみは 4F 遅れる。受けていなければすぐ出る', () => {
  for (const c of CH) for (const b of [GRAB, ATTACK]) {
    const {s, stun} = block(c), [, n] = until(s, i => i >= stun - 2 ? SHIELD | b : SHIELD, f => f.st === 'grab'); assert.equal(n, stun + 5, c);
    let f = duo(c); for (let i = 0; i < 20; i++) f = step(f, [0, SHIELD]); f = step(f, [0, SHIELD | b]); assert.equal(f.fighters[1].st, 'grab');
  }
  const {s, stun} = block(), [, n] = until(s, i => i === stun + 8 ? SHIELD | GRAB : SHIELD, f => f.st === 'grab'); assert.equal(n, stun + 8, '固まりが解けて 4F たてば、遅れない');
});
test('ガードで固まっている間に押したボタンは、解けた最初のコマに出る', () => {
  for (const c of CH) for (const [b, ok] of [[JUMP, f => f.st === 'jumpsquat'], [UP | SPECIAL, f => f.move === 'uspecial'], [C_UP, f => f.move === 'usmash']]) for (const back of [1, 4, 7]) {
    const {s, stun} = block(c), [r, n] = until(s, i => i === stun - back ? SHIELD | b : SHIELD, ok); assert.ok(ok(r.fighters[1]), c + b); assert.equal(n, stun + 1); assert.equal(r.fighters[1].bt, 0);
  }
  const {s, stun} = block(), [r] = until(s, i => i === 1 && stun > 14 ? SHIELD | JUMP : SHIELD, f => f.st === 'jumpsquat', 40); assert.equal(r.fighters[1].st, 'shield', '早すぎる入力は消える');
});
test('ガードで固まっている間に押しても、向きを入れているだけで転がったりはしない', () => { const {s, stun} = block(), [r] = until(s, i => i >= stun - 3 ? SHIELD | JUMP | 1 : SHIELD | (i > 2 ? 1 : 0), f => f.st !== 'shield'); assert.equal(r.fighters[1].st, 'jumpsquat'); });
test('ガードを解いている間は、ジャンプ・上必殺技・上スマッシュだけで打ち切れる', () => {
  const t = b => { const f = spawn(); run(f, 8, SHIELD); run(f, 3, 0); assert.equal(f.st, 'shieldoff'); run(f, 1, b); return f.st === 'attack' ? f.move : f.st; };
  assert.equal(t(JUMP), 'jumpsquat'); assert.equal(t(UP | SPECIAL), 'uspecial'); assert.equal(t(C_UP), 'usmash'); assert.equal(t(UP | ATTACK), 'usmash');
  for (const b of [ATTACK, GRAB, SPECIAL, C_RIGHT, DOWN | SPECIAL, SHIELD]) assert.equal(t(b), 'shieldoff', String(b));
});
test('ひるみ = INT(吹っ飛ばし × 0.4) − 1。最低 4F', () => {
  for (const [kb, n] of [[5, 4], [12, 4], [20, 7], [30, 11], [50, 19], [70, 27]]) { const s = duo(), [a, v] = s.fighters; land(s, a, v, {dmg: 10, angle: 0, kb, kbg: 0}, 1000, 1, v.x, v.y + 800); assert.equal(v.hitstun, n, 'kb ' + kb); }
});
test('ガード後のつかみの遅れも指紋に入る', () => { const s = duo(), c = clone(s); c.fighters[0].sg = 3; assert.notEqual(hash(c), hash(s)); });
test('コントローラー: ジャンプボタンの 2 つ同時押しは、押し続けても小ジャンプ', () => {
  const g = {index: 0, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false}))};
  const old = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); Object.defineProperty(globalThis, 'navigator', {value: {getGamepads: () => [g]}, configurable: true});
  try {
    const play = plan => { const c = new Controls({addEventListener() {}}), f = spawn(); let pre = 0, top = 0, hops = 0, was = true; for (let i = 0; i < 70; i++) { for (const b of [2, 3]) g.buttons[b].pressed = plan(b, i); const inp = c.poll(1, 1)[0]; run(f, 1, inp); pre = inp; top = Math.max(top, f.y); if (was && !f.ground) hops++; was = f.ground; if (f.jumps === 0) hops += 100; } return [top, hops]; };
    const [full, a] = play((b, i) => b === 2 && i >= 5 && i < 40), [short, x] = play((b, i) => b === 2 && i >= 5 && i < 6);
    assert.ok(full > short + 500); assert.equal(a, 1); assert.equal(x, 1);
    for (const gap of [0, 1, 2]) { const [h, n] = play((b, i) => i >= (b === 2 ? 5 : 5 + gap) && i < 40); assert.equal(h, short, 'ずれ ' + gap); assert.equal(n, 1); }
    const [late] = play((b, i) => i >= (b === 2 ? 5 : 12) && i < 40); assert.ok(late >= full, 'あとから押した 2 つ目は、小ジャンプにしない');
  } finally { if (old) Object.defineProperty(globalThis, 'navigator', old); }
});
