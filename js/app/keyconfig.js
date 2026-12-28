// キーコンフィグの画面。名前ごとに設定を作り、コントローラーの絵で配置を確かめられる。押したボタンは絵の上で光る
import {ACTIONS, PAD_ACTIONS, DEFAULT_NAME, defaultProfile, bindKey, bindPad, keyLabel, padLabel, actionLabel} from './profiles.js';

// コントローラーの絵（このゲーム用に描いた一般的な形）。番号はブラウザの標準配置
const BTN = {0: [470, 196], 1: [506, 160], 2: [434, 160], 3: [470, 124], 12: [226, 176], 13: [226, 232], 14: [198, 204], 15: [254, 204]};
const SHORT = {attack: '攻撃', special: '必殺', jump: '跳', shield: '盾', grab: '掴'};
function padSvg() {
  const face = i => `<g class="gb" data-b="${i}"><circle cx="${BTN[i][0]}" cy="${BTN[i][1]}" r="19"/><text x="${BTN[i][0]}" y="${BTN[i][1] + 5}"></text></g>`;
  const dp = i => `<g class="gb dp" data-b="${i}"><rect x="${BTN[i][0] - 13}" y="${BTN[i][1] - 13}" width="26" height="26" rx="5"/></g>`;
  return `<svg viewBox="0 0 640 330" class="pad" aria-label="コントローラー">
    <g class="gb sh" data-b="6"><rect x="96" y="6" width="120" height="26" rx="10"/><text x="156" y="25"></text></g>
    <g class="gb sh" data-b="7"><rect x="424" y="6" width="120" height="26" rx="10"/><text x="484" y="25"></text></g>
    <g class="gb sh" data-b="4"><rect x="84" y="38" width="150" height="24" rx="11"/><text x="159" y="56"></text></g>
    <g class="gb sh" data-b="5"><rect x="406" y="38" width="150" height="24" rx="11"/><text x="481" y="56"></text></g>
    <path class="body" d="M150 62h340c62 0 98 44 112 118 12 62 14 110-22 132-34 20-70-18-104-70-12-18-26-26-46-26H210c-20 0-34 8-46 26-34 52-70 90-104 70-36-22-34-70-22-132C52 106 88 62 150 62z"/>
    <g class="stick" data-s="0"><circle cx="150" cy="140" r="34"/><circle class="knob" cx="150" cy="140" r="22"/><text x="150" y="196">移動</text></g>
    <g class="stick" data-s="1"><circle cx="396" cy="224" r="34"/><circle class="knob" cx="396" cy="224" r="22"/><text x="396" y="280">スマッシュ</text></g>
    ${[12, 13, 14, 15].map(dp).join('')}<text class="cap" x="226" y="268">移動</text>
    ${[0, 1, 2, 3].map(face).join('')}
    <g class="gb sm" data-b="8"><rect x="276" y="128" width="30" height="14" rx="7"/></g><g class="gb sm" data-b="9"><rect x="334" y="128" width="30" height="14" rx="7"/></g>
  </svg>`;
}

export function openKeyConfig({root, profiles, controls, slot, onClose}) {
  let prof = profiles.get(profiles.selected(slot)), waiting = null, msg = '', raf = 0, prevPad = [];
  const box = document.createElement('div'); box.className = 'kc'; root.append(box);
  controls.capture = true;
  const locked = () => prof.name === DEFAULT_NAME;
  function draw() {
    const names = profiles.names(), cell = (kind, a, text) => `<button class="bind ${waiting && waiting.kind === kind && waiting.action === a ? 'wait' : ''}" data-kind="${kind}" data-a="${a}" ${locked() ? 'disabled' : ''}>${waiting && waiting.kind === kind && waiting.action === a ? '入力待ち…' : text}</button>`;
    box.innerHTML = `<div class="kc-in">
      <h2>キーコンフィグ <small>${slot + 1}P</small></h2>
      <div class="kc-top"><label>名前</label><select class="kc-sel">${names.map(n => `<option ${n === prof.name ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <input class="kc-new" maxlength="12" placeholder="新しい名前"><button data-do="new">この名前で作る</button>
        <button data-do="del" ${locked() ? 'disabled' : ''}>消す</button></div>
      <p class="kc-msg">${msg || (locked() ? '「標準」は変更できません。名前を入れて「この名前で作る」を押すと、自分用の設定を作れます。' : '変えたい操作の枠を押してから、キーかコントローラーのボタンを押してください。')}</p>
      <div class="kc-body">
        <div class="kc-pad">${padSvg()}<p>押したボタンが光ります。</p>
          <label class="kc-tap"><input type="checkbox" ${prof.tapJump ? 'checked' : ''} ${locked() ? 'disabled' : ''}> スティックを上にはじいてジャンプ</label></div>
        <table class="kc-table"><tr><th>操作</th><th>キーボード</th><th>コントローラー</th></tr>
          ${ACTIONS.map(a => `<tr data-row="${a.id}"><td>${a.label}</td><td>${cell('kb', a.id, keyLabel(prof.kb[a.id]))}</td><td>${PAD_ACTIONS.includes(a.id) ? cell('pad', a.id, prof.pad[a.id].map(padLabel).join('・') || '—') : `<span class="fix">${a.id.startsWith('c') ? '右スティック' : '左スティック・十字'}</span>`}</td></tr>`).join('')}
        </table></div>
      <div class="kc-foot"><button data-do="reset" ${locked() ? 'disabled' : ''}>初期設定に戻す</button><button data-do="close" class="main">決定して戻る</button></div></div>`;
    // 絵の各ボタンに、割り当てた操作を書く
    for (const g of box.querySelectorAll('.gb')) { const b = +g.dataset.b, a = PAD_ACTIONS.find(x => prof.pad[x].includes(b)), t = g.querySelector('text'); if (t) t.textContent = a ? SHORT[a] : ''; g.classList.toggle('used', !!a); }
  }
  function commit() { if (!locked()) { const r = profiles.save(prof); if (!r.ok) msg = r.error; } }
  function close() { cancelAnimationFrame(raf); removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKeyUp, true); controls.capture = false; controls.down.clear(); box.remove(); profiles.select(slot, prof.name); onClose(); }
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; msg = '';
    if (b.dataset.kind) { waiting = waiting && waiting.kind === b.dataset.kind && waiting.action === b.dataset.a ? null : {kind: b.dataset.kind, action: b.dataset.a}; draw(); return; }
    const act = b.dataset.do; waiting = null;
    if (act === 'new') { const name = box.querySelector('.kc-new').value.trim(), n = {...prof, name}; const r = profiles.names().includes(name) ? {ok: false, error: 'その名前はもうあります。'} : profiles.save(n); if (r.ok) prof = profiles.get(name); else msg = r.error; }
    else if (act === 'del') { profiles.remove(prof.name); prof = profiles.get(DEFAULT_NAME); }
    else if (act === 'reset') { prof = defaultProfile(prof.name); commit(); }
    else if (act === 'close') { close(); return; }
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
    if (waiting && waiting.kind === 'pad') { const b = now.findIndex((p, i) => p && !prevPad[i] && i < 12); if (b >= 0) { prof = bindPad(prof, waiting.action, b); commit(); waiting = null; draw(); } }
    prevPad = now;
  }
  draw(); poll();
  return {close};
}
