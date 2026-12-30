// 復活の足場: 自分の色に光る円盤。残り時間ぶん光の輪が減っていき、降りると砕けるように消える
import * as THREE from 'three';
const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), rim = new THREE.CylinderGeometry(1, .72, .13, 48, 1, true).translate(0, -.065, 0);
const VS = 'varying vec2 p;varying float h;void main(){p=position.xz;h=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const mat = (c, frag) => new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {c: {value: new THREE.Color(c)}, t: {value: 0}, left: {value: 1}, k: {value: 1}}, vertexShader: VS, fragmentShader: 'uniform vec3 c;uniform float t,left,k;varying vec2 p;varying float h;float sw(float d){float w=fwidth(d)*1.2+1e-4;return smoothstep(-w,w,d);}\n' + frag});
export function makePad(color) {
  const g = new THREE.Group(), top = new THREE.Mesh(geo, mat(color, `void main(){float r=length(p),a=atan(p.x,p.y)/6.2832+.5;if(r>1.)discard;
    float ring=sw(.98-r)*sw(r-.86),on=sw(left-a),in1=sw(.72-r)*sw(r-.69),st=abs(fract(a*8.+t*.04)-.5),star=sw(.40*(1.-r/.66)-st)*sw(.66-r)*sw(r-.16),core=sw(.12-r);
    vec3 q=mix(c*.34+vec3(.05,.06,.12),c,.25+.35*(1.-r));q=mix(q,mix(c,vec3(1.),.35),star*.75+in1);q=mix(q,vec3(1.),core);q=mix(q,mix(c*.3,mix(c,vec3(1.),.6),on),ring);
    gl_FragColor=vec4(q,(.86+.12*ring)*k);}`)), side = new THREE.Mesh(rim, mat(color, 'void main(){float e=smoothstep(-.13,0.,h);gl_FragColor=vec4(mix(c*.45,mix(c,vec3(1.),.65),sw(h+.028)),(.35+.65*e)*k);}'));
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.96, .96, 1, 40, 1, true).translate(0, .5, 0), mat(color, 'void main(){gl_FragColor=vec4(mix(c,vec3(1.),.4),(1.-h)*(1.-h)*.42*k);}')); beam.scale.y = 1.5; beam.material.side = THREE.BackSide;
  side.renderOrder = 3; top.renderOrder = 4; beam.renderOrder = 3; g.add(side, top, beam); g.scale.set(.78, 1, .78); g.visible = false; g.userData = {out: 0, beam}; return g;
}
// on: 足場に乗っているか、left: 残り時間 1 → 0。降りたら true を 1 回返す
export function padUpdate(g, on, x, y, left, dt) {
  const U = g.userData; let gone = false; if (on) { g.visible = true; U.out = 1; U.on = true; g.position.set(x, y, 0); } else { if (U.on) { U.on = false; gone = true; } U.out = Math.max(0, U.out - dt / .28); g.visible = U.out > 0; }
  if (!g.visible) return gone; const e = 1 - U.out, s = .78 * (1 + e * .5); g.scale.set(s, 1, s);
  for (const m of g.children) { const u = m.material.uniforms; u.t.value += dt; u.left.value = left; u.k.value = U.out * (left < .2 && on ? .72 + .28 * Math.sin(u.t.value * 22) : 1); } U.beam.scale.y = on ? 1.5 : 1.5 + e; return gone;
}
