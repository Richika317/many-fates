// キャラの見た目。モデルと動きの仕組みは 10の試練 のものを使い、対戦の計算の状態を毎フレーム映す
import * as THREE from 'three';
import {makeGirl} from '../../ra/girl.js';
import {Rig} from '../../ra/rig.js';
import {SETS} from '../../ra/motion.js';
import {CHARS} from '../sim/chars.js';
import {MOVES} from '../sim/moves.js';
import {intangible} from '../sim/fighter.js';
import {POSE_OF, EXTRA, segmentAt} from './poses.js';

const MODEL_H = {astral: 1.574, elfin: 1.611};   // モデルの元の身長
const YAW = 1.2;                                  // 横向きから少しだけ手前へ向ける（ラジアン）
export const SLOT_COLOR = ['#ff5a5a', '#4f8dff', '#ffc93c', '#4fd07a'];

function tag(slot) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
  g.font = '900 40px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#1a1830'; g.strokeText((slot + 1) + 'P', 64, 34); g.fillStyle = SLOT_COLOR[slot]; g.fillText((slot + 1) + 'P', 64, 34);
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
    v.key = ''; v.yaw = slot % 2 ? -YAW : YAW; v.roll = 0; v.last = null; v.flashT = 0;
    scene.add(v.g); return v;
  }
  flash() { this.flashT = .16; }
  // 状態からポーズを選ぶ。key が変わったときだけポーズを切り替える
  choose(f) {
    if (f.st === 'attack' && f.move) {
      const segs = POSE_OF[f.char][f.move], i = segmentAt(segs, f.t);
      return {key: f.move + ':' + i, seg: segs[i]};
    }
    if (f.st === 'dodge') { const pose = {spot: 'dodgeS', rollF: 'dodgeF', rollB: 'dodgeB', air: 'dodge', airDir: 'dodge'}[f.dk] || 'dodge'; return {key: 'dodge:' + f.dk, seg: {pose, rate: 34}}; }
    const air = !f.ground;
    const pose = f.st === 'hitstun' || f.st === 'tumble' ? 'hurt' : f.st === 'jumpsquat' ? 'land' : f.st === 'land' ? 'land' : f.st === 'dash' ? 'run' : air ? (f.vy > 0 ? 'jump' : 'fall') : 'idle';
    return {key: f.st === 'tumble' ? 'tumble' : pose, seg: {pose, rate: pose === 'hurt' ? 30 : pose === 'land' ? 26 : 12}};
  }
  sync(f, dt) {
    const g = this.g;
    g.visible = this.tag.visible = f.st !== 'dead'; if (!g.visible) { this.key = ''; this.last = null; return; }
    const frozen = f.hitlag > 0, adt = frozen ? 0 : dt;
    const {key, seg} = this.choose(f);
    if (key !== this.key) {
      this.key = key; this.rig.pose(seg.pose, seg.rate || 12);
      if (seg.clipAt !== undefined) { const f0 = MOVES[f.char][f.move].hits[0].f0; this.speed = THREE.MathUtils.clamp(seg.clipAt / ((f0 + 1) / 60), .5, 3.2); } else this.speed = 1;
    }
    // ためている間は振りを止める
    const m = f.st === 'attack' ? MOVES[f.char][f.move] : null, charging = m && m.charge && f.t === m.charge.from && f.charge > 0 && f.charge < m.charge.max;
    this.rig.cs = charging ? 1e-4 : this.speed;
    // 向き: ゆっくり振り向く。後ろ向きに出す技はその間だけ反転
    const want = f.face * YAW + (seg.back ? Math.PI * f.face : 0);
    this.yaw += (want - this.yaw) * (1 - Math.exp(-adt * 22)); g.rotation.y = this.yaw;
    this.rig.spin = seg.spin || 0;
    // 吹っ飛び中は体ごと回る
    if (f.st === 'tumble' && !f.ground) this.roll += adt * 9 * (f.vx >= 0 ? -1 : 1); else this.roll = f.ground ? 0 : this.roll * Math.exp(-adt * 18);
    g.rotation.z = this.roll;
    // 体の中心で回るように、回したぶん位置をずらす。ヒットストップ中は細かく震える
    const hc = this.h / 2, shake = frozen && f.st !== 'attack' ? Math.sin(f.hitlag * 2.4) * .06 : 0;
    g.position.set(f.x / 1000 + Math.sin(this.roll) * hc + shake, f.y / 1000 + hc - Math.cos(this.roll) * hc, 0);
    this.tag.position.set(f.x / 1000, f.y / 1000 + this.h + .5, .2);
    const sp = Math.abs(f.vx) * .06, free = f.st === 'idle' || f.st === 'walk' || f.st === 'dash';
    const p = this.last || {x: f.x, y: f.y}, i = adt > 0 ? 1 / adt / 1000 : 0, c = THREE.MathUtils.clamp;
    this.rig.update(adt, {speed: free ? sp : 0, air: f.ground ? 0 : -f.vy * .06, free, ground: f.ground,
      vel: {f: c((f.x - p.x) * i * f.face, -12, 15), s: 0, u: c((f.y - p.y) * i, -14, 12)}, turn: 0});
    this.last = {x: f.x, y: f.y};
    // 無敵中は点滅、被弾時は白く光る
    this.flashT = Math.max(0, this.flashT - dt);
    // 回避で攻撃が当たらない間は、青白く光る
    const ghost = intangible(f), sh = this.k.shared; sh.flashC.value.set(f.inv > 0 || ghost ? '#bfe4ff' : '#ffffff');
    sh.flash.value = this.flashT > 0 ? .7 : ghost ? .5 : f.inv > 0 ? (Math.floor(f.inv / 5) % 2 ? .45 : 0) : 0;
  }
  hide() { this.g.visible = this.tag.visible = false; }
}
