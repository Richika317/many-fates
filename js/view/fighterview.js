// キャラの見た目。モデルと動きの仕組みは 10の試練 のものを使い、対戦の計算の状態を毎フレーム映す
import {ink} from '../../ra/cel2.js';
import * as THREE from 'three';
import {makeGirl} from '../../ra/girl.js';
import {Rig} from '../../ra/rig.js';
import {Trail} from '../../ra/fx.js';
import {SETS} from '../../ra/motion.js';
import {CHARS} from '../sim/chars.js';
import {MOVES, GRABS, THROWS} from '../sim/moves.js';
import {intangible, warping, GUARD, DASH_INIT} from '../sim/fighter.js';
import {POSE_OF, EXTRA, segmentAt} from './poses.js';
import {Gait} from './gait.js';
import {FLIP, AIR_AIM, flipAt, saltoAt} from './jump.js';
import {Idler, aimStand, alive} from './stand.js';
import {Recover, aimSpot} from './recover.js';
import {Gaze, gazeAt} from './gaze.js';
import {loopClock, CROUCH_AIM, holdFoot, aimEdge, makeStars, starsUpdate} from './edge.js';
import {FootLock, FootPlant} from './footlock.js';
import {Eyes} from './eyes.js';
import {makePad, padUpdate} from './revive.js';
import {REVIVE} from '../sim/match.js';
import {shieldAt} from '../sim/combat.js';
const OPEN_EYES = {shut: 0, gx: 0, gy: 0, brow: 0, cheek: 0, lash: 0};   // 痛い顔は絵のまま
import {isSplat, splatAt, placeSplat} from './splat.js';
import {ledgeAt, ledgeRoot, ledgeGrip} from './ledge.js';
import {Blend, blendTime, Step, Heavy, Soft} from './human.js';
import {Launch, launchKind, flinchKind} from './launch.js';
import {ENTER_AIM, LAST, enterLift, enterGlow} from './enter.js';
import {tenouchi, turnHand, freeHand} from './tenouchi.js';
import {aimKeys, point, aimWeapon, holdUp, stance, reachL, clearFloor, layWeapon, gripTwo, STANCE} from './aim.js';
import {slashMat, tintTrail, ENCHANT, SPELL, fatten} from './vfx.js';
import {makeShield} from './shield.js';
import {flashing, flashPos} from './flash.js';
import {parryPose, PARRY} from './parry.js';
import {usmashLift, sweepTurn} from './heavy.js';
import {iceBlock} from '../../ra/ice.js';
import {bodyMove, track, lowest, center} from './body.js';
import {gripAt, turnAt, weaponDir, grabClock, throwClock, dangle, makeHalo, haloUpdate, settle} from './grapple.js';
const UPRIGHT = {air: 1, jumpsquat: 1, ledge: 1, getup: 1, land: 1};   // エルフィンが杖を立てて持つ状態

const MODEL_H = {astral: 1.574, elfin: 1.611};   // モデルの元の身長
const YAW = 1.2;                                  // 横向きから少しだけ手前へ向ける（ラジアン）
const COLORS = ['#ff5a5a', '#4f8dff', '#ffc93c', '#4fd07a'];
export const SLOT_COLOR = [...COLORS];   // 枠の色。チーム戦では、枠の番号ではなくチームの色になる
export function tint(teams) { COLORS.forEach((_, i) => { SLOT_COLOR[i] = COLORS[teams ? teams[i] : i]; }); }

// 進む速さ → 足の回転の速さ。足が床をすべりにくい値を tools/ugoki.mjs で測って決める
const GT = new THREE.Vector3(), LQ = new THREE.Quaternion(), LR = new THREE.Quaternion(), LV = new THREE.Vector3();
// ジャストガードの構えで、剣・杖の先が向く方（前、上、手前）
const PARRY_AIM = {astral: [-.05, 1, .05], elfin: [-.30, 1, .12]};
const PLANT = {idle: 1, crouch: 1, shield: 1, shieldoff: 1, land: 1, hold: 1, grab: 1, throw: 1, stun: 1, break: 1, jumpsquat: 1, turn: 1, hitstun: 1, frozen: 1};   // hitstun: 床で殴られてよろけている間も、両足を床に着ける
export const STRIDE = {astral: {dash: .06, walk: .143, walkMax: 13.6}, elfin: {dash: .07, walk: .146, walkMax: 13.8}};
// 頭の上の札（「1P」や「CPU」）を描く
function drawTag(c, slot, text) {
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  let px = text.length > 2 ? 34 : 40; g.font = `900 ${px}px system-ui,sans-serif`; while (px > 12 && g.measureText(text).width > 116) g.font = `900 ${--px}px system-ui,sans-serif`;   // 長い名前は、枠に収まるまで小さくする
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#1a1830'; g.strokeText(text, 64, 34); g.fillStyle = SLOT_COLOR[slot]; g.fillText(text, 64, 34);
}
function tag(slot) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; drawTag(c, slot, (slot + 1) + 'P');
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(c), depthTest: false, transparent: true})); s.scale.set(.9, .45, 1); s.renderOrder = 10; return s;
}

