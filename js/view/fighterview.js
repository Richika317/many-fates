// キャラの見た目。モデルと動きの仕組みは 10の試練 のものを使い、対戦の計算の状態を毎フレーム映す
import * as THREE from 'three';
import {makeGirl} from '../../ra/girl.js';
import {Rig} from '../../ra/rig.js';
import {Trail} from '../../ra/fx.js';
import {SETS} from '../../ra/motion.js';
import {CHARS} from '../sim/chars.js';
import {MOVES, GRABS, THROWS} from '../sim/moves.js';
import {intangible, warping, GUARD} from '../sim/fighter.js';
import {POSE_OF, EXTRA, segmentAt} from './poses.js';
import {FootLock} from './footlock.js';
import {aimWeapon, holdUp, stance, reachL, STANCE} from './aim.js';
import {slashMat} from './vfx.js';
import {throwPath, HOLD} from './victim.js';
const UPRIGHT = {grab: 1, hold: 1, throw: 1, held: 1, air: 1, jumpsquat: 1, ledge: 1, getup: 1, land: 1};   // エルフィンが杖を立てて持つ状態

const MODEL_H = {astral: 1.574, elfin: 1.611};   // モデルの元の身長
const YAW = 1.2;                                  // 横向きから少しだけ手前へ向ける（ラジアン）
export const SLOT_COLOR = ['#ff5a5a', '#4f8dff', '#ffc93c', '#4fd07a'];

