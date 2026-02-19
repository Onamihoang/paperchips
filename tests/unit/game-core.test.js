'use strict';

const {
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
} = require('../../game-core');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Returns a fresh (state, vars) pair for each test.  Every test that needs
 * game objects should call this in a beforeEach so mutations never leak.
 */
function freshGame() {
  return { state: createInitialState(), vars: createGameVars() };
}

// ---------------------------------------------------------------------------
// 1. State Initialization
// ---------------------------------------------------------------------------
describe('State Initialization', () => {
  describe('createInitialState()', () => {
    it('returns an object with all expected default values', () => {
      const s = createInitialState();

      expect(s.clips).toBe(0);
      expect(s.totalClips).toBe(0);
      expect(s.unsold).toBe(0);
      expect(s.funds).toBe(0);
      expect(s.revenue).toBe(0);
      expect(s.price).toBe(0.25);
      expect(s.wire).toBe(1000);
      expect(s.wireMax).toBe(1000);
      expect(s.wireCost).toBe(15);
      expect(s.demand).toBe(12);
      expect(s.autoClippers).toBe(0);
      expect(s.autoCost).toBe(5);
      expect(s.megaClippers).toBe(0);
      expect(s.megaCost).toBe(500);
      expect(s.marketingLevel).toBe(1);
      expect(s.marketingCost).toBe(100);
      expect(s.trust).toBe(2);
      expect(s.processors).toBe(1);
      expect(s.memory).toBe(1);
      expect(s.ops).toBe(0);
      expect(s.opsMax).toBe(1000);
      expect(s.creativity).toBe(0);
      expect(s.portfolio).toBe(0);
      expect(s.investInput).toBe(0);
      expect(s.investPnl).toBe(0);
      expect(s.cps).toBe(0);
      expect(s.stage).toBe(1);
    });

    it('initializes milestones as an empty Set', () => {
      const s = createInitialState();
      expect(s.milestones).toBeInstanceOf(Set);
      expect(s.milestones.size).toBe(0);
    });

    it('initializes purchasedUpgrades as an empty Set', () => {
      const s = createInitialState();
      expect(s.purchasedUpgrades).toBeInstanceOf(Set);
      expect(s.purchasedUpgrades.size).toBe(0);
    });

    it('returns independent objects (no shared references)', () => {
      const s1 = createInitialState();
      const s2 = createInitialState();

      // Mutate s1 and verify s2 is unaffected
      s1.clips = 999;
      s1.milestones.add(100);
      s1.purchasedUpgrades.add('test');

      expect(s2.clips).toBe(0);
      expect(s2.milestones.size).toBe(0);
      expect(s2.purchasedUpgrades.size).toBe(0);
    });
  });

  describe('createGameVars()', () => {
    it('returns an object with all expected default values', () => {
      const v = createGameVars();

      expect(v.clipPerClick).toBe(1);
      expect(v.autoBonus).toBe(1);
      expect(v.megaBonus).toBe(1);
      expect(v.marketingBonus).toBe(1);
      expect(v.opsMultiplier).toBe(1);
      expect(v.baseDemandBoost).toBe(0);
      expect(v.autoWire).toBe(false);
      expect(v.sellAccumulator).toBe(0);
    });

    it('returns independent objects (no shared references)', () => {
      const v1 = createGameVars();
      const v2 = createGameVars();

      v1.clipPerClick = 10;
      v1.autoWire = true;

      expect(v2.clipPerClick).toBe(1);
      expect(v2.autoWire).toBe(false);
    });
  });
});

// ---------------------------------------------------------------------------
// 2. Manufacturing - makeClip()
// ---------------------------------------------------------------------------
describe('Manufacturing - makeClip()', () => {
  let state, vars;

  beforeEach(() => {
    ({ state, vars } = freshGame());
  });

  it('returns true and creates a clip when wire is available', () => {
    expect(makeClip(state, vars)).toBe(true);
  });

  it('decrements wire by clipPerClick', () => {
    makeClip(state, vars);
    expect(state.wire).toBe(999);
  });

  it('increments clips, totalClips, and unsold by clipPerClick', () => {
    makeClip(state, vars);
    expect(state.clips).toBe(1);
    expect(state.totalClips).toBe(1);
    expect(state.unsold).toBe(1);
  });

  it('accumulates correctly over multiple calls', () => {
    for (let i = 0; i < 5; i++) makeClip(state, vars);
    expect(state.clips).toBe(5);
    expect(state.totalClips).toBe(5);
    expect(state.unsold).toBe(5);
    expect(state.wire).toBe(995);
  });

  it('works with clipPerClick > 1', () => {
    vars.clipPerClick = 5;
    makeClip(state, vars);
    expect(state.clips).toBe(5);
    expect(state.totalClips).toBe(5);
    expect(state.unsold).toBe(5);
    expect(state.wire).toBe(995);
  });

  it('returns false when wire is 0', () => {
    state.wire = 0;
    expect(makeClip(state, vars)).toBe(false);
    expect(state.clips).toBe(0);
    expect(state.wire).toBe(0);
  });

  it('returns false when wire < clipPerClick', () => {
    vars.clipPerClick = 5;
    state.wire = 4;
    expect(makeClip(state, vars)).toBe(false);
    // State should be unchanged
    expect(state.wire).toBe(4);
    expect(state.clips).toBe(0);
  });

  it('succeeds when wire exactly equals clipPerClick (boundary)', () => {
    vars.clipPerClick = 10;
    state.wire = 10;
    expect(makeClip(state, vars)).toBe(true);
    expect(state.wire).toBe(0);
    expect(state.clips).toBe(10);
  });

  it('does not mutate vars', () => {
    const originalVars = { ...vars };
    makeClip(state, vars);
    expect(vars).toEqual(originalVars);
  });
});

