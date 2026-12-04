// 고객/바리스타 화면 공통: 상태 이름, API 호출, 실시간 연결
const ST = ['주문 접수중', '주문 접수', '제조 중', '제조 완료', '픽업 대기', '수령 완료', '취소'];
const won = n => n.toLocaleString('ko-KR') + '원';
const hm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const $ = s => document.querySelector(s);
document.documentElement.dataset.bsTheme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

async function api(path, opt = {}) {
  const r = await fetch('/api' + path, { method: opt.method || 'GET',
    headers: { 'Content-Type': 'application/json', ...(opt.headers || {}) },
    body: opt.body ? JSON.stringify(opt.body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || '요청에 실패했어요.');
  return j;
}
// 실시간 연결(WebSocket). 끊기면 자동으로 다시 연결하고, 연결될 때마다 onOpen으로 최신 데이터를 받아요.
function live(onMsg, onOpen) {
  let ws, t;
  const conn = () => {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/events');
    ws.onopen = () => { onOpen && onOpen(); clearInterval(t); t = setInterval(() => ws.readyState === 1 && ws.send('ping'), 25000); };
    ws.onmessage = e => { if (e.data !== 'pong') onMsg(JSON.parse(e.data)); };
    ws.onclose = () => { clearInterval(t); setTimeout(conn, 2000); };
  };
  conn();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) onOpen && onOpen(); }); // 화면 복귀 시 새로고침
}
function beep() {
  try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain();
    o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.value = .08; o.start(); o.stop(c.currentTime + .18); } catch (e) {}
}
