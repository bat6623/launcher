// 向下拖曳重新整理（加到主畫面後沒有網址列，靠這個更新）
// 只在主畫面 App 模式啟用；瀏覽器本身已有下拉更新。網址加 ?ptr=1 可在瀏覽器測試。
// 顏色從 <script data-bg data-fg data-accent> 讀。
(function () {
  var me = document.currentScript;
  var standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!standalone && !/[?&]ptr=1/.test(location.search)) return;

  var BG = (me && me.dataset.bg) || '#1c1f24';
  var FG = (me && me.dataset.fg) || '#8b8f96';
  var ACCENT = (me && me.dataset.accent) || '#e8b04a';
  var THRESHOLD = 72; // 拉超過這段距離放手才更新
  var MAX = 120;

  var css = document.createElement('style');
  css.textContent =
    '.ptr{position:fixed;left:50%;top:0;z-index:2147483646;width:40px;height:40px;margin-left:-20px;' +
    'border-radius:50%;background:' + BG + ';color:' + FG + ';display:flex;align-items:center;justify-content:center;' +
    'box-shadow:0 6px 18px rgba(0,0,0,.28);pointer-events:none;opacity:0;' +
    'transform:translateY(calc(env(safe-area-inset-top) - 48px))}' +
    '.ptr.anim{transition:transform .25s cubic-bezier(.2,.8,.2,1),opacity .2s}' +
    '.ptr svg{width:20px;height:20px;transition:color .15s}' +
    '.ptr.ready svg{color:' + ACCENT + '}' +
    '.ptr.busy svg{color:' + ACCENT + ';animation:ptr-spin .8s linear infinite}' +
    '@keyframes ptr-spin{to{transform:rotate(360deg)}}' +
    '@media (prefers-reduced-motion:reduce){.ptr.anim{transition:opacity .2s}.ptr.busy svg{animation:none}}';
  document.head.appendChild(css);

  var el = document.createElement('div');
  el.className = 'ptr';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>';
  var icon;

  var startX = 0, startY = 0, pull = 0, tracking = false, active = false, busy = false;

  function blocked(t) {
    // 彈窗開著、手指在浮層上、或在一個已經往下捲過的區塊裡，就不接手；免得填到一半的資料被重新整理清掉
    if (document.querySelector('[aria-modal="true"], dialog[open]')) return true;
    for (var n = t; n && n !== document.body; n = n.parentElement) {
      if (n.scrollTop > 0) return true;
      if (getComputedStyle(n).position === 'fixed') return true; // 手指在浮層（彈窗）上
    }
    return false;
  }

  function paint() {
    var y = Math.min(pull, MAX);
    var p = Math.min(1, pull / THRESHOLD);
    el.style.transform = 'translateY(calc(env(safe-area-inset-top) - 48px + ' + y + 'px))';
    el.style.opacity = String(Math.min(1, p * 1.4));
    icon.style.transform = 'rotate(' + Math.round(p * 270) + 'deg)';
    el.classList.toggle('ready', pull >= THRESHOLD);
  }

  function reset() {
    el.classList.add('anim');
    el.classList.remove('ready');
    el.style.transform = '';
    el.style.opacity = '0';
    pull = 0;
  }

  function refresh() {
    busy = true;
    el.classList.add('anim', 'busy');
    el.style.transform = 'translateY(calc(env(safe-area-inset-top) + 16px))';
    el.style.opacity = '1';
    icon.style.transform = '';
    setTimeout(function () {
      if (typeof window.__freshReload === 'function') window.__freshReload();
      else location.reload();
    }, 250);
  }

  addEventListener('touchstart', function (e) {
    if (busy || e.touches.length !== 1 || window.scrollY > 0 || blocked(e.target)) { tracking = false; return; }
    if (!el.parentNode) { document.body.appendChild(el); icon = el.firstChild; }
    tracking = true; active = false;
    startX = e.touches[0].clientX; startY = e.touches[0].clientY;
  }, { passive: true });

  addEventListener('touchmove', function (e) {
    if (!tracking) return;
    var dx = e.touches[0].clientX - startX;
    var dy = e.touches[0].clientY - startY;
    if (!active) {
      if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
      // 往上滑或橫向滑，交還給頁面
      if (dy <= 0 || Math.abs(dx) > dy || window.scrollY > 0) { tracking = false; return; }
      active = true;
      el.classList.remove('anim');
    }
    e.preventDefault(); // 擋掉 iOS 的回彈，讓圓圈跟著手指
    pull = Math.max(0, dy * 0.5);
    paint();
  }, { passive: false });

  function end() {
    if (!tracking) return;
    tracking = false;
    if (!active) return;
    active = false;
    if (pull >= THRESHOLD) refresh();
    else reset();
  }
  addEventListener('touchend', end);
  addEventListener('touchcancel', function () { if (tracking && active) reset(); tracking = active = false; });
})();
