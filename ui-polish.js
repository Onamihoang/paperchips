// ui-polish.js — UI Polish: tooltips, keyboard shortcuts, status bar, mobile, favicon
(function () {
  'use strict';

  // ── Style Injection ──────────────────────────────────────────────────
  const css = `
    /* Tooltip */
    #ui-tooltip {
      position: absolute;
      background: #1a1a2e;
      color: #ccc;
      border: 1px solid #333;
      border-radius: 4px;
      padding: 5px 9px;
      font-size: 12px;
      font-family: 'Courier New', monospace;
      z-index: 9999;
      pointer-events: none;
      max-width: 240px;
      line-height: 1.4;
      white-space: nowrap;
      display: none;
    }

    /* Status Bar */
    #ui-status-bar {
      position: fixed;
      bottom: 0;
      left: 0;
      width: 100%;
      height: 30px;
      background: #111;
      border-top: 1px solid #333;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 18px;
      font-family: 'Courier New', monospace;
      font-size: 12px;
      color: #888;
      z-index: 9998;
      padding: 0 12px;
      box-sizing: border-box;
    }
    #ui-status-bar span {
      white-space: nowrap;
    }
    #ui-status-bar .status-label {
      color: #555;
    }
    #ui-status-bar .status-value {
      color: #00ff88;
    }
    #ui-status-bar .status-value.money {
      color: #ff6600;
    }

    /* Keyboard Shortcuts Toggle Button */
    #ui-shortcuts-btn {
      position: fixed;
      top: 8px;
      left: 8px;
      width: 28px;
      height: 28px;
      background: #1a1a2e;
      color: #00ff88;
      border: 1px solid #333;
      border-radius: 50%;
      font-family: 'Courier New', monospace;
      font-size: 16px;
      font-weight: bold;
      cursor: pointer;
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
      padding: 0;
      transition: border-color 0.2s;
    }
    #ui-shortcuts-btn:hover {
      border-color: #00ff88;
    }

    /* Keyboard Shortcuts Overlay */
    #ui-shortcuts-overlay {
      display: none;
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.7);
      z-index: 10001;
      align-items: center;
      justify-content: center;
    }
    #ui-shortcuts-overlay.visible {
      display: flex;
    }
    #ui-shortcuts-panel {
      background: #1a1a2e;
      border: 1px solid #333;
      border-radius: 8px;
      padding: 24px 32px;
      font-family: 'Courier New', monospace;
      color: #ccc;
      min-width: 280px;
      max-width: 360px;
    }
    #ui-shortcuts-panel h3 {
      margin: 0 0 16px 0;
      color: #00ff88;
      font-size: 16px;
      text-align: center;
      border-bottom: 1px solid #333;
      padding-bottom: 10px;
    }
    .shortcut-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 5px 0;
      font-size: 13px;
    }
    .shortcut-row .key {
      display: inline-block;
      background: #0a0a0a;
      border: 1px solid #444;
      border-radius: 3px;
      padding: 2px 8px;
      color: #00ff88;
      font-size: 12px;
      min-width: 24px;
      text-align: center;
    }
    .shortcut-row .desc {
      color: #999;
    }

    /* Mobile Improvements */
    @media (max-width: 600px) {
      button {
        min-height: 44px;
        font-size: 14px !important;
        padding: 8px 12px;
      }

      #ui-status-bar {
        font-size: 10px;
        gap: 8px;
        height: 28px;
        padding: 0 6px;
      }

      #ui-shortcuts-panel {
        margin: 16px;
        padding: 16px 20px;
        min-width: unset;
        max-width: calc(100vw - 32px);
      }

      #ui-tooltip {
        font-size: 11px;
        max-width: 180px;
      }
    }
  `;

  const styleEl = document.createElement('style');
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  // ── Viewport Meta (mobile) ───────────────────────────────────────────
  if (!document.querySelector('meta[name="viewport"]')) {
    const meta = document.createElement('meta');
    meta.name = 'viewport';
    meta.content = 'width=device-width, initial-scale=1.0, user-scalable=no';
    document.head.appendChild(meta);
  }

  // ── Tooltip System ───────────────────────────────────────────────────
  const tooltip = document.createElement('div');
  tooltip.id = 'ui-tooltip';
  document.body.appendChild(tooltip);

  var tooltipMap = {
    'make-paperclip': 'Click to make a paperclip (Space)',
    'buy-wire':       'Buy a spool of wire for production',
    'buy-auto':       'Auto-Clippers make clips automatically',
    'buy-mega':       'Mega-Clippers: 10x faster than Auto-Clippers',
    'buy-marketing':  'Increase public demand for clips',
    'add-proc':       'Processors generate Operations',
    'add-mem':        'Memory increases max Ops and generates Creativity',
    'price-up':       'Adjust clip price. Lower = more demand',
    'price-down':     'Adjust clip price. Lower = more demand'
  };

  function showTooltip(e) {
    var id = this.id;
    var text = tooltipMap[id];
    if (!text) return;
    tooltip.textContent = text;
    tooltip.style.display = 'block';
    positionTooltip(e);
  }

  function moveTooltip(e) {
    if (tooltip.style.display === 'block') {
      positionTooltip(e);
    }
  }

  function hideTooltip() {
    tooltip.style.display = 'none';
  }

  function positionTooltip(e) {
    var x = e.pageX + 8;
    var y = e.pageY + 8;
    var ttWidth = tooltip.offsetWidth;
    var ttHeight = tooltip.offsetHeight;
    var winW = window.innerWidth;
    var winH = window.innerHeight;
    var scrollX = window.scrollX || window.pageXOffset;
    var scrollY = window.scrollY || window.pageYOffset;

    if (x + ttWidth > scrollX + winW - 4) {
      x = e.pageX - ttWidth - 8;
    }
    if (y + ttHeight > scrollY + winH - 4) {
      y = e.pageY - ttHeight - 8;
    }

    tooltip.style.left = x + 'px';
    tooltip.style.top = y + 'px';
  }

  function registerTooltips() {
    var ids = Object.keys(tooltipMap);
    for (var i = 0; i < ids.length; i++) {
      var el = $(ids[i]);
      if (el) {
        el.addEventListener('mouseenter', showTooltip);
        el.addEventListener('mousemove', moveTooltip);
        el.addEventListener('mouseleave', hideTooltip);
      }
    }
  }

  // ── Status Bar ───────────────────────────────────────────────────────
  var statusBar = document.createElement('div');
  statusBar.id = 'ui-status-bar';
  statusBar.innerHTML =
    '<span><span class="status-label">Clips: </span><span class="status-value" id="sb-clips">0</span></span>' +
    '<span><span class="status-label">CPS: </span><span class="status-value" id="sb-cps">0</span></span>' +
    '<span><span class="status-label">Funds: </span><span class="status-value money" id="sb-funds">$0.00</span></span>' +
    '<span><span class="status-label">Wire: </span><span class="status-value" id="sb-wire">0</span></span>' +
    '<span><span class="status-label">Stage: </span><span class="status-value" id="sb-stage">1</span></span>';
  document.body.appendChild(statusBar);

  // Add bottom padding so content isn't hidden behind the status bar
  document.body.style.paddingBottom = '36px';

  function updateStatusBar() {
    var clipsEl = document.getElementById('sb-clips');
    var cpsEl = document.getElementById('sb-cps');
    var fundsEl = document.getElementById('sb-funds');
    var wireEl = document.getElementById('sb-wire');
    var stageEl = document.getElementById('sb-stage');

    if (clipsEl) clipsEl.textContent = formatNum(state.clips);
    if (cpsEl) cpsEl.textContent = formatNum(state.cps || 0);
    if (fundsEl) fundsEl.textContent = formatMoney(state.funds);
    if (wireEl) wireEl.textContent = formatNum(state.wire);
    if (stageEl) stageEl.textContent = state.stage || 1;
  }

  setInterval(updateStatusBar, 500);

  // ── Keyboard Shortcuts Panel ─────────────────────────────────────────
  var shortcutsBtn = document.createElement('button');
  shortcutsBtn.id = 'ui-shortcuts-btn';
  shortcutsBtn.textContent = '?';
  shortcutsBtn.title = 'Keyboard Shortcuts';
  document.body.appendChild(shortcutsBtn);

  var shortcutsOverlay = document.createElement('div');
  shortcutsOverlay.id = 'ui-shortcuts-overlay';

  var shortcuts = [
    { key: 'Space', desc: 'Make Paperclip' },
    { key: 'W',     desc: 'Buy Wire' },
    { key: 'A',     desc: 'Buy Auto-Clipper' },
    { key: 'M',     desc: 'Upgrade Marketing' },
    { key: 'P / +', desc: 'Raise Price' },
    { key: 'D / -', desc: 'Lower Price' },
    { key: 'S',     desc: 'Save Game' },
    { key: 'Esc',   desc: 'Close this panel' }
  ];

  var panelHTML = '<div id="ui-shortcuts-panel"><h3>Keyboard Shortcuts</h3>';
  for (var s = 0; s < shortcuts.length; s++) {
    panelHTML += '<div class="shortcut-row">' +
      '<span class="desc">' + shortcuts[s].desc + '</span>' +
      '<span class="key">' + shortcuts[s].key + '</span>' +
      '</div>';
  }
  panelHTML += '</div>';
  shortcutsOverlay.innerHTML = panelHTML;
  document.body.appendChild(shortcutsOverlay);

  function toggleShortcutsPanel() {
    shortcutsOverlay.classList.toggle('visible');
  }

  shortcutsBtn.addEventListener('click', toggleShortcutsPanel);

  // Close overlay when clicking outside the panel
  shortcutsOverlay.addEventListener('click', function (e) {
    if (e.target === shortcutsOverlay) {
      shortcutsOverlay.classList.remove('visible');
    }
  });

  // ── Keyboard Shortcuts Handler ───────────────────────────────────────
  function isInputFocused() {
    var tag = document.activeElement && document.activeElement.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  function clickBtn(id) {
    var el = $(id);
    if (el) el.click();
  }

  document.addEventListener('keydown', function (e) {
    if (isInputFocused()) return;

    var key = e.key;

    // Escape always closes the shortcuts panel
    if (key === 'Escape') {
      if (shortcutsOverlay.classList.contains('visible')) {
        shortcutsOverlay.classList.remove('visible');
      }
      return;
    }

    // Don't process other shortcuts if overlay is open
    if (shortcutsOverlay.classList.contains('visible')) return;

    switch (key.toLowerCase()) {
      case 'w':
        e.preventDefault();
        clickBtn('buy-wire');
        break;
      case 'a':
        e.preventDefault();
        clickBtn('buy-auto');
        break;
      case 'm':
        e.preventDefault();
        clickBtn('buy-marketing');
        break;
      case 'p':
      case '+':
        e.preventDefault();
        clickBtn('price-up');
        break;
      case 'd':
      case '-':
        e.preventDefault();
        clickBtn('price-down');
        break;
      case 's':
        e.preventDefault();
        var saveBtn = document.getElementById('save-btn') ||
                      document.querySelector('[id*="save"]');
        if (saveBtn) saveBtn.click();
        break;
      default:
        break;
    }
  });

  // ── Favicon ──────────────────────────────────────────────────────────
  function createFavicon() {
    var canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    var ctx = canvas.getContext('2d');

    // Draw a simple paperclip shape in green
    ctx.strokeStyle = '#00ff88';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    // Outer loop of the paperclip
    ctx.moveTo(5, 2);
    ctx.lineTo(11, 2);
    ctx.arcTo(14, 2, 14, 5, 3);
    ctx.lineTo(14, 11);
    ctx.arcTo(14, 14, 11, 14, 3);
    ctx.lineTo(8, 14);
    ctx.arcTo(5, 14, 5, 11, 3);
    ctx.lineTo(5, 6);
    ctx.arcTo(5, 4, 7, 4, 2);
    ctx.lineTo(11, 4);
    ctx.arcTo(12, 4, 12, 5, 1);
    ctx.lineTo(12, 11);
    ctx.arcTo(12, 12, 11, 12, 1);
    ctx.lineTo(8, 12);
    ctx.arcTo(7, 12, 7, 11, 1);
    ctx.lineTo(7, 6);
    ctx.stroke();

    // Set as favicon
    var link = document.querySelector('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.type = 'image/png';
    link.href = canvas.toDataURL('image/png');
  }

  // ── Initialization ───────────────────────────────────────────────────
  function init() {
    registerTooltips();
    createFavicon();
    updateStatusBar();
  }

  // Run init when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
