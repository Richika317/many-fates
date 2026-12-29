// ステージを組み立てる道具: 形をためて 1 つにまとめる、石・金・布の材質、空と雲を最初に一度だけ描いて画像にする仕組み
import * as THREE from 'three';
const TAU = Math.PI * 2, V = THREE.Vector3, mix = (a, b, k) => a + (b - a) * k, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const srgb = c => new THREE.Color(c).convertLinearToSRGB();
// 毎回同じ形になる乱数
export function rng(seed) { let s = seed; return (a = 1, b) => { s = (s * 16807) % 2147483647; const r = s / 2147483647; return b === undefined ? r * a : a + r * (b - a); }; }

// ---- 1 枚の画像に、なめらかなノイズ(R)と、もこもこした粒(G, B)を入れる。空・雲・石のもと ----
let NT = null, ND = null; const NS = 256;
export function noiseData() {
  if (ND) return ND; ND = new Uint8Array(NS * NS * 4); const r = rng(90210), hash = (n, m) => { const t = Array.from({length: n * n}, () => r()); return (x, y) => t[((y % n + n) % n) * n + ((x % n + n) % n)]; };
  const val = (g, f) => (x, y) => { const X = x * f, Y = y * f, i = Math.floor(X), j = Math.floor(Y); let a = X - i, b = Y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return mix(mix(g(i, j), g(i + 1, j), a), mix(g(i, j + 1), g(i + 1, j + 1), a), b); };
  const oct = [8, 16, 32, 64].map(n => val(hash(n), n)), pts = n => { const P = Array.from({length: n * n}, () => [r(), r()]); return (x, y) => { const X = x * n, Y = y * n, i = Math.floor(X), j = Math.floor(Y); let d = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const c = P[((j + q + n) % n) * n + (i + p + n) % n], a = i + p + c[0] - X, b = j + q + c[1] - Y; d = Math.min(d, a * a + b * b); } return Math.max(0, 1 - Math.sqrt(d) * 1.05); }; }, w1 = pts(9), w2 = pts(17);
  for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) { const u = x / NS, v = y / NS, k = (y * NS + x) * 4; ND[k] = 255 * (oct[0](u, v) * .5 + oct[1](u, v) * .27 + oct[2](u, v) * .15 + oct[3](u, v) * .08); ND[k + 1] = 255 * w1(u, v); ND[k + 2] = 255 * w2(u, v); ND[k + 3] = 255; }
  return ND;
}
function noiseTex() { if (!NT) { NT = new THREE.DataTexture(noiseData(), NS, NS); NT.wrapS = NT.wrapT = THREE.RepeatWrapping; NT.minFilter = THREE.LinearMipmapLinearFilter; NT.magFilter = THREE.LinearFilter; NT.generateMipmaps = true; NT.needsUpdate = true; } return NT; }
const nv = (x, y) => { const d = noiseData(), i = (Math.floor(x * NS) % NS + NS) % NS, j = (Math.floor(y * NS) % NS + NS) % NS; return d[(j * NS + i) * 4] / 255; };

// ---- 遠くほど空の色に溶ける。どの材質にも同じように効かせる ----
export function air(m, L, k = 1) {
  m.onBeforeCompile = s => {
    s.uniforms.hz = {value: srgb(L.haze)}; s.uniforms.lo = {value: srgb(L.low)}; s.uniforms.ak = {value: k};
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wq;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp_=instanceMatrix*wp_;\n#endif\nwq=(modelMatrix*wp_).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wq;uniform vec3 hz,lo;uniform float ak;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\nfloat q_=1.-exp(-max(0.,-wq.z-3.)*.021);gl_FragColor.rgb=mix(gl_FragColor.rgb,hz,q_*ak);gl_FragColor.rgb=mix(gl_FragColor.rgb,lo,clamp((-wq.y-1.)/16.,0.,.75)*ak);');
  }; m.customProgramCacheKey = () => 'air'; return m;
}

