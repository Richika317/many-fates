// キーボードとコントローラーの状態を、対戦の計算に渡す「入力の整数」に変える
// ダッシュ（RUN）とスティックのはじきジャンプは、ここで判定して計算側へ伝える
import {pack} from '../sim/input.js';

import {defaultProfile, ACTIONS} from './profiles.js';
import {TOUCH_PROFILE} from './touch.js';

const TILT = .5, WALK_MIN = .25, FLICK_FROM = .3, FLICK_TO = .8, FLICK_FRAMES = 8, DOUBLE_TAP = 14;

// 方向 1 本ぶんの「はじき/二度押し」の記録
const axisState = () => ({prev: 0, lastTap: -99, run: false, lowAt: -99});

export class Controls {
  constructor(target = window) {
    this.down = new Set(); this.frame = 0; this.kb = axisState(); this.pads = new Map(); this.lost = false; this.profs = [defaultProfile()]; this.capture = false; this.touch = null; this.touchState = {x: axisState(), jumpAt: -99, py: 0};
    // ゲームで使うキーは、ページのスクロールなどブラウザの動きを止める。文字入力中とキーコンフィグ中は止めない
    target.addEventListener('keydown', e => { if (this.capture || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName || '')) return; if (this.profs.some(p => ACTIONS.some(a => p.kb[a.id] === e.code))) e.preventDefault(); this.down.add(e.code); });
    target.addEventListener('keyup', e => this.down.delete(e.code));
    target.addEventListener('blur', () => this.down.clear());
    target.addEventListener('gamepaddisconnected', e => { this.pads.delete(e.gamepad.index); this.lost = true; });
  }
  // つながっているコントローラーの番号（つないだ順）
  padList() { const out = []; for (const g of navigator.getGamepads ? navigator.getGamepads() : []) if (g && g.connected) out.push(g.index); return out; }
  // 対戦で使う設定（スロット順）を渡す
  setProfiles(list) { this.profs = list.length ? list : [defaultProfile()]; }
  keyboard(prof = this.profs[0]) {
    const KEYS = prof.kb, d = c => this.down.has(c), x = (d(KEYS.right) ? 1 : 0) - (d(KEYS.left) ? 1 : 0), s = this.kb;
    // キーボードは方向キーでダッシュ。歩きのキーを押している間は歩く
    s.run = x !== 0 && !d(KEYS.walk); s.prev = x;
    const y = (d(KEYS.up) ? 1 : 0) - (d(KEYS.down) ? 1 : 0); s.soft = (x !== 0 || y !== 0) && (d(KEYS.walk) || !!s.soft);   // 歩きのキーと一緒に倒した方向は、離すまで「ゆっくり」
    const hop = !!KEYS.hop && d(KEYS.hop), tap = hop && !s.hop; s.hop = hop;   // 小ジャンプのキー: 1 コマだけ押して離したことにする（キーボードで 3 コマ以内に離すのは、人にはむずかしい）
    return {x, y, soft: s.soft, attack: d(KEYS.attack), special: d(KEYS.special), jump: d(KEYS.jump) || tap, shield: d(KEYS.shield), grab: d(KEYS.grab),
      cx: (d(KEYS.cRight) ? 1 : 0) - (d(KEYS.cLeft) ? 1 : 0), cy: (d(KEYS.cUp) ? 1 : 0) - (d(KEYS.cDown) ? 1 : 0), run: s.run, ctilt: prof.cStick === 'tilt', lv: 3};
  }
  pad(index, prof = this.profs[0]) {
    const g = (navigator.getGamepads ? navigator.getGamepads() : [])[index]; if (!g) return null;
    let s = this.pads.get(index); if (!s) { s = {x: axisState(), jumpAt: -99, py: 0}; this.pads.set(index, s); }
    return this.padOf(g, s, prof);
  }
  // g: コントローラー 1 台分の今の状態（画面のボタンも、同じ形にしてここを通す）。s: 前のコマまでの記録
  padOf(g, s, prof) {
    const PAD = prof.pad;
    const b = l => l.some(i => g.buttons[i] && g.buttons[i].pressed), ax = i => g.axes[i] || 0;
    const dx = (b([15]) ? 1 : 0) - (b([14]) ? 1 : 0), dy = (b([12]) ? 1 : 0) - (b([13]) ? 1 : 0);
    const sx = ax(0), sy = -ax(1), x = dx || (sx > WALK_MIN ? 1 : sx < -WALK_MIN ? -1 : 0), y = dy || (sy > TILT ? 1 : sy < -TILT ? -1 : 0), a = s.x;
    // スティックを素早く倒す（はじく）とダッシュ。十字キーは二度押し
    if (Math.abs(sx) < FLICK_FROM) a.lowAt = this.frame;
    if (x !== 0 && x !== a.prev) { a.run = dx ? (this.frame - a.lastTap <= DOUBLE_TAP && a.dir === x) : (Math.abs(sx) >= FLICK_TO && this.frame - a.lowAt <= FLICK_FRAMES); a.lastTap = this.frame; a.dir = x; }
    if (!dx && x !== 0 && !a.run && Math.abs(sx) >= FLICK_TO && this.frame - a.lowAt <= FLICK_FRAMES) a.run = true;
    if (x === 0) a.run = false;
    a.prev = x;
    // 下をはじいたか（ガード中の、その場回避と盾の傾きを分ける）
    if (y >= 0) s.dn = false; else if (dy || (sy <= -FLICK_TO && this.frame - (s.lowY ?? -99) <= FLICK_FRAMES)) s.dn = true;
    const soft = (x !== 0 || y !== 0) && !a.run && !s.dn;
    // スティック上をはじくとジャンプ
    // はじいた後もスティックを上に倒している間はジャンプを押し続けた扱いにする（すぐ戻せば小ジャンプ、倒したままなら大ジャンプ）
    if (prof.tapJump && !(b(PAD.special) && b(PAD.shield)) && sy >= FLICK_TO && s.py < FLICK_TO && this.frame - (s.lowY ?? -99) <= FLICK_FRAMES) { s.jumpAt = this.frame; s.upHeld = true; }
    if (sy < TILT) s.upHeld = false;
    if (Math.abs(sy) < FLICK_FROM) s.lowY = this.frame;
    s.py = sy;
    const cx = ax(2), cy = -ax(3);
    // ジャンプボタンの 2 つ同時押しは小ジャンプ（原作）: 1 コマだけ押して離したことにする
    const jn = PAD.jump.filter(i => b([i])).length; if (jn === 0) s.hop = false; else if (!s.jn) s.jnAt = this.frame; if (jn >= 2 && (s.jn || 0) < 2 && this.frame - s.jnAt <= 2) s.hop = true; s.jn = jn;
    return {x, y, soft, attack: b(PAD.attack), special: b(PAD.special), jump: (jn > 0 && (!s.hop || this.frame === s.jnAt)) || this.frame - s.jumpAt < 3 || !!s.upHeld, shield: b(PAD.shield), grab: b(PAD.grab),
      cx: cx > TILT ? 1 : cx < -TILT ? -1 : 0, cy: cy > TILT ? 1 : cy < -TILT ? -1 : 0, run: a.run, ctilt: prof.cStick === 'tilt', lv: dx ? 3 : Math.abs(sx) < .5 ? 1 : Math.abs(sx) < FLICK_TO ? 2 : 3};
  }
  // スロットごとの入力整数。humans: 人が操作するスロット数（先頭から）、または スロットごとに「人が操作するか」の配列。人でないスロットは 0
  // 1 人: キーボードと 1 台目のコントローラーの両方で操作できる。2 人以上: コントローラーが足りる分はコントローラー、足りなければ最初の人がキーボード
  poll(slots, humans) {
    this.frame++;
    const pads = this.padList(), P = i => this.profs[i] || this.profs[0], out = new Array(slots).fill(0);
    const who = []; for (let i = 0; i < slots; i++) if (Array.isArray(humans) ? humans[i] : i < humans) who.push(i);
    if (!who.length) return out;
    this.slotPad = {}; if (who.length === 1) { if (pads.length) this.slotPad[who[0]] = pads[0]; } else if (pads.length >= who.length) who.forEach((s, k) => { this.slotPad[s] = pads[k]; }); else for (let k = 1; k < who.length; k++) if (pads[k - 1] !== undefined) this.slotPad[who[k]] = pads[k - 1];
    const merge = (a, b) => b ? {x: a.x || b.x, y: a.y || b.y, soft: a.x || a.y ? !!a.soft : !!b.soft, attack: a.attack || b.attack, special: a.special || b.special, jump: a.jump || b.jump, shield: a.shield || b.shield, grab: a.grab || b.grab, cx: a.cx || b.cx, cy: a.cy || b.cy, run: a.run || b.run, ctilt: a.cx || a.cy ? a.ctilt : b.ctilt, lv: b.x ? b.lv : a.lv} : a;
    const kb = merge(this.keyboard(P(who[0])), this.touch && this.touch.on ? this.padOf(this.touch.read(), this.touchState, TOUCH_PROFILE) : null);   // 画面のボタンは、最初の人の物
    if (who.length === 1) out[who[0]] = pack(merge(kb, pads.length ? this.pad(pads[0], P(who[0])) : null));
    else if (pads.length >= who.length) who.forEach((slot, k) => { out[slot] = pack(k === 0 ? merge(this.pad(pads[0], P(slot)), kb) : this.pad(pads[k], P(slot))); });
    else { out[who[0]] = pack(kb); for (let k = 1; k < who.length; k++) { const p = pads[k - 1] !== undefined ? this.pad(pads[k - 1], P(who[k])) : null; out[who[k]] = p ? pack(p) : 0; } }
    return out;
  }
  // コントローラーを振るわせる（対応しているものだけ）。pow: 強さ 0〜1
  rumble(slot, pow, ms) { const i = this.slotPad && this.slotPad[slot]; if (i === undefined) return; const g = (navigator.getGamepads ? navigator.getGamepads() : [])[i], v = g && g.vibrationActuator; if (v && v.playEffect) v.playEffect('dual-rumble', {duration: ms, strongMagnitude: pow, weakMagnitude: Math.min(1, pow * 1.2)}).catch(() => {}); }
  padCount() { return this.padList().length; }
  takeLost() { const l = this.lost; this.lost = false; return l; }
  anyStart() { for (const i of this.padList()) { const g = navigator.getGamepads()[i]; if (g.buttons[9]?.pressed || g.buttons[1]?.pressed) return true; } return this.down.has('Enter') || this.down.has('Space'); }
}
