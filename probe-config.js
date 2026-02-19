// ==================== PROBE-CONFIG.JS ====================
// Probe Design: 8 allocation sliders for probe configuration
// Loaded after stages.js; uses globals: state, $, addLog, formatNum, upgrades
// Stage 3 required (1M clips threshold)

(function () {
  'use strict';

  // ==================== CONFIGURATION ====================
  var SLIDER_NAMES = [
    { key: 'speed',       label: 'Speed',              desc: 'Faster exploration rate' },
    { key: 'exploration', label: 'Exploration',         desc: 'More matter per system' },
    { key: 'replication', label: 'Self-Replication',    desc: 'Chance to spawn free probes' },
    { key: 'hazard',      label: 'Hazard Remediation',  desc: 'Reduces probe loss rate' },
    { key: 'factory',     label: 'Factory Production',  desc: 'Bonus clip production' },
    { key: 'harvester',   label: 'Harvester Drones',    desc: 'Bonus matter gathering' },
    { key: 'wireDrones',  label: 'Wire Drones',         desc: 'Bonus wire generation' },
    { key: 'combat',      label: 'Combat',              desc: 'Battle strength vs drifters' },
  ];

  var initialized = false;
  var panelBuilt = false;
  var lastReplicationCheck = 0;
  var lastHazardCheck = 0;

  // ==================== STATE INITIALIZATION ====================
  function initProbeState() {
    if (state.probeTrust === undefined) state.probeTrust = 10;
    if (state.probeConfig === undefined) {
      state.probeConfig = {};
      SLIDER_NAMES.forEach(function (s) {
        state.probeConfig[s.key] = 0;
      });
    }
    if (state.combatPower === undefined) state.combatPower = 0;
  }

  // ==================== HELPER: TOTAL ALLOCATED POINTS ====================
  function getAllocatedTotal() {
    var total = 0;
    SLIDER_NAMES.forEach(function (s) {
      total += (state.probeConfig[s.key] || 0);
    });
    return total;
  }

  // ==================== STYLES ====================
  function injectStyles() {
    var style = document.createElement('style');
    style.textContent =
      '#probe-design-panel .pd-slider-row {' +
        'display:flex;align-items:center;gap:8px;padding:3px 0;font-size:0.8em;' +
      '}' +
      '#probe-design-panel .pd-slider-label {' +
        'width:130px;color:#aa00ff;font-family:"Courier New",monospace;font-size:0.85em;flex-shrink:0;' +
      '}' +
      '#probe-design-panel .pd-slider-desc {' +
        'color:#555;font-size:0.7em;font-family:"Courier New",monospace;margin-top:1px;' +
      '}' +
      '#probe-design-panel .pd-slider-val {' +
        'width:24px;text-align:right;color:#fff;font-family:"Courier New",monospace;font-weight:bold;font-size:0.9em;flex-shrink:0;' +
      '}' +
      '#probe-design-panel .pd-points {' +
        'text-align:center;color:#aa00ff;font-family:"Courier New",monospace;font-size:0.9em;' +
        'padding:6px 0;font-weight:bold;' +
      '}' +
      '#probe-design-panel .pd-points.pd-over {' +
        'color:#ff4444;' +
      '}' +
      '#probe-design-panel .pd-points.pd-full {' +
        'color:#00ff88;' +
      '}' +
      '#probe-design-panel input[type="range"] {' +
        'flex:1;-webkit-appearance:none;appearance:none;height:4px;' +
        'background:#2a2a2a;border-radius:2px;outline:none;cursor:pointer;' +
      '}' +
      '#probe-design-panel input[type="range"]::-webkit-slider-thumb {' +
        '-webkit-appearance:none;appearance:none;width:14px;height:14px;' +
        'border-radius:50%;background:#aa00ff;cursor:pointer;border:2px solid #1a1a1a;' +
        'box-shadow:0 0 6px rgba(170,0,255,0.5);' +
      '}' +
      '#probe-design-panel input[type="range"]::-moz-range-thumb {' +
        'width:14px;height:14px;border-radius:50%;background:#aa00ff;cursor:pointer;' +
        'border:2px solid #1a1a1a;box-shadow:0 0 6px rgba(170,0,255,0.5);' +
      '}' +
      '#probe-design-panel input[type="range"]::-webkit-slider-runnable-track {' +
        'height:4px;background:#2a2a2a;border-radius:2px;' +
      '}' +
      '#probe-design-panel input[type="range"]::-moz-range-track {' +
        'height:4px;background:#2a2a2a;border-radius:2px;' +
      '}';
    document.head.appendChild(style);
  }

  // ==================== BUILD UI ====================
  function buildProbeDesignPanel() {
    if (panelBuilt) return;
    panelBuilt = true;

    var panel = document.createElement('div');
    panel.className = 'panel';
    panel.id = 'probe-design-panel';
    panel.style.marginTop = '16px';

    // Heading
    var heading = document.createElement('h2');
    heading.textContent = 'Probe Design';
    heading.style.color = '#aa00ff';
    panel.appendChild(heading);

    // Points counter
    var pointsDiv = document.createElement('div');
    pointsDiv.className = 'pd-points';
    pointsDiv.id = 'pd-points-display';
    pointsDiv.textContent = 'Points: ' + getAllocatedTotal() + ' / ' + state.probeTrust;
    panel.appendChild(pointsDiv);

    // Separator
    var sep = document.createElement('div');
    sep.className = 'separator';
    panel.appendChild(sep);

    // Build sliders
    SLIDER_NAMES.forEach(function (cfg) {
      var row = document.createElement('div');
      row.className = 'pd-slider-row';

      // Label column (name + desc stacked)
      var labelCol = document.createElement('div');
      labelCol.className = 'pd-slider-label';

      var nameSpan = document.createElement('div');
      nameSpan.textContent = cfg.label;
      labelCol.appendChild(nameSpan);

      var descSpan = document.createElement('div');
      descSpan.className = 'pd-slider-desc';
      descSpan.textContent = cfg.desc;
      labelCol.appendChild(descSpan);

      // Slider
      var slider = document.createElement('input');
      slider.type = 'range';
      slider.min = '0';
      slider.max = '10';
      slider.value = String(state.probeConfig[cfg.key] || 0);
      slider.id = 'pd-slider-' + cfg.key;

      // Value display
      var valSpan = document.createElement('span');
      valSpan.className = 'pd-slider-val';
      valSpan.id = 'pd-val-' + cfg.key;
      valSpan.textContent = String(state.probeConfig[cfg.key] || 0);

      // Slider input handler
      slider.addEventListener('input', function () {
        var newVal = parseInt(slider.value, 10);
        var oldVal = state.probeConfig[cfg.key] || 0;
        var currentTotal = getAllocatedTotal();
        var wouldBeTotal = currentTotal - oldVal + newVal;

        if (wouldBeTotal > state.probeTrust) {
          // Clamp slider back to max allowed
          var maxAllowed = state.probeTrust - (currentTotal - oldVal);
          maxAllowed = Math.max(0, maxAllowed);
          slider.value = String(maxAllowed);
          newVal = maxAllowed;
        }

        state.probeConfig[cfg.key] = newVal;
        valSpan.textContent = String(newVal);

        // Update combat power for external modules
        state.combatPower = state.probeConfig.combat || 0;

        updatePointsDisplay();
      });

      row.appendChild(labelCol);
      row.appendChild(slider);
      row.appendChild(valSpan);
      panel.appendChild(row);
    });

    // Insert after #stage3-panel in the left column
    var s3Panel = $('stage3-panel');
    if (s3Panel && s3Panel.parentNode) {
      if (s3Panel.nextSibling) {
        s3Panel.parentNode.insertBefore(panel, s3Panel.nextSibling);
      } else {
        s3Panel.parentNode.appendChild(panel);
      }
    } else {
      // Fallback: append to left column
      var columns = document.querySelector('.columns');
      if (columns && columns.children[0]) {
        columns.children[0].appendChild(panel);
      }
    }
  }

  // ==================== POINTS DISPLAY ====================
  function updatePointsDisplay() {
    var el = $('pd-points-display');
    if (!el) return;

    var allocated = getAllocatedTotal();
    el.textContent = 'Points: ' + allocated + ' / ' + state.probeTrust;

    // Remove previous state classes
    el.classList.remove('pd-over', 'pd-full');

    if (allocated > state.probeTrust) {
      el.classList.add('pd-over');
    } else if (allocated === state.probeTrust) {
      el.classList.add('pd-full');
    }
  }

  // ==================== UPDATE SLIDER MAX VALUES ====================
  // Called when probeTrust increases to allow sliders to reach higher values
  function updateSliderMaxValues() {
    SLIDER_NAMES.forEach(function (cfg) {
      var slider = $('pd-slider-' + cfg.key);
      if (slider) {
        slider.max = String(state.probeTrust);
      }
    });
  }

  // ==================== PROBE EFFECTS (500ms interval) ====================
  function applyProbeEffects() {
    if (state.stage < 3) return;
    if (!state.probeConfig) return;

    var config = state.probeConfig;
    var now = Date.now();

    // -- Speed: multiply probe exploration rate by (1 + speed*0.3) --
    // We modify a global multiplier that stages.js can pick up
    // Store as state.probeSpeedBonus for external consumption
    state.probeSpeedBonus = 1 + (config.speed || 0) * 0.3;

    // -- Exploration: multiply matter gain by (1 + exploration*0.5) --
    state.probeExplorationBonus = 1 + (config.exploration || 0) * 0.5;

    // -- Self-Replication: every 30 sec, chance = replication*5% to gain a free probe --
    var replication = config.replication || 0;
    if (replication > 0 && now - lastReplicationCheck >= 30000) {
      lastReplicationCheck = now;
      var chance = replication * 0.05; // replication*5%
      if (Math.random() < chance) {
        state.probes = (state.probes || 0) + 1;
        addLog('Self-replication success! Free probe spawned. Probes: ' + state.probes, 'milestone');
      }
    }

    // -- Hazard Remediation: every 60s, lose a probe unless hazard > random*10 --
    var hazard = config.hazard || 0;
    if ((state.probes || 0) > 0 && now - lastHazardCheck >= 60000) {
      lastHazardCheck = now;
      var threat = Math.random() * 10;
      if (hazard <= threat) {
        state.probes = Math.max(0, (state.probes || 0) - 1);
        addLog('Probe lost to hazard! Probes: ' + state.probes, 'warning');
      }
    }

    // -- Factory Production: bonus clip production scaled by allocation --
    var factory = config.factory || 0;
    if (factory > 0) {
      var factoryBonus = factory * 50; // 50 clips per 500ms per point
      state.clips = (state.clips || 0) + factoryBonus;
      state.totalClips = (state.totalClips || 0) + factoryBonus;
      state.unsold = (state.unsold || 0) + factoryBonus;
    }

    // -- Harvester Drones: bonus matter gathering scaled by allocation --
    var harvester = config.harvester || 0;
    if (harvester > 0 && (state.probes || 0) > 0) {
      var matterBonus = harvester * 0.5; // 0.5 matter per 500ms per point
      state.matter = (state.matter || 0) + matterBonus;
    }

    // -- Wire Drones: bonus wire generation scaled by allocation --
    var wireDrones = config.wireDrones || 0;
    if (wireDrones > 0) {
      var wireBonus = wireDrones * 10; // 10 wire per 500ms per point
      var wireMax = state.wireMax || 1000;
      state.wire = Math.min((state.wire || 0) + wireBonus, wireMax);
    }

    // -- Combat: stored as state.combatPower for drifters module --
    state.combatPower = config.combat || 0;
  }

  // ==================== PROBE TRUST UPGRADES ====================
  function pushProbeUpgrades() {
    upgrades.push(
      {
        id: 'pt-alpha',
        name: 'Probe Trust Alpha',
        desc: '+5 probe trust for probe configuration',
        opsCost: 1500,
        creativityCost: 60,
        moneyCost: 0,
        req: function () { return state.stage >= 3 && (state.probes || 0) >= 1; },
        effect: function () {
          state.probeTrust = (state.probeTrust || 10) + 5;
          updateSliderMaxValues();
          updatePointsDisplay();
          addLog('Probe Trust Alpha: +5 trust! Total: ' + state.probeTrust, 'milestone');
        },
      },
      {
        id: 'pt-beta',
        name: 'Probe Trust Beta',
        desc: '+5 probe trust for probe configuration',
        opsCost: 2000,
        creativityCost: 80,
        moneyCost: 0,
        req: function () {
          return state.stage >= 3 && state.purchasedUpgrades.has('pt-alpha');
        },
        effect: function () {
          state.probeTrust = (state.probeTrust || 10) + 5;
          updateSliderMaxValues();
          updatePointsDisplay();
          addLog('Probe Trust Beta: +5 trust! Total: ' + state.probeTrust, 'milestone');
        },
      },
      {
        id: 'pt-omega',
        name: 'Probe Trust Omega',
        desc: '+10 probe trust for probe configuration',
        opsCost: 3000,
        creativityCost: 120,
        moneyCost: 0,
        req: function () {
          return state.stage >= 3 && state.purchasedUpgrades.has('pt-beta');
        },
        effect: function () {
          state.probeTrust = (state.probeTrust || 10) + 10;
          updateSliderMaxValues();
          updatePointsDisplay();
          addLog('Probe Trust Omega: +10 trust! Total: ' + state.probeTrust, 'milestone');
        },
      }
    );
  }

  // ==================== VISIBILITY MANAGEMENT ====================
  function updateVisibility() {
    var panel = $('probe-design-panel');
    if (!panel) return;
    panel.style.display = (state.stage >= 3) ? '' : 'none';
  }

  // ==================== INITIALIZATION ====================
  function initProbeConfig() {
    if (initialized) return;
    initialized = true;

    injectStyles();
    initProbeState();
    pushProbeUpgrades();

    // Initialize replication/hazard timers
    lastReplicationCheck = Date.now();
    lastHazardCheck = Date.now();

    // Check for stage 3 via interval; build panel when ready
    var stageCheckInterval = setInterval(function () {
      if (state.stage >= 3) {
        if (!panelBuilt) {
          buildProbeDesignPanel();
          updatePointsDisplay();
        }
        updateVisibility();
      }
    }, 500);

    // Apply probe effects every 500ms
    setInterval(function () {
      if (state.stage >= 3) {
        applyProbeEffects();
      }
    }, 500);
  }

  // ==================== AUTO-INIT ====================
  initProbeConfig();

})();
