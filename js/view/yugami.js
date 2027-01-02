// 景色のゆがみ（10の試練 yugami.js と同じ考え）: 強い一撃が当たった所から、輪が広がりながら画面を少しだけ曲げる。0.24 秒で消える。出ていない間は何も計算しない
import * as THREE from 'three';
export const LIFE = .24, MAX = .018;
// e: 経った割合 0〜1、k: 強さ 0〜1、s: 画面の高さを 1 とした 1m の大きさ → 輪の半径・幅・ずらす量。ずらす量が輪の幅の半分をこえると、絵が折り重なって崩れる
export const wave = (e, k, s) => { const f = 1 - (1 - e) ** 2.2, w = (.62 + .55 * f) * s; return {R: (.5 + 2.9 * f) * s * (.75 + .25 * k), w, a: Math.min(MAX, .27 * w * k * (1 - e) ** 1.2)}; };
export class Warp {
  constructor(renderer, camera) {
    this.r = renderer; this.cam = camera; this.t = 9; this.k = 0; this.wait = 0; this.at = new THREE.Vector3(); this.q = new THREE.Vector3(); this.size = new THREE.Vector2(); this.tex = null;
    this.m = new THREE.ShaderMaterial({depthTest: false, depthWrite: false, toneMapped: false, uniforms: {t: {value: null}, c: {value: new THREE.Vector2()}, as: {value: 1}, R: {value: 0}, w: {value: .05}, a: {value: 0}},
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform vec2 c;uniform float as,R,w,a;void main(){vec2 d=(u-c)*vec2(as,1.);float L=length(d),x=(L-R)/w;if(abs(x)>2.6||L<1e-4)discard;vec2 o=d/L*vec2(1./as,1.)*(x*exp(-x*x)*2.33*a);gl_FragColor=vec4(texture2D(t,clamp(u-o*1.1,0.,1.)).r,texture2D(t,clamp(u-o,0.,1.)).g,texture2D(t,clamp(u-o*.9,0.,1.)).b,1.);}'});
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.s = new THREE.Scene().add(q);
  }
  go(p, k = 1) { if (this.wait > 0 || this.off) return; this.at.copy(p); this.k = k; this.t = 0; this.wait = .3; }
  step(dt) { this.wait -= dt; if (this.t < LIFE) this.t += dt; }
  // 画面に描き終わったあとに呼ぶ。warm: 最初の 1 回だけ、見えない形で準備しておく
  draw(warm = false) {
    if (!warm && (this.t >= LIFE || this.off)) return false; const r = this.r, cam = this.cam, U = this.m.uniforms, q = this.q.copy(this.at).applyMatrix4(cam.matrixWorldInverse), z = -q.z;
    if (!warm) { if (z < .5) return false; q.applyMatrix4(cam.projectionMatrix); if (Math.abs(q.x) > 1.3 || Math.abs(q.y) > 1.3) return false; const v = wave(this.t / LIFE, this.k, .5 / (z * Math.tan(cam.fov * Math.PI / 360))); U.c.value.set(q.x * .5 + .5, q.y * .5 + .5); U.as.value = cam.aspect; U.R.value = v.R; U.w.value = v.w; U.a.value = v.a; } else U.R.value = -9;
    r.getDrawingBufferSize(this.size); const {x, y} = this.size; if (!this.tex || this.tex.image.width !== x || this.tex.image.height !== y) { if (this.tex) this.tex.dispose(); this.tex = new THREE.FramebufferTexture(x, y); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; }
    r.copyFramebufferToTexture(this.tex); U.t.value = this.tex; const ac = r.autoClear; r.autoClear = false; r.render(this.s, cam); r.autoClear = ac; return true;
  }
}
