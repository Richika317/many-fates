// レンダラー、光、空、カメラ。カメラは全員が収まるように自動で寄り引きする
import * as THREE from 'three';

const FOV = 30, CAM_X = 9.5, CAM_Y0 = -3, CAM_Y1 = 8, MIN_W = 8.5, MIN_H = 5;

// 光のにじみ: エフェクトだけを小さな画面に描き、何段階もぼかして元の絵に重ねる（空やキャラは白くならない）
const FS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
class Glow {
  constructor(renderer) {
    this.r = renderer; this.T = []; this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s = new THREE.Scene().add(this.q); this.c = new THREE.Camera();
    const M = (f, o = {}) => new THREE.ShaderMaterial({uniforms: {t: {value: null}, b: {value: null}, e: {value: new THREE.Vector2()}, k: {value: 1}}, vertexShader: FS, fragmentShader: 'uniform sampler2D t,b;uniform vec2 e;uniform float k;varying vec2 u;' + f, depthTest: false, depthWrite: false, ...o});
    this.down = M('void main(){vec4 s=texture2D(t,u)*4.;s+=texture2D(t,u+e*vec2(1.,1.))+texture2D(t,u+e*vec2(-1.,1.))+texture2D(t,u+e*vec2(1.,-1.))+texture2D(t,u-e);gl_FragColor=s/8.;}');
    this.up = M('void main(){vec4 s=(texture2D(t,u+e*vec2(1.,1.))+texture2D(t,u+e*vec2(-1.,1.))+texture2D(t,u+e*vec2(1.,-1.))+texture2D(t,u-e))*2.+texture2D(t,u+e*vec2(2.,0.))+texture2D(t,u-e*vec2(2.,0.))+texture2D(t,u+e*vec2(0.,2.))+texture2D(t,u-e*vec2(0.,2.));gl_FragColor=s/12.*k+texture2D(b,u);}');
    this.mix = M('void main(){vec3 c=texture2D(t,u).rgb*k;gl_FragColor=vec4(1.-exp(-c*1.1),1.);}', {transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor});
  }
  size(w, h) { for (const t of this.T) t.dispose(); this.T = []; this.U = []; for (let i = 0; i < 5; i++) { const W = Math.max(4, w >> (i + 1)), H = Math.max(4, h >> (i + 1)), o = {depthBuffer: false, type: THREE.HalfFloatType}; this.T.push(new THREE.WebGLRenderTarget(W, H, o)); if (i < 4) this.U.push(new THREE.WebGLRenderTarget(W, H, o)); } }
  pass(m, src, dst, k = 1, b = null) { const U = m.uniforms; U.t.value = src.texture; U.b.value = b && b.texture; U.k.value = k; U.e.value.set(.5 / src.width, .5 / src.height).multiplyScalar(m === this.up ? 1 : 2); this.q.material = m; this.r.setRenderTarget(dst); this.r.render(this.s, this.c); }
  draw(scene, camera, layer) {
    const r = this.r, au = r.shadowMap.autoUpdate, mask = camera.layers.mask, col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(), ac = r.autoClear; r.shadowMap.autoUpdate = false; camera.layers.set(layer); r.setClearColor(0, 0); r.autoClear = true; r.setRenderTarget(this.T[0]); r.render(scene, camera); camera.layers.mask = mask;
    for (let i = 1; i < 5; i++) this.pass(this.down, this.T[i - 1], this.T[i]); let s = this.T[4]; for (let i = 3; i >= 0; i--) { this.pass(this.up, s, this.U[i], .85, this.T[i]); s = this.U[i]; }
    r.autoClear = false; this.pass(this.mix, s, null, .15); r.autoClear = ac; r.setClearColor(col, al); r.shadowMap.autoUpdate = au;
  }
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, .1, 600);
  camera.position.set(0, 4, 30);
  const hemi = new THREE.HemisphereLight('#ffffff', '#56506a', 1.35), sun = new THREE.DirectionalLight('#fff4e0', 2.2);
  sun.position.set(-9, 22, 16); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -11, right: 11, top: 11, bottom: -6, near: 1, far: 70});
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  scene.add(hemi, sun);
  // 空: 上が深い青、地平が朝焼けの色
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){float h=normalize(p).y;vec3 a=vec3(.13,.17,.42),b=vec3(.42,.52,.86),c=vec3(1.,.80,.66);vec3 col=h>0.?mix(b,a,pow(h,.55)):mix(b,c,clamp(-h*2.6,0.,1.));col=mix(col,c,exp(-abs(h+.06)*9.)*.85);gl_FragColor=vec4(col,1.);}'}));
  scene.add(sky);
  scene.fog = new THREE.Fog('#b9c0ee', 60, 260);
  const cam = {x: 0, y: 4, d: 30, ready: false};
  const glow = new Glow(renderer);
  function resize() {
    const w = innerWidth, h = innerHeight, dp = devicePixelRatio || 1, pr = Math.max(.6, Math.min(2, dp < 1.4 ? dp * 1.5 : dp) * out.q);   // 画面より細かく描いて縮める。重いときは out.q を下げる
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false); glow.size(w * pr | 0, h * pr | 0);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    return {w, h, pr};
  }
  // 生きている全員が入る枠を求め、そこへなめらかに寄せる
  function frameCamera(fighters, dt) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0;
    for (const f of fighters) { if (f.st === 'dead') continue; n++; const x = THREE.MathUtils.clamp(f.x / 1000, -CAM_X, CAM_X), y = THREE.MathUtils.clamp(f.y / 1000, CAM_Y0, CAM_Y1); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (!n) { x0 = -4; x1 = 4; y0 = 0; y1 = 3; }
    const w = Math.max(MIN_W, x1 - x0 + 5), h = Math.max(MIN_H, y1 - y0 + 4.2);
    const tv = Math.tan(FOV * Math.PI / 360), d = Math.max(h / (2 * tv), w / (2 * tv * camera.aspect));
    const tx = (x0 + x1) / 2, ty = (y0 + y1) / 2 + 1.25, k = cam.ready ? 1 - Math.exp(-dt * 4.5) : 1; cam.ready = true;
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.d += (d - cam.d) * k;
    camera.position.set(cam.x, cam.y + cam.d * .035, cam.d); camera.lookAt(cam.x, cam.y, 0);
  }
  const out = {q: 1, renderer, scene, camera, sun, resize, frameCamera, render: lit => { renderer.setRenderTarget(null); renderer.render(scene, camera); if (lit) glow.draw(scene, camera, 1); }, snap: () => { cam.ready = false; }};
  return out;
}
