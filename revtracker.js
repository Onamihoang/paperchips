// ==================== REVTRACKER.JS ====================
// Revenue Tracker panel with real-time sparkline graphs for PaperChips game.
// Loaded AFTER the main game script. Accesses globals:
//   state, $, addLog, formatNum, formatMoney, upgrades

(function () {
  'use strict';

  // ==================== CONSTANTS ====================

  var SAMPLE_INTERVAL = 2000;    // 2 seconds between samples
  var MAX_DATA_POINTS = 60;      // 60 samples = 2 minutes of history
  var CANVAS_WIDTH = 200;
  var CANVAS_HEIGHT = 40;
  var COLOR_GREEN = '#00ff88';
  var COLOR_ORANGE = '#ff6600';
  var COLOR_GRID = 'rgba(255,255,255,0.06)';
  var COLOR_BG = '#0a0a0a';

  // ==================== TRACKER STATE ====================

  var trackerUnlocked = false;
  var revHistory = [];            // revenue/sec data points
  var cpsHistory = [];            // clips/sec data points
  var lastRevenue = 0;            // revenue snapshot from previous tick
  var lastRevPerSec = 0;          // computed revenue/second
  var panelEl = null;
  var revenueCanvas = null;
  var cpsCanvas = null;
  var intervalId = null;

  // ==================== PROJECT DEFINITION ====================

  upgrades.push({
    id: 'rt1',
    name: 'RevTracker',
    desc: 'Unlock Revenue Tracker: real-time revenue and production graphs',
    opsCost: 500,
    creativityCost: 0,
    moneyCost: 0,
    req: function () {
      return state.totalClips >= 500;
    },
    effect: function () {
      trackerUnlocked = true;
      createPanel();
      startTracking();
      addLog('Revenue Tracker online. Real-time analytics enabled.', 'milestone');
    },
  });

  // ==================== PANEL CREATION ====================

  function createPanel() {
    // Find the middle column (second child of .columns)
    var columns = document.querySelector('.columns');
    if (!columns) return;
    var middleCol = columns.children[1];
    if (!middleCol) return;

    // Find the Business panel (first .panel in middle column) to insert after it
    var businessPanel = middleCol.querySelector('.panel');

    panelEl = document.createElement('div');
    panelEl.className = 'panel';
    panelEl.id = 'revtracker-panel';
    panelEl.style.marginTop = '16px';

    panelEl.innerHTML =
      '<h2>Revenue Tracker</h2>' +

      '<div class="stat-row">' +
        '<span class="stat-label">Revenue/sec</span>' +
        '<span class="stat-value" id="rt-rev-sec">$0.00</span>' +
      '</div>' +

      '<div class="stat-row">' +
        '<span class="stat-label">Clips/sec</span>' +
        '<span class="stat-value" id="rt-cps">0</span>' +
      '</div>' +

      '<div class="stat-row">' +
        '<span class="stat-label">Profit Margin</span>' +
        '<span class="stat-value" id="rt-margin">--</span>' +
      '</div>' +

      '<div class="stat-row">' +
        '<span class="stat-label">Net Worth</span>' +
        '<span class="stat-value" id="rt-networth">$0.00</span>' +
      '</div>' +

      '<div class="separator"></div>' +

      '<div style="margin-bottom:6px;font-size:0.75em;color:#888">Revenue/sec</div>' +
      '<canvas id="rt-rev-canvas" width="' + CANVAS_WIDTH + '" height="' + CANVAS_HEIGHT + '" ' +
        'style="display:block;width:100%;height:40px;border:1px solid #2a2a2a;border-radius:4px;background:' + COLOR_BG + '"></canvas>' +

      '<div style="margin-top:8px;margin-bottom:6px;font-size:0.75em;color:#888">Clips/sec</div>' +
      '<canvas id="rt-cps-canvas" width="' + CANVAS_WIDTH + '" height="' + CANVAS_HEIGHT + '" ' +
        'style="display:block;width:100%;height:40px;border:1px solid #2a2a2a;border-radius:4px;background:' + COLOR_BG + '"></canvas>';

    // Insert after the Business panel
    if (businessPanel && businessPanel.nextSibling) {
      middleCol.insertBefore(panelEl, businessPanel.nextSibling);
    } else {
      middleCol.appendChild(panelEl);
    }

    revenueCanvas = $('rt-rev-canvas');
    cpsCanvas = $('rt-cps-canvas');
  }

  // ==================== SPARKLINE DRAWING ====================

  function drawSparkline(canvas, data, lineColor) {
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var w = canvas.width;
    var h = canvas.height;

    // Clear
    ctx.clearRect(0, 0, w, h);

    if (data.length < 2) return;

    // Determine Y scale
    var minVal = Infinity;
    var maxVal = -Infinity;
    for (var i = 0; i < data.length; i++) {
      if (data[i] < minVal) minVal = data[i];
      if (data[i] > maxVal) maxVal = data[i];
    }

    // Pad range so lines do not sit on edges
    if (maxVal === minVal) {
      maxVal = minVal + 1;
    }
    var range = maxVal - minVal;
    var padding = range * 0.1;
    minVal -= padding;
    maxVal += padding;
    range = maxVal - minVal;

    // Draw faint grid lines (3 horizontal lines)
    ctx.strokeStyle = COLOR_GRID;
    ctx.lineWidth = 1;
    for (var g = 1; g <= 3; g++) {
      var gy = Math.round(h * g / 4) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // Draw data line
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();

    var stepX = w / (MAX_DATA_POINTS - 1);

    // Offset so most recent data aligns to right edge
    var startIndex = MAX_DATA_POINTS - data.length;

    for (var j = 0; j < data.length; j++) {
      var x = (startIndex + j) * stepX;
      var y = h - ((data[j] - minVal) / range) * h;
      if (j === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }

  // ==================== DATA SAMPLING & DISPLAY UPDATE ====================

  function sampleAndUpdate() {
    if (!trackerUnlocked) return;

    // Compute revenue/sec from delta over last interval (2 seconds)
    var revDelta = state.revenue - lastRevenue;
    lastRevPerSec = revDelta / (SAMPLE_INTERVAL / 1000);
    lastRevenue = state.revenue;

    // Current clips/sec (all sources combined)
    var currentCps = state.cps;

    // Push data into history arrays
    revHistory.push(lastRevPerSec);
    cpsHistory.push(currentCps);

    // Trim to max data points
    if (revHistory.length > MAX_DATA_POINTS) revHistory.shift();
    if (cpsHistory.length > MAX_DATA_POINTS) cpsHistory.shift();

    // Wire cost/sec estimate: clips/sec * (wireCost / 1000) since each spool is 1000 inches, 1 clip ~ 1 inch
    var wireCostPerSec = currentCps * (state.wireCost / 1000);

    // Profit margin
    var marginStr = '--';
    if (lastRevPerSec > 0) {
      var marginPct = ((lastRevPerSec - wireCostPerSec) / lastRevPerSec) * 100;
      marginStr = marginPct.toFixed(1) + '%';
      var marginEl = $('rt-margin');
      if (marginEl) {
        marginEl.style.color = marginPct >= 0 ? COLOR_GREEN : '#ff4444';
      }
    } else if (wireCostPerSec > 0) {
      marginStr = '-100%';
      var marginEl2 = $('rt-margin');
      if (marginEl2) marginEl2.style.color = '#ff4444';
    }

    // Net worth: funds + portfolio + unsold * price
    var netWorth = state.funds + (state.portfolio || 0) + state.unsold * state.price;

    // Update display elements
    var revSecEl = $('rt-rev-sec');
    if (revSecEl) revSecEl.textContent = '$' + formatMoney(lastRevPerSec);

    var cpsEl = $('rt-cps');
    if (cpsEl) cpsEl.textContent = formatNum(Math.round(currentCps * 10) / 10);

    var marginDisplay = $('rt-margin');
    if (marginDisplay) marginDisplay.textContent = marginStr;

    var nwEl = $('rt-networth');
    if (nwEl) nwEl.textContent = '$' + formatMoney(netWorth);

    // Draw sparklines
    drawSparkline(revenueCanvas, revHistory, COLOR_GREEN);
    drawSparkline(cpsCanvas, cpsHistory, COLOR_ORANGE);
  }

  // ==================== START TRACKING ====================

  function startTracking() {
    // Snapshot current revenue so first delta is accurate
    lastRevenue = state.revenue;

    intervalId = setInterval(sampleAndUpdate, SAMPLE_INTERVAL);
  }

  // ==================== SAVE/LOAD SUPPORT ====================
  // If the upgrade was already purchased on load, re-init the panel

  function checkRestoredState() {
    if (state.purchasedUpgrades && state.purchasedUpgrades.has('rt1') && !trackerUnlocked) {
      trackerUnlocked = true;
      createPanel();
      startTracking();
    }
  }

  // Poll briefly for restored state (save module may load later)
  var restoreCheck = setInterval(function () {
    checkRestoredState();
    if (trackerUnlocked) clearInterval(restoreCheck);
  }, 500);

  // Stop checking after 10 seconds to avoid permanent polling
  setTimeout(function () {
    clearInterval(restoreCheck);
  }, 10000);

  // ==================== INITIALIZATION ====================

  console.log('[PaperChips] Revenue Tracker module initialized.');

})();
