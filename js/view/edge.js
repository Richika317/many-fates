// 崖ぎわのよろけ と 目を回す動き。どちらも本家の映像を 1 コマずつ追って形と間を写したもの
//   よろけ: アストラル = ロイ（約 1.76 秒で 1 周）、エルフィン = ルフレ（約 1.6 秒。もっと深く、ほぼ水平まで倒れる）
//     背中を見せて武器の腕を後ろ上へ引く → 前へ折れて武器を下へ突き出し、反対の腕と後ろ足を跳ね上げる → 起き上がる
//   目を回す: 立ったまま武器を下げ、左手で顔を押さえて、前へうなだれる ⇔ 後ろへのけぞる
import * as THREE from 'three';
import {solveLeg} from './footlock.js';
import {point} from './aim.js';
import {flow} from './heavy.js';
const v = () => new THREE.Vector3(), T = v(), H = v();
// lead 秒で最初の形に入り、あとは P 秒で 1 周。3 周ぶん並べておき、2 周目の終わりで 1 周もどす（つなぎ目が見えない）
const LOOP = new Map();
const loop = (lead, P, keys, pre = []) => { const K = pre.slice(); for (let c = 0; c < 3; c++) for (const [u, p] of keys) K.push([lead + (c + u) * P, p]); K.push([lead + 3 * P, keys[0][1]]); const c = {raw: 1, plant: false, K: pre.length ? K : flow(K, 1)}; LOOP.set(c, {lead, P}); return c; };
export function loopClock(rig, name) { const c = rig.clip, s = LOOP.get(rig.set[name]); if (c && s) while (c.t > s.lead + 2 * s.P) c.t -= s.P; }

