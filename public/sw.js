// Network-only: no order, employee, PIN, API or personalized page caching.
self.addEventListener('install', event => { event.waitUntil(self.skipWaiting()); });
self.addEventListener('activate', event => { event.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || req.mode !== 'navigate') return;
  event.respondWith(fetch(req).catch(() => new Response(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>디에떼 · 연결 확인</title><body style="background:#09271c;color:#f7e4bf;font:16px system-ui;text-align:center;padding:12vh 24px"><h1>DEETE</h1><h2>인터넷 연결을 확인해 주세요</h2><p>실시간 주문을 위해 인터넷 연결이 필요합니다.</p><button onclick="location.reload()" style="padding:14px 24px;border:0;border-radius:12px;background:#f7e4bf;color:#09271c">다시 연결</button></body></html>`,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
