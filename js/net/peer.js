// 通信の手段: ブラウザどうしを直接つなぐ（WebRTC）。はじめの引き合わせだけ、PeerJS の無料の中継所を使う
const HEAD = 'manyfates-room-', ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', LEN = 5;   // まぎらわしい I O 0 1 は使わない
export const cleanCode = s => [...String(s || '').normalize('NFKC').toUpperCase()].filter(c => ABC.includes(c)).slice(0, LEN).join('');
export const CODE_LEN = LEN;
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(LEN)), b => ABC[b % ABC.length]).join('');
let ready = null;
const load = () => ready || (ready = new Promise((ok, ng) => { if (window.Peer) return ok(window.Peer); const s = document.createElement('script'); s.src = new URL('../../lib/peerjs.min.js', import.meta.url); s.onload = () => ok(window.Peer); s.onerror = () => { ready = null; ng(new Error('lib')); }; document.head.append(s); }));
// 動作確認用: ?peer=localhost:9000 で、手元の中継所を使う
const opts = () => { const q = new URLSearchParams(location.search).get('peer'); if (!q || !/^(localhost|127\.0\.0\.1):\d+$/.test(q)) return {debug: 0}; return {debug: 0, host: "127.0.0.1", port: +q.split(':')[1], path: '/', secure: false, config: {iceServers: []}}; };
// PeerJS の線を、部屋が使う形（send / close / onmsg / onclose）に包む
const wrap = c => { const l = {send(m) { if (c.open) try { c.send(m); } catch (e) { console.warn(e); } }, close() { try { c.close(); } catch {} }}; c.on('data', m => l.onmsg?.(m)); c.on('close', () => l.onclose?.()); c.on('error', () => l.onclose?.()); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') l.onclose?.(); }); return l; };
const why = e => ({'peer-unavailable': 'none', 'network': 'net', 'server-error': 'net', 'socket-error': 'net', 'socket-closed': 'net', 'browser-incompatible': 'browser', 'webrtc': 'p2p'}[e && e.type] || 'net');

// 部屋を作る。onlink: だれかがつながったとき。返り値 {code, close}
export async function openRoom(onlink) {
  const Peer = await load().catch(() => { throw 'net'; });
  for (let n = 0; n < 5; n++) {
    const code = newCode(), p = new Peer(HEAD + code, opts());
    const r = await new Promise(ok => { const t = setTimeout(() => ok('net'), 15000); p.on('open', () => { clearTimeout(t); ok(''); }); p.on('error', e => { clearTimeout(t); ok(e.type === 'unavailable-id' ? 'taken' : why(e)); }); });
    if (r === 'taken') { p.destroy(); continue; } if (r) { p.destroy(); throw r; }
    const met = new Set(); p.on('connection', c => c.on('open', () => { if (met.has(c.peer)) return; met.add(c.peer); onlink(wrap(c)); }));   // 「つながった」の知らせは 2 回来ることがある。同じ人を 2 人と数えない
    p.on('disconnected', () => { setTimeout(() => { if (!p.destroyed && p.disconnected) p.reconnect(); }, 1500); });   // 中継所と切れても、つながっている人どうしは続けられる
    return {code, close: () => p.destroy()};
  }
  throw 'net';
}
// 部屋に入る。返り値 {link, close}
export async function joinRoom(code) {
  const Peer = await load().catch(() => { throw 'net'; }), p = new Peer(opts());
  return new Promise((ok, ng) => {
    let end = false; const fail = w => { if (end) return; end = true; clearTimeout(t); p.destroy(); ng(w); }, t = setTimeout(() => fail(p.open ? 'p2p' : 'net'), 20000); p.on('error', e => fail(why(e)));
    p.on('open', () => { if (end) return; const c = p.connect(HEAD + code, {reliable: false, serialization: 'json'}); c.on('open', () => { if (end) return; end = true; clearTimeout(t); ok({link: wrap(c), close: () => p.destroy()}); }); });
  });
}
