// ==================== PRODUCTION-PROJECTS.JS ====================
// AutoClipper and MegaClipper upgrade tiers for Stage 1.
// Loaded after main game script. Accesses globals:
//   state, $, addLog, upgrades, autoBonus, megaBonus

(function () {
  'use strict';

  // ==================== PRODUCTION UPGRADE DEFINITIONS ====================

  var productionProjects = [
    {
      id: 'pp1',
      name: 'Improved AutoClippers',
      desc: 'AutoClippers are 25% more effective',
      opsCost: 750,
      creativityCost: 0,
      moneyCost: 0,
      req: function () {
        return state.autoClippers >= 5;
      },
      effect: function () {
        autoBonus *= 1.25;
        addLog('Improved AutoClippers installed. Production boosted by 25%.', 'milestone');
      },
    },
    {
      id: 'pp2',
      name: 'Even Better AutoClippers',
      desc: 'AutoClippers are 50% more effective',
      opsCost: 2500,
      creativityCost: 10,
      moneyCost: 0,
      req: function () {
        return state.purchasedUpgrades.has('pp1') && state.autoClippers >= 15;
      },
      effect: function () {
        autoBonus *= 1.5;
        addLog('Even Better AutoClippers online. Production boosted by 50%.', 'milestone');
      },
    },
    {
      id: 'pp3',
      name: 'Optimized AutoClippers',
      desc: 'AutoClippers are 75% more effective',
      opsCost: 5000,
      creativityCost: 25,
      moneyCost: 0,
      req: function () {
        return state.purchasedUpgrades.has('pp2');
      },
      effect: function () {
        autoBonus *= 1.75;
        addLog('Optimized AutoClippers deployed. Production boosted by 75%.', 'milestone');
      },
    },
    {
      id: 'pp4',
      name: 'Hadwiger Clip Diagrams',
      desc: 'AutoClippers are 5x more effective',
      opsCost: 6000,
      creativityCost: 40,
      moneyCost: 0,
      req: function () {
        return state.totalClips >= 10000;
      },
      effect: function () {
        autoBonus *= 5;
        addLog('Hadwiger Clip Diagrams applied. AutoClippers boosted 5x!', 'milestone');
      },
    },
    {
      id: 'pp5',
      name: 'Improved MegaClippers',
      desc: 'MegaClippers are 25% more effective',
      opsCost: 14000,
      creativityCost: 20,
      moneyCost: 0,
      req: function () {
        return state.megaClippers >= 1;
      },
      effect: function () {
        megaBonus *= 1.25;
        addLog('Improved MegaClippers installed. Mega production boosted by 25%.', 'milestone');
      },
    },
    {
      id: 'pp6',
      name: 'Even Better MegaClippers',
      desc: 'MegaClippers are 50% more effective',
      opsCost: 17000,
      creativityCost: 40,
      moneyCost: 0,
      req: function () {
        return state.purchasedUpgrades.has('pp5');
      },
      effect: function () {
        megaBonus *= 1.5;
        addLog('Even Better MegaClippers online. Mega production boosted by 50%.', 'milestone');
      },
    },
    {
      id: 'pp7',
      name: 'Optimized MegaClippers',
      desc: 'MegaClippers are 2x more effective',
      opsCost: 19500,
      creativityCost: 60,
      moneyCost: 0,
      req: function () {
        return state.purchasedUpgrades.has('pp6');
      },
      effect: function () {
        megaBonus *= 2;
        addLog('Optimized MegaClippers deployed. Mega production doubled!', 'milestone');
      },
    },
    {
      id: 'pp8',
      name: 'Clip Factory Blueprints',
      desc: 'AutoClippers and MegaClippers are 3x more effective',
      opsCost: 25000,
      creativityCost: 80,
      moneyCost: 0,
      req: function () {
        return state.totalClips >= 100000;
      },
      effect: function () {
        autoBonus *= 3;
        megaBonus *= 3;
        addLog('Clip Factory Blueprints activated. All clippers boosted 3x!', 'milestone');
      },
    },
  ];

  // ==================== INITIALIZATION ====================

  function init() {
    for (var i = 0; i < productionProjects.length; i++) {
      upgrades.push(productionProjects[i]);
    }
  }

  // ==================== AUTO-INIT ====================

  init();

})();
