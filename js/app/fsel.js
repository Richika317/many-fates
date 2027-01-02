// ファイター選択の部品と、コマを持つ手。本家と同じ流れ: 手でコマを持って顔の札に置く → 全員そろうと「準備完了」の帯が出る
// 部品（札・枠）はオンラインの部屋でも使う
import {CHARS} from '../sim/chars.js';
import {SLOT_COLOR} from '../view/fighterview.js';
import {art, dots, veil} from './skins.js';
import {flag} from './team.js';
const FACE = {astral: 46, elfin: 53};   // 立ち絵の中で、顔のまん中がある位置（左から %）

// 顔の札。attr(キャラの名前): ボタンに付ける印。on: いま選ばれている物
export const tiles = (attr, on = []) => `<div class="cs-grid">${Object.keys(CHARS).map(c => `<button class="cs-tile ${on.includes(c) ? 'on' : ''}" ${attr(c)} data-tile="${c}"><img src="./img/cut_${c}.webp" alt="" style="--fx:${FACE[c]}%"><b>${CHARS[c].name}</b></button>`).join('')}<button class="cs-tile rnd ${on.includes('rnd') ? 'on' : ''}" ${attr('rnd')} data-tile="rnd"><i aria-hidden="true">？</i><b>おまかせ</b></button></div>`;

// 下の枠。o: {i 枠の番号, p 選んでいる物, name 名札, tag 下の札の文字, act 選んでいる枠か, wait まだ置いていないか, team チーム札の印, skins 色の見本, extra 名前の下に足す物, tagAttr 下の札をボタンにする印, attr 枠の印}
export const panel = o => { const p = o.p; return `<section class="cs-p ${o.act ? 'act' : ''} ${o.wait ? 'wait' : ''} ${o.cls || ''}" ${o.attr || ''} style="--c:${SLOT_COLOR[o.i]}"><div class="cs-in">
  ${o.wait ? '<div class="cs-none"></div>' : p.rnd ? `<div class="cs-art">${veil()}</div>` : `<div class="cs-art"><img class="art" src="${art('cut', p.char, p.skin)}" alt="" style="--fx:${FACE[p.char]}%"></div>`}
  ${o.team && !o.wait ? flag(p, o.team.attr, o.team.can !== false) : ''}
  <div class="cs-info"><b class="cs-name">${o.wait ? '' : p.rnd ? 'おまかせ' : CHARS[p.char].name}</b>${o.skins && !p.rnd && !o.wait ? o.skins : ''}<div class="cs-row">${o.extra || ''}</div></div>
  ${o.tagAttr ? `<button class="cs-tag" ${o.tagAttr}>${o.tag}</button>` : `<span class="cs-tag">${o.tag}</span>`}</div></section>`; };
export const empty = (t, i) => `<section class="cs-p none" style="--c:#3a4a8c"><div class="cs-in"><p>${t}</p></div></section>`;
export {dots};

export const step = (L, v, d) => L[(L.indexOf(v) + d + L.length) % L.length];
// だれのコマがもう置いてあるか
export class Table {
  constructor() { this.on = []; }
  fit(n) { while (this.on.length < n) this.on.push(false); this.on.length = n; }
  clear() { this.on.fill(false); } fill() { this.on.fill(true); }
  put(i) { this.on[i] = true; } lift(i) { this.on[i] = false; }
  ready() { return this.on.length > 0 && this.on.every(Boolean); }
  // own: 手の持ち主。held(i): ほかの手が持っているか。mine(i): その人が自分のコントローラーで置くか
  next(own, P, held, mine) { const ok = i => i >= 0 && i < this.on.length && !this.on[i] && !held(i); if (ok(own)) return own; for (const cpu of [true, false]) for (let i = 0; i < this.on.length; i++) if (ok(i) && (P[i].kind === 'cpu') === cpu && !(!cpu && mine(i))) return i; return -1; }
}

// ---- コマと手 ----
const HAND = `<svg viewBox="0 0 64 72" aria-hidden="true"><path d="M17 4c4-3 9 0 10 5l4 18c1-4 9-5 10 0 2-4 9-3 9 2 3-3 9-1 8 5l-3 17c-1 8-7 13-16 13H30c-6 0-10-3-13-8L5 39c-3-5 3-11 8-7l8 7L14 12c-1-3 0-6 3-8z" class="g"/><path d="M26 60h26l2 10H25z" class="cuff"/></svg>`;
export class Hands {
  constructor(ui) { this.el = document.createElement('div'); this.el.className = 'hands'; this.el.hidden = true; ui.append(this.el); this.coins = []; this.hands = new Map(); this.sig = ''; }
  // list: [{i, label}] 置くコマ
  set(list) { const s = list.map(c => c.i + c.label).join(); if (s === this.sig) return; this.sig = s; const was = this.coins; for (const c of was) c.el.remove(); this.coins = list.map(c => { const o = was.find(q => q.i === c.i); const el = document.createElement('div'); el.className = 'coin'; el.style.setProperty('--c', SLOT_COLOR[c.i]); el.innerHTML = `<b>${c.label}</b>`; this.el.append(el); return {...c, el, x: o ? o.x : 0, y: o ? o.y : 0, fresh: true}; }); }
  paint() { for (const c of this.coins) c.el.style.setProperty('--c', SLOT_COLOR[c.i]); for (const h of this.hands.values()) h.el.style.setProperty('--c', SLOT_COLOR[h.own] || '#fff'); }
  hand(id, own) { let h = this.hands.get(id); if (!h) { const el = document.createElement('div'); el.className = 'hand'; el.dataset.id = id; el.innerHTML = HAND; this.el.append(el); h = {id, own, el, x: innerWidth * (.3 + .13 * this.hands.size), y: innerHeight * .5, hold: -1, seen: false}; this.hands.set(id, h); } if (h.own !== own) { h.own = own; h.el.style.setProperty('--c', SLOT_COLOR[own]); } return h; }
  drop(id) { const h = this.hands.get(id); if (h) { h.el.remove(); this.hands.delete(id); } }
  holder(i) { for (const h of this.hands.values()) if (h.hold === i) return h; return null; }
  // at(i): 置いてある場所 [x, y]、または休んでいる場所。size: コマの直径
  layout(at, size) {
    this.el.style.setProperty('--z', size + 'px');
    for (const c of this.coins) { const h = this.holder(c.i), p = h && h.seen ? [h.x + size * .6, h.y + size * .72] : at(c.i); if (!p) { c.el.hidden = true; continue; } c.el.classList.toggle('rest', !!p[2]); c.el.hidden = false; c.el.classList.toggle('held', !!(h && h.seen)); c.x = p[0]; c.y = p[1]; c.el.style.transition = c.fresh ? 'none' : ''; c.fresh = false; c.el.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; }
    for (const h of this.hands.values()) { h.el.hidden = !h.seen; h.el.classList.toggle('grip', h.hold >= 0); h.el.style.transform = `translate(${h.x.toFixed(1)}px,${h.y.toFixed(1)}px)`; }
  }
  // その場所の近くにあるコマ
  near(x, y, r, ok = () => true) { let b = null, d = r; for (const c of this.coins) if (!this.holder(c.i) && ok(c.i) && !c.el.hidden) { const q = Math.hypot(c.x - x, c.y - y); if (q < d) { d = q; b = c; } } return b; }
}
