// ステージの見た目。形は js/sim/stage.js のデータから作る（1000 = 1 ワールド単位）
// 天空の祭壇: 白い石と金、つたと花、滝のある浮島、大きな星の輪 / 塔の頂: 夕焼けの中の古い塔、赤い旗、雲から突き出た尖塔
import * as THREE from 'three';
import {Kit, materials, air, tex, canvas, stoneGround, matcap, bake, skyU, SKY, CLOUDS, srgb, rng} from './stagekit.js';
const TAU = Math.PI * 2, DEPTH = 3.6, u = v => v / 1000;

// 色の組み合わせ（ステージごとに変える）
export const LOOKS = {
  altar: {seed: 7, sky: ['#1f5fc4', '#4f9be8', '#a9d6f7', '#f6ecdf'], cloud: ['#ffffff', '#dbe8f8', '#93b2de'], sunC: '#fff0c8', sunAt: [.33, .86], star: 0, haze: '#b9dbf7', low: '#cfe3f6',
    stone: '#ffffff', stone2: '#f0e9f2', gold: '#ffffff', goldCap: ['#fff2b8', '#e9b64a', '#a8702a', '#6b4326'], gemCap: ['#f2ffff', '#7fe0ff', '#3c8ee8', '#2b4fb8'], rock: '#8f86a6', rock2: '#c3b6c4', moss: '#7fb86a', leaf: ['#4f9a56', '#6db563', '#3b7f52', '#8cc870'], flower: '#ffe3ee', cloth: ['#2f62c0', '#f7f2e4', '#e2b049'],
    sun: '#fff3dc', sunI: 2.25, sky2: '#e6f1ff', gnd: '#8f88a8', hemi: 1.45, sunPos: [-9, 22, 16], mote: '#fff6e6'},
  summit: {seed: 23, sky: ['#2a2270', '#7b459c', '#f08a74', '#ffd79a'], cloud: ['#ffd9b0', '#ee9a90', '#99609c'], sunC: '#ffcf86', sunAt: [.585, .47], star: .9, haze: '#e39a92', low: '#d98a92',
    stone: '#ead2c0', stone2: '#c9a59c', gold: '#ffe9cf', goldCap: ['#fff0c0', '#f0a650', '#a85a34', '#5d2c38'], gemCap: ['#fff4e0', '#ff9a6a', '#d8406a', '#6b2472'], rock: '#7a5568', rock2: '#b98a80', moss: '#9a8a5c', leaf: ['#7d8a4a', '#a59a55', '#5f7346', '#c58a4c'], flower: null, cloth: ['#a81f38', '#f6d9a8', '#e8a743'],
    sun: '#ffdcb4', sunI: 2.2, sky2: '#ffe4dc', gnd: '#6b4a78', hemi: 1.3, sunPos: [-9, 20, 15], mote: '#ffcf90'},
};