// ---- 絵を描いて作る模様 ----
export const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
export function tex(c, o = {}) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; Object.assign(t, o); return t; }
// 石の地: むら、細かな粒、すじ、ひび
export function stoneGround(g, w, h, seed, {base = [236, 232, 240], amp = 26, warm = 6, vein = 10, crack = 5, scale = 1} = {}) {
  const im = g.getImageData(0, 0, w, h), d = im.data, r = rng(seed), sc = scale / 1024;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = nv(x * sc * 1, y * sc * 1), b = nv(x * sc * 5 + .3, y * sc * 5), v = Math.abs(nv(x * sc * .9 + b * .05, y * sc * .9 + .5) - .5), s = (a - .5) * amp * 1.6 + (b - .5) * amp * .7 + (r() - .5) * 7 - vein * Math.exp(-v * 60), k = (y * w + x) * 4; d[k] = base[0] + s + (b - .5) * warm * 2; d[k + 1] = base[1] + s; d[k + 2] = base[2] + s - (b - .5) * warm * 2; d[k + 3] = 255; }
  g.putImageData(im, 0, 0);
  for (let i = 0; i < crack; i++) { let x = r(w), y = r(h), a = r(TAU); for (const [st, lw, ox] of [['rgba(70,58,96,.42)', 1.6, 0], ['rgba(255,255,255,.45)', 1, 1.6]]) { const q = rng(seed + i * 77 + 5); let X = x + ox, Y = y + ox, A = a; g.strokeStyle = st; g.lineWidth = lw; g.beginPath(); g.moveTo(X, Y); for (let j = 0; j < 12; j++) { A += q(-.7, .7); const l = q(8, 34); X += Math.cos(A) * l; Y += Math.sin(A) * l; g.lineTo(X, Y); } g.stroke(); } }
}
const cache = {};
export function stoneTex() { return cache.s || (cache.s = tex(canvas(1024, 1024, (g, w, h) => stoneGround(g, w, h, 11, {base: [246, 243, 246], amp: 15, vein: 8, warm: 4})), {wrapS: 1000, wrapT: 1000})); }
export function brickTex() {
  return cache.b || (cache.b = tex(canvas(1024, 1024, (g, w, h) => { stoneGround(g, w, h, 23, {amp: 34, crack: 9, vein: 4}); const r = rng(5), H = 128;
    for (let j = 0; j < 8; j++) { let x = j % 2 ? -90 : 0; while (x < w) { let W = Math.round(r(150, 260)); if (w - x - W < 100) W = w - x + (j % 2 ? 0 : 0); const y = j * H, t = r(-.13, .1); g.fillStyle = t < 0 ? `rgba(60,40,80,${-t})` : `rgba(255,240,220,${t})`; g.fillRect(x, y, W, H); g.fillStyle = 'rgba(40,28,60,.55)'; g.fillRect(x, y, W, 5); g.fillRect(x, y, 5, H); g.fillStyle = 'rgba(255,250,240,.5)'; g.fillRect(x + 5, y + 5, W - 5, 4); g.fillRect(x + 5, y + 5, 3, H - 5); g.fillStyle = 'rgba(40,28,60,.2)'; g.fillRect(x + 5, y + H - 9, W - 5, 9); x += W; } } }), {wrapS: 1000, wrapT: 1000}));
}
// 金属や宝石のつや: 見る向きだけで決まる明るさを、小さな丸い絵にしておく
export function matcap(stops, spec = .9) { return tex(canvas(256, 256, (g, w) => { const a = g.createLinearGradient(40, 10, 190, 250); stops.forEach((c, i) => a.addColorStop(i / (stops.length - 1), c)); g.fillStyle = a; g.fillRect(0, 0, w, w); let q = g.createRadialGradient(92, 70, 2, 92, 70, 60); q.addColorStop(0, `rgba(255,255,246,${spec})`); q.addColorStop(.35, `rgba(255,250,220,${spec * .45})`); q.addColorStop(1, 'rgba(255,250,220,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); q = g.createRadialGradient(128, 128, 96, 128, 128, 128); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.8, 'rgba(255,244,210,.35)'); q.addColorStop(1, 'rgba(255,244,210,.1)'); g.fillStyle = q; g.fillRect(0, 0, w, w); })); }

// ---- 形をためて、材質ごとに 1 つにまとめる。面の向きから模様の貼り方も決める ----
export class Kit {
  constructor(L) { this.L = L; this.b = {}; this.m = new THREE.Matrix4(); this.st = []; this.r = rng(L.seed || 7); }
  at(x, y, z, f, {ry = 0, rx = 0, rz = 0, s = 1} = {}) { this.st.push(this.m); this.m = this.m.clone().multiply(new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new V(...s) : new V(s, s, s))); f(this); this.m = this.st.pop(); return this; }
  // g: 形、mat: 材質の名前、c: 色、o.ao: 下を暗くする量、o.flat: 面ごとに平ら、o.tint(x,y,z,ny): 色のかけ算
  add(g, mat, c, {ao = .25, flat = false, uv = .42, tint = null} = {}) {
    const B = this.b[mat] || (this.b[mat] = {p: [], n: [], c: [], u: []}); g.computeBoundingBox(); const y0 = g.boundingBox.min.y, yh = Math.max(1e-6, g.boundingBox.max.y - y0); if (!flat && !g.attributes.normal) g.computeVertexNormals();
    const G = g.index ? g.toNonIndexed() : g, P = G.attributes.position, N = G.attributes.normal, C = new THREE.Color(c), nm = new THREE.Matrix3().getNormalMatrix(this.m), v = [new V(), new V(), new V()], n = [new V(), new V(), new V()], f = new V(), e = new V();
    for (let i = 0; i < P.count; i += 3) {
      const k = [0, 1, 2].map(j => { v[j].fromBufferAttribute(P, i + j); const q = 1 - ao * (1 - (v[j].y - y0) / yh); v[j].applyMatrix4(this.m); return q; }); f.copy(v[1]).sub(v[0]).cross(e.copy(v[2]).sub(v[0])).normalize();
      for (let j = 0; j < 3; j++) { if (flat || !N) n[j].copy(f); else n[j].fromBufferAttribute(N, i + j).applyMatrix3(nm).normalize(); const p = v[j], ax = Math.abs(f.x), ay = Math.abs(f.y), az = Math.abs(f.z), t = tint ? tint(p.x, p.y, p.z, f.y) : null, q = k[j]; B.p.push(p.x, p.y, p.z); B.n.push(n[j].x, n[j].y, n[j].z); B.c.push((t ? t.r : C.r) * q, (t ? t.g : C.g) * q, (t ? t.b : C.b) * q); if (ay > ax && ay > az) B.u.push(p.x * uv, p.z * uv); else if (ax > az) B.u.push(p.z * uv, p.y * uv); else B.u.push(p.x * uv, p.y * uv); }
    }
    return this;
  }
  box(w, h, d, mat, c, o) { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return this.add(g, mat, c, {flat: true, ...o}); }
  lathe(P, n, mat, c, o) { return this.add(new THREE.LatheGeometry(P.map(p => new THREE.Vector2(p[0], p[1])), n), mat, c, o); }
  // 溝の入った柱。top が false なら途中で折れている
  column(r, h, mat, c, gold, {broken = false, ivy = 0} = {}) {
    this.box(r * 3.1, r * .5, r * 3.1, mat, c); this.at(0, r * .5, 0, k => k.lathe([[r * 1.45, 0], [r * 1.5, r * .16], [r * 1.35, r * .3], [r * 1.12, r * .36], [r * 1.2, r * .5], [r * 1.02, r * .62]], 28, mat, c));
    const H = h - r * (broken ? 1 : 2.7), g = new THREE.CylinderGeometry(r * .86, r, H, 40, 14, false), p = g.attributes.position, q = this.r(9);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), R = Math.hypot(x, z); if (R < .01) { if (broken && p.getY(i) > 0) p.setY(i, H / 2 - r * .4); continue; } const a = Math.atan2(x, z), y = p.getY(i), k = 1 - .085 * Math.pow(Math.abs(Math.sin(a * 10)), .7) + .025 * Math.sin((y / H + .5) * Math.PI); p.setX(i, x * k); p.setZ(i, z * k); if (broken && y > H / 2 - .01) p.setY(i, y - r * (.55 + .6 * Math.sin(a * 2 + q) + .28 * Math.sin(a * 5 + q))); }
    g.deleteAttribute('normal'); g.translate(0, H / 2 + r * 1.1, 0); g.computeVertexNormals(); this.add(g, mat, c, {ao: .12});
    if (!broken) this.at(0, H + r * 1.1, 0, k => { k.lathe([[r * .9, 0], [r * 1.02, r * .1], [r * .9, r * .2]], 28, 'gold', gold); k.at(0, r * .2, 0, k => { k.lathe([[r * .86, 0], [r * .92, r * .4], [r * 1.35, r * .95], [r * 1.42, r * 1.05]], 28, mat, c, {ao: .4}); for (let i = 0; i < 12; i++) k.at(0, 0, 0, k => k.at(0, r * .42, r * .98, k => k.leaf(r * .42, r * .62, 'gold', gold), {rx: .35}), {ry: i * TAU / 12}); }); k.at(0, r * 1.22, 0, k => k.box(r * 3, r * .38, r * 3, mat, c, {ao: 0})); });
    if (ivy) this.ivy(ivy, t => { const a = t * 7 + 1; return [Math.sin(a) * r * 1.12, .4 + t * H * .82, Math.cos(a) * r * 1.12, a]; });
  }
  leaf(w, h, mat, c) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, w / 2, h * .5, .06 * h, 0, h * .5, h * .1, 0, 0, 0, 0, h * .5, h * .1, -w / 2, h * .5, .06 * h, 0, h * .5, h * .1, w / 2, h * .5, .06 * h, 0, h, 0, 0, h * .5, h * .1, 0, h, 0, -w / 2, h * .5, .06 * h], 3)); return this.add(g, mat, c, {flat: true, ao: .3}); }
  // つた: path(t) に沿って葉を並べ、ときどき花をつける
  ivy(n, path, {size = .26, cols = this.L.leaf, flower = this.L.flower} = {}) { const r = this.r; for (let i = 0; i < n; i++) { const [x, y, z, a] = path(i / n), s = size * r(.6, 1.25), fl = flower && i % 9 === 4; this.at(x + r(-.12, .12), y + r(-.14, .14), z, k => { if (fl) for (let j = 0; j < 5; j++) k.at(0, 0, .05, k => k.leaf(s * .5, s * .6, 'leaf', flower), {rz: j * TAU / 5, rx: -.3}); else k.leaf(s * .8, s, 'leaf', cols[i % cols.length]); }, {ry: a + r(-.5, .5), rz: r(-2.6, 2.6), rx: r(-.4, .7)}); } return this; }
  // 岩: 段と割れ目のある、面のはっきりした形。profile(t) が高さごとの太さ
  rock(R, h, {seg = 26, rings = 14, profile = t => 1 - t, rough = .16, zs = 1, c = this.L.rock, c2 = this.L.rock2, top = null, seed = 1} = {}) {
    const g = new THREE.CylinderGeometry(1, 1, 1, seg, rings, false), p = g.attributes.position, A = new THREE.Color(c), B = new THREE.Color(c2), T = top && new THREE.Color(top), o = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), t = .5 - p.getY(i), a = Math.atan2(x, z), ci = Math.cos(a), si = Math.sin(a), edge = Math.hypot(x, z) > .5 ? 1 : 0, big = nv(si * .11 + seed * .37, ci * .11 + t * .16), fine = nv(si * .4 + seed * .19, ci * .4 + t * .9), step = (Math.floor(t * rings / 2 + big * 3) % 2) * .06, k = profile(t) * (t < .01 ? 1 : 1 + ((big - .5) * 2.4 + (fine - .5) * 1.2) * rough - step); p.setXYZ(i, si * R * k * edge, -t * h + (t > .02 && t < .98 ? (fine - .5) * h * .07 : 0), ci * R * k * zs * edge); }
    return this.add(g, 'rock', c, {flat: true, ao: 0, uv: .3, tint: (x, y, z, ny) => { const n = nv(x * .07 + seed, y * .16 + z * .05); o.copy(A).lerp(B, cl((n - .32) * 2.4)); if (T && ny > .35) o.copy(T).multiplyScalar(.86 + n * .3); return o; }});
  }
  crystal(r, h, c) { this.lathe([[0, -h * .25], [r * .8, 0], [r, h * .55], [0, h]], 6, 'gem', c, {flat: true, ao: 0}); }
  build(mats, parent, cast = false) { for (const k in this.b) { const B = this.b[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); const m = new THREE.Mesh(g, mats[k]); m.receiveShadow = k !== 'gold' && k !== 'gem'; m.castShadow = cast; m.name = k; parent.add(m); } this.b = {}; return parent; }
}
export function materials(L) {
  const lam = (map, o = {}) => air(new THREE.MeshLambertMaterial({vertexColors: true, map, bumpMap: map, bumpScale: 1.6, ...o}), L), G = matcap(L.goldCap), J = matcap(L.gemCap, 1);
  return {stone: lam(stoneTex()), brick: lam(brickTex(), {bumpScale: 3}), rock: lam(stoneTex(), {bumpMap: null}), leaf: air(new THREE.MeshLambertMaterial({vertexColors: true, side: 2}), L), gold: air(new THREE.MeshMatcapMaterial({matcap: G, vertexColors: true, side: 2}), L), gem: air(new THREE.MeshMatcapMaterial({matcap: J, vertexColors: true}), L, .6)};
}

