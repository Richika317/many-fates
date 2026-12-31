// 歩きの足の通り道と、立っている間の仕草、竜巻の最後の一撃
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {footAt, strideOf, STANCE, FULL} from '../js/view/gait.js';
import {Idler, FID_LEN} from '../js/view/stand.js';
import {EXTRA} from '../js/view/poses.js';
import {CHARS} from '../js/sim/chars.js';
import {createMatch, stepMut} from '../js/sim/match.js';
import {SPECIAL, DOWN} from '../js/sim/input.js';
test('歩き: いつもどちらかの足が床に着いていて、着いた足は同じ速さで後ろへ送られる', () => {
  for (const u of [.3, .6, 1]) for (let i = 0; i < 200; i++) { const p = i / 200, r = footAt(p, 1, u), l = footAt(p + .5, 1, u); assert.ok(r.down || l.down, 'p ' + p); assert.ok(r.lift >= 0 && r.lift < .09);
    if (r.down && footAt(p + .01, 1, u).down) assert.ok(Math.abs(footAt(p + .01, 1, u).x - r.x + .01 / STANCE) < 1e-9); }
});
test('歩き: 足は途切れず、1 コマで大きく飛ばない。かかとから着いて、つま先で蹴る', () => {
  for (let i = 0; i < 400; i++) { const a = footAt(i / 400, 1, 1), b = footAt((i + 1) / 400, 1, 1); assert.ok(Math.abs(a.x - b.x) < .02 && Math.abs(a.pitch - b.pitch) < 3 && Math.abs(a.lift - b.lift) < .006, `${i} ${JSON.stringify(a)} ${JSON.stringify(b)}`); }
  assert.ok(footAt(0, 1, 1).pitch < -10); assert.ok(footAt(STANCE - .01, 1, 1).pitch > 40);
});
test('歩きは速いほど大股で、足の回転も上がる', () => { const cyc = s => strideOf(s) * 1000 / s; assert.ok(strideOf(FULL) > strideOf(FULL / 3) * 1.4); assert.ok(cyc(FULL) < cyc(FULL / 3) * .7); for (const c in CHARS) assert.ok(cyc(CHARS[c].walk) > 20 && cyc(CHARS[c].walk) < 28); });
test('立ったままでいると、2 種類の仕草を交互にする。動いたらすぐやめる', () => {
  for (const c of ['astral', 'elfin']) { const I = new Idler(0), seen = []; for (let i = 0; i < 60 * 40; i++) { const k = I.update(true, 1 / 60, c); if (k && k !== seen[seen.length - 1] || k && I.t === 0) seen.push(k); } assert.ok(seen.includes('fidA') && seen.includes('fidB')); for (const k of ['fidA', 'fidB']) { assert.ok(EXTRA[c][k].K.length >= 5); assert.ok(Math.abs(EXTRA[c][k].K.at(-1)[0] - FID_LEN[c][k]) < 1e-9); }
    let on = ''; while (!on) on = I.update(true, 1 / 60, c); assert.equal(I.update(false, 1 / 60, c), ''); assert.equal(I.update(true, 1 / 60, c), ''); }
});
test('最大ための竜巻: 最後の一撃で大きく飛び、％が高ければ撃墜できる', () => {
  const go = pct => { const s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'elfin'}, {char: 'astral'}]}); for (let i = 0; i < 400 && s.fighters[0].st !== 'idle'; i++) stepMut(s, [0, 0]); const [a, v] = s.fighters; a.x = -1500; a.face = 1; v.x = 0; v.dmg = pct * 10; let was = false, x = 0, far = 0;
    for (let i = 0; i < 260; i++) { stepMut(s, [i < 90 ? SPECIAL | DOWN : 0, 0]); const now = s.projs.length > 0, f = s.fighters[1]; if (was && !now) x = f.x; was = now; if (x) far = Math.max(far, f.x - x); if (f.stocks < 3) return {ko: true, far}; } return {ko: false, far}; };
  assert.ok(go(0).far > 2300, String(go(0).far)); assert.equal(go(130).ko, true);
});
test('布: 回るほど外へ引かれるが上限があり、体が速く落ちるほど持ち上がる（終端速度）', async () => {
  const {spinPull, airLift} = await import('../ra/cape.js');
  assert.equal(spinPull(0, .2, 13), 0); assert.ok(spinPull(6, .2, 13) > spinPull(3, .2, 13)); assert.equal(spinPull(40, .3, 13), 13);
  assert.ok(Math.abs(airLift(3, 3, 1.6) - 9.8) < 1e-9, '終端速度では、重力とつり合う'); assert.ok(airLift(1, 3, 1.6) < 2); assert.ok(airLift(20, 3, 1.6) <= 9.8 * 1.6 + 1e-9); assert.ok(airLift(-3, 3, 1.6) < 0, '昇る間は下へ押される');
});
