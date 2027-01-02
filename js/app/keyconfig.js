// キーコンフィグの画面。名前ごとに設定を作り、コントローラーの絵で配置を確かめられる。押したボタンは絵の上で光る
import {ACTIONS, PAD_ACTIONS, DEFAULT_NAME, defaultProfile, bindKey, bindPad, keyLabel, padLabel, actionLabel} from './profiles.js';

// コントローラーの絵（このゲーム用に描いた一般的な形）。番号はブラウザの標準配置
const BTN = {0: [348, 162], 1: [381, 129], 2: [315, 129], 3: [348, 96], 12: [168, 173], 13: [168, 219], 14: [145, 196], 15: [191, 196]};
const SHORT = {attack: '攻撃', special: '必殺技', jump: 'ジャンプ', shield: 'ガード', grab: 'つかみ'};
// 形: 幅を詰めた本体に長めのグリップ。左スティックが上、十字が下、右スティックが下、ボタンが上の配置
function padSvg() {
  const face = i => `<g class="gb" data-b="${i}"><circle cx="${BTN[i][0]}" cy="${BTN[i][1]}" r="19"/><text x="${BTN[i][0]}" y="${BTN[i][1] + 3.5}"></text></g>`;
  const dp = i => `<g class="gb dp" data-b="${i}"><rect x="${BTN[i][0] - 11}" y="${BTN[i][1] - 11}" width="22" height="22" rx="4"/></g>`;
  return `<svg viewBox="0 0 460 344" class="pad" aria-label="コントローラー">
    <g class="gb sh" data-b="6"><rect x="74" y="4" width="88" height="24" rx="9"/><text x="118" y="21"></text></g>
    <g class="gb sh" data-b="7"><rect x="298" y="4" width="88" height="24" rx="9"/><text x="342" y="21"></text></g>
    <g class="gb sh" data-b="4"><rect x="60" y="32" width="118" height="22" rx="10"/><text x="119" y="48"></text></g>
    <g class="gb sh" data-b="5"><rect x="282" y="32" width="118" height="22" rx="10"/><text x="341" y="48"></text></g>
    <path class="body" d="M110 58H350C400 58 425 90 436 150C448 215 446 292 410 320C380 340 352 302 332 260C322 238 306 228 286 228H174C154 228 138 238 128 260C108 302 80 340 50 320C14 292 12 215 24 150C35 90 60 58 110 58Z"/>
    <g class="stick" data-s="0"><circle cx="112" cy="128" r="30"/><circle class="knob" cx="112" cy="128" r="20"/><text x="112" y="85">移動</text></g>
    <g class="stick" data-s="1"><circle cx="286" cy="192" r="30"/><circle class="knob" cx="286" cy="192" r="20"/><text class="cs" x="286" y="242"></text></g>
    ${[12, 13, 14, 15].map(dp).join('')}
    ${[0, 1, 2, 3].map(face).join('')}
    <g class="gb sm" data-b="8"><rect x="196" y="120" width="24" height="12" rx="6"/></g><g class="gb sm" data-b="9"><rect x="240" y="120" width="24" height="12" rx="6"/></g>
  </svg>`;
}

