// 通信対戦の部屋。集まる → 始める → 入力のやり取り。通信の手段は知らない（send / close を持つ「線」だけを扱う）
// 部屋を作った人（ホスト）が中心になり、全員の入力はホストを通って配られる。だれかが抜けたときの扱いも、ホストが決めれば全員そろう
import {Rollback} from './rollback.js';
import {step, hash, okStocks, okTime} from '../sim/match.js';
import {QUIT} from '../sim/input.js';
import {CHARS} from '../sim/chars.js';
import {okSkin, settle, roll, any} from '../app/skins.js';
import {STAGES} from '../sim/stage.js';
const okTeam = (t, d = 0) => Number.isInteger(t) && t >= 0 && t < 4 ? t : d;
export const PEOPLE = 4, NAME_MAX = 8, SILENT = 9000;   // 何ミリ秒 何も届かなければ、切れたとみなすか
export const cleanName = s => [...String(s ?? '').replace(/[<>&"'`\\\u0000-\u001f\u007f]/g, '').trim()].slice(0, NAME_MAX).join('').trim() || 'ななし';
const okChar = c => typeof c === 'string' && Object.hasOwn(CHARS, c) ? c : 'astral', okStage = s => typeof s === 'string' && Object.hasOwn(STAGES, s) ? s : 'altar';
// 往復の時間（ミリ秒）から、自分の入力を遅らせるコマ数を決める。残りは予測で埋める
export const delayFor = rtt => rtt < 70 ? 2 : rtt < 130 ? 3 : rtt < 200 ? 4 : 5;

export class Room {
  // link: 参加する側だけが渡す、ホストへの線
  constructor({host, name, char, skin, rnd = 0, sim, now = () => performance.now(), link = null, stage = 'altar', stocks = 3, time = 8}) {
    Object.assign(this, {host, sim, now}); this.me = {name: cleanName(name), char: okChar(char), skin: okSkin(skin), rnd: rnd ? 1 : 0, team: 0}; this.on = {}; this.q = 0; this.seen = 0; this.over = ''; this.got = 0; this.beat = 0; this.play = null; this.links = []; this.rtt = 0;
    this.info = {phase: 'lobby', g: 0, stage: okStage(stage), rs: 0, tm: 0, ta: 0, stocks: okStocks(stocks), time: okTime(time), delay: 2, players: []}; this.slot = host ? 0 : -1; if (!host) delete this.me.team;
    if (host) this.info.players = [{...this.me, ready: 0}]; else { this.link = link; this.wire(link); this.tell(); }
  }
  emit(k, ...a) { if (this.on[k]) this.on[k](...a); }
  wire(l) { l.got = this.now(); l.rtt = 0; l.onmsg = m => { if (this.over || l.dead || !m || typeof m !== 'object') return; l.got = this.now(); if (m.t === 'pi') { l.send({t: 'po', at: m.at}); return; } if (m.t === 'po') { const d = this.now() - m.at; if (d >= 0 && d < 9999) l.rtt = l.rtt ? l.rtt * .7 + d * .3 : d; return; } this.host ? this.hear(l, m) : this.listen(m); this.emit('msg'); }; l.onclose = () => { if (!l.dead) this.lost(l); }; }
  // ---- ホスト ----
  add(link) { if (this.links.includes(link)) return; this.wire(link); link.slot = -1; this.links.push(link); }
  refuse(l, why) { l.send({t: 'no', why}); l.dead = true; this.links = this.links.filter(x => x !== l); setTimeout(() => l.close(), 400); }
  hear(l, m) {
    if (m.t === 'bye') return this.lost(l);
    if (m.t === 'me') {
      if (l.slot < 0) {
        if (m.sim !== this.sim) return this.refuse(l, 'ver'); if (this.info.phase !== 'lobby') return this.refuse(l, 'busy'); if (this.info.players.length >= PEOPLE) return this.refuse(l, 'full');
        l.slot = this.info.players.length; this.info.players.push({name: cleanName(m.name), char: okChar(m.char), skin: l.want = okSkin(m.skin), rnd: m.rnd ? 1 : 0, team: m.team === undefined ? this.few() : okTeam(m.team), ready: 0}); this.emit('join', this.info.players[l.slot]); this.cast(); return;
      }
      const p = this.info.players[l.slot], c = okChar(m.char), n = cleanName(m.name), r = m.ready | 0, k = okSkin(m.skin), R = m.rnd ? 1 : 0, T = p && m.team === undefined ? p.team : okTeam(m.team); if (!p || (m.q | 0) < (l.q || 0)) return; l.q = m.q | 0;
      const lobby = this.info.phase === 'lobby'; if ((lobby && (p.char !== c || p.name !== n || p.rnd !== R || p.team !== T || l.want !== k)) || p.ready !== r) { if (lobby) { p.char = c; p.name = n; p.rnd = R; p.team = T; p.skin = l.want = k; } p.ready = r; this.check(); this.cast(); }
    } else if (m.t === 'in' && this.play && l.slot > 0) this.play.fromGuest(l.slot, m);
  }
  cast() { if (this.info.phase === 'lobby') settle(this.info.players); this.q++; for (const l of this.links) if (l.slot > 0) l.send({t: 'room', q: this.q, you: l.slot, info: this.info}); this.emit('change', this.info); }
  // 新しく入った人は、赤と青のうち人数の少ないほうへ
  few() { const n = t => this.info.players.filter(p => p.team === t).length; return n(0) <= n(1) ? 0 : 1; }
  set(o) { if (!this.host) return; if (this.info.phase !== 'lobby') return; if (o.stage) { this.info.rs = o.stage === 'rnd' ? 1 : 0; if (!this.info.rs) this.info.stage = okStage(o.stage); } if (o.tm !== undefined) this.info.tm = o.tm ? 1 : 0; if (o.ta !== undefined) this.info.ta = o.ta ? 1 : 0; if (o.stocks !== undefined) this.info.stocks = okStocks(o.stocks); if (o.time !== undefined) this.info.time = okTime(o.time); this.cast(); }
  start() {
    if (!this.host || this.info.phase === 'load') return false; if (this.info.phase === 'play') { this.play = null; this.sweep(); } if (this.info.players.length < 2 || (this.info.tm && new Set(this.info.players.map(p => p.team)).size < 2)) { if (this.info.phase !== 'lobby') this.lobby(); return false; } const r = this.links.filter(l => l.slot > 0).map(l => l.rtt || 60).sort((a, b) => b - a);
    this.info.phase = 'load'; this.info.g++; this.info.delay = delayFor(r.length > 1 ? r[0] + r[1] : r[0]); for (const p of this.info.players) p.ready = 0; roll(this.info.players, Object.keys(CHARS)); if (this.info.rs) this.info.stage = any(Object.keys(STAGES)); this.gone = new Set(); this.cast(); return true;
  }
  check() { if (this.info.phase === 'load' && this.info.players.every((p, i) => p.ready === this.info.g || (this.gone && this.gone.has(i)))) { this.info.phase = 'play'; } }
  lobby() { if (!this.host) return; this.info.phase = 'lobby'; this.play = null; this.sweep(); this.cast(); }
  // 抜けた人の枠をつめる
  sweep() { const keep = this.info.players.map((p, i) => i === 0 || this.links.some(l => l.slot === i)); let n = 0; const to = keep.map(k => k ? n++ : -1); this.info.players = this.info.players.filter((_, i) => keep[i]); for (const l of this.links) if (l.slot > 0) l.slot = to[l.slot]; this.gone = new Set(); }
  // ---- 参加した人 ----
  tell() { this.mq = (this.mq || 0) + 1; this.link.send({t: 'me', q: this.mq, sim: this.sim, name: this.me.name, char: this.me.char, skin: this.me.skin, rnd: this.me.rnd, team: this.me.team, ready: this.readyG || 0}); }
  listen(m) {
    if (m.t === 'no') return this.end(m.why === 'ver' || m.why === 'full' || m.why === 'busy' ? m.why : 'no'); if (m.t === 'bye') return this.end('host');
    if (m.t === 'room') { if (!(m.q > this.seen) || !m.info || !Array.isArray(m.info.players)) return; this.seen = m.q; const I = m.info;
      this.info = {phase: ['lobby', 'load', 'play'].includes(I.phase) ? I.phase : 'lobby', g: I.g | 0, stage: okStage(I.stage), rs: I.rs ? 1 : 0, tm: I.tm ? 1 : 0, ta: I.ta ? 1 : 0, stocks: okStocks(I.stocks), time: okTime(I.time), delay: Math.max(1, Math.min(8, I.delay | 0)), players: I.players.slice(0, PEOPLE).map(p => ({name: cleanName(p && p.name), char: okChar(p && p.char), skin: okSkin(p && p.skin), rnd: p && p.rnd ? 1 : 0, team: okTeam(p && p.team), ready: p ? p.ready | 0 : 0}))};
      this.slot = Math.max(0, Math.min(this.info.players.length - 1, m.you | 0)); if (this.info.phase === 'lobby') this.play = null; this.emit('change', this.info); }
    else if (m.t === 'in' && this.play) this.play.fromHost(m);
  }
  // ---- 両方 ----
  pick(o) { if (o.char) { this.me.char = okChar(o.char); this.me.rnd = 0; } if (o.rnd) this.me.rnd = 1; if (o.team !== undefined) this.me.team = okTeam(o.team); if (o.skin !== undefined) this.me.skin = okSkin(o.skin); if (o.name !== undefined) this.me.name = cleanName(o.name); if (this.host) { Object.assign(this.info.players[0], this.me); this.cast(); } else { if (this.info.players[this.slot] && this.info.phase === 'lobby') Object.assign(this.info.players[this.slot], this.me); this.tell(); this.emit('change', this.info); } }
  loaded() { this.readyG = this.info.g; if (this.host) { this.info.players[0].ready = this.info.g; this.check(); this.cast(); } else this.tell(); }
  begin(round, state) { const p = new Play(this, this.info.g * 10 + round, state); p.prev = this.play && Math.floor(this.play.e / 10) === this.info.g ? this.play : null; if (p.prev) p.prev.prev = null; this.play = p; return p; }
  lost(l) {
    l.dead = true; this.links = this.links.filter(x => x !== l); l.close(); if (!this.host) return this.end('host'); if (l.slot < 0) return;
    const p = this.info.players[l.slot]; this.emit('leave', p); if (this.info.phase === 'lobby') { this.sweep(); this.cast(); return; }
    this.gone.add(l.slot); if (this.info.phase === 'load') { if (this.info.players.length - this.gone.size < 2) return this.lobby(); this.check(); } this.cast();
  }
  end(why) { if (this.over) return; this.over = why; for (const l of this.links) l.close(); if (this.link) { this.link.dead = true; this.link.close(); } this.emit('end', why); }
  leave() { if (this.over) return; const L = this.host ? this.links : [this.link]; for (const l of L) { l.send({t: 'bye'}); l.dead = true; } this.over = 'me'; setTimeout(() => { for (const l of L) l.close(); }, 300); }
  // ときどき呼ぶ（1 秒に何度でもよい）: 生存確認と、取りこぼしに備えた送り直し
  tick() {
    if (this.over) return; const t = this.now(); for (const l of this.host ? [...this.links] : [this.link]) if (t - l.got > SILENT) this.lost(l); if (this.over || t - this.beat < 700) return; this.beat = t;
    for (const l of this.host ? this.links : [this.link]) l.send({t: 'pi', at: t}); if (this.host) { for (const l of this.links) if (l.slot > 0) l.send({t: 'room', q: this.q, you: l.slot, info: this.info}); } else this.tell();
    this.rtt = this.host ? Math.max(0, ...this.links.map(l => l.rtt || 0)) : this.link.rtt;
  }
}

// 1 試合ぶんの入力のやり取り。e: 試合の番号（サドンデスは別の番号になる）
const CHUNK = 90, CHECK = 60;
class Play {
  constructor(room, e, state) {
    this.room = room; this.e = e; this.n = state.fighters.length; this.rb = new Rollback({state, step, slots: this.n, mine: room.slot, delay: room.info.delay, max: 9}); this.hashes = new Map(); this.lead = new Map(); this.stall = 0; this.rest = 0;
    this.ack = Array.from({length: this.n}, () => Array(this.n).fill(0));   // ack[相手][枠]: その相手が持っている入力の数。参加側は ack[0] だけを使う
  }
  mark(m, who) {
    if (Array.isArray(m.h) && this.hashes.has(m.h[0]) && this.hashes.get(m.h[0]) !== m.h[1]) this.room.emit('desync', m.h[0]);
    if (Number.isInteger(m.c)) { const mine = this.rb.cur - m.c, L = this.lead.get(who) || {a: 0, b: 0}; L.a += (mine - L.a) * .1; L.b += ((Number(m.l) || 0) - L.b) * .1; this.lead.set(who, L); }
  }
  acks(who, a) { if (Array.isArray(a)) for (let s = 0; s < this.n; s++) { const v = a[s] | 0; if (v > this.ack[who][s] && v <= this.rb.have(s)) this.ack[who][s] = v; } }
  fromGuest(slot, m) { if (m.e !== this.e) { if (this.prev && m.e === this.prev.e) this.prev.fromGuest(slot, m); return; } if (this.room.gone.has(slot)) return; this.rb.receive(slot, m.f, m.v); this.acks(slot, m.a); this.mark(m, slot); }
  fromHost(m) { if (m.e !== this.e) { if (this.prev && m.e === this.prev.e) this.prev.fromHost(m); return; } if (Array.isArray(m.s)) for (const q of m.s) if (Array.isArray(q) && q[0] !== this.rb.mine) this.rb.receive(q[0], q[1], q[2]); this.acks(0, m.a); this.mark(m, 0); }
  // 自分が相手より何コマ先を進んでいるか（いちばん遅れている相手と比べる）
  ahead() { let k = -99; for (const [w, L] of this.lead) if (!(this.room.host && this.room.gone.has(w))) k = Math.max(k, (L.a - L.b) / 2); return k; }
  send() {
    const R = this.rb, room = this.room, a = R.inputs.map(l => l.length), h = this.last; if (this.prev) this.prev.send();
    const msg = who => ({t: 'in', e: this.e, a, c: R.cur, l: Math.round((this.lead.get(who)?.a || 0) * 10) / 10, h});
    if (room.host) { for (const l of room.links) if (l.slot > 0 && l.slot < this.n) { const s = []; for (let i = 0; i < this.n; i++) if (i !== l.slot) { const f = this.ack[l.slot][i]; if (f < a[i]) s.push([i, f, R.inputs[i].slice(f, f + CHUNK)]); } l.send({...msg(l.slot), s}); } }
    else { const f = this.ack[0][R.mine]; room.link.send({...msg(0), f, v: R.inputs[R.mine].slice(f, f + CHUNK)}); }
  }
  // 抜けた人の入力は、ホストが「抜けた」で埋める
  fill(to) { if (!this.room.host || !this.room.gone) return; for (const s of this.room.gone) if (s < this.n) { const h = this.rb.have(s); if (h < to) this.rb.receive(s, h, Array(to - h).fill(QUIT)); } }
  note(states) { for (const s of states) if (s.frame % CHECK === 0 && !this.hashes.has(s.frame)) { const h = hash(s); this.hashes.set(s.frame, h); this.last = [s.frame, h]; if (this.hashes.size > 12) this.hashes.delete(this.hashes.keys().next().value); } }
  // 1 コマぶん。moved: 進んだか。相手より先を行きすぎているときは、ときどき 1 コマ休んで足並みをそろえる
  tick(inp) {
    const R = this.rb; this.fill(R.cur + R.delay + 2); let moved = false;
    if (this.rest > 0) this.rest--; if (this.rest === 0 && R.cur > 20 && this.ahead() > .9) { this.rest = 12; R.idle(); } else moved = R.advance(inp);
    const r = R.take(); this.note(r.final); this.stall = moved ? 0 : this.stall + 1; this.send(); return {moved, ...r, state: R.state};
  }
  // 試合が決まったあと: 相手に最後の入力が届くまで送り続ける
  pump() { this.fill(this.rb.cur + this.rb.delay + 2); this.rb.idle(); this.rb.take(); this.send(); }
}
