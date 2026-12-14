// 고객/바리스타/관리자 화면 공통: 상태 이름, API 호출, 실시간 연결, 알림
const ST = ['접수 대기', '주문 접수', '제조 중', '픽업 대기', '수령 완료', '취소'];
const won = n => n.toLocaleString('ko-KR') + '원';
const hm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 선 아이콘 (이모지 대신). svg(이름, 크기, 선 두께)
const ICON = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  heart: '<path d="M20.8 8.6c0 4.3-8.8 9.4-8.8 9.4S3.2 12.9 3.2 8.6a4.6 4.6 0 0 1 8.8-1.9 4.6 4.6 0 0 1 8.8 1.9Z"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M4.5 20v-2a7.5 7.5 0 0 1 15 0v2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8C4 8 5 1 9 3c2 1 3 5 3 5Zm0 0c8 0 7-7 3-5-2 1-3 5-3 5Z"/>',
  cart: '<path d="M2 4h3l2.5 12h11l3-9H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',

  cup: '<path d="M6 8h11l-1.2 11.2A2 2 0 0 1 13.8 21H9.2a2 2 0 0 1-2-1.8z"/><path d="M5 8h13"/><path d="M12 8V3"/>',
  latte: '<path d="M6 8h11l-1.2 11.2A2 2 0 0 1 13.8 21H9.2a2 2 0 0 1-2-1.8z"/><path d="M5 8h13"/><path d="M7.2 13h8.6"/>',
  frappe: '<path d="M6.5 9h10l-1.3 10.2A2 2 0 0 1 13.2 21h-3.4a2 2 0 0 1-2-1.8z"/><path d="M6 9a5.5 4 0 0 1 11 0"/><path d="M13 5l2-3"/>',
  ade: '<path d="M6 5h12l-1.6 14.2A2 2 0 0 1 14.4 21H9.6a2 2 0 0 1-2-1.8z"/><path d="M7 10h10"/><path d="M14 5l2-3"/><circle cx="10" cy="15" r="1"/><circle cx="13.5" cy="13.5" r="1"/>',
  tea: '<path d="M5 9h12v4a6 6 0 0 1-12 0z"/><path d="M17 10h1.5a2 2 0 0 1 0 4H16.6"/><path d="M3 21h16"/><path d="M9 3c0 1.5 1.5 1.5 1.5 3M12.5 3c0 1.5 1.5 1.5 1.5 3"/>',
  bread: '<path d="M4 11a4 4 0 0 1 3-6h10a4 4 0 0 1 3 6v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M9 11v5M15 11v5"/>',
  home: '<path d="M4 11l8-7 8 7v9H4z"/>',
  star: '<path d="M12 4l2.4 5 5.3.6-4 3.6 1.1 5.3L12 15.8 7.2 18.5l1.1-5.3-4-3.6 5.3-.6z"/>',
  receipt: '<path d="M7 3h10v18l-2.5-1.5L12 21l-2.5-1.5L7 21z"/><path d="M10 8h4M10 12h4"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
  card: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/>',
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  logout: '<path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
};
const svg = (n, s = 22, w = 1.6) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n] || ICON.cup}</svg>`;
const CAT = { '커피': ['cup', '#EFE6D6'], '라떼': ['latte', '#F1E9DB'], '프라푸치노': ['frappe', '#E9E4DA'], '에이드·스무디': ['ade', '#F4E2D3'], '차': ['tea', '#E4EAD9'], '베이커리': ['bread', '#F1E4CB'] };
const catIcon = (c, s, w) => svg((CAT[c] || CAT['커피'])[0], s, w);
const catTint = c => (CAT[c] || ['', '#EFE6D6'])[1];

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
// DEETE 알림: 단일 AudioContext를 사용자 제스처에서 활성화하고 재사용합니다.
const ALERTS = {
  accepted: { notes: [659, 784, 988, 784, 988], step: .38, tone: .30, vibrate: [280, 150, 280, 150, 500] },
  pickup: { notes: [784, 988, 1175, 988, 784, 988, 1175, 1319], step: .48, tone: .39, vibrate: [500, 180, 500, 180, 700, 250, 500, 180, 700] },
  newOrder: { notes: [880, 1320, 1047, 0, 880, 1320, 1047, 0, 988, 1480, 1175, 0, 880, 1320, 1568], step: .48, tone: .39, vibrate: [650,180,650,180,650,350,650,180,650,180,850] },
  cancelled: { notes: [784, 587, 440, 587, 440], step: .40, tone: .31, vibrate: [400, 180, 400, 180, 400] }
};
let alertAudio, alertEnd = 0, alertNodes = new Set();
function unlockAlertAudio() {
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return Promise.resolve(false);
    if (!alertAudio || alertAudio.state === 'closed') alertAudio = new C();
    return (alertAudio.state === 'running' ? Promise.resolve() : alertAudio.resume()).then(() => alertAudio.state === 'running').catch(() => false);
  } catch (_) { return Promise.resolve(false); }
}
// 자동재생 제한: 로그인, 탭, 키 입력 등 실제 사용자 조작에서 잠금 해제.
for (const event of ['pointerdown', 'touchend', 'keydown', 'click']) {
  document.addEventListener(event, () => { if (!alertAudio || alertAudio.state !== 'running') void unlockAlertAudio(); }, {capture:true, passive:true});
}
function stopOrderAlert() {
  for (const node of alertNodes) { try { node.stop(); } catch (_) {} }
  alertNodes.clear(); alertEnd = 0;
  try { if (typeof navigator.vibrate === 'function') navigator.vibrate(0); } catch (_) {}
}
function orderAlert(kind, {sound=true, vibration=true, preview=false} = {}) {
  const p = ALERTS[kind] || ALERTS.pickup;
  let vibrating = false, playing = false;
  if (preview) stopOrderAlert();
  if (vibration) { try { if (typeof navigator.vibrate === 'function') vibrating = navigator.vibrate(p.vibrate); } catch (_) {} }
  try {
    const c = alertAudio;
    if (sound && c && c.state === 'running') {
      // 연속 주문은 겹치지 않도록 예약하고, 폭주할 경우 이미 진행 중인 알림으로 알립니다.
      const start = Math.max(c.currentTime + .025, alertEnd);
      if (start - c.currentTime < 8) {
        p.notes.forEach((freq, k) => {
          if (!freq) return;
          const at = start + k * p.step, end = at + p.tone;
          const o = c.createOscillator(), g = c.createGain();
          o.type = 'triangle'; o.frequency.value = freq;
          const level = kind === 'newOrder' ? .48 : .26;
          g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at+.025);
          g.gain.setValueAtTime(level*.73, end-.08); g.gain.linearRampToValueAtTime(0, end);
          o.connect(g); g.connect(c.destination); alertNodes.add(o);
          o.onended = () => { alertNodes.delete(o); o.disconnect(); g.disconnect(); };
          o.start(at); o.stop(end+.01);
        });
        alertEnd = start + p.notes.length * p.step + .12;
        playing = true;
      }
    }
  } catch (_) {}
  return {playing, vibrating};
}
// 브라우저 알림 (탭이 뒤에 있어도 표시. 화면을 완전히 닫으면 오지 않아요)
function notify(title, body) {
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body, tag: title }); } catch (e) {}
}
// 옵션 그룹 ↔ 글자 변환 (관리자 화면에서 사용)
// 예) 사이즈*: R, UP+1300 / 온도*: ICE, HOT / 추가: 샷 추가+500    (* = 필수로 1개 선택)
const optText = gs => (gs || []).map(g => g.name + (g.req ? '*' : '') + ': ' +
  g.choices.map(c => c.n + (c.p ? (c.p > 0 ? '+' : '') + c.p : '')).join(', ')).join(' / ');
function optParse(s) {
  return String(s || '').split('/').map(x => x.trim()).filter(Boolean).map(part => {
    const i = part.indexOf(':'); if (i < 0) throw new Error(`옵션 형식이 올바르지 않아요: "${part}" (예: 온도*: ICE, HOT)`);
    let name = part.slice(0, i).trim(); const req = name.endsWith('*'); if (req) name = name.slice(0, -1).trim();
    const choices = part.slice(i + 1).split(',').map(c => c.trim()).filter(Boolean).map(c => {
      const mm = c.match(/^(.*?)([+-]\d+)?$/); return { n: mm[1].trim(), p: mm[2] ? +mm[2] : 0 }; });
    return { name, req, choices };
  });
}