export function openKeyConfig({root, profiles, controls, touch, slot, onClose}) {
  let prof = profiles.get(profiles.selected(slot)), waiting = null, msg = '', raf = 0, prevPad = null;
  const box = document.createElement('div'); box.className = 'kc'; root.append(box);
  controls.capture = true;
  const locked = () => prof.name === DEFAULT_NAME;
  function draw() {
    const names = profiles.names(), cell = (kind, a, text) => `<button class="bind ${waiting && waiting.kind === kind && waiting.action === a ? 'wait' : ''}" data-kind="${kind}" data-a="${a}" ${locked() ? 'disabled' : ''}>${waiting && waiting.kind === kind && waiting.action === a ? '入力待ち…' : text}</button>`;
    box.innerHTML = `<div class="kc-in">
      <div class="kc-head"><button data-do="close" class="main">決定</button><h2>操作設定<small>${slot + 1}P</small></h2><select aria-label="使う設定"  class="kc-sel">${names.map(n => `<option ${n === prof.name ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <input class="kc-new" maxlength="12" placeholder="新しい名前"><button data-do="new">この名前で作る</button>
        <button data-do="del" ${locked() ? 'disabled' : ''}>消す</button><button data-do="reset" ${locked() ? 'disabled' : ''}>初期設定に戻す</button><button data-do="touch">スマホのボタン</button></div>
      <p class="kc-msg">${msg || (locked() ? '「標準」は変更できません。名前を入れて「この名前で作る」を押すと、自分用の設定を作れます。' : '変えたい操作の枠を押してから、キーかコントローラーのボタンを押してください。')}</p>
      <div class="kc-body">
        <div class="kc-pad">${padSvg()}<p>押したボタンが光ります。スタートで決定します。</p>
          <label class="kc-tap"><input type="checkbox" ${prof.tapJump ? 'checked' : ''} ${locked() ? 'disabled' : ''}> スティックを上にはじいてジャンプ</label>
          <div class="kc-cs"><span>右スティック</span>${[['smash', 'はじきスマッシュ'], ['tilt', '強攻撃']].map(([v, l]) => `<button data-cs="${v}" class="${prof.cStick === v ? 'on' : ''}" ${locked() ? 'disabled' : ''}>${l}</button>`).join('')}<small>倒した方向の技が出ます</small></div></div>
        <table class="kc-table"><tr><th>操作</th><th>キーボード</th><th>コントローラー</th></tr>
          ${ACTIONS.map(a => `<tr data-row="${a.id}"><td>${a.id.startsWith('c') && prof.cStick === 'tilt' ? a.label.replace('スマッシュ', '強攻撃 ') : a.label}</td><td>${cell('kb', a.id, keyLabel(prof.kb[a.id]))}</td><td>${PAD_ACTIONS.includes(a.id) ? cell('pad', a.id, prof.pad[a.id].map(padLabel).join('・') || '—') : `<span class="fix">${a.id.startsWith('c') ? '右スティック' : a.id === 'hop' ? 'ジャンプ2つ同時押し' : '左スティック・十字'}</span>`}</td></tr>`).join('')}
        </table></div></div>`;
    // 絵の各ボタンに、割り当てた操作を書く
    box.querySelector('.pad .cs').textContent = prof.cStick === 'tilt' ? '強攻撃' : 'スマッシュ';
    for (const g of box.querySelectorAll('.gb')) { const b = +g.dataset.b, a = PAD_ACTIONS.find(x => prof.pad[x].includes(b)), t = g.querySelector('text'); if (t) t.textContent = a ? SHORT[a] : ''; g.classList.toggle('used', !!a); }
  }
  function commit() { if (!locked()) { const r = profiles.save(prof); if (!r.ok) msg = r.error; } }
  function close() { cancelAnimationFrame(raf); removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKeyUp, true); controls.capture = false; controls.down.clear(); box.remove(); profiles.select(slot, prof.name); onClose(); }
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; msg = '';
    if (b.dataset.cs) { prof.cStick = b.dataset.cs; commit(); draw(); return; }
    if (b.dataset.kind) { waiting = waiting && waiting.kind === b.dataset.kind && waiting.action === b.dataset.a ? null : {kind: b.dataset.kind, action: b.dataset.a}; draw(); return; }
    const act = b.dataset.do; waiting = null;
    if (act === 'new') { const name = box.querySelector('.kc-new').value.trim(), n = {...prof, name}; const r = profiles.names().includes(name) ? {ok: false, error: 'その名前はもうあります。'} : profiles.save(n); if (r.ok) prof = profiles.get(name); else msg = r.error; }
    else if (act === 'del') { profiles.remove(prof.name); prof = profiles.get(DEFAULT_NAME); }
    else if (act === 'reset') { prof = defaultProfile(prof.name); commit(); }
    else if (act === 'close') { close(); return; }
    else if (act === 'touch') { box.hidden = true; touch.edit(() => { box.hidden = false; }); return; }
    draw();
  });
  box.addEventListener('change', e => {
    if (e.target.classList.contains('kc-sel')) { prof = profiles.get(e.target.value); waiting = null; msg = ''; draw(); }
    else if (e.target.type === 'checkbox') { prof.tapJump = e.target.checked; commit(); }
  });
  const lightKey = (code, on) => { for (const a of ACTIONS) if (prof.kb[a.id] === code) box.querySelector(`[data-row="${a.id}"]`)?.classList.toggle('lit', on); };
  function onKey(e) {
    if (e.target.classList?.contains('kc-new')) return;
    e.preventDefault(); e.stopPropagation();
    if (waiting && waiting.kind === 'kb') { if (e.code !== 'Escape') { prof = bindKey(prof, waiting.action, e.code); commit(); } waiting = null; draw(); return; }
    if (e.code === 'Escape') { if (waiting) { waiting = null; draw(); } else close(); return; }
    lightKey(e.code, true);
  }
  function onKeyUp(e) { lightKey(e.code, false); }
  addEventListener('keydown', onKey, true); addEventListener('keyup', onKeyUp, true);
  // コントローラーを毎フレーム読み、押したボタンを光らせる。入力待ちならそのボタンを割り当てる
  function poll() {
    raf = requestAnimationFrame(poll);
    const pads = controls.padList(), all = navigator.getGamepads ? navigator.getGamepads() : [], g = all[pads[Math.min(slot, pads.length - 1)]] || all[pads[0]];
    const now = g ? g.buttons.map(b => b.pressed) : [];
    for (const el of box.querySelectorAll('.gb')) el.classList.toggle('lit', !!now[+el.dataset.b]);
    for (const a of PAD_ACTIONS) if (!waiting) box.querySelector(`[data-row="${a}"]`)?.classList.toggle('litpad', prof.pad[a].some(b => now[b]));
    for (const st of box.querySelectorAll('.stick')) { const i = +st.dataset.s * 2, k = st.querySelector('.knob'), x = g ? g.axes[i] || 0 : 0, y = g ? g.axes[i + 1] || 0 : 0; k.setAttribute('transform', `translate(${x * 12} ${y * 12})`); st.classList.toggle('lit', Math.hypot(x, y) > .5); }
    if (!prevPad) prevPad = now;   // 開いた時に押していたボタンは数えない
    if (!waiting && now[9] && !prevPad[9]) { close(); return; }
    if (waiting && waiting.kind === 'pad') { const b = now.findIndex((p, i) => p && !prevPad[i] && i < 12); if (b >= 0) { prof = bindPad(prof, waiting.action, b); commit(); waiting = null; draw(); } }
    prevPad = now;
  }
  draw(); poll();
  return {close};
}
