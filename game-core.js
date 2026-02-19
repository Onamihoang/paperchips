/**
 * PaperChips - Core Game Logic (Extracted for Testing)
 *
 * This module exports pure game functions and state factory
 * so they can be unit tested independently of the DOM.
 */
'use strict';

function createInitialState() {
  return {
    clips: 0,
    totalClips: 0,
    unsold: 0,
    funds: 0,
    revenue: 0,
    price: 0.25,
    wire: 1000,
    wireMax: 1000,
    wireCost: 15,
    demand: 12,
    autoClippers: 0,
    autoCost: 5,
    megaClippers: 0,
    megaCost: 500,
    marketingLevel: 1,
    marketingCost: 100,
    trust: 2,
    processors: 1,
    memory: 1,
    ops: 0,
    opsMax: 1000,
    creativity: 0,
    portfolio: 0,
    investInput: 0,
    investPnl: 0,
    cps: 0,
    stage: 1,
    milestones: new Set(),
    purchasedUpgrades: new Set(),
  };
}

function createGameVars() {
  return {
    clipPerClick: 1,
    autoBonus: 1,
    megaBonus: 1,
    marketingBonus: 1,
    opsMultiplier: 1,
    baseDemandBoost: 0,
    autoWire: false,
    sellAccumulator: 0,
  };
}

function makeClip(state, vars) {
  const count = vars.clipPerClick;
  if (state.wire >= count) {
    state.wire -= count;
    state.clips += count;
    state.totalClips += count;
    state.unsold += count;
    return true;
  }
  return false;
}

function sellClips(state) {
  if (state.unsold <= 0) return 0;
  const demandRate = state.demand / 100;
  const sellAmount = Math.max(1, Math.floor(state.unsold * demandRate * 0.1));
  const toSell = Math.min(sellAmount, state.unsold);
  if (toSell > 0) {
    const earnings = toSell * state.price;
    state.funds += earnings;
    state.revenue += earnings;
    state.unsold -= toSell;
    return toSell;
  }
  return 0;
}

function updateDemand(state, vars) {
  const priceFactor = Math.max(0, (0.50 - state.price) * 80);
  const marketFactor = state.marketingLevel * 3 * vars.marketingBonus;
  state.demand = Math.min(100, Math.max(1, Math.floor(priceFactor + marketFactor + vars.baseDemandBoost)));
  return state.demand;
}

function buyWire(state) {
  if (state.funds >= state.wireCost) {
    state.funds -= state.wireCost;
    state.wire = Math.min(state.wire + 1000, state.wireMax);
    return true;
  }
  return false;
}

function buyAutoClipper(state) {
  if (state.funds >= state.autoCost) {
    state.funds -= state.autoCost;
    state.autoClippers++;
    state.autoCost = Math.round(state.autoCost * 1.15);
    return true;
  }
  return false;
}

function buyMegaClipper(state) {
  if (state.funds >= state.megaCost) {
    state.funds -= state.megaCost;
    state.megaClippers++;
    state.megaCost = Math.round(state.megaCost * 1.18);
    return true;
  }
  return false;
}

function upgradeMarketing(state, vars) {
  if (state.funds >= state.marketingCost) {
    state.funds -= state.marketingCost;
    state.marketingLevel++;
    state.marketingCost = Math.round(state.marketingCost * 1.6);
    updateDemand(state, vars);
    return true;
  }
  return false;
}

function adjustPrice(state, vars, delta) {
  state.price = Math.max(0.01, Math.round((state.price + delta) * 100) / 100);
  updateDemand(state, vars);
  return state.price;
}

function addProcessor(state) {
  const usedTrust = state.processors + state.memory - 2;
  if (state.trust > usedTrust) {
    state.processors++;
    return true;
  }
  return false;
}

function addMemory(state) {
  const usedTrust = state.processors + state.memory - 2;
  if (state.trust > usedTrust) {
    state.memory++;
    state.opsMax = state.memory * 1000;
    return true;
  }
  return false;
}

function investLow(state) {
  if (state.funds >= 100) {
    state.funds -= 100;
    state.investInput += 100;
    state.portfolio += 100;
    return true;
  }
  return false;
}

function investHigh(state) {
  if (state.funds >= 500) {
    state.funds -= 500;
    state.investInput += 500;
    state.portfolio += 500;
    return true;
  }
  return false;
}

