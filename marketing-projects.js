// ==================== MARKETING-PROJECTS.JS — Marketing Upgrade Chain ====================
// Loaded AFTER the main game script. Accesses globals:
//   state, $, addLog, upgrades, marketingBonus, baseDemandBoost

(function () {
  'use strict';

  // ==================== PUSH MARKETING PROJECTS TO GLOBAL ARRAY ====================

  upgrades.push(
    {
      id: 'mp1',
      name: 'Lexical Processing',
      desc: 'Marketing bonus doubled. Requires Marketing Level 4.',
      opsCost: 5000,
      creativityCost: 20,
      moneyCost: 0,
      req: function () { return state.marketingLevel >= 4; },
      effect: function () {
        marketingBonus *= 2;
        addLog('Lexical Processing complete. Marketing bonus doubled.', 'milestone');
      },
    },
    {
      id: 'mp2',
      name: 'Combinatory Harmonics',
      desc: 'Base demand boost +20. Requires 5,000 total clips.',
      opsCost: 8000,
      creativityCost: 40,
      moneyCost: 0,
      req: function () { return state.totalClips >= 5000; },
      effect: function () {
        baseDemandBoost += 20;
        addLog('Combinatory Harmonics activated. Demand surges.', 'milestone');
      },
    },
    {
      id: 'mp3',
      name: 'Full Monopoly',
      desc: 'Instantly gain $10,000 and +3 Trust. Requires $50,000 total revenue.',
      opsCost: 15000,
      creativityCost: 60,
      moneyCost: 0,
      req: function () { return state.revenue >= 50000; },
      effect: function () {
        state.funds += 10000;
        state.trust += 3;
        addLog('Full Monopoly achieved! +$10,000 and +3 Trust.', 'milestone');
      },
    },
    {
      id: 'mp4',
      name: 'Liminal Desire',
      desc: 'Base demand boost +30 and marketing bonus x1.5. Requires 50,000 total clips.',
      opsCost: 20000,
      creativityCost: 80,
      moneyCost: 0,
      req: function () { return state.totalClips >= 50000; },
      effect: function () {
        baseDemandBoost += 30;
        marketingBonus *= 1.5;
        addLog('Liminal Desire unlocked. Demand and marketing amplified.', 'milestone');
      },
    },
    {
      id: 'mp5',
      name: 'Viral Marketing',
      desc: 'Every sale generates 0.1% more demand permanently. Requires Marketing Level 7.',
      opsCost: 10000,
      creativityCost: 50,
      moneyCost: 0,
      req: function () { return state.marketingLevel >= 7; },
      effect: function () {
        state.viralMarketing = true;
        addLog('Viral Marketing deployed. Demand grows with every sale.', 'milestone');
      },
    },
    {
      id: 'mp6',
      name: 'Subliminal Messaging',
      desc: 'Demand can never fall below 50%. Requires 200,000 total clips.',
      opsCost: 30000,
      creativityCost: 100,
      moneyCost: 0,
      req: function () { return state.totalClips >= 200000; },
      effect: function () {
        state.subliminalMin = 50;
        addLog('Subliminal Messaging active. Demand floor set to 50%.', 'milestone');
      },
    }
  );

  // ==================== VIRAL MARKETING — PASSIVE DEMAND GROWTH ====================
  // When viralMarketing is active, baseDemandBoost increases by 0.01 per second.

  setInterval(function () {
    if (state.viralMarketing) {
      baseDemandBoost += 0.01;
    }
  }, 1000);

  // ==================== SUBLIMINAL MESSAGING — DEMAND FLOOR ENFORCEMENT ====================
  // The main game's updateDemand clamps demand to min 1. This post-check interval
  // overrides that by ensuring demand never drops below subliminalMin.

  setInterval(function () {
    if (state.subliminalMin && state.demand < state.subliminalMin) {
      state.demand = state.subliminalMin;
    }
  }, 1000);

  // ==================== INITIALIZATION ====================
  console.log('[PaperChips] Marketing Projects module initialized.');

})();
