// 에떼 사이렌오더 서버 (외부 패키지 없음, Node 18+)
// 실행: node server.js  →  고객 http://localhost:3000  /  바리스타 http://localhost:3000/barista
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 3000;
const PIN = process.env.BARISTA_PIN || '0000'; // 바리스타 화면 PIN (운영 시 반드시 변경)
const PUB = path.join(__dirname, 'public');
const DBF = path.join(__dirname, 'data', 'db.json');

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

let db = { seq: 0, orders: [], soldOut: {}, paused: false };
try { Object.assign(db, JSON.parse(fs.readFileSync(DBF, 'utf8'))); } catch (e) {}
const save = () => { fs.mkdirSync(path.dirname(DBF), { recursive: true }); fs.writeFileSync(DBF, JSON.stringify(db)); };

const clients = new Set();
const push = o => clients.forEach(r => r.write('data: ' + JSON.stringify(o) + '\n\n'));
const cfg = () => ({ type: 'config', soldOut: db.soldOut, paused: db.paused });
const isB = req => req.headers['x-pin'] === PIN;
const send = (res, c, o) => { res.writeHead(c, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
const readBody = req => new Promise(r => { let b = ''; req.on('data', c => b += c); req.on('end', () => { try { r(JSON.parse(b || '{}')); } catch (e) { r({}); } }); });
const setSt = (o, st, by) => { o.st = st; o.hist.push({ st, at: Date.now(), by }); save(); push({ type: 'order', order: o }); };
const EMP = /^\d{6,8}$/;

async function apiRoute(req, res, p, q) {
  const m = req.method;
  if (p === '/api/menu' && m === 'GET') return send(res, 200, { menu: MENU, soldOut: db.soldOut, paused: db.paused });

  // 로그인: 지금은 사번 형식만 확인해요. 운영 시 사내 SSO/인사 DB 조회로 교체하세요.
  if (p === '/api/login' && m === 'POST') {
    const b = await readBody(req);
    return EMP.test(b.empNo || '') ? send(res, 200, { empNo: b.empNo }) : send(res, 400, { error: '사번은 숫자 6~8자리로 입력해 주세요.' });
  }

  if (p === '/api/orders' && m === 'GET') {
    if (q.get('scope') === 'active') {
      if (!isB(req)) return send(res, 401, { error: 'PIN이 올바르지 않아요.' });
      return send(res, 200, db.orders.filter(o => o.st < 5));
    }
    const e = q.get('emp');
    if (!EMP.test(e || '')) return send(res, 400, { error: '사번이 필요해요.' });
    return send(res, 200, db.orders.filter(o => o.emp === e).slice(-20).reverse());
  }

  if (p === '/api/orders' && m === 'POST') {
    const b = await readBody(req);
    if (!EMP.test(b.emp || '')) return send(res, 400, { error: '사번이 올바르지 않아요.' });
    if (db.paused) return send(res, 409, { error: '지금은 주문 접수가 중지되어 있어요.' });
    const items = [];
    for (const i of b.items || []) {
      const mm = MENU.find(x => x.id === i.id);
      if (!mm) return send(res, 400, { error: '없는 메뉴예요.' });
      if (db.soldOut[mm.name]) return send(res, 409, { error: mm.name + '은(는) 품절이에요.' });
      const shot = !!i.shot;
      items.push({ name: mm.name, qty: Math.min(Math.max(+i.qty || 1, 1), 10), shot,
        temp: mm.cat === '디저트' ? '' : (i.temp === 'ICE' ? 'ICE' : 'HOT'), price: mm.price + (shot ? 500 : 0) });
    }
    if (!items.length) return send(res, 400, { error: '장바구니가 비어 있어요.' });
    if (db.orders.length > 2000) db.orders.splice(0, 500);
    const o = { id: ++db.seq, no: String(1000 + db.seq % 9000), emp: b.emp, items,
      total: items.reduce((a, i) => a + i.price * i.qty, 0),
      pickup: /^\d\d:\d\d$/.test(b.pickup) ? b.pickup : 'now', st: 0, at: Date.now(),
      hist: [{ st: 0, at: Date.now(), by: 'customer' }] };
    db.orders.push(o); save(); push({ type: 'order', order: o });
    return send(res, 201, o);
  }

  const mt = p.match(/^\/api\/orders\/(\d+)$/);
  if (mt && m === 'PATCH') {
    const b = await readBody(req), o = db.orders.find(x => x.id == mt[1]);
    if (!o) return send(res, 404, { error: '주문을 찾을 수 없어요.' });
    const to = +b.status;
    if (!(NEXT[o.st] || []).includes(to)) return send(res, 409, { error: '변경할 수 없는 상태예요.' });
    const bar = isB(req);
    if (!bar) { // 고객은 본인 주문의 '접수중 취소', '픽업 대기 수령'만 가능
      const ok = b.emp === o.emp && ((o.st === 0 && to === 6) || (o.st === 4 && to === 5));
      if (!ok) return send(res, 403, { error: '권한이 없어요.' });
    }
    setSt(o, to, bar ? 'barista' : 'customer');
    return send(res, 200, o);
  }

  if ((p === '/api/soldout' || p === '/api/pause') && m === 'POST') {
    if (!isB(req)) return send(res, 401, { error: 'PIN이 올바르지 않아요.' });
    const b = await readBody(req);
    if (p === '/api/pause') db.paused = !!b.paused; else db.soldOut[b.name] = !!b.soldOut;
    save(); push(cfg());
    return send(res, 200, cfg());
  }
  send(res, 404, { error: 'not found' });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  let p = u.pathname;
  if (p === '/api/events') { // 실시간(SSE) 스트림
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('data: ' + JSON.stringify(cfg()) + '\n\n');
    clients.add(res); req.on('close', () => clients.delete(res));
    return;
  }
  if (p.startsWith('/api/')) return apiRoute(req, res, p, u.searchParams).catch(() => send(res, 500, { error: '서버 오류' }));
  if (p === '/') p = '/index.html';
  if (p === '/barista') p = '/barista.html';
  const f = path.join(PUB, path.normalize(p));
  if (!f.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(d);
  });
}).listen(PORT, () => console.log(`에떼 사이렌오더 실행 중\n  고객    : http://localhost:${PORT}\n  바리스타: http://localhost:${PORT}/barista  (PIN ${PIN})`));

setInterval(() => clients.forEach(r => r.write(':\n\n')), 25000); // 연결 유지
setInterval(() => { // 픽업 대기 30분 경과 시 자동 취소
  const now = Date.now();
  db.orders.filter(o => o.st === 4 && now - o.hist[o.hist.length - 1].at > 30 * 60000).forEach(o => setSt(o, 6, 'system'));
}, 60000);
