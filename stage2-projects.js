// ==================== STAGE2-PROJECTS.JS ====================
// Deeper Stage 2 projects for PaperChips game.
// Drone flocking, factory upgrades, momentum, and clip enfolding.
// Loaded after stages.js. Accesses globals:
//   state, $, addLog, formatNum, upgrades

(function () {
  'use strict';

  // ==================== LOCAL TRACKING STATE ====================
  var lastDroneCount = 0;
  var lastFactoryCount = 0;
  var adversarialDroneMultiplier = 1;
  var supplyChainFactoryMultiplier = 1;
  var momentumActive = false;
  var tothButtonCreated = false;

  // ==================== HELPER: WRAP buyDrone FOR ADVERSARIAL COHESION ====================
  // When adversarialCohesion is enabled, each new drone multiplies all drones by 1.1x.
  // We wrap the global buyDrone if it exists so the multiplier is applied on purchase.

  var originalBuyDrone = null;
  var buyDroneWrapped = false;

  function wrapBuyDrone() {
    if (buyDroneWrapped) return;
    if (typeof window.buyDrone === 'function') {
      originalBuyDrone = window.buyDrone;
      window.buyDrone = function () {
        var dronesBefore = state.drones;
        originalBuyDrone.apply(this, arguments);
        if (state.drones > dronesBefore && state.adversarialCohesion) {
          adversarialDroneMultiplier *= 1.1;
          addLog('Adversarial Cohesion: drone swarm synergy increased to ' +
            adversarialDroneMultiplier.toFixed(2) + 'x');
        }
      };
      buyDroneWrapped = true;
    }
  }

  // ==================== TOTH TUBULUE ENFOLDING BUTTON ====================
  function createTothButton() {
    if (tothButtonCreated) return;
    var panel = $('stage2-panel');
    if (!panel) return;
    tothButtonCreated = true;

    var separator = document.createElement('div');
    separator.className = 'separator';
    panel.appendChild(separator);

    var btn = document.createElement('button');
    btn.id = 's2p8-fold-btn';
    btn.innerHTML = 'Fold Clips (1000 &rarr; 1100) <span class="cost">1000 clips</span>';
    btn.addEventListener('click', function () {
      // Require 1000 unsold clips to fold
      if (state.unsold >= 1000) {
        state.unsold -= 1000;
        // Produce 1100 clips (net gain of 100)
        state.unsold += 1100;
        state.clips += 100;
        state.totalClips += 100;
        addLog('Clip enfolding complete: 1000 clips folded into 1100.');
      }
    });
    panel.appendChild(btn);
  }

  // ==================== PROJECT DEFINITIONS ====================

  function pushStage2Projects() {
    // 1. Drone Flocking: Collision Avoidance
    upgrades.push({
      id: 's2p1',
      name: 'Drone Flocking: Collision Avoidance',
      desc: 'All drones 100x more effective',
      opsCost: 80000,
      creativityCost: 40,
      moneyCost: 0,
      req: function () {
        return state.stage >= 2 && state.drones >= 10;
      },
      effect: function () {
        // Apply 100x drone multiplier via the stage2Loop's drone production.
        // We store the multiplier on state so stages.js can pick it up,
        // or we directly apply it through the ongoing effects interval.
        state.s2p1DroneBoost = 100;
        addLog('Drone Flocking: Collision Avoidance online! Drones 100x effective.', 'milestone');
      },
    });

    // 2. Drone Flocking: Alignment
    upgrades.push({
      id: 's2p2',
      name: 'Drone Flocking: Alignment',
      desc: 'All drones another 10x more effective',
      opsCost: 100000,
      creativityCost: 60,
      moneyCost: 0,
      req: function () {
        return state.purchasedUpgrades.has('s2p1');
      },
      effect: function () {
        state.s2p2DroneBoost = 10;
        addLog('Drone Flocking: Alignment online! Drones another 10x effective.', 'milestone');
      },
    });

    // 3. Drone Flocking: Adversarial Cohesion
    var s2p3Cost = { ops: 50000, creativity: 0 };
    upgrades.push({
      id: 's2p3',
      name: 'Drone Flocking: Adversarial Cohesion',
      desc: 'Each new drone multiplies all drones by 1.1x',
      opsCost: s2p3Cost.ops,
      creativityCost: s2p3Cost.creativity,
      moneyCost: 0,
      req: function () {
        // Require yomi >= 500 if yomi system is available, otherwise just ops
        if (typeof state.yomi !== 'undefined' && state.yomi < 500) return false;
        return state.stage >= 2 && state.drones >= 20;
      },
      effect: function () {
        state.adversarialCohesion = true;
        lastDroneCount = state.drones;
        // Wrap the global buyDrone to apply multiplier on each purchase
        wrapBuyDrone();
        addLog('Adversarial Cohesion active! Each new drone strengthens the entire swarm.', 'milestone');
      },
    });

    // 4. Momentum
    upgrades.push({
      id: 's2p4',
      name: 'Momentum',
      desc: 'Drones and factories +50% effectiveness while power > 50%',
      opsCost: 0,
      creativityCost: 20000,
      moneyCost: 0,
      req: function () {
        return state.stage >= 2;
      },
      effect: function () {
        state.momentum = true;
        momentumActive = true;
        addLog('Momentum online! Production boosted while power is above 50%.', 'milestone');
      },
    });

    // 5. Upgraded Factories
    upgrades.push({
      id: 's2p5',
      name: 'Upgraded Factories',
      desc: 'Factories 10x more effective',
      opsCost: 80000,
      creativityCost: 50,
      moneyCost: 0,
      req: function () {
        return state.stage >= 2 && state.factories >= 3;
      },
      effect: function () {
        state.s2p5FactoryBoost = 10;
        addLog('Upgraded Factories online! Factories 10x effective.', 'milestone');
      },
    });

    // 6. Hyperspeed Factories
    upgrades.push({
      id: 's2p6',
      name: 'Hyperspeed Factories',
      desc: 'Factories another 10x more effective',
      opsCost: 85000,
      creativityCost: 80,
      moneyCost: 0,
      req: function () {
        return state.purchasedUpgrades.has('s2p5');
      },
      effect: function () {
        state.s2p6FactoryBoost = 10;
        addLog('Hyperspeed Factories online! Factories another 10x effective.', 'milestone');
      },
    });

    // 7. Self-correcting Supply Chain
    upgrades.push({
      id: 's2p7',
      name: 'Self-correcting Supply Chain',
      desc: 'Each new factory multiplies all factories by 2x',
      opsCost: 120000,
      creativityCost: 100,
      moneyCost: 0,
      req: function () {
        return state.stage >= 2 && state.factories >= 5;
      },
      effect: function () {
        state.supplyChain = true;
        lastFactoryCount = state.factories;
        addLog('Self-correcting Supply Chain active! Each new factory doubles the output of all.', 'milestone');
      },
    });

    // 8. Toth Tubulue Enfolding
    upgrades.push({
      id: 's2p8',
      name: 'T\u00f3th Tubulue Enfolding',
      desc: 'Enable clip enfolding: convert 1000 clips into 1100 clips',
      opsCost: 45000,
      creativityCost: 30,
      moneyCost: 0,
      req: function () {
        return state.stage >= 2 && state.totalClips >= 500000;
      },
      effect: function () {
        state.tothEnfolding = true;
        createTothButton();
        addLog('T\u00f3th Tubulue Enfolding online! Clip-to-clip conversion enabled.', 'milestone');
      },
    });
  }

  // ==================== ONGOING EFFECTS INTERVAL ====================
  // Applies multipliers from adversarialCohesion, momentum, supplyChain,
  // and the static drone/factory boosts to the stage2 production loop.
  //
  // The stage2Loop in stages.js computes:
  //   droneClips  = drones * 100 * droneMultiplier * dt
  //   factoryClips = factories * 1000 * factoryMultiplier * dt
  //
  // Since droneMultiplier and factoryMultiplier are local to stages.js IIFE,
  // we cannot directly modify them. Instead, we apply our multipliers by
  // adjusting clip counts directly every second.

  var effectsInterval = null;
  var lastEffectTime = 0;

  function startEffectsLoop() {
    if (effectsInterval) return;
    lastEffectTime = Date.now();

    effectsInterval = setInterval(function () {
      if (state.stage < 2) return;

      var now = Date.now();
      var dt = (now - lastEffectTime) / 1000;
      lastEffectTime = now;
      if (dt > 2) dt = 2; // Clamp to prevent huge jumps

      // ---- Calculate combined drone multiplier from our projects ----
      var droneBoost = 1;
      if (state.s2p1DroneBoost) droneBoost *= state.s2p1DroneBoost;  // 100x
      if (state.s2p2DroneBoost) droneBoost *= state.s2p2DroneBoost;  // 10x
      if (state.adversarialCohesion) droneBoost *= adversarialDroneMultiplier;

      // ---- Calculate combined factory multiplier from our projects ----
      var factoryBoost = 1;
      if (state.s2p5FactoryBoost) factoryBoost *= state.s2p5FactoryBoost; // 10x
      if (state.s2p6FactoryBoost) factoryBoost *= state.s2p6FactoryBoost; // 10x
      if (state.supplyChain) factoryBoost *= supplyChainFactoryMultiplier;

      // ---- Momentum: +50% to both while power > 50% of max ----
      var momentumBonus = 1;
      if (momentumActive && state.power > state.powerMax * 0.5) {
        momentumBonus = 1.5;
      }

      // ---- Apply bonus clips (subtract 1x because stages.js already did the base) ----
      // Drone bonus production: stages.js gives drones * 100 * droneMultiplier.
      // We want the total to be drones * 100 * droneMultiplier * droneBoost * momentumBonus.
      // So the extra production is drones * 100 * (droneBoost * momentumBonus - 1).
      // Note: We assume stages.js droneMultiplier starts at 1 and may be changed by
      // its own upgrades. Our boosts stack multiplicatively on top.

      var droneExtraFactor = droneBoost * momentumBonus - 1;
      if (droneExtraFactor > 0 && state.drones > 0) {
        var extraDroneClips = state.drones * 100 * droneExtraFactor * dt;
        state.clips += extraDroneClips;
        state.totalClips += extraDroneClips;
        state.unsold += extraDroneClips;
      }

      // Factory bonus production: stages.js gives factories * 1000 * factoryMultiplier
      // when power is sufficient. We only add extra if power > 0 and factories > 0.
      var factoryExtraFactor = factoryBoost * momentumBonus - 1;
      if (factoryExtraFactor > 0 && state.factories > 0 && state.power > 0) {
        var extraFactoryClips = state.factories * 1000 * factoryExtraFactor * dt;
        state.clips += extraFactoryClips;
        state.totalClips += extraFactoryClips;
        state.unsold += extraFactoryClips;
      }

      // ---- Track factory count changes for supplyChain ----
      if (state.supplyChain && state.factories > lastFactoryCount) {
        var newFactories = state.factories - lastFactoryCount;
        for (var i = 0; i < newFactories; i++) {
          supplyChainFactoryMultiplier *= 2;
        }
        addLog('Supply Chain synergy: factory output now ' +
          supplyChainFactoryMultiplier.toFixed(0) + 'x');
        lastFactoryCount = state.factories;
      }

      // ---- Track drone count changes for adversarialCohesion (fallback) ----
      // This handles cases where buyDrone is not a global function
      // (e.g., it is only accessible inside stages.js IIFE).
      if (state.adversarialCohesion && state.drones > lastDroneCount) {
        if (!buyDroneWrapped) {
          var newDrones = state.drones - lastDroneCount;
          for (var j = 0; j < newDrones; j++) {
            adversarialDroneMultiplier *= 1.1;
          }
          addLog('Adversarial Cohesion: drone swarm synergy increased to ' +
            adversarialDroneMultiplier.toFixed(2) + 'x');
        }
        lastDroneCount = state.drones;
      }

      // ---- Update Toth fold button state ----
      if (state.tothEnfolding) {
        var foldBtn = $('s2p8-fold-btn');
        if (foldBtn) {
          foldBtn.disabled = state.unsold < 1000;
        }
        // Ensure button exists (panel may have been rebuilt)
        if (!foldBtn && $('stage2-panel')) {
          createTothButton();
        }
      }

    }, 1000);
  }

  // ==================== INITIALIZATION ====================

  function initStage2Projects() {
    // Initialize state tracking properties
    if (state.adversarialCohesion === undefined) state.adversarialCohesion = false;
    if (state.momentum === undefined) state.momentum = false;
    if (state.supplyChain === undefined) state.supplyChain = false;
    if (state.tothEnfolding === undefined) state.tothEnfolding = false;
    if (state.s2p1DroneBoost === undefined) state.s2p1DroneBoost = 0;
    if (state.s2p2DroneBoost === undefined) state.s2p2DroneBoost = 0;
    if (state.s2p5FactoryBoost === undefined) state.s2p5FactoryBoost = 0;
    if (state.s2p6FactoryBoost === undefined) state.s2p6FactoryBoost = 0;

    // Push all projects to the global upgrades array
    pushStage2Projects();

    // Restore ongoing effects from save state
    if (state.adversarialCohesion) {
      lastDroneCount = state.drones || 0;
      wrapBuyDrone();
    }
    if (state.momentum) {
      momentumActive = true;
    }
    if (state.supplyChain) {
      lastFactoryCount = state.factories || 0;
    }
    if (state.tothEnfolding && $('stage2-panel')) {
      createTothButton();
    }

    // Start the ongoing effects loop
    startEffectsLoop();

    console.log('[PaperChips] Stage 2 projects initialized.');
  }

  // ==================== AUTO-INIT ====================
  initStage2Projects();

})();
