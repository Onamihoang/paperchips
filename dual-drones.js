// ==================== DUAL-DRONES.JS ====================
// Specialized Drones: Harvester Drones & Wire Drones for Stage 2.
// Harvester Drones gather raw matter; Wire Drones convert matter to wire.
// Loaded after main game script and stages.js. Accesses globals:
//   state, $, addLog, formatNum, upgrades

(function () {
  'use strict';

  // ==================== STATE INITIALIZATION ====================
  state.harvesterDrones = 0;
  state.wireDrones = 0;
  state.rawMatter = 0;
  state.harvesterDroneCost = 15000;
  state.wireDroneCost = 15000;

  // ==================== LOCAL VARIABLES ====================
  var RAW_MATTER_CAP = 10000;
  var BASE_HARVEST_RATE = 5;       // +5 matter/sec per harvester drone
  var BASE_WIRE_CONSUME = 10;      // consumes 10 matter per wire drone per sec
  var BASE_WIRE_PRODUCE = 50;      // +50 wire per wire drone per sec
  var POWER_PER_DRONE = 1;         // 1 power/sec per drone (either type)

  var harvesterMultiplier = 1;     // boosted by "Matter Reclamation"
  var wireDroneMultiplier = 1;     // boosted by "Nanoscale Wire Production"

  var harvesterUnlocked = false;
  var wireDroneUnlocked = false;
  var panelElement = null;
  var panelVisible = false;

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

  // ==================== BUILD PANEL ====================
  function buildPanel() {
    panelElement = el('div', {
      className: 'panel',
      id: 'dual-drones-panel',
      style: 'margin-top:16px;display:none',
    });

    // Heading
    var heading = el('h2', { textContent: 'Specialized Drones' });
    heading.style.color = '#00ccaa';
    panelElement.appendChild(heading);

    // Harvester Drones stat row
    panelElement.appendChild(statRow('Harvester Drones', 'dd-harvester-count', '0'));

    // Build Harvester button
    var btnHarvester = el('button', { id: 'dd-buy-harvester' });
    btnHarvester.innerHTML = 'Build Harvester <span class="cost" id="dd-harvester-cost-display">$' + formatNum(state.harvesterDroneCost) + '</span>';
    btnHarvester.addEventListener('click', buyHarvesterDrone);
    panelElement.appendChild(btnHarvester);

    // Wire Drones stat row
    panelElement.appendChild(statRow('Wire Drones', 'dd-wire-drone-count', '0'));

    // Build Wire Drone button
    var btnWireDrone = el('button', { id: 'dd-buy-wire-drone' });
    btnWireDrone.innerHTML = 'Build Wire Drone <span class="cost" id="dd-wire-drone-cost-display">$' + formatNum(state.wireDroneCost) + '</span>';
    btnWireDrone.addEventListener('click', buyWireDrone);
    panelElement.appendChild(btnWireDrone);

    // Separator
    panelElement.appendChild(el('div', { className: 'separator' }));

    // Raw Matter resource display
    panelElement.appendChild(statRow('Raw Matter', 'dd-raw-matter', '0 / ' + formatNum(RAW_MATTER_CAP)));

    // Raw Matter progress bar
    var matterBar = el('div', { className: 'progress-bar' }, [
      el('div', {
        className: 'fill',
        id: 'dd-matter-bar',
        style: 'width:0%; background:#00ccaa',
      }),
    ]);
    panelElement.appendChild(matterBar);

    // Insert into the left column (after stage2-panel if present)
    var columns = document.querySelector('.columns');
    var leftCol = columns.children[0];
    var s2Panel = $('stage2-panel');
    if (s2Panel && s2Panel.nextSibling) {
      leftCol.insertBefore(panelElement, s2Panel.nextSibling);
    } else {
      leftCol.appendChild(panelElement);
    }
  }

  // ==================== BUY FUNCTIONS ====================
  function buyHarvesterDrone() {
    if (!harvesterUnlocked) return;
    var cost = state.harvesterDroneCost;
    if (state.funds >= cost) {
      state.funds -= cost;
      state.harvesterDrones++;
      state.harvesterDroneCost = Math.round(state.harvesterDroneCost * 1.12);
      var costDisplay = $('dd-harvester-cost-display');
      if (costDisplay) costDisplay.textContent = '$' + formatNum(state.harvesterDroneCost);
      addLog('Harvester Drone #' + state.harvesterDrones + ' deployed.');
    }
  }

  function buyWireDrone() {
    if (!wireDroneUnlocked) return;
    var cost = state.wireDroneCost;
    if (state.funds >= cost) {
      state.funds -= cost;
      state.wireDrones++;
      state.wireDroneCost = Math.round(state.wireDroneCost * 1.12);
      var costDisplay = $('dd-wire-drone-cost-display');
      if (costDisplay) costDisplay.textContent = '$' + formatNum(state.wireDroneCost);
      addLog('Wire Drone #' + state.wireDrones + ' deployed.');
    }
  }

  // ==================== MECHANICS LOOP (100ms) ====================
  function startMechanicsLoop() {
    setInterval(function () {
      if (state.stage < 2) return;

      var dt = 0.1; // 100ms tick

      // Total drones that need power
      var totalActiveDrones = 0;
      var activeHarvesters = 0;
      var activeWireDrones = 0;

      if (harvesterUnlocked && state.harvesterDrones > 0) {
        totalActiveDrones += state.harvesterDrones;
      }
      if (wireDroneUnlocked && state.wireDrones > 0) {
        totalActiveDrones += state.wireDrones;
      }

      if (totalActiveDrones === 0) return;

      // Calculate total power needed this tick
      var powerNeeded = totalActiveDrones * POWER_PER_DRONE * dt;

      // Determine how many drones can be powered
      var powerFraction = 1;
      if (state.power < powerNeeded) {
        if (state.power <= 0) return; // No power, no operation
        powerFraction = state.power / powerNeeded;
      }

      // Consume power
      var powerConsumed = Math.min(powerNeeded, state.power);
      state.power -= powerConsumed;

      // Harvester Drones: gather raw matter
      if (harvesterUnlocked && state.harvesterDrones > 0) {
        activeHarvesters = state.harvesterDrones;
        var harvestAmount = activeHarvesters * BASE_HARVEST_RATE * harvesterMultiplier * powerFraction * dt;
        state.rawMatter = Math.min(state.rawMatter + harvestAmount, RAW_MATTER_CAP);
      }

      // Wire Drones: convert matter to wire
      if (wireDroneUnlocked && state.wireDrones > 0) {
        activeWireDrones = state.wireDrones;
        var matterConsumeRate = activeWireDrones * BASE_WIRE_CONSUME * wireDroneMultiplier * powerFraction * dt;
        var wireProduceRate = activeWireDrones * BASE_WIRE_PRODUCE * wireDroneMultiplier * powerFraction * dt;

        // Only convert if we have enough matter
        if (state.rawMatter >= matterConsumeRate) {
          state.rawMatter -= matterConsumeRate;
          state.wire = Math.min(state.wire + wireProduceRate, state.wireMax);
        } else if (state.rawMatter > 0) {
          // Partial conversion: proportional to available matter
          var fraction = state.rawMatter / matterConsumeRate;
          var partialWire = wireProduceRate * fraction;
          state.wire = Math.min(state.wire + partialWire, state.wireMax);
          state.rawMatter = 0;
        }
      }
    }, 100);
  }

  // ==================== RENDER ====================
  function renderPanel() {
    if (!panelElement || !panelVisible) return;

    // Harvester Drones count
    var harvesterCountEl = $('dd-harvester-count');
    if (harvesterCountEl) harvesterCountEl.textContent = state.harvesterDrones;

    // Wire Drones count
    var wireDroneCountEl = $('dd-wire-drone-count');
    if (wireDroneCountEl) wireDroneCountEl.textContent = state.wireDrones;

    // Raw Matter display
    var matterEl = $('dd-raw-matter');
    if (matterEl) {
      matterEl.textContent = formatNum(Math.floor(state.rawMatter)) + ' / ' + formatNum(RAW_MATTER_CAP);
    }

    // Raw Matter progress bar
    var matterBarEl = $('dd-matter-bar');
    if (matterBarEl) {
      matterBarEl.style.width = (state.rawMatter / RAW_MATTER_CAP * 100) + '%';
    }

    // Button states
    var btnHarvester = $('dd-buy-harvester');
    if (btnHarvester) {
      btnHarvester.disabled = !harvesterUnlocked || state.funds < state.harvesterDroneCost;
      btnHarvester.style.display = harvesterUnlocked ? '' : 'none';
    }

    var btnWireDrone = $('dd-buy-wire-drone');
    if (btnWireDrone) {
      btnWireDrone.disabled = !wireDroneUnlocked || state.funds < state.wireDroneCost;
      btnWireDrone.style.display = wireDroneUnlocked ? '' : 'none';
    }

    // Hide stat rows for unlocked types only
    var harvesterRow = harvesterCountEl ? harvesterCountEl.closest('.stat-row') : null;
    if (harvesterRow) harvesterRow.style.display = harvesterUnlocked ? '' : 'none';

    var wireDroneRow = wireDroneCountEl ? wireDroneCountEl.closest('.stat-row') : null;
    if (wireDroneRow) wireDroneRow.style.display = wireDroneUnlocked ? '' : 'none';
  }

  // ==================== PUSH PROJECTS TO GLOBAL UPGRADES ARRAY ====================
  function pushProjects() {
    // dd1: Harvester Drones unlock
    upgrades.push({
      id: 'dd1',
      name: 'Harvester Drones',
      desc: 'Develop specialized drones that gather raw matter from the environment.',
      opsCost: 25000,
      creativityCost: 0,
      moneyCost: 0,
      req: function () { return state.stage >= 2 && !harvesterUnlocked; },
      effect: function () {
        harvesterUnlocked = true;
        addLog('Harvester Drones unlocked! Build them to gather raw matter.', 'milestone');
      },
    });

    // dd2: Wire Drones unlock
    upgrades.push({
      id: 'dd2',
      name: 'Wire Drones',
      desc: 'Develop specialized drones that convert raw matter into wire.',
      opsCost: 25000,
      creativityCost: 0,
      moneyCost: 0,
      req: function () { return state.stage >= 2 && !wireDroneUnlocked; },
      effect: function () {
        wireDroneUnlocked = true;
        addLog('Wire Drones unlocked! Build them to convert raw matter into wire.', 'milestone');
      },
    });

    // dd3: Nanoscale Wire Production — wire drones 3x effective
    upgrades.push({
      id: 'dd3',
      name: 'Nanoscale Wire Production',
      desc: 'Wire Drones are 3x more effective at converting matter to wire.',
      opsCost: 35000,
      creativityCost: 20,
      moneyCost: 0,
      req: function () { return wireDroneUnlocked && state.wireDrones >= 3; },
      effect: function () {
        wireDroneMultiplier *= 3;
        addLog('Nanoscale Wire Production online! Wire Drones 3x effective.', 'milestone');
      },
    });

    // dd4: Matter Reclamation — harvester drones 3x effective
    upgrades.push({
      id: 'dd4',
      name: 'Matter Reclamation',
      desc: 'Harvester Drones are 3x more effective at gathering raw matter.',
      opsCost: 50000,
      creativityCost: 40,
      moneyCost: 0,
      req: function () { return harvesterUnlocked && state.harvesterDrones >= 3; },
      effect: function () {
        harvesterMultiplier *= 3;
        addLog('Matter Reclamation online! Harvester Drones 3x effective.', 'milestone');
      },
    });
  }

  // ==================== VISIBILITY CHECK ====================
  function startVisibilityCheck() {
    setInterval(function () {
      if (!panelElement) return;

      var shouldShow = state.stage >= 2 && (harvesterUnlocked || wireDroneUnlocked);

      if (shouldShow && !panelVisible) {
        panelVisible = true;
        panelElement.style.display = '';
        addLog('Specialized Drones panel online.', 'milestone');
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
      renderPanel();
    }, 100);
  }

  // ==================== INITIALIZATION ====================
  function initDualDrones() {
    // Build the panel DOM
    buildPanel();

    // Push projects to the global upgrades array
    pushProjects();

    // Start the mechanics loop (100ms)
    startMechanicsLoop();

    // Start the visibility check interval
    startVisibilityCheck();

    // Start the render loop
    startRenderLoop();

    // If already unlocked (e.g., loaded from save), restore state
    if (state.stage >= 2) {
      if (state.purchasedUpgrades && state.purchasedUpgrades.has('dd1')) {
        harvesterUnlocked = true;
      }
      if (state.purchasedUpgrades && state.purchasedUpgrades.has('dd2')) {
        wireDroneUnlocked = true;
      }
      if (state.purchasedUpgrades && state.purchasedUpgrades.has('dd3')) {
        wireDroneMultiplier *= 3;
      }
      if (state.purchasedUpgrades && state.purchasedUpgrades.has('dd4')) {
        harvesterMultiplier *= 3;
      }
      if (harvesterUnlocked || wireDroneUnlocked) {
        panelVisible = true;
        if (panelElement) panelElement.style.display = '';
      }
    }

    console.log('[PaperChips] Dual Drones (Harvester + Wire) module initialized.');
  }

  // ==================== AUTO-INIT ====================
  initDualDrones();

})();
