// 진입점: /api/* 는 주문 허브(Durable Object)로, 나머지는 정적 화면(public/)으로 보내요.
export { OrderHub } from './hub.js';

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname.startsWith('/api/')) {
      return env.HUB.get(env.HUB.idFromName('main')).fetch(req); // 주문 허브는 하나만 사용
    }
    if (u.pathname === '/barista') u.pathname = '/barista.html';
    if (u.pathname === '/admin') u.pathname = '/admin.html';
    return env.ASSETS.fetch(new Request(u, req));
  },
};