const J = (hips, chest, head, armR, foreR, armL, foreL, legL, shinL, legR, shinR, handR) => ({hips, chest, head, armR, foreR, armL, foreL, legL: [legL, 0, 5], shinL: [shinL, 0, 0], legR: [legR, 0, -7], shinR: [shinR, 0, 0], handR: [handR, 0, 0]});
const teeter = c => c === 'astral' ? loop(.16, 1.76, [
  [0, J([14, -34, 0], [10, -40, 0], [4, 46, 0], [30, 0, -112], [-34, 0, 0], [-42, 0, 34], [-34, 0, 0], -26, 26, 10, 26, 20)],        // 背中を見せて、剣を後ろ上へ引く
  [.17, J([30, -38, 0], [2, -42, 0], [2, 48, 0], [34, 0, -126], [-30, 0, 0], [-34, 0, 40], [-26, 0, 0], -42, 32, 34, 54, 20)],      // 後ろ足が浮く
  [.33, J([54, -18, 0], [2, -16, 0], [-8, 26, 0], [10, 0, -84], [-40, 0, 0], [-20, 0, 40], [-50, 0, 0], -66, 40, 35, 46, 30)],       // 前へ折れはじめる
  [.47, J([58, 22, 0], [16, 44, 0], [-24, -40, 0], [-92, 0, 0], [-12, 0, 0], [26, 0, 96], [-20, 0, 0], -66, 40, 34, 52, 50)],       // 剣を下へ突き出し、左腕と後ろ足が跳ね上がる
  [.60, J([46, 26, 0], [30, 50, 0], [-24, -46, 0], [-84, 0, 0], [-10, 0, 0], [30, 0, 110], [-14, 0, 0], -54, 44, 30, 64, 50)],
  [.76, J([26, 2, 0], [30, 2, 0], [-10, 2, 0], [-44, 0, -10], [-34, 0, 0], [6, 0, 72], [-56, 0, 0], -40, 46, 4, 58, 44)],             // 足を引きもどして起き上がる
  [.90, J([18, -20, 0], [20, -26, 0], [0, 32, 0], [4, 0, -66], [-50, 0, 0], [-26, 0, 34], [-48, 0, 0], -30, 36, -2, 40, 30)],
]) : loop(.16, 1.60, [
  [0, J([10, -36, 0], [8, -40, 0], [4, 46, 0], [16, 0, -100], [-14, 0, 0], [-34, 0, 60], [-60, 0, 0], -20, 20, 8, 20, 10)],
  [.16, J([14, -36, 0], [10, -42, 0], [2, 46, 0], [20, 0, -112], [-12, 0, 0], [-30, 0, 54], [-40, 0, 0], -26, 28, 26, 40, 10)],
  [.32, J([54, -30, 0], [0, -26, 0], [-6, 34, 0], [22, 0, -92], [-20, 0, 0], [-30, 0, 40], [-36, 0, 0], -66, 40, 35, 34, 10)],
  [.47, J([70, 10, 0], [16, 26, 0], [-26, -20, 0], [-50, 0, -14], [-30, 0, 0], [34, 0, 80], [-24, 0, 0], -82, 46, 35, 20, 20)],
  [.60, J([70, 26, 0], [26, 50, 0], [-26, -46, 0], [-92, 0, 0], [-10, 0, 0], [62, 0, 96], [-4, 0, 0], -84, 50, 35, 24, 30)],      // いちばん深い: 体はほぼ水平、左手は真上へ
  [.74, J([54, 18, 0], [38, 34, 0], [-22, -28, 0], [-72, 0, -4], [-20, 0, 0], [44, 0, 88], [-24, 0, 0], -70, 56, 20, 50, 30)],
  [.88, J([28, -10, 0], [30, -14, 0], [-4, 16, 0], [-20, 0, -40], [-40, 0, 0], [-24, 0, 50], [-76, 0, 0], -42, 46, 0, 46, 20)],
]);
const D = (hips, chest, head, armL, foreL, armR, foreR, legL, shinL, legR, shinR, handR) => ({hips, chest, head, armL, foreL, armR, foreR, legL: [legL, 0, 8], shinL: [shinL, 0, 0], legR: [legR, 0, -9], shinR: [shinR, 0, 0], handR: [handR, 0, 0]});
const knees = D([34, -10, 0], [36, -6, 0], [18, 0, 0], [-60, 0, 12], [-40, 0, 0], [-20, 0, -14], [-20, 0, 0], -84, 118, -30, 112, 30);
const dizzy = c => loop(.75, c === 'astral' ? 1.5 : 1.7, [
  [0, D([10, -14, 2], [24, -6, 4], [24, 4, 4], [-72, 0, -16], [-128, 0, 0], [2, 0, -12], [-10, 0, 0], -34, 44, 2, 30, 34)],            // 前へうなだれて、左手で顔を押さえる
  [.22, D([4, -10, 3], [10, -2, 3], [10, 2, 6], [-80, 0, -6], [-122, 0, 0], [10, 0, -14], [-10, 0, 0], -24, 34, 4, 26, 34)],
  [.45, D([-8, -8, -3], [-12, 4, -4], [-14, 0, -8], [-86, 0, 14], [-100, 0, 0], [18, 0, -18], [-12, 0, 0], -12, 26, 10, 22, 34)],       // 後ろへのけぞる
  [.62, D([-6, -8, -4], [-8, 2, -5], [-8, 0, -8], [-84, 0, 8], [-108, 0, 0], [16, 0, -18], [-12, 0, 0], -14, 30, 10, 26, 34)],
  [.82, D([6, -12, -1], [16, -4, 1], [16, 2, 0], [-76, 0, -10], [-126, 0, 0], [6, 0, -14], [-10, 0, 0], -28, 42, 4, 32, 34)],
], [[.10, knees], [.32, knees]]);   // 倒れたあと、手をついて立ち上がるところから
// 武器の向き（[1 周の中の割合, 前へ, 上へ, 奥行き]）: 後ろへ引いたときは後ろ上、倒れたときは前の下をさす
const AIM = {astral: [[0, -.30, .95, -.2], [.20, -.55, .85, -.2], [.36, .45, .35, .8], [.48, .80, -.62, .2], [.62, .72, -.70, .1], [.78, .70, -.25, .7], [.90, .10, .75, .7]],
  elfin: [[0, -.75, .66, -.2], [.18, -.62, .80, -.2], [.34, .20, .40, .9], [.48, .75, -.50, .5], [.62, .88, -.45, .2], [.76, .78, -.40, .4], [.88, .10, .40, .9]]};
export function aimEdge(n, rig, f, w) {
  const c = rig.clip, s = LOOP.get(rig.set.teeterK); if (!c || !s || w <= 0) return; const L = AIM[f.char], u = (Math.max(0, c.t - s.lead) / s.P) % 1; let i = L.length - 1; while (i > 0 && L[i][0] > u) i--;
  const a = L[i], b = L[(i + 1) % L.length], e = (b[0] > a[0] ? b[0] : b[0] + 1) - a[0], k = THREE.MathUtils.smoothstep((u - a[0]) / e, 0, 1), q = j => a[j] + (b[j] - a[j]) * k; point(n, T.set(q(1) * f.face, q(2), q(3) * f.face).normalize(), w);
}
export const EDGE_POSE = c => ({teeterK: teeter(c), dizzyK: dizzy(c)});