// ---------------------------------------------------------------------------
// 3. Sales - sellClips()
// ---------------------------------------------------------------------------
describe('Sales - sellClips()', () => {
  let state;

  beforeEach(() => {
    ({ state } = freshGame());
  });

  it('returns 0 when unsold is 0', () => {
    state.unsold = 0;
    expect(sellClips(state)).toBe(0);
  });

  it('sells clips when unsold > 0', () => {
    state.unsold = 100;
    state.demand = 50;
    const sold = sellClips(state);
    expect(sold).toBeGreaterThan(0);
  });

  it('calculates earnings as toSell * price', () => {
    state.unsold = 100;
    state.demand = 50;
    state.price = 0.30;
    const fundsBefore = state.funds;
    const sold = sellClips(state);
    expect(state.funds).toBeCloseTo(fundsBefore + sold * 0.30, 10);
  });

  it('updates funds, revenue, and unsold correctly', () => {
    state.unsold = 100;
    state.demand = 50;
    state.price = 1.00;
    const sold = sellClips(state);
    expect(state.funds).toBeCloseTo(sold * 1.00, 10);
    expect(state.revenue).toBeCloseTo(sold * 1.00, 10);
    expect(state.unsold).toBe(100 - sold);
  });

  it('sell amount is driven by demand rate', () => {
    state.unsold = 1000;
    state.price = 0.25;

    // Low demand -> fewer sales
    state.demand = 1;
    const soldLow = sellClips(state);

    // Reset
    state.unsold = 1000;
    state.funds = 0;
    state.revenue = 0;

    // High demand -> more sales
    state.demand = 100;
    const soldHigh = sellClips(state);

    expect(soldHigh).toBeGreaterThanOrEqual(soldLow);
  });

  it('sell amount formula: max(1, floor(unsold * (demand/100) * 0.1))', () => {
    state.unsold = 200;
    state.demand = 50;
    state.price = 0.10;
    // Expected: max(1, floor(200 * 0.5 * 0.1)) = max(1, floor(10)) = 10
    const sold = sellClips(state);
    expect(sold).toBe(10);
  });

  it('minimum sell amount is 1 when unsold > 0', () => {
    state.unsold = 1;
    state.demand = 1;
    // max(1, floor(1 * 0.01 * 0.1)) = max(1, floor(0.001)) = max(1, 0) = 1
    const sold = sellClips(state);
    expect(sold).toBe(1);
  });

  it('demand = 100 sells at maximum rate', () => {
    state.unsold = 100;
    state.demand = 100;
    // max(1, floor(100 * 1.0 * 0.1)) = max(1, 10) = 10
    const sold = sellClips(state);
    expect(sold).toBe(10);
  });

  it('never sells more than unsold', () => {
    state.unsold = 2;
    state.demand = 100;
    // sellAmount = max(1, floor(2 * 1.0 * 0.1)) = max(1, 0) = 1
    // toSell = min(1, 2) = 1 -- but let's use a bigger demand scenario
    const sold = sellClips(state);
    expect(sold).toBeLessThanOrEqual(2);
    expect(state.unsold).toBeGreaterThanOrEqual(0);
  });
});

// ---------------------------------------------------------------------------
// 4. Demand - updateDemand()
// ---------------------------------------------------------------------------
describe('Demand - updateDemand()', () => {
  let state, vars;

  beforeEach(() => {
    ({ state, vars } = freshGame());
  });

  it('price below 0.50 increases demand via price factor', () => {
    state.price = 0.10;
    // priceFactor = (0.50 - 0.10) * 80 = 32
    // marketFactor = 1 * 3 * 1 = 3
    // demand = floor(32 + 3 + 0) = 35
    const demand = updateDemand(state, vars);
    expect(demand).toBe(35);
  });

  it('price at exactly 0.50 yields 0 price factor', () => {
    state.price = 0.50;
    // priceFactor = (0.50 - 0.50) * 80 = 0
    // marketFactor = 1 * 3 * 1 = 3
    const demand = updateDemand(state, vars);
    expect(demand).toBe(3);
  });

  it('price above 0.50 also yields 0 price factor (clamped by Math.max)', () => {
    state.price = 1.00;
    // priceFactor = max(0, (0.50 - 1.00) * 80) = max(0, -40) = 0
    // marketFactor = 3
    const demand = updateDemand(state, vars);
    expect(demand).toBe(3);
  });

  it('marketing level increases demand', () => {
    state.price = 0.50; // priceFactor = 0
    state.marketingLevel = 5;
    // marketFactor = 5 * 3 * 1 = 15
    const demand = updateDemand(state, vars);
    expect(demand).toBe(15);
  });

  it('marketing bonus multiplies the marketing factor', () => {
    state.price = 0.50;
    state.marketingLevel = 2;
    vars.marketingBonus = 3;
    // marketFactor = 2 * 3 * 3 = 18
    const demand = updateDemand(state, vars);
    expect(demand).toBe(18);
  });

  it('baseDemandBoost adds directly to demand', () => {
    state.price = 0.50;
    state.marketingLevel = 1;
    vars.baseDemandBoost = 20;
    // priceFactor = 0, marketFactor = 3, boost = 20 -> 23
    const demand = updateDemand(state, vars);
    expect(demand).toBe(23);
  });

  it('demand is clamped to minimum of 1', () => {
    state.price = 10.00; // priceFactor = 0
    state.marketingLevel = 0; // marketFactor = 0
    vars.baseDemandBoost = 0;
    // floor(0 + 0 + 0) = 0, clamped to 1
    const demand = updateDemand(state, vars);
    expect(demand).toBe(1);
  });

  it('demand is clamped to maximum of 100', () => {
    state.price = 0.01;
    // priceFactor = (0.50 - 0.01) * 80 = 39.2
    state.marketingLevel = 10;
    vars.marketingBonus = 3;
    // marketFactor = 10 * 3 * 3 = 90
    vars.baseDemandBoost = 50;
    // floor(39.2 + 90 + 50) = 179, clamped to 100
    const demand = updateDemand(state, vars);
    expect(demand).toBe(100);
  });

  it('combined factors: low price + high marketing + boost', () => {
    state.price = 0.20;
    state.marketingLevel = 3;
    vars.marketingBonus = 2;
    vars.baseDemandBoost = 5;
    // priceFactor = (0.30) * 80 = 24
    // marketFactor = 3 * 3 * 2 = 18
    // total = floor(24 + 18 + 5) = 47
    const demand = updateDemand(state, vars);
    expect(demand).toBe(47);
  });

  it('returns the computed demand value', () => {
    const result = updateDemand(state, vars);
    expect(result).toBe(state.demand);
  });
});

