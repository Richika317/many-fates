// エフェクト: アニメの作画のように「はっきりした形と 3 段の色」で描く。
// 明るい空の前でも色が飛ばないよう、光を足し込まず、上から塗り重ねる（濃い縁 → 本体の色 → 白い芯）
import * as THREE from 'three';
import {noiseTex} from '../../ra/hikari.js';
import {iceGeo, iceMat} from '../../ra/ice.js';
const rnd = (a, b) => a + Math.random() * (b - a), V3 = THREE.Vector3;
// 芯・本体・濃い縁
export const PAL = {
  volt: ['#fffff0', '#ffe25a', '#e09a18'], sword: ['#fffdf2', '#ffd27a', '#e07a3c'], staff: ['#fbfff0', '#b4ec9a', '#3fae86'], fire: ['#fff4c2', '#ff9a2e', '#c4281c'], ice: ['#ffffff', '#b6e8ff', '#6db4ec'],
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
  // 斬撃の弧: するどい三日月が、振った向きに一気に走って、しっぽから消える
  slash: `void main(){float r=length(p),a=atan(p.y,p.x)/1.75;if(abs(a)>1.)discard;float u=a*.5+.5,hd=1.-pow(1.-min(1.,k*2.6),2.),tl=smoothstep(.28,1.,k);if(u>hd||u<tl)discard;float s=(u-tl)/max(.02,hd-tl),w=.27*pow(s,.75)*(1.-pow(abs(a),3.));
    float n=nl(vec2(r*2.6+sd,u*.16)),d=min(.95-r,r-(.95-w));if(d<0.||n<.62-.75*(r-.95+w)/max(w,.01))discard;vec3 c=mix(c2,c1,cut((r-.95+w)/max(w,.01)-.34));c=mix(c,c0,cut((r-.95+w)/max(w,.01)-.70));put(c,cut(d)*.96);}`,
  // 切り抜けた跡: 細長い一筋の閃光
  streak: `void main(){float x=p.x,e=1.-pow(1.-min(1.,k*4.),3.),w=(1.-x*x)*(1.-smoothstep(.15,1.,k));float d=w*(.55+.45*nl(vec2(x*.4+sd,.3)))-abs(p.y);if(x>e*2.-1.||d<0.)discard;put(mix(mix(c2,c1,cut(d-.12)),c0,cut(d-.34)),cut(d));}`,
  // 昇る気流: 足元から渦を巻いて伸びる帯
  gale: `void main(){float y=u.y,x=p.x/(.42+.58*y),ph=y*9.-t*26.;float b=0.,c3=0.;for(int i=0;i<3;i++){float f=float(i)*2.094,c=sin(ph+f),z=cos(ph+f);float w=.075*(1.-abs(c)*.25);float d=w-abs(x-c*.86)*(.55+.45*abs(z));float a=cut(d)*(z>0.?1.:.35);if(a>b){b=a;c3=cut(d-w*.45);}}
    b*=smoothstep(0.,.12,y)*(1.-smoothstep(.70,1.,y))*(1.-smoothstep(.6,1.,k));put(mix(c1,c0,c3),b*.9);}`,
  // ためている火の玉: 芯が白く、ふちの炎がゆらぐ
  orb: `void main(){float r=length(p),a=atan(p.y,p.x);float n=nl(vec2(cos(a),sin(a))*.16+vec2(sd,-t*.55))+.5*nl(vec2(cos(a),sin(a))*.34+vec2(-t*.8,sd));float R=.50+.42*(n-.42);if(r>R)discard;float s=r/R;vec3 c=mix(c0,c1,cut(s-.52-.10*n));c=mix(c,c2,cut(s-.80));put(c,cut(R-r));}`,
  // 稲妻: 横へ走る折れ線。3 本が別々に折れ、枝分かれする。色は 10の試練 の雷（黄と薄紫）
  bolt: `uniform float len;float zig(float x,float s){float q=x*len*2.6+s*17.;float i=floor(q),f=fract(q);return mix(h1(i+s),h1(i+1.+s),f)-.5;}void main(){float x=u.x,st=floor(t*26.),e=smoothstep(0.,.05,x)*(1.-smoothstep(.93,1.,x)),b=0.,w0=0.,vi=0.;
    for(int i=0;i<4;i++){float s=float(i)*3.7+st*1.3,am=i==0?.55:.95,y=p.y-zig(x,s)*am*e-zig(x*2.7,s+5.)*.28*e;float w=(i==0?.26:.10)*(1.-.45*x)*(1.-k*k);float d=w-abs(y);if(i>1&&x>.55+.4*h1(s))d=-1.;if(d>b){b=d;w0=w;vi=i>1?1.:0.;}}
    if(b<=0.)discard;vec3 c=mix(mix(c2,vec3(.62,.48,.98),vi),c1,cut(b-w0*.30));c=mix(c,c0,cut(b-w0*.55));put(c,cut(b));}`,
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
  // 斬撃の弧を 1 つ。ang: 弧のまん中の向き、dir: 振る向き（1 = 反時計回り）
  slash(p, size, ang, dir, pal, life = .2, tilt = 0) { const m = this.quad('slash', pal, p, size, size * dir, ang, life, null, 7); m.o.rotation.x = tilt; return m; }
  streak(a, b, pal, w = .13, life = .3) { const c = a.clone().lerp(b, .5), d = b.clone().sub(a); return this.quad('streak', pal, c, Math.max(.4, d.length() * .62), w, Math.atan2(d.y, d.x), life, null, 7); }
  // 稲妻を a から b へ走らせる
  bolt(a, b, w, life) { const L = b.x - a.x, m = this.quad('bolt', 'volt', a.clone().lerp(b, .5), Math.abs(L) / 2, w, L < 0 ? Math.PI : 0, life, null, 8); m.o.material.uniforms.len = {value: Math.abs(L)}; return m; }
  update(dt) { for (let i = this.L.length - 1; i >= 0; i--) { const q = this.L[i]; q.t += dt; if (q.t >= q.life) { this.drop(q); this.L.splice(i, 1); } else q.f && q.f(q.t / q.life, dt, q); } }
  clear() { for (const q of this.L) this.drop(q); this.L = []; }
}

