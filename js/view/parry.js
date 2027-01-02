// ジャストガードの見た目。原作のマルス・パルテナの映像を 1 コマずつ見て合わせた:
//   0〜3F   体の後ろが白く光り、ほどけた盾が弧になって外へ散る
//   3F〜    当たった所に金のふちの白い星。体の後ろから青白い細い光が四方へ飛び、光の粒が散る。画面は少しだけ青く沈む
//   15F〜   星が消え、床を白い風が左右へ走る（水色のぎざぎざにしたら、本人に「なぜか氷が出てる」と言われた）。構えは止まっている間ずっと続き、そのあと立ちへ戻る
import * as THREE from 'three';
export const PARRY = {open: 3, dim: 15, hold: 30, back: 9};   // コマ（60 分の 1 秒）
const V = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a);
// 画面全体を少し青く沈める幕。エフェクトより先に描くので、光はくすまない
function veil(v, n, a) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({transparent: true, depthTest: false, depthWrite: false, uniforms: {a: {value: 0}}, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float a;void main(){gl_FragColor=vec4(.30,.38,.62,a);}'}));
  m.frustumCulled = false; m.renderOrder = 2; v.add(m, n / 60, k => { m.material.uniforms.a.value = a * Math.min(1, k * 8) * (1 - THREE.MathUtils.smoothstep(k, .62, 1)); });
}
// にじむ光の層に入れない（人の体まで白く飛ばさない）。とげの星は、相手の服や武器に隠れない
const plain = q => { q.o.layers.set(0); if (q.o.renderOrder === 9) q.o.material.depthTest = false; return q; };
// foot: 守った人の足元、h: 背の高さ、hit: 当たった所、face: 守った人の向き
export function parryFx(v, foot, h, hit, face, sound) {
  const c = new V(foot.x, foot.y + h * .52, -.7), p = new V(hit.x, hit.y, .55);
  // 当たった所は、体の前・背の高さの中に収める（足先や頭の上で受けても、星が体から離れすぎない）
  p.x = THREE.MathUtils.clamp(p.x, foot.x - h * .62, foot.x + h * .62); if (Math.abs(p.x - foot.x) < h * .3) p.x = foot.x + (p.x === foot.x ? face : Math.sign(p.x - foot.x)) * h * .3; p.y = THREE.MathUtils.clamp(p.y, foot.y + h * .3, foot.y + h * .85);
  const side = Math.sign(p.x - foot.x) || face, out = side > 0 ? 0 : Math.PI;
  plain(v.quad('bloom', 'parry', c, h * 1.05, h * 1.05, 0, 9 / 60, null, 3)); plain(v.quad('peel', 'parry', c.clone().setZ(-.6), h * .95, h * .95, rnd(0, 6), 11 / 60, null, 3));
  const wait = new THREE.Object3D(); let on = false;
  v.add(wait, .2, (k, dt, i) => {
    if (on || i.t < (PARRY.open - .5) / 60) return; on = true;
    veil(v, PARRY.dim, .30);
    v.quad('blades', 'parry', c.clone().setZ(-.55), h * 1.75, h * 1.75, rnd(0, 6), 17 / 60, null, 4); 
    plain(v.quad('thorn', 'flare', p, h * .5, h * .5, out, 12 / 60, null, 9)); v.quad('glow', 'flare', p.clone().setZ(.4), h * .5, h * .5, 0, 12 / 60, null, 6); v.quad('ring', 'flare', p.clone().setZ(.5), h * .25, h * .8, out, 14 / 60, null, 8);
    // 飛び散るのは光の粒だけ（水色のかけらにすると、氷の技に見える）
    for (let n = 0; n < 22; n++) { const a = rnd(0, 6.28); v.D.emit(c.x + Math.cos(a) * h * .3, c.y + Math.sin(a) * h * .3, rnd(-.3, .6), a, rnd(4, 13), n % 3 ? rnd(.010, .018) : rnd(.05, .10), rnd(.2, .5), n % 2 ? 'flare' : 'parry', n % 3 ? 0 : 1, 0, 4); }
    for (let n = 0; n < 16; n++) v.spark(p, out + rnd(-1.2, 1.2), rnd(6, 16), 'flare'); v.glitter(c, 12, h * .8, 'flare', {v: 2});
  });
  // 床を走る風
  const wind = new THREE.Object3D(); let w = false;
  v.add(wind, .5, (k, dt, i) => {
    if (w || i.t < .16) return; w = true;
    v.dust(new V(foot.x, foot.y, 0), 12, {v: 7, size: .3});
    for (const s of [1, -1]) for (let n = 0; n < 2; n++) { const y = foot.y + .07 + n * .12, x = foot.x + s * (.4 + n * .3); v.streak(new V(x, y, -.2), new V(x + s * h * rnd(.7, 1.2), y + .04, -.2), 'flare', .035, rnd(.16, .26)); }
  });
  // 音: 原作の録音の成分（低い当たり + 2.5〜5 kHz の長い金属の響き）に近くなる重ね方
  sound('bash', {v: .55, rate: .9}); sound('shatter', {v: .7, rate: .9}); sound('triple', {v: .8}); sound('crit', {v: .35});
}
// 構えの進み具合 0〜1。t: 受けてからのコマ
export const parryPose = t => t < 0 || t >= PARRY.hold + PARRY.back ? 0 : t < 4 ? 1 - (1 - t / 4) ** 3 : t < PARRY.hold ? 1 : 1 - (t - PARRY.hold) / PARRY.back;
