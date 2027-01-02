// 色ちがい: 布の点の色だけを差しかえる。形・骨・布の動きは元のものを分け合うので、重くならない
// 布の種類は、色合い（H 0〜360）・あざやかさ（S）・明るさ（V）で見分ける。肌・髪・金具・白い布は、どれにも当たらない
import * as THREE from 'three';
const near = (h, a, b) => a <= b ? h >= a && h <= b : h >= a || h <= b;
// リボンは葉っぱと色合いが近い。葉のほうがあざやか（S が高い）なので、そこで分ける
const PART = {
  astral: {cloth: (h, s, v) => v < .40 && s < .27, red: (h, s, v) => near(h, 335, 8) && s > .55},
  elfin: {cloth: (h, s, v) => near(h, 335, 13) && s > .24 && v < .60, lining: (h, s, v) => near(h, 225, 268) && s > .20 && v < .45, ribbon: (h, s, v) => near(h, 80, 155) && s > .14 && s < .45 && (h > 93 || s < .362)},
};
// [元の布の代表の色, 染めたあとの色 1〜3 番, 影の強さ]
const DYE = {
  astral: {cloth: ['#453c3d', ['#36426e', 1], ['#ddd7d2', .42], ['#2c4a3f', 1]], red: ['#8b1630', ['#2a7ebb', .8], ['#5f3ba3', .9], ['#bb5522', .8]]},
  elfin: {cloth: ['#6a3d40', ['#3c4a80', .9], ['#3d3944', .9], ['#b3627a', .6]], lining: ['#38334a', ['#65324c', 1], ['#7c2236', 1], ['#59407a', 1]], ribbon: ['#587256', ['#d2a23a', .7], ['#b32f43', .9], ['#4d9fa6', .8]]},
};
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), lum = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
// c: 画面の色（sRGB, 0〜1）
export function dyeRGB(char, skin, c) {
  if (!skin || !PART[char]) return c; const [r, g, b] = c, v = Math.max(r, g, b), d = v - Math.min(r, g, b), s = v ? d / v : 0; let h = d ? v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d : 0; h = (h * 60 + 360) % 360;
  for (const k in PART[char]) if (PART[char][k](h, s, v)) { const [ref, ...T] = DYE[char][k], [to, gain] = T[skin - 1], t = hex(to), q = 1 + (lum(c) / lum(hex(ref)) - 1) * gain; return t.map(x => q <= 1 ? x * Math.max(0, q) : x + (1 - x) * (1 - 1 / (1 + (q - 1) * .6)) * (x + .25)).map(x => Math.min(1, Math.max(0, x))); }
  return c;
}
const made = new WeakMap(), from = new WeakMap();
export function dyed(g0, char, skin) {
  const g = from.get(g0) || g0, C = g.attributes.color; if (!skin || !C) return g; const key = char + skin; let m = made.get(g); if (!m) made.set(g, m = {}); if (m[key]) return m[key];
  const h = new THREE.BufferGeometry(), a = C.clone(), c = new THREE.Color(), memo = new Map(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); for (const k in g.morphAttributes) h.morphAttributes[k] = g.morphAttributes[k]; h.morphTargetsRelative = g.morphTargetsRelative; h.setIndex(g.index); h.groups = g.groups; h.drawRange = g.drawRange; h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox; h.userData = g.userData;
  for (let i = 0; i < C.count; i++) { const R = C.getX(i), G = C.getY(i), B = C.getZ(i), id = R + ',' + G + ',' + B; let o = memo.get(id); if (!o) { c.setRGB(R, G, B).convertLinearToSRGB(); const s = [c.r, c.g, c.b], t = dyeRGB(char, skin, s); o = t === s ? [R, G, B] : c.setRGB(...t).convertSRGBToLinear().toArray(); memo.set(id, o); } a.setXYZ(i, ...o); }
  a.needsUpdate = true; h.setAttribute('color', a); from.set(h, g); return m[key] = h;
}
// 体と武器のリボンを染める。顔・肌・髪・髪の影には手を出さない
export function dyeAll(root, char, skin) { root.traverse(o => { if (!o.isMesh || !o.geometry.attributes.color) return; const m = o.material, kind = m.userData.kind || '';
    if (kind ? /^(face|skin|hair)/.test(kind) : !(m.defines && m.defines.VC)) return;   // VC: 布の色をうつした輪郭線
    o.geometry = dyed(o.geometry, char, skin); }); }