// ---- 飛び道具 ----  make(kind, view) は {o, step(p, dt, vfx)} を返す。p は対戦の計算の中の飛び道具
export function makeShot(kind) {
  const g = new THREE.Group(), q = (name, pal, sx, sy, extra) => { const m = new THREE.Mesh(QUAD, mat(name, F[name], pal, extra)); m.scale.set(sx, sy, 1); m.renderOrder = 6; g.add(m); return m; }, T = (m, dt) => { m.material.uniforms.t.value += dt; };
  if (kind === 'fire' || kind === 'ember') { const z = kind === 'fire' ? 1 : .62, a = q('fire', 'fire', .95 * z, .5 * z); a.position.x = -.42 * z; let e = 0; return {o: g, step(p, dt, X) { T(a, dt); const pw = p.pw / 1000, s = Math.min(1, .4 + p.t * .12) * pw * (1 + (pw - 1) * .6); g.scale.set(p.dir * s, s, 1);
    if ((e += dt) > .045) { e = 0; X.puff(new V3(g.position.x - p.dir * 1.1 * s, g.position.y + rnd(-.12, .12) * s, 0), {v: [p.dir * 1.5, .5], size: .13 * z * s, life: .3, pal: 'fire', grow: .6}); if (pw > 1.2) X.spark(g.position.clone(), rnd(0, 6.3), rnd(2, 5), 'fire'); } }}; }
  if (kind === 'icebolt') { // ごつごつした氷のかたまりが、回りながら飛ぶ
    const M = iceMat(); M.uniforms.uF.value = 0; const r = .40, m = new THREE.Mesh(iceGeo().shot, M); m.scale.set(r * 1.5, r * 1.5, r * .95); const G2 = new THREE.Group(); G2.add(m);
    for (let i = 0; i < 6; i++) { const o = new THREE.Mesh(iceGeo().S[i % 4], M), d = new V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); o.quaternion.setFromUnitVectors(new V3(0, 1, 0), d); o.position.copy(d).multiplyScalar(r * .3); o.scale.set(r * .24, r * rnd(.8, 1.2), r * .24); G2.add(o); } g.add(G2); let e = 0;
    return {o: g, step(p, dt, X) { const s = Math.min(1, .35 + p.t * .13); g.scale.setScalar(s); G2.rotation.set(.4, p.t * .12, -p.dir * p.t * .22); if ((e += dt) > .03) { e = 0; const b = g.position.clone(); b.x -= p.dir * .25; b.y += rnd(-.25, .25); X.spark(b, p.dir > 0 ? Math.PI + rnd(-.4, .4) : rnd(-.4, .4), rnd(2, 6), 'ice'); if (Math.random() < .5) X.puff(b, {v: [-p.dir, .3], size: rnd(.08, .16), life: .35, pal: 'ice', grow: 1.3}); } }}; }
  if (kind === 'tornado') { // 10の試練 の竜巻と同じ、3 枚重ねの渦
    const cone = new THREE.CylinderGeometry(1, 1, 1, 48, 26, true).translate(0, .5, 0), L = [];
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(cone, new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {t: {value: 0}, a: {value: 0}, i: {value: i}, N: {value: noiseTex()}},
      vertexShader: 'uniform float t,i;varying vec2 w;varying float h,f;void main(){vec3 p=position;h=p.y;w=normalize(p.xz);float r=(.20+.80*pow(max(h,0.),1.15))*(1.-i*.25);p.xz*=r;p.x+=sin(h*4.6-t*9.)*.15*h;p.z+=cos(h*3.9-t*8.)*.15*h;vec4 v=modelViewMatrix*vec4(p,1.);f=abs(dot(normalize(normalMatrix*vec3(position.x,-.35,position.z)),normalize(-v.xyz)));gl_Position=projectionMatrix*v;}',
      fragmentShader: 'uniform sampler2D N;uniform float t,a,i;varying vec2 w;varying float h,f;float cut(float d){float w=fwidth(d)*1.2+1e-4;return smoothstep(-w,w,d);}void main(){float an=atan(w.y,w.x)/6.28318,q=an+h*.9+t*(2.0+i*.5);float k=texture2D(N,vec2(q,h*.55-t*.12+i*.3)).r*.65+texture2D(N,vec2(q*2.,h*1.3-t*.3+i)).r*.35;float e=cut(k-.46),e2=cut(k-.56);vec3 c=mix(vec3(.16,.47,.42),vec3(.42,.80,.64),e);c=mix(c,vec3(.90,1.,.94),e2);float o=(.20+.62*e)*smoothstep(0.,.05,h)*(1.-smoothstep(.80,1.,h+(k-.5)*.4))*(.55+.45*smoothstep(.05,.5,f));gl_FragColor=vec4(c,o*a);}'})); m.renderOrder = 3 + i; m.frustumCulled = false; g.add(m); L.push(m); }
    let e = 0; return {o: g, step(p, dt, X) { g.position.y = p.y / 1000 - .95; const u = Math.min(1, p.t / 14), out = Math.min(1, (72 - p.t) / 8), s = .3 + .7 * u * (2 - u); g.scale.set(1.0 * s, 2.7 * s, 1.0 * s); for (const m of L) { m.material.uniforms.t.value += dt; m.material.uniforms.a.value = Math.min(1, p.t / 6) * out; }
      if ((e += dt) > .04) { e = 0; const y = g.position.y + .08; X.puff(new V3(g.position.x + rnd(-.5, .5), y, .4), {v: [rnd(-3, 3), rnd(.5, 2)], size: rnd(.16, .3), life: .4}); const h = rnd(.3, 2.3); X.streak(new V3(g.position.x - .3 - h * .35, g.position.y + h - .08, .6), new V3(g.position.x + .3 + h * .35, g.position.y + h + .08, .6), 'staff', .035, .2); } }}; }
  return {o: g, step() {}};
}
export function dropShot(scene, s) { scene.remove(s.o); s.o.traverse(m => { if (m.isMesh) m.material.dispose(); }); }

