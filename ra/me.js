// 顔の絵の、まぶた・まつげ・眉・ほお・瞳を動かす。絵は足さず、開いた目の絵のまつげの線を、閉じた線の所まで下ろす
// 線は顔の絵から測った。1 目盛り = 絵の 1/500。[x, 上のふち, まつげの厚み, 閉じた線の上のふち, 閉じた線の厚み, 下まぶたの線]
import * as THREE from 'three';
const mir = L => L.map(([x, ...v]) => [500 - x, ...v]).reverse();
const A = [[40, 204, 30, 236, 2, 214], [48, 194, 40, 232, 3, 222], [58, 186, 34, 229, 4, 226], [66, 180, 24, 228, 5, 232], [76, 173, 18, 233, 6, 247], [90, 166, 17, 238, 8, 261], [105, 161, 18, 242, 9, 267], [122, 159, 21, 244, 10, 270], [140, 162, 24, 243, 10, 270], [155, 170, 22, 240, 8, 264], [166, 180, 18, 236, 7, 250], [178, 198, 14, 232, 4, 236], [187, 215, 4, 228, 2, 230]];
const E = [[34, 220, 2, 222, 2, 224], [42, 213, 14, 220, 4, 232], [52, 204, 24, 221, 7, 234], [62, 195.5, 20.5, 227.5, 10, 245], [74, 185.5, 19, 234.5, 12.5, 261], [90, 176.5, 16, 240.5, 13, 273], [106, 172, 14, 243.5, 13.5, 279], [122, 170.5, 13.5, 244, 13.5, 280], [138, 172, 13, 242, 13, 278], [154, 177, 12, 237.5, 13, 270], [166, 184.5, 11.5, 231.5, 11, 258], [178, 197.5, 8.5, 224, 8, 236], [187, 209, 2, 220, 2, 216]];   // 2027-01-01 の新しい顔の絵から測り直した
// cy/rx/ry: 瞳のまん中と半径。floor: 眉の下のふち（ここより上は、まぶたと一緒に動かさない）、bw: 眉のある高さ
const FACE = {astral: {L: [...A, ...mir(A)], iris: [131, 215, 40, 56, 369, 215], floor: 118, bw: [55, 70, 110, 118]}, elfin: {L: [...E, ...mir(E)], iris: [132, 226, 43, 52, 368, 226], floor: 144, bw: [96, 104, 128, 138]}};
const N = 256;
function table(F) {
  const d = new Float32Array(N * 2 * 4), L = F.L; for (let i = 0; i < N; i++) { const x = (i + .5) / N * 500; let k = 0; while (k < L.length - 2 && L[k + 1][0] < x) k++; const a = L[k], b = L[k + 1], gap = b[0] - a[0] > 60, u = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))), m = u * u * (3 - 2 * u) * .4 + u * .6, v = e => (gap ? (u < .5 ? a : b)[e] : a[e] + (b[e] - a[e]) * m) / 500;
    // 目のはしから外へ、動きをなめらかに 0 へ
    const near = Math.min(...[0, L.length - 1, ...L.map((q, n) => n).filter(n => n && L[n][0] - L[n - 1][0] > 60).flatMap(n => [n - 1, n])].map(n => Math.abs(L[n][0] - x))), inside = !gap && x >= L[0][0] && x <= L[L.length - 1][0], w = inside ? 1 : Math.max(0, 1 - near / 14);
    d.set([v(1), v(2), v(3), v(4)], i * 4); d.set([v(5), w * w * (3 - 2 * w), 0, 0], (N + i) * 4); }
  const h = new Uint16Array(d.length); for (let i = 0; i < d.length; i++) h[i] = THREE.DataUtils.toHalfFloat(d[i]); const t = new THREE.DataTexture(h, N, 2, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
const T = {};
// 瞳の奥行き（10の試練 MANABI_3D 58章。本人OKの見本なので、勝手に変えない）: 目の開いた所の奥に、まぶたの面ではなく「前を向いた円」として瞳を置く。正面は元の絵と同じで、ななめ・上・横から見てもつぶれない・かたむかない
// 絵 models/<キャラ>_me.webp = 上半分が白目（A = 目の開いた所）、下半分が瞳（A = 形）。c: 瞳の中心（休みの姿勢、まぶたの面の上）、s: 絵の 1m あたりの割合（横は 6 割だけ効かせる）
const ME = {astral: {c: [[-.0397, 1.3777, .0875], [.0396, 1.3777, .0875]], s: [6.006 * .6, -7.285]}, elfin: {c: [[-.0414, 1.299, .0685], [.0433, 1.299, .0685]], s: [5.686 * .6, -6.386]}}, DEEP = .0006, TURN = .5, V0 = .32, V1 = .6;
const EYET = `uniform sampler2D mT;uniform vec3 mC[2];uniform vec2 mS;uniform float mU;varying vec3 mV,mB;
vec4 eyeT(vec4 o,vec2 q,vec2 g,vec2 gx,vec2 gy){vec3 v=normalize(-mV),c=mC[q.x<.5?0:1];c.z-=${DEEP};vec3 m=normalize(mix(vec3(0.,0.,1.),v,${TURN}));float t=dot(c-mB,m)/min(dot(-v,m),-.25);vec3 h=mB-v*t-c;
 vec3 a=vec3(m.y,-m.x,0.);float co=m.z;h=h*co+cross(a,h)+a*dot(a,h)/(1.+co);vec2 d=h.xy-(mB-c).xy;d.y+=.75*${DEEP}*v.y/max(v.z,.3);d*=mS;
 vec2 k=vec2(1.,.5/${(V1 - V0).toFixed(3)}),w=clamp(vec2(q.x,(q.y-${V0})/${(V1 - V0).toFixed(3)}),.004,.996),r=q+d-g,r1=clamp(vec2(r.x,(r.y-${V0})/${(V1 - V0).toFixed(3)}),.004,.996);
 vec4 S=textureGrad(mT,vec2(w.x,w.y*.5),gx*k,gy*k),I=textureGrad(mT,vec2(r1.x,.5+r1.y*.5),gx*k,gy*k);I.a*=step(0.,(r.x-.5)*(q.x-.5));
 return vec4(mix(o.rgb,mix(S.rgb,I.rgb,I.a),S.a*step(${V0},q.y)*step(q.y,${V1})),o.a);}
`;
const EYEV = `{mat3 sm=mat3(modelViewMatrix);
#ifdef USE_SKINNING
sm=sm*mat3(bindMatrixInverse)*mat3(skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW)*mat3(bindMatrix);
#endif
mV=transpose(sm)*mvPosition.xyz;mB=position;}
}`;
export function eyelids(mat, id, closed, parts) {
  const F = FACE[id]; if (!F || !closed) return null; const f = v => (v / 500).toFixed(5), u = {eT: {value: T[id] || (T[id] = table(F))}, eB: {value: closed}, eA: {value: new THREE.Vector4()}, eC: {value: new THREE.Vector4()}, ...(parts ? {mT: {value: parts}, mC: {value: ME[id].c.map(c => new THREE.Vector3(...c))}, mS: {value: new THREE.Vector2(...ME[id].s)}, mU: {value: 1}} : {})}, was = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => { was(s, r); Object.assign(s.uniforms, u); if (parts) s.vertexShader = 'varying vec3 mV,mB;\n' + s.vertexShader.replace(/}\s*$/, EYEV); s.fragmentShader = `uniform sampler2D eT,eB;uniform vec4 eA,eC;   // eA: 閉じ具合, 瞳の横, 瞳の縦, まつげのゆれ  eC: 眉, ほお
${parts ? EYET : ''}vec4 eyeMap(vec2 p){vec2 gx=dFdx(p),gy=dFdy(p),q=p;vec4 a=texture2D(eT,vec2(p.x,.25)),b=texture2D(eT,vec2(p.x,.75));float w=b.y,c=eA.x,H=.003;
 float U=a.x,h=a.y,C=a.z,hc=a.w,L=b.x,Y=U+max(0.,C-U)*c*w,k=mix(h,min(h,hc),smoothstep(.15,1.,c)*w),B=${f(F.floor)},D=min(.062,U-B-.004),lo=mix(L,max(C+hc,L-.034),c*c*w);
 Y+=eA.w*w*(.0022+.0016*sin(p.x*190.)+.0012*sin(p.x*83.+1.7))*(1.-c);
 if(p.y>B&&p.y<Y){float d=Y-p.y,t=.0125*sin(p.x*260.)*eA.w*w*smoothstep(.0,.03,d)*smoothstep(.05,.03,d);if(d<D)q.y=U-d;else q.y=B+(p.y-B)*(U-D-B)/max(.004,Y-D-B);q.x+=t*.35;}
 else if(p.y>=Y&&p.y<Y+k)q.y=U+(p.y-Y)*h/max(k,.001);
 else if(p.y>=Y+k){float up=L-lo;if(p.y>lo-H)q.y=p.y+(up*w+eC.y*w)*(1.-smoothstep(lo+.03,lo+.16,p.y));
  else{vec2 i=p.x<.5?vec2(${f(F.iris[0])},${f(F.iris[1])}):vec2(${f(F.iris[4])},${f(F.iris[5])});float m=1.-smoothstep(.86,1.22,length((p-i)/vec2(${f(F.iris[2])},${f(F.iris[3])})));q-=eA.yz*m${parts ? '*(1.-mU)' : ''};q.y=clamp(q.y,min(p.y,U+h+.002),max(p.y,L-.019));}}
 else{float m=smoothstep(${f(F.bw[0])},${f(F.bw[1])},p.y)*(1.-smoothstep(${f(F.bw[2])},${f(F.bw[3])},p.y));q.y-=eC.x*m;}
 vec4 o=textureGrad(map,q,gx,gy);${parts ? 'if(mU>0.)o=eyeT(o,q,eA.yz,gx,gy);' : ''}float z=step(.935,c)*w*smoothstep(B+.03,B+.06,p.y)*(1.-smoothstep(.56,.60,p.y));if(z>0.)o=mix(o,textureGrad(eB,p,gx,gy),z);return o;}
` + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor*=eyeMap(vMapUv);'); s.fragmentShader = s.fragmentShader.replace(/uniform sampler2D eT/, 'uniform sampler2D map;uniform sampler2D eT').replace('#include <map_pars_fragment>', ''); };
  mat.customProgramCacheKey = () => key + 'eye' + id + (parts ? 'm' : ''); mat.needsUpdate = true;
  const go = v => { u.eA.value.set(v.shut, v.gx, v.gy, v.lash); u.eC.value.set(v.brow, v.cheek, 0, 0); }; go.face = k => { if (u.mU) u.mU.value = k === 'hurt' ? 0 : 1; }; return go;   // やられ顔は目の形がちがうので、元の絵のまま
}
