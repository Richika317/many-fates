// 吹っ飛びの煙（原作の映像から）: 薄い桃色がかった白のかたまりがつながって 1 本の帯に見え、根元からちぎれて粒になって消える。
// ふちどり（桃色）を先に全部、白い中身をあとから全部かくので、重なった所の線が消えて 1 つにつながる
import * as THREE from 'three';
import {noiseTex} from '../../ra/hikari.js';
const MAX = 420, GAP = .19, col = c => new THREE.Color(c).convertLinearToSRGB();
// 通った道すじに、決まった間隔で置く。S: 最後に置いた所。put(x, y, 半径, 番号)
export function band(S, x, y, put, thick = 1) {
  let d = Math.hypot(x - S.x, y - S.y); for (let q = 0; d > GAP && q < 26; q++) { S.x += (x - S.x) / d * GAP; S.y += (y - S.y) / d * GAP; d -= GAP; S.n++; put(S.x, S.y, (.25 + .06 * Math.sin(S.n * 1.7) + .05 * Math.sin(S.n * .61)) * thick, S.n); }
}
const VERT = 'attribute vec4 iP,iA;varying vec2 p;varying float k,sd,hot;uniform float grow;void main(){k=iA.x;sd=iA.y;hot=iA.z;p=position.xy*1.25;float r=iP.w*(k<0.?0.:1.);vec4 m=viewMatrix*vec4(iP.xyz,1.);m.xy+=position.xy*1.25*(r+grow*step(.001,r));gl_Position=projectionMatrix*m;}';
const FRAG = `varying vec2 p;varying float k,sd,hot;uniform sampler2D N;uniform float rim;uniform vec3 c0,c1,h0,h1;
void main(){float r=length(p),a=atan(p.y,p.x),m=texture2D(N,vec2(cos(a),sin(a))*.17+sd).r,h=texture2D(N,p*.30+sd*1.7).r,h2=texture2D(N,p*.75+sd*.9).r;
  float d=.98-.20*(m-.4)-r-smoothstep(.30,1.,k)*(.20+1.5*h*.7+.5*h2);if(d<=0.)discard;
  vec3 c=rim>.5?mix(c1,h1,hot):mix(mix(c0,c1,smoothstep(.10,-.95,p.y+(h-.5)*1.6)*.45),h0,hot);float al=smoothstep(0.,.08,d)*(rim>.5?.85:.94)*(1.-smoothstep(.80,1.,k));gl_FragColor=vec4(c*al,al);}`;
export class Smoke {
  constructor(scene) {
    this.i = 0; this.live = 0; const q = new THREE.PlaneGeometry(2, 2), g = this.g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position);
    const A = n => { const a = new Float32Array(MAX * 4); g.setAttribute(n, new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage)); return a; }; this.P = A('iP'); this.A = A('iA'); this.S = new Float32Array(MAX * 5); g.instanceCount = MAX; for (let i = 0; i < MAX; i++) this.A[i * 4] = -1;
    this.m = [1, 0].map(rim => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERT, fragmentShader: FRAG,
      uniforms: {N: {value: noiseTex()}, rim: {value: rim}, grow: {value: rim ? .045 : 0}, c0: {value: col('#fffdfc')}, c1: {value: col('#f4bfc4')}, h0: {value: col('#fff1ea')}, h1: {value: col('#ff4436')}}})); m.frustumCulled = false; m.renderOrder = rim ? 2 : 3; m.visible = false; scene.add(m); return m; });
  }
  // hot: 1 = 撃墜になる一撃（赤いふち）
  put(x, y, z, r, life, vx = 0, vy = 0, hot = 0) { const i = this.i = (this.i + 1) % MAX, o = i * 4, s = i * 5; this.P[o] = x; this.P[o + 1] = y; this.P[o + 2] = z; this.P[o + 3] = r * .6; this.A[o] = 0; this.A[o + 1] = Math.random() * 40; this.A[o + 2] = hot; this.S[s] = vx; this.S[s + 1] = vy; this.S[s + 2] = r; this.S[s + 3] = life; this.S[s + 4] = 0; this.count(); }
  count() { let n = 0; for (let i = 0; i < MAX; i++) if (this.A[i * 4] >= 0) n++; this.live = n; return n; }
  update(dt) {
    let n = 0; for (let i = 0; i < MAX; i++) { const o = i * 4, s = i * 5; if (this.A[o] < 0) continue; const t = this.S[s + 4] += dt, k = t / this.S[s + 3]; if (k >= 1) { this.A[o] = -1; continue; } n++; this.A[o] = k; this.P[o] += this.S[s] * dt * (1 - k); this.P[o + 1] += this.S[s + 1] * dt * (1 - k); this.P[o + 3] = this.S[s + 2] * (.6 + .4 * Math.min(1, k * 9) + .12 * k); }
    this.live = n; for (const m of this.m) m.visible = n > 0; if (n) { this.g.attributes.iP.needsUpdate = true; this.g.attributes.iA.needsUpdate = true; }
  }
  clear() { for (let i = 0; i < MAX; i++) this.A[i * 4] = -1; this.live = 0; for (const m of this.m) m.visible = false; }
}
