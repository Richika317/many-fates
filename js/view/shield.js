// 下必殺（シールドバッシュ）の光の盾。形は 10の試練 のシールドバッシュと同じで、色は水色
import * as THREE from 'three';
const sh = (u, frag) => new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t,f,o;varying vec3 p;float cut(float d){float w=fwidth(d)*1.2+1e-4;return smoothstep(-w,w,d);}' + frag});
export function makeShield() {
  const s = new THREE.Shape(); s.moveTo(0, .78); s.bezierCurveTo(.3, .62, .52, .6, .62, .58); s.bezierCurveTo(.64, -.05, .42, -.52, 0, -.82); s.bezierCurveTo(-.42, -.52, -.64, -.05, -.62, .58); s.bezierCurveTo(-.52, .6, -.3, .62, 0, .78);
  const g = new THREE.Group(), U = {t: {value: 0}, f: {value: 0}, o: {value: 1}}, geo = k => { const q = new THREE.ShapeGeometry(s, 24), a = q.attributes.position; for (let i = 0; i < a.count; i++) { a.setXY(i, a.getX(i) * k, a.getY(i) * k); } return q; };
  // ふくらみ: 細かく割った面を前へ曲げる
  const pts = s.getPoints(16).slice(0, -1), grid = (k0, k1, n, z) => { const P = [], I = [], m = pts.length; for (let j = 0; j <= n; j++) { const k = k0 + (k1 - k0) * j / n; for (const q of pts) { const x = q.x * k, y = q.y * k; P.push(x, y, z - x * x * .55 - y * y * .12); } } for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * m + i, b = j * m + (i + 1) % m; I.push(a, b, a + m, b, b + m, a + m); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); return q; };
  const add = (q, m, r) => { const o = new THREE.Mesh(q, m); o.renderOrder = r; g.add(o); return o; };
  add(grid(0, .93, 6, 0), sh(U, `void main(){float w=p.x+p.y*.45-mod(t*1.6,3.2)+1.2;float hi=cut(.09-abs(w))+cut(.028-abs(w-.17));vec3 c=mix(vec3(.24,.62,.92),vec3(.62,.90,1.),cut(p.x*.9+p.y*.25));c=mix(c,vec3(.93,.99,1.),clamp(hi,0.,1.)*.8);c=mix(c,vec3(1.),f);float a=(.52+.30*clamp(hi,0.,1.)+f*.4)*o;gl_FragColor=vec4(c*a,a);}`), 5);
  const rim = sh(U, `void main(){vec3 c=mix(vec3(.10,.44,.80),vec3(.88,.98,1.),cut(p.y*.6+p.x*.5+.05));c=mix(c,vec3(1.),f);gl_FragColor=vec4(c*o,o);}`);
  add(grid(.91, 1.03, 2, .02), rim, 6); add(grid(.74, .775, 1, .03), rim, 6);
  const bar = (a, b, w) => { const q = new THREE.PlaneGeometry(a, b, 12, 12), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i) + w; P.setXYZ(i, x, y, .04 - x * x * .55 - y * y * .12); } return add(q, rim, 6); };
  bar(.055, 1.12, -.02); bar(.84, .055, .22);
  g.userData.set = (t, f, o) => { U.t.value = t; U.f.value = Math.min(1, f); U.o.value = o; }; g.visible = false; return g;
}