// ---- 空と雲: 重い計算は最初の 1 回だけ。できた画像を貼る ----
const FS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const CL = `uniform sampler2D N;uniform vec3 c0,c1,c2,s0,s1,s2,s3,sc;uniform vec2 sun;uniform float seed,star;varying vec2 u;
float n(vec2 p){return texture2D(N,p).r;}
float puff(vec2 p){vec2 w=vec2(n(p*.31+seed),n(p*.31+.5))*.10;p+=w;return texture2D(N,p*.33).g*.50+texture2D(N,p*.71+.21).g*.26+texture2D(N,p*.93+.47).b*.14+texture2D(N,p*2.1+.13).b*.07+texture2D(N,p*4.3).b*.03;}
float soft(vec2 p){vec2 w=vec2(n(p*.31+seed),n(p*.31+.5))*.10;p+=w;return textureLod(N,p*.33,2.).g*.62+textureLod(N,p*.71+.21,1.5).g*.38;}
float lightOf(vec2 p,float d,vec2 L){float a=soft(p+L*.10)-soft(p-L*.04),b=puff(p+L*.05)-d;return clamp(.60-a*1.15-b*.55,0.,1.);}
vec3 ramp(float k){vec3 c=mix(c2,c1,smoothstep(.10,.52,k));return mix(c,c0,smoothstep(.44,.74,k));}`;
export function bake(renderer, w, h, frag, U) {
  const t = new THREE.WebGLRenderTarget(w, h, {depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter}), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {N: {value: noiseTex()}, ...U}, vertexShader: FS, fragmentShader: CL + frag, depthTest: false, depthWrite: false, blending: THREE.NoBlending}));
  q.frustumCulled = false; const old = renderer.getRenderTarget(); renderer.setRenderTarget(t); renderer.render(new THREE.Scene().add(q), new THREE.Camera()); renderer.setRenderTarget(old); q.material.dispose(); q.geometry.dispose(); t.texture.anisotropy = 4; return t.texture;
}
export const skyU = L => ({...Object.fromEntries(['c0', 'c1', 'c2'].map((k, i) => [k, {value: srgb(L.cloud[i])}])), ...Object.fromEntries(['s0', 's1', 's2', 's3'].map((k, i) => [k, {value: srgb(L.sky[i])}])), sc: {value: srgb(L.sunC)}, sun: {value: new THREE.Vector2(...L.sunAt)}, seed: {value: L.seed * .137}, star: {value: L.star}});
// 空の絵: 色の移り変わり → 日の光 → 薄いすじ雲 → 奥から手前へ 4 段の積雲
export const SKY = `void main(){vec2 p=vec2(u.x*2.1,u.y);float y=u.y;
 vec3 c=mix(s3,s2,smoothstep(.26,.46,y));c=mix(c,s1,smoothstep(.40,.70,y));c=mix(c,s0,smoothstep(.62,1.,y));
 vec2 q=p-vec2(sun.x*2.1,sun.y);float r=length(q);c+=sc*(smoothstep(.052,.044,r)*.5+exp(-r*r*120.)*.35+exp(-r*5.5)*.30+exp(-r*2.1)*.12);
 float ra=n(vec2(atan(q.x,q.y)*.55,.3))*n(vec2(atan(q.x,q.y)*1.3,.7));c+=sc*smoothstep(.16,.5,ra)*exp(-r*2.4)*.32;
 vec2 g=p*vec2(210.,100.);vec2 gi=floor(g),gf=fract(g)-.5;float h=fract(sin(dot(gi,vec2(12.9,78.2)))*43758.5);c+=star*smoothstep(.45,.95,y)*step(.965,h)*smoothstep(.28,.0,length(gf))*(.3+fract(h*57.));
 float ci=n(vec2(p.x*.55+p.y*.8,p.y*3.2)+n(p*.7)*.25)*n(vec2(p.x*1.7+.2,p.y*7.+p.x*.9));c=mix(c,mix(c0,s1,.12),smoothstep(.24,.52,ci)*smoothstep(.42,.72,y)*.62);
 vec2 L=normalize(vec2(sun.x*2.1,sun.y+.25)-p+vec2(0.,.12));
 for(int i=0;i<4;i++){float f=float(i),k=f/3.,z=mix(4.2,1.7,k),b=mix(.40,.17,k),hh=mix(.17,.17,k);vec2 a=p*z+vec2(f*1.73+seed,f*.41);
  float big=n(vec2(p.x*mix(.42,.26,k)+f*.31+seed,f*.17+.05))*.75+n(vec2(p.x*mix(1.3,.8,k)+f*.23,f*.29+.4))*.25;float top=b+hh*smoothstep(.36,.62,big)*1.45;float d=puff(a);float m=d*1.18+ (top-y)*mix(7.,5.2,k)-.52;float al=smoothstep(.0,mix(.05,.035,k),m);
  if(al>0.){float lt=lightOf(a,d,L);lt=clamp(lt*.70+.46*smoothstep(top-hh*1.3,top+.02,y)-.10,0.,1.);vec3 cc=ramp(lt);cc=mix(cc,s2,mix(.55,.05,k)*.8);cc=mix(cc,s3,smoothstep(b+.04,b-.17,y)*.75);cc+=sc*exp(-r*4.)*.14;c=mix(c,cc,al);}}
 gl_FragColor=vec4(c,1.);}`;
// 手前を流れる雲のかたまり 8 種（下が平らで、上がもこもこ）
export const CLOUDS = `void main(){vec2 g=u*vec2(4.,2.),id=floor(g),p=fract(g)*2.-1.;float s=id.x+id.y*4.+seed;vec2 a=p*vec2(.62,.46)+s*vec2(.37,.61);
 float lob=n(vec2(p.x*.13+s*.29,s*.17));float top=mix(-.25,.72,smoothstep(.30,.68,lob))*sqrt(max(0.,1.-p.x*p.x));float d=puff(a);
 float m=d*1.15-.46+min((top-p.y)*.9,.42)-smoothstep(-.42,-.86,p.y)*1.1-smoothstep(.60,.96,abs(p.x))*1.2-smoothstep(.62,.95,p.y)*1.2;float al=smoothstep(0.,.10,m)*smoothstep(-.86,-.40,p.y);
 float lt=lightOf(a,d,normalize(vec2(sun.x-.5,.85)))*.66+.52*smoothstep(-.62,.40,p.y)-.10;gl_FragColor=vec4(ramp(clamp(lt,0.,1.)),al);}`;
