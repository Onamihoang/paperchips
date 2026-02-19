/* ============================================================
   PaperChips — Visual Effects Module
   Loaded AFTER the main game script.
   Accesses globals: state, $, addLog
   ============================================================ */

(function () {
  'use strict';

  // ==================== CONFIGURATION ====================

  const COLORS = {
    green:  '#00ff88',
    orange: '#ff6600',
    gold:   '#ffd700',
    red:    '#ff4444',
    blue:   '#0088ff',
    purple: '#aa00ff',
    white:  '#ffffff',
  };

  // ==================== PARTICLE SYSTEM ====================

  /** @type {HTMLCanvasElement} */
  let particleCanvas = null;
  /** @type {CanvasRenderingContext2D} */
  let pCtx = null;
  /** @type {Particle[]} */
  const particles = [];

  class Particle {
    /**
     * @param {number} x
     * @param {number} y
     * @param {string} color
     */
    constructor(x, y, color) {
      this.x = x;
      this.y = y;
      this.vx = (Math.random() - 0.5) * 3;
      this.vy = -(Math.random() * 3 + 1);       // drift upward
      this.life = 1.0;                            // 1 = full, 0 = dead
      this.decay = 0.015 + Math.random() * 0.015; // how fast it fades
      this.color = color;
      this.size = 2 + Math.random() * 3;
    }

    update() {
      this.x += this.vx;
      this.y += this.vy;
      this.vy -= 0.02;  // gentle upward acceleration
      this.life -= this.decay;
    }

    draw(ctx) {
      if (this.life <= 0) return;
      ctx.globalAlpha = this.life;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
    }

    get dead() {
      return this.life <= 0;
    }
  }

  /**
   * Spawn particles at a given screen coordinate.
   * @param {number} x
   * @param {number} y
   * @param {number} count
   * @param {string} color
   */
  function spawnParticles(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      particles.push(new Particle(x, y, color));
    }
  }

  /** Particle render loop — independent requestAnimationFrame */
  function particleLoop() {
    if (!pCtx) { requestAnimationFrame(particleLoop); return; }

    pCtx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.update();
      if (p.dead) {
        particles.splice(i, 1);
      } else {
        p.draw(pCtx);
      }
    }
    pCtx.globalAlpha = 1;

    requestAnimationFrame(particleLoop);
  }

  function createParticleCanvas() {
    particleCanvas = document.createElement('canvas');
    particleCanvas.id = 'particle-canvas';
    document.body.prepend(particleCanvas);
    pCtx = particleCanvas.getContext('2d');

    function resize() {
      particleCanvas.width = window.innerWidth;
      particleCanvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);
  }

  // ==================== FLOATING TEXT ====================

  /**
   * Show floating text that drifts upward and fades out.
   * @param {string} text
   * @param {number} x      Screen X
   * @param {number} y      Screen Y
   * @param {string} [color]
   */
  function showFloatingText(text, x, y, color) {
    color = color || COLORS.green;
    const el = document.createElement('div');
    el.className = 'float-text';
    el.textContent = text;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.color = color;
    document.body.appendChild(el);

    // Remove after animation ends
    el.addEventListener('animationend', () => el.remove());
    // Safety fallback
    setTimeout(() => { if (el.parentNode) el.remove(); }, 1500);
  }

  // ==================== SCREEN SHAKE ====================

  /**
   * Shake the game container.
   * @param {'light'|'heavy'} intensity
   * @param {number} [duration]  Duration in ms (defaults based on intensity)
   */
  function screenShake(intensity, duration) {
    const container = $('game-container');
    if (!container) return;

    const cls = intensity === 'heavy' ? 'shake-heavy' : 'shake-light';
    duration = duration || (intensity === 'heavy' ? 600 : 400);

    container.classList.remove('shake-light', 'shake-heavy');
    // Force reflow to restart animation
    void container.offsetWidth;
    container.classList.add(cls);

    setTimeout(() => container.classList.remove(cls), duration);
  }

  // ==================== NUMBER BUMP ANIMATION ====================

  /**
   * Briefly add .num-bump class to an element.
   * @param {string} elementId
   */
  function numBump(elementId) {
    const el = $(elementId);
    if (!el) return;
    el.classList.remove('num-bump');
    void el.offsetWidth;
    el.classList.add('num-bump');
    setTimeout(() => el.classList.remove('num-bump'), 350);
  }

  // Track previous values for change detection
  let prevValues = {};

  function detectNumberChanges() {
    const watched = {
      'trust': state.trust,
      'processors': state.processors,
      'memory': state.memory,
      'auto-count': state.autoClippers,
      'mega-count': state.megaClippers,
      'marketing-level': state.marketingLevel,
    };

    for (const [id, val] of Object.entries(watched)) {
      if (prevValues[id] !== undefined && prevValues[id] !== val) {
        numBump(id);
      }
      prevValues[id] = val;
    }

    // Also watch total clips for big jumps (thousands)
    const clipK = Math.floor(state.totalClips / 1000);
    if (prevValues._clipK !== undefined && prevValues._clipK !== clipK) {
      numBump('paperclip-count');
    }
    prevValues._clipK = clipK;
  }

  // ==================== BACKGROUND AMBIENCE ====================

  let matrixCanvas = null;
  let mCtx = null;
  let matrixActive = false;
  let matrixColumns = [];

  function initMatrixBackground() {
    matrixCanvas = document.createElement('canvas');
    matrixCanvas.id = 'matrix-canvas';
    document.body.prepend(matrixCanvas);
    mCtx = matrixCanvas.getContext('2d');

    function resize() {
      matrixCanvas.width = window.innerWidth;
      matrixCanvas.height = window.innerHeight;
      // Reinitialize columns on resize
      const colWidth = 18;
      const cols = Math.floor(matrixCanvas.width / colWidth);
      matrixColumns = [];
      for (let i = 0; i < cols; i++) {
        matrixColumns.push({
          x: i * colWidth,
          y: Math.random() * matrixCanvas.height,
          speed: 0.5 + Math.random() * 1.5,
          chars: '01|/-\\[]{}()PAPERCLIPpaperclip'.split(''),
        });
      }
    }
    resize();
    window.addEventListener('resize', resize);
  }

  function matrixFrame() {
    if (!matrixActive || !mCtx) return;

    // Semi-transparent black overlay for trail effect
    mCtx.fillStyle = 'rgba(10, 10, 10, 0.08)';
    mCtx.fillRect(0, 0, matrixCanvas.width, matrixCanvas.height);

    mCtx.font = '14px Courier New';
    mCtx.fillStyle = COLORS.green;

    for (const col of matrixColumns) {
      const ch = col.chars[Math.floor(Math.random() * col.chars.length)];
      mCtx.globalAlpha = 0.3 + Math.random() * 0.4;
      mCtx.fillText(ch, col.x, col.y);
      col.y += col.speed;
      if (col.y > matrixCanvas.height) {
        col.y = -20;
        col.speed = 0.5 + Math.random() * 1.5;
      }
    }
    mCtx.globalAlpha = 1;
  }

  /** Slowly cycle body background based on clip count */
  function updateAmbientBackground() {
    const clips = state.totalClips;

    // Cycle dark shades very subtly
    const cycle = (Math.sin(Date.now() / 8000) + 1) / 2; // 0..1 over ~8 seconds
    let r = 10, g = 10, b = 10;

    if (clips > 1000) {
      // Slight green tint
      g = 10 + Math.floor(cycle * 5);
    }
    if (clips > 5000) {
      // Slightly more colour
      g = 10 + Math.floor(cycle * 8);
      b = 10 + Math.floor(cycle * 3);
    }
    if (clips > 10000) {
      // Activate matrix rain
      if (!matrixActive) {
        matrixActive = true;
      }
      g = 12 + Math.floor(cycle * 10);
    }

    document.body.style.background = `rgb(${r}, ${g}, ${b})`;
  }

  // ==================== ACHIEVEMENT TOAST ====================

  /** Active toast count for stacking */
  let activeToasts = 0;

  /**
   * Show a toast notification that slides in from the right.
   * @param {string} title
   * @param {string} description
   */
  function showToast(title, description) {
    const toast = document.createElement('div');
    toast.className = 'toast';

    const toastIndex = activeToasts;
    toast.style.top = (20 + toastIndex * 70) + 'px';
    activeToasts++;

    toast.innerHTML =
      '<div class="toast-title">' + escapeHtml(title) + '</div>' +
      '<div class="toast-desc">' + escapeHtml(description) + '</div>';

    document.body.appendChild(toast);

    // After 3 seconds, slide out
    setTimeout(() => {
      toast.classList.add('toast-exit');
      toast.addEventListener('animationend', () => {
        toast.remove();
        activeToasts = Math.max(0, activeToasts - 1);
      });
      // Fallback removal
      setTimeout(() => {
        if (toast.parentNode) {
          toast.remove();
          activeToasts = Math.max(0, activeToasts - 1);
        }
      }, 500);
    }, 3000);
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ==================== STAGE TRANSITIONS ====================

  let lastStage = 1;

  function checkStageTransition() {
    if (state.stage !== lastStage) {
      const container = $('game-container');
      const body = document.body;

      // Remove previous stage classes
      body.classList.remove('stage-1', 'stage-2', 'stage-3');
      body.classList.add('stage-' + state.stage);

      // Flash overlay
      const flash = document.createElement('div');
      flash.className = 'stage-flash-overlay';
      if (state.stage === 2) {
        flash.style.background = 'radial-gradient(circle, rgba(0,136,255,0.4) 0%, transparent 70%)';
      } else if (state.stage === 3) {
        flash.style.background = 'radial-gradient(circle, rgba(170,0,255,0.4) 0%, transparent 70%)';
      } else {
        flash.style.background = 'radial-gradient(circle, rgba(0,255,136,0.4) 0%, transparent 70%)';
      }
      document.body.appendChild(flash);
      flash.addEventListener('animationend', () => flash.remove());

      // Stage entering animation on the banner
      const banner = $('stage-banner');
      if (banner) {
        banner.classList.add('stage-entering');
        setTimeout(() => banner.classList.remove('stage-entering'), 1000);
      }

      // Heavy screen shake
      screenShake('heavy');

      // Spawn lots of particles from center
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      const stageColor = state.stage === 2 ? COLORS.blue : state.stage === 3 ? COLORS.purple : COLORS.green;
      spawnParticles(cx, cy, 50, stageColor);

      // Toast
      showToast('Stage ' + state.stage, 'A new era of paperclip production begins!');

      lastStage = state.stage;
    }
  }

  // ==================== HOOK INTO GAME EVENTS ====================

  /**
   * Wrap a function to add effects before/after it runs.
   * @param {object} context  The object containing the function (window for globals)
   * @param {string} fnName   The function name
   * @param {Function} before Called before original (receives same args)
   * @param {Function} after  Called after original (receives same args + return value)
   */
  function hookFunction(fnName, before, after) {
    const original = window[fnName];
    if (typeof original !== 'function') return;
    window[fnName] = function () {
      if (before) before.apply(this, arguments);
      const result = original.apply(this, arguments);
      if (after) after.apply(this, [result, ...arguments]);
      return result;
    };
  }

  function hookMakeClip() {
    const btn = $('make-paperclip');
    if (!btn) return;

    btn.addEventListener('click', function (e) {
      // Spawn 5-8 green particles from the button location
      const rect = btn.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const count = 5 + Math.floor(Math.random() * 4); // 5-8
      spawnParticles(cx, cy, count, COLORS.green);

      // Floating "+N" text
      const clipsMade = typeof clipPerClick !== 'undefined' ? clipPerClick : 1;
      showFloatingText('+' + clipsMade, cx + (Math.random() - 0.5) * 30, cy - 20, COLORS.green);
    });
  }

  function hookPurchases() {
    const purchaseButtons = [
      { id: 'buy-wire',       label: 'Wire',           costFn: () => state.wireCost },
      { id: 'buy-auto',       label: 'Auto-Clipper',   costFn: () => state.autoCost },
      { id: 'buy-mega',       label: 'Mega-Clipper',   costFn: () => state.megaCost },
      { id: 'buy-marketing',  label: 'Marketing',      costFn: () => state.marketingCost },
    ];

    purchaseButtons.forEach(({ id, label, costFn }) => {
      const btn = $(id);
      if (!btn) return;

      btn.addEventListener('click', function () {
        const rect = btn.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top;

        // Spawn 3 orange particles
        spawnParticles(cx, cy, 3, COLORS.orange);

        // Floating cost text
        const cost = costFn();
        showFloatingText('-$' + cost, cx, cy - 10, COLORS.red);
      });
    });
  }

  function hookUpgradePurchases() {
    // Use MutationObserver to hook into dynamically created upgrade items
    const upgradesList = $('upgrades-list');
    if (!upgradesList) return;

    const observer = new MutationObserver(() => {
      const items = upgradesList.querySelectorAll('.upgrade-item:not([data-fx-hooked])');
      items.forEach(item => {
        item.setAttribute('data-fx-hooked', '1');
        item.addEventListener('click', function () {
          const rect = item.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top;

          // Spawn orange particles
          spawnParticles(cx, cy, 5, COLORS.gold);

          // Get project name for toast
          const nameEl = item.querySelector('.name');
          const descEl = item.querySelector('.desc');
          if (nameEl) {
            showToast('Project Complete', nameEl.textContent + (descEl ? ' — ' + descEl.textContent : ''));
          }
        });
      });
    });

    observer.observe(upgradesList, { childList: true });
  }

  function hookMilestones() {
    // Wrap addLog to detect milestone messages
    const originalAddLog = window.addLog;
    window.addLog = function (msg, type) {
      originalAddLog.call(this, msg, type);

      if (type === 'milestone') {
        // Light screen shake on milestone
        screenShake('light');

        // Spawn 30 gold particles from center of viewport
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 3;
        spawnParticles(cx, cy, 30, COLORS.gold);

        // Show toast
        showToast('Milestone!', msg);

        // Number bump on clip counter
        numBump('paperclip-count');
      }
    };
  }

  function hookTrustButtons() {
    ['add-proc', 'add-mem'].forEach(id => {
      const btn = $(id);
      if (!btn) return;
      btn.addEventListener('click', () => {
        const rect = btn.getBoundingClientRect();
        spawnParticles(rect.left + rect.width / 2, rect.top, 3, COLORS.orange);
      });
    });
  }

  // ==================== AFFORDABLE UPGRADE HIGHLIGHT ====================

  function updateAffordableUpgrades() {
    const upgradesList = $('upgrades-list');
    if (!upgradesList) return;

    const items = upgradesList.querySelectorAll('.upgrade-item');
    items.forEach(item => {
      // Check if the upgrade item is NOT dimmed (i.e., the inline opacity is not 0.5)
      const isAffordable = item.style.opacity !== '0.5';
      item.classList.toggle('affordable', isAffordable);
    });
  }

  // ==================== EFFECTS LOOP (separate from game loop) ====================

  function effectsLoop() {
    detectNumberChanges();
    updateAmbientBackground();
    checkStageTransition();
    updateAffordableUpgrades();
    matrixFrame();

    // Run at ~20 fps to be lightweight
    setTimeout(effectsLoop, 50);
  }

  // ==================== KEYBOARD SHORTCUT PARTICLES ====================

  function hookKeyboardMakeClip() {
    document.addEventListener('keydown', function (e) {
      if (e.code === 'Space' && e.target === document.body) {
        const btn = $('make-paperclip');
        if (!btn) return;
        const rect = btn.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const count = 5 + Math.floor(Math.random() * 4);
        spawnParticles(cx, cy, count, COLORS.green);

        const clipsMade = typeof clipPerClick !== 'undefined' ? clipPerClick : 1;
        showFloatingText('+' + clipsMade, cx + (Math.random() - 0.5) * 30, cy - 20, COLORS.green);
      }
    });
  }

  // ==================== INITIALIZATION ====================

  function initEffects() {
    // Create particle canvas
    createParticleCanvas();

    // Create matrix background canvas (hidden until >10K clips)
    initMatrixBackground();

    // Start the particle render loop
    requestAnimationFrame(particleLoop);

    // Hook into game elements
    hookMakeClip();
    hookPurchases();
    hookUpgradePurchases();
    hookMilestones();
    hookTrustButtons();
    hookKeyboardMakeClip();

    // Start the effects monitoring loop
    effectsLoop();

    // Initial stage class
    document.body.classList.add('stage-' + (state.stage || 1));

    console.log('[PaperChips FX] Visual effects module initialized.');
  }

  // ==================== AUTO-INIT ====================

  // Wait for DOM to be ready (it should already be since this loads after the game script)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initEffects);
  } else {
    initEffects();
  }

  // Expose key functions globally for external use
  window.spawnParticles = spawnParticles;
  window.showFloatingText = showFloatingText;
  window.screenShake = screenShake;
  window.showToast = showToast;
  window.numBump = numBump;

})();
