// ステージの見た目。形は js/sim/stage.js のデータから作る（1000 = 1 ワールド単位）
import * as THREE from 'three';

const toon = (c, o = {}) => new THREE.MeshToonMaterial({color: c, ...o});
// 角を少し不ぞろいにした岩（決まった乱数で、毎回同じ形）
function rock(rTop, rBot, h, seg, seed) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 3), p = g.attributes.position; let s = seed;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > h / 2 - .01) continue; const k = .86 + r() * .28; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}

// look: 色の組み合わせ（ステージごとに変える）
export const LOOKS = {altar: {slab: '#e9e4f2', trim: '#d9b56a', rock: '#7d7696', col: '#cfc8e2', halo: '#ffe9b0'}, summit: {slab: '#f3e2d0', trim: '#c9684a', rock: '#8a6a6a', col: '#e6cdb8', halo: '#ffc9a0'}};
export function buildStage(scene, st, L = LOOKS.altar) {
  const G = new THREE.Group(), u = v => v / 1000;
  const gw = u(st.ground.x1 - st.ground.x0), DEPTH = 3.6;
  // 祭壇の床: 白い石の板と金のふち
  const slab = new THREE.Mesh(new THREE.BoxGeometry(gw, .5, DEPTH), toon(L.slab)); slab.position.y = -.25; slab.receiveShadow = true; G.add(slab);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(gw + .12, .14, DEPTH + .12), toon(L.trim)); trim.position.y = -.1; trim.receiveShadow = true; G.add(trim);
  for (let i = -4; i <= 4; i++) { const line = new THREE.Mesh(new THREE.BoxGeometry(.05, .02, DEPTH), toon('#bcb4d0')); line.position.set(i * gw / 9, .005, 0); G.add(line); }
  // 床の中央の紋章
  const sig = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.3, 48), new THREE.MeshBasicMaterial({color: '#f6dfa0', transparent: true, opacity: .8, side: 2})); sig.rotation.x = -Math.PI / 2; sig.position.y = .012; G.add(sig);
  const sig2 = new THREE.Mesh(new THREE.RingGeometry(.55, .62, 6), sig.material); sig2.rotation.x = -Math.PI / 2; sig2.position.y = .012; G.add(sig2);
  // 浮島の下の岩
  const under = new THREE.Mesh(rock(gw / 2, gw * .16, u(st.ground.depth) + 1.4, 11, 7), toon(L.rock)); under.scale.z = DEPTH / gw * 1.05; under.position.y = -.5 - (u(st.ground.depth) + 1.4) / 2; under.castShadow = true; G.add(under);
  const tip = new THREE.Mesh(rock(gw * .16, .3, 4.5, 8, 21), toon('#6a6384')); tip.scale.z = .6; tip.position.y = under.position.y - (u(st.ground.depth) + 1.4) / 2 - 2.2; G.add(tip);
  // すり抜け床: 薄い石の板が光の輪で浮いている
  for (const p of st.platforms) {
    const w = u(p.x1 - p.x0), x = u(p.x0 + p.x1) / 2, y = u(p.y);
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, .14, 1.5), toon('#f1edf8')); top.position.set(x, y - .08, 0); top.receiveShadow = true; top.castShadow = true; G.add(top);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(w + .08, .05, 1.58), toon('#d9b56a')); edge.position.set(x, y - .17, 0); G.add(edge);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(w * .9, 1.2), new THREE.MeshBasicMaterial({color: '#9fd0ff', transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false, side: 2})); glow.rotation.x = -Math.PI / 2; glow.position.set(x, y - .24, 0); G.add(glow);
  }
  // 奥の飾り: 折れた柱と大きな輪
  const colM = toon(L.col);
  for (const [x, h, z] of [[-8.6, 7.5, -4.5], [-5.4, 5.2, -5.5], [5.4, 6, -5.5], [8.6, 8.2, -4.5]]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(.42, .48, h, 10), colM); c.position.set(x, h / 2 - 1.5, z); c.castShadow = true; G.add(c);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.15, .28, 1.15), colM); cap.position.set(x, h - 1.4, z); G.add(cap);
    const base = new THREE.Mesh(rock(1, .3, 2.6, 7, 3 + x * 5 | 0), toon('#7d7696')); base.position.set(x, -3, z); G.add(base);
  }
  const halo = new THREE.Mesh(new THREE.TorusGeometry(5.6, .12, 8, 72), new THREE.MeshBasicMaterial({color: L.halo})); halo.position.set(0, 5.4, -9); G.add(halo);
  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(4.3, .05, 6, 60), new THREE.MeshBasicMaterial({color: '#fff6dc'})); halo2.position.set(0, 5.4, -9); G.add(halo2);
  // 遠くに浮かぶ小さな島
  const far = [];
  for (const [x, y, z, s] of [[-30, 2, -40, 4], [26, 9, -55, 6], [-18, 14, -70, 5], [40, -2, -35, 3.5], [-44, 8, -60, 5], [8, -6, -45, 3]]) {
    const m = new THREE.Mesh(rock(s, s * .2, s * 1.4, 8, 31 + x | 0), toon('#8f8ab0')); m.position.set(x, y, z); G.add(m);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(s, s, .3, 8), toon('#cfe6c2')); t.position.set(x, y + s * .7, z); G.add(t); far.push([m, t, y, x]);
  }
  scene.add(G);
  let T = 0;
  return {group: G, update(dt) { T += dt; halo.rotation.z = T * .05; halo2.rotation.z = -T * .08; for (const [m, t, y, x] of far) { const o = Math.sin(T * .3 + x) * .5; m.position.y = y + o; t.position.y = y + o + m.geometry.parameters.height / 2; } }};
}