// よろけている間、支える左足を台の端に着けておく
export function holdFoot(n, f, w = 1) {
  if (w <= 0) return; const F = n.footL; F.getWorldPosition(H); T.set(f.x / 1000 - f.face * .13, f.y / 1000 + .085, -.05 * f.face).lerp(H, 1 - w);
  const q = F.getWorldQuaternion(new THREE.Quaternion()); solveLeg(n.legL, n.shinL, F, T); F.quaternion.copy(F.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); F.updateMatrixWorld(true);
}

// 頭の上を回る星: 大きな黄色い星 3 つと、あとに引く桃色の光
const STAR = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .50 : 1; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return new THREE.ShapeGeometry(s); })();
export function makeStars() {
  const g = new THREE.Group(); g.visible = false; const flat = c => new THREE.MeshBasicMaterial({color: c, side: THREE.DoubleSide, toneMapped: false});
  g.arc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {t: {value: 0}, a: {value: 0}},
    vertexShader: 'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 p;uniform float t,a;void main(){float r=length(p),q=fract((atan(p.y,p.x)-t)/2.0944),k=pow(1.-q,1.3),w=.05+.20*k,d=1.-smoothstep(w*.5,w,abs(r-.86));vec3 c=mix(vec3(1.,.30,.62),vec3(1.,.78,.40),smoothstep(.30,0.,q));float al=d*k*.95*a;if(al<.01)discard;gl_FragColor=vec4(c,al);}'}));
  g.arc.renderOrder = 6; g.add(g.arc);
  g.stars = [0, 1, 2].map(() => { const s = new THREE.Group(), e = new THREE.Mesh(STAR, flat('#e09a1c')), b = new THREE.Mesh(STAR, flat('#ffe650')); e.scale.setScalar(1.16); b.position.z = .02; s.add(e, b); g.add(s); return s; }); return g;
}
export function starsUpdate(g, on, n, face, dt) {
  g.w = THREE.MathUtils.clamp((g.w || 0) + (on ? 5 : -8) * dt, 0, 1); g.visible = g.w > .01; if (!g.visible) { g.at = null; return; }
  n.head.getWorldPosition(H); H.y += .40; if (!g.at) g.at = H.clone(); else g.at.lerp(H, 1 - Math.exp(-dt * 9)); g.position.copy(g.at); g.t = (g.t || 0) + dt * 4.4; const R = .40;
  g.rotation.set(.40, 0, -.10 * face); g.arc.scale.setScalar(R / .86); g.arc.material.uniforms.t.value = -g.t; g.arc.material.uniforms.a.value = g.w;
  g.stars.forEach((s, i) => { const a = g.t + i * 2.0944; s.position.set(Math.cos(a) * R, 0, -Math.sin(-a) * R); s.rotation.set(0, 0, Math.sin(g.t * 1.3 + i) * .35); s.scale.setScalar(.115 * g.w); });
}

// しゃがみ。本家の映像（全キャラのしゃがみをまとめたもの）のマルスとルフレから写した形
//   アストラル = マルス: 左足を前に着いてひざを胸の高さに、右ひざは床の近くまで落とす。剣は後ろ手に低く下げ、左手はひざの先へ軽く出す
//   エルフィン = ルフレ: ひざを胸につけて背中を丸め、顔は前の床を見る。杖は体の前で低く寝かせ、左ひじを後ろへ高く引く
// どちらも、ゆっくりした呼吸でわずかに上下する
const crouchPose = c => { const p = b => c === 'astral'
    ? J([12 + b, -26, 0], [30 + b * 1.4, -20, 0], [-28 - b * 1.2, 40, 0], [48 + b, 0, -20], [-14, 0, 0], [-62 - b, 0, 20], [-18 + b, 0, 0], -114, 104, -30, 112, 40)
    : J([24 + b, -14, 0], [30 + b * 1.4, -8, 0], [-26 - b, 14, 0], [-14 + b, 0, -8], [-22, 0, 0], [52 + b, 0, 34], [-96, 0, 0], -118, 128, -62, 126, 20);
  const c0 = loop(.12, 1.9, [[0, p(0)], [.45, p(2.6)], [.7, p(1.8)]]); delete c0.plant; return c0; };
export const CROUCH_POSE = c => ({crouchK: crouchPose(c)});
// しゃがんでいる間の武器の向き [前へ, 上へ, 奥行き]
export const CROUCH_AIM = {astral: [.34, -.90, .28], elfin: [.96, -.12, .24]};
