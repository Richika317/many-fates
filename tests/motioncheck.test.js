// 動きの自動チェック（手順 7）: このゲーム用に作ったポーズと動きが、人の体の動く範囲に収まっているか、1 コマで関節が飛んでいないか
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EXTRA} from '../js/view/poses.js';
// 決まり: 腕と脚は - で前へ上がる、fore は - で曲がる、shin は + で曲がる（10の試練の kadou.py と同じ範囲）
const LIM = {fore: [-150, 5, 'ひじ'], shin: [-3, 140, 'ひざ'], leg: [-125, 35, 'もも'], hand: [-80, 110, '手首'], head: [-50, 50, '頭の上下'], chest: [-35, 60, '胸の前後']}, YAW = {head: 80, chest: 50};
// 弱 4 段は 10の試練 の振りを、発生に合わせて時間だけ詰めたもの。もとの角度を変えないので、ここだけ範囲と速さに少し余裕を持たせる
// 攻撃の振りは、原作（構えから振りきりまで約 4 コマ）に合わせて速く動いてよい
const SWING = name => /^(jab[1-4]|[fud]tilt|[fud]smash|dash|[nfbud]air|uair|dair|ember)K$/.test(name);
// 10の試練 から写した振り（弱 4 段と勝ち winB）は、手首とひじを 3 軸でひねるので角度の数字だけが大きく出る。形は元のゲームの本人確認ずみ
// エルフィンの弱 3（突き）は、突き出す直前に腕をひねり返す振りを 7 コマに詰めているので、ひねりの数字がいちばん大きい（見た目は本人確認ずみ）
const COPY = (c, name) => /^jab[1-4]K/.test(name) || (c === 'astral' && /^winB/.test(name)), RA = (c, name) => COPY(c, name) ? 32 : 0;
const eachPose = fn => { for (const c in EXTRA) for (const name in EXTRA[c]) { const p = EXTRA[c][name]; fn(c, name, p); if (p.K) for (const [t, k] of p.K) fn(c, `${name}@${t}`, k); } };
test('関節の角度が、体の動く範囲に収まっている', () => {
  const bad = [];
  eachPose((c, name, p) => { for (const j in p) { const v = p[j]; if (!Array.isArray(v) || typeof v[0] !== 'number') continue; const base = j.replace(/[RL]$/, ''), L = LIM[base];
    if (L && (v[0] < L[0] - RA(c, name) || v[0] > L[1] + RA(c, name))) bad.push(`${c}.${name} ${j} ${L[2]} ${v[0]}°（${L[0]}〜${L[1]}）`);
    if (YAW[base] && Math.abs(v[1] || 0) > YAW[base]) bad.push(`${c}.${name} ${j} ねじり ${v[1]}°（±${YAW[base]}）`); } });
  assert.deepEqual(bad, []);
});
test('動きの途中で、関節が 1 コマに 40° より速く回らない（カクつき）', () => {
  const bad = [];
  for (const c in EXTRA) for (const name in EXTRA[c]) { const K = EXTRA[c][name].K; if (!K) continue;
    for (let i = 1; i < K.length; i++) { const [t0, a] = K[i - 1], [t1, b] = K[i], frames = (t1 - t0) * 60; if (a.B || b.B) continue;
      for (const j in b) { const va = a[j], vb = b[j]; if (!Array.isArray(vb) || !Array.isArray(va)) continue; for (let x = 0; x < 3; x++) { const d = Math.abs((vb[x] || 0) - (va[x] || 0)) / frames; if (d > (c === 'elfin' && name === 'jab3K' ? 150 : COPY(c, name) ? 95 : SWING(name) ? 76 : 40)) bad.push(`${c}.${name} ${t0}→${t1} ${j}[${x}] ${Math.round(d)}°/コマ`); } } } }
  assert.deepEqual(bad, []);
});
test('キーの時刻は前から順に並んでいて、間が 1 コマより短くない', () => {
  for (const c in EXTRA) for (const name in EXTRA[c]) { const K = EXTRA[c][name].K; if (!K) continue; for (let i = 1; i < K.length; i++) assert.ok(K[i][0] - K[i - 1][0] >= (COPY(c, name) ? .5 : 1) / 60 - 1e-9, `${c}.${name} ${K[i - 1][0]}→${K[i][0]}`); }
});
