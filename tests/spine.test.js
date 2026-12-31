// 人の体の決まり: 深くかがむほど腰から折る・背中の曲げ、反り、ひねりの範囲・目が先で頭があと
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {hinge, spineShare} from '../js/view/spine.js';
import {EXTRA} from '../js/view/poses.js';
import {Eyes} from '../js/view/eyes.js';
import {Gaze} from '../js/view/gaze.js';
const D = Math.PI / 180, Q = v => new THREE.Quaternion().setFromEuler(new THREE.Euler(v[0] * D, v[1] * D, v[2] * D)), ang = (a, b) => a.angleTo(b) / D;
test('背中の受け持ちは、測られた比（30°まで 1.9:1、60°まで .9:1、90°まで .4:1）になる', () => { const S = spineShare; assert.ok(Math.abs(S(30) - 30 * 1.9 / 2.9) < .1); assert.ok(Math.abs(S(60) - S(30) - 30 * .9 / 1.9) < .1); assert.ok(Math.abs(S(90) - S(60) - 30 * .4 / 1.4) < .1); });
test('腰へ移しても、胸の向きと脚の向きは変わらない', () => { const p = {hips: [24, -30, 4], chest: [56, 22, -3], legR: [-60, 0, -8], legL: [-20, 0, 6], shinR: [70, 0, 0], shinL: [50, 0, 0]}, q = hinge(p); assert.ok(q.chest[0] < 48 && q.hips[0] > 30, `${q.chest[0]} ${q.hips[0]}`);
  assert.ok(ang(Q(p.hips).multiply(Q(p.chest)), Q(q.hips).multiply(Q(q.chest))) < .01); for (const l of ['legR', 'legL']) assert.ok(ang(Q(p.hips).multiply(Q(p[l])), Q(q.hips).multiply(Q(q[l]))) < .01); assert.deepEqual(p.chest, [56, 22, -3], '元の表は変えない'); });
test('腰から折れている形・まっすぐな形は、変えない', () => { const p = {hips: [50, 0, 0], chest: [20, 10, 0], legR: [-60, 0, 0]}; assert.equal(hinge(p), p); const s = {hips: [2, -30, 0], chest: [4, -10, 0]}; assert.equal(hinge(s), s); });
test('ひねりと反りの行きすぎも、腰が受け持つ', () => { const t = hinge({hips: [0, 10, 0], chest: [0, 50, 0]}); assert.ok(t.chest[1] < 44 && t.hips[1] > 15); const b = hinge({hips: [-10, 0, 0], chest: [-35, 0, 0]}); assert.ok(b.chest[0] > -32 && b.hips[0] < -12); });
test('全ポーズ: 深くかがむ形で、背中の受け持ちが人の量に近い', () => { const r = []; let over = 0; for (const c in EXTRA) for (const n in EXTRA[c]) { if (/^(jab|win|clap|roll|tech|rise|spring|kip|push|help)/.test(n)) continue; const P = EXTRA[c][n]; for (const p of P.K ? P.K.map(k => k[1]) : [P]) { if (!p.hips || !p.chest) continue; const b = p.hips[0] + p.chest[0]; if (b >= 60) r.push(p.chest[0] - spineShare(b)); if (Math.abs(p.chest[1]) > 46 || p.chest[0] < -33) over++; } } r.sort((a, b) => a - b); assert.ok(r[r.length >> 1] < 4, `中央の差 ${r[r.length >> 1]}°`); assert.ok(r[r.length * .95 | 0] < 14, `95% の差 ${r[r.length * .95 | 0]}°`); assert.ok(over <= 6, `範囲外 ${over}`); });
test('視線: 目が先に動き、頭はあとから追いつき、その分だけ目が戻る', () => {
  const g = new Gaze(), L = []; for (let i = 0; i < 120; i++) L.push({...g.step(1 / 60, 40, 0, true)}); const early = L[4], late = L[119];
  assert.ok(early.eyeX > .5 && early.yaw < 12, `目 ${early.eyeX} 頭 ${early.yaw}`); assert.ok(late.yaw > 20 && late.eyeX < early.eyeX); for (let i = 1; i < 120; i++) assert.ok(L[i].yaw - L[i - 1].yaw < 4 && L[i].yaw >= L[i - 1].yaw - 1e-9, '頭は飛ばない'); });
test('視線: 見る場面でなくなったら、頭は静かに戻る', () => { const g = new Gaze(); for (let i = 0; i < 90; i++) g.step(1 / 60, 40, 10, true); const a = g.step(1 / 60, 40, 10, false).yaw; let b; for (let i = 0; i < 40; i++) b = g.step(1 / 60, 40, 10, false); assert.ok(a > 10 && Math.abs(b.yaw) < 1 && Math.abs(b.eyeX) < .05); });
test('目: 横も相手を追い、小さなずれにはなめらかについていく', () => { const e = new Eyes(() => .5); let o; for (let i = 0; i < 30; i++) o = e.step(1 / 60, {lookX: 1}); assert.ok(o.gx > .008); let p = o.gx, m = 0; for (let i = 1; i <= 60; i++) { o = e.step(1 / 60, {lookX: 1 - i / 60}); m = Math.max(m, Math.abs(o.gx - p)); p = o.gx; } assert.ok(o.gx < .003); assert.ok(m < .003, `飛び ${m}`); });
