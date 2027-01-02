// 名前ごとの操作設定（キーコンフィグ）。ブラウザに保存し、プレイヤーごとに名前で選ぶ
export const DEFAULT_NAME = '標準';
const STORE_KEY = 'manyfates.profiles.v1', MAX_NAME = 12, MAX_PROFILES = 20;

// キーボードで割り当てられる操作
export const ACTIONS = [
  {id: 'left', label: '左へ移動'}, {id: 'right', label: '右へ移動'}, {id: 'up', label: '上'}, {id: 'down', label: '下・床を降りる'},
  {id: 'walk', label: '歩き（押している間）'},
  {id: 'attack', label: '攻撃'}, {id: 'special', label: '必殺技'}, {id: 'jump', label: 'ジャンプ'}, {id: 'hop', label: '小ジャンプ'}, {id: 'shield', label: 'ガード'}, {id: 'grab', label: 'つかみ'},
  {id: 'cLeft', label: 'スマッシュ左'}, {id: 'cRight', label: 'スマッシュ右'}, {id: 'cUp', label: 'スマッシュ上'}, {id: 'cDown', label: 'スマッシュ下'},
];
// コントローラーのボタンに割り当てられる操作（移動は左スティックと十字、スマッシュは右スティックで固定）
export const PAD_ACTIONS = ['attack', 'special', 'jump', 'shield', 'grab'];
export const actionLabel = id => ACTIONS.find(a => a.id === id)?.label || id;

const KB = {walk: 'ShiftLeft', left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', attack: 'KeyJ', special: 'KeyK', jump: 'Space', hop: 'KeyI', shield: 'KeyL', grab: 'KeyU', cLeft: 'ArrowLeft', cRight: 'ArrowRight', cUp: 'ArrowUp', cDown: 'ArrowDown'};
const PAD = {attack: [1], special: [0], jump: [2, 3], shield: [6, 7], grab: [4, 5]};
const copy = p => ({name: p.name, kb: {...p.kb}, pad: Object.fromEntries(PAD_ACTIONS.map(a => [a, [...p.pad[a]]])), tapJump: p.tapJump, cStick: p.cStick === 'tilt' ? 'tilt' : 'smash'});

export function defaultProfile(name = DEFAULT_NAME) { return copy({name, kb: KB, pad: PAD, tapJump: true, cStick: 'smash'}); }

// キーを割り当てる。そのキーを使っていた操作には、こちらの元のキーを渡す（入れ替え）
export function bindKey(p, action, code) {
  const q = copy(p), other = Object.keys(q.kb).find(a => a !== action && q.kb[a] === code);
  if (other) q.kb[other] = q.kb[action];
  q.kb[action] = code; return q;
}
// コントローラーのボタンを割り当てる。他の操作からは外す。1 つの操作に 2 つまで（古い方から外れる）
export function bindPad(p, action, button) {
  const q = copy(p);
  if (q.pad[action].includes(button)) return q;
  for (const a of PAD_ACTIONS) q.pad[a] = q.pad[a].filter(b => b !== button);
  q.pad[action] = [...q.pad[action], button].slice(-2); return q;
}

// 保存データを読めた分だけ取り込み、足りないところは標準で埋める
function clean(raw) {
  if (!raw || typeof raw.name !== 'string') return null;
  const name = raw.name.trim(); if (!name || name.length > MAX_NAME || name === DEFAULT_NAME) return null;
  const p = defaultProfile(name);
  for (const a of ACTIONS) if (raw.kb && typeof raw.kb[a.id] === 'string') p.kb[a.id] = raw.kb[a.id];
  if (raw.kb && typeof raw.kb.hop !== 'string' && ACTIONS.some(a => a.id !== 'hop' && p.kb[a.id] === p.kb.hop)) p.kb.hop = '';   // 小ジャンプのキーができる前に作った設定で、そのキーをほかに使っているとき
  for (const a of PAD_ACTIONS) if (raw.pad && Array.isArray(raw.pad[a])) p.pad[a] = raw.pad[a].filter(b => Number.isInteger(b) && b >= 0 && b < 20).slice(0, 2);
  if (typeof raw.tapJump === 'boolean') p.tapJump = raw.tapJump;
  if (raw.cStick === 'tilt') p.cStick = 'tilt';   // 右スティック（とスマッシュ方向のキー）の役割: 'smash' はじきスマッシュ / 'tilt' 強攻撃
  return p;
}

export class Profiles {
  constructor(storage) {
    this.storage = storage; this.list = []; this.sel = [DEFAULT_NAME, DEFAULT_NAME, DEFAULT_NAME, DEFAULT_NAME];
    try {
      const d = JSON.parse(storage.getItem(STORE_KEY) || 'null');
      if (d && Array.isArray(d.list)) for (const raw of d.list.slice(0, MAX_PROFILES - 1)) { const p = clean(raw); if (p && !this.list.some(q => q.name === p.name)) this.list.push(p); }
      if (d && Array.isArray(d.sel)) d.sel.slice(0, 4).forEach((n, i) => { if (this.list.some(q => q.name === n)) this.sel[i] = n; });
    } catch { this.list = []; }
  }
  persist() { try { this.storage.setItem(STORE_KEY, JSON.stringify({list: this.list, sel: this.sel})); } catch { /* 保存できない環境では、この回だけ有効 */ } }
  names() { return [DEFAULT_NAME, ...this.list.map(p => p.name)]; }
  get(name) { const p = this.list.find(q => q.name === name); return p ? copy(p) : defaultProfile(); }
  save(profile) {
    const name = String(profile.name ?? '').trim();
    if (!name) return {ok: false, error: '名前を入れてください。'};
    if (name.length > MAX_NAME) return {ok: false, error: `名前は ${MAX_NAME} 文字までです。`};
    if (name === DEFAULT_NAME) return {ok: false, error: '「標準」は変更できません。別の名前をつけてください。'};
    const i = this.list.findIndex(q => q.name === name);
    if (i < 0 && this.list.length >= MAX_PROFILES - 1) return {ok: false, error: `保存できるのは ${MAX_PROFILES} 個までです。使わない設定を消してください。`};
    const p = copy({...profile, name}); if (i < 0) this.list.push(p); else this.list[i] = p;
    this.persist(); return {ok: true};
  }
  remove(name) {
    const i = this.list.findIndex(q => q.name === name); if (i < 0) return false;
    this.list.splice(i, 1); this.sel = this.sel.map(n => n === name ? DEFAULT_NAME : n); this.persist(); return true;
  }
  selected(slot) { return this.sel[slot] || DEFAULT_NAME; }
  select(slot, name) { if (this.names().includes(name)) { this.sel[slot] = name; this.persist(); } }
}

// キーの表示名
const NAMES = {Space: 'スペース', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: '左Shift', ShiftRight: '右Shift', ControlLeft: '左Ctrl', ControlRight: '右Ctrl', AltLeft: '左Alt', AltRight: '右Alt', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', Backslash: '\\'};
export function keyLabel(code) {
  if (!code) return '—';
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'テンキー' + code.slice(6);
  return code;
}
// コントローラーのボタンの表示名（標準配置の番号）
export const PAD_NAMES = ['下ボタン', '右ボタン', '左ボタン', '上ボタン', 'L1', 'R1', 'L2', 'R2', 'セレクト', 'スタート', '左スティック押し', '右スティック押し'];
export const padLabel = b => PAD_NAMES[b] || 'ボタン' + b;
