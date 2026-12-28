// レンダラー、光、空、カメラ。カメラは全員が収まるように自動で寄り引きする
import * as THREE from 'three';

const FOV = 30, CAM_X = 9.5, CAM_Y0 = -3, CAM_Y1 = 8, MIN_W = 8.5, MIN_H = 5;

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
  function resize() {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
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
  return {renderer, scene, camera, sun, resize, frameCamera, render: () => renderer.render(scene, camera), snap: () => { cam.ready = false; }};
}
