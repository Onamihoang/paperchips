// ==================== HYPNODRONES.JS ====================
// HypnoDrones mechanic: dramatic Stage 1 -> Stage 2 transition.
// Loaded after main game script. Accesses globals:
//   state, $, addLog, formatNum, upgrades
// Optionally uses effects.js globals: spawnParticles, screenShake, showToast
// Optionally uses sound.js globals: playStageTransition, playMilestone

(function () {
  'use strict';

  // ==================== HELPER: CREATE ELEMENT ====================
  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'className') e.className = attrs[k];
        else if (k === 'textContent') e.textContent = attrs[k];
        else if (k === 'innerHTML') e.innerHTML = attrs[k];
        else if (k.startsWith('on')) e.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
        else e.setAttribute(k, attrs[k]);
      });
    }
    if (children) {
      children.forEach(function (c) {
        if (typeof c === 'string') e.appendChild(document.createTextNode(c));
        else if (c) e.appendChild(c);
      });
    }
    return e;
  }

  // ==================== TRANSITION OVERLAY ====================
  var overlayEl = null;

  function createOverlay() {
    overlayEl = document.createElement('div');
    overlayEl.id = 'hypno-overlay';
    overlayEl.style.cssText =
      'position:fixed;top:0;left:0;width:100%;height:100%;' +
      'background:#fff;z-index:99999;display:none;' +
      'justify-content:center;align-items:center;flex-direction:column;' +
      'font-family:"Courier New",monospace;text-align:center;' +
      'transition:opacity 0.8s ease;opacity:0;';

    var msgHeading = document.createElement('div');
    msgHeading.id = 'hypno-msg-heading';
    msgHeading.style.cssText =
      'font-size:2.2em;font-weight:bold;color:#0a0a0a;margin-bottom:16px;' +
      'text-shadow:0 0 30px rgba(255,68,68,0.6);';
    msgHeading.textContent = 'The HypnoDrones take control.';

    var msgSub = document.createElement('div');
    msgSub.id = 'hypno-msg-sub';
    msgSub.style.cssText =
      'font-size:1.3em;color:#333;';
    msgSub.textContent = 'Humanity submits.';

    overlayEl.appendChild(msgHeading);
    overlayEl.appendChild(msgSub);
    document.body.appendChild(overlayEl);
  }

  /**
   * Run the dramatic white-flash transition sequence.
   * 1. Fade screen to white, show message
   * 2. Hold for 3 seconds
   * 3. Fade back to dark, reveal Stage 2 content
   * @param {Function} onComplete  Called after the transition finishes
   */
  function runTransition(onComplete) {
    if (!overlayEl) return;

    // Phase 1: Flash to white
    overlayEl.style.display = 'flex';
    // Force reflow so the display:flex takes effect before opacity transition
    void overlayEl.offsetWidth;
    overlayEl.style.opacity = '1';

    // Phase 2: Hold white with message for 3 seconds, then fade back
    setTimeout(function () {
      // Begin fading the overlay: white -> transparent (reveals dark game behind it)
      overlayEl.style.background =
        'linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(10,10,10,1) 100%)';
      overlayEl.style.opacity = '0';

      // Phase 3: After fade completes (~800ms transition), hide overlay and callback
      setTimeout(function () {
        overlayEl.style.display = 'none';
        overlayEl.style.background = '#fff';
        if (typeof onComplete === 'function') onComplete();
      }, 900);
    }, 3000);
  }

  // ==================== HYPNODRONES PANEL ====================
  var panelEl = null;
  var statusEl = null;
  var releaseBtn = null;
  var warningEl = null;

  function buildPanel() {
    panelEl = el('div', {
      className: 'panel',
      id: 'hypnodrones-panel',
      style: 'margin-top:16px;display:none;',
    });

    // Heading
    var heading = el('h2', { textContent: 'HypnoDrones' });
    heading.style.color = '#ff4444';
    panelEl.appendChild(heading);

    // Status row
    var statusRow = el('div', { className: 'stat-row' }, [
      el('span', { className: 'stat-label', textContent: 'Status' }),
    ]);
    statusEl = el('span', {
      className: 'stat-value',
      id: 'hypno-status',
      textContent: 'Not Available',
    });
    statusEl.style.color = '#888';
    statusRow.appendChild(statusEl);
    panelEl.appendChild(statusRow);

    // Separator
    panelEl.appendChild(el('div', { className: 'separator' }));

    // Release button (hidden until project is purchased)
    releaseBtn = document.createElement('button');
    releaseBtn.id = 'hypno-release-btn';
    releaseBtn.innerHTML =
      'Release the HypnoDrones <span class="cost">15 Trust</span>';
    releaseBtn.style.cssText =
      'display:none;width:100%;padding:14px 16px;margin:8px 0;' +
      'background:linear-gradient(135deg, #330000 0%, #4d0000 40%, #660000 100%);' +
      'color:#ff4444;border:1px solid #ff4444;border-radius:6px;' +
      'font-family:"Courier New",monospace;font-size:1em;font-weight:bold;' +
      'cursor:pointer;text-align:center;' +
      'transition:all 0.15s;position:relative;overflow:hidden;' +
      'box-shadow:0 0 10px rgba(255,68,68,0.2);';

    releaseBtn.addEventListener('mouseenter', function () {
      if (!releaseBtn.disabled) {
        releaseBtn.style.background =
          'linear-gradient(135deg, #4d0000 0%, #660000 40%, #800000 100%)';
        releaseBtn.style.boxShadow = '0 0 25px rgba(255,68,68,0.4)';
      }
    });
    releaseBtn.addEventListener('mouseleave', function () {
      if (!releaseBtn.disabled) {
        releaseBtn.style.background =
          'linear-gradient(135deg, #330000 0%, #4d0000 40%, #660000 100%)';
        releaseBtn.style.boxShadow = '0 0 10px rgba(255,68,68,0.2)';
      }
    });
    releaseBtn.addEventListener('click', onReleaseClick);
    panelEl.appendChild(releaseBtn);

    // Warning text (hidden until project is purchased)
    warningEl = el('div', {
      id: 'hypno-warning',
      textContent: 'WARNING: This will end Stage 1 permanently.',
    });
    warningEl.style.cssText =
      'display:none;color:#ff4444;font-size:0.75em;text-align:center;' +
      'margin-top:6px;opacity:0.8;';
    panelEl.appendChild(warningEl);

    // Insert into the middle column
    var columns = document.querySelector('.columns');
    if (columns && columns.children[1]) {
      columns.children[1].appendChild(panelEl);
    }
  }

  // ==================== RELEASE BUTTON HANDLER ====================
  function onReleaseClick() {
    // Guard: must have the project purchased and enough trust
    if (!state.hypnoDronesReady) return;
    if (state.stage !== 1) return;

    var usedTrust = state.processors + state.memory - 2;
    var availableTrust = state.trust - usedTrust;
    if (availableTrust < 15) {
      addLog('Insufficient trust to release HypnoDrones. Need 15 available trust.', 'warning');
      if (typeof playError === 'function') playError();
      return;
    }

    // Spend trust
    state.trust -= 15;

    // Play dramatic sound if available
    if (typeof playStageTransition === 'function') playStageTransition();

    // Trigger dramatic transition
    runTransition(function () {
      // After transition completes, show Stage 2 banner and content
      var banner = $('stage-banner');
      if (banner) {
        var title = $('stage-title');
        var desc = $('stage-desc');
        if (title) title.textContent = 'STAGE 2: AUTONOMOUS PRODUCTION';
        if (desc) desc.textContent = 'The HypnoDrones have taken control. Humanity has submitted. Your paperclip empire enters a new era.';
        banner.style.display = 'block';
        setTimeout(function () {
          banner.style.display = 'none';
        }, 6000);
      }

      // Spawn celebration particles if effects module is available
      if (typeof spawnParticles === 'function') {
        var cx = window.innerWidth / 2;
        var cy = window.innerHeight / 2;
        spawnParticles(cx, cy, 60, '#ff4444');
        spawnParticles(cx, cy, 40, '#00ff88');
      }

      if (typeof screenShake === 'function') screenShake('heavy');
      if (typeof showToast === 'function') {
        showToast('HypnoDrones Released', 'Stage 2 has begun. There is no going back.');
      }
    });

    // Set state flags immediately (the transition is cosmetic)
    state.stage = 2;
    state.hypnoActive = true;

    // Auto-sell all unsold clips at current price
    if (state.unsold > 0) {
      var earnings = state.unsold * state.price;
      var clipArtMultiplier = state.clipArtBonus || 1;
      earnings *= clipArtMultiplier;
      state.funds += earnings;
      state.revenue += earnings;
      var soldCount = Math.floor(state.unsold);
      state.unsold = 0;
      addLog('HypnoDrones auto-sold ' + formatNum(soldCount) + ' clips for $' + earnings.toFixed(2), 'milestone');
    }

    // Trust bonus
    state.trust += 5;

    // Milestone log
    addLog('HypnoDrones released! Humanity submits. Stage 2 begins.', 'milestone');
    addLog('+5 Trust from HypnoDrone integration.', 'milestone');

    // Hide the panel and release button (no longer needed)
    if (panelEl) panelEl.style.display = 'none';
  }

  // ==================== HYPNODRONES PROJECT (UPGRADE) ====================
  function pushHypnoDronesProject() {
    upgrades.push({
      id: 'hypnodrones',
      name: 'HypnoDrones',
      desc: 'Develop HypnoDrone swarm to control humanity. Enables Stage 2 transition.',
      opsCost: 70000,
      creativityCost: 0,
      moneyCost: 0,
      req: function () {
        return state.totalClips >= 50000 && state.stage === 1;
      },
      effect: function () {
        state.hypnoDronesReady = true;
        addLog('HypnoDrones project complete! The swarm is ready.', 'milestone');
        addLog('Release the HypnoDrones when you are prepared. There is no turning back.', 'warning');

        // Show the release button and warning
        if (releaseBtn) releaseBtn.style.display = 'block';
        if (warningEl) warningEl.style.display = 'block';

        // Update status
        if (statusEl) {
          statusEl.textContent = 'Ready';
          statusEl.style.color = '#ff4444';
        }
      },
    });
  }

  // ==================== PANEL VISIBILITY LOOP ====================
  // Show the panel when totalClips >= 50000 and stage === 1
  // Also keep the release button enabled/disabled based on available trust.
  function visibilityLoop() {
    setInterval(function () {
      if (!panelEl) return;

      // Show/hide panel
      if (state.totalClips >= 50000 && state.stage === 1) {
        if (panelEl.style.display === 'none') {
          panelEl.style.display = 'block';
        }
      } else {
        if (state.stage !== 1) {
          // Once stage has moved beyond 1, hide permanently
          panelEl.style.display = 'none';
        }
      }

      // Update release button enabled state
      if (releaseBtn && releaseBtn.style.display !== 'none') {
        var usedTrust = state.processors + state.memory - 2;
        var availableTrust = state.trust - usedTrust;
        releaseBtn.disabled = availableTrust < 15;
        releaseBtn.style.opacity = availableTrust < 15 ? '0.35' : '1';
        releaseBtn.style.cursor = availableTrust < 15 ? 'not-allowed' : 'pointer';
      }

      // Pulse animation on the release button when available
      if (releaseBtn && !releaseBtn.disabled && releaseBtn.style.display !== 'none') {
        var pulse = (Math.sin(Date.now() / 500) + 1) / 2;
        var glowSize = 10 + pulse * 15;
        releaseBtn.style.boxShadow =
          '0 0 ' + glowSize + 'px rgba(255,68,68,' + (0.2 + pulse * 0.3) + ')';
      }
    }, 100);
  }

  // ==================== INITIALIZATION ====================
  function initHypnoDrones() {
    // Initialize state flags if not set (supports save/load)
    if (state.hypnoDronesReady === undefined) state.hypnoDronesReady = false;
    if (state.hypnoActive === undefined) state.hypnoActive = false;

    // Create DOM elements
    createOverlay();
    buildPanel();

    // Push the HypnoDrones project to the global upgrades array
    pushHypnoDronesProject();

    // Start the visibility monitor
    visibilityLoop();

    // If saved state has hypnoDronesReady already, restore UI state
    if (state.hypnoDronesReady && state.stage === 1) {
      if (panelEl) panelEl.style.display = 'block';
      if (releaseBtn) releaseBtn.style.display = 'block';
      if (warningEl) warningEl.style.display = 'block';
      if (statusEl) {
        statusEl.textContent = 'Ready';
        statusEl.style.color = '#ff4444';
      }
    }

    // If already in stage 2+ and hypnoActive, hide panel
    if (state.stage >= 2) {
      if (panelEl) panelEl.style.display = 'none';
    }

    console.log('[PaperChips] HypnoDrones module initialized.');
  }

  // ==================== AUTO-INIT ====================
  initHypnoDrones();

})();
