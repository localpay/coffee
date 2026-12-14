(() => {
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let promptEvent = null, completed = false;
  const update = () => { document.documentElement.classList.toggle('deete-installed', installed() || completed); };
  update();
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptEvent = e; });
  window.addEventListener('appinstalled', () => { completed = true; promptEvent = null; update(); });
  matchMedia('(display-mode: standalone)').addEventListener?.('change', update);
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('/sw.js', {scope:'/'}).catch(e => console.warn('DEETE PWA:', e));
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function help() {
    let dialog = document.getElementById('deete-install-dialog');
    if (!dialog) {
      dialog = document.createElement('dialog'); dialog.id = 'deete-install-dialog';
      dialog.innerHTML = `<form method="dialog"><button class="pwa-close" aria-label="닫기">×</button><img src="/icons/${document.body.dataset.pwaRole === 'barista'?'barista':'deete'}-192.png" alt="" width="64" height="64"><div class="pwa-kicker">DEETE · COFFEE &amp; DAILY</div><h2>디에떼 앱 설치</h2><p>홈 화면에서 바로 실행하세요.</p><ol>${ios?'<li>Safari에서 현재 주소를 여세요.</li><li>공유 버튼을 누르세요.</li><li>홈 화면에 추가 → 추가를 선택하세요.</li>':'<li>Chrome 또는 삼성 인터넷에서 현재 주소를 여세요.</li><li>브라우저 메뉴(⋮ 또는 ☰)를 누르세요.</li><li>앱 설치 또는 홈 화면에 추가를 선택하세요.</li>'}</ol><p class="pwa-note">설치 메뉴가 없으면 이미 설치되어 있거나 현재 브라우저에서 지원하지 않을 수 있습니다. 주문과 실시간 알림은 인터넷 연결이 필요합니다.</p><button class="pwa-done">확인</button></form>`;
      document.body.append(dialog);
    }
    if (!dialog.open) dialog.showModal();
  }
  document.addEventListener('click', async e => {
    if (!e.target.closest('[data-pwa-install]')) return;
    e.preventDefault();
    if (installed() || completed) return;
    if (!promptEvent) { help(); return; }
    const p = promptEvent; promptEvent = null;
    try { await p.prompt(); const result = await p.userChoice; if (result.outcome === 'accepted') { completed = true; update(); } }
    catch (_) { help(); }
  });
})();
