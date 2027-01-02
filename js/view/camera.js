// 対戦のカメラ: 生きている全員を、下の％表示と上の時計を避けた範囲に収める。離れたらすぐ引き、寄るのはゆっくり（原作と同じ考え方）
export const FOV = 30;
const TV = Math.tan(FOV * Math.PI / 360);
const LOW = -.60, HIGH = .74, SIDE = .74, MIN_H = 4.9, MIN_W = 9.6;   // 人を入れる範囲（画面の下端 -1 〜 上端 1）。原作の映像で測った: 近くにいても画面の高さは背の約 4.3 倍、頭の上は画面の 1〜2 割あく
const cl = (v, a, b) => Math.min(b, Math.max(a, v));
// サドンデス: 人を追わず、画面を固定して、迫るのに合わせて寄る。横に長い画面でも、人の背丈は切らない
export function fixed(cam, view, dt, aspect, low = LOW) {
  const d = Math.max(view.w / 1000 / (TV * aspect), 2.75 / TV), y = Math.min(view.y / 1000, -low * TV * d), k = cam.ready ? 1 - Math.exp(-dt * 8) : 1; cam.ready = true;
  cam.x += (0 - cam.x) * k; cam.y += (y - cam.y) * k; cam.d += (d - cam.d) * k;
}
export function follow(cam, fighters, dt, aspect, tight = false, low = LOW, lim = null) {   // low: ％表示の上のふち（スマホでは表示が大きいぶん高い）
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0;
  const B = lim ? {x: lim.x / 1000, y0: lim.y0 / 1000, y1: lim.y1 / 1000} : {x: 15, y0: -5, y1: 11};
  for (const f of fighters) {
    if (f.st === 'dead') continue; n++;
    const x = cl(f.x / 1000, -B.x, B.x), y = cl(f.y / 1000, B.y0, B.y1); x0 = Math.min(x0, x - .9); x1 = Math.max(x1, x + .9); y0 = Math.min(y0, y - .15); y1 = Math.max(y1, y + 2.1);
  }
  if (!n) { x0 = -4; x1 = 4; y0 = 0; y1 = 3; }
  const one = fighters.length === 1, h = Math.max(tight ? 2.3 : one ? 3.4 : MIN_H, y1 - y0), w = Math.max(tight ? 3 : one ? 4 : MIN_W, x1 - x0); let d = Math.max(h / ((HIGH - low) * TV), w / (2 * SIDE * TV * aspect)); d = Math.min(d, B.x / (TV * aspect), aspect > 1.2 ? (B.y1 - B.y0) / (2 * TV) : 1e9);
  // 上下は、足元が％表示のすぐ上に来るように置く。余りがあれば上に空ける（地上戦で空が見える）
  const spare = (HIGH - low) * TV * d - (y1 - y0); let tx = (x0 + x1) / 2, ty = y0 - spare * .28 - low * TV * d;
  // 原作と同じく、画面のふちは決まった限界（cam）より外へ出ない。限界から撃墜ラインまでは、いつも画面の外になる
  const hw = TV * d * aspect, hh = TV * d; tx = cl(tx, hw - B.x, B.x - hw); if (2 * hh <= B.y1 - B.y0) ty = cl(ty, B.y0 + hh, B.y1 - hh);
  if (!cam.ready) { cam.x = tx; cam.y = ty; cam.d = d; cam.ready = true; return; }
  const a = dt * (d > cam.d ? 15 : 2.6), k = 1 - Math.exp(-a), m = 1 - Math.exp(-dt * 10);
  cam.x += (tx - cam.x) * m; cam.y += (ty - cam.y) * m; cam.d += (d - cam.d) * k;
}
