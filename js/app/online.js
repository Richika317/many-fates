// オンラインの画面: 名前 → 部屋を作る / 入る → 部屋（キャラとステージを選んで待つ）→ 試合
import {CHARS} from '../sim/chars.js';
import {tiles, panel, empty, dots, step} from './fsel.js';
import {STAGES} from '../sim/stage.js';
import {paint, split} from './team.js';
import {STOCKS, TIMES} from '../sim/match.js';
import {SLOT_COLOR} from '../view/fighterview.js';
import {Room, cleanName, NAME_MAX, PEOPLE} from '../net/room.js';
import {openRoom, joinRoom, cleanCode, CODE_LEN} from '../net/peer.js';
import {simId} from '../net/simid.js';

const WHY = {none: 'その番号の部屋が見つかりませんでした。番号と、部屋がまだ開いているかを確かめてください。', net: '通信の中継所につながりませんでした。ネットの状態を確かめて、もう一度お試しください。', p2p: '相手と直接つなげませんでした。会社や学校の回線では、つながらないことがあります。スマホの回線などでお試しください。', browser: 'このブラウザは通信対戦に対応していません。Chrome か Edge でお試しください。',
  full: '部屋がいっぱいです（4人まで）。', busy: 'その部屋は試合中です。終わってから入り直してください。', ver: 'ゲームの版が相手と違います。2人ともページを再読み込みしてから、もう一度お試しください。', host: '部屋を作った人との通信が切れました。', no: '部屋に入れませんでした。', desync: '2人の試合の内容がずれたため、中止しました。2人ともページを再読み込みしてください。'};

