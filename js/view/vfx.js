// エフェクト: アニメの作画のように「はっきりした形と 3 段の色」で描く。
// 明るい空の前でも色が飛ばないよう、光を足し込まず、上から塗り重ねる（濃い縁 → 本体の色 → 白い芯）
import * as THREE from 'three';
import {noiseTex} from '../../ra/hikari.js';
import {iceGeo, iceMat} from '../../ra/ice.js';
const rnd = (a, b) => a + Math.random() * (b - a), V3 = THREE.Vector3;
// 芯・本体・濃い縁
export const PAL = {
  sword: ['#fffdf2', '#ffd27a', '#e07a3c'], staff: ['#fbfff0', '#b4ec9a', '#3fae86'], fire: ['#fff4c2', '#ff9a2e', '#c4281c'], ice: ['#ffffff', '#8fdcff', '#2b6fd0'],
  grav: ['#f7e6ff', '#a566ff', '#34157c'], light: ['#fffef0', '#ffe07a', '#c98a1e'], guard: ['#ffffff', '#9fd4ff', '#3f68d8'], dust: ['#fffaf8', '#ece2ea', '#c3b6cc'],
};
const col = c => new THREE.Color(c).convertLinearToSRGB();   // 指定した色がそのまま画面に出るように
const QUAD = new THREE.PlaneGeometry(2, 2), FLOOR = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const HEAD = `varying vec2 u;varying vec2 p;uniform float k,sd,t;uniform vec3 c0,c1,c2;uniform sampler2D N;
float h1(float x){return fract(sin(x*91.7+sd*13.1)*43758.5);}
float nz(vec2 q){return texture2D(N,q).r*.6+texture2D(N,q*2.3+.37).a*.4;}
float nl(vec2 q){return texture2D(N,q).r;}
float cut(float d){float w=fwidth(d)*1.2+1e-4;return smoothstep(-w,w,d);}   // 正の所を塗る、輪郭のはっきりした塗り
void put(vec3 c,float a){if(a<.004)discard;gl_FragColor=vec4(c*a,a);}
`;
const MATS = {};
function mat(name, frag, pal, extra = {}) {
  const base = MATS[name] || (MATS[name] = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 u;varying vec2 p;void main(){u=uv;p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: HEAD + frag}));
  const m = base.clone(), [a, b, c] = PAL[pal] || PAL.sword;
  m.uniforms = {k: {value: 0}, t: {value: 0}, sd: {value: rnd(0, 50)}, c0: {value: col(a)}, c1: {value: col(b)}, c2: {value: col(c)}, N: {value: noiseTex()}};
  for (const q in extra) m.uniforms[q] = {value: extra[q]}; return m;
}
const F = {
  // 当たった瞬間の星形: とげの長さは不ぞろいで、飛ばす向き（+x）へ長い。中心から穴があいて消える
  star: `void main(){float r=length(p),a=atan(p.y,p.x);float R=.20;for(int i=0;i<7;i++){float f=float(i),A=(i<2?(f*3.14159+(h1(f)-.5)*.3):h1(f+2.)*6.28318),l=(i==0?1.:i==1?.62:.30+.42*h1(f+5.)),da=abs(mod(a-A+3.14159,6.28318)-3.14159);float w=(i==0?.20:.13+.12*h1(f+9.));R=max(R,.20+(l-.20)*pow(max(0.,1.-da/w/1.6),1.7));}
    float g=1.-pow(1.-min(1.,k*4.),3.);R*=g*(1.-.35*k);float th=smoothstep(.22,1.,k);float n=nl(vec2(a*.4+sd,r*.6));if(r>R||r<R*th*(.7+.6*n))discard;float s=r/R;vec3 c=mix(c0,c1,cut(s-.70+.35*k));c=mix(c,c2,cut(s-.90+.3*k));put(c,cut(R-r));}`,
  // 衝撃の輪: 飛ばす向きに直角。太さが場所で変わり、ちぎれながら広がる
  ring: `void main(){float a=atan(p.y,p.x),r=length(p),e=1.-pow(1.-k,3.),R=.25+.68*e,m=nl(vec2(cos(a)*.13+sd,sin(a)*.13+sd)),th=(.17*(1.-e)+.012)*(.2+1.3*m)*(.62+.38*cos(a));
    float d=th-abs(r-R);if(d<0.||m<k*1.1-.25)discard;put(mix(c1,c0,cut(d-th*.35)),cut(d)*(1.-k*k)*.92);}`,
  // 飛ばす向きへ走る線
  lines: `void main(){float a=atan(p.y,p.x),r=length(p),n=54.,q=(a/6.28318+.5)*n,i=floor(q),w=abs(fract(q)-.5)*2.,h=h1(i),cone=smoothstep(-.15,.95,cos(a));
    if(h>.16+.62*cone)discard;float g=1.-pow(1.-k,2.4),r1=(.45+.55*h1(i+3.))*(.35+.65*g),r0=r1*smoothstep(.0,.95,k)*.98+.10;float x=(r-r0)/max(.001,r1-r0);if(x<0.||x>1.)discard;
    float d=(.85*x*(1.-x)*2.6)*(1.-k*.6)-w*r*.9/max(r,.25);put(mix(c1,c0,cut(d-.18)),cut(d));}`,
  // 煙: もこもこの輪郭に、上は明るく下は影の 2 段塗り。内側からちぎれて消える
  puff: `void main(){float R=-1.,W=0.;vec2 G=vec2(0.);for(int i=0;i<7;i++){float f=float(i),b=f*1.047+sd;vec2 o=vec2(cos(b),sin(b))*(i==0?0.:.37+.09*h1(f));float q=.36+.17*h1(f+3.);vec2 d=p-o;float v=q-length(d);R=max(R,v);float w=pow(max(0.,v+.12),2.);W+=w;G+=w*(d/q*.7+o*.9);}
    float hole=smoothstep(.30,1.,k)*1.25;float er=length(p-vec2(cos(sd*3.),sin(sd*3.))*.45)+(nl(p*.10+sd)-.5)*.5;if(R<=0.||er<hole)discard;vec2 g=G/max(W,1e-4);float L=g.y*.85-g.x*.5;vec3 c=mix(c2,c1,cut(L+.20));c=mix(c,c0,cut(L-.22));put(c,min(cut(R),cut(er-hole))*(1.-smoothstep(.75,1.,k)*.6));}`,
  spark: `void main(){float d=(1.-abs(p.x))*(p.x>0.?1.:.8)-abs(p.y);put(mix(c1,c0,cut(d-.35)),cut(d));}`,
  // 火の玉: 丸い頭と、後ろへちぎれる炎のしっぽ
  fire: `void main(){vec2 q=vec2(p.x*1.9,p.y);float x=.95-q.x;float s=nz(vec2(p.x*.42+t*1.15,p.y*.34+sd)),s2=nz(vec2(p.x*.8+t*1.9,p.y*.7-sd));q.y+=(s-.5)*.42*smoothstep(.4,2.2,x);
    float w=x<.0?-1.:x<.62?sqrt(max(0.,.385-(x-.62)*(x-.62))):.62*(1.-smoothstep(.62,2.85,x))+.02;float d=w-abs(q.y)-smoothstep(.7,2.7,x)*(s2*.62-.12);
    vec3 c=mix(c2,c1,cut(d-.10-.05*s));c=mix(c,c0,cut(d-.27-.14*s2));put(c,cut(d));}`,
  // 重力波: 前がするどい三日月。後ろへ闇のすじが尾を引く
  grav: `void main(){float y=p.y,bow=.62-.95*y*y,th=.62*(1.-y*y)*(1.-.25*sin(t*17.)*.3);float x=bow-p.x,s=nz(vec2(p.x*.5+t*.9,y*.9+sd)),st=nz(vec2(p.x*.12+t*.5,y*2.6+sd));
    float d=th*.62-abs(x-th*.42),tail=(1.-y*y*1.25)*1.25*smoothstep(.36,.62,st)-x*.95;float body=max(d,min(tail*.4,x*.5));if(x<0.)body=min(body,x*8.);
    vec3 c=mix(c2,c1,cut(.17*(1.-y*y)-abs(x-.10)));c=mix(c,c1,cut(s-.70)*step(.12,x));c=mix(c,c0,cut(.052*(1.-y*y*.8)-abs(x-.055)));put(c,cut(body)*(d>0.?.97:.72*smoothstep(1.35,.4,x)));}`,
  // 光の壁: 地面から伸びる、とがった光の刃が 5 枚。中は透けて、縁だけ濃い
  wall: `uniform float fade;float arch(vec2 q,float w,float h){float y=q.y-h,x=abs(q.x);if(q.y<0.)return -1.;return y<0.?w-x:w*2.-length(vec2(x+w,y));}
    void main(){float gr=1.-pow(1.-min(1.,k),3.);vec2 q=vec2(p.x*.70,u.y*2.02);float top=gr*2.1;if(q.y>top)discard;float d=arch(q,.64,.90);if(d<0.)discard;
    vec2 a=vec2(abs(q.x)-.27,q.y-.10);float l=arch(a,.205,.50),ro=length(q-vec2(0.,1.32)),pt=.15+.05*cos(atan(q.y-1.32,q.x)*6.);
    float ln=max(cut(.055-d),max(cut(.020-abs(d-.088)),max(cut(.016-abs(l)),max(cut(.018-abs(ro-.255)),cut(.014-abs(ro-pt))))));if(d<.088)ln=max(cut(.055-d),cut(.020-abs(d-.088)));
    float sw=q.y+q.x*.6-mod(t*1.5,4.2)+.6,hi=cut(.10-abs(sw))+cut(.03-abs(sw-.19)),s=nl(vec2(q.x*.25,q.y*.12-t*.05));
    vec3 c=mix(c1,c0,clamp(.25+q.y*.35+s*.3,0.,1.));float al=.34+.16*cut(max(l,.245-ro))+.14*cut(s-.55);c=mix(c,c0,clamp(hi,0.,1.));al=max(al,hi*.72);
    vec3 lc=mix(c2,c1,cut(.030-abs(d-.012))*.85+cut(s-.5)*.25);c=mix(c,lc,ln);al=max(al,ln*.97);float ed=cut(.05-abs(q.y-top))*(1.-gr);c=mix(c,c0,ed);al=max(al,ed);
    float dis=fade*1.3-.2;if(nl(q*.22+sd)<dis)discard;put(c,al*cut(d));}`,
  // 魔法陣（床）
  circle: `uniform float fade;void main(){float r=length(p),a=atan(p.y,p.x)+t*.6,g=1.-pow(1.-min(1.,k),3.);r/=max(g,.01);float d=max(.022-abs(r-.94),.012-abs(r-.80));float tk=abs(fract(a/6.28318*24.)-.5);d=max(d,min(.09-tk*.32,.05-abs(r-.87)));
    float b=a*1.5;float tri=cos(floor(.5+b/3.14159*1.5)*2.0944-b)*r;d=max(d,.012-abs(tri-.40));d=max(d,.012-abs(cos(floor(.5+(b+1.047)/3.14159*1.5)*2.0944-(b+1.047))*r-.40));put(mix(c1,c0,.25),cut(d)*.9*(1.-fade));}`,
  // 地面に走る衝撃: 横に伸びる低い土けむり
  slam: `void main(){float e=1.-pow(1.-k,3.),x=abs(p.x),y=u.y,m=nz(vec2(p.x*.5+sd,y*.3-k*.2)),H=(.95-.55*e)*smoothstep(e+.02,e-.35,x)*smoothstep(e-1.,e-.25,x)*(.45+.9*m);float d=H-y;if(d<0.||m<k*1.2-.3)discard;put(mix(c1,c0,cut(d-H*.55)),cut(d)*.9);}`,
};

