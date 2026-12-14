// 주문 허브: 메뉴, 주문 저장, 고객/바리스타/관리자 화면 실시간 전달 (WebSocket Hibernation)
import { DurableObject } from 'cloudflare:workers';
import { DEFAULT_MENU } from './menu.js';
import { DEFAULT_BRAND, cleanBrand } from './brand.js';

// 주문 상태: 0 접수 대기 → 1 접수 → 2 제조 중 → 3 픽업 대기 → 4 수령 완료 / 5 취소
// (예전 버전의 '제조 완료'와 '픽업 대기'를 하나로 합쳤어요. 제조가 끝나면 바로 픽업 호출돼요.)
const NEXT = { 0: [1, 5], 1: [2, 5], 2: [3], 3: [4, 5] };
const DONE = 4, CANCEL = 5, READY = 3;
const PHONE = /^010\d{8}$/;
const normalizePhone = v => String(v ?? '').trim().replace(/[\s-]/g, '');
const EMP = /^\d{6,8}$/;
const NOSHOW_MIN = 30;       // 픽업 대기 후 이 시간이 지나면 미수령 취소
const KEEP_ORDERS = 1000;    // 보관할 최근 주문 수
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜
const str = (v, n) => String(v ?? '').trim().slice(0, n);

export class OrderHub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = { ver: 2, seq: 0, day: '', daySeq: 0, orders: [], soldOut: {}, paused: false, perCup: 1.5, favs: {} };
    this.menu = [];
    this.brand = structuredClone(DEFAULT_BRAND);
    ctx.blockConcurrencyWhile(async () => {
      const d = await ctx.storage.get('db');
      if (d) Object.assign(this.db, d);
      if (!d || d.ver !== 2) this.migrate();
      this.menu = (await ctx.storage.get('menu')) || structuredClone(DEFAULT_MENU);
      this.brand = (await ctx.storage.get('brand')) || structuredClone(DEFAULT_BRAND);
    });
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  // 예전 버전(상태 7개, 메뉴 이름 기준 품절) 데이터를 새 구조로 바꿔요
  migrate() {
    const map = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 3, 5: 4, 6: 5 };
    for (const o of this.db.orders) {
      o.st = map[o.st] ?? o.st;
      for (const h of o.hist || []) h.st = map[h.st] ?? h.st;
      for (const i of o.items || []) if (!i.opts) i.opts = [i.temp, i.shot ? '샷 추가' : ''].filter(Boolean);
    }
    this.db.soldOut = {};
    this.db.ver = 2;
  }

  // 대기 시간: 아직 픽업 대기 전인 잔 수 × 한 잔당 분
  wait() {
    const cups = this.db.orders.filter(o => o.st < READY).reduce((a, o) => a + o.items.reduce((b, i) => b + i.qty, 0), 0);
    return { cups, minutes: Math.max(3, Math.round(cups * this.db.perCup)) };
  }
  cfg() { return { type: 'config', soldOut: this.db.soldOut, paused: this.db.paused, wait: this.wait() }; }
  isB(req) { return !!this.env.BARISTA_PIN && req.headers.get('x-pin') === this.env.BARISTA_PIN; }
  isAdmin(req) { // ADMIN_PIN이 없으면 바리스타 PIN으로 관리자 화면도 열려요
    const pin = this.env.ADMIN_PIN || this.env.BARISTA_PIN;
    return !!pin && req.headers.get('x-pin') === pin;
  }
  push(o) { const m = JSON.stringify(o); for (const ws of this.ctx.getWebSockets()) { try { ws.send(m); } catch (e) {} } }
  async save() {
    const d = this.db;
    if (d.orders.length > KEEP_ORDERS) {
      const removed = d.orders.splice(0, d.orders.length - KEEP_ORDERS);
      await this.ctx.storage.delete(removed.map(o => 'order-contact:' + o.id));
    }
    await this.ctx.storage.put('db', d);
  }
  async setSt(o, st, by) {
    o.st = st; o.hist.push({ st, at: Date.now(), by });
    await this.save();
    if (st >= DONE) await this.ctx.storage.delete('order-contact:' + o.id);
    this.push({ type: 'order', order: o }); this.push(this.cfg());
    if (st === READY && !(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 60000);
  }
  // 픽업 대기 30분 경과 시 미수령 취소 (1분마다 확인)
  async alarm() {
    const now = Date.now();
    for (const o of this.db.orders.filter(x => x.st === READY)) {
      if (now - o.hist[o.hist.length - 1].at > NOSHOW_MIN * 60000) await this.setSt(o, CANCEL, 'system');
    }
    if (this.db.orders.some(x => x.st === READY)) await this.ctx.storage.setAlarm(Date.now() + 60000);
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

  // 주문 항목 검증과 가격 계산. 가격은 항상 서버 메뉴 기준이에요.
  item(i) {
    const mm = this.menu.find(x => x.id === +i.id);
    if (!mm || !mm.on) throw new Error('지금은 팔지 않는 메뉴예요.');
    if (this.db.soldOut[mm.id]) throw new Error(mm.name + '은(는) 품절이에요.');
    const pick = i.opts && typeof i.opts === 'object' ? i.opts : {};
    let price = mm.price; const opts = [];
    for (const g of mm.opts) {
      const sel = [].concat(pick[g.name] || []).map(String);
      const ch = g.choices.filter(c => sel.includes(c.n));
      if (g.req && ch.length !== 1) throw new Error(`${mm.name}의 ${g.name}을(를) 골라 주세요.`);
      for (const c of ch) { price += c.p; opts.push(c.n); }
    }
    return { mid: mm.id, name: mm.name, opts, sel: pick, qty: Math.min(Math.max(+i.qty || 1, 1), 20), price };
  }

  async route(req, p, q) {
    const m = req.method, db = this.db;
    const body = async () => { try { return await req.json(); } catch (e) { return {}; } };

    if (p === '/api/menu' && m === 'GET') return json({ menu: this.menu, brand: this.brand, ...this.cfg() });

    const imageMatch = p.match(/^\/api\/brand-image\/([a-f0-9-]{36})$/);
    if (imageMatch && m === 'GET') {
      const data = await this.ctx.storage.get('brand-image:' + imageMatch[1]);
      if (!data) return new Response('Not found', {status:404});
      return new Response(Uint8Array.from(atob(data), c => c.charCodeAt(0)), {headers:{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}});
    }

    // 로그인: 사번 형식(숫자 6~8자리)만 확인해요.
    if (p === '/api/login' && m === 'POST') {
      const b = await body();
      if (!EMP.test(b.empNo || '')) return json({error:'사번은 숫자 6~8자리로 입력해 주세요.'},400);
      const phone = normalizePhone(b.phone);
      if (!PHONE.test(phone)) return json({error:'휴대전화번호는 010으로 시작하는 11자리로 입력해 주세요.'},400);
      if (b.contactConsent !== true) return json({error:'연락처 수집·이용 안내를 확인해 주세요.'},400);
      return json({empNo:b.empNo, phone});
    }

    if (p === '/api/orders' && m === 'GET') {
      if (q.get('scope') === 'active') {
        if (!this.isB(req)) return json({ error: 'PIN이 올바르지 않아요.' }, 401);
        return json(db.orders.filter(o => o.st < DONE));
      }
      const e = q.get('emp');
      if (!EMP.test(e || '')) return json({ error: '사번이 필요해요.' }, 400);
      return json(db.orders.filter(o => o.emp === e).slice(-30).reverse());
    }

    if (p === '/api/orders' && m === 'POST') {
      const b = await body();
      if (!EMP.test(b.emp || '')) return json({ error: '사번이 올바르지 않아요.' }, 400);
      const phone = normalizePhone(b.phone);
      if (!PHONE.test(phone) || b.contactConsent !== true) return json({error:'휴대전화번호 등록이 필요해요. 다시 로그인해 주세요.'},400);
      if (db.paused) return json({ error: '지금은 주문 접수가 중지되어 있어요.' }, 409);
      let items;
      try { items = (b.items || []).slice(0, 30).map(i => this.item(i)); } catch (e) { return json({ error: e.message }, 409); }
      if (!items.length) return json({ error: '장바구니가 비어 있어요.' }, 400);
      const d = today();
      if (db.day !== d) { db.day = d; db.daySeq = 0; }
      const now = Date.now();
      const o = { id: ++db.seq, no: 'A-' + String(++db.daySeq).padStart(3, '0'), emp: b.emp, items,
        total: items.reduce((a, i) => a + i.price * i.qty, 0), memo: str(b.memo, 60),
        pickup: /^\d\d:\d\d$/.test(b.pickup) ? b.pickup : 'now', st: 0, at: now,
        hist: [{ st: 0, at: now, by: 'customer' }] };
      await this.ctx.storage.put('order-contact:' + o.id, phone);
      db.orders.push(o);
      await this.save(); this.push({ type: 'order', order: o }); this.push(this.cfg());
      return json(o, 201);
    }

    const contact = p.match(/^\/api\/orders\/(\d+)\/contact$/);
    if (contact && m === 'GET') {
      const reply = (data,status=200) => new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private'}});
      if (!this.isB(req)) return reply({error:'바리스타 인증이 필요해요.'},401);
      const o = db.orders.find(x => x.id === +contact[1]);
      if (!o) return reply({error:'주문을 찾을 수 없어요.'},404);
      const at = o.hist?.[o.hist.length-1]?.at;
      if (o.st !== READY || !Number.isFinite(at) || Date.now()-at < 180000) return reply({error:'제조 완료 후 3분이 지난 미수령 주문만 확인할 수 있어요.'},403);
      const phone = await this.ctx.storage.get('order-contact:' + o.id);
      if (o.st !== READY) return reply({error:'이미 수령 또는 취소 처리된 주문이에요.'},403);
      if (!PHONE.test(phone || '')) return reply({error:'등록된 연락처가 없는 이전 주문이에요.'},404);
      return reply({phone});
    }

    const mt = p.match(/^\/api\/orders\/(\d+)$/);
    if (mt && m === 'PATCH') {
      const b = await body(), o = db.orders.find(x => x.id == mt[1]);
      if (!o) return json({ error: '주문을 찾을 수 없어요.' }, 404);
      const to = +b.status;
      if (!(NEXT[o.st] || []).includes(to)) return json({ error: '변경할 수 없는 상태예요.' }, 409);
      const bar = this.isB(req);
      if (!bar) { // 고객은 본인 주문의 '접수 대기 취소', '픽업 대기 수령'만 가능
        const ok = b.emp === o.emp && ((o.st === 0 && to === CANCEL) || (o.st === READY && to === DONE));
        if (!ok) return json({ error: '권한이 없어요.' }, 403);
      }
      await this.setSt(o, to, bar ? 'barista' : 'customer');
      return json(o);
    }

    // 나만의 메뉴: 사번별 최대 10개
    if (p === '/api/favs') {
      const e = m === 'GET' ? q.get('emp') : (await req.clone().json().catch(() => ({}))).emp;
      if (!EMP.test(e || '')) return json({ error: '사번이 필요해요.' }, 400);
      const list = db.favs[e] || (db.favs[e] = []);
      if (m === 'GET') return json(list);
      const b = await body();
      if (m === 'POST') {
        let it; try { it = this.item({ ...b.item, qty: 1 }); } catch (x) { return json({ error: x.message }, 409); }
        if (list.length >= 10) return json({ error: '나만의 메뉴는 10개까지 저장할 수 있어요.' }, 409);
        list.push({ mid: it.mid, name: it.name, opts: it.opts, sel: it.sel, nick: str(b.nick, 20) });
      } else if (m === 'DELETE') list.splice(+b.idx, 1);
      await this.save();
      return json(list);
    }

    if ((p === '/api/soldout' || p === '/api/pause') && m === 'POST') {
      if (!this.isB(req)) return json({ error: 'PIN이 올바르지 않아요.' }, 401);
      const b = await body();
      if (p === '/api/pause') db.paused = !!b.paused;
      else if (b.soldOut) db.soldOut[+b.id] = true; else delete db.soldOut[+b.id];
      await this.save(); this.push(this.cfg());
      return json(this.cfg());
    }

    // ---- 관리자 ----
    if (p.startsWith('/api/admin/')) {
      if (!this.isAdmin(req)) return json({ error: 'PIN이 올바르지 않아요.' }, 401);
      if (p === '/api/admin/brand' && m === 'GET') return json(this.brand);
      if (p === '/api/admin/brand' && m === 'PUT') {
        let brand; try { brand = cleanBrand(await body(), this.menu); } catch(e) { return json({error:e.message},400); }
        await this.ctx.storage.put('brand',brand); this.brand=brand; this.push({type:'brand'}); return json(brand);
      }
      if (p === '/api/admin/brand-image' && m === 'POST') {
        if (+req.headers.get('content-length') > 700000) return json({error:'이미지 용량이 너무 커요.'},413);
        const b=await body(), data=b.data;
        if(typeof data!=='string'||data.length>600000||!/^\/9j\/[A-Za-z0-9+/=]+$/.test(data)) return json({error:'JPEG 이미지 450KB 이하만 업로드할 수 있어요.'},400);
        try { const v=atob(data); if(v.length<4||v.charCodeAt(0)!==255||v.charCodeAt(1)!==216||v.charCodeAt(v.length-2)!==255||v.charCodeAt(v.length-1)!==217) throw Error(); } catch(e) { return json({error:'올바른 JPEG가 아니에요.'},400); }
        const id=crypto.randomUUID(); await this.ctx.storage.put('brand-image:'+id,data);
        return json({url:'/api/brand-image/'+id},201);
      }
      if (p === '/api/admin/menu' && m === 'PUT') {
        const b = await body();
        let menu; try { menu = this.cleanMenu(b.menu); } catch (e) { return json({ error: e.message }, 400); }
        this.menu = menu; await this.ctx.storage.put('menu', menu);
        this.push({ type: 'menu' });
        return json({ menu });
      }
      if (p === '/api/admin/menu/reset' && m === 'POST') {
        this.menu = structuredClone(DEFAULT_MENU); await this.ctx.storage.put('menu', this.menu);
        this.push({ type: 'menu' });
        return json({ menu: this.menu });
      }
      if (p === '/api/admin/settings' && m === 'POST') {
        const b = await body(), v = +b.perCup;
        if (!(v >= 0.5 && v <= 10)) return json({ error: '한 잔당 제조 시간은 0.5~10분으로 입력해 주세요.' }, 400);
        db.perCup = v; await this.save(); this.push(this.cfg());
        return json({ perCup: v });
      }
      if (p === '/api/admin/stats' && m === 'GET') return json(this.stats(q.get('day') || today()));
    }
    return json({ error: 'not found' }, 404);
  }

  cleanMenu(list) {
    if (!Array.isArray(list) || !list.length || list.length > 300) throw new Error('메뉴 목록이 올바르지 않아요.');
    let max = Math.max(0, ...this.menu.map(x => x.id), ...list.map(x => +x.id || 0));
    const seen = new Set();
    return list.map(x => {
      const name = str(x.name, 30), cat = str(x.cat, 20), price = Math.round(+x.price);
      if (!name || !cat) throw new Error('메뉴 이름과 분류를 모두 입력해 주세요.');
      if (!(price >= 0 && price <= 1e6)) throw new Error(`${name}의 가격이 올바르지 않아요.`);
      let id = +x.id > 0 ? +x.id : ++max;
      if (seen.has(id)) id = ++max; seen.add(id);
      const opts = (Array.isArray(x.opts) ? x.opts : []).slice(0, 8).map(g => ({
        name: str(g.name, 20) || '옵션', req: !!g.req,
        choices: (Array.isArray(g.choices) ? g.choices : []).slice(0, 12)
          .map(c => ({ n: str(c.n, 20), p: Math.round(+c.p || 0) })).filter(c => c.n),
      })).filter(g => g.choices.length);
      return { id, cat, name, price, opts, on: x.on !== false };
    });
  }

  // 하루 요약: 주문 수, 수령 완료 금액(현장 결제 기준), 시간대별 주문, 인기 메뉴
  stats(day) {
    const os = this.db.orders.filter(o => new Date(o.at + 9 * 3600e3).toISOString().slice(0, 10) === day);
    const done = os.filter(o => o.st === DONE), hours = {}, top = {};
    for (const o of os) { const h = new Date(o.at + 9 * 3600e3).getUTCHours(); hours[h] = (hours[h] || 0) + 1; }
    for (const o of done) for (const i of o.items) top[i.name] = (top[i.name] || 0) + i.qty;
    return { day, orders: os.length, done: done.length, cancel: os.filter(o => o.st === CANCEL).length,
      sales: done.reduce((a, o) => a + o.total, 0), hours,
      top: Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 10), perCup: this.db.perCup };
  }
}
