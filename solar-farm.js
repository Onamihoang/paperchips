// ==================== SOLAR-FARM.JS ====================
// Solar Farm power system for Stage 2: build solar farms, store MW-seconds,
// prepare for Stage 3 space exploration launch.
// Loaded after main game script and stages.js. Accesses globals:
//   state, $, addLog, formatNum, upgrades

(function () {
  'use strict';

  // ==================== STATE INITIALIZATION ====================
  state.solarFarms = 0;
  state.batteries = 0;
  state.mwSeconds = 0; // MW-seconds stored (accumulated power surplus)

  // ==================== LOCAL VARIABLES ====================
  var BASE_SOLAR_OUTPUT = 10;     // power/sec per solar farm
  var BASE_SOLAR_COST = 25000;
  var BASE_BATTERY_COST = 50000;
  var BATTERY_CAPACITY = 200;     // powerMax increase per battery
  var solarMultiplier = 1;        // doubled by "Photovoltaic Cells"
  var fusionBonus = 0;            // +100 from "Fusion Reactor"
  var antimatterApplied = false;  // "Antimatter Engine" flag
  var panelElement = null;
  var panelVisible = false;
  var powerGridUnlocked = false;  // unlocked by "Power Grid" project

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

  function statRow(label, valueId, initialValue) {
    return el('div', { className: 'stat-row' }, [
      el('span', { className: 'stat-label', textContent: label }),
      el('span', { className: 'stat-value', id: valueId, textContent: initialValue || '0' }),
    ]);
  }

  // ==================== COST CALCULATIONS ====================
  function getSolarFarmCost() {
    return Math.round(BASE_SOLAR_COST * Math.pow(1.15, state.solarFarms));
  }

  function getBatteryCost() {
    return Math.round(BASE_BATTERY_COST * Math.pow(1.2, state.batteries));
  }

  // ==================== POWER RATE CALCULATIONS ====================
  function getSolarGeneration() {
    // Each solar farm generates BASE_SOLAR_OUTPUT * solarMultiplier
    var solarOutput = state.solarFarms * BASE_SOLAR_OUTPUT * solarMultiplier;
    // Add flat bonus from Fusion Reactor
    solarOutput += fusionBonus;
    return solarOutput;
  }

  function getPowerConsumption() {
    // Factories consume 5 power/sec each (matches stages.js logic)
    var factories = state.factories || 0;
    return factories * 5;
  }

  function getNetPowerRate() {
    return getSolarGeneration() - getPowerConsumption();
  }

  // ==================== BUY SOLAR FARM ====================
  function buySolarFarm() {
    var cost = getSolarFarmCost();
    if (state.funds >= cost) {
      state.funds -= cost;
      state.solarFarms++;
      addLog('Solar Farm #' + state.solarFarms + ' constructed. +' + (BASE_SOLAR_OUTPUT * solarMultiplier) + ' power/sec.');
      updateSolarCostDisplay();
    }
  }

  function updateSolarCostDisplay() {
    var costEl = $('sf-solar-cost-display');
    if (costEl) {
      costEl.textContent = '$' + formatNum(getSolarFarmCost());
    }
  }

  // ==================== BUY BATTERY ====================
  function buyBattery() {
    var cost = getBatteryCost();
    if (state.funds >= cost) {
      state.funds -= cost;
      state.batteries++;
      state.powerMax += BATTERY_CAPACITY;
      addLog('Battery Bank #' + state.batteries + ' installed. Power capacity +' + BATTERY_CAPACITY + ' (max: ' + state.powerMax + ').');
      updateBatteryCostDisplay();
    }
  }

  function updateBatteryCostDisplay() {
    var costEl = $('sf-battery-cost-display');
    if (costEl) {
      costEl.textContent = '$' + formatNum(getBatteryCost());
    }
  }

  // ==================== INJECT CSS ====================
  function injectStyles() {
    var style = document.createElement('style');
    style.textContent =
      '/* Solar Farm — Stage 2 blue theme */\n' +
      '#power-grid-panel h2 {\n' +
      '  color: #0088ff;\n' +
      '  border-bottom-color: #0088ff33;\n' +
      '}\n' +
      '\n' +
      '#power-grid-panel .progress-bar .fill {\n' +
      '  background: linear-gradient(90deg, #0066cc, #0088ff);\n' +
      '}\n' +
      '\n' +
      '#power-grid-panel button:hover:not(:disabled) {\n' +
      '  border-color: #0088ff;\n' +
      '}\n' +
      '\n' +
      '#power-grid-panel .stat-value {\n' +
      '  color: #cce5ff;\n' +
      '}\n' +
      '\n' +
      '.sf-mws-highlight {\n' +
      '  color: #0088ff !important;\n' +
      '  text-shadow: 0 0 6px #0088ff44;\n' +
      '}\n' +
      '\n' +
      '.sf-net-positive {\n' +
      '  color: #00cc66 !important;\n' +
      '}\n' +
      '\n' +
      '.sf-net-negative {\n' +
      '  color: #ff4444 !important;\n' +
      '}\n' +
      '\n' +
      '.sf-net-zero {\n' +
      '  color: #888 !important;\n' +
      '}\n' +
      '\n' +
      '.sf-launch-ready {\n' +
      '  color: #00ff88 !important;\n' +
      '  text-shadow: 0 0 8px #00ff8844;\n' +
      '  font-weight: bold;\n' +
      '}\n';
    document.head.appendChild(style);
  }

  // ==================== BUILD PANEL ====================
  function buildPowerGridPanel() {
    panelElement = el('div', {
      className: 'panel',
      id: 'power-grid-panel',
      style: 'margin-top:16px;display:none',
    });

    // Heading
    var heading = el('h2', { textContent: 'Power Grid' });
    panelElement.appendChild(heading);

    // Solar Farms count
    panelElement.appendChild(statRow('Solar Farms', 'sf-solar-count', '0'));

    // Batteries count
    panelElement.appendChild(statRow('Batteries', 'sf-battery-count', '0'));

    // MW-seconds stored
    var mwsRow = statRow('MW-seconds Stored', 'sf-mws', '0');
    panelElement.appendChild(mwsRow);

    // MW-seconds progress bar (toward 10M for Stage 3 launch)
    var mwsBarContainer = el('div', { className: 'progress-bar' }, [
      el('div', {
        className: 'fill',
        id: 'sf-mws-bar',
        style: 'width:0%',
      }),
    ]);
    panelElement.appendChild(mwsBarContainer);

    // Stage 3 launch threshold label
    panelElement.appendChild(statRow('Launch Threshold', 'sf-launch-status', '0 / 10,000,000 MW-s'));

    // Separator
    panelElement.appendChild(el('div', { className: 'separator' }));

    // Power generation rate
    panelElement.appendChild(statRow('Generation', 'sf-gen-rate', '0 /sec'));

    // Power consumption rate
    panelElement.appendChild(statRow('Consumption', 'sf-con-rate', '0 /sec'));

    // Net rate
    panelElement.appendChild(statRow('Net Rate', 'sf-net-rate', '0 /sec'));

    // Separator
    panelElement.appendChild(el('div', { className: 'separator' }));

    // Build Solar Farm button
    var btnSolar = el('button', { id: 'sf-buy-solar' });
    btnSolar.innerHTML = 'Build Solar Farm <span class="cost" id="sf-solar-cost-display">$' + formatNum(getSolarFarmCost()) + '</span>';
    btnSolar.addEventListener('click', buySolarFarm);
    panelElement.appendChild(btnSolar);

    // Build Battery button
    var btnBattery = el('button', { id: 'sf-buy-battery' });
    btnBattery.innerHTML = 'Build Battery Bank <span class="cost" id="sf-battery-cost-display">$' + formatNum(getBatteryCost()) + '</span>';
    btnBattery.addEventListener('click', buyBattery);
    panelElement.appendChild(btnBattery);

    // Insert into middle column (second child of .columns)
    var columns = document.querySelector('.columns');
    var middleCol = columns.children[1];
    middleCol.appendChild(panelElement);
  }

  // ==================== RENDER ====================
  function renderPowerGridPanel() {
    if (!panelElement) return;

    // Solar farms count
    var solarCountEl = $('sf-solar-count');
    if (solarCountEl) {
      solarCountEl.textContent = state.solarFarms;
    }

    // Batteries count
    var batteryCountEl = $('sf-battery-count');
    if (batteryCountEl) {
      batteryCountEl.textContent = state.batteries;
    }

    // MW-seconds stored
    var mwsEl = $('sf-mws');
    if (mwsEl) {
      mwsEl.textContent = formatNum(Math.floor(state.mwSeconds));
      if (state.mwSeconds >= 10000000) {
        mwsEl.className = 'stat-value sf-launch-ready';
      } else {
        mwsEl.className = 'stat-value sf-mws-highlight';
      }
    }

    // MW-seconds progress bar (capped at 10M)
    var mwsBar = $('sf-mws-bar');
    if (mwsBar) {
      var pct = Math.min(state.mwSeconds / 10000000 * 100, 100);
      mwsBar.style.width = pct + '%';
    }

    // Launch status
    var launchEl = $('sf-launch-status');
    if (launchEl) {
      if (state.mwSeconds >= 10000000) {
        launchEl.textContent = 'LAUNCH READY';
        launchEl.className = 'stat-value sf-launch-ready';
      } else {
        launchEl.textContent = formatNum(Math.floor(state.mwSeconds)) + ' / 10,000,000 MW-s';
        launchEl.className = 'stat-value';
      }
    }

    // Generation rate
    var genEl = $('sf-gen-rate');
    if (genEl) {
      genEl.textContent = formatNum(Math.floor(getSolarGeneration() * 10) / 10) + ' /sec';
    }

    // Consumption rate
    var conEl = $('sf-con-rate');
    if (conEl) {
      conEl.textContent = formatNum(Math.floor(getPowerConsumption() * 10) / 10) + ' /sec';
    }

    // Net rate
    var netEl = $('sf-net-rate');
    if (netEl) {
      var net = getNetPowerRate();
      var prefix = net > 0 ? '+' : '';
      netEl.textContent = prefix + (Math.floor(net * 10) / 10) + ' /sec';
      if (net > 0) {
        netEl.className = 'stat-value sf-net-positive';
      } else if (net < 0) {
        netEl.className = 'stat-value sf-net-negative';
      } else {
        netEl.className = 'stat-value sf-net-zero';
      }
    }

    // Update cost displays
    updateSolarCostDisplay();
    updateBatteryCostDisplay();

    // Update button disabled states
    var buyBtn = $('sf-buy-solar');
    if (buyBtn) {
      buyBtn.disabled = state.funds < getSolarFarmCost();
    }

    var batteryBtn = $('sf-buy-battery');
    if (batteryBtn) {
      batteryBtn.disabled = state.funds < getBatteryCost();
    }
  }

  // ==================== POWER GENERATION & MW-SECOND ACCUMULATION (100ms) ====================
  function startPowerLoop() {
    setInterval(function () {
      if (!powerGridUnlocked) return;
      if (state.solarFarms <= 0 && fusionBonus <= 0) return;

      var dt = 0.1; // 100ms tick

      // Generate power from solar farms
      var generation = getSolarGeneration() * dt;

      // Apply antimatter engine multiplier to base powerGen if active
      // (antimatterApplied modifies state.powerGen via the upgrade effect)

      // Add generated power to state.power
      state.power += generation;

      // If power exceeds max, convert surplus to MW-seconds
      if (state.power > state.powerMax) {
        var surplus = state.power - state.powerMax;
        state.mwSeconds += surplus; // 1 excess power = 1 MW-second
        state.power = state.powerMax;
      }
    }, 100);
  }

  // ==================== PUSH PROJECTS TO GLOBAL UPGRADES ARRAY ====================
  function pushSolarProjects() {
    upgrades.push(
      {
        id: 'sf1',
        name: 'Power Grid',
        desc: 'Unlock the Power Grid panel: build solar farms and batteries.',
        opsCost: 40000,
        creativityCost: 0,
        moneyCost: 0,
        req: function () { return state.stage >= 2 && !powerGridUnlocked; },
        effect: function () {
          powerGridUnlocked = true;
          if (panelElement) {
            panelElement.style.display = '';
            panelVisible = true;
          }
          addLog('Power Grid online! Build solar farms to generate surplus power.', 'milestone');
        },
      },
      {
        id: 'sf2',
        name: 'Photovoltaic Cells',
        desc: 'Advanced photovoltaic technology: solar farms are 2x effective.',
        opsCost: 60000,
        creativityCost: 30,
        moneyCost: 0,
        req: function () { return powerGridUnlocked && state.solarFarms >= 3; },
        effect: function () {
          solarMultiplier *= 2;
          addLog('Photovoltaic Cells deployed! Solar farm output doubled.', 'milestone');
        },
      },
      {
        id: 'sf3',
        name: 'Fusion Reactor',
        desc: 'Compact fusion reactor provides +100 power/sec flat bonus.',
        opsCost: 100000,
        creativityCost: 60,
        moneyCost: 0,
        req: function () { return powerGridUnlocked && state.solarFarms >= 5; },
        effect: function () {
          fusionBonus += 100;
          addLog('Fusion Reactor ignited! +100 power/sec baseline generation.', 'milestone');
        },
      },
      {
        id: 'sf4',
        name: 'Antimatter Engine',
        desc: 'Antimatter annihilation: total power generation multiplied by 10.',
        opsCost: 150000,
        creativityCost: 100,
        moneyCost: 0,
        req: function () { return powerGridUnlocked && state.totalClips >= 500000; },
        effect: function () {
          antimatterApplied = true;
          // Multiply the base powerGen by 10
          state.powerGen *= 10;
          addLog('Antimatter Engine online! Power generation x10!', 'milestone');
        },
      }
    );
  }

  // ==================== VISIBILITY CHECK ====================
  function startVisibilityCheck() {
    setInterval(function () {
      if (!panelElement) return;

      var shouldShow = state.stage >= 2 && powerGridUnlocked;

      if (shouldShow && !panelVisible) {
        panelVisible = true;
        panelElement.style.display = '';
      } else if (!shouldShow && panelVisible) {
        panelVisible = false;
        panelElement.style.display = 'none';
      }
    }, 500);
  }

  // ==================== RENDER LOOP ====================
  function startRenderLoop() {
    setInterval(function () {
      if (!panelVisible) return;
      renderPowerGridPanel();
    }, 100);
  }

  // ==================== INITIALIZATION ====================
  function initSolarFarm() {
    // Inject CSS for blue theme styling
    injectStyles();

    // Build the panel DOM
    buildPowerGridPanel();

    // Push projects to the global upgrades array
    pushSolarProjects();

    // Start the power generation & MW-second accumulation loop (100ms)
    startPowerLoop();

    // Start the visibility check interval
    startVisibilityCheck();

    // Start the render loop
    startRenderLoop();

    // If already unlocked (e.g., loaded from save), show immediately
    if (state.purchasedUpgrades && state.purchasedUpgrades.has('sf1')) {
      powerGridUnlocked = true;
      panelVisible = true;
      if (panelElement) {
        panelElement.style.display = '';
      }
    }

    console.log('[PaperChips] Solar Farm module initialized.');
  }

  // ==================== AUTO-INIT ====================
  initSolarFarm();

})();
