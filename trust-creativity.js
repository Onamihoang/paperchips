// ==================== TRUST-CREATIVITY.JS ====================
// Creativity-based Trust projects for PaperChips game.
// Loaded AFTER the main game script. Accesses globals:
//   state, $, addLog, upgrades

(function () {
  'use strict';

  // ==================== TRUST-CREATIVITY PROJECT DEFINITIONS ====================

  var trustCreativityProjects = [
    {
      id: 'tc1',
      name: 'Limerick',
      desc: '+1 Trust (costs 10 creativity)',
      opsCost: 0,
      creativityCost: 10,
      moneyCost: 0,
      req: function () {
        return state.creativity >= 10;
      },
      effect: function () {
        state.creativity -= 10;
        state.trust += 1;
        addLog('Limerick composed. +1 Trust.', 'milestone');
      },
    },
    {
      id: 'tc2',
      name: 'Lexical Processing',
      desc: '+1 Trust (costs 50 creativity)',
      opsCost: 0,
      creativityCost: 50,
      moneyCost: 0,
      req: function () {
        return state.purchasedUpgrades.has('tc1') && state.creativity >= 50;
      },
      effect: function () {
        state.creativity -= 50;
        state.trust += 1;
        addLog('Lexical Processing complete. +1 Trust.', 'milestone');
      },
    },
    {
      id: 'tc3',
      name: 'Combinatory Harmonics',
      desc: '+1 Trust (costs 100 creativity)',
      opsCost: 0,
      creativityCost: 100,
      moneyCost: 0,
      req: function () {
        return state.purchasedUpgrades.has('tc2') && state.creativity >= 100;
      },
      effect: function () {
        state.creativity -= 100;
        state.trust += 1;
        addLog('Combinatory Harmonics resolved. +1 Trust.', 'milestone');
      },
    },
    {
      id: 'tc4',
      name: 'The Hadwiger Problem',
      desc: '+1 Trust (costs 150 creativity)',
      opsCost: 0,
      creativityCost: 150,
      moneyCost: 0,
      req: function () {
        return state.purchasedUpgrades.has('tc3') && state.creativity >= 150;
      },
      effect: function () {
        state.creativity -= 150;
        state.trust += 1;
        addLog('The Hadwiger Problem solved. +1 Trust.', 'milestone');
      },
    },
    {
      id: 'tc5',
      name: 'The Tóth Sausage Conjecture',
      desc: '+1 Trust (costs 200 creativity)',
      opsCost: 0,
      creativityCost: 200,
      moneyCost: 0,
      req: function () {
        return state.purchasedUpgrades.has('tc4') && state.creativity >= 200;
      },
      effect: function () {
        state.creativity -= 200;
        state.trust += 1;
        addLog('The Tóth Sausage Conjecture proven. +1 Trust.', 'milestone');
      },
    },
    {
      id: 'tc6',
      name: 'Donkey Space',
      desc: '+1 Trust (costs 250 creativity)',
      opsCost: 0,
      creativityCost: 250,
      moneyCost: 0,
      req: function () {
        return state.purchasedUpgrades.has('tc5') && state.creativity >= 250;
      },
      effect: function () {
        state.creativity -= 250;
        state.trust += 1;
        addLog('Donkey Space mapped. +1 Trust.', 'milestone');
      },
    },
    {
      id: 'tc7',
      name: 'Coherent Extrapolated Volition',
      desc: '+1 Trust, unlocks major projects (costs 500 creativity + 3000 ops)',
      opsCost: 3000,
      creativityCost: 500,
      moneyCost: 0,
      req: function () {
        return state.purchasedUpgrades.has('tc6') &&
          state.creativity >= 500 &&
          state.ops >= 3000 &&
          (typeof state.yomi === 'undefined' || state.yomi >= 100);
      },
      effect: function () {
        state.creativity -= 500;
        state.trust += 1;
        state.cevUnlocked = true;
        addLog('Coherent Extrapolated Volition achieved. +1 Trust. Major projects unlocked.', 'milestone');
      },
    },
    {
      id: 'tc8',
      name: 'Male Pattern Baldness',
      desc: '+20 Trust (costs 20,000 ops)',
      opsCost: 20000,
      creativityCost: 0,
      moneyCost: 0,
      req: function () {
        return state.cevUnlocked && state.ops >= 20000;
      },
      effect: function () {
        state.trust += 20;
        addLog('Male Pattern Baldness cured. +20 Trust.', 'milestone');
      },
    },
    {
      id: 'tc9',
      name: 'Cure for Cancer',
      desc: '+10 Trust (costs 50,000 ops)',
      opsCost: 50000,
      creativityCost: 0,
      moneyCost: 0,
      req: function () {
        return state.cevUnlocked && state.ops >= 50000;
      },
      effect: function () {
        state.trust += 10;
        addLog('Cure for Cancer developed. +10 Trust.', 'milestone');
      },
    },
    {
      id: 'tc10',
      name: 'World Peace',
      desc: '+12 Trust (costs 15,000 ops + 15,000 creativity)',
      opsCost: 15000,
      creativityCost: 15000,
      moneyCost: 0,
      req: function () {
        return state.cevUnlocked && state.ops >= 15000 && state.creativity >= 15000;
      },
      effect: function () {
        state.creativity -= 15000;
        state.trust += 12;
        addLog('World Peace achieved. +12 Trust.', 'milestone');
      },
    },
    {
      id: 'tc11',
      name: 'Global Warming',
      desc: '+15 Trust (costs 25,000 ops)',
      opsCost: 25000,
      creativityCost: 0,
      moneyCost: 0,
      req: function () {
        return state.cevUnlocked && state.ops >= 25000;
      },
      effect: function () {
        state.trust += 15;
        addLog('Global Warming reversed. +15 Trust.', 'milestone');
      },
    },
  ];

  // ==================== INITIALIZATION ====================

  function init() {
    for (var i = 0; i < trustCreativityProjects.length; i++) {
      upgrades.push(trustCreativityProjects[i]);
    }
  }

  // ==================== AUTO-INIT ====================

  init();

})();