export class Vfx {
  constructor(scene) { this.scene = scene; this.L = []; this.ices = []; }
  add(o, life, f) { this.scene.add(o); const i = {o, life, t: 0, f}; this.L.push(i); f && f(0, 0, i); return i; }
  drop(i) { this.scene.remove(i.o); i.o.traverse(m => { if (m.isMesh) m.material.dispose(); }); }
  quad(name, pal, p, sx, sy, rot, life, f, order = 6) {
    const m = new THREE.Mesh(QUAD, mat(name, F[name], pal)); m.position.copy(p); m.scale.set(sx, sy, 1); m.rotation.z = rot; m.renderOrder = order;
    return this.add(m, life, (k, dt, i) => { m.material.uniforms.k.value = k; m.material.uniforms.t.value += dt; f && f(k, dt, m, i); });
  }
  puff(p, {v = [0, 0], size = .4, life = .5, pal = 'dust', grow = 1.7} = {}) {
    const vel = new V3(v[0], v[1], 0); return this.quad('puff', pal, p, size, size, rnd(0, 6), life, (k, dt, m) => { m.position.addScaledVector(vel, dt); vel.multiplyScalar(Math.exp(-dt * 5)); m.scale.setScalar(size * (.55 + (grow - .55) * (1 - (1 - k) ** 2.4))); }, 4);
  }
  // 打撃: pow 0〜1、ang 飛ばす向き
impact(p, ang, pow, pal) {
    const s = .42 + .62 * pow, q = p.clone(); q.z = .55;
    this.quad('lines', pal, q, s * 1.9, s * 1.9, ang, .16 + .08 * pow, null, 7);
    this.quad('star', pal, q, s * 1.15, s * .95, ang, .13 + .07 * pow, null, 8);
    if (pow > .25) { const r = q.clone().add(new V3(Math.cos(ang) * s * .3, Math.sin(ang) * s * .3, 0)); this.quad('ring', pal, r, s * .55, s * 1.15, ang, .2 + .12 * pow, null, 6); }
    // 火花: 飛ばす向きへ細く散る
    for (let i = 0; i < 3 + pow * 9; i++) this.spark(q, ang + rnd(-.9, .9), rnd(5, 13) * (.5 + pow), pal);
    if (pow > .6) for (let i = 0; i < 6; i++) { const a = ang + rnd(-.45, .45), v = rnd(3, 11) * pow; this.puff(q.clone().add(new V3(Math.cos(a) * .3, Math.sin(a) * .3, -.4)), {v: [Math.cos(a) * v, Math.sin(a) * v], size: rnd(.16, .34), life: rnd(.3, .55)}); }
  }
  // 火花 1 本: 速さに合わせて伸び、落ちながら細くなる
  spark(p, a, v, pal) {
    const vel = new V3(Math.cos(a) * v, Math.sin(a) * v, 0), w = rnd(.018, .04); return this.quad('spark', pal, p, .1, w, a, rnd(.18, .42), (k, dt, m) => { vel.multiplyScalar(Math.exp(-dt * 4)); vel.y -= dt * 16; m.position.addScaledVector(vel, dt); const n = vel.length(); m.rotation.z = Math.atan2(vel.y, vel.x); m.scale.set(.04 + n * .022, w * (1 - k * k), 1); }, 7);
  }
  // 足元の土けむり。dir: 流れる向き（0 = 左右両方）
  dust(p, n, {dir = 0, v = 3, size = .28, up = .6} = {}) { for (let i = 0; i < n; i++) { const s = dir || (i % 2 ? 1 : -1); this.puff(new V3(p.x + s * rnd(0, .2), p.y + .1, rnd(-.15, .35)), {v: [s * v * rnd(.4, 1.2), up * rnd(.3, 1.4)], size: size * rnd(.6, 1.2), life: rnd(.28, .5)}); } }
  slam(p, w, pal = 'dust') { const q = p.clone(); q.y += w * .16; q.z = .35; this.quad('slam', pal, q, w, w * .16, 0, .42, null, 5); }
  // 氷: 結晶が地面から突き出し、少し残ってから沈む
  crystal(x, y, h, lean) {
    const S = iceGeo().S, M = iceMat(); M.uniforms.uF.value = 0; const m = new THREE.Mesh(S[Math.floor(rnd(0, S.length))], M); m.position.set(x, y, rnd(-.25, .25)); m.rotation.set(rnd(-.1, .1), rnd(0, 6), -lean);
    const w = h * rnd(.2, .28); this.add(m, .62, k => { const t = k * .62, u = Math.min(1, t / .07), g = u < 1 ? u * (2 - u) * 1.12 : 1.12 - .12 * Math.min(1, (t - .07) / .05), o = k > .72 ? 1 - (k - .72) / .28 : 1; m.scale.set(w * (.5 + .5 * g) * (.6 + .4 * o), Math.max(.001, h * g * o), w * (.5 + .5 * g) * (.6 + .4 * o)); });
  }
  update(dt) { for (let i = this.L.length - 1; i >= 0; i--) { const q = this.L[i]; q.t += dt; if (q.t >= q.life) { this.drop(q); this.L.splice(i, 1); } else q.f && q.f(q.t / q.life, dt, q); } }
  clear() { for (const q of this.L) this.drop(q); this.L = []; }
}