function investWithdraw(state) {
  if (state.portfolio > 0) {
    state.funds += state.portfolio;
    state.investPnl += state.portfolio - state.investInput;
    state.investInput = 0;
    state.portfolio = 0;
    return true;
  }
  return false;
}

function simulateInvestments(state, dt) {
  if (state.portfolio > 0) {
    const volatility = 0.02;
    const drift = 0.001;
    const change = (drift + (Math.random() - 0.48) * volatility) * dt;
    state.portfolio = Math.max(0, state.portfolio * (1 + change));
    return state.portfolio;
  }
  return 0;
}

function checkMilestones(state) {
  const triggered = [];
  const m = [
    [100, 'Produced 100 paperclips', 0],
    [500, 'Produced 500 paperclips', 0],
    [1000, 'Produced 1,000 paperclips! +1 Trust', 1],
    [5000, 'Produced 5,000 paperclips! +1 Trust', 1],
    [10000, 'Produced 10,000 paperclips!', 0],
    [25000, '25,000 paperclips! +1 Trust', 1],
    [50000, '50,000 paperclips! +1 Trust', 1],
    [100000, '100,000 paperclips! +1 Trust', 1],
    [250000, '250,000 paperclips! +1 Trust', 1],
    [500000, '500,000 paperclips! +1 Trust', 1],
    [1000000, 'ONE MILLION PAPERCLIPS! +2 Trust', 2],
  ];

  m.forEach(([count, msg, trustGain]) => {
    if (state.totalClips >= count && !state.milestones.has(count)) {
      state.milestones.add(count);
      state.trust += trustGain;
      triggered.push({ count, msg, trustGain });
    }
  });
  return triggered;
}

function computeGameTick(state, vars, dt) {
  // Operations generation
  const opsGain = state.processors * 1 * vars.opsMultiplier * dt;
  state.ops = Math.min(state.ops + opsGain, state.opsMax);

  // Creativity generation
  if (state.memory > 1) {
    state.creativity += state.memory * 0.1 * dt;
  }

  // Auto-clippers
  const autoClips = state.autoClippers * vars.autoBonus * dt;
  const megaClips = state.megaClippers * 10 * vars.megaBonus * dt;
  const totalAutoClips = autoClips + megaClips;

  if (totalAutoClips > 0 && state.wire >= totalAutoClips) {
    state.wire -= totalAutoClips;
    state.clips += totalAutoClips;
    state.totalClips += totalAutoClips;
    state.unsold += totalAutoClips;
  }

  // CPS
  state.cps = Math.round(
    (state.autoClippers * vars.autoBonus + state.megaClippers * 10 * vars.megaBonus) * 10
  ) / 10;

  // Sell
  vars.sellAccumulator += dt;
  let sold = 0;
  if (vars.sellAccumulator >= 0.5) {
    sold = sellClips(state);
    vars.sellAccumulator = 0;
  }

  // Auto wire buyer
  if (vars.autoWire && state.wire < 100 && state.funds >= state.wireCost) {
    buyWire(state);
  }

  // Investments
  simulateInvestments(state, dt);

  // Demand
  updateDemand(state, vars);

  return { opsGain, totalAutoClips, sold };
}

function canAffordUpgrade(state, upgrade) {
  return (
    state.ops >= (upgrade.opsCost || 0) &&
    state.creativity >= (upgrade.creativityCost || 0) &&
    state.funds >= (upgrade.moneyCost || 0)
  );
}

function purchaseUpgrade(state, upgrade) {
  if (!canAffordUpgrade(state, upgrade)) return false;
  if (state.purchasedUpgrades.has(upgrade.id)) return false;
  state.ops -= upgrade.opsCost || 0;
  state.creativity -= upgrade.creativityCost || 0;
  if (upgrade.moneyCost) state.funds -= upgrade.moneyCost;
  state.purchasedUpgrades.add(upgrade.id);
  return true;
}

function formatNum(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1) + 'K';
  return n.toLocaleString();
}

function formatMoney(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  return n.toFixed(2);
}

module.exports = {
  createInitialState,
  createGameVars,
  makeClip,
  sellClips,
  updateDemand,
  buyWire,
  buyAutoClipper,
  buyMegaClipper,
  upgradeMarketing,
  adjustPrice,
  addProcessor,
  addMemory,
  investLow,
  investHigh,
  investWithdraw,
  simulateInvestments,
  checkMilestones,
  computeGameTick,
  canAffordUpgrade,
  purchaseUpgrade,
  formatNum,
  formatMoney,
};
