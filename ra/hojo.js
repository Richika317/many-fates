// 関節の補助骨（肩・ひじ・手首・もものつけ根・ひざ）: 親の骨と曲がる骨の間に、同じ場所から扇のように開く骨を 3 本足す（10の試練 MANABI_3D 55章の案）
// 2 本の骨に半分ずつ付いた皮は、曲げた角度 θ で太さが cos(θ/2) になる（180 度でなくなる）。3 本足すと境目ごとに θ/4 なので、cos(22.5 度) = 92% 残る
import * as THREE from 'three';
const N = 3, VIA = 1.1, R = .014;
// [曲がる骨, その先の骨, 皮を分け合う親, ここまで効かせる, ここで元に戻す, 裏地を沈める量, 中間の向きを寄せる先 [外, 前], 効かせる強さ（1 は太さがそのまま残る。ひじ・ひざは 1 だと角が尖るので、少し元の丸みを混ぜる）]
const JOINTS = [[/^arm[RL]$/, /^fore/, ['chest', 'up'], .07, .125, .009, [.7, .7], 1], [/^fore[RL]$/, /^hand/, ['arm'], .08, .13, 0, [0, 0], .62], [/^hand[RL]$/, /^palm/, ['fore'], .045, .07, 0, [0, 0], 1], [/^leg[RL]$/, /^shin/, ['hips'], .11, .17, 0, [0, .7], .85], [/^shin[RL]$/, /^foot/, ['leg'], .09, .14, 0, [0, 0], .62]];
// 重みを細かい数にしておく（元は 256 段なので、分けると端数が落ちる）
const float = g => { const w = g.attributes.skinWeight; if (w.array instanceof Float32Array && !w.isInterleavedBufferAttribute) return w; const a = new Float32Array(w.count * 4); for (let i = 0; i < w.count; i++) for (let e = 0; e < 4; e++) a[i * 4 + e] = w.getComponent(i, e); const n = new THREE.BufferAttribute(a, 4); g.setAttribute('skinWeight', n); return n; };
// 読み込んだ時に 1 回。重み t = 腕/(胸+腕) を [胸, 1/4, 2/4, 3/4, 腕] の、となりあう 2 本に分け直す。休みの形は変わらない
export function addFan(sc) {
  if (sc.userData.fan) return; sc.userData.fan = 1; sc.updateMatrixWorld(true);
  const arms = []; for (const d of JOINTS) sc.traverse(o => { if (o.isBone && d[0].test(o.name) && o.parent?.isBone) arms.push([o, d]); });
  const F = arms.map(([a, d]) => { const o = []; for (let i = 1; i <= N; i++) { const b = new THREE.Bone(); b.name = 'hj_' + a.name + i; b.position.copy(a.position); b.quaternion.copy(a.quaternion); b.scale.copy(a.scale); b.userData.f = i / (N + 1); b.userData.rq = a.quaternion.toArray(); b.userData.rp = a.position.toArray(); a.parent.add(b); b.updateMatrixWorld(true); o.push(b); } const k = a.children.find(x => d[1].test(x.name)), w = a.parent.getWorldQuaternion(new THREE.Quaternion()).invert(), dir = (k && k.position.lengthSq() > 1e-8 ? k.position.clone().normalize().applyQuaternion(a.quaternion) : new THREE.Vector3(0, -1, 0).applyQuaternion(w)).toArray(), via = new THREE.Vector3(/R$/.test(a.name) ? -d[6][0] : d[6][0], 0, d[6][1]).applyQuaternion(w).toArray(); for (const b of o) Object.assign(b.userData, {dir, via}); return {a, o, d}; });
  const sk = new Map(), done = new Set();
  sc.traverse(m => {
    if (!m.isSkinnedMesh) return; const S = m.skeleton, use = F.filter(f => S.bones.includes(f.a)); if (!use.length) return;
    const n0 = S.bones.length, all = use.flatMap(f => f.o.map(b => [b, S.boneInverses[S.bones.indexOf(f.a)].clone()])); if (!sk.has(S)) sk.set(S, new THREE.Skeleton([...S.bones, ...all.map(x => x[0])], [...S.boneInverses, ...all.map(x => x[1])]));
    const g = m.geometry; if (!done.has(g)) { done.add(g); const J = g.attributes.skinIndex, W = float(g);
      use.forEach((f, q) => {
        const [, , par, NEAR, FAR, SINK, , POW] = f.d, trunk = new Set(par.map(n => S.bones.findIndex(b => b.name === n || b.name === n + f.a.name.slice(-1))).filter(x => x >= 0)), ai = S.bones.indexOf(f.a), o = new THREE.Vector3().setFromMatrixPosition(S.boneInverses[ai].clone().invert()), L = [], p = new THREE.Vector3(), cell = new Map(), key = v => Math.floor(v.x / R) + ',' + Math.floor(v.y / R) + ',' + Math.floor(v.z / R);
        for (let i = 0; i < J.count; i++) {
          const w = new Map(); for (let e = 0; e < 4; e++) { const x = W.getComponent(i, e); if (x > 0) { const k = J.getComponent(i, e); w.set(k, (w.get(k) || 0) + x); } }
          const A = w.get(ai) || 0; let P = 0; for (const k of trunk) P += w.get(k) || 0; if (!A || !P) continue;
          p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m.bindMatrix); const c = {i, w, A, P, t: A / (A + P), p: p.clone()}; L.push(c); const k = key(p); cell.has(k) ? cell.get(k).push(c) : cell.set(k, [c]);
        }
        const Q = g.attributes.normal, X = g.attributes.position, nr = new THREE.Vector3(), d = new THREE.Vector3(), bi = m.bindMatrix.clone().invert();
        // 表と裏地のように重なった布は、重みが少し違うだけで開いた時にずれて、裏地が点々と出る。近くて似た重みどうしをならす
        for (const c of L) { let s = 0, n = 0; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const d of cell.get(key(p.set(c.p.x + x * R, c.p.y + y * R, c.p.z + z * R))) || []) { const l = d.p.distanceTo(c.p); if (l > R || Math.abs(d.t - c.t) > .25) continue; const k = 1 - l / R + .05; s += d.t * k; n += k; } c.s = s / n; }
        for (const {i, w, P, A, s: t0, p} of L) {
          const far = Math.min(1, Math.max(0, (p.distanceTo(o) - NEAR) / (FAR - NEAR))), G = (1 - far * far * (3 - 2 * far)) * POW; if (G < .01) continue;   // 肩から遠い所（ケープのすそ）は布なので、元のまま
          // 裏地（面が関節の方を向いている所）は少し内側へ。補助骨は関節を中心に回るだけなので、内側のものは折れても外へ出ない
          if (Q && SINK) { nr.fromBufferAttribute(Q, i); d.copy(p).sub(o); const len = d.length(), z = -nr.dot(d) / (len * nr.length() || 1); if (z > .1) { const y = Math.min(SINK, len * .3) * G * Math.min(1, z * 2.5); d.multiplyScalar(-y / len).add(p).applyMatrix4(bi); X.setXYZ(i, d.x, d.y, d.z); } }
          const sum = P + A, t = t0 * (N + 1), k = Math.min(N, Math.floor(t)), r = t - k, at = x => x > N ? ai : n0 + q * N + x - 1, add = (b, x) => w.set(b, (w.get(b) || 0) + x), share = [...trunk].map(b => [b, (w.get(b) || 0) / P]);   // at(x): x 番目の骨（1〜3 が補助骨、4 が腕）
          for (const [b, x] of share) if (x) w.set(b, x * P * (1 - G) + (k ? 0 : x * sum * (1 - r) * G)); w.set(ai, A * (1 - G));
          if (k) add(at(k), sum * (1 - r) * G); add(at(k + 1), sum * r * G);
          const E = [...w].filter(x => x[1] > 1e-5).sort((a, b) => b[1] - a[1]), all = E.slice(0, 4).reduce((a, x) => a + x[1], 0); for (let e = 0; e < 4; e++) { J.setComponent(i, e, E[e] ? E[e][0] : 0); W.setComponent(i, e, E[e] ? E[e][1] / all : 0); }
        }
      }); J.needsUpdate = W.needsUpdate = g.attributes.position.needsUpdate = true; }
    m.bind(sk.get(S), m.bindMatrix);
  });
}
const V = () => new THREE.Vector3(), d0 = V(), h = V(), e1 = V(), ax = V(), S1 = new THREE.Quaternion(), S2 = new THREE.Quaternion(), T = new THREE.Quaternion(), I = new THREE.Quaternion(), ONE = new THREE.Quaternion(), D = new THREE.Quaternion();
// 複製したあとに 1 回。腕の回転を 1/4・2/4・3/4 だけまねる。腕の向きが決まったあと、行列を作る時に読むので、毎コマ呼ばなくてよい
// 回転は「腕の向き」と「腕のひねり」に分ける。向きは必ず前か外を通る道（中間の向き h）を通す。回転をまとめて割ると、180 度のあたりで道が入れかわって肩が一瞬うら返る
export function driveFan(root) {
  root.traverse(o => { if (!o.isBone || !/^hj_/.test(o.name)) return; const u = o.userData, arm = o.parent.children.find(b => b.name === o.name.slice(3, -1)); if (!arm) return;
    const rest = new THREE.Quaternion().fromArray(u.rq), inv = rest.clone().invert(), p0 = V().fromArray(u.rp), base = o.updateMatrix, f = u.f;
    o.updateMatrix = function () {
      D.copy(arm.quaternion).multiply(inv); d0.fromArray(u.dir); e1.copy(d0).applyQuaternion(D);
      const c = (1 - d0.dot(e1)) / 2; h.fromArray(u.via).multiplyScalar(VIA * c * c).add(d0).add(e1).normalize(); S1.setFromUnitVectors(d0, h); S2.setFromUnitVectors(h, e1);
      T.copy(S2).multiply(S1).invert().premultiply(D); let t = 2 * Math.atan2(T.x * e1.x + T.y * e1.y + T.z * e1.z, T.w); if (t > Math.PI) t -= 2 * Math.PI; else if (t < -Math.PI) t += 2 * Math.PI;
      const z = Math.min(1, Math.max(0, (Math.abs(t) - 2) / 1.1)); t *= 1 - z * z * (3 - 2 * z);   // ひねりが半回転に近いと、右回りか左回りか決められない。そこでは まねない
      const a1 = d0.angleTo(h), a2 = h.angleTo(e1), g = f * (a1 + a2); if (g <= a1) I.copy(ONE).slerp(S1, a1 > 1e-6 ? g / a1 : 0); else I.copy(ONE).slerp(S2, (g - a1) / a2).multiply(S1);   // 道のりで等しく分ける
      ax.copy(d0).applyQuaternion(I); I.premultiply(T.setFromAxisAngle(ax, t * f));
      o.quaternion.copy(I).multiply(rest); o.position.copy(arm.position).sub(p0).multiplyScalar(f).add(p0); base.call(o);
    }; });
}