// ---- 飛び道具 ----  make(kind, view) は {o, step(p, dt, vfx)} を返す。p は対戦の計算の中の飛び道具
export function makeShot(kind, view) {
  const g = new THREE.Group(), q = (name, pal, sx, sy, extra) => { const m = new THREE.Mesh(QUAD, mat(name, F[name], pal, extra)); m.scale.set(sx, sy, 1); m.renderOrder = 6; g.add(m); return m; }, T = (m, dt) => { m.material.uniforms.t.value += dt; };
  if (kind === 'fire') { const a = q('fire', 'fire', .95, .5); a.position.x = -.42; let e = 0; return {o: g, step(p, dt, X) { T(a, dt); const s = Math.min(1, .4 + p.t * .12); g.scale.set(p.dir * s, s, 1); if ((e += dt) > .05) { e = 0; X.puff(new V3(g.position.x - p.dir * 1.1, g.position.y + rnd(-.12, .12), 0), {v: [p.dir * 1.5, .5], size: .13, life: .3, pal: 'fire', grow: .6}); } }}; }
  if (kind === 'grav') { const a = q('grav', 'grav', .8, .95); a.position.x = -.2; let e = 0; return {o: g, step(p, dt, X) { T(a, dt); const s = Math.min(1, .3 + p.t * .1); g.scale.set(p.dir * s, s * (1 + .04 * Math.sin(p.t * .5)), 1);
    if ((e += dt) > .07) { e = 0; const b = rnd(0, 6.28), P = g.position, i = X.puff(new V3(P.x + Math.cos(b) * 1.2, P.y + Math.sin(b) * 1.2, .1), {v: [-Math.cos(b) * 6 + p.dir * 4, -Math.sin(b) * 6], size: .1, life: .26, pal: 'grav', grow: .3}); i.o.renderOrder = 7; } }}; }
  if (kind === 'ice') { let last = null; return {o: g, step(p, dt, X) { const x = p.x / 1000, y = p.y / 1000 - .37; if (last === null) last = x - p.dir * .5; while (Math.abs(x - last) >= .34) { last += p.dir * .34; X.crystal(last, y, rnd(.6, 1.05), p.dir * rnd(.15, .5)); X.crystal(last + rnd(-.1, .1), y, rnd(.28, .5), rnd(-.5, .5)); for (let i = 0; i < 2; i++) X.spark(new V3(last, y + .15, .3), Math.PI / 2 + rnd(-.8, .8), rnd(3, 6), 'ice'); } }}; }
  if (kind === 'wall') { const a = q('wall', 'light', .74, 1.05, {fade: 0}), c = new THREE.Mesh(FLOOR, mat('circle', F.circle, 'light', {fade: 0})); a.position.y = .15; c.position.set(0, -.87, 0); c.scale.set(1.15, 1, 1.15); g.add(c);
    return {o: g, step(p, dt) { for (const m of [a, c]) { T(m, dt); m.material.uniforms.k.value = Math.min(1, p.t / 12); m.material.uniforms.fade.value = Math.max(0, (p.t - 74) / 16); } }}; }
  // 鎖つきの剣: 手に持っている剣そのものを飛ばす
  const w = view.k.nodes.weaponR.clone(true), S = new V3(); view.k.nodes.weaponR.getWorldScale(S); w.visible = true; w.position.set(0, 0, 0); w.scale.copy(S); g.add(w);
  return {o: g, shared: true, step(p) { w.rotation.set(0, p.dir * Math.PI / 2, 0); w.rotateX(-Math.atan2(60, 230)); w.position.x = -p.dir * .55; w.position.y = -.14; }};
}
export function dropShot(scene, s) { scene.remove(s.o); if (!s.shared) s.o.traverse(m => { if (m.isMesh) m.material.dispose(); }); }

