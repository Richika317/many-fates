// 対戦のカメラ: 生きている全員を、下の％表示と上の時計を避けた範囲に収める。離れたらすぐ引き、寄るのはゆっくり（原作と同じ考え方）
import {SCREEN} from '../sim/match.js';
export const FOV = 30;
const TV = Math.tan(FOV * Math.PI / 360), LIM = {x: SCREEN.x / 1000, y0: SCREEN.y0 / 1000, y1: SCREEN.y1 / 1000};   // 撃墜ラインの少し内側まで追う。その外は虫めがね
const LOW = -.60, HIGH = .86, SIDE = .84, MIN_H = 4.4, MIN_W = 7.4;            // 画面の下端 -1 〜 上端 1 のうち、人を入れる範囲
const cl = (v, a, b) => Math.min(b, Math.max(a, v));
// サドンデス: 人を追わず、撃墜ラインが画面のふちのすぐ内側に見えるように固定して、迫るのに合わせて寄る。横に長い画面でも、人の背丈は切らない
export function fixed(cam, view, dt, aspect) {
  const d = Math.max(view.w / 1000 * 1.045 / (TV * aspect), 2.75 / TV), y = view.y / 1000, k = cam.ready ? 1 - Math.exp(-dt * 8) : 1; cam.ready = true;
  cam.x += (0 - cam.x) * k; cam.y += (y - cam.y) * k; cam.d += (d - cam.d) * k;
}
export function follow(cam, fighters, dt, aspect, tight = false) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0;
  for (const f of fighters) {
    if (f.st === 'dead') continue; n++;
    const x = cl(f.x / 1000, -LIM.x, LIM.x), y = cl(f.y / 1000, LIM.y0, LIM.y1); x0 = Math.min(x0, x - .9); x1 = Math.max(x1, x + .9); y0 = Math.min(y0, y - .15); y1 = Math.max(y1, y + 2.1);
  }
  if (!n) { x0 = -4; x1 = 4; y0 = 0; y1 = 3; }
  const one = fighters.length === 1, h = Math.max(tight ? 2.3 : one ? 3.4 : MIN_H, y1 - y0), w = Math.max(tight ? 3 : one ? 4 : MIN_W, x1 - x0), d = Math.max(h / ((HIGH - LOW) * TV), w / (2 * SIDE * TV * aspect));
  // 上下は、足元が％表示のすぐ上に来るように置く。余りがあれば上に空ける（地上戦で空が見える）
  const spare = (HIGH - LOW) * TV * d - (y1 - y0), tx = (x0 + x1) / 2, ty = y0 - spare * .28 - LOW * TV * d;
  if (!cam.ready) { cam.x = tx; cam.y = ty; cam.d = d; cam.ready = true; return; }
  const a = dt * (d > cam.d ? 15 : 2.6), k = 1 - Math.exp(-a), m = 1 - Math.exp(-dt * 10);
  cam.x += (tx - cam.x) * m; cam.y += (ty - cam.y) * m; cam.d += (d - cam.d) * k;
}
