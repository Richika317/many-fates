// 更新したあと、古いファイルと新しいファイルが混ざって動かなくなるのを防ぐ。
// プログラムと見た目の設定は、開くたびに「変わっていないか」をサーバーに確かめる（変わっていなければ、手もとの物をそのまま使うので速い）
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || !/(\.(html|js|css|json)|\/)$/.test(u.pathname)) return;
  e.respondWith(fetch(r.url, {cache: 'no-cache', credentials: 'same-origin'}).catch(() => fetch(r)));
});