// 武器の跡: 刃先がするどい三日月。しっぽへ向かって細くなり、内側は筆のかすれ
export function slashMat(trail, pal) {
  const [a, b, c] = PAL[pal]; trail.m.renderOrder = 5; trail.m.material.uniforms = {N: {value: noiseTex()}, c0: {value: col(a)}, c1: {value: col(b)}, c2: {value: col(c)}};
  trail.m.material.fragmentShader = `uniform sampler2D N;varying float a;varying vec2 v;uniform vec3 c0,c1,c2;float cut(float d){float w=fwidth(d)*1.2+1e-4;return smoothstep(-w,w,d);}
    void main(){float d=v.x,n=texture2D(N,vec2(d*1.1+.1,v.y*.35)).r*.6+texture2D(N,vec2(d*3.1,v.y*.5)).a*.4,f=clamp(a,0.,1.);if(f<.02)discard;float lo=1.-pow(f,.75)*.80,x=(d-lo)/max(.001,1.-lo);if(x<0.)discard;
    float br=cut(x+(n-.5)*1.3-.42);vec3 c=mix(c2,c1,cut(x+(n-.5)*.5-.52));c=mix(c,c0,cut(x-.80));float al=br*mix(.55,.92,x);gl_FragColor=vec4(c*al,al);}`; trail.m.material.needsUpdate = true;
}
