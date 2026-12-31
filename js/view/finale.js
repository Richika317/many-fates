// 勝ちポーズが決まった瞬間の集中線。原作のリザルト（マルス。YouTube ZPYjAPoPHyg の 1610.3〜1611.9 秒）を 1 コマずつ見て合わせた:
// カメラが 4 コマほどで胸から上へ寄る → 背景が勝った人の色の集中線に変わる（1.6 秒）→ 元の景色に戻って成績が出る。
// 原作は人物も黒く塗るが、白黒の演出は使わない決まりなので、人物はそのままの色にする
import * as THREE from 'three';
export const BURST = 1.6;
const F = new THREE.Vector3();
export class Finale {
  constructor(scene, color) {
    const c = new THREE.Color(color).convertLinearToSRGB(), m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, toneMapped: false,
      uniforms: {t: {value: 0}, a: {value: 0}, asp: {value: 1.78}, o: {value: new THREE.Vector2()}, c: {value: c}},
      vertexShader: 'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 p;uniform float t,a,asp;uniform vec2 o;uniform vec3 c;
float h(float x){return fract(sin(x*127.1+3.7)*43758.5453);}
// 外へ向かって太くなるくさび。n 本に分けた扇のうち、いくつかだけを塗る
float ray(float g,float r,float n,float s,float dens){float q=g*n+s*3.1,i=floor(q),e=h(i+s*17.),tt=floor(t*11.+e*7.);if(h(i*1.7+s*5.+tt*.013*step(.55,e))>dens)return 0.;float r0=.16+.62*h(i+s*29.+tt*.37*step(.5,e)),w=(.10+.36*h(i+s*41.))*smoothstep(r0,r0+1.25,r);float d=abs(fract(q)-.5);return 1.-smoothstep(w-fwidth(q)*.9,w+fwidth(q)*.4,d);}
void main(){vec2 q=vec2((p.x-o.x)*asp,p.y-o.y);float r=length(q),g=atan(q.y,q.x)/6.2831853+.5;
  vec3 k=mix(c,c*.42,smoothstep(.35,1.7,r+(h(floor(g*46.))-.5)*.9));
  k=mix(k,c*.13,ray(g,r,58.,2.,.50));k=mix(k,vec3(1.),ray(g,r,44.,1.,.46));k=mix(k,vec3(1.),ray(g,r,120.,3.,.30)*.95);
  float core=.34+.16*h(floor(g*64.)+floor(t*11.)*.31)+.05*sin(t*9.);k=mix(vec3(1.),k,smoothstep(core-.10,core+.10,r));
  gl_FragColor=vec4(k*a,a);}`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor});
    this.scene = scene; this.o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); this.o.visible = false; this.o.renderOrder = 5; this.o.frustumCulled = false; scene.add(this.o);
  }
  // e: 決まってからの秒。at: 勝った人の胸の位置。人のすぐ後ろに、画面いっぱいの板を立てる
  update(e, cam, at, dt) {
    const m = this.o, U = m.material.uniforms; m.visible = e >= 0 && e < BURST || (this.n = (this.n || 0) + 1) < 4; if (!m.visible) return;   // はじめの 3 コマは透明で描いておく（決まる瞬間に、準備で引っかからないように）
    F.set(0, 0, -1).applyQuaternion(cam.quaternion); const d = F.dot(at.clone().sub(cam.position)) + .80, H = Math.tan(cam.fov * Math.PI / 360) * d * 1.06; m.position.copy(cam.position).addScaledVector(F, d); m.quaternion.copy(cam.quaternion); m.scale.set(H * cam.aspect, H, 1);
    const q = at.clone().project(cam); U.o.value.set(q.x / 1.06, q.y / 1.06); U.asp.value = cam.aspect; U.t.value += dt; U.a.value = e < 0 ? 0 : Math.min(1, (BURST - e) / .14);
  }
  end() { this.scene.remove(this.o); this.o.geometry.dispose(); this.o.material.dispose(); }
}