// 武器の跡: 刃先がするどい三日月。しっぽへ向かって細くなり、内側は筆のかすれ
export function slashMat(trail, pal) {
  const [a, b, c] = PAL[pal]; trail.m.renderOrder = 5; trail.m.material.uniforms = {N: {value: noiseTex()}, c0: {value: col(a)}, c1: {value: col(b)}, c2: {value: col(c)}};
  trail.m.material.fragmentShader = `uniform sampler2D N;varying float a;varying vec2 v;uniform vec3 c0,c1,c2;float cut(float d){float w=fwidth(d)*1.2+1e-4;return smoothstep(-w,w,d);}
    void main(){float d=v.x,n=texture2D(N,vec2(d*1.1+.1,v.y*.35)).r*.6+texture2D(N,vec2(d*3.1,v.y*.5)).a*.4,f=clamp(a,0.,1.);if(f<.02)discard;float lo=1.-pow(f,.75)*.80,x=(d-lo)/max(.001,1.-lo);if(x<0.)discard;
    float br=cut(x+(n-.5)*1.3-.42);vec3 c=mix(c2,c1,cut(x+(n-.5)*.5-.52));c=mix(c,c0,cut(x-.80));float al=br*mix(.55,.92,x);gl_FragColor=vec4(c*al,al);}`; trail.m.material.needsUpdate = true;
}