// ---------------------------------------------------------------------------
// 5. Wire Purchase - buyWire()
// ---------------------------------------------------------------------------
describe('Wire Purchase - buyWire()', () => {
  let state;

  beforeEach(() => {
    ({ state } = freshGame());
  });

  it('buys wire when sufficient funds', () => {
    state.funds = 100;
    state.wire = 0;
    expect(buyWire(state)).toBe(true);
  });

  it('deducts the exact wire cost from funds', () => {
    state.funds = 100;
    state.wire = 0;
    buyWire(state);
    expect(state.funds).toBe(85); // 100 - 15
  });

  it('adds 1000 wire', () => {
    state.funds = 100;
    state.wire = 0;
    buyWire(state);
    expect(state.wire).toBe(1000);
  });

  it('returns false when insufficient funds', () => {
    state.funds = 14;
    expect(buyWire(state)).toBe(false);
    expect(state.funds).toBe(14); // unchanged
    expect(state.wire).toBe(1000); // unchanged
  });

  it('succeeds when funds exactly equal wireCost (boundary)', () => {
    state.funds = 15;
    state.wire = 0;
    expect(buyWire(state)).toBe(true);
    expect(state.funds).toBe(0);
    expect(state.wire).toBe(1000);
  });

  it('caps wire at wireMax', () => {
    state.funds = 100;
    state.wire = 500;
    state.wireMax = 1000;
    buyWire(state);
    // wire + 1000 = 1500, capped to 1000
    expect(state.wire).toBe(1000);
  });

  it('caps wire at wireMax even when wireMax > default', () => {
    state.funds = 100;
    state.wire = 1500;
    state.wireMax = 2000;
    buyWire(state);
    // wire + 1000 = 2500, capped to 2000
    expect(state.wire).toBe(2000);
  });

  it('returns false when funds are 0', () => {
    state.funds = 0;
    expect(buyWire(state)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// 6. Auto/Mega Clipper Purchase
// ---------------------------------------------------------------------------
describe('Auto/Mega Clipper Purchase', () => {
  let state;

  beforeEach(() => {
    ({ state } = freshGame());
  });

  describe('buyAutoClipper()', () => {
    it('buys when sufficient funds and returns true', () => {
      state.funds = 100;
      expect(buyAutoClipper(state)).toBe(true);
    });

    it('increments autoClippers count', () => {
      state.funds = 100;
      buyAutoClipper(state);
      expect(state.autoClippers).toBe(1);
    });

    it('deducts the cost from funds', () => {
      state.funds = 100;
      buyAutoClipper(state);
      expect(state.funds).toBe(95); // 100 - 5
    });

    it('scales cost by 1.15x (rounded) after purchase', () => {
      state.funds = 100;
      buyAutoClipper(state);
      // 5 * 1.15 = 5.75 -> Math.round = 6
      expect(state.autoCost).toBe(6);
    });

    it('returns false when insufficient funds', () => {
      state.funds = 4;
      expect(buyAutoClipper(state)).toBe(false);
      expect(state.autoClippers).toBe(0);
      expect(state.autoCost).toBe(5); // unchanged
    });

    it('cost scaling is correct after multiple purchases', () => {
      state.funds = 100000;
      const costs = [5];
      for (let i = 0; i < 5; i++) {
        buyAutoClipper(state);
        costs.push(state.autoCost);
      }
      // Verify each cost is Math.round(previous * 1.15)
      for (let i = 1; i < costs.length; i++) {
        expect(costs[i]).toBe(Math.round(costs[i - 1] * 1.15));
      }
    });

    it('succeeds when funds exactly equal autoCost (boundary)', () => {
      state.funds = 5;
      expect(buyAutoClipper(state)).toBe(true);
      expect(state.funds).toBe(0);
      expect(state.autoClippers).toBe(1);
    });
  });

  describe('buyMegaClipper()', () => {
    it('buys when sufficient funds and returns true', () => {
      state.funds = 1000;
      expect(buyMegaClipper(state)).toBe(true);
    });

    it('increments megaClippers count', () => {
      state.funds = 1000;
      buyMegaClipper(state);
      expect(state.megaClippers).toBe(1);
    });

    it('deducts the cost from funds', () => {
      state.funds = 1000;
      buyMegaClipper(state);
      expect(state.funds).toBe(500); // 1000 - 500
    });

    it('scales cost by 1.18x (rounded) after purchase', () => {
      state.funds = 10000;
      buyMegaClipper(state);
      // 500 * 1.18 = 590
      expect(state.megaCost).toBe(590);
    });

    it('returns false when insufficient funds', () => {
      state.funds = 499;
      expect(buyMegaClipper(state)).toBe(false);
      expect(state.megaClippers).toBe(0);
      expect(state.megaCost).toBe(500); // unchanged
    });

    it('cost scaling is correct after multiple purchases', () => {
      state.funds = 1000000;
      const costs = [500];
      for (let i = 0; i < 5; i++) {
        buyMegaClipper(state);
        costs.push(state.megaCost);
      }
      for (let i = 1; i < costs.length; i++) {
        expect(costs[i]).toBe(Math.round(costs[i - 1] * 1.18));
      }
    });

    it('succeeds when funds exactly equal megaCost (boundary)', () => {
      state.funds = 500;
      expect(buyMegaClipper(state)).toBe(true);
      expect(state.funds).toBe(0);
      expect(state.megaClippers).toBe(1);
    });
  });
});

// ---------------------------------------------------------------------------
// 7. Marketing - upgradeMarketing()
// ---------------------------------------------------------------------------
describe('Marketing - upgradeMarketing()', () => {
  let state, vars;

  beforeEach(() => {
    ({ state, vars } = freshGame());
  });

  it('upgrades level when funds are sufficient', () => {
    state.funds = 200;
    expect(upgradeMarketing(state, vars)).toBe(true);
    expect(state.marketingLevel).toBe(2);
  });

  it('deducts the marketing cost from funds', () => {
    state.funds = 200;
    upgradeMarketing(state, vars);
    expect(state.funds).toBe(100); // 200 - 100
  });

  it('scales cost by 1.6x (rounded) after upgrade', () => {
    state.funds = 1000;
    upgradeMarketing(state, vars);
    // 100 * 1.6 = 160
    expect(state.marketingCost).toBe(160);
  });

  it('triggers demand update after upgrade', () => {
    state.funds = 1000;
    state.price = 0.50; // priceFactor = 0
    upgradeMarketing(state, vars);
    // After upgrade: marketingLevel = 2
    // marketFactor = 2 * 3 * 1 = 6
    expect(state.demand).toBe(6);
  });

  it('returns false when insufficient funds', () => {
    state.funds = 99;
    expect(upgradeMarketing(state, vars)).toBe(false);
    expect(state.marketingLevel).toBe(1); // unchanged
    expect(state.marketingCost).toBe(100); // unchanged
  });

  it('cost scaling is correct after multiple upgrades', () => {
    state.funds = 1000000;
    const costs = [100];
    for (let i = 0; i < 4; i++) {
      upgradeMarketing(state, vars);
      costs.push(state.marketingCost);
    }
    for (let i = 1; i < costs.length; i++) {
      expect(costs[i]).toBe(Math.round(costs[i - 1] * 1.6));
    }
  });

  it('succeeds when funds exactly equal marketingCost (boundary)', () => {
    state.funds = 100;
    expect(upgradeMarketing(state, vars)).toBe(true);
    expect(state.funds).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// 8. Price - adjustPrice()
// ---------------------------------------------------------------------------
describe('Price - adjustPrice()', () => {
  let state, vars;

  beforeEach(() => {
    ({ state, vars } = freshGame());
  });

  it('increases price correctly', () => {
    const result = adjustPrice(state, vars, 0.01);
    expect(result).toBe(0.26);
    expect(state.price).toBe(0.26);
  });

  it('decreases price correctly', () => {
    const result = adjustPrice(state, vars, -0.01);
    expect(result).toBe(0.24);
    expect(state.price).toBe(0.24);
  });

  it('minimum price is 0.01', () => {
    const result = adjustPrice(state, vars, -1.00);
    expect(result).toBe(0.01);
    expect(state.price).toBe(0.01);
  });

  it('rounds to 2 decimal places', () => {
    state.price = 0.10;
    adjustPrice(state, vars, 0.03);
    expect(state.price).toBe(0.13);

    // Verify no floating point weirdness
    state.price = 0.1;
    adjustPrice(state, vars, 0.2);
    expect(state.price).toBe(0.30);
  });

  it('updates demand after adjustment', () => {
    state.price = 0.50;
    state.marketingLevel = 1;
    adjustPrice(state, vars, -0.20);
    // price = 0.30
    // priceFactor = (0.50 - 0.30) * 80 = 16
    // marketFactor = 1 * 3 * 1 = 3
    // demand = floor(16 + 3) = 19
    expect(state.demand).toBe(19);
  });

  it('handles large positive delta', () => {
    const result = adjustPrice(state, vars, 100);
    expect(result).toBe(100.25);
    expect(state.price).toBe(100.25);
  });

  it('returns the new price', () => {
    const result = adjustPrice(state, vars, 0.05);
    expect(result).toBe(state.price);
  });

  it('handles zero delta', () => {
    const result = adjustPrice(state, vars, 0);
    expect(result).toBe(0.25);
  });
});

// ---------------------------------------------------------------------------
// 9. Trust - addProcessor / addMemory
// ---------------------------------------------------------------------------
describe('Trust - addProcessor / addMemory', () => {
  let state;

  beforeEach(() => {
    ({ state } = freshGame());
  });

  describe('addProcessor()', () => {
    it('adds a processor when trust is available', () => {
      // Default: trust=2, processors=1, memory=1
      // usedTrust = 1+1-2 = 0, trust(2) > 0 => ok
      expect(addProcessor(state)).toBe(true);
      expect(state.processors).toBe(2);
    });

    it('returns false when no trust available', () => {
      // Exhaust all trust: trust=2, proc=1, mem=1
      addProcessor(state); // proc=2, used=1
      addProcessor(state); // proc=3, used=2, trust=2 > 2? no
      expect(state.processors).toBe(3);
      expect(addProcessor(state)).toBe(false);
      expect(state.processors).toBe(3);
    });

    it('trust boundary: exactly one slot left', () => {
      state.trust = 3;
      state.processors = 2;
      state.memory = 2;
      // usedTrust = 2+2-2 = 2, trust(3) > 2 => true
      expect(addProcessor(state)).toBe(true);
      expect(state.processors).toBe(3);
      // Now: usedTrust = 3+2-2 = 3, trust(3) > 3 => false
      expect(addProcessor(state)).toBe(false);
    });

    it('does not affect memory or opsMax', () => {
      const memBefore = state.memory;
      const opsMaxBefore = state.opsMax;
      addProcessor(state);
      expect(state.memory).toBe(memBefore);
      expect(state.opsMax).toBe(opsMaxBefore);
    });
  });

  describe('addMemory()', () => {
    it('adds memory when trust is available', () => {
      expect(addMemory(state)).toBe(true);
      expect(state.memory).toBe(2);
    });

    it('updates opsMax after adding memory', () => {
      addMemory(state);
      // memory = 2, opsMax = 2 * 1000 = 2000
      expect(state.opsMax).toBe(2000);
    });

    it('returns false when no trust available', () => {
      addMemory(state);  // mem=2, used=1
      addMemory(state);  // mem=3, used=2, trust=2 > 2? no
      expect(state.memory).toBe(3);
      expect(addMemory(state)).toBe(false);
      expect(state.memory).toBe(3);
    });

    it('trust boundary: exactly one slot left', () => {
      state.trust = 5;
      state.processors = 3;
      state.memory = 3;
      // usedTrust = 3+3-2 = 4, trust(5) > 4 => true
      expect(addMemory(state)).toBe(true);
      expect(state.memory).toBe(4);
      expect(state.opsMax).toBe(4000);
    });

    it('does not affect processors', () => {
      const procBefore = state.processors;
      addMemory(state);
      expect(state.processors).toBe(procBefore);
    });

    it('opsMax is always memory * 1000', () => {
      state.trust = 100;
      for (let i = 0; i < 10; i++) {
        addMemory(state);
        expect(state.opsMax).toBe(state.memory * 1000);
      }
    });
  });

  describe('shared trust pool', () => {
    it('addProcessor and addMemory compete for the same trust pool', () => {
      // trust=2, proc=1, mem=1 => 2 slots
      addProcessor(state); // proc=2, used=1
      addMemory(state);    // mem=2, used=2, trust=2 > 2? false
      // Wait, let's recalculate: used = 2+2-2 = 2, trust(2) > 2 => false
      expect(addMemory(state)).toBe(false);
    });
  });
});

// ---------------------------------------------------------------------------
// 10. Investments
// ---------------------------------------------------------------------------
describe('Investments', () => {
  let state;

  beforeEach(() => {
    ({ state } = freshGame());
  });

  describe('investLow()', () => {
    it('deducts $100 from funds and adds to portfolio', () => {
      state.funds = 500;
      expect(investLow(state)).toBe(true);
      expect(state.funds).toBe(400);
      expect(state.portfolio).toBe(100);
      expect(state.investInput).toBe(100);
    });

    it('returns false when funds < 100', () => {
      state.funds = 99;
      expect(investLow(state)).toBe(false);
      expect(state.funds).toBe(99);
      expect(state.portfolio).toBe(0);
    });

    it('succeeds when funds exactly equal 100 (boundary)', () => {
      state.funds = 100;
      expect(investLow(state)).toBe(true);
      expect(state.funds).toBe(0);
    });

    it('accumulates with multiple investments', () => {
      state.funds = 1000;
      investLow(state);
      investLow(state);
      investLow(state);
      expect(state.portfolio).toBe(300);
      expect(state.investInput).toBe(300);
      expect(state.funds).toBe(700);
    });
  });

  describe('investHigh()', () => {
    it('deducts $500 from funds and adds to portfolio', () => {
      state.funds = 1000;
      expect(investHigh(state)).toBe(true);
      expect(state.funds).toBe(500);
      expect(state.portfolio).toBe(500);
      expect(state.investInput).toBe(500);
    });

    it('returns false when funds < 500', () => {
      state.funds = 499;
      expect(investHigh(state)).toBe(false);
      expect(state.funds).toBe(499);
      expect(state.portfolio).toBe(0);
    });

    it('succeeds when funds exactly equal 500 (boundary)', () => {
      state.funds = 500;
      expect(investHigh(state)).toBe(true);
      expect(state.funds).toBe(0);
    });
  });

  describe('investWithdraw()', () => {
    it('returns portfolio to funds', () => {
      state.funds = 0;
      state.portfolio = 150;
      state.investInput = 100;
      expect(investWithdraw(state)).toBe(true);
      expect(state.funds).toBe(150);
      expect(state.portfolio).toBe(0);
    });

    it('calculates P&L correctly (profit)', () => {
      state.portfolio = 150;
      state.investInput = 100;
      investWithdraw(state);
      // PnL = 150 - 100 = +50
      expect(state.investPnl).toBe(50);
    });

    it('calculates P&L correctly (loss)', () => {
      state.portfolio = 80;
      state.investInput = 100;
      investWithdraw(state);
      // PnL = 80 - 100 = -20
      expect(state.investPnl).toBe(-20);
    });

    it('resets investInput and portfolio to 0 after withdraw', () => {
      state.portfolio = 200;
      state.investInput = 100;
      investWithdraw(state);
      expect(state.investInput).toBe(0);
      expect(state.portfolio).toBe(0);
    });

    it('returns false when portfolio is 0', () => {
      state.portfolio = 0;
      expect(investWithdraw(state)).toBe(false);
    });

    it('accumulates P&L across multiple invest/withdraw cycles', () => {
      state.funds = 1000;

      // Cycle 1: invest 100, portfolio grows to 120
      investLow(state);
      state.portfolio = 120;
      investWithdraw(state);
      expect(state.investPnl).toBe(20); // 120-100

      // Cycle 2: invest 100, portfolio shrinks to 90
      investLow(state);
      state.portfolio = 90;
      investWithdraw(state);
      expect(state.investPnl).toBe(10); // 20 + (90-100) = 10
    });
  });

  describe('simulateInvestments()', () => {
    it('returns 0 when portfolio is 0', () => {
      state.portfolio = 0;
      expect(simulateInvestments(state, 1)).toBe(0);
    });

    it('modifies portfolio when portfolio > 0', () => {
      state.portfolio = 1000;
      jest.spyOn(Math, 'random').mockReturnValue(0.5);
      const result = simulateInvestments(state, 1);
      expect(result).toBeGreaterThan(0);
      expect(state.portfolio).toBe(result);
      Math.random.mockRestore();
    });

    it('portfolio cannot go below 0', () => {
      state.portfolio = 0.001;
      // Even with adverse random, Math.max(0, ...) protects
      jest.spyOn(Math, 'random').mockReturnValue(0);
      simulateInvestments(state, 1000);
      expect(state.portfolio).toBeGreaterThanOrEqual(0);
      Math.random.mockRestore();
    });

    it('dt scales the change magnitude', () => {
      jest.spyOn(Math, 'random').mockReturnValue(0.5);

      state.portfolio = 1000;
      simulateInvestments(state, 1);
      const afterSmallDt = state.portfolio;

      state.portfolio = 1000;
      simulateInvestments(state, 10);
      const afterLargeDt = state.portfolio;

      // Larger dt should produce a larger change from 1000
      expect(Math.abs(afterLargeDt - 1000)).toBeGreaterThan(
        Math.abs(afterSmallDt - 1000)
      );
      Math.random.mockRestore();
    });

    it('drift component creates slight upward bias', () => {
      // With random = 0.48, the random component is exactly 0
      // Only drift remains: 0.001 * dt
      jest.spyOn(Math, 'random').mockReturnValue(0.48);
      state.portfolio = 1000;
      simulateInvestments(state, 1);
      // change = (0.001 + (0.48 - 0.48) * 0.02) * 1 = 0.001
      // portfolio = 1000 * 1.001 = 1001
      expect(state.portfolio).toBeCloseTo(1001, 5);
      Math.random.mockRestore();
    });
  });
});

// ---------------------------------------------------------------------------
// 11. Milestones - checkMilestones()
// ---------------------------------------------------------------------------
describe('Milestones - checkMilestones()', () => {
  let state;

  beforeEach(() => {
    ({ state } = freshGame());
  });

  it('returns empty array when no milestones reached', () => {
    state.totalClips = 50;
    const triggered = checkMilestones(state);
    expect(triggered).toEqual([]);
  });

  it('triggers at 100 clips with 0 trust gain', () => {
    state.totalClips = 100;
    const triggered = checkMilestones(state);
    expect(triggered).toHaveLength(1);
    expect(triggered[0]).toEqual({
      count: 100,
      msg: 'Produced 100 paperclips',
      trustGain: 0,
    });
    expect(state.trust).toBe(2); // unchanged
  });

  it('triggers at 1000 clips with +1 trust', () => {
    state.totalClips = 1000;
    const triggered = checkMilestones(state);
    const milestone1000 = triggered.find((m) => m.count === 1000);
    expect(milestone1000).toBeDefined();
    expect(milestone1000.trustGain).toBe(1);
  });

  it('awards correct trust amounts for each milestone', () => {
    state.totalClips = 1000000;
    const trustBefore = state.trust;
    checkMilestones(state);
    // Trust gains: 0+0+1+1+0+1+1+1+1+1+2 = 9
    expect(state.trust).toBe(trustBefore + 9);
  });

  it('triggers multiple milestones at once when totalClips is high', () => {
    state.totalClips = 5000;
    const triggered = checkMilestones(state);
    // Should trigger: 100, 500, 1000, 5000
    expect(triggered).toHaveLength(4);
    const counts = triggered.map((m) => m.count);
    expect(counts).toEqual([100, 500, 1000, 5000]);
  });

  it('does not re-trigger milestones already in the Set', () => {
    state.totalClips = 1000;
    const first = checkMilestones(state);
    const trustAfterFirst = state.trust;

    // Call again with same state
    const second = checkMilestones(state);
    expect(second).toEqual([]);
    expect(state.trust).toBe(trustAfterFirst);
  });

  it('adds triggered milestones to the milestones Set', () => {
    state.totalClips = 500;
    checkMilestones(state);
    expect(state.milestones.has(100)).toBe(true);
    expect(state.milestones.has(500)).toBe(true);
    expect(state.milestones.has(1000)).toBe(false);
  });

  it('1,000,000 milestone awards +2 trust', () => {
    state.totalClips = 1000000;
    // Pre-add lower milestones so we only get the 1M one
    [100, 500, 1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000].forEach(
      (n) => state.milestones.add(n)
    );
    const trustBefore = state.trust;
    const triggered = checkMilestones(state);
    expect(triggered).toHaveLength(1);
    expect(triggered[0].trustGain).toBe(2);
    expect(state.trust).toBe(trustBefore + 2);
  });

  it('returns the triggered milestones array in order', () => {
    state.totalClips = 10000;
    const triggered = checkMilestones(state);
    // Milestones are iterated in the order defined in the array
    const counts = triggered.map((m) => m.count);
    expect(counts).toEqual([100, 500, 1000, 5000, 10000]);
  });
});

// ---------------------------------------------------------------------------
// 12. Game Tick - computeGameTick()
// ---------------------------------------------------------------------------
describe('Game Tick - computeGameTick()', () => {
  let state, vars;

  beforeEach(() => {
    ({ state, vars } = freshGame());
  });

  it('generates ops based on processors and multiplier', () => {
    state.processors = 3;
    vars.opsMultiplier = 2;
    const dt = 1;
    computeGameTick(state, vars, dt);
    // opsGain = 3 * 1 * 2 * 1 = 6
    expect(state.ops).toBe(6);
  });

  it('caps ops at opsMax', () => {
    state.processors = 10;
    state.ops = 990;
    state.opsMax = 1000;
    computeGameTick(state, vars, 1);
    expect(state.ops).toBe(1000);
  });

  it('generates creativity when memory > 1', () => {
    state.memory = 3;
    state.creativity = 0;
    computeGameTick(state, vars, 1);
    // creativity += 3 * 0.1 * 1 = 0.3
    expect(state.creativity).toBeCloseTo(0.3, 10);
  });

  it('does not generate creativity when memory = 1', () => {
    state.memory = 1;
    state.creativity = 0;
    computeGameTick(state, vars, 1);
    expect(state.creativity).toBe(0);
  });

  it('auto-clips produced when autoClippers > 0 and wire available', () => {
    state.autoClippers = 5;
    state.wire = 1000;
    vars.autoBonus = 1;
    // Set sellAccumulator so that sell does NOT trigger during this tick
    // (accumulator + dt < 0.5 would prevent sell, but dt=1 always triggers)
    // Instead, check clips and wire; unsold may decrease due to sell within tick
    const clipsBefore = state.clips;
    const wireBefore = state.wire;
    computeGameTick(state, vars, 1);
    // autoClips = 5 * 1 * 1 = 5
    expect(state.clips).toBe(clipsBefore + 5);
    expect(state.totalClips).toBe(5);
    expect(state.wire).toBe(wireBefore - 5);
    // unsold = produced - sold; sold may be >= 1 due to sell trigger
    // So we verify unsold + what was sold = 5
    // We know funds increased if something sold, or unsold == 5 if nothing sold
    // Simplest: verify unsold >= 0 and unsold <= 5
    expect(state.unsold).toBeGreaterThanOrEqual(0);
    expect(state.unsold).toBeLessThanOrEqual(5);
  });

  it('mega-clips produce 10x per mega clipper', () => {
    state.megaClippers = 2;
    state.wire = 1000;
    vars.megaBonus = 1;
    computeGameTick(state, vars, 1);
    // megaClips = 2 * 10 * 1 * 1 = 20
    expect(state.clips).toBe(20);
    expect(state.wire).toBe(980);
  });

  it('auto + mega clips combined', () => {
    state.autoClippers = 3;
    state.megaClippers = 1;
    state.wire = 1000;
    computeGameTick(state, vars, 1);
    // auto = 3, mega = 10, total = 13
    expect(state.clips).toBe(13);
    expect(state.wire).toBe(987);
  });

  it('no clips produced when wire is insufficient for total auto clips', () => {
    state.autoClippers = 10;
    state.wire = 5;
    computeGameTick(state, vars, 1);
    // totalAutoClips = 10, wire = 5 < 10
    expect(state.clips).toBe(0);
    expect(state.wire).toBe(5); // unchanged
  });

  it('CPS is calculated correctly', () => {
    state.autoClippers = 5;
    state.megaClippers = 2;
    vars.autoBonus = 1;
    vars.megaBonus = 1;
    computeGameTick(state, vars, 1);
    // cps = round((5*1 + 2*10*1) * 10) / 10 = round(250) / 10 = 25.0
    expect(state.cps).toBe(25);
  });

  it('sell happens when sellAccumulator reaches 0.5', () => {
    state.unsold = 100;
    state.demand = 50;
    state.price = 0.25;
    vars.sellAccumulator = 0.4;
    const result = computeGameTick(state, vars, 0.1);
    // sellAccumulator = 0.4 + 0.1 = 0.5 => triggers sell
    expect(result.sold).toBeGreaterThan(0);
    expect(vars.sellAccumulator).toBe(0);
  });

  it('sell does not happen when sellAccumulator < 0.5', () => {
    state.unsold = 100;
    vars.sellAccumulator = 0;
    const result = computeGameTick(state, vars, 0.1);
    // sellAccumulator = 0 + 0.1 = 0.1 < 0.5
    expect(result.sold).toBe(0);
  });

  it('auto wire buyer triggers when enabled, wire < 100, and can afford', () => {
    vars.autoWire = true;
    state.wire = 50;
    state.funds = 100;
    state.wireCost = 15;
    computeGameTick(state, vars, 0.1);
    // Should have bought wire: funds = 85, wire = 50+1000 capped at wireMax
    expect(state.funds).toBe(85);
    expect(state.wire).toBe(Math.min(1050, state.wireMax));
  });

  it('auto wire buyer does not trigger when disabled', () => {
    vars.autoWire = false;
    state.wire = 50;
    state.funds = 100;
    computeGameTick(state, vars, 0.1);
    expect(state.funds).toBe(100);
  });

  it('auto wire buyer does not trigger when wire >= 100', () => {
    vars.autoWire = true;
    state.wire = 100;
    state.funds = 100;
    computeGameTick(state, vars, 0.1);
    expect(state.funds).toBe(100);
  });

  it('auto wire buyer does not trigger when insufficient funds', () => {
    vars.autoWire = true;
    state.wire = 50;
    state.funds = 10;
    state.wireCost = 15;
    computeGameTick(state, vars, 0.1);
    expect(state.funds).toBe(10);
    expect(state.wire).toBe(50);
  });

  it('returns opsGain, totalAutoClips, and sold', () => {
    state.autoClippers = 2;
    state.wire = 1000;
    vars.sellAccumulator = 0.5; // will trigger sell at >= 0.5 after dt added
    state.unsold = 100;
    state.demand = 50;
    const result = computeGameTick(state, vars, 0.1);
    expect(result).toHaveProperty('opsGain');
    expect(result).toHaveProperty('totalAutoClips');
    expect(result).toHaveProperty('sold');
  });

  it('dt scales ops generation proportionally', () => {
    state.processors = 2;
    computeGameTick(state, vars, 0.5);
    // opsGain = 2 * 1 * 1 * 0.5 = 1
    expect(state.ops).toBe(1);
  });

  it('updates demand at end of tick', () => {
    state.price = 0.10;
    state.marketingLevel = 1;
    computeGameTick(state, vars, 0.1);
    // priceFactor = (0.50 - 0.10) * 80 = 32
    // marketFactor = 1 * 3 * 1 = 3
    // demand = floor(32+3) = 35
    expect(state.demand).toBe(35);
  });

  it('calls simulateInvestments during tick', () => {
    state.portfolio = 1000;
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    computeGameTick(state, vars, 1);
    // Portfolio should have changed due to simulation
    expect(state.portfolio).not.toBe(1000);
    Math.random.mockRestore();
  });
});

// ---------------------------------------------------------------------------
// 13. Upgrades - canAffordUpgrade / purchaseUpgrade
// ---------------------------------------------------------------------------
describe('Upgrades - canAffordUpgrade / purchaseUpgrade', () => {
  let state;

  beforeEach(() => {
    ({ state } = freshGame());
  });

  const makeUpgrade = (overrides = {}) => ({
    id: 'test-upgrade',
    opsCost: 0,
    creativityCost: 0,
    moneyCost: 0,
    ...overrides,
  });

  describe('canAffordUpgrade()', () => {
    it('returns true when all resources are sufficient', () => {
      state.ops = 100;
      state.creativity = 50;
      state.funds = 200;
      const upgrade = makeUpgrade({ opsCost: 100, creativityCost: 50, moneyCost: 200 });
      expect(canAffordUpgrade(state, upgrade)).toBe(true);
    });

    it('returns false when ops insufficient', () => {
      state.ops = 5;
      const upgrade = makeUpgrade({ opsCost: 10 });
      expect(canAffordUpgrade(state, upgrade)).toBe(false);
    });

    it('returns false when creativity insufficient', () => {
      state.creativity = 5;
      const upgrade = makeUpgrade({ creativityCost: 10 });
      expect(canAffordUpgrade(state, upgrade)).toBe(false);
    });

    it('returns false when funds insufficient', () => {
      state.funds = 5;
      const upgrade = makeUpgrade({ moneyCost: 10 });
      expect(canAffordUpgrade(state, upgrade)).toBe(false);
    });

    it('treats missing cost fields as 0 (always affordable)', () => {
      const upgrade = { id: 'no-cost' };
      expect(canAffordUpgrade(state, upgrade)).toBe(true);
    });

    it('boundary: exact amount of resources', () => {
      state.ops = 10;
      state.creativity = 20;
      state.funds = 30;
      const upgrade = makeUpgrade({ opsCost: 10, creativityCost: 20, moneyCost: 30 });
      expect(canAffordUpgrade(state, upgrade)).toBe(true);
    });
  });

  describe('purchaseUpgrade()', () => {
    it('deducts all costs and returns true on success', () => {
      state.ops = 100;
      state.creativity = 50;
      state.funds = 200;
      const upgrade = makeUpgrade({ opsCost: 10, creativityCost: 5, moneyCost: 30 });
      expect(purchaseUpgrade(state, upgrade)).toBe(true);
      expect(state.ops).toBe(90);
      expect(state.creativity).toBe(45);
      expect(state.funds).toBe(170);
    });

    it('adds upgrade id to purchasedUpgrades set', () => {
      state.ops = 100;
      const upgrade = makeUpgrade({ id: 'wire-boost', opsCost: 5 });
      purchaseUpgrade(state, upgrade);
      expect(state.purchasedUpgrades.has('wire-boost')).toBe(true);
    });

    it('cannot purchase the same upgrade twice (idempotent)', () => {
      state.ops = 100;
      const upgrade = makeUpgrade({ id: 'unique-up', opsCost: 5 });
      expect(purchaseUpgrade(state, upgrade)).toBe(true);
      expect(purchaseUpgrade(state, upgrade)).toBe(false);
      // Should only have deducted once
      expect(state.ops).toBe(95);
    });

    it('returns false when cannot afford', () => {
      state.ops = 0;
      const upgrade = makeUpgrade({ opsCost: 100 });
      expect(purchaseUpgrade(state, upgrade)).toBe(false);
      expect(state.purchasedUpgrades.size).toBe(0);
    });

    it('does not deduct funds if moneyCost is 0 or missing', () => {
      state.ops = 10;
      state.funds = 100;
      const upgrade = makeUpgrade({ opsCost: 5 }); // moneyCost = 0
      purchaseUpgrade(state, upgrade);
      expect(state.funds).toBe(100);
    });

    it('does deduct funds when moneyCost is truthy', () => {
      state.funds = 1000;
      const upgrade = makeUpgrade({ moneyCost: 250 });
      purchaseUpgrade(state, upgrade);
      expect(state.funds).toBe(750);
    });

    it('different upgrades with different ids can both be purchased', () => {
      state.ops = 100;
      const up1 = makeUpgrade({ id: 'a', opsCost: 5 });
      const up2 = makeUpgrade({ id: 'b', opsCost: 5 });
      expect(purchaseUpgrade(state, up1)).toBe(true);
      expect(purchaseUpgrade(state, up2)).toBe(true);
      expect(state.purchasedUpgrades.size).toBe(2);
    });
  });
});

// ---------------------------------------------------------------------------
// 14. Formatting - formatNum / formatMoney
// ---------------------------------------------------------------------------
describe('Formatting', () => {
  describe('formatNum()', () => {
    it('formats billions with B suffix', () => {
      expect(formatNum(1e9)).toBe('1.00B');
      expect(formatNum(2.5e9)).toBe('2.50B');
      expect(formatNum(1.234e9)).toBe('1.23B');
    });

    it('formats millions with M suffix', () => {
      expect(formatNum(1e6)).toBe('1.00M');
      expect(formatNum(5.678e6)).toBe('5.68M');
    });

    it('formats thousands with K suffix (>= 10,000)', () => {
      expect(formatNum(10000)).toBe('10.0K');
      expect(formatNum(50000)).toBe('50.0K');
      expect(formatNum(999999)).toBe('1000.0K'); // just below 1M
    });

    it('uses locale formatting for numbers below 10,000', () => {
      const result = formatNum(9999);
      // toLocaleString behavior varies, but it should be a string
      expect(typeof result).toBe('string');
      // Should contain the digits 9999
      expect(result.replace(/,/g, '')).toBe('9999');
    });

    it('handles 0', () => {
      const result = formatNum(0);
      expect(result).toBe('0');
    });

    it('B threshold: exactly 1 billion', () => {
      expect(formatNum(1e9)).toBe('1.00B');
    });

    it('M threshold: exactly 1 million', () => {
      expect(formatNum(1e6)).toBe('1.00M');
    });

    it('K threshold: exactly 10,000', () => {
      expect(formatNum(1e4)).toBe('10.0K');
    });

    it('below K threshold: 9,999 uses locale', () => {
      const result = formatNum(9999);
      expect(typeof result).toBe('string');
    });

    it('very large number (trillions treated as B)', () => {
      expect(formatNum(1e12)).toBe('1000.00B');
    });
  });

  describe('formatMoney()', () => {
    it('formats billions with B suffix', () => {
      expect(formatMoney(1e9)).toBe('1.00B');
      expect(formatMoney(3.456e9)).toBe('3.46B');
    });

    it('formats millions with M suffix', () => {
      expect(formatMoney(1e6)).toBe('1.00M');
      expect(formatMoney(2.5e6)).toBe('2.50M');
    });

    it('formats numbers below 1M with 2 decimal places', () => {
      expect(formatMoney(0)).toBe('0.00');
      expect(formatMoney(1.5)).toBe('1.50');
      expect(formatMoney(999999.99)).toBe('999999.99');
    });

    it('handles 0', () => {
      expect(formatMoney(0)).toBe('0.00');
    });

    it('handles small fractions', () => {
      expect(formatMoney(0.01)).toBe('0.01');
      expect(formatMoney(0.1)).toBe('0.10');
    });

    it('boundary: just below 1M', () => {
      expect(formatMoney(999999)).toBe('999999.00');
    });

    it('boundary: exactly 1M', () => {
      expect(formatMoney(1e6)).toBe('1.00M');
    });

    it('boundary: just below 1B', () => {
      expect(formatMoney(999999999)).toBe('1000.00M');
    });

    it('boundary: exactly 1B', () => {
      expect(formatMoney(1e9)).toBe('1.00B');
    });

    it('handles negative numbers with 2 decimal places', () => {
      // formatMoney uses toFixed(2) for < 1e6, so negatives work
      expect(formatMoney(-5)).toBe('-5.00');
    });
  });
});

// ---------------------------------------------------------------------------
// Integration-style: full game loop mini-scenario
// ---------------------------------------------------------------------------
describe('Integration: mini game scenario', () => {
  it('simulates a short game session end-to-end', () => {
    const state = createInitialState();
    const vars = createGameVars();

    // Make some clips manually
    for (let i = 0; i < 100; i++) {
      makeClip(state, vars);
    }
    expect(state.totalClips).toBe(100);
    expect(state.wire).toBe(900);
    expect(state.unsold).toBe(100);

    // Check milestones
    const milestones = checkMilestones(state);
    expect(milestones).toHaveLength(1);
    expect(milestones[0].count).toBe(100);

    // Sell some clips
    state.demand = 80;
    const sold = sellClips(state);
    expect(sold).toBeGreaterThan(0);
    expect(state.funds).toBeGreaterThan(0);

    // Adjust price up
    adjustPrice(state, vars, 0.10);
    expect(state.price).toBe(0.35);

    // Buy an auto clipper
    state.funds = 100;
    expect(buyAutoClipper(state)).toBe(true);
    expect(state.autoClippers).toBe(1);

    // Run a game tick
    vars.sellAccumulator = 0.5;
    const result = computeGameTick(state, vars, 1);
    expect(result.opsGain).toBeGreaterThan(0);
    // autoClippers = 1, so should produce clips if wire available
    expect(state.cps).toBeGreaterThan(0);
  });
});
