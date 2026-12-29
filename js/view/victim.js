// つかまれている・投げられる側の体の通り道（見た目だけ。当たりや吹っ飛びの計算には関わらない）
// x: 投げる人から前へ何 m、y: 高さ、z: 手前、r: 投げる人から離れる向きへの傾き（ラジアン）
export const HOLD = {x: .74, y: .07, z: 0, r: -.06};
const PATH = {
  f: [[0, HOLD], [.5, {x: .52, y: .12, z: 0, r: -.2}], [1, {x: 1.02, y: .26, z: 0, r: .55}]],                       // 引きつけて、突き放す
  b: [[0, HOLD], [.5, {x: .12, y: .4, z: .62, r: .15}], [1, {x: -.86, y: .34, z: 0, r: -.6}]],                      // 手前を回して、後ろへ放る
  u: [[0, HOLD], [.5, {x: .56, y: .02, z: 0, r: -.12}], [1, {x: .34, y: 1.3, z: 0, r: .7}]],                        // 沈めてから、頭上へ
  d: [[0, HOLD], [.5, {x: .2, y: 1.3, z: 0, r: 1.1}], [1, {x: .85, y: -.58, z: 0, r: 1.45}]],                         // 持ち上げて、地面へ叩きつける
};
export function throwPath(id, u) {
  const K = PATH[id] || PATH.f; u = Math.max(0, Math.min(1, u)); let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++;
  const [t0, a] = K[i], [t1, b] = K[i + 1], q = (u - t0) / (t1 - t0), last = i === K.length - 2, w = last ? q * q : q * q * (3 - 2 * q), o = {};   // 最後は加速したまま手を離す
  for (const k of ['x', 'y', 'z', 'r']) o[k] = a[k] + (b[k] - a[k]) * w; return o;
}