// 進む速さ → 足の回転の速さ。足が床をすべりにくい値を tools/ugoki.mjs で測って決める
export const STRIDE = {astral: {dash: .06, walk: .08, walkMax: 9}, elfin: {dash: .07, walk: .08, walkMax: 9}};
// 頭の上の札（「1P」や「CPU」）を描く
function drawTag(c, slot, text) {
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  g.font = `900 ${text.length > 2 ? 34 : 40}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#1a1830'; g.strokeText(text, 64, 34); g.fillStyle = SLOT_COLOR[slot]; g.fillText(text, 64, 34);
}
function tag(slot) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; drawTag(c, slot, (slot + 1) + 'P');
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(c), depthTest: false, transparent: true})); s.scale.set(.9, .45, 1); s.renderOrder = 10; return s;
}

export class FighterView {
  static async create(scene, charId, slot) {
    const k = await makeGirl(charId, true), v = new FighterView();
    v.char = charId; v.slot = slot; v.k = k; v.rig = new Rig(k, {...SETS[charId], ...EXTRA[charId]});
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
    v.trail = new Trail(scene, charId === 'elfin' ? '#d9ffb0' : '#ffd98a'); slashMat(v.trail, charId === 'elfin' ? 'staff' : 'sword');   // 武器の光の跡（10の試練と同じもの）
    v.bubble.visible = false; v.bubble.renderOrder = 5; scene.add(v.bubble); v.bt = 0;
    v.key = ''; v.yaw = slot % 2 ? -YAW : YAW; v.roll = 0; v.last = null; v.flashT = 0;
    scene.add(v.g); return v;
  }
  flash(k = 1) { this.flashT = .07; this.flashK = k; }
  // 状態からポーズを選ぶ。key が変わったときだけポーズを切り替える
  choose(f) {
    if (f.st === 'attack' && f.move) {
      const segs = POSE_OF[f.char][f.move], i = segmentAt(segs, f.t);
      return {key: f.move + ':' + i, seg: segs[i]};
    }
    if (f.st === 'crouch') return {key: 'crouch', seg: {pose: 'lowW', rate: 22}};
    if (f.st === 'shield') return {key: f.hitstun > 0 ? 'shieldHit' : 'shield', seg: {pose: f.hitstun > 0 ? 'guardHit' : 'guardP', rate: f.hitstun > 0 ? 44 : 30}};
    if (f.st === 'break') return {key: 'break', seg: {pose: 'hurt', rate: 30}};
    if (f.st === 'stun') return {key: 'stun', seg: {pose: 'broken', rate: 8}};
    if (f.st === 'dodge') { const pose = {spot: 'dodgeS', rollF: 'dodgeF', rollB: 'dodgeB', air: 'dodge', airDir: 'dodge'}[f.dk] || 'dodge'; return {key: 'dodge:' + f.dk, seg: {pose, rate: 34}}; }
    if (f.st === 'grab') { const g = GRABS[f.dk || 'stand']; return {key: 'grab', seg: {pose: 'grabK', rate: 99, clipAt: .10, sync: {f0: g.f0, total: g.total}}}; }
    if (f.st === 'hold') { const hit = f.pc > GRABS.pummelGap - 11; return {key: hit ? 'pummel:' + (f.t - (GRABS.pummelGap - f.pc)) : 'hold', seg: {pose: hit ? 'pummelK' : 'holdP', rate: hit ? 99 : 22}}; }
    if (f.st === 'throw') { const id = f.dk.slice(1) || 'f', T = THROWS[id], pose = {f: 'throwF', b: 'throwB', u: 'throwU', d: 'throwD'}[id], at = {f: .175, b: .225, u: .19, d: .24}[id]; return {key: 'throw:' + id, seg: {pose, rate: 99, clipAt: at, sync: {f0: T.at, total: T.total}}}; }
    if (f.st === 'ledge') return {key: 'ledge', seg: {pose: 'hang', rate: 30}};
    if (f.st === 'getup') return {key: 'getup', seg: {pose: 'climbK', rate: 99, clipAt: .28, sync: {f0: f.lag >> 1, total: f.lag}}};
    if (f.st === 'down') return {key: 'down', seg: {pose: 'downK', rate: 99}};
    if (f.st === 'tech') {
      if (f.dk === 'riseS') return {key: 'rise', seg: {pose: 'riseK', rate: 99, clipAt: .36, sync: {f0: f.lag * 2 / 3 | 0, total: f.lag}}};
      const roll = f.dk === 'techR' || f.dk === 'riseR', pose = !roll ? 'dodgeS' : f.ddx === f.face ? 'dodgeF' : 'dodgeB'; return {key: 'tech:' + f.dk, seg: {pose: f.t > f.lag - 8 ? 'idle' : pose, rate: 30}};
    }
    if (f.st === 'held') { const th = this.by && this.by.st === 'throw'; return {key: th ? 'thrown' : 'held', seg: {pose: th ? 'thrownP' : 'heldP', rate: th ? 16 : 30}}; }
    if (f.pull > 0 && this.rig.set.pullP) return {key: 'pull', seg: {pose: 'pullP', rate: 30}};
    // 着地: 硬直が終わっても、沈んでから起きるまでの動きは最後まで見せる
    if (f.st === 'land' && f.lag <= 6) { if (this.landF !== f.t) { if (f.t <= 1 && !this.landOn) { this.landOn = true; this.landT = .24; this.landSoft = f.lag <= 2; } } this.landF = f.t; return {key: 'landK', seg: {pose: this.landSoft ? 'landSoft' : 'landK', rate: 99}}; }
    if (f.st === 'idle' && this.landOn && this.landT > 0) return {key: 'landK', seg: {pose: this.landSoft ? 'landSoft' : 'landK', rate: 99}};
    this.landOn = false;
    const air = !f.ground;
    if (f.st === 'hitstun' || f.st === 'tumble') return this.hurt(f);
    const pose = f.st === 'jumpsquat' ? 'land' : f.st === 'land' ? 'land' : f.st === 'turn' ? 'stop' : f.st === 'dash' ? 'run' : air ? (f.vy > 0 ? 'jump' : 'fall') : 'idle';
    return {key: pose, seg: {pose, rate: pose === 'land' ? 26 : 12}};
  }
  // 跡の出だしを細くする（四角く切れた端を見せない）
  fadeIn(dt) { this.tin = Math.min(1, (this.tin || 0) + dt * 26); const h = this.trail.p[0]; h[6] = Math.min(h[6], this.tin);
    // 通り道の角ばりを、前後の点とならしてなめらかな弧にする
    const P = this.trail.p; for (let i = 1; i < Math.min(16, P.length - 1); i++) { if (P[i + 1][6] <= .01 || P[i - 1][6] <= .01) continue; for (let j = 0; j < 6; j++) P[i][j] = (P[i - 1][j] + P[i][j] * 2 + P[i + 1][j]) / 4; }
  }
  // やられ: 受けた瞬間に、押された向きへ体が折れる。飛ばす向きで 4 通り
  hurt(f) {
    if (f.hitlag > 0 && f.hitlag > (this.lastLag || 0)) {
      this.hn = (this.hn || 0) + 1; this.snap = .05; const la = (f.ls > 0 ? f.la : Math.atan2(f.vy, f.vx) * 180 / Math.PI) * Math.PI / 180, up = Math.sin(la), push = Math.cos(la) * f.face;
      this.hp = up < -.5 ? 'hurtD' : up > .8 ? 'hurtU' : push > .1 ? 'hurtB' : 'hurtF';
    }
    this.lastLag = f.hitlag; if (f.st === 'tumble' && f.hitlag <= 0) return {key: 'tumble', seg: {pose: 'tumbleP', rate: 14}};
    return {key: 'hurt:' + (this.hn || 0), seg: {pose: this.hp || 'hurtF', rate: 99}};
  }
  // state と views は、つかみ・投げの相手に体を合わせるために使う（なくても動く）
  sync(f, dt, state = null, views = null) {
    const g = this.g; this.by = f.st === 'held' && state && f.partner >= 0 ? state.fighters[f.partner] : null;
    g.visible = this.tag.visible = f.st !== 'dead'; if (!g.visible) { this.key = ''; this.last = null; this.off = null; this.bubble.visible = false; return; }
    const b = this.bubble, on = f.st === 'shield'; b.visible = on;
    if (on) { const r = this.h * (.3 + .32 * f.sh / GUARD.max), u = b.material.uniforms; this.bt += dt; b.scale.setScalar(r); b.position.set(f.x / 1000, f.y / 1000 + this.h * .5, 0); u.t.value = this.bt; u.hit.value = f.hitstun > 0 || f.hitlag > 0 ? .8 : 0; u.low.value = f.sh < GUARD.max * .25 ? 1 : 0; }
    const frozen = f.hitlag > 0, adt = frozen ? 0 : dt; if (!frozen) this.lastLag = 0;
    if (this.landT > 0) this.landT -= adt;
    const {key, seg} = this.choose(f);
    if (key !== this.key) {
      this.key = key; this.rig.pose(seg.pose, seg.rate || 12);
      this.clip = null;
      if (seg.clipAt !== undefined) {
        // 振りのクリップは、当たる瞬間が技の発生に合うよう前半の速さを決め、後半は技の終わりまでかけて戻す（途中で固まらないように）
        const m = seg.sync || MOVES[f.char][f.move], f0 = (seg.sync ? seg.sync.f0 : m.hits.length ? m.hits[0].f0 : m.shoot ? m.shoot.f : 8) + 1,   // 判定のない技（飛び道具など）は、撃つ瞬間に合わせる
        K = this.rig.set[seg.pose].K, end = K[K.length - 1][0];
        this.clip = {f0, before: THREE.MathUtils.clamp(seg.clipAt / (f0 / 60), .4, 3.2), after: THREE.MathUtils.clamp((end - seg.clipAt) / (Math.max(4, m.total - f0) / 60), .3, 3.2)};
      }
    }
    this.speed = this.clip ? (f.t <= this.clip.f0 ? this.clip.before : this.clip.after) : 1;
    // ためている間は振りを止める
    const m = f.st === 'attack' ? MOVES[f.char][f.move] : null, charging = m && m.charge && f.t === m.charge.from && f.charge > 0 && f.charge < m.charge.max;
    this.rig.cs = charging ? 1e-4 : this.speed;
    // 向き: ゆっくり振り向く。後ろ向きに出す技はその間だけ反転
    const want = f.face * YAW + (seg.back ? Math.PI * f.face : 0);
    this.yaw += (want - this.yaw) * (1 - Math.exp(-adt * 22));
    // 2 段ジャンプ: くるんと横に 1 回転する
    if (this.jumps !== undefined && f.jumps < this.jumps && f.st === 'air') this.twirl = 1;
    this.jumps = f.jumps; if (f.st !== 'air') this.twirl = 0;
    if (this.twirl > 0) this.twirl = Math.max(0, this.twirl - adt / .3);
    const tw = this.twirl || 0; g.rotation.y = this.yaw - f.face * Math.PI * 2 * tw * tw * (3 - 2 * tw);
    this.rig.spin = seg.spin || 0;
    // 吹っ飛び中は体ごと回る
    if (f.st === 'tumble' && !f.ground) this.roll += adt * 9 * (f.vx >= 0 ? -1 : 1); else this.roll = f.ground ? 0 : this.roll * Math.exp(-adt * 18);
    // つかまれている・投げられている間は、相手の手に合わせて体を運ぶ。手を離れたら、計算の位置へなめらかに戻す
    const a = this.by;
    if (a) {
      const p = a.st === 'throw' ? throwPath(a.dk.slice(1), a.t / THROWS[a.dk.slice(1)].at) : {...HOLD}; if (a.st === 'hold') { const k = a.pc - (GRABS.pummelGap - 9); if (k > 0) { p.r += .05 * k; p.x += .02 * k; } p.r += Math.sin(state.frame * .35) * .04; }
      const tx = a.x / 1000 + p.x * a.face, w = this.off ? 1 - Math.exp(-dt * 40) : .5, o = this.off || (this.off = {x: 0, y: 0, z: 0}), was = this.held;
      const nx = tx - f.x / 1000; if (was || a.st === 'throw') { o.x = nx; o.y = p.y; o.z = p.z; } else { o.x += (nx - o.x) * w; o.y += (p.y - o.y) * w; if (Math.abs(nx - o.x) < .02) this.held = true; }
      this.roll = -p.r * a.face; this.offX = f.x / 1000 + o.x; this.offY = f.y / 1000 + o.y;
    } else if (this.off) {
      if (this.offX !== null) { this.off.x = this.offX - f.x / 1000; this.off.y = this.offY - f.y / 1000; this.offX = null; this.held = false; }
      const k = Math.exp(-adt * 13); this.off.x *= k; this.off.y *= k; this.off.z *= k; if (Math.hypot(this.off.x, this.off.y) < .01) this.off = null;
    }
    g.rotation.z = this.roll;
    // 体の中心で回るように、回したぶん位置をずらす。ヒットストップ中は細かく震える
    const hc = this.h / 2, shake = frozen && f.st !== 'attack' ? Math.sin(f.hitlag * 2.6) * Math.min(.1, .02 + f.hitlag * .006) : 0;
    g.position.set(f.x / 1000 + Math.sin(this.roll) * hc + shake, f.y / 1000 + hc - Math.cos(this.roll) * hc, 0);
    if (this.off) { g.position.x += this.off.x; g.position.y += this.off.y; g.position.z += this.off.z; }
    this.tag.position.set(f.x / 1000, f.y / 1000 + this.h + .5, .2);
    // 歩きは小さな歩幅、ダッシュは全力の走り。足の回転を進む速さに合わせる
    const S = STRIDE[f.char], sp = f.st === 'dash' ? Math.abs(f.vx) * S.dash : Math.min(S.walkMax, Math.abs(f.vx) * S.walk), free = f.st === 'idle' || f.st === 'walk' || f.st === 'dash';
    const p = this.last || {x: f.x, y: f.y}, i = adt > 0 ? 1 / adt / 1000 : 0, c = THREE.MathUtils.clamp;
    const opt = {speed: free ? sp : 0, air: f.ground ? 0 : -f.vy * .06, free, ground: f.ground,
      vel: {f: c((f.x - p.x) * i * f.face, -12, 15), s: 0, u: c((f.y - p.y) * i, -14, 12)}, turn: 0};
    // ヒットストップ中: 受けた側は体が折れるところまで一気に動いて止まり、当てた側はごくゆっくり振り抜き続ける
    let rdt = adt; if (frozen) { if (this.snap > 0) { rdt = Math.min(dt, this.snap); this.snap -= dt; } else rdt = f.st === 'attack' ? dt * .05 : 0; }
    // 振っている間は武器の先に光の跡を引く。速い振りでも跡がなめらかになるよう、1 フレームを細かく刻む
    const mv = f.st === 'attack' ? MOVES[f.char][f.move] : null, swing = !!mv && (mv.hits.some(h => f.t >= h.f0 - (/^u/.test(f.move) ? 6 : 3) && f.t <= h.f1 + 2) || (!!mv.shoot && mv.shoot.kind !== 'anchor' && mv.shoot.kind !== 'wall' && f.t >= mv.shoot.f - 4 && f.t <= mv.shoot.f + 4));
    const w = this.k.nodes.weaponR, tip = () => [w.localToWorld(new THREE.Vector3(0, 0, .25)), w.localToWorld(new THREE.Vector3(0, -.03, 1.12))];
    if (swing && adt > 0) { const n = 6; for (let q = 1; q <= n; q++) { this.rig.update(adt / n, opt); g.updateMatrixWorld(true); aimWeapon(this.k.nodes, f, f.t - 1 + q / n); if (q < n) { this.trail.push(1, ...tip(), adt / n); this.fadeIn(adt / n); } } this.trail.push(1, ...tip(), adt / n); this.fadeIn(adt / n); this.trail.update(1); }
    else { this.rig.update(rdt, opt); g.updateMatrixWorld(true); if (mv) aimWeapon(this.k.nodes, f, f.t); this.up = Math.max(0, Math.min(1, (this.up || 0) + (f.char === 'elfin' && (UPRIGHT[f.st] || (f.move === 'uspecial' && f.st === 'attack' && f.t < 14)) ? 1 : -1) * adt * 12)); if (this.up > 0) holdUp(this.k.nodes, f.face, this.up); this.tin = 0; if (!frozen) this.trail.update(0, ...tip(), dt); }
    // 両手の構え: ガードと、剣を突き立てる（杖で地面を打つ）必殺技
    const N = this.k.nodes, ST = STANCE[f.char], ramp = (k, on, r) => this[k] = c((this[k] || 0) + (on ? 1 : -1.2) * adt * r, 0, 1), ds = f.st === 'attack' && f.move === 'dspecial';
    stance(N, f.face, f.hitstun > 0 ? {...ST.guard, x: ST.guard.x - .1, e: ST.guard.e + 8} : ST.guard, ramp('gw', f.st === 'shield', 16));
    if (f.char === 'astral') stance(N, f.face, ST.plant, ramp('pw', ds && f.t < 27, 14), true, ds ? .34 * Math.max(0, 1 - f.t / 6) : 0);
    else stance(N, f.face, ST.plant, ramp('pw', ds && f.t < 28, 14), false, ds ? .5 * c((15 - f.t) / 4, 0, 1) : 0);
    // つかんだ手は、相手の胸元をはなさない
    const vic = f.partner >= 0 && (f.st === 'hold' || f.st === 'throw') && views && views[f.partner]; this.rw = c((this.rw || 0) + (vic ? 1 : -1) * adt * 14, 0, 1);
    if (vic && vic.k.nodes.chest) { const q = this.grip || (this.grip = new THREE.Vector3()); vic.k.nodes.chest.getWorldPosition(q); q.x -= f.face * .1; } if (this.rw > 0 && this.grip) reachL(N, this.grip, this.rw);
    // もがく: つかまれている間は脚をばたつかせる
    if (a && a.st === 'hold') { const s = Math.sin(state.frame * .35) * .3; for (const [k, d] of [['legR', s], ['legL', -s], ['shinR', Math.abs(s)], ['shinL', Math.abs(s)]]) if (N[k]) N[k].rotateX(d); }
    // 鎖つきの剣を投げている間は、手元の剣を消す
    N.weaponR.visible = !(state && state.projs.some(p => p.kind === 'anchor' && p.owner === f.slot));
    // 歩き・走りの間は、着いた足を床に止める
    if (!this.feet) this.feet = new FootLock(this.k.nodes);
    if (f.ground && (f.st === 'dash' || f.st === 'walk') && this.lastFace === f.face) this.feet.update(f.y / 1000, f.face, adt > 0); else this.feet.reset();
    this.lastFace = f.face; this.last = {x: f.x, y: f.y};
    if (warping(f)) g.visible = this.tag.visible = false;   // ワープ中は姿を消す
    // 無敵中は点滅、被弾時は白く光る
    this.flashT = Math.max(0, this.flashT - dt);
    // 回避で攻撃が当たらない間は、青白く光る
    const ghost = intangible(f), dizzy = f.st === 'stun', am = mv && mv.armor && f.t >= mv.armor.f0 && f.t <= mv.armor.f1, sh = this.k.shared; sh.flashC.value.set(am ? '#fff6d0' : dizzy ? '#ffe27a' : f.inv > 0 || ghost ? '#bfe4ff' : '#ffffff');
    sh.flash.value = this.flashT > 0 ? .25 + .17 * this.flashK : am ? (f.t % 6 < 3 ? .3 : .08) : ghost ? .5 : dizzy ? (Math.floor(f.t / 8) % 2 ? .35 : .1) : f.inv > 0 ? (Math.floor(f.inv / 5) % 2 ? .45 : 0) : 0;
  }
  // 札の文字を変える（CPU のときなど）
  setLabel(slot, text) { if (this.label === text) return; this.label = text; drawTag(this.tag.material.map.image, slot, text); this.tag.material.map.needsUpdate = true; }
  hide() { this.g.visible = this.tag.visible = this.bubble.visible = false; }
}
