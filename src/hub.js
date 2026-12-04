// 주문 허브: 주문 저장 + 고객/바리스타 화면에 실시간 전달 (WebSocket Hibernation)
import { DurableObject } from 'cloudflare:workers';

const MENU = [
  { id: 1, name: '아메리카노', price: 3000, cat: '커피', e: '☕' },
  { id: 2, name: '카페라떼', price: 3800, cat: '커피', e: '🥛' },
  { id: 3, name: '바닐라라떼', price: 4300, cat: '커피', e: '🍨' },
  { id: 4, name: '콜드브루', price: 4000, cat: '커피', e: '🧊' },
  { id: 5, name: '초코라떼', price: 4300, cat: '논커피', e: '🍫' },
  { id: 6, name: '딸기우유', price: 4500, cat: '논커피', e: '🍓' },
  { id: 7, name: '캐모마일', price: 3500, cat: '티', e: '🌼' },
  { id: 8, name: '유자차', price: 3800, cat: '티', e: '🍊' },
  { id: 9, name: '크로플', price: 4500, cat: '디저트', e: '🧇' },
  { id: 10, name: '쿠키', price: 2500, cat: '디저트', e: '🍪' },
];
// 주문 상태: 0 주문 접수중 → 1 주문 접수 → 2 제조 중 → 3 제조 완료 → 4 픽업 대기 → 5 수령 완료 / 6 취소
const NEXT = { 0: [1, 6], 1: [2, 6], 2: [3], 3: [4], 4: [5] };
const EMP = /^\d{6,8}$/;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

export class OrderHub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = { seq: 0, orders: [], soldOut: {}, paused: false };
    ctx.blockConcurrencyWhile(async () => {
      const d = await ctx.storage.get('db');
      if (d) Object.assign(this.db, d);
    });
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  cfg() { return { type: 'config', soldOut: this.db.soldOut, paused: this.db.paused }; }
  isB(req) { return !!this.env.BARISTA_PIN && req.headers.get('x-pin') === this.env.BARISTA_PIN; }
  push(o) { const m = JSON.stringify(o); for (const ws of this.ctx.getWebSockets()) { try { ws.send(m); } catch (e) {} } }
  async save() {
    const d = this.db;
    if (d.orders.length > 500) d.orders.splice(0, d.orders.length - 500); // 오래된 주문 정리
    await this.ctx.storage.put('db', d);
  }
  async setSt(o, st, by) {
    o.st = st; o.hist.push({ st, at: Date.now(), by });
    await this.save(); this.push({ type: 'order', order: o });
    if (st === 4 && !(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 60000);
  }
  // 픽업 대기 30분 경과 시 자동 취소 (1분마다 확인)
  async alarm() {
    const now = Date.now();
    for (const o of this.db.orders.filter(x => x.st === 4)) {
      if (now - o.hist[o.hist.length - 1].at > 30 * 60000) await this.setSt(o, 6, 'system');
    }
    if (this.db.orders.some(x => x.st === 4)) await this.ctx.storage.setAlarm(Date.now() + 60000);
  }

  async fetch(req) {
    const u = new URL(req.url), p = u.pathname;
    if (p === '/api/events') { // 실시간 연결(WebSocket)
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket 연결이 필요해요.', { status: 426 });
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server);
      server.send(JSON.stringify(this.cfg()));
      return new Response(null, { status: 101, webSocket: client });
    }
    return this.route(req, p, u.searchParams);
  }
  webSocketMessage() {} // 'ping' 은 자동 응답돼요
  webSocketClose(ws, code) { try { ws.close(code); } catch (e) {} }

  async route(req, p, q) {
    const m = req.method, db = this.db;
    const body = async () => { try { return await req.json(); } catch (e) { return {}; } };
    if (p === '/api/menu' && m === 'GET') return json({ menu: MENU, soldOut: db.soldOut, paused: db.paused });

    // 로그인: 지금은 사번 형식만 확인해요. 운영 시 Cloudflare Access 로그인 정보나 인사 DB 조회로 교체하세요.
    if (p === '/api/login' && m === 'POST') {
      const b = await body();
      return EMP.test(b.empNo || '') ? json({ empNo: b.empNo }) : json({ error: '사번은 숫자 6~8자리로 입력해 주세요.' }, 400);
    }

    if (p === '/api/orders' && m === 'GET') {
      if (q.get('scope') === 'active') {
        if (!this.isB(req)) return json({ error: 'PIN이 올바르지 않아요.' }, 401);
        return json(db.orders.filter(o => o.st < 5));
      }
      const e = q.get('emp');
      if (!EMP.test(e || '')) return json({ error: '사번이 필요해요.' }, 400);
      return json(db.orders.filter(o => o.emp === e).slice(-20).reverse());
    }

    if (p === '/api/orders' && m === 'POST') {
      const b = await body();
      if (!EMP.test(b.emp || '')) return json({ error: '사번이 올바르지 않아요.' }, 400);
      if (db.paused) return json({ error: '지금은 주문 접수가 중지되어 있어요.' }, 409);
      const items = [];
      for (const i of b.items || []) {
        const mm = MENU.find(x => x.id === i.id);
        if (!mm) return json({ error: '없는 메뉴예요.' }, 400);
        if (db.soldOut[mm.name]) return json({ error: mm.name + '은(는) 품절이에요.' }, 409);
        const shot = !!i.shot;
        items.push({ name: mm.name, qty: Math.min(Math.max(+i.qty || 1, 1), 10), shot,
          temp: mm.cat === '디저트' ? '' : (i.temp === 'ICE' ? 'ICE' : 'HOT'), price: mm.price + (shot ? 500 : 0) });
      }
      if (!items.length) return json({ error: '장바구니가 비어 있어요.' }, 400);
      const o = { id: ++db.seq, no: String(1000 + db.seq % 9000), emp: b.emp, items,
        total: items.reduce((a, i) => a + i.price * i.qty, 0),
        pickup: /^\d\d:\d\d$/.test(b.pickup) ? b.pickup : 'now', st: 0, at: Date.now(),
        hist: [{ st: 0, at: Date.now(), by: 'customer' }] };
      db.orders.push(o);
      await this.save(); this.push({ type: 'order', order: o });
      return json(o, 201);
    }

    const mt = p.match(/^\/api\/orders\/(\d+)$/);
    if (mt && m === 'PATCH') {
      const b = await body(), o = db.orders.find(x => x.id == mt[1]);
      if (!o) return json({ error: '주문을 찾을 수 없어요.' }, 404);
      const to = +b.status;
      if (!(NEXT[o.st] || []).includes(to)) return json({ error: '변경할 수 없는 상태예요.' }, 409);
      const bar = this.isB(req);
      if (!bar) { // 고객은 본인 주문의 '접수중 취소', '픽업 대기 수령'만 가능
        const ok = b.emp === o.emp && ((o.st === 0 && to === 6) || (o.st === 4 && to === 5));
        if (!ok) return json({ error: '권한이 없어요.' }, 403);
      }
      await this.setSt(o, to, bar ? 'barista' : 'customer');
      return json(o);
    }

    if ((p === '/api/soldout' || p === '/api/pause') && m === 'POST') {
      if (!this.isB(req)) return json({ error: 'PIN이 올바르지 않아요.' }, 401);
      const b = await body();
      if (p === '/api/pause') db.paused = !!b.paused; else db.soldOut[b.name] = !!b.soldOut;
      await this.save(); this.push(this.cfg());
      return json(this.cfg());
    }
    return json({ error: 'not found' }, 404);
  }
}