// 溜めの点滅の拍。溜まるほど速く、強くなる。n: 何回目の光か、k: いまの明るさ
export function chargeBeat(f, m) {
  const u = Math.min(1, f.charge / m.charge.max), hold = f.chold || 0, q = u < 1 ? f.charge / 11 + 3.2 * u * u : m.charge.max / 11 + 3.2 + hold / 5, n = Math.floor(q), p = q - n; return {n, k: (p < .5 ? 1 : .22) * (.40 + .30 * u)};
}
export const STAR_FLY = 100;
// 星になって飛んでいく道すじ。u: 0 → 1。画面の上から入ってきて、空の奥へ小さくなる（どの引き具合でも見えるよう、カメラから見た場所で決める）
const RAY = new THREE.Vector3();
export function starAt(camera, nx, u, out) { const e = 1 - (1 - u) * (1 - u); RAY.set(nx * (1 - .25 * e), 1.35 - .95 * Math.min(1, e * 1.25) + .12 * u * u, .5).unproject(camera).sub(camera.position).normalize(); return out.copy(camera.position).addScaledVector(RAY, 13 + 40 * u * u + 6 * u); }
// チームの色のふち。体の輪郭だけに出るよう、少し奥へ（見ている線に沿って）下げる。太さは画面で測って、いつも同じ
function teamLine(c) {
  const m = ink(.01, c, 0, 1), a = m.vertexShader.indexOf('float px='), b = m.vertexShader.indexOf('gl_Position=projectionMatrix*p;');
  m.vertexShader = m.vertexShader.slice(0, a) + 'float px=-p.z/(projectionMatrix[1][1]*hp);p.xyz+=n*clamp(hp*.0062,2.2,7.)*px;p.xyz*=1.+.30/max(.5,-p.z);vS=1.;' + m.vertexShader.slice(b); return m;
}
export class FighterView {
  dress(n) { if (n !== (this.skin || 0)) { this.skin = n; this.k.dye(n); } }   // 色ちがい
  static async create(scene, charId, slot) {
    const k = await makeGirl(charId, true), v = new FighterView(); v.scene = scene;
    v.char = charId; v.slot = slot; v.k = k; v.rig = new Rig(k, {...SETS[charId], ...EXTRA[charId], idle: {...SETS[charId].idle, ...EXTRA[charId].idle}});
    v.h = CHARS[charId].height / 1000;
    // 足を床に合わせる仕組みが「モデルの親の高さ = 床の高さ」を前提にしているので、親はシーン直下に 1 つだけ置く
    v.g = new THREE.Group(); v.g.rotation.order = 'ZYX'; v.g.scale.setScalar(v.h / MODEL_H[charId]); v.g.add(k.root);
    v.tag = tag(slot); scene.add(v.tag);
    // ガードのバリア: ふちが光る球に、ゆっくり回る帯の模様。耐久が減るほど小さくなる
    v.bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: {c: {value: new THREE.Color(SLOT_COLOR[slot])}, t: {value: 0}, hit: {value: 0}, low: {value: 0}},
      vertexShader: 'varying vec3 n;varying vec3 v;varying vec3 p;void main(){p=position;n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
      fragmentShader: `uniform vec3 c;uniform float t,hit,low;varying vec3 n;varying vec3 v;varying vec3 p;float cut(float d){float w=fwidth(d)*1.2+1e-4;return smoothstep(-w,w,d);}
        void main(){float z=abs(dot(normalize(n),normalize(v))),f=1.-z;vec3 k=mix(c,vec3(1.,.22,.16),low*(.5+.5*sin(t*14.)));
        float wob=.03*sin(p.y*5.+t*3.)+.02*sin(p.x*7.-t*4.);float rim=cut(f-.74-wob*.6),in2=cut(f-.52-wob)*.5,hl=cut(.20-length((p.xy-vec2(-.42,.50))*vec2(1.,1.5)))*(1.-rim)+cut(.07-length((p.xy-vec2(-.20,.72))*vec2(1.,1.4)));
        vec3 q=mix(k,vec3(1.),.18+.25*in2);q=mix(q,mix(k,vec3(1.),.62),rim);q=mix(q,vec3(1.),clamp(hl*step(0.,p.z)+hit*.55,0.,1.));float a=.16+.16*in2+.62*rim+hl*.55*step(0.,p.z)+hit*.3;gl_FragColor=vec4(q,clamp(a*(p.z<0.?.0:1.),0.,.92));}`}));
    v.trail = new Trail(scene, charId === 'elfin' ? '#d9ffb0' : '#ffd98a'); slashMat(v.trail, charId === 'elfin' ? 'staff' : 'blade');   // 武器の光の跡（10の試練と同じもの）
    if (charId === 'elfin') { v.halo = makeHalo(); scene.add(v.halo); }
    if (charId === 'astral') { v.shield = makeShield(); scene.add(v.shield); }
    v.stars = makeStars(); scene.add(v.stars);
    v.bubble.visible = false; v.bubble.renderOrder = 5; scene.add(v.bubble); v.bt = 0;
    v.pad = makePad(SLOT_COLOR[slot]); scene.add(v.pad);
    v.key = ''; v.yaw = slot % 2 ? -YAW : YAW; v.roll = 0; v.last = null; v.flashT = 0;
    scene.add(v.g); return v;
  }
  flash(k = 1) { this.flashT = .07; this.flashK = k; }
  // 状態からポーズを選ぶ。key が変わったときだけポーズを切り替える
  choose(f) {
    if (this.ent >= 0 && this.ent < LAST) return {key: 'enter', seg: {pose: 'enterK', rate: 99}};
    if (this.LG) return this.LG.u === 0 && f.st === 'ledge' ? {key: 'ledge', seg: {pose: 'hang', rate: 26}} : {key: 'getup', seg: {pose: 'climbK', rate: 99}};
    if (f.st === 'attack' && f.move) {
      const segs = POSE_OF[f.char][f.move], i = segmentAt(segs, f.t);
      const set = this.rig.set[segs[i].pose]; return {key: f.move + ':' + i, seg: set && set.P ? {...segs[i], body: set} : segs[i]};
    }
    // 体ごと回る動き（転がる・倒れる・起きる・空中回避）
    if (f.st === 'down' && this.key.slice(0, 5) !== 'body:') { const up = this.pitchOf(f); this.prone = up > 0; } else if (f.st !== 'down' && f.st !== 'tech') this.prone = false;
    if (f.st === 'tech' && f.t <= 1 && (f.dk === 'techS')) this.prone = false;
    const bm = bodyMove(f, this.prone); if (bm) return {key: 'body:' + bm + (f.st === 'dodge' ? ':' + f.dk : ''), seg: {pose: bm, rate: 99, body: this.rig.set[bm]}};
    if (f.st === 'crouch') return {key: 'crouch', seg: {pose: 'crouchK', rate: 99}};
    if (this.parryT >= 0 && this.parryT < PARRY.hold && f.st === 'idle') return {key: 'parry', seg: {pose: 'parryP', rate: 99}};   // ジャストガードの構え
    if (f.st === 'shield') return {key: f.hitstun > 0 ? 'shieldHit' : 'shield', seg: {pose: f.hitstun > 0 ? 'guardHit' : 'guardP', rate: f.hitstun > 0 ? 44 : 30}};
    if (f.st === 'break') return {key: 'break', seg: {pose: 'hurt', rate: 30}};
    if (f.tip) return {key: 'tipped', seg: {pose: 'tipP', rate: 40}};
    if (f.st === 'frozen') return {key: 'frozen', seg: {pose: 'frozenP', rate: 60}};
    if (f.st === 'stun') return {key: 'stun', seg: {pose: 'dizzyK', rate: 99}};
    if (f.st === 'dodge') { const pose = {spot: 'dodgeS', rollF: 'dodgeF', rollB: 'dodgeB', air: 'dodge', airDir: 'dodge'}[f.dk] || 'dodge'; return {key: 'dodge:' + f.dk, seg: {pose, rate: 34}}; }
    if (f.st === 'grab') { return {key: 'grab', seg: {pose: f.char === 'elfin' && (!f.dk || f.dk === 'stand') ? 'grabS' : 'grabK', rate: 99}}; }
    if (f.st === 'hold') return f.pc > 0 ? {key: 'pummel:' + (f.t - (GRABS[f.char].pummelGap - f.pc)), seg: {pose: 'pummelK', rate: 99}} : {key: 'hold', seg: {pose: 'holdP', rate: 99}};
    if (f.st === 'throw') { const id = f.dk.slice(1) || 'f'; return {key: 'throw:' + id, seg: {pose: {f: 'throwF', b: 'throwB', u: 'throwU', d: 'throwD'}[id], rate: 99}}; }
    if (f.st === 'ledge') return {key: 'ledge', seg: {pose: 'hang', rate: 30}};
    if (f.st === 'getup') return {key: 'getup', seg: {pose: 'climbK', rate: 99, clipAt: .28, sync: {f0: f.lag >> 1, total: f.lag}}};
    if (f.st === 'down') return {key: 'down' + (f.lk || ''), seg: {pose: 'downK', rate: 99}};
    if (f.st === 'tech') {
      if (f.dk === 'riseS') return {key: 'rise', seg: {pose: 'riseK', rate: 99, clipAt: .36, sync: {f0: f.lag * 2 / 3 | 0, total: f.lag}}};
      const roll = f.dk === 'techR' || f.dk === 'riseR', pose = !roll ? 'dodgeS' : f.ddx === f.face ? 'dodgeF' : 'dodgeB'; return {key: 'tech:' + f.dk, seg: {pose: f.t > f.lag - 8 ? 'idle' : pose, rate: 30}};
    }
    if (f.st === 'held') { const th = this.by && this.by.st === 'throw' && this.by.t > 4; return {key: th ? 'thrown' : 'held', seg: {pose: th ? 'thrownP' : 'heldP', rate: th ? 20 : 34}}; }
    // 着地: 硬直が終わっても、沈んでから起きるまでの動きは最後まで見せる
    if (f.st === 'land' && f.dk === 'clash') return {key: 'clash', seg: {pose: 'hurtS1', rate: 99}};   // 相殺で弾かれた
    if (f.st === 'land' && f.lag <= 6) { if (this.landF !== f.t) { if (f.t <= 1 && !this.landOn) { this.landOn = true; this.landT = .24; this.landSoft = f.lag <= 2; } } this.landF = f.t; return {key: 'landK', seg: {pose: this.landSoft ? 'landSoft' : 'landK', rate: 99}}; }
    if (f.st === 'idle' && this.landOn && this.landT > 0) return {key: 'landK', seg: {pose: this.landSoft ? 'landSoft' : 'landK', rate: 99}};
    this.landOn = false;
    const air = !f.ground;
    if (f.st === 'hitstun' || f.st === 'tumble') return this.hurt(f);
    if (f.st === 'idle' && f.tt === 1) return {key: 'teeter', seg: {pose: 'teeterK', rate: 99}};   // 崖ぎわでよろける
    if (f.st === 'walk') { return {key: 'walk', seg: {pose: 'walkS', rate: 14}}; }
    if (f.st === 'idle' && Math.abs(f.vx) > 45 && f.vx * f.face > 0 || f.st === 'turn') return {key: 'brake', seg: {pose: 'brakeP', rate: 30}};
    if (f.st === 'jumpsquat') this.hopQ = true; else if (f.ground) this.hopB = this.hopQ = false; else if (this.hopQ && f.st === 'air' && f.t < 12 && f.vx * f.face < -25) this.hopB = true;   // 跳んですぐ後ろへ動いていたら、後ろジャンプの形
    if (f.st === 'jumpsquat') return {key: 'squat', seg: {pose: 'crouchJ', rate: 75}};
    if (f.st === 'air') { const v = f.vy, p = f.help ? 'helpP' : this.twirl > .15 ? 'twirlP' : f.ff ? 'diveP' : v > 70 ? (this.hopB ? 'backR' : 'riseP') : v > -50 ? (this.hopB ? 'backC' : 'crestP') : this.hopB ? 'backF' : 'fallP'; return {key: p, seg: {pose: p, rate: p === 'helpP' ? 10 : p === 'riseP' || p === 'backR' ? 75 : p === 'twirlP' ? 24 : p === 'diveP' ? 16 : 8}}; }   // 上昇の形は一瞬で決まり、あとはゆっくり変わる
    if (f.st === 'dash' && f.t < DASH_INIT) return {key: 'step:' + f.face, seg: {pose: 'stepK', rate: 99}};
    if (f.st === 'idle' && this.fid) return {key: this.fid, seg: {pose: this.fid, rate: 99}};   // 立っている間の仕草
    const pose = f.st === 'jumpsquat' ? 'land' : f.st === 'land' ? 'land' : f.st === 'turn' ? 'stop' : f.st === 'dash' ? 'run' : air ? (f.vy > 0 ? 'jump' : 'fall') : 'idle';
    return {key: pose, seg: {pose, rate: pose === 'land' ? 26 : 12}};
  }
  // 体の前後の傾き（度、+ = 前へ倒れている）。-180〜180
  pitchOf(f) { let p = -this.roll * 180 / Math.PI * f.face; p -= Math.round(p / 360) * 360; return p; }
  // 転がる・倒れる間は、体の中心を計算の位置に合わせ、いちばん低い所を床に着ける
  settle(f, t, dt) {
    const g = this.g, B = this.body, use = f.ground && (B && t >= (B.from || 0) || Math.abs(this.roll) > .012), ctl = this.ctl || (this.ctl = {w: 0, x: 0, y: 0, c: new THREE.Vector3()});
    if (this.by || this.off) { ctl.w = 0; center(this.k.nodes, ctl.c); ctl.px = ctl.c.x - f.x / 1000; ctl.py = ctl.c.y - f.y / 1000; return; }   // 人の手にある間は、床に合わせない
    if (!use) { ctl.w = Math.max(0, ctl.w - dt * 12); center(this.k.nodes, ctl.c); ctl.px = ctl.c.x - f.x / 1000; ctl.py = ctl.c.y - f.y / 1000; if (B && B.Z) g.position.z += track(B.Z, t); if (ctl.w > 0 && ctl.lx && f.ground) { g.position.x += ctl.lx * ctl.w; g.updateMatrixWorld(true); } return; }
    if (ctl.w === 0) { ctl.x = ctl.px || 0; ctl.fresh = true; } ctl.w = 1;
    center(this.k.nodes, ctl.c); const base = B && !/^down|K$/.test(this.key.slice(5)) ? 0 : 0, want = f.x / 1000 + ctl.x + base; ctl.x *= Math.exp(-dt * 14);
    ctl.lx = want - ctl.c.x; if (B && B.Z) { ctl.lx = 0; g.position.z += track(B.Z, t); } g.position.x += ctl.lx;
    const lift = B ? track(B.H, t) : 0, y = f.y / 1000 + lift - lowest(this.k.nodes, 1);
    // 空中から落ちてきた直後は、見た目の高さからなめらかに床へ下ろす
    if (ctl.fresh) { center(this.k.nodes, ctl.c); ctl.y = Math.max(0, (ctl.py || 0) + f.y / 1000 - (ctl.c.y + y)); if (ctl.y > .5) ctl.y = .5; ctl.fresh = false; } ctl.y *= Math.exp(-dt * 26);
    g.position.y += y + ctl.y; g.updateMatrixWorld(true);
  }
  // 盾: 空いた手を前へ突き出し、そこに盾を構える。面が見えるように少しカメラへ向ける
  holdShield(f, on, dt, N) {
    const S = this.shield, u = this.su = THREE.MathUtils.clamp((this.su || 0) + (on && f.t < 38 ? 10 : -9) * dt, 0, 1), w = u * u * (3 - 2 * u); S.visible = u > 0 && this.g.visible; if (!S.visible) return;
    const p = this.sp || (this.sp = new THREE.Vector3()), push = f.t >= 9 && f.t <= 28 ? .1 : 0; N.armL.getWorldPosition(p); p.x += f.face * (.40 + push); p.y -= .10; p.z = .12; reachL(N, p, w); N.handL.getWorldPosition(p);
    S.position.set(p.x + f.face * .14, p.y - .02, p.z + .12); S.rotation.set(0, f.face * (.80 + .3 * (1 - w)), -f.face * .08, 'YZX'); const pop = 1 + .3 * Math.sin(w * Math.PI); S.scale.setScalar(Math.max(.01, w * pop) * .98);
    this.sflash = Math.max(0, (this.sflash || 0) - dt * 5); this.st = (this.st || 0) + dt; S.userData.set(this.st, this.sflash + (1 - w) * .7, w);
  }
  // 跡の出だしを細くする（四角く切れた端を見せない）
  fadeIn(dt) { this.tin = Math.min(1, (this.tin || 0) + dt * 15); const h = this.trail.p[0]; h[6] = Math.min(h[6], this.tin);
    // 通り道の角ばりを、前後の点とならしてなめらかな弧にする
    const P = this.trail.p; for (let i = 1; i < Math.min(16, P.length - 1); i++) { if (P[i + 1][6] <= .01 || P[i - 1][6] <= .01) continue; for (let j = 0; j < 6; j++) P[i][j] = (P[i - 1][j] + P[i][j] * 2 + P[i + 1][j]) / 4; }
  }
  // やられ: 受けた瞬間に、押された向きへ体が折れる。飛ばす向きで 4 通り
  hurt(f) {
    if (f.hitlag > 0 && f.hitlag > (this.lastLag || 0)) {
      this.hn = (this.hn || 0) + 1; this.snap = .05; const la = (f.ls > 0 ? f.la : Math.atan2(f.vy, f.vx) * 180 / Math.PI) * Math.PI / 180, up = Math.sin(la), push = Math.cos(la) * f.face;
      const hy = this.hitY === undefined ? .55 : this.hitY; this.hitY = undefined;
      if (f.st === 'tumble') { this.hp = launchKind(f, hy); (this.launch || (this.launch = new Launch())).start(this.hp); } else { this.hp = flinchKind(f, hy); if (this.launch) this.launch.on = false; }
    }
    this.lastLag = f.hitlag; if (f.st === 'tumble' && !(this.launch && this.launch.on)) return {key: 'tumble', seg: {pose: 'tumbleP', rate: 14}};
    return {key: 'hurt:' + (this.hn || 0), seg: {pose: this.hp || 'hurtF', rate: 99}};
  }
  // 星になる撃墜: 空の奥へくるくる回りながら小さくなっていき、最後に光る
  starFly(f, dt) {
    const g = this.g, cam = this.cam; if (!cam) { g.visible = false; return; } const S = this.sky || (this.sky = {x: Math.sign((this.last ? this.last.x : f.x) || 1) * .42, a: 0, p: new THREE.Vector3()}), u = f.t / STAR_FLY; g.visible = true; this.tag.visible = false; this.bubble.visible = false; if (this.shield) this.shield.visible = false; if (this.ice) this.ice.visible = false;
    if (isSplat(f)) {   // 画面にぶつかって張りつく
      S.splat = true; if (!S.on) { S.on = true; this.rig.pose('splatP', 99); if (this.blend) this.blend.on = false; this.key = ''; this.off = null; this.lo = null; this.k.mood && this.k.mood('hurt'); } const a = splatAt(f.t); this.rig.update(dt, {speed: 0, air: 0, free: false, ground: false, look: null, vel: {f: 0, s: 0, u: a && a.y < -.3 ? -5 : 0}, turn: 0});
      g.visible = placeSplat(g, cam, this.h, f.t, Math.sign(S.x)); if (!g.visible) g.rotation.set(0, 0, 0); return;
    }
    S.a += dt * 9; g.rotation.set(0, S.a * .35, S.a); const hc = this.h / 2; starAt(cam, S.x, u, S.p); g.position.set(S.p.x + Math.sin(S.a) * hc, S.p.y - Math.cos(S.a) * hc, S.p.z); this.key = ''; this.off = null; this.lo = null; if (this.blend) this.blend.on = false;
    if (f.t >= STAR_FLY - 1) { g.rotation.set(0, 0, 0); g.visible = false; }
  }
  // state と views は、つかみ・投げの相手に体を合わせるために使う（なくても動く）
  sync(f, dt, state = null, views = null) {
    freeHand(this.k.nodes); if (f.st === 'air' && f.tum) f = {...f, st: 'tumble'};   // 立て直すまで転がって落ちる
    // 崖: 手や足を台にかける動き。転がって上がるときの後半は、床の前転として見せる
    if (f.st === 'ledge') this.fromL = true; else if (f.st !== 'getup' && !(f.st === 'attack' && f.move === 'getupatk')) this.fromL = false;
    let LG = ledgeAt(f, state, this.fromL); if (LG && LG.roll) { f = LG.f; LG = null; } this.LG = LG;
    this.padGone = padUpdate(this.pad, f.st === 'revive', f.x / 1000, f.y / 1000, 1 - Math.max(0, f.t - REVIVE.drop) / (REVIVE.max - REVIVE.drop), dt); if (f.st === 'revive') { if (this.was !== 'revive') { this.key = ''; this.last = null; this.roll = 0; this.yaw = f.face * YAW; } f = {...f, st: 'idle', ground: true, inv: 0}; this.was = 'revive'; } else { if (this.was === 'revive') this.jumps = undefined; this.was = f.st; }   // 足場の上では、立って待つ
    if (this.ent < 0) f = {...f, st: 'dead', star: 0}; const EN = this.ent >= 0 && this.ent < LAST;   // ent: 試合前の登場。undefined = 登場していない（null は 0 以上と判定されるので使わない）、負 = まだ現れていない
    const g = this.g; this.by = f.st === 'held' && state && f.partner >= 0 ? state.fighters[f.partner] : null;
    if (f.st === 'dead' && f.star && f.t < STAR_FLY && f.stocks > 0) { this.starFly(f, dt); return; } this.sky = null;
    g.visible = this.tag.visible = f.st !== 'dead'; if (!g.visible) { this.key = ''; this.last = null; this.off = null; if (this.blend) this.blend.on = false; this.bubble.visible = false; if (this.shield) this.shield.visible = false; if (this.ice) this.ice.visible = false; return; }
    // 横必殺: 相手のまわりに消えては現れる
    let gone = false; if (flashing(f)) { const q = flashPos(f); gone = q.hide; if (this.fi !== q.i) { this.fi = q.i; if (q.i) { this.yaw = q.face * YAW; this.last = {x: q.x, y: q.y}; if (this.plant) this.plant = null; this.step = null; } } f = {...f, x: q.x, y: q.y, face: q.face, ground: q.ground}; } else this.fi = 0;
    const b = this.bubble, on = f.st === 'shield'; b.visible = on;
    if (on) { const r = this.h * (.3 + .32 * f.sh / GUARD.max), u = b.material.uniforms; this.bt += dt; b.scale.setScalar(r); { const [sx, sy] = shieldAt(f), e = 1 - Math.exp(-dt * 30); this.bx = this.wasOn ? this.bx + (sx - f.x - this.bx) * e : sx - f.x; this.by2 = this.wasOn ? this.by2 + (sy - f.y - this.by2) * e : sy - f.y; b.position.set((f.x + this.bx) / 1000, (f.y + this.by2) / 1000, 0); } u.t.value = this.bt; u.hit.value = f.hitstun > 0 || f.hitlag > 0 ? .8 : 0; u.low.value = f.sh < GUARD.max * .25 ? 1 : 0; } this.wasOn = on;
    const reach = f.st === 'attack' && f.move + f.t !== this.lastAt; this.lastAt = f.move + f.t;   /* 当たったコマの姿勢と剣の跡まで進めてから止める */ if (this.parryT >= 0) { this.parryT += dt * 60; if (f.st !== 'idle' || this.parryT >= PARRY.hold + PARRY.back) this.parryT = -1; } const PR = parryPose(this.parryT ?? -1); /* ジャストガードの構えは、止まっている間に決まる */ const frozen = f.hitlag > 0 && !reach && !(PR > 0), adt = frozen ? 0 : dt; if (!frozen) this.lastLag = 0;
    if (this.landT > 0) this.landT -= adt;
    if (!this.idler) this.idler = new Idler(f.slot); this.fid = this.idler.update(f.st === 'idle' && !LG && f.tt !== 1 && Math.abs(f.vx) < 4 && !(this.landT > 0), adt, f.char);
    const {key, seg} = this.choose(f);
    if (key !== this.key) {
      if (!this.blend) this.blend = new Blend(this.k.nodes); if (this.key) this.blend.start(blendTime(f, key)); this.key = key; this.rig.pose(seg.pose, seg.rate || 12);
      this.clip = null;
      if (seg.clipAt !== undefined) {
        // 振りのクリップは、当たる瞬間が技の発生に合うよう前半の速さを決め、後半は技の終わりまでかけて戻す（途中で固まらないように）
        const m = seg.sync || MOVES[f.char][f.move], f0 = (seg.sync ? seg.sync.f0 : m.hits.length ? m.hits[0].f0 : m.shoot ? m.shoot.f : 8) + 1,   // 判定のない技（飛び道具など）は、撃つ瞬間に合わせる
        K = this.rig.set[seg.pose].K, end = K[K.length - 1][0];
        this.clip = {f0, before: THREE.MathUtils.clamp(seg.clipAt / (f0 / 60), .4, 3.2), after: THREE.MathUtils.clamp((end - seg.clipAt) / (Math.max(4, m.total - f0) / 60), .3, 3.2)};
      }
    }
    this.body = seg.body || null;
    this.speed = this.clip ? (f.t <= this.clip.f0 ? this.clip.before : this.clip.after) : 1;
    // ためている間は振りを止める
    const m = f.st === 'attack' ? MOVES[f.char][f.move] : null, charging = m && m.charge && f.t === m.charge.from && f.charge > 0;
    // スマッシュの溜め: 力をこめて小刻みに震え、一定の間隔で体が光る。溜まるほど震えも光も速く強くなる
    const sm = charging && !m.charge.sp && !frozen, cu = sm ? f.charge / m.charge.max : 0; this.cn = sm ? (this.cn || 0) + 1 : 0; this.shiver = sm ? Math.sin(this.cn * 2.6) * (.006 + .016 * cu) : 0; this.glow = sm ? chargeBeat(f, m).k : 0;
    this.rig.cs = charging ? 1e-4 : this.speed;
    // 向き: ゆっくり振り向く。後ろ向きに出す技はその間だけ反転
    const want = (f.st === 'dodge' && f.dk === 'rollF' && f.t > f.lag * .7 ? -f.face : f.face) * YAW + (seg.back ? Math.PI * f.face : 0);
    if (this.bk && !seg.back && f.face === -this.bk) this.yaw -= Math.PI * 2 * this.bk; this.bk = seg.back ? f.face : 0;   // 振り向いたまま終わった: 回りなおさずに、そのままつなぐ
    this.yaw += (want - this.yaw) * (1 - Math.exp(-adt * 22));
    // 投げ: 体ごと振り向く。後ろ投げは手を離した瞬間に向きが入れかわるので、その前後がつながるようにする
    if (f.st === 'throw') { const id = f.dk.slice(1), T = THROWS[f.char][id], u = turnAt(id, throwClock(f.char, id, f.t)); this.yaw = id === 'b' && f.t >= T.at && f.partner < 0 ? f.face * YAW : f.face * YAW * (1 - 2 * u); }
    // 2 段ジャンプ: くるんと横に 1 回転する
    if (this.jumps !== undefined && f.jumps < this.jumps && f.st === 'air') { this.twirl = 1; this.hopB = f.vx * f.face < -25; }
    this.jumps = LG ? undefined : f.jumps; if (f.st !== 'air' && this.twirl > 0) { if (f.char === 'astral') { const a = flipAt(this.twirl); this.roll -= f.face * (a > Math.PI ? a - Math.PI * 2 : a); } this.twirl = 0; }   // 崖からのジャンプでは回らない。前宙の途中で技を出したら、残りの傾きをすばやく戻す
    if (this.twirl > 0) this.twirl = Math.max(0, this.twirl - adt / FLIP[f.char]);
    const sal = f.char === 'astral' && f.st === 'attack' && f.move === 'uair' ? f.face * saltoAt(f.t) : 0; if (!sal && this.sal) this.roll += this.sal - Math.round(this.sal / (2 * Math.PI)) * 2 * Math.PI; this.sal = sal;   // 空中上の宙返り。途中で着地したら、近いほうへすばやく起きる
    const flip = f.char === 'astral' && this.twirl > 0 ? -f.face * flipAt(this.twirl) : sal, tw = f.char === 'astral' ? 0 : this.twirl || 0; g.rotation.y = this.yaw - f.face * Math.PI * 2 * tw * tw * (3 - 2 * tw);
    if (f.st === 'attack' && f.move === 'downatk') g.rotation.y += f.face * sweepTurn(f.t) * Math.PI / 180;   // 起き上がり攻撃: 低い姿勢のまま、体ごと一周なぎ払う
    this.rig.spin = seg.spin || 0; this.smear(f);
    // のびちぢみ: 踏み切りで縦にのび、着地でつぶれ、すぐ元へ戻る（当たり判定の要る攻撃中は使わない）
    { const st = f.st, was = this.sst; if (st !== was) { if (st === 'air' && was === 'jumpsquat') this.sqz = .13; else if (was === 'air' && (st === 'land' || st === 'idle')) this.sqz = -.13; this.sst = st; }
      const goal = st === 'jumpsquat' ? -.09 : st === 'air' && f.ff ? .05 : 0, calm = st === 'air' || st === 'land' || st === 'idle' || st === 'jumpsquat' || st === 'dash' || st === 'walk'; this.sqz = (this.sqz || 0) + (goal - (this.sqz || 0)) * (1 - Math.exp(-adt * (calm ? 11 : 60))); if (Math.abs(this.sqz) < .002 || !calm && Math.abs(this.sqz) < .01) this.sqz = 0;
      // 殴られた側: 止まっている間は体がつぶれて震え、飛び出すときに進む向きへのびる。強く飛ぶほど大きい
      const hurt = f.st === 'hitstun' || f.st === 'tumble', pw = Math.min(1, (f.hitstun || 0) / 60); if (hurt && frozen) { this.sqz = -(.06 + .16 * pw) * (.8 + .2 * Math.cos(f.hitlag * 2.2)); this.sqh = pw; } else if (hurt && this.sqh) { this.sqz = .08 + .18 * this.sqh; this.sqh = 0; } else if (hurt) this.sqz *= Math.exp(adt * 48);
      const S0 = this.s0 || (this.s0 = g.scale.y), y = 1 + this.sqz, w = 1 / Math.sqrt(y); g.scale.set(S0 * w, S0 * y, S0 * w); }
    // 吹っ飛び中は体ごと回る
    const D2R = Math.PI / 180; let bodyT = 0;
    if (this.body) {
      const B = this.body, F0 = B.N / (f.st === 'down' || f.st === 'attack' ? B.N : Math.max(1, f.lag)); bodyT = f.t * F0;
      if (this.bkey !== key) { this.bkey = key; let d = this.pitchOf(f) - track(B.P, 0); d -= Math.round(d / 360) * 360; this.pd = B.D ? 0 : d; this.p0 = this.pitchOf(f); }
      let p = track(B.P, bodyT) + this.pd * Math.exp(-bodyT / 4);
      if (B.D) { const k = track(B.D, bodyT), up = f.ddy > 0 ? 1 : f.ddy < 0 ? -1 : 0, fw = f.ddx * f.face, to = up > 0 ? fw * 42 : up < 0 ? fw * -38 : fw * 74; p = to * k; }
      this.roll = -p * D2R * f.face;
    } else {
    if (this.bkey) { this.bkey = ''; this.roll -= Math.round(this.roll / (2 * Math.PI)) * 2 * Math.PI; }
    const LN = this.launch; if (LN && LN.on && f.st !== 'tumble') { LN.on = false; this.roll -= Math.round(this.roll / (2 * Math.PI)) * 2 * Math.PI; this.roll0 = .3; }
    if (this.roll0 > 0) this.roll0 -= adt;
    if (LN && LN.on) { this.roll = LN.update(f, this.roll, adt, frozen); g.rotation.y += LN.tw; }
    else if (f.st === 'tumble' && !f.ground) this.roll += adt * 4 * (f.vx >= 0 ? -1 : 1); else { this.roll *= Math.exp(-adt * (f.move === 'downatk' ? 17 : f.move === 'getupatk' ? 11 : f.ground ? 26 : this.roll0 > 0 && f.st === 'air' ? 8 : 18)); if (Math.abs(this.roll) < .01) this.roll = 0; }
    }
    // 横回転（空中回避のひねり）と、前方回避の終わりの振り向き
    if (this.body && this.body.W) g.rotation.y -= track(this.body.W, bodyT) * D2R * f.face;
    // つかまれている・投げられている間は、相手の手に合わせて体を傾ける（場所は、全員の姿勢が決まったあとに grapple.js の join が合わせる）。
    // 手を離れたら、見えていた場所から計算の場所へなめらかに移る
    const a = this.by;
    if (a) { const id = a.st === 'throw' ? a.dk.slice(1) : '', want = -gripAt(a.char, a.st, id, a.t, a.pc, state.frame)[3] * D2R * a.face; this.roll = this.off && (a.st === 'throw' || a.t > 6) ? want : this.roll + (want - this.roll) * .4; if (!this.off) { this.off = {x: 0, y: 0, z: 0}; this.jp = new THREE.Vector3(f.x / 1000 - (f.x / 1000 - (this.last ? this.last.x : f.x) / 1000), this.g.position.y, 0); } }
    else if (this.off) {
      this.jp = null; if (this.rel) { this.off.x = this.rel.x - f.x / 1000; this.off.y = this.rel.y - f.y / 1000; this.off.z = this.rel.z; this.rel = null; }
      const k = Math.exp(-adt * 11); this.off.x *= k; this.off.y *= k; this.off.z *= k; if (Math.hypot(this.off.x, this.off.y, this.off.z) < .01) this.off = null;
    }
    const RL = this.roll + flip; g.rotation.z = RL;
    // 体の中心で回るように、回したぶん位置をずらす。ヒットストップ中は細かく震える
    const hc = this.h / 2, shake = frozen && f.st !== 'attack' ? Math.sin(f.hitlag * 2.6) * Math.min(.1, .02 + f.hitlag * .006) : 0;
    g.position.set(f.x / 1000 + Math.sin(RL) * hc + shake + (this.shiver || 0), f.y / 1000 + hc - Math.cos(RL) * hc, 0);
    const hop = f.st === 'attack' && f.move === 'usmash' && f.char === 'astral' ? usmashLift(f.t) : 0; g.position.y += hop;   // 上スマッシュは跳び上がって斬る
    if (EN) g.position.y += enterLift(f.char, this.ent);
    // 崖から離れた直後は、見えていた場所から計算の場所へなめらかに移る
    if (LG) { this.roll = ledgeRoot(LG, g.position); g.rotation.z = this.roll; (this.lo || (this.lo = new THREE.Vector3())).set(g.position.x - f.x / 1000, g.position.y - f.y / 1000, g.position.z); }
    else if (this.lo) { this.lo.multiplyScalar(Math.exp(-adt * 12)); g.position.x += this.lo.x; g.position.y += this.lo.y; g.position.z += this.lo.z; if (this.lo.length() < .01) this.lo = null; }
    if (a && this.jp) g.position.copy(this.jp);   // 前のコマで手元へ合わせた場所のまま、髪と布を計算する（計算上の場所へ戻すと、そのずれが風になる）
    else if (this.off) { g.position.x += this.off.x; g.position.y += this.off.y; g.position.z += this.off.z; }
    this.tag.position.set(f.x / 1000, f.y / 1000 + this.h + .5, .2);
    // 歩きは小さな歩幅、ダッシュは全力の走り。足の回転を進む速さに合わせる
    const S = STRIDE[f.char], sp = f.st === 'dash' ? Math.abs(f.vx) * S.dash : Math.min(S.walkMax, Math.abs(f.vx) * S.walk), step = f.st === 'dash' && f.t < DASH_INIT, free = (f.st === 'idle' || f.st === 'dash') && !step;
    if (step) this.rig.ph = Math.PI * 1.02;   // 走り出しの最後に着く左足から、走りの 1 歩目につなぐ
    const p = this.last || {x: f.x, y: f.y}, i = adt > 0 ? 1 / adt / 1000 : 0, c = THREE.MathUtils.clamp;
    const opt = {late: !(f.st === 'attack' && f.move === 'jab4' && f.char === 'astral'), speed: free ? sp : 0, air: f.ground ? 0 : -f.vy * .06, free, ground: (LG ? LG.u > .7 : f.ground) && !this.body,
      vel: {f: c((f.x - p.x) * i * f.face, -12, 15), s: 0, u: c((f.y - p.y) * i, -14, 12), up: this.lift = c((this.lift || 0) + (f.st === 'air' && (f.help || f.ff) && f.vy < -60 || f.st === 'attack' && f.move === 'dair' && !f.ground && f.vy < -60 ? 4 : -5) * adt, 0, 1)}, turn: 0};
    // ヒットストップ中: 受けた側は体が折れるところまで一気に動いて止まり、当てた側はごくゆっくり振り抜き続ける
    let rdt = f.st === 'frozen' && f.t > 3 ? 0 : adt; if (frozen) { if (this.snap > 0) { rdt = Math.min(dt, this.snap); this.snap -= dt; } else rdt = f.st === 'attack' ? dt * .05 : 0; }
    // 体ごと回る動きは、対戦の計算のコマに関節をぴったり合わせる
    if (this.body && this.rig.clip && !frozen) { this.rig.clip.t = Math.min(this.rig.clip.end, bodyT / 60); this.rig.cs = 1e-6; }
    const edge = this.key === 'teeter' || this.key === 'stun'; if (edge) { loopClock(this.rig, seg.pose); opt.look = null; } else if (this.key === 'crouch') loopClock(this.rig, seg.pose);
    if (LG && this.rig.clip && !frozen) { this.rig.clip.t = Math.min(this.rig.clip.end, LG.u); this.rig.cs = 1e-6; }
    if (EN && this.rig.clip) { this.rig.clip.t = Math.min(this.rig.clip.end, this.ent / 60); this.rig.cs = 1e-6; }
    if (step && this.rig.clip && !frozen) { this.rig.clip.t = Math.min(this.rig.clip.end, f.t / 60); this.rig.cs = 1e-6; }
    const syn = !LG && f.st === 'attack' && this.rig.clip && this.rig.set[seg.pose]; if (syn && syn.sync && !frozen) { this.rig.clip.t = Math.min(this.rig.clip.end, Math.max(0, f.t - (syn.from || 0)) / 60); this.rig.cs = 1e-6; if (syn.raw) opt.look = 0; }   // 体がどれだけ回っても顔は相手のほうへ
    if (this.rig.clip && !frozen && (f.st === 'grab' || f.st === 'throw' || f.st === 'hold')) { this.rig.clip.t = Math.min(this.rig.clip.end, (f.st === 'grab' ? grabClock(f) : f.st === 'hold' && f.pc > 0 ? GRABS[f.char].pummelGap - f.pc : f.st === 'throw' ? throwClock(f.char, f.dk.slice(1), f.t) : f.t) / 60); this.rig.cs = 1e-6; }
    // 振っている間は武器の先に光の跡を引く。速い振りでも跡がなめらかになるよう、1 フレームを細かく刻む
    const mv = f.st === 'attack' && !LG ? MOVES[f.char][f.move] : null, swing = !!mv && !(f.move === 'downatk' && f.t > 23) && (mv.hits.some(h => !h.late && f.t >= Math.max(Math.min(3, h.f0 - 1), h.f0 - (/^u/.test(f.move) ? 6 : f.move === 'getupatk' ? 1 : 3)) && f.t <= h.f1 + 2) || (!!mv.shoot && mv.shoot.kind !== 'ember' && f.t >= mv.shoot.f - 4 && f.t <= mv.shoot.f + 4));
    const w = this.k.nodes.weaponR, tip = () => [w.localToWorld(new THREE.Vector3(0, 0, .25)), w.localToWorld(new THREE.Vector3(0, -.03, 1.12))];
    if (f.char === 'elfin' && f.st === 'attack') tintTrail(this.trail, ENCHANT[f.move] || SPELL[f.move] || 'staff');
    if (mv) this.trail.m.material.uniforms.hv.value = f.move.endsWith('smash') || f.move === 'sspecial' ? 1 : f.char === 'elfin' && ENCHANT[f.move] === 'fire' ? .7 : .12;
    if (swing && adt > 0) { const n = 8, sf = Math.min(1, adt * 60); for (let q = 1; q <= n; q++) { if (syn && syn.raw && this.rig.clip) this.rig.clip.t = Math.min(this.rig.clip.end, Math.max(0, f.t - sf + sf * q / n) / 60); opt.cloth = q === n; this.rig.update(adt / n, opt); this.blend.apply(adt / n); g.updateMatrixWorld(true); aimWeapon(this.k.nodes, f, f.t - sf + sf * q / n); if (q < n) { this.trail.push(1, ...tip(), adt / n); this.fadeIn(adt / n); } } this.trail.push(1, ...tip(), adt / n); this.fadeIn(adt / n); this.trail.update(1); this.trail.fat = f.move === 'jab1' ? .62 : 0; fatten(this.trail); }   // 弱1段目: 刃が横を向いて過ぎるので、そのままだと光が糸になる
    else { this.rig.update(rdt, opt); this.blend.apply(adt); if (f.char === 'astral') { g.updateMatrixWorld(true); (this.heavy || (this.heavy = new Heavy(this.k.nodes, g))).update(f.st === 'dash' && !step && !frozen, adt); } g.updateMatrixWorld(true); this.settle(f, bodyT, adt); if (mv) aimWeapon(this.k.nodes, f, f.t); this.up = Math.max(0, Math.min(1, (this.up || 0) + (f.char === 'elfin' && (!LG && (UPRIGHT[f.st] || this.key === 'landK') || (f.move === 'uspecial' && f.st === 'attack' && f.t < 14)) ? 1 : -1) * adt * 12)); if (this.up > 0) holdUp(this.k.nodes, f.face, this.up); if (!frozen) this.tin = 0; if (!frozen || f.st === 'hitstun' || f.st === 'tumble') { this.trail.update(0, ...tip(), f.st === 'hitstun' || f.st === 'tumble' ? dt * 3 : dt); fatten(this.trail); } }
    // 止まっていても生きて見せる: 4 秒の呼吸と、くり返しの読めない小さなゆれ。胸 → 肩 → 頭 → 手 と少しずつ遅れて伝わる
    { const on = this.aw = THREE.MathUtils.clamp((this.aw || 0) + ((f.st === 'idle' || this.key === 'landK') && !frozen && !edge ? 4 : -9) * dt, 0, 1); if (on > 0) { this.at = (this.at || f.slot * 1.7) + dt; alive(this.k.nodes, f.char, this.at, on * on * (3 - 2 * on)); } }
    // やわらかさ: 走り出し・急停止・着地で、上半身と腕が遅れてついてくる
    { const L0 = this.last || f, ok = adt > 0 && !LG && !this.by && !this.off && !this.body && !EN && !globalThis.__still && Math.abs(f.x - L0.x) < 900; if (!this.soft) this.soft = new Soft(this.k.nodes); this.soft.update(ok ? (f.x - L0.x) * f.face / adt / 1000 : 0, ok ? (f.y - L0.y) / adt / 1000 : 0, adt, ok && f.st !== 'tumble', f.st === 'attack'); }
    // 両手の構え: ガードと、剣を突き立てる（杖で地面を打つ）必殺技
    const N = this.k.nodes, ST = STANCE[f.char], ramp = (k, on, r) => this[k] = c((this[k] || 0) + (on ? 1 : -1.2) * adt * r, 0, 1), ds = f.st === 'attack' && f.move === 'dspecial';
    if (PR > 0) { const q = PARRY_AIM[f.char]; point(N, (this.pv || (this.pv = new THREE.Vector3())).set(q[0] * f.face, q[1], q[2]).normalize(), PR); }
    stance(N, f.face, f.hitstun > 0 ? {...ST.guard, x: ST.guard.x - .1, e: ST.guard.e + 8} : ST.guard, ramp('gw', f.st === 'shield', 16));
    // つかんだ手: 相手がいる間は join が襟元へ合わせる。離したあとは、伸ばした腕を振り抜いて戻す
    const vic = f.partner >= 0 && (f.st === 'hold' || f.st === 'throw') && views && views[f.partner]; this.rw = c((this.rw || 0) + (vic ? 10 : -7) * adt, 0, 1);
    if (!vic && this.rw > 0 && this.gripP) { this.gripP.x += f.face * adt * 1.2 * (f.st === 'throw' ? 1 : 0); reachL(N, this.gripP, this.rw * this.rw); }
    const gid = f.st === 'throw' ? f.dk.slice(1) : f.st === 'hold' ? f.pc > 0 ? 'pummel' : 'hold' : f.st === 'grab' ? 'grab' : ''; if (gid) weaponDir(f.char, gid, gid === 'grab' ? grabClock(f) : gid === 'pummel' ? GRABS[f.char].pummelGap - f.pc : f.st === 'throw' ? throwClock(f.char, gid, f.t) : f.t, gid === 'b' && f.partner < 0 ? f.face : f.face * (gid === 'b' ? 1 - 2 * turnAt('b', throwClock(f.char, 'b', f.t)) : 1), this.wd || (this.wd = new THREE.Vector3()));
    if (ramp('gd', !!gid, 7) > 0) point(N, this.wd, this.gd * this.gd * (3 - 2 * this.gd)); dangle(N, f.face, ramp('dg', !!a, 12));
    if (AIR_AIM[f.char] && ramp('aw2', /^(riseP|crestP|fallP|back[RCF])$/.test(this.key) || f.char === 'elfin' && f.st === 'attack' && !f.ground && f.t > Math.max(MOVES.elfin[f.move].total - 12, ...MOVES.elfin[f.move].hits.map(h => h.f1 + 6)), 9) > 0) { const q = AIR_AIM[f.char]; point(N, (this.ad || (this.ad = new THREE.Vector3())).set(q[0] * f.face, q[1], q[2] * f.face).normalize(), this.aw2 * this.aw2 * (3 - 2 * this.aw2)); }
    aimStand(N, f.char, 'idle', f.face, ramp('iw', this.key === 'idle' || this.key === this.fid, 7), this.at || 0); aimStand(N, f.char, 'walk', f.face, ramp('ww', this.key === 'walk', 9), 0, this.gait ? this.gait.ph : 0);
    if (EN) aimKeys(N, f, ENTER_AIM[f.char], this.ent, Math.min(1, (LAST - this.ent) / 9));
    if (f.st === 'dodge' && f.dk === 'spot') aimSpot(N, f);
    if (f.char === 'elfin') { if (!this.rec) this.rec = new Recover(); this.rec.update(N, f, f.st === 'attack' ? MOVES.elfin[f.move] : null, adt); }   // 技の終わり: 杖を頭の上から回して、体の横へ立てる
    if (ramp('cw', this.key === 'crouch', 9) > 0) { const q = CROUCH_AIM[f.char]; point(N, (this.cd || (this.cd = new THREE.Vector3())).set(q[0] * f.face, q[1], q[2] * f.face).normalize(), this.cw * this.cw * (3 - 2 * this.cw)); }
    // もがく: 原作では足は床に着いたまま、上体をゆする
    if (a && a.st === 'hold') { const q = state.frame * .26, s = Math.sin(q) * .075; for (const [k, d] of [['chest', s], ['head', Math.sin(q - .8) * .09], ['armR', Math.sin(q - 1.2) * .16]]) if (N[k]) N[k].rotateX(d); }
    if (this.halo) { haloUpdate(this.halo, !!vic, frozen ? 0 : dt, f.st === 'hold' && f.pc > 0 ? Math.max(0, 1 - (GRABS[f.char].pummelGap - f.pc) / 7) : 0); }
    if (this.launch) this.launch.limbs(N, f, adt, (this.lt0 = (this.lt0 || 0) + adt), ramp('ln', this.launch.on && !frozen, 10));
    gripTwo(N, ramp('tw2', f.st === 'attack' && f.char === 'elfin' && (f.move === 'dair' && f.t < 20 || f.move === 'dsmash' && f.t < 49) || f.char === 'astral' && f.st === 'attack' && (f.move === 'fsmash' && f.t < 50 || f.move === 'dsmash' && f.t < 46 || f.move === 'usmash' && f.t < 21 || f.move === 'ftilt' && f.t < 11 || f.move === 'uspecial' && (f.t < 13 || f.t > 27) && f.t < 58 || f.move === 'sspecial' && f.t < 13), 8));
    // 手の内: こぶしから斬れるように、剣の軸のまわりに手ごと回す
    { const on = f.st === 'attack' && !LG, want = on ? tenouchi(f.char, f.move, f.face, f.t) : [0, 0], lim = (on ? 60 : 24) * adt * 60, h = this.th || (this.th = [0, 0]); if (!on || !tenouchi.has(f.char, f.move)) h[0] -= Math.round(h[0] / 360) * 360; for (let i = 0; i < 2; i++) h[i] += c(want[i] - h[i], -lim, lim); const k = this.hk = c((this.hk || 0) + (!LG && !/^(ledge|getup|held|down|tech|dead)$/.test(f.st) ? 1 : -1) * adt * 7, 0, 1); turnHand(N, this.hr || (this.hr = this.k.q.handR.p.clone().multiply(this.k.q.handR.q)), h[0], h[1], k, !on); }
    layWeapon(N, ramp('lw', f.st === 'down' && f.t > 3, 9)); if (LG) ledgeGrip(N, LG, f.char === 'elfin', f.st === 'ledge'); else if (f.ground) { if (f.move === 'downatk' && f.t < 12) settle(N, g, f.y / 1000); clearFloor(N, f.char, f.y / 1000); }
    // 盾を傾けると、上半身もそちらへ少し寄る
    { const e = 1 - Math.exp(-dt * 14), sh = f.st === 'shield'; this.lx = (this.lx || 0) + ((sh ? f.gx / 1000 : 0) - (this.lx || 0)) * e; this.ly = (this.ly || 0) + ((sh ? f.gy / 1000 : 0) - (this.ly || 0)) * e;
      if (Math.abs(this.lx) + Math.abs(this.ly) > .01) for (const [k, m] of [['chest', .16], ['head', .12]]) { const n = N[k]; if (!n) continue; n.parent.getWorldQuaternion(LQ).invert(); n.quaternion.premultiply(LR.setFromAxisAngle(LV.set(0, 0, 1).applyQuaternion(LQ), (this.ly * f.face - this.lx) * m)); n.updateWorldMatrix(false, true); } }
    if (this.shield) this.holdShield(f, ds, adt, N);
    // 歩き・走りの間は、着いた足を床に止める
    if (!this.feet) this.feet = new FootLock(this.k.nodes);
    if (f.ground && !step && f.st === 'dash' && this.lastFace === f.face) this.feet.update(f.y / 1000, f.face, adt > 0); else this.feet.reset();
    if (f.hitlag <= 0 || f.ground) this.onG = f.ground; const stuck = f.hitlag > 0 && this.onG && (f.st === 'hitstun' || f.st === 'tumble');   // 地上で強く殴られた: 飛び出すまでの止まっている間は、まだ両足が床に着いている
    const own = syn && (syn.plant === false || syn.hop && this.k.root.position.y > .01), PL = !LG && !hop && !own && this.key !== 'teeter' && (f.ground || stuck) && !this.body && Math.abs(this.roll) < .05 && !this.off && (f.st === 'attack' || PLANT[f.st] || stuck) && !(f.st === 'idle' && this.landT > .2 && Math.abs(f.vx) > 60); if (!this.plant) this.plant = new FootPlant(N, this.k.base && this.k.base.ft); const lift = f.char === 'astral' && f.st === 'attack' && (f.move === 'fsmash' && f.t >= 18 && f.t < 27 || f.move === 'dsmash' && f.t >= 17 && f.t < 26); this.plant.free = lift ? 'L' : '';   // 振りかぶりで前足を高く上げる
    this.plant.update(f.y / 1000, f.face, PL, adt || (frozen ? 0 : dt));
    if (!this.gait) this.gait = new Gait(N, this.k.base && this.k.base.ft); if (!LG) this.stepped = this.gait.update(f.y / 1000, f.face, this.key === 'walk' && f.ground && !frozen, this.last && this.lastFace === f.face ? (f.x - this.last.x) / 1000 * f.face : 0, Math.abs(f.vx), adt);
    this.tw1 = Math.max(0, Math.min(1, (this.tw1 || 0) + (this.key === 'teeter' ? 8 : -12) * dt)); if (this.key === 'teeter') { holdFoot(N, f, this.tw1); aimEdge(N, this.rig, f, this.tw1); }
    starsUpdate(this.stars, f.st === 'stun', N, f.face, frozen ? 0 : dt);
    if (!this.step) this.step = new Step(N); if (!frozen) this.step.update(f.y / 1000, PL && !lift && f.st === 'attack' && f.t > 1, adt); this.blend.keep(frozen || !adt || blendTime(f, this.key) === 0 ? 0 : .62 * Math.min(3, adt * 60), f.st === 'attack');
    g.updateMatrixWorld(true); this.k.laid = f.st === 'down'; this.rig.drape();   // マント・腰の布・ふさは、体の形が全部決まってから（跳びこみ斬りの弱4段目だけは、元の順番のほうが布がきれいに広がる）
    this.lastFace = f.face; this.last = {x: f.x, y: f.y};
    this.freeze(f, dt);
    // 表情: 攻撃を受けている間・つかまれている間は、痛そうな顔になる
    if (this.k.mood) { const h = f.hitstun > 0 && f.st !== 'shield' || /^(held|down|stun|break)$/.test(f.st), o = state && state.fighters.filter(q => q !== f && q.slot !== f.slot && q.st !== 'dead').sort((p, q) => Math.hypot(p.x - f.x, p.y - f.y) - Math.hypot(q.x - f.x, q.y - f.y))[0]; const big = mv && /smash|uspecial/.test(f.move) && mv.hits.length && f.t >= mv.hits[0].f0 - 3 && f.t <= mv.hits[mv.hits.length - 1].f1 + 12; this.k.mood(h ? 'hurt' : big ? 'shout' : 'battle'); if (this.k.eyes) { const G = this.gaze || (this.gaze = new Gaze()), see = !h && !LG && !this.body && !!o && /^(idle|walk|crouch|shield|shieldoff|air|land)$/.test(f.st) && this.key !== 'teeter' && Math.hypot(o.x - f.x, o.y - f.y) < 9000, z = gazeAt(G, this.k, o ? GT.set(o.x / 1000, (o.y + CHARS[o.char].height * .82) / 1000, .35) : null, see, frozen ? 0 : dt);   // 目が先、頭があと
      this.k.eyes(h ? OPEN_EYES : (this.eye || (this.eye = new Eyes())).step(frozen ? 0 : dt, {look: see ? -z.eyeY : o ? (f.y - o.y) / 2600 : 0, lookX: see ? z.eyeX : 0})); } }   // 戦っている間はきりっとした顔、大技では叫ぶ
    if (gone) g.visible = false; if (warping(f)) g.visible = this.tag.visible = false;   // ワープ中は姿を消す
    // 無敵中は点滅、被弾時は白く光る
    this.flashT = Math.max(0, this.flashT - dt);
    // 回避で攻撃が当たらない間は、青白く光る
    const ghost = intangible(f), dizzy = f.st === 'stun', am = mv && mv.armor && f.t >= mv.armor.f0 && f.t <= mv.armor.f1, sh = this.k.shared; sh.flashC.value.set(this.glow > 0 ? '#fff3b4' : f.st === 'held' ? '#fff07a' : am ? '#fff6d0' : f.st === 'frozen' ? '#a8dcff' : dizzy ? '#ffe27a' : f.inv > 0 || ghost ? '#bfe4ff' : '#ffffff');
    if (EN && this.ent < 20) sh.flashC.value.set('#fff3bf');
    sh.flash.value = EN && this.ent < 20 ? enterGlow(this.ent) : this.flashT > 0 ? .25 + .17 * this.flashK : this.glow > 0 ? this.glow * .62 : f.st === 'held' ? (state && state.frame % 8 < 4 ? .24 : 0) : am ? (f.t % 6 < 3 ? .3 : .08) : f.st === 'frozen' ? .3 : ghost ? .26 : dizzy ? 0 : f.inv > 0 ? (Math.floor(f.inv / 5) % 2 ? .45 : 0) : 0;
  }
  // 札の文字を変える（CPU のときなど）
  // スミア: 振りの途中、当たる直前の 2 コマだけ腕と武器を長くのばす。当たり判定は、のばさない長さで測る（tools/blades.mjs は __still を立てる）
  smear(f) {
    const N = this.k.nodes, B = this.sm || (this.sm = {w: N.weaponR.scale.clone(), f: N.foreR.position.clone(), h: N.handR.position.clone(), on: false}), m = f.st === 'attack' ? MOVES[f.char][f.move] : null;
    const on = !!m && !globalThis.__still && f.hitlag <= 0 && m.hits.some(h => !h.need && f.t >= h.f0 - 2 && f.t < h.f0); if (!on && !B.on) return; B.on = on; const k = on ? 1.14 : 1;
    N.weaponR.scale.set(B.w.x * (on ? .92 : 1), B.w.y, B.w.z * (on ? 1.22 : 1)); N.foreR.position.copy(B.f).multiplyScalar(k); N.handR.position.copy(B.h).multiplyScalar(k);
  }
  // 枠の色に合わせて、盾・足場を塗り直す。team: 体のまわりに、チームの色のふちを出す（原作と同じ目印）
  recolor(team) {
    const c = SLOT_COLOR[this.slot]; this.bubble.material.uniforms.c.value.set(c); if (this.padC !== c) { this.scene.remove(this.pad); this.pad = makePad(c); this.scene.add(this.pad); this.pad.visible = false; this.padC = c; }
    if (team && !this.fuchi) { const m = this.fuchi = teamLine(c), L = []; this.k.root.traverse(o => { if (o.isMesh && o.material.side === THREE.BackSide && o.geometry.attributes.sn) L.push(o); });
      this.rims = L.map(o => { const e = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, m) : new THREE.Mesh(o.geometry, m); e.frustumCulled = false; e.castShadow = false; e.position.copy(o.position); e.quaternion.copy(o.quaternion); e.scale.copy(o.scale); if (o.isSkinnedMesh) e.bind(o.skeleton, o.bindMatrix); if (o.morphTargetInfluences) { e.morphTargetDictionary = o.morphTargetDictionary; e.morphTargetInfluences = o.morphTargetInfluences; } o.parent.add(e); return e; }); }
    if (this.fuchi) { this.fuchi.uniforms.c.value.set(c); for (const e of this.rims) e.visible = !!team; }
  }
  setLabel(slot, text) { const key = text + SLOT_COLOR[slot]; if (this.label === key) return; this.label = key; drawTag(this.tag.material.map.image, slot, text); this.tag.material.map.needsUpdate = true; }
  // 凍っている間: 体は止まり、大きな氷塊に閉じ込められる。とける前は小刻みに震える
  freeze(f, dt) {
    const on = f.st === 'frozen'; if (on && !this.ice) { this.ice = iceBlock(); this.ice.rotation.y = 1.1; this.scene.add(this.ice); this.iceT = 0; } if (!this.ice) return; this.ice.visible = on && this.g.visible; if (!on) { this.iceT = 0; return; }
    this.iceT += dt; const e = Math.min(1, this.iceT / .16), z = 1 - (1 - e) ** 3, left = f.lag - f.t, j = left < 32 ? Math.sin(f.t * 2.9) * .03 * (1 - left / 32) : 0, w = .78 * (.55 + .45 * z) * (1 + .06 * Math.sin(e * Math.PI));
    this.ice.position.set(f.x / 1000 + j, f.y / 1000, 0); this.ice.scale.set(w, this.h * 1.12 * Math.max(.02, z), w); this.ice.traverse(o => { if (o.material) o.material.uniforms.uO.value = o.material.userData.o * Math.min(1, this.iceT * 9); });
  }
  // 手を離れる瞬間の体の場所を覚えておく（join が毎コマ呼ぶ）
  release(f) { const hc = this.h / 2, p = this.g.position; (this.rel || (this.rel = new THREE.Vector3())).set(p.x - Math.sin(this.roll) * hc, p.y - hc + Math.cos(this.roll) * hc, p.z); }
  hide() { this.pad.visible = false; this.pad.userData.on = false; this.pad.userData.out = 0; if (this.halo) this.halo.visible = false; this.stars.visible = false; this.g.visible = this.tag.visible = this.bubble.visible = false; if (this.shield) this.shield.visible = false; if (this.ice) this.ice.visible = false; }
}
