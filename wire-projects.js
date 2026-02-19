// ==================== WIRE-PROJECTS.JS ====================
// Wire extrusion upgrade chain for PaperChips game.
// Loaded AFTER the main game script. Accesses globals:
//   state, $, addLog, upgrades, updateWireCostDisplay

(function () {
  'use strict';

  // ==================== WIRE EXTRUSION PROJECTS ====================

  function pushWireProjects() {
    // 1. Improved Wire Extrusion — +50% wire per spool
    upgrades.push({
      id: 'wp1',
      name: 'Improved Wire Extrusion',
      desc: '+50% wire per spool',
      opsCost: 1750,
      creativityCost: 0,
      moneyCost: 0,
      req: function () { return state.totalClips >= 1000; },
      effect: function () {
        state.wireMax = Math.round(state.wireMax * 1.5);
        if (typeof updateWireCostDisplay === 'function') updateWireCostDisplay();
        addLog('Improved Wire Extrusion online! Wire per spool +50%.', 'milestone');
      },
    });

    // 2. Optimized Wire Extrusion — +75% wire per spool
    upgrades.push({
      id: 'wp2',
      name: 'Optimized Wire Extrusion',
      desc: '+75% wire per spool',
      opsCost: 3500,
      creativityCost: 0,
      moneyCost: 0,
      req: function () { return state.purchasedUpgrades.has('wp1'); },
      effect: function () {
        state.wireMax = Math.round(state.wireMax * 1.75);
        if (typeof updateWireCostDisplay === 'function') updateWireCostDisplay();
        addLog('Optimized Wire Extrusion online! Wire per spool +75%.', 'milestone');
      },
    });

    // 3. Microlattice Shapecasting — +100% wire per spool
    upgrades.push({
      id: 'wp3',
      name: 'Microlattice Shapecasting',
      desc: '+100% wire per spool',
      opsCost: 7500,
      creativityCost: 15,
      moneyCost: 0,
      req: function () { return state.totalClips >= 5000; },
      effect: function () {
        state.wireMax = Math.round(state.wireMax * 2);
        if (typeof updateWireCostDisplay === 'function') updateWireCostDisplay();
        addLog('Microlattice Shapecasting online! Wire per spool +100%.', 'milestone');
      },
    });

    // 4. Spectral Froth Annealment — +200% wire per spool
    upgrades.push({
      id: 'wp4',
      name: 'Spectral Froth Annealment',
      desc: '+200% wire per spool',
      opsCost: 12000,
      creativityCost: 30,
      moneyCost: 0,
      req: function () { return state.totalClips >= 15000; },
      effect: function () {
        state.wireMax = Math.round(state.wireMax * 3);
        if (typeof updateWireCostDisplay === 'function') updateWireCostDisplay();
        addLog('Spectral Froth Annealment online! Wire per spool +200%.', 'milestone');
      },
    });

    // 5. Quantum Foam Annealment — +1000% wire per spool
    upgrades.push({
      id: 'wp5',
      name: 'Quantum Foam Annealment',
      desc: '+1000% wire per spool',
      opsCost: 15000,
      creativityCost: 50,
      moneyCost: 0,
      req: function () { return state.totalClips >= 50000; },
      effect: function () {
        state.wireMax = Math.round(state.wireMax * 11);
        if (typeof updateWireCostDisplay === 'function') updateWireCostDisplay();
        addLog('Quantum Foam Annealment online! Wire per spool +1000%.', 'milestone');
      },
    });

    // 6. Beg for More Wire — emergency wire resupply (costs 1 trust)
    upgrades.push({
      id: 'wp6',
      name: 'Beg for More Wire',
      desc: 'Emergency wire resupply: +5000 wire (costs 1 Trust)',
      opsCost: 0,
      creativityCost: 0,
      moneyCost: 0,
      req: function () {
        var usedTrust = state.processors + state.memory - 2;
        return state.wire < 50 && state.trust > usedTrust;
      },
      effect: function () {
        state.trust--;
        state.wire += 5000;
        if (typeof updateWireCostDisplay === 'function') updateWireCostDisplay();
        addLog('Wire resupply received! +5000 wire (1 Trust spent).', 'milestone');
      },
    });
  }

  // ==================== INITIALIZATION ====================

  function initWireProjects() {
    pushWireProjects();
    console.log('[PaperChips] Wire extrusion projects initialized.');
  }

  // ==================== AUTO-INIT ====================
  initWireProjects();

})();