export function createOnline({storage, view, showStage, au, onStart, onLobby, onEnd}) {
  let room = null, line = null, code = '', typed = cleanCode(new URLSearchParams(location.search).get('room')), name = cleanName(storage.getItem('mf-name') || ''), msg = '', busy = '', note = '', noteT = 0, last = {}, menu = null, tick = 0;
  if (name === 'ななし') name = '';
  const N = {}, link = () => `${location.origin}${location.pathname}?room=${code}`, say = t => { note = t; clearTimeout(noteT); noteT = setTimeout(() => { note = ''; redraw(); }, 4000); redraw(); };
  const redraw = () => { if (menu && (menu.screen === 'online' || menu.screen === 'room')) menu.redraw(); };
  const drop = () => { if (line) { const l = line; line = null; setTimeout(() => l.close(), 500); } room = null; code = ''; clearInterval(tick); };
  function enter(r) {
    room = r; last = {}; msg = ''; busy = ''; clearInterval(tick); tick = setInterval(() => { if (room) room.tick(); }, 250);
    r.on = {
      join: p => { au.sfx('ok', {v: .6}); say(`${p.name}さんが入りました`); }, leave: p => say(`${p.name}さんが抜けました`),
      change: I => { const w = last; last = {phase: I.phase, g: I.g}; showStage(I.stage); if (I.phase === 'load' && w.g !== I.g) { onStart(r); return; } if (I.phase === 'lobby' && w.phase && w.phase !== 'lobby') onLobby(); redraw(); },
      end: w => { drop(); msg = WHY[w] || WHY.no; onEnd(); }, msg: () => N.wake?.(), desync: () => { r.leave(); drop(); msg = WHY.desync; onEnd(); },
    };
    menu.go('room');
  }
  const fail = w => { busy = ''; msg = WHY[w] || WHY.no; drop(); redraw(); };
  const me = () => ({name: name || 'ななし', char: storage.getItem('mf-char') || 'astral', skin: +storage.getItem('mf-skin') || 0, rnd: storage.getItem('mf-rnd') ? 1 : 0, sim: simId()});
  async function make() { if (busy) return; busy = '部屋を作っています…'; msg = ''; redraw(); try { const r = new Room({host: true, ...me()}), l = await openRoom(k => r.add(k)); if (busy === '') { l.close(); return; } line = l; code = l.code; enter(r); } catch (e) { console.warn(e); fail(e); } }
  async function join() {
    if (busy) return; if (typed.length < CODE_LEN) { msg = `部屋番号は${CODE_LEN}文字です。`; redraw(); return; } busy = '部屋を探しています…'; msg = ''; redraw();
    try { const l = await joinRoom(typed); if (busy === '') { l.close(); return; } line = l; code = typed; const r = new Room({host: false, link: l.link, ...me()}); r.on.end = w => fail(w); r.on.change = () => { enter(r); r.on.change(r.info); }; clearInterval(tick); tick = setInterval(() => r.tick(), 250); } catch (e) { console.warn(e); fail(e); }
  }
  const top = (net, title, right = '') => `<header class="top"><button class="back" data-net="${net}">${net === 'leave' ? '部屋を出る' : 'もどる'}</button><h2>${title}</h2><div class="opts">${right}</div></header>`;
  Object.defineProperties(N, {menu: {set: m => { menu = m; }}, room: {get: () => room}, invited: {get: () => typed.length === CODE_LEN}});
  Object.assign(N, {
    draw: {
      online: () => top('home', 'オンライン') + `<div class="net">
        <label class="nname"><span>あなたの名前</span><input data-in="name" maxlength="${NAME_MAX}" value="${name}" placeholder="ななし" autocomplete="off" spellcheck="false"></label>
        <div class="ntwo"><section style="--c:#c8283c"><h3>部屋を作る</h3><p>部屋番号が出ます。いっしょに遊ぶ人に教えてください。</p><button class="nbtn" data-net="make" ${busy ? 'disabled' : ''}>部屋を作る</button></section>
        <section style="--c:#2b59b8"><h3>部屋に入る</h3><p>教えてもらった番号を入れてください。</p><div class="ncode"><input data-in="code" maxlength="${CODE_LEN}" value="${typed}" placeholder="ABCDE" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="部屋番号"><button class="nbtn" data-net="join" ${busy ? 'disabled' : ''}>入る</button></div></section></div>
        <p class="nmsg ${busy ? 'wait' : ''}" role="status">${busy || msg || '2〜4人で遊べます。相手とは直接つながるので、相手にネットの住所（IPアドレス）が伝わります。知っている人と遊んでください。'}</p></div>`,
      room: () => {
        if (!room) return top('home', 'オンライン'); const I = room.info, host = room.host, P = I.players, mine = room.slot, ok = !I.tm || split(P), n = Math.max(2, Math.min(PEOPLE, P.length + 1));
        paint(P, I.tm);
        const pane = i => { const p = P[i]; if (!p) return empty(i === P.length ? '参加を待っています' : ''); return panel({i, p, act: i === mine, team: I.tm ? {attr: 'data-net="team:next"', can: i === mine} : null, skins: i === mine ? dots(P, i, n => `data-net="skin:${n}"`) : '', tag: p.name === 'ななし' ? i + 1 + 'P' : p.name, extra: `${i === mine ? '<span>あなた</span>' : ''}${i === 0 ? '<span>部屋を作った人</span>' : ''}`}); };
        const S = [...Object.keys(STAGES), 'rnd'], st = I.rs ? 'rnd' : I.stage, ar = l => `<i class="ar ${l ? 'l' : ''}"></i>`;
        const item = (k, name, L, v, show) => `<span class="rm-i"><small>${name}</small><button data-net="${k}:${step(L, v, -1)}" ${host ? '' : 'disabled'} aria-label="${name}を前へ">${ar(1)}</button><b>${show(v)}</b><button data-net="${k}:${step(L, v, 1)}" ${host ? '' : 'disabled'} aria-label="${name}を次へ">${ar()}</button></span>`;
        return `<header class="cs-top"><button class="back" data-net="leave">部屋を出る</button><span class="rcode">部屋番号 <b>${code}</b></span><button class="copy" data-net="copy">招待リンクをコピー</button><span class="rm-say" role="status">${note}</span></header>
          <div class="rm-rule">${item('tm', '形式', [0, 1], I.tm ? 1 : 0, v => v ? 'チーム戦' : '個人戦')}${I.tm ? item('ta', '味方への攻撃', [0, 1], I.ta ? 1 : 0, v => v ? 'あり' : 'なし') : ''}${item('stocks', 'ストック', STOCKS, I.stocks, v => v)}${item('time', '時間', TIMES, I.time, v => v ? v + '分' : 'なし')}${item('stage', 'ステージ', S, st, v => v === 'rnd' ? 'おまかせ' : STAGES[v].name)}</div>`
          + tiles(c => `data-net="char:${c}"`, P[mine] ? [P[mine].rnd ? 'rnd' : P[mine].char] : [])
          + (host && P.length > 1 && ok ? '' : `<p class="cs-say" role="status">${P.length < 2 ? 'もう1人そろうと始められます' : !ok ? '2つ以上のチームに分かれると始められます' : '部屋を作った人が始めるのを待っています'}</p>`)
          + `<div class="cs-panels n${n}">${Array.from({length: n}, (_, i) => pane(i)).join('')}</div>${host && P.length > 1 && ok ? '<button class="cs-ready rm still" data-net="start">対戦開始</button>' : ''}`;
      },
    },
    input(e) { if (e.dataset.in === 'name') { name = cleanName(e.value); if (name === 'ななし') name = ''; storage.setItem('mf-name', name); } else if (e.dataset.in === 'code') { typed = cleanCode(e.value); if (document.activeElement === e && !e.composing && e.value !== typed && !/[^\x00-\x7f]/.test(e.value)) e.value = typed; } },
    enterKey(e) { if (e.dataset.in === 'code') join(); else e.blur(); },
    act(k) {
      const [a, v] = k.split(':');
      if (a === 'home') { busy = ''; if (room) { room.leave(); } drop(); msg = ''; menu.go('home'); }
      else if (a === 'make') make(); else if (a === 'join') join();
      else if (a === 'leave') { if (room) room.leave(); drop(); msg = ''; menu.go('online'); }
      else if (a === 'copy') { const t = link(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => say('コピーしました'), () => { prompt('このリンクを送ってください', t); }); }
      else if (!room) return; else if (a === 'char') { au.sfx('ok', {v: .5}); if (v === 'rnd') { storage.setItem('mf-rnd', '1'); room.pick({rnd: 1}); } else { storage.removeItem('mf-rnd'); storage.setItem('mf-char', v); room.pick({char: v}); } } else if (a === 'skin') { storage.setItem('mf-skin', v); au.sfx('ok', {v: .4}); room.pick({skin: +v}); } else if (a === 'team') { const P = room.info.players[room.slot]; au.sfx('ok', {v: .5}); if (P) room.pick({team: (P.team + 1) % 4}); } else if (a === 'tm') room.set({tm: +v}); else if (a === 'ta') room.set({ta: +v}); else if (a === 'stocks') room.set({stocks: +v}); else if (a === 'time') room.set({time: +v}); else if (a === 'stage') room.set({stage: v}); else if (a === 'start') room.start();
    },
    quit() { if (room) room.leave(); drop(); msg = ''; },
  });
  return N;
}