// ---- 床の模様: 石板、金の細工、中央の紋章（一本の糸が結び合う形） ----
const star = (g, x, y, n, R, r, a0 = 0) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = a0 + i * Math.PI / n, q = i % 2 ? r : R; g[i ? 'lineTo' : 'moveTo'](x + Math.sin(a) * q, y - Math.cos(a) * q); } g.closePath(); };
const circ = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
function goldInk(g, w, h) { const G = g.createLinearGradient(0, 0, w * .5, h); ['#e8bb5c', '#f8dd95', '#d79f42', '#f3d080', '#cf963c', '#f6da92'].forEach((c, i) => G.addColorStop(i / 5, c)); return G; }
function knot(g, x, y, R, lw, col, back) { // 3 つの輪が絡む糸
  const P = t => { const a = t * TAU, r = R * (.62 + .38 * Math.cos(a * 3)); return [x + r * Math.sin(a * 2), y - r * Math.cos(a * 2)]; }, draw = (a, b) => { g.beginPath(); for (let i = 0; i <= 26; i++) { const p = P(a + (b - a) * i / 26); g[i ? 'lineTo' : 'moveTo'](...p); } };
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 12; i++) if ((i % 2) === pass) { draw(i / 12 - .004, (i + 1) / 12 + .004); g.lineCap = 'butt'; g.strokeStyle = back; g.lineWidth = lw * 2; g.stroke(); draw(i / 12 - .012, (i + 1) / 12 + .012); g.strokeStyle = col; g.lineWidth = lw; g.stroke(); }
}
function floorArt(L, gw, dusk) {
  const S = 296, W = Math.round(gw * S), H = Math.round(DEPTH * S);
  return canvas(W, H, g => {
    stoneGround(g, W, H, L.seed * 13, {base: dusk ? [222, 190, 172] : [250, 247, 244], amp: dusk ? 34 : 12, crack: dusk ? 26 : 9, vein: dusk ? 6 : 14, scale: .8}); const ink = goldInk(g, W, H), r = rng(L.seed * 5), cx = W / 2, cy = H / 2, line = (c, w) => { g.strokeStyle = c; g.lineWidth = w; };
    const seam = (x, y, w, h, t) => { g.fillStyle = t < 0 ? `rgba(74,48,96,${-t})` : `rgba(255,250,240,${t})`; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(70,46,84,.45)'; g.fillRect(x, y, w, 3); g.fillRect(x, y, 3, h); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 3, y + 3, w - 3, 2.5); g.fillRect(x + 3, y + 3, 2.5, h); };
    const b = 104;
    if (dusk) { for (let j = 0, y = b; y < H - b; j++, y += (H - 2 * b) / 6) { let x = b - (j % 2) * 90; while (x < W - b) { const w = r(150, 250), X = Math.max(b, x), Q = Math.min(W - b, x + w); if (Q > X) seam(X, y, Q - X, (H - 2 * b) / 6, r(-.2, .12)); x += w; } } }
    else { const n = 24, q = (W - 2 * b) / n, m = 6, k = (H - 2 * b) / m; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = b + i * q, y = b + j * k; seam(x, y, q, k, (i + j) % 2 ? r(-.15, -.09) : r(.02, .16)); if ((i + j) % 2) { g.save(); g.translate(x + q / 2, y + k / 2); g.fillStyle = 'rgba(255,255,255,.32)'; star(g, 0, 0, 4, q * .30, q * .09); g.fill(); g.restore(); } } }
    // ふち: 二重の金線の間に、菱形と丸の連なり
    g.fillStyle = dusk ? 'rgba(122,44,58,.62)' : 'rgba(58,92,166,.50)'; g.fillRect(22, 22, W - 44, b - 34); g.fillRect(22, H - b + 12, W - 44, b - 34); g.fillRect(22, 22, b - 34, H - 44); g.fillRect(W - b + 12, 22, b - 34, H - 44);
    for (const [d, w] of [[16, 9], [b - 8, 7]]) { line('rgba(70,40,50,.4)', w + 4); g.strokeRect(d + 2, d + 3, W - 2 * d, H - 2 * d); line(ink, w); g.strokeRect(d, d, W - 2 * d, H - 2 * d); }
    const orn = (x, y, i) => { g.fillStyle = ink; if (i % 2) { circ(g, x, y, 7); g.fill(); } else { star(g, x, y, 4, 25, 10); g.fill(); g.fillStyle = dusk ? '#8f2a3c' : '#4f7cc6'; circ(g, x, y, 5); g.fill(); } }; const mid = b / 2 + 4, nx = Math.round((W - 2 * mid) / 46 / 2) * 2, ny = Math.round((H - 2 * mid) / 46 / 2) * 2;
    for (let i = 0; i <= nx; i++) for (const y of [mid, H - mid]) orn(mid + i * (W - 2 * mid) / nx, y, i); for (let i = 1; i < ny; i++) for (const x of [mid, W - mid]) orn(x, mid + i * (H - 2 * mid) / ny, i);
    // 紋章
    const med = (x, R, big) => { g.save(); g.fillStyle = dusk ? 'rgba(236,206,186,1)' : 'rgba(247,243,240,1)'; circ(g, x, cy, R); g.fill(); g.fillStyle = dusk ? 'rgba(142,42,60,.78)' : 'rgba(62,104,184,.72)'; circ(g, x, cy, R * .94); g.fill(); g.fillStyle = dusk ? '#ecceba' : '#f7f3f0'; circ(g, x, cy, R * .77); g.fill();
      for (const [q, w] of [[1, 9], [.94, 4], [.77, 6], [.47, 5]]) { line(ink, w * (big ? 1 : .7)); circ(g, x, cy, R * q); g.stroke(); }
      const n = big ? 24 : 12; for (let i = 0; i < n; i++) { const a = i * TAU / n; g.fillStyle = ink; star(g, x + Math.sin(a) * R * .855, cy - Math.cos(a) * R * .855, 4, R * (i % 2 ? .035 : .065), R * .02, a); g.fill(); }
      g.fillStyle = ink; star(g, x, cy, 8, R * .76, R * .30, Math.PI / 8); g.globalAlpha = .55; g.fill(); g.globalAlpha = 1; star(g, x, cy, 8, R * .74, R * .24); g.fill(); g.fillStyle = dusk ? '#8f2a3c' : '#3f68b4'; circ(g, x, cy, R * .45); g.fill(); knot(g, x, cy, R * .36, R * .055, ink, dusk ? '#8f2a3c' : '#3f68b4'); g.restore(); };
    med(cx, (H - 2 * b) * .47, true); for (const s of [-1, 1]) med(cx + s * W * .31, (H - 2 * b) * .30, false);
    // 使いこまれた跡: ふちの暗さ
    const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(60,40,90,.30)'); v.addColorStop(.3, 'rgba(60,40,90,0)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  });
}
// 正面の彫刻の帯: 小さなアーチと円花のくり返し
function frieze(L, w, dusk) { const H = 96, W = Math.min(4096, Math.round(w * 300)); return canvas(W, H, g => { stoneGround(g, W, H, 31, {base: dusk ? [206, 170, 156] : [226, 218, 228], crack: 3}); const ink = goldInk(g, W, H), n = Math.max(3, Math.round(W / 118)), q = W / n; for (let i = 0; i < n; i++) { const x = (i + .5) * q; g.fillStyle = dusk ? '#7f2b3f' : '#4a6cae'; g.beginPath(); g.arc(x, 50, 36, Math.PI, 0); g.lineTo(x + 36, 84); g.lineTo(x - 36, 84); g.closePath(); g.fill(); g.strokeStyle = 'rgba(40,24,60,.45)'; g.lineWidth = 9; g.stroke(); g.strokeStyle = ink; g.lineWidth = 5; g.stroke(); g.fillStyle = ink; for (let j = 0; j < 7; j++) { const a = (j - 3) * .42; g.save(); g.translate(x, 82); g.rotate(a); g.beginPath(); g.ellipse(0, -30, 5.5, 23, 0, 0, TAU); g.fill(); g.restore(); } g.save(); g.translate(x + q / 2, 50); star(g, 0, 0, 4, 19, 7); g.fill(); g.restore(); } g.fillStyle = ink; g.fillRect(0, 0, W, 7); g.fillRect(0, H - 7, W, 7); }); }
// 旗: 上下にふち取り、まん中に糸の紋章
function clothArt(L) { return canvas(256, 640, (g, W, H) => { const [a, b, c] = L.cloth; g.fillStyle = a; g.fillRect(0, 0, W, H); const im = g.createLinearGradient(0, 0, W, 0); [0, .25, .5, .75, 1].forEach((k, i) => im.addColorStop(k, i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(20,0,40,.16)')); g.fillStyle = im; g.fillRect(0, 0, W, H); g.strokeStyle = c; g.lineWidth = 10; g.strokeRect(16, -20, W - 32, H - 40); g.lineWidth = 3; g.strokeRect(32, -20, W - 64, H - 58); g.fillStyle = c; circ(g, W / 2, 250, 84); g.fill(); g.fillStyle = a; circ(g, W / 2, 250, 75); g.fill(); knot(g, W / 2, 250, 58, 9, b, a); g.fillStyle = c; for (const y of [110, 390, 450, 510]) { star(g, W / 2, y, 4, y === 110 ? 30 : 20, 7); g.fill(); } for (let i = 0; i < 8; i++) { star(g, 48 + i * 23, H - 72, 4, 9, 3); g.fill(); } }); }

const glowTex = () => glowTex.t || (glowTex.t = tex(canvas(128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); })));

export function buildStage(view, st, L = LOOKS.altar) {
  const G = new THREE.Group(), dusk = st.id === 'summit', gw = u(st.ground.x1 - st.ground.x0), Dp = u(st.ground.depth), M = materials(L), K = new Kit(L), r = K.r, T = {value: 0}, tick = [];
  const sm = dusk ? 'brick' : 'stone';

  // ---- 戦う床 ----
  const top = new THREE.Mesh(new THREE.PlaneGeometry(gw, DEPTH).rotateX(-Math.PI / 2), air(new THREE.MeshLambertMaterial({map: tex(floorArt(L, gw, dusk))}), L)); top.receiveShadow = true; top.position.y = .001; G.add(top);
  K.at(0, -.10, 0, k => k.box(gw + .02, .098, DEPTH + .02, 'stone', L.stone, {ao: .1})).at(0, -.155, 0, k => k.box(gw - .05, .06, DEPTH - .05, 'gold', L.gold, {ao: 0})).at(0, -.45, 0, k => k.box(gw - .16, .3, DEPTH - .16, 'stone', L.stone2, {ao: .2})).at(0, -.51, 0, k => k.box(gw - .02, .07, DEPTH - .02, 'gold', L.gold, {ao: 0})).at(0, -.63, 0, k => k.box(gw - .22, .13, DEPTH - .3, 'stone', L.stone, {ao: .5}));
  const fz = new THREE.Mesh(new THREE.PlaneGeometry(gw - .16, .285), air(new THREE.MeshLambertMaterial({map: tex(frieze(L, gw, dusk))}), L)); fz.position.set(0, -.30, (DEPTH - .16) / 2 + .004); G.add(fz);
  for (const s of [-1, 1]) K.at(s * (gw / 2 - .16), -.62, DEPTH / 2 - .14, k => { k.box(.34, .54, .3, 'stone', L.stone, {ao: .2}); k.at(0, .30, .17, k => k.lathe([[0, -.13], [.1, 0], [0, .13]], 4, 'gem', '#ffffff', {flat: true, ao: 0})); });
  // 当たり判定と同じ逆三角形の岩。ふちから 1 点へ細くなり、つららのような岩と結晶が下がる
  K.at(0, -.6, 0, k => { k.rock(gw / 2 * (1 - .6 / Dp) - .12, Dp - .55, {seg: 46, rings: 16, rough: .10, zs: (DEPTH - .2) / gw, seed: L.seed, top: L.moss, profile: t => (1 - t) * (.98 + .02 * Math.sin(t * 9)) + .012}); for (const [x, z, h, R, q] of [[-3.1, .7, 1.25, .62, 3], [2.8, .6, 1.5, .66, 5], [-1.2, .9, 1.1, .5, 8], [1.0, .85, 1.0, .45, 9], [4.4, .5, .42, .4, 12], [-4.6, .5, .45, .42, 15]]) k.at(x, -.35 - .1 * q % .3, z, k => k.rock(R, h, {seg: 11, rings: 6, rough: .3, seed: q, profile: t => (1 - t) ** .8})); });
  for (const [x, y, z, s, a] of [[-.5, -3.1, .55, .5, .5], [.35, -3.4, .45, .42, -.4], [0, -3.9, .3, .55, .05], [-2.3, -2.2, 1.0, .34, .5], [2.2, -2.3, 1.0, .36, -.45]]) K.at(x, y, z, k => k.crystal(.2, 1.05, '#ffffff'), {rz: Math.PI + a, rx: -.35, s});
  // ふちから垂れるつた
  if (!dusk) for (const [x, w, n] of [[-5.2, 1.5, 46], [-2.2, .8, 22], [3.4, 1.1, 34], [5.7, .9, 34]]) K.ivy(n, t => { const c = Math.floor(t * 6), v = t * 6 - c; return [x + (c - 2.5) / 5 * w, -.12 - v * (.35 + .75 * Math.abs(Math.sin(c * 2.1 + x))), DEPTH / 2 + .05 - v * .06, 0]; }, {size: .17});

  K.build(M, G);

  // ---- すり抜け床 ----
  for (const p of st.platforms) {
    const w = u(p.x1 - p.x0), x = u(p.x0 + p.x1) / 2, y = u(p.y);
    K.at(x, y, 0, k => { k.at(0, -.075, 0, k => k.box(w, .074, 1.5, 'stone', L.stone, {ao: 0})); k.at(0, -.115, 0, k => k.box(w - .05, .045, 1.45, 'gold', L.gold, {ao: 0})); k.at(0, -.20, 0, k => k.box(w - .2, .09, 1.3, 'stone', L.stone2, {ao: .4})); for (const s of [-1, 1]) k.at(s * (w / 2 - .1), -.25, .66, k => k.lathe([[0, -.2], [.055, -.05], [.075, 0], [.045, .06], [.09, .14]], 10, 'gold', L.gold, {ao: 0})); k.at(0, -.34, 0, k => k.lathe([[0, -.34], [.16, 0], [.10, .14], [0, .16]], 6, 'gem', '#ffffff', {flat: true, ao: 0})); });
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.5).rotateX(-Math.PI / 2), air(new THREE.MeshLambertMaterial({map: tex(canvas(Math.round(w * 260), 390, (g, W, H) => { stoneGround(g, W, H, 17 + x * 3 | 0, {base: dusk ? [220, 190, 172] : [243, 239, 236], crack: 2}); const ink = goldInk(g, W, H); g.fillStyle = dusk ? 'rgba(132,42,60,.62)' : 'rgba(62,104,184,.55)'; g.fillRect(34, 34, W - 68, H - 68); g.fillStyle = dusk ? '#dfc0ac' : '#f4f0ec'; g.fillRect(62, 62, W - 124, H - 124); for (const [d, q] of [[12, 7], [34, 5], [62, 5]]) { g.strokeStyle = ink; g.lineWidth = q; g.strokeRect(d, d, W - 2 * d, H - 2 * d); } g.fillStyle = ink; for (let i = 0; i < 5; i++) { star(g, W * (i + .5) / 5, H / 2, 4, i === 2 ? 74 : 38, i === 2 ? 26 : 12); g.fill(); } }))}), L)); deck.position.set(x, y + .001, 0); deck.receiveShadow = true; G.add(deck);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.1, 1.0), new THREE.MeshBasicMaterial({map: glowTex(), color: dusk ? '#ff9a70' : '#8fd8ff', transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false})); gl.position.set(x, y - .42, -.2); G.add(gl); tick.push(t => { gl.material.opacity = .38 + .12 * Math.sin(t * 1.7 + x); });
  }
  K.build(M, G, true);

  // ---- すぐ奥: 柱と門 ----
  const col = (x, z, h, R, o) => K.at(x, -1.3, z, k => { k.at(0, .1, 0, k => k.rock(R * 3.4, R * 6.5, {seg: 14, rings: 8, rough: .3, seed: x * 3 + 40, top: L.moss, profile: t => (1 - t) ** .7})); k.column(R, h, sm === 'brick' ? 'stone' : 'stone', L.stone, L.gold, o); });
  if (!dusk) {
    col(-9.2, -4.6, 7.6, .46, {ivy: 60}); col(9.2, -4.6, 8.2, .46, {ivy: 74}); col(-6.3, -6.8, 6.4, .4, {}); col(6.3, -6.8, 4.1, .4, {broken: true, ivy: 40});
    // 左の 2 本の柱をつなぐ梁と、そこからこぼれるつた
    K.at(-11.6, 6.25, -4.7, k => k.box(5.6, .62, 1.1, 'stone', L.stone, {ao: .2})).at(-11.6, 6.87, -4.7, k => k.box(5.8, .12, 1.25, 'gold', L.gold, {ao: 0})).ivy(70, t => { const c = Math.floor(t * 9), v = t * 9 - c; return [-13.6 + c * .5, 6.4 - v * (.5 + 1.1 * Math.abs(Math.sin(c * 1.9))), -4.08, 0]; });
  } else {
    // 崩れた塔の壁: 段々に欠けた石積みと、アーチの窓
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = .30 + i * .17, R = 15.5, H = [7.4, 5.2, 6.1, 3.4, 1.7][s > 0 ? i : [1, 0, 3, 2, 4][i]]; K.at(s * Math.sin(Math.PI / 2 - a * .62) * R * .92, -3.4, -Math.sin(a * 1.5) * R * .78 - 1.6, k => { k.box(2.3, H + 2, 1.0, 'brick', L.stone, {ao: .45, flat: true}); k.at(0, H + 2, 0, k => k.box(2.5, .22, 1.2, 'stone', L.stone2, {ao: 0})); for (let j = 0; j < 3; j++) if ((i + j + (s > 0)) % 3) k.at(-.8 + j * .8, H + 2.2, 0, k => k.box(.52, r(.35, .7), 1.0, 'brick', L.stone, {ao: .2})); k.at(0, H * .55 + 1.4, .505, k => { k.box(.9, 1.5, .06, 'rock', '#3a2346', {ao: 0}); k.at(0, 1.5, 0, k => k.add(new THREE.CylinderGeometry(.45, .45, .06, 20).rotateX(Math.PI / 2), 'rock', '#3a2346', {ao: 0})); k.at(0, 1.5, .02, k => k.add(new THREE.TorusGeometry(.52, .07, 6, 20, Math.PI), 'gold', L.gold, {ao: 0})); }); }, {ry: -s * (Math.PI / 2 - a * 1.1) * .62}); }
    for (const s of [-1, 1]) K.at(s * 12.7, -3.3, -7.2, k => { k.rock(6.0, 8.5, {seg: 26, rings: 12, rough: .26, zs: .8, seed: 70 + s, profile: t => (1 - t) ** .75}); k.at(s * 2.4, -2, 3.2, k => k.rock(2.0, 4.2, {seg: 14, rings: 8, rough: .3, seed: 81 + s})); });
    col(-6.6, -5.2, 6.8, .46, {}); col(6.6, -5.2, 6.8, .46, {}); col(-3.4, -8.2, 3.2, .4, {broken: true}); col(3.9, -8.4, 2.2, .4, {broken: true});
  }
  K.build(M, G);

  // ---- 旗 ----
  const cm = new THREE.ShaderMaterial({side: 2, uniforms: {t: T, m: {value: tex(clothArt(L), {colorSpace: ''})}, hz: {value: srgb(L.haze)}}, vertexShader: 'uniform float t;varying vec2 u;varying float s;varying float z;void main(){u=uv;vec3 p=position;float d=1.-uv.y;vec4 w=modelMatrix*vec4(0.,0.,0.,1.);float a=d*5.2-t*2.3+w.x;p.z+=sin(a)*.20*d+sin(a*2.1+uv.x*3.)*.06*d;p.x+=sin(t*.9+w.x)*.10*d*d;s=cos(a)*.5*d+cos(a*2.1+uv.x*3.)*.3*d;z=w.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: 'uniform sampler2D m;uniform vec3 hz;varying vec2 u;varying float s;varying float z;void main(){if(u.y<.10-.10*(1.-abs(u.x*2.-1.)))discard;vec3 c=texture2D(m,u).rgb*(1.+s*.34);gl_FragColor=vec4(mix(c,hz,1.-exp(-max(0.,-z-3.)*.021)),1.);}'});
  const flag = (x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 8, 28).translate(0, -h / 2, 0), cm); m.position.set(x, y, z); G.add(m); K.at(x, y, z, k => { k.at(0, 0, 0, k => k.add(new THREE.CylinderGeometry(.045, .045, w + .4, 10).rotateZ(Math.PI / 2), 'gold', L.gold, {ao: 0})); for (const s of [-1, 1]) k.at(s * (w / 2 + .22), 0, 0, k => k.add(new THREE.SphereGeometry(.1, 12, 10), 'gold', L.gold, {ao: 0})); }); };
  if (dusk) { flag(-6.6, 4.9, -4.3, 1.15, 3.2); flag(6.6, 4.9, -4.3, 1.15, 3.2); } else { flag(-11.2, 6.2, -4.0, 1.1, 2.9); }

  // ---- 星の輪: 目もりと文字の入った 3 重の輪が、ゆっくり回る ----
  const RC = dusk ? [0, 6.4, -17] : [0, 6.6, -13], ringG = new THREE.Group(); ringG.position.set(...RC); G.add(ringG); const parts = [];
  const ringOf = (R, w, n, tilt, sp) => { const g = new THREE.Group(), k = new Kit(L), sec = [[R - w, -w * .28], [R - w * .7, -w * .5], [R + w * .7, -w * .5], [R + w, -w * .28], [R + w, w * .28], [R + w * .7, w * .5], [R - w * .7, w * .5], [R - w, w * .28], [R - w, -w * .28]]; k.at(0, 0, 0, k => k.add(new THREE.LatheGeometry(sec.map(p => new THREE.Vector2(...p)), 128), 'gold', L.gold, {ao: 0}), {rx: Math.PI / 2});
    for (let i = 0; i < n; i++) k.at(0, 0, 0, k => k.at(0, R - w, 0, k => k.box(.04, i % 5 ? -w * .9 : -w * 2.2, .05, 'gold', L.gold, {ao: 0})), {rz: i * TAU / n}); for (let i = 0; i < 12; i++) k.at(0, 0, 0, k => { k.at(0, R, w * .46, k => k.lathe([[0, -.05], [w * .55, 0], [0, w * .4]], 6, 'gem', '#ffffff', {flat: true, ao: 0})); }, {rz: i * TAU / 12}); k.build(M, g); g.rotation.set(...tilt); ringG.add(g); parts.push([g, sp]); return g; };
  const RS = dusk ? 1.15 : 1; ringOf(6.0 * RS, .26, 120, [0, 0, 0], .035); ringOf(4.85 * RS, .16, 72, [.32, .42, 0], -.06); ringOf(3.7 * RS, .11, 48, [-.5, -.35, 0], .09); tick.push((t, dt) => { for (const [g, s] of parts) g.rotateZ(dt * s); });
  // 運命の糸: 輪から空へのびる細い光の線
  { const P = [], q = rng(91); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, R = 6.0 * RS, x = Math.cos(a) * R, y = Math.sin(a) * R, X = x * q(1.6, 3.4) + q(-5, 5), Y = 34 + q(-6, 8), Z = q(-14, 2); let p = null; for (let j = 0; j <= 14; j++) { const k = j / 14, e = k * k * .55 + k * .45, c = [x + (X - x) * e + Math.sin(k * 5 + i) * .5 * k, y + (Y - y) * k, Z * k]; if (p) P.push(...p, ...c); p = c; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({color: dusk ? '#ffd9a0' : '#fffbe8', transparent: true, opacity: dusk ? .5 : .6, blending: THREE.NormalBlending, depthWrite: false})); ringG.add(m); tick.push(t => { m.material.opacity = (dusk ? .42 : .5) + .14 * Math.sin(t * .8); }); }

  // ---- 遠くの浮島と塔 ----
  const fall = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: 2, uniforms: {t: T, hz: {value: srgb(L.haze)}}, vertexShader: 'varying vec2 u;varying float z;void main(){u=uv;vec4 w=modelMatrix*vec4(position,1.);z=w.z;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'uniform float t;uniform vec3 hz;varying vec2 u;varying float z;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){float y=1.-u.y;float a=n(vec2(u.x*11.,u.y*5.+t*1.6))*.6+n(vec2(u.x*26.,u.y*9.+t*2.5))*.4;float e=smoothstep(0.,.18,u.x+a*.08)*smoothstep(1.,.82,u.x-a*.08);vec3 c=mix(vec3(.62,.82,.98),vec3(1.),smoothstep(.35,.62,a));c=mix(c,hz,1.-exp(-max(0.,-z-3.)*.018));gl_FragColor=vec4(c,e*(.62+.38*smoothstep(.3,.6,a))*smoothstep(1.,.45,y+a*.2));}'});
  const far = [], isl = (x, y, z, s, kind) => { const g = new THREE.Group(), k = new Kit({...L, seed: Math.abs(x * 31 | 0) + 5}), q = k.r; k.rock(s, s * 1.7, {seg: 22, rings: 11, rough: .34, seed: x + 60, top: L.moss, profile: t => (1 - t) ** .62 * (.86 + .14 * Math.cos(t * 7))}); k.at(0, .02, 0, k => k.lathe([[s * .97, -.1 * s], [s * 1.0, 0], [s * .8, .06 * s], [0, .1 * s]], 22, 'leaf', L.moss, {ao: .35}));
    if (kind === 'temple') { k.at(0, s * .07, 0, k => { k.box(s * 1.1, s * .07, s * .8, 'stone', L.stone); for (let i = 0; i < 6; i++) for (const d of [-1, 1]) k.at((i - 2.5) * s * .19, s * .07, d * s * .3, k => k.lathe([[s * .035, 0], [s * .03, s * .5]], 10, 'stone', L.stone)); k.at(0, s * .57, 0, k => k.box(s * 1.12, s * .07, s * .8, 'stone', L.stone2)); k.at(0, s * .64, 0, k => k.add(new THREE.CylinderGeometry(.001, s * .62, s * .26, 4, 1).rotateY(Math.PI / 4).scale(1.28, 1, .92), 'stone', L.cloth[0], {flat: true, ao: .1})); }); }
    else if (kind === 'dome') { k.at(0, s * .07, 0, k => { k.lathe([[s * .5, 0], [s * .5, s * .08], [s * .4, s * .08], [s * .4, s * .5], [s * .46, s * .52], [s * .46, s * .6], [s * .38, s * .62]], 26, 'stone', L.stone); k.at(0, s * .62, 0, k => k.lathe([[s * .38, 0], [s * .37, s * .12], [s * .28, s * .28], [s * .12, s * .37], [s * .03, s * .4], [s * .02, s * .62], [0, s * .66]], 26, 'gold', L.gold, {ao: .1})); }); }
    for (let i = 0; i < 9; i++) { const a = q(TAU), R = q(.5, .85) * s, h = q(.18, .36) * s; k.at(Math.cos(a) * R, s * .05, Math.sin(a) * R, k => { for (let j = 0; j < 3; j++) k.at(0, h * (.2 + j * .26), 0, k => k.lathe([[h * (.34 - j * .08), 0], [h * (.18 - j * .04), h * .22], [0, h * .46]], 7, 'leaf', L.leaf[(i + j) % 4], {flat: true, ao: .4})); }); }
    k.build(M, g); if (kind !== 'tree' && !dusk) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s * .34, s * 2.7).translate(0, -s * 1.34, 0), fall); m.position.set(s * .42, s * .03, s * .84); g.add(m); } g.position.set(x, y, z); g.traverse(o => { o.castShadow = o.receiveShadow = false; }); G.add(g); far.push([g, y, x]); };
  if (!dusk) { isl(-25, 5.5, -34, 4.4, 'temple'); isl(24, 9.5, -42, 4.6, 'dome'); isl(-15, 13.5, -62, 4.6, 'dome'); isl(44, 2, -52, 5.5, 'temple'); isl(-50, 12, -70, 7, 'temple'); isl(13, 1.0, -30, 1.7, 'tree'); isl(-11.5, .4, -24, 1.3, 'tree'); isl(33, 17, -80, 5, 'tree'); }
  else {
    const k = new Kit(L), q = k.r; for (const [x, z, h, R] of [[-21, -34, 15, 1.9], [-33, -48, 23, 2.6], [-12, -56, 17, 2.0], [19, -40, 13, 1.7], [37, -46, 26, 3.0], [52, -70, 24, 3.2], [-56, -74, 27, 3.4], [11, -74, 20, 2.2], [27, -84, 27, 2.6]]) k.at(x, -13, z, k => { k.lathe([[R * 1.35, 0], [R * 1.1, h * .3], [R, h * .32], [R * .93, h * .74], [R * 1.25, h * .79], [R * 1.28, h * .85], [R * .9, h * .85], [R * .86, h * .95], [R * 1.05, h * .97]], 12, 'brick', L.stone, {flat: true, ao: .4, uv: .2}); k.at(0, h * .97, 0, k => { k.lathe([[R * 1.12, 0], [R * .62, R * 1.5], [R * .2, R * 3.6], [0, R * 4.6]], 12, 'stone', L.cloth[0], {flat: true, ao: .25}); k.at(0, R * 4.5, 0, k => k.lathe([[.0, 0], [.13, .2], [.03, .5], [0, 1.5]], 8, 'gold', L.gold)); }); for (let i = 0; i < 12; i++) k.at(0, h * .85, 0, k => k.at(0, 0, R * 1.18, k => k.box(R * .3, R * .34, R * .18, 'stone', L.stone)), {ry: i * TAU / 12}); for (const y of [.42, .56, .68]) for (let i = 0; i < 5; i++) k.at(0, h * y, 0, k => k.at(0, 0, R * .985, k => k.box(R * .15, R * .42, .06, 'win', '#ffe6a0', {ao: 0})), {ry: (i - 2) * .62 + y * 2}); });
    // 塔と塔をつなぐ細い橋
    k.at(-27, -2.2, -41, k => { k.box(15, .35, .9, 'stone', L.stone); for (let i = 0; i < 4; i++) k.at(-5.4 + i * 3.6, 0, 0, k => k.add(new THREE.TorusGeometry(1.6, .22, 6, 18, Math.PI), 'stone', L.stone2)); }, {ry: .86});
    const g = k.build({...M, win: new THREE.MeshBasicMaterial({color: '#ffdf94'})}, new THREE.Group()); g.traverse(o => { o.castShadow = o.receiveShadow = false; }); G.add(g); isl(-17, 6, -30, 2.0, 'tree'); isl(22, 13, -52, 2.6, 'tree');
  }
  tick.push(t => { for (const [g, y, x] of far) g.position.y = y + Math.sin(t * .3 + x) * .35; });
  K.build(M, G);

  // ---- 空・雲海・舞うもの（絵は最初に表示するときに作る） ----
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(560, 300), new THREE.MeshBasicMaterial({depthWrite: false})); sky.position.set(0, 2, -300); sky.renderOrder = -10; G.add(sky);
  const N = 32, cg = new THREE.InstancedBufferGeometry(), cp = [], cs = [], q = rng(L.seed * 3 + 1), base = new THREE.PlaneGeometry(1, 1); cg.index = base.index; cg.attributes.position = base.attributes.position; cg.attributes.uv = base.attributes.uv; const list = [];
  for (let i = 0; i < N; i++) { const k = i / N, z = -112 + k * 92, w = (20 + q(13)) * (.75 + (1 - k) * .9); list.push([q(-1, 1) * (34 + (1 - k) * 62), -9.5 - k * 3.2 + (1 - k) * 4 + q(-1.4, 1.4), z, w, i % 8]); } list.sort((a, b) => a[2] - b[2]); for (const [x, y, z, w, id] of list) { cp.push(x, y, z); cs.push(w, id); } cg.setAttribute('o', new THREE.InstancedBufferAttribute(new Float32Array(cp), 3)); cg.setAttribute('s', new THREE.InstancedBufferAttribute(new Float32Array(cs), 2)); cg.instanceCount = N;
  const clm = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {m: {value: null}, t: T, hz: {value: srgb(L.haze)}}, vertexShader: 'attribute vec3 o;attribute vec2 s;uniform float t;varying vec2 u;varying float z,e;void main(){float R=36.+(-20.-o.z)*.67+s.x*.6;float x=mod(o.x+t*(.22+fract(s.x)*.25)+R,2.*R)-R;e=smoothstep(R,R*.86,abs(x));z=o.z;u=(vec2(mod(s.y,4.),floor(s.y/4.))+uv)*vec2(.25,.5);vec3 p=vec3(x,o.y,o.z)+vec3(position.x*s.x,position.y*s.x*.62,0.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'uniform sampler2D m;uniform vec3 hz;varying vec2 u;varying float z,e;void main(){vec4 c=texture2D(m,u);if(c.a<.01)discard;c.rgb=mix(c.rgb,hz,1.-exp(-max(0.,-z-10.)*.007));gl_FragColor=vec4(c.rgb,c.a*e*.96);}'});
  const clouds = new THREE.Mesh(cg, clm); clouds.frustumCulled = false; clouds.renderOrder = 1; G.add(clouds);
  // 花びら（祭壇）と火の粉（塔）
  { const n = 70, g = new THREE.InstancedBufferGeometry(), a = [], w = rng(5); g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.uv = base.attributes.uv; for (let i = 0; i < n; i++) a.push(w(-13, 13), w(-3, 9), w(-7, 1.6), w(1)); g.setAttribute('o', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: 2, blending: dusk ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: {t: T, c: {value: srgb(L.mote)}, d: {value: srgb(dusk ? '#ff7a48' : '#ffc9dc')}}, vertexShader: `attribute vec4 o;uniform float t;varying vec2 u;varying float k;void main(){u=uv*2.-1.;k=o.w;float q=t*(.35+o.w*.4);vec3 p=o.xyz;p.x=mod(p.x+q*${dusk ? '.5' : '1.3'}+13.,26.)-13.;p.y=${dusk ? 'mod(p.y+q*1.1+3.,12.)-3.' : '9.-mod(9.-p.y+q*.8,12.)'};p.x+=sin(t*1.1+o.w*40.)*.35;p.y+=sin(t*.8+o.w*30.)*.2;float a=t*(1.+o.w*2.)+o.w*50.;vec2 v=position.xy*${dusk ? '(.03+.05*o.w)' : 'vec2(.13,.085)*(.7+.6*o.w)*vec2(1.,.35+.65*abs(sin(a*1.3)))'};v=mat2(cos(a),sin(a),-sin(a),cos(a))*v;gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.)+vec4(v,0.,0.));}`, fragmentShader: `uniform vec3 c,d;varying vec2 u;varying float k;void main(){${dusk ? 'float a=1.-smoothstep(.2,1.,length(u));gl_FragColor=vec4(mix(d,c,a),a*.9);' : 'float w=(1.-u.x*u.x)*(.55+.45*u.x)*1.1;float a=smoothstep(.0,.10,w-abs(u.y));if(a<.01)discard;gl_FragColor=vec4(mix(d,c,.5+.5*u.x),a*.92);'}}`})); m.frustumCulled = false; m.renderOrder = 3; G.add(m); }
  // ななめに差しこむ光のすじ
  { const g = new THREE.Group(), sh = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, uniforms: {t: T, c: {value: srgb(L.sunC)}}, vertexShader: 'varying vec2 u;varying float w;void main(){u=uv;vec4 q=modelMatrix*vec4(position,1.);w=modelMatrix[3].x;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: 'uniform vec3 c;uniform float t;varying vec2 u;varying float w;void main(){float a=sin(u.x*3.1416);a*=a*smoothstep(0.,.5,u.y)*smoothstep(1.,.75,u.y);gl_FragColor=vec4(c,a*(.085+.045*sin(t*.5+w*2.)));}'}); for (const [x, w] of [[-9, 2.2], [-5.2, 1.1], [-.5, 2.8], [4.4, 1.3], [8.8, 2.4]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 26), sh); m.position.set(x, 6, -7.5); m.rotation.z = dusk ? -.75 : -.42; m.renderOrder = 2; g.add(m); } G.add(g); }

  view.scene.add(G); let made = false; const aimV = new THREE.Vector3();
  // 重いとき用: 重なって描く量の多い光のすじ・舞うもの・石の凹凸をやめる
  const extra = G.children.filter(o => o.renderOrder >= 2 || o.type === 'Group' && o.children[0]?.renderOrder === 2);
  const bumps = {stone: M.stone.bumpMap, brick: M.brick.bumpMap};
  return {group: G, look: L, lite({bump = false, extra: ex = false} = {}) { for (const o of extra) o.visible = ex; cg.instanceCount = ex ? N : 18; for (const k of ['stone', 'brick']) { const q = bump ? bumps[k] : null; if (M[k].bumpMap !== q) { M[k].bumpMap = q; M[k].needsUpdate = true; } } }, update(dt) {
    if (!made) { made = true; const U = skyU(L); sky.material.map = bake(view.renderer, 3072, 1424, SKY, U); sky.material.map.colorSpace = ''; sky.material.toneMapped = false; sky.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', ''); }; sky.material.needsUpdate = true; clm.uniforms.m.value = bake(view.renderer, 2048, 1024, CLOUDS, U); }
    T.value += dt; for (const f of tick) f(T.value, dt);
    // 空の絵はカメラの向きに合わせて少しずれ、どこを見ても端が出ないようにする
    const c = view.camera; c.getWorldDirection(aimV); const k = (-300 - c.position.z) / Math.min(-.2, aimV.z), cx = c.position.x + aimV.x * k, cy = c.position.y + aimV.y * k; sky.position.x = cx * .86; sky.position.y = 2 + THREE.MathUtils.clamp((cy + 8) * .72, -60, 90);
  }};
}
// そのステージの光をあてる
export function lightStage(view, L) { view.sun.color.set(L.sun); view.sun.intensity = L.sunI; view.sun.position.set(...L.sunPos); view.hemi.color.set(L.sky2); view.hemi.groundColor.set(L.gnd); view.hemi.intensity = L.hemi; }
