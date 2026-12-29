// 曲: 「ローグ・アセント：メニー・フェイツ」から持ってきたもの。場面ごとの割り当てと、音量の保存
export const SONGS = {tenshi: '堕天使長との決戦', raiju: '雷獣討伐曲', nushi: '迷宮の主', maou: '魔王の影'};
const BY_STAGE = {altar: ['tenshi', 'raiju'], summit: ['nushi', 'maou']}, KEY = 'manyfates.volume';
export function createMusic(au, store) {
  const turn = {}; try { const v = JSON.parse(store.getItem(KEY) || 'null'); if (v) for (const k of ['bgm', 'sfx']) if (v[k] >= 0 && v[k] <= 1) au.vol[k] = v[k]; else au.vol.bgm = .5; else au.vol.bgm = .5; } catch { au.vol.bgm = .5; }
  return {
    menu(screen) { au.bgm(screen === 'title' || screen === 'home' ? 'title' : 'select'); },
    // 同じステージで続けて遊ぶと、2 曲が交互に流れる
    battle(stage) { const L = BY_STAGE[stage]; turn[stage] = turn[stage] === undefined ? 0 : (turn[stage] + 1) % L.length; const n = L[turn[stage]]; au.bgm(n); return SONGS[n]; },
    win() { au.bgm('victory'); }, stop(s = 1) { au.stopBgm(s); },
    set(k, v) { au.vol[k] = Math.max(0, Math.min(1, v)); au.setVol(); try { store.setItem(KEY, JSON.stringify(au.vol)); } catch { /* 保存できない環境でも音量は変わる */ } }, get(k) { return au.vol[k]; },
  };
}
