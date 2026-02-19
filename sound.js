// ==================== PAPERCHIPS SOUND SYSTEM & ADDITIONAL UPGRADES ====================
// This file is loaded AFTER the main game script via <script> tag.
// It accesses globals: state, $, addLog, upgrades, formatNum, formatMoney
// and game variables: clipPerClick, autoBonus, megaBonus, marketingBonus,
// opsMultiplier, baseDemandBoost, autoWire, updateWireCostDisplay

(function () {
  'use strict';

  // ==================== AUDIO ENGINE ====================

  var audioCtx = null;
  var soundEnabled = true;
  var globalVolume = 0.3;
  var audioInitialized = false;
  var ambientOscillator = null;
  var ambientGain = null;
  var ambientInterval = null;

  function initAudioContext() {
    if (audioInitialized) return;
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      audioInitialized = true;
      startAmbient();
    } catch (e) {
      console.warn('PaperChips Sound: Web Audio API not available.', e);
    }
  }

  function getVolume(base) {
    if (!soundEnabled || !audioCtx) return 0;
    return base * globalVolume;
  }

  // ==================== SOUND EFFECTS ====================

  // 1. playClick - Short, snappy click for making paperclips
  //    Very short (50ms) sine wave at 800Hz, quick decay
  function playClick() {
    if (!audioCtx || !soundEnabled) return;
    var now = audioCtx.currentTime;
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 800;
    gain.gain.setValueAtTime(getVolume(0.3), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  // 2. playPurchase - Satisfying "cha-ching" for buying things
  //    Two-tone: 523Hz then 659Hz (C5 to E5), 100ms each, triangle wave
  function playPurchase() {
    if (!audioCtx || !soundEnabled) return;
    var now = audioCtx.currentTime;

    var osc1 = audioCtx.createOscillator();
    var gain1 = audioCtx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.value = 523;
    gain1.gain.setValueAtTime(getVolume(0.25), now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc1.connect(gain1);
    gain1.connect(audioCtx.destination);
    osc1.start(now);
    osc1.stop(now + 0.1);

    var osc2 = audioCtx.createOscillator();
    var gain2 = audioCtx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.value = 659;
    gain2.gain.setValueAtTime(getVolume(0.25), now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc2.connect(gain2);
    gain2.connect(audioCtx.destination);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.2);
  }

  // 3. playSell - Subtle soft sound when clips sell
  //    Very quiet, short 400Hz sine, 30ms, volume 0.1
  function playSell() {
    if (!audioCtx || !soundEnabled) return;
    var now = audioCtx.currentTime;
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 400;
    gain.gain.setValueAtTime(getVolume(0.1), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  // 4. playUpgrade - Ascending triumphant sound for completing projects
  //    Three ascending tones: C5, E5, G5 (523, 659, 784 Hz), 80ms each, sine wave
  function playUpgrade() {
    if (!audioCtx || !soundEnabled) return;
    var now = audioCtx.currentTime;
    var freqs = [523, 659, 784];

    for (var i = 0; i < freqs.length; i++) {
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freqs[i];
      var start = now + i * 0.08;
      gain.gain.setValueAtTime(getVolume(0.3), start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.08);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + 0.08);
    }
  }

  // 5. playMilestone - Big achievement fanfare
  //    Chord: C4+E4+G4 played together, 500ms, slow fade out, triangle wave
  function playMilestone() {
    if (!audioCtx || !soundEnabled) return;
    var now = audioCtx.currentTime;
    var freqs = [261.63, 329.63, 392.00];

    for (var i = 0; i < freqs.length; i++) {
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freqs[i];
      gain.gain.setValueAtTime(getVolume(0.25), now);
      gain.gain.linearRampToValueAtTime(0, now + 0.5);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
    }
  }

  // 6. playStageTransition - Epic low rumble + ascending sweep
  //    Start at 60Hz, sweep to 1000Hz over 2 seconds, sawtooth wave with volume envelope
  function playStageTransition() {
    if (!audioCtx || !soundEnabled) return;
    var now = audioCtx.currentTime;
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(60, now);
    osc.frequency.exponentialRampToValueAtTime(1000, now + 2);
    gain.gain.setValueAtTime(getVolume(0.2), now);
    gain.gain.setValueAtTime(getVolume(0.25), now + 0.5);
    gain.gain.linearRampToValueAtTime(0, now + 2);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 2);
  }

  // 7. playError - Short buzz for insufficient funds/can't do action
  //    150Hz square wave, 100ms, harsh
  function playError() {
    if (!audioCtx || !soundEnabled) return;
    var now = audioCtx.currentTime;
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.value = 150;
    gain.gain.setValueAtTime(getVolume(0.2), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  // 8. playAmbient - Soft background hum that gets busier with more auto-clippers
  //    Low droning oscillator (100Hz), volume scales with autoClippers count (max 0.05)
  //    Updates every 2 seconds
  function startAmbient() {
    if (!audioCtx) return;
    ambientOscillator = audioCtx.createOscillator();
    ambientGain = audioCtx.createGain();
    ambientOscillator.type = 'sine';
    ambientOscillator.frequency.value = 100;
    ambientGain.gain.value = 0;
    ambientOscillator.connect(ambientGain);
    ambientGain.connect(audioCtx.destination);
    ambientOscillator.start();

    ambientInterval = setInterval(function () {
      if (!ambientGain) return;
      if (!soundEnabled) {
        ambientGain.gain.value = 0;
        return;
      }
      var clipperCount = state.autoClippers + state.megaClippers;
      var targetVol = Math.min(0.05, clipperCount * 0.005) * globalVolume;
      ambientGain.gain.value = targetVol;
    }, 2000);
  }

  // ==================== HOOK INTO GAME EVENTS ====================

  function hookGameFunctions() {
    // Save references to original functions
    var origMakeClip = window.makeClip;
    var origBuyWire = window.buyWire;
    var origBuyAutoClipper = window.buyAutoClipper;
    var origBuyMegaClipper = window.buyMegaClipper;
    var origUpgradeMarketing = window.upgradeMarketing;
    var origSellClips = window.sellClips;
    var origAddLog = window.addLog;
    var origAdjustPrice = window.adjustPrice;

    // Wrap makeClip: play click sound when a clip is actually made
    window.makeClip = function (count) {
      var wireBefore = state.wire;
      origMakeClip(count);
      if (state.wire < wireBefore) {
        playClick();
      }
    };

    // Wrap buyWire: supports wirePerPurchase for Nanoscale Wire upgrade,
    // and plays purchase sound on success
    window.buyWire = function () {
      if (state.funds >= state.wireCost) {
        state.funds -= state.wireCost;
        state.wire = Math.min(state.wire + window.wirePerPurchase, state.wireMax);
        playPurchase();
      }
    };

    // Wrap buyAutoClipper: play purchase sound on success
    window.buyAutoClipper = function () {
      var fundsBefore = state.funds;
      origBuyAutoClipper();
      if (state.funds < fundsBefore) {
        playPurchase();
      }
    };

    // Wrap buyMegaClipper: play purchase sound on success
    window.buyMegaClipper = function () {
      var fundsBefore = state.funds;
      origBuyMegaClipper();
      if (state.funds < fundsBefore) {
        playPurchase();
      }
    };

    // Wrap upgradeMarketing: play purchase sound on success
    window.upgradeMarketing = function () {
      var fundsBefore = state.funds;
      origUpgradeMarketing();
      if (state.funds < fundsBefore) {
        playPurchase();
      }
    };

    // Wrap sellClips: supports Clip Art bonus and plays sell sound
    window.sellClips = function () {
      if (state.unsold <= 0) return;

      var demandRate = state.demand / 100;
      var sellAmount = Math.max(1, Math.floor(state.unsold * demandRate * 0.1));
      var toSell = Math.min(sellAmount, state.unsold);

      if (toSell > 0) {
        var priceMultiplier = state.clipArtBonus || 1;
        var earnings = toSell * state.price * priceMultiplier;
        state.funds += earnings;
        state.revenue += earnings;
        state.unsold -= toSell;
        playSell();
      }
    };

    // Wrap addLog: detect milestone messages and play milestone sound,
    // detect "Project completed" messages and play upgrade sound
    window.addLog = function (msg, type) {
      origAddLog(msg, type);
      if (type === 'milestone') {
        playMilestone();
      }
      if (typeof msg === 'string' && msg.indexOf('Project completed') === 0) {
        playUpgrade();
      }
    };

    // Wrap adjustPrice: use priceStep if Strategic Pricing is purchased
    window.adjustPrice = function (delta) {
      if (window.priceStep > 0.01) {
        delta = delta > 0 ? window.priceStep : -window.priceStep;
      }
      origAdjustPrice(delta);
    };

    // Hook disabled button clicks to play error sound.
    // Use capture phase so the listener fires before the default disabled behavior.
    var errorButtons = [
      'make-paperclip', 'buy-wire', 'buy-auto', 'buy-mega',
      'buy-marketing', 'invest-low', 'invest-high', 'invest-withdraw',
      'add-proc', 'add-mem'
    ];

    errorButtons.forEach(function (btnId) {
      var btn = $(btnId);
      if (!btn) return;
      btn.addEventListener('click', function () {
        if (btn.disabled) {
          playError();
        }
      }, true);
    });
  }

  // ==================== SOUND UI ====================

  function createSoundUI() {
    var container = document.createElement('div');
    container.id = 'sound-ui';
    container.style.cssText =
      'position:fixed;top:70px;right:10px;z-index:1000;' +
      'background:#141414;border:1px solid #2a2a2a;border-radius:8px;' +
      'padding:10px;font-family:"Courier New",monospace;font-size:0.8em;' +
      'color:#e0e0e0;min-width:130px;';

    // Sound ON/OFF toggle button
    var toggleBtn = document.createElement('button');
    toggleBtn.id = 'sound-toggle';
    toggleBtn.textContent = 'Sound: ON';
    toggleBtn.style.cssText =
      'width:100%;padding:6px 10px;margin:0 0 8px 0;' +
      'background:#1a1a2e;color:#00ff88;border:1px solid #333;' +
      'border-radius:4px;font-family:"Courier New",monospace;font-size:0.85em;' +
      'cursor:pointer;text-align:center;';

    toggleBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      soundEnabled = !soundEnabled;
      toggleBtn.textContent = 'Sound: ' + (soundEnabled ? 'ON' : 'OFF');
      toggleBtn.style.color = soundEnabled ? '#00ff88' : '#ff4444';
    });

    // Volume label
    var volLabel = document.createElement('div');
    volLabel.style.cssText = 'color:#888;font-size:0.75em;margin-bottom:4px;';
    volLabel.textContent = 'Volume';

    // Volume slider (input type="range", min=0, max=100, styled dark)
    var volSlider = document.createElement('input');
    volSlider.type = 'range';
    volSlider.min = '0';
    volSlider.max = '100';
    volSlider.value = String(Math.round(globalVolume * 100));
    volSlider.style.cssText =
      'width:100%;-webkit-appearance:none;appearance:none;height:6px;' +
      'background:#2a2a2a;border-radius:3px;outline:none;cursor:pointer;' +
      'accent-color:#00ff88;';

    volSlider.addEventListener('input', function () {
      globalVolume = parseInt(volSlider.value, 10) / 100;
    });

    container.appendChild(toggleBtn);
    container.appendChild(volLabel);
    container.appendChild(volSlider);
    document.body.appendChild(container);
  }

  // ==================== ADDITIONAL UPGRADES (10 new) ====================

  // Global variables for new upgrade effects
  window.wirePerPurchase = 1000;
  window.priceStep = 0.01;

  function pushNewUpgrades() {
    // 1. Algorithmic Trading - Investments earn 2x returns
    upgrades.push({
      id: 'su1',
      name: 'Algorithmic Trading',
      desc: 'Investments earn 2x returns.',
      opsCost: 700,
      creativityCost: 35,
      moneyCost: 0,
      req: function () { return state.portfolio > 0; },
      effect: function () {
        state.algoTrading = true;
        addLog('Algorithmic Trading activated! Investment returns doubled.', 'milestone');
      }
    });

    // 2. Nanoscale Wire - Each wire spool gives 2000 instead of 1000
    upgrades.push({
      id: 'su2',
      name: 'Nanoscale Wire',
      desc: 'Each wire spool gives 2000 instead of 1000.',
      opsCost: 500,
      creativityCost: 25,
      moneyCost: 0,
      req: function () { return state.totalClips >= 15000; },
      effect: function () {
        window.wirePerPurchase = 2000;
        addLog('Nanoscale Wire technology unlocked!', 'milestone');
      }
    });

    // 3. Clip Recycling - 10% of unsold clips are automatically recycled into wire
    upgrades.push({
      id: 'su3',
      name: 'Clip Recycling',
      desc: '10% of unsold clips automatically recycled into wire.',
      opsCost: 350,
      creativityCost: 15,
      moneyCost: 0,
      req: function () { return state.totalClips >= 8000; },
      effect: function () {
        state.clipRecycling = true;
        addLog('Clip Recycling system online!', 'milestone');
      }
    });

    // 4. Predictive Analytics - Shows optimal price suggestion in Business panel
    upgrades.push({
      id: 'su4',
      name: 'Predictive Analytics',
      desc: 'Shows optimal price suggestion in the Business panel.',
      opsCost: 400,
      creativityCost: 20,
      moneyCost: 0,
      req: function () { return state.totalClips >= 20000; },
      effect: function () {
        state.predictiveAnalytics = true;
        // Create the suggestion display element
        var priceEl = $('price-display');
        var bizPanel = priceEl;
        while (bizPanel && !bizPanel.classList.contains('panel')) {
          bizPanel = bizPanel.parentElement;
        }
        if (bizPanel) {
          var sugDiv = document.createElement('div');
          sugDiv.id = 'price-suggestion';
          sugDiv.className = 'stat-row';
          sugDiv.style.marginTop = '4px';
          sugDiv.innerHTML =
            '<span class="stat-label" style="color:#00ff88;">Suggested price</span>' +
            '<span class="stat-value" id="suggested-price" style="color:#00ff88;">$0.00</span>';
          var demandBarParent = $('demand-bar').parentElement;
          if (demandBarParent && demandBarParent.nextSibling) {
            bizPanel.insertBefore(sugDiv, demandBarParent.nextSibling);
          } else {
            bizPanel.appendChild(sugDiv);
          }
        }
        addLog('Predictive Analytics engine online!', 'milestone');
      }
    });

    // 5. Global Supply Network - Wire cost permanently reduced by 75%
    upgrades.push({
      id: 'su5',
      name: 'Global Supply Network',
      desc: 'Wire cost permanently reduced by 75%.',
      opsCost: 600,
      creativityCost: 30,
      moneyCost: 0,
      req: function () { return state.totalClips >= 30000; },
      effect: function () {
        state.wireCost = Math.round(state.wireCost * 0.25);
        updateWireCostDisplay();
        addLog('Global Supply Network established! Wire costs slashed.', 'milestone');
      }
    });

    // 6. Clip Art - Clips sell for 50% more
    upgrades.push({
      id: 'su6',
      name: 'Clip Art',
      desc: 'Clips sell for 50% more.',
      opsCost: 500,
      creativityCost: 25,
      moneyCost: 0,
      req: function () { return state.revenue >= 5000; },
      effect: function () {
        state.clipArtBonus = 1.5;
        addLog('Clip Art premium branding activated!', 'milestone');
      }
    });

    // 7. Strategic Pricing - Price adjustments in $0.05 steps
    upgrades.push({
      id: 'su7',
      name: 'Strategic Pricing',
      desc: 'Price adjustments are in $0.05 steps instead of $0.01.',
      opsCost: 200,
      creativityCost: 10,
      moneyCost: 0,
      req: function () { return state.marketingLevel >= 5; },
      effect: function () {
        window.priceStep = 0.05;
        addLog('Strategic Pricing model deployed!', 'milestone');
      }
    });

    // 8. Clip Futures - Earn passive income of $1/sec per marketing level
    upgrades.push({
      id: 'su8',
      name: 'Clip Futures',
      desc: 'Earn passive income of $1/sec per marketing level.',
      opsCost: 800,
      creativityCost: 40,
      moneyCost: 0,
      req: function () { return state.revenue >= 20000; },
      effect: function () {
        state.clipFutures = true;
        addLog('Clip Futures market opened! Passive income flowing.', 'milestone');
      }
    });

    // 9. Quantum Entanglement - Operations capacity 3x
    upgrades.push({
      id: 'su9',
      name: 'Quantum Entanglement',
      desc: 'Operations capacity 3x.',
      opsCost: 900,
      creativityCost: 45,
      moneyCost: 0,
      req: function () { return state.processors >= 5; },
      effect: function () {
        state.opsMax *= 3;
        addLog('Quantum Entanglement achieved! Ops capacity tripled.', 'milestone');
      }
    });

    // 10. The Singularity - All production rates doubled permanently
    upgrades.push({
      id: 'su10',
      name: 'The Singularity',
      desc: 'All production rates doubled permanently.',
      opsCost: 1500,
      creativityCost: 75,
      moneyCost: 0,
      req: function () { return state.totalClips >= 500000; },
      effect: function () {
        autoBonus *= 2;
        megaBonus *= 2;
        clipPerClick *= 2;
        addLog('THE SINGULARITY HAS ARRIVED. All production doubled.', 'milestone');
        playStageTransition();
      }
    });
  }

  // ==================== ONGOING EFFECTS (SECONDARY INTERVAL) ====================

  function startSecondaryEffects() {
    setInterval(function () {
      // Clip Recycling: 10% of unsold clips recycled into wire each second
      if (state.clipRecycling && state.unsold > 0) {
        var recycled = Math.floor(state.unsold * 0.10);
        if (recycled > 0) {
          state.unsold -= recycled;
          state.wire = Math.min(state.wire + recycled, state.wireMax);
        }
      }

      // Clip Futures: $1/sec per marketing level passive income
      if (state.clipFutures) {
        var passiveIncome = state.marketingLevel * 1;
        state.funds += passiveIncome;
        state.revenue += passiveIncome;
      }

      // Predictive Analytics: update suggested price display
      if (state.predictiveAnalytics) {
        var sugEl = $('suggested-price');
        if (sugEl) {
          // Search for price that maximizes (demand/100 * price)
          var bestPrice = 0.01;
          var bestRev = 0;
          for (var p = 0.01; p <= 1.00; p += 0.01) {
            var priceFactor = Math.max(0, (0.50 - p) * 80);
            var marketFactor = state.marketingLevel * 3 * marketingBonus;
            var d = Math.min(100, Math.max(1, Math.floor(priceFactor + marketFactor + baseDemandBoost)));
            var rev = (d / 100) * p;
            if (rev > bestRev) {
              bestRev = rev;
              bestPrice = p;
            }
          }
          sugEl.textContent = '$' + bestPrice.toFixed(2);
        }
      }

      // Algorithmic Trading: apply extra drift to portfolio (doubles effective drift)
      if (state.algoTrading && state.portfolio > 0) {
        var extraDrift = 0.001;
        state.portfolio = Math.max(0, state.portfolio * (1 + extraDrift));
      }
    }, 1000);
  }

  // ==================== INIT ====================

  function initSound() {
    // 1. Set up the AudioContext on first user interaction (handles autoplay policy)
    document.addEventListener('click', function () {
      initAudioContext();
    }, { once: true });

    document.addEventListener('keydown', function () {
      initAudioContext();
    }, { once: true });

    // 2. Create the sound UI
    createSoundUI();

    // 3. Hook into game functions (wrapping originals)
    hookGameFunctions();

    // 4. Push new upgrades to the global upgrades array
    pushNewUpgrades();

    // 5. Start the ambient sound system (will activate once AudioContext is ready)
    // (startAmbient is called from initAudioContext)

    // 6. Start the secondary effects interval for ongoing upgrade effects
    startSecondaryEffects();

    // Log initialization
    addLog('Sound system initialized.');
  }

  // ==================== AUTO-INIT ====================
  initSound();

  // Expose sound functions globally for external use or debugging
  window.playClick = playClick;
  window.playPurchase = playPurchase;
  window.playSell = playSell;
  window.playUpgrade = playUpgrade;
  window.playMilestone = playMilestone;
  window.playStageTransition = playStageTransition;
  window.playError = playError;
  window.playAmbient = startAmbient;

})();
