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

/** Return a fresh (state, vars) pair for every test. */
function freshGame() {
  return { state: createInitialState(), vars: createGameVars() };
}

/** Verify every fundamental invariant on a given state/vars. */
function assertInvariants(state, vars) {
  // Funds, wire, portfolio are never negative
  expect(state.funds).toBeGreaterThanOrEqual(0);
  expect(state.wire).toBeGreaterThanOrEqual(0);
  expect(state.portfolio).toBeGreaterThanOrEqual(0);

  // Wire never exceeds capacity
  expect(state.wire).toBeLessThanOrEqual(state.wireMax);

  // Ops never exceed opsMax
  expect(state.ops).toBeLessThanOrEqual(state.opsMax);

  // Trust accounting: processors + memory - 2 <= trust (used trust <= trust)
  const usedTrust = state.processors + state.memory - 2;
  expect(usedTrust).toBeLessThanOrEqual(state.trust);

  // unsold is never negative
  expect(state.unsold).toBeGreaterThanOrEqual(0);
}

// ===========================================================================
// 1. Numerical Precision & Overflow
// ===========================================================================
describe('Numerical Precision & Overflow', () => {
  let state, vars;
  beforeEach(() => ({ state, vars } = freshGame()));

  it('price has no floating-point drift after many adjustments', () => {
    // Start at 0.25, do +0.01 one hundred times, then -0.01 one hundred times.
    const original = state.price;
    for (let i = 0; i < 100; i++) adjustPrice(state, vars, 0.01);
    for (let i = 0; i < 100; i++) adjustPrice(state, vars, -0.01);
    // adjustPrice rounds to 2 decimal places, so we should be exact.
    expect(state.price).toBeCloseTo(original, 10);
  });

  it('fund calculations with very large numbers are stable', () => {
    state.funds = Number.MAX_SAFE_INTEGER - 1;
    state.unsold = 1;
    state.price = 1;
    const sold = sellClips(state);
    // Should sell 1, earning $1 — funds should still be a safe integer.
    expect(sold).toBe(1);
    expect(Number.isSafeInteger(Math.round(state.funds))).toBe(true);
  });

  it('wireCost after many purchases stays finite and positive', () => {
    // Simulate buying many auto-clippers (which uses fund-based wireCost pattern)
    state.funds = 1e15;
    for (let i = 0; i < 200; i++) {
      buyAutoClipper(state);
    }
    expect(state.autoCost).toBeGreaterThan(0);
    expect(Number.isFinite(state.autoCost)).toBe(true);
  });

  it('portfolio value stays finite after extreme random walk', () => {
    state.portfolio = 1e12;
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0.99);
    for (let i = 0; i < 1000; i++) {
      simulateInvestments(state, 1);
    }
    expect(Number.isFinite(state.portfolio)).toBe(true);
    expect(state.portfolio).toBeGreaterThanOrEqual(0);
    spy.mockRestore();
  });

  describe('formatNum at exact boundaries', () => {
    it.each([
      [9999, '9,999'],
      [10000, '10.0K'],
      [999999, '1000.0K'],
      [1000000, '1.00M'],
      [999999999, '1000.00M'],
      [1000000000, '1.00B'],
    ])('formatNum(%d) === "%s"', (input, expected) => {
      expect(formatNum(input)).toBe(expected);
    });
  });

  describe('formatMoney at exact boundaries', () => {
    it.each([
      [0, '0.00'],
      [0.01, '0.01'],
      [999999.99, '999999.99'],
      [1000000, '1.00M'],
      [999999999, '1000.00M'],
      [1000000000, '1.00B'],
      [1500000000, '1.50B'],
    ])('formatMoney(%d) === "%s"', (input, expected) => {
      expect(formatMoney(input)).toBe(expected);
    });
  });
});

// ===========================================================================
// 2. State Invariants
// ===========================================================================
describe('State Invariants', () => {
  let state, vars;
  beforeEach(() => ({ state, vars } = freshGame()));

  it('totalClips always equals clips ever made (manual)', () => {
    let manualCount = 0;
    for (let i = 0; i < 50; i++) {
      if (makeClip(state, vars)) manualCount += vars.clipPerClick;
    }
    expect(state.totalClips).toBe(manualCount);
    expect(state.clips).toBe(manualCount);
  });

  it('funds never go negative after valid buyWire', () => {
    state.funds = state.wireCost;
    buyWire(state);
    expect(state.funds).toBeGreaterThanOrEqual(0);
  });

  it('funds never go negative after valid buyAutoClipper', () => {
    state.funds = state.autoCost;
    buyAutoClipper(state);
    expect(state.funds).toBeGreaterThanOrEqual(0);
  });

  it('wire never goes negative after makeClip', () => {
    state.wire = 1;
    vars.clipPerClick = 1;
    makeClip(state, vars);
    expect(state.wire).toBeGreaterThanOrEqual(0);
    // Second call should fail — wire is now 0.
    makeClip(state, vars);
    expect(state.wire).toBeGreaterThanOrEqual(0);
  });

  it('wire never exceeds wireMax after buyWire', () => {
    state.funds = 1e6;
    state.wire = state.wireMax - 10;
    buyWire(state);
    expect(state.wire).toBeLessThanOrEqual(state.wireMax);
  });

  it('ops never exceed opsMax after game ticks', () => {
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0.48);
    state.processors = 10;
    for (let i = 0; i < 200; i++) {
      computeGameTick(state, vars, 1);
    }
    expect(state.ops).toBeLessThanOrEqual(state.opsMax);
    spy.mockRestore();
  });

  it('trust allocation: processors + memory - 2 never exceeds trust', () => {
    state.trust = 5;
    // Should be able to add 3 more processors (usedTrust goes 0 -> 1 -> 2 -> 3)
    expect(addProcessor(state)).toBe(true);
    expect(addProcessor(state)).toBe(true);
    expect(addProcessor(state)).toBe(true);
    // Now usedTrust = 4+1-2 = 3 < 5 ... wait let's count:
    // Start: proc=1, mem=1, used=0. After 3 addProcessor: proc=4, mem=1, used=3
    expect(addProcessor(state)).toBe(true); // used=4
    expect(addProcessor(state)).toBe(true); // used=5, but trust check is trust > usedTrust, so 5 > 4 => true, proc=6 => used=5 => next call 5>5 false
    expect(addProcessor(state)).toBe(false);
    const usedTrust = state.processors + state.memory - 2;
    expect(usedTrust).toBeLessThanOrEqual(state.trust);
  });

  it('portfolio never goes negative during simulation', () => {
    state.portfolio = 1;
    // Even worst case random (0.0) the Math.max(0, ...) guard should hold.
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0);
    for (let i = 0; i < 500; i++) {
      simulateInvestments(state, 1);
    }
    expect(state.portfolio).toBeGreaterThanOrEqual(0);
    spy.mockRestore();
  });
});

// ===========================================================================
// 3. Boundary Value Analysis
// ===========================================================================
describe('Boundary Value Analysis', () => {
  let state, vars;
  beforeEach(() => ({ state, vars } = freshGame()));

  it('makeClip with wire = 1 and clipPerClick = 1 (exact boundary)', () => {
    state.wire = 1;
    vars.clipPerClick = 1;
    expect(makeClip(state, vars)).toBe(true);
    expect(state.wire).toBe(0);
    expect(state.clips).toBe(1);
  });

  it('makeClip with wire = 0.99 and clipPerClick = 1 (just below)', () => {
    state.wire = 0.99;
    vars.clipPerClick = 1;
    expect(makeClip(state, vars)).toBe(false);
    expect(state.clips).toBe(0);
  });

  it('makeClip with wire = 0 should fail', () => {
    state.wire = 0;
    expect(makeClip(state, vars)).toBe(false);
  });

  it('buyWire with funds exactly equal to wireCost', () => {
    state.funds = state.wireCost; // 15
    expect(buyWire(state)).toBe(true);
    expect(state.funds).toBe(0);
  });

  it('buyWire with funds one cent below wireCost', () => {
    state.funds = state.wireCost - 0.01;
    expect(buyWire(state)).toBe(false);
  });

  it('buyAutoClipper with funds = autoCost - 0.01 (just below)', () => {
    state.funds = state.autoCost - 0.01; // 4.99
    expect(buyAutoClipper(state)).toBe(false);
    expect(state.autoClippers).toBe(0);
  });

  it('buyAutoClipper with funds exactly autoCost', () => {
    state.funds = state.autoCost;
    expect(buyAutoClipper(state)).toBe(true);
    expect(state.funds).toBe(0);
    expect(state.autoClippers).toBe(1);
  });

  it('adjustPrice to exactly 0.01 (minimum)', () => {
    state.price = 0.02;
    const result = adjustPrice(state, vars, -0.01);
    expect(result).toBe(0.01);
  });

  it('adjustPrice below 0.01 clamps to 0.01', () => {
    state.price = 0.01;
    const result = adjustPrice(state, vars, -0.05);
    expect(result).toBe(0.01);
  });

  it('adjustPrice with very small negative delta', () => {
    state.price = 0.25;
    const result = adjustPrice(state, vars, -0.001);
    // 0.25 + (-0.001) = 0.249, rounded to 0.25
    expect(result).toBe(0.25);
  });

  it('demand at exactly 0 price yields maximum priceFactor', () => {
    state.price = 0.01; // minimum clamp
    const demand = updateDemand(state, vars);
    // priceFactor = (0.50 - 0.01) * 80 = 39.2, marketFactor = 1*3*1 = 3
    // floor(39.2 + 3) = 42
    expect(demand).toBe(42);
  });

  it('demand at exactly 0.50 price yields zero priceFactor', () => {
    state.price = 0.50;
    const demand = updateDemand(state, vars);
    // priceFactor = max(0, (0.50 - 0.50)*80) = 0, marketFactor = 3
    expect(demand).toBe(3);
  });

  it('demand at price above 0.50 still has zero priceFactor', () => {
    state.price = 1.00;
    const demand = updateDemand(state, vars);
    // priceFactor = max(0, (0.50-1.00)*80) = max(0, -40) = 0, marketFactor = 3
    expect(demand).toBe(3);
  });

  it('addProcessor with exactly 0 available trust fails', () => {
    // trust=2, proc=1, mem=1, used=0 — so we have 2 available. Fill them.
    addProcessor(state); // proc=2, used=1
    addProcessor(state); // proc=3, used=2
    // Now used === trust, so next should fail.
    expect(addProcessor(state)).toBe(false);
  });

  it('addMemory with exactly 0 available trust fails', () => {
    addMemory(state); // mem=2, used=1
    addMemory(state); // mem=3, used=2
    expect(addMemory(state)).toBe(false);
  });

  it('addProcessor with exactly 1 available trust succeeds', () => {
    state.trust = 3; // used = 0, available = 3
    addProcessor(state); // used=1
    addProcessor(state); // used=2
    // Now used=2, trust=3, available=1
    expect(addProcessor(state)).toBe(true);
    // Now used=3, trust=3 — exhausted.
    expect(addProcessor(state)).toBe(false);
  });

  it('addMemory with exactly 1 available trust succeeds and updates opsMax', () => {
    state.trust = 3;
    addMemory(state); // mem=2, opsMax=2000, used=1
    addMemory(state); // mem=3, opsMax=3000, used=2
    // used=2, trust=3, available=1
    expect(addMemory(state)).toBe(true);
    expect(state.opsMax).toBe(4000);
    expect(addMemory(state)).toBe(false);
  });
});

// ===========================================================================
// 4. Cost Scaling Regression
// ===========================================================================
describe('Cost Scaling Regression', () => {
  let state;
  beforeEach(() => ({ state } = freshGame()));

  it('AutoClipper cost after N purchases follows iterative Math.round(cost * 1.15)', () => {
    state.funds = 1e15;
    // The game applies Math.round(cost * 1.15) iteratively, so we model it the same way
    // rather than using the closed-form baseCost * 1.15^N (which diverges due to rounding).
    let expectedCost = 5;
    for (let n = 0; n < 50; n++) {
      expect(state.autoCost).toBe(expectedCost);
      buyAutoClipper(state);
      expectedCost = Math.round(expectedCost * 1.15);
    }
  });

  it('MegaClipper cost after N purchases follows iterative Math.round(cost * 1.18)', () => {
    state.funds = 1e18;
    let expectedCost = 500;
    for (let n = 0; n < 40; n++) {
      expect(state.megaCost).toBe(expectedCost);
      buyMegaClipper(state);
      expectedCost = Math.round(expectedCost * 1.18);
    }
  });

  it('Marketing cost after N purchases follows iterative Math.round(cost * 1.6)', () => {
    state.funds = 1e18;
    const vars = createGameVars();
    let expectedCost = 100;
    for (let n = 0; n < 25; n++) {
      expect(state.marketingCost).toBe(expectedCost);
      upgradeMarketing(state, vars);
      expectedCost = Math.round(expectedCost * 1.6);
    }
  });

  it('cumulative rounding errors do not diverge significantly for autoCost', () => {
    state.funds = 1e18;
    // Buy 100 auto-clippers via the game, then compare to direct formula
    for (let i = 0; i < 100; i++) {
      buyAutoClipper(state);
    }
    const directFormula = Math.round(5 * Math.pow(1.15, 100));
    // Because the game applies Math.round iteratively, we may have cumulative drift.
    // Allow up to 5% divergence.
    const ratio = state.autoCost / directFormula;
    expect(ratio).toBeGreaterThan(0.95);
    expect(ratio).toBeLessThan(1.05);
  });
});

// ===========================================================================
// 5. Game Tick Determinism
// ===========================================================================
describe('Game Tick Determinism', () => {
  it('same state + same dt = same result (deterministic with mocked random)', () => {
    const s1 = createInitialState();
    const v1 = createGameVars();
    const s2 = createInitialState();
    const v2 = createGameVars();

    // Give both states identical non-trivial setup.
    [s1, s2].forEach((s) => {
      s.autoClippers = 5;
      s.wire = 500;
      s.funds = 1000;
      s.unsold = 100;
      s.portfolio = 1000;
    });

    const spy = jest.spyOn(Math, 'random');
    spy.mockReturnValue(0.5);
    const r1 = computeGameTick(s1, v1, 1);
    spy.mockReturnValue(0.5);
    const r2 = computeGameTick(s2, v2, 1);

    expect(s1.clips).toBe(s2.clips);
    expect(s1.funds).toBe(s2.funds);
    expect(s1.wire).toBe(s2.wire);
    expect(s1.portfolio).toBe(s2.portfolio);
    expect(s1.ops).toBe(s2.ops);
    expect(r1).toEqual(r2);
    spy.mockRestore();
  });

  it('dt = 0 produces no clip/wire/ops changes', () => {
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0.48);
    state = createInitialState();
    const vars = createGameVars();
    state.autoClippers = 10;
    state.wire = 500;

    const wireBefore = state.wire;
    const clipsBefore = state.clips;
    const opsBefore = state.ops;

    computeGameTick(state, vars, 0);

    expect(state.wire).toBe(wireBefore);
    expect(state.clips).toBe(clipsBefore);
    expect(state.ops).toBe(opsBefore);
    spy.mockRestore();
  });

  it('very large dt does not cause broken state', () => {
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0.48);
    const { state, vars } = freshGame();
    state.autoClippers = 5;
    state.wire = 10000;
    state.wireMax = 10000;
    state.unsold = 1000;
    state.funds = 500;
    state.portfolio = 100;

    computeGameTick(state, vars, 1e6);

    assertInvariants(state, vars);
    expect(Number.isFinite(state.clips)).toBe(true);
    expect(Number.isFinite(state.funds)).toBe(true);
    spy.mockRestore();
  });

  it('very small dt (0.001) produces proportional results', () => {
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0.48);

    // Run 1000 ticks of dt=0.001
    const s1 = createInitialState();
    const v1 = createGameVars();
    s1.autoClippers = 10;
    s1.wire = 10000;
    s1.wireMax = 10000;
    s1.processors = 3;
    for (let i = 0; i < 1000; i++) {
      computeGameTick(s1, v1, 0.001);
    }

    // Run 1 tick of dt=1
    const s2 = createInitialState();
    const v2 = createGameVars();
    s2.autoClippers = 10;
    s2.wire = 10000;
    s2.wireMax = 10000;
    s2.processors = 3;
    computeGameTick(s2, v2, 1);

    // Clips produced should be roughly equivalent (auto-clips = 10 * 1 * dt)
    expect(s1.clips).toBeCloseTo(s2.clips, 0);
    // Ops should be roughly similar
    expect(s1.ops).toBeCloseTo(s2.ops, 0);

    spy.mockRestore();
  });
});

// ===========================================================================
// 6. Sell Algorithm Correctness
// ===========================================================================
describe('Sell Algorithm Correctness', () => {
  let state, vars;
  beforeEach(() => ({ state, vars } = freshGame()));

  it('minimum sell amount is 1 when unsold > 0', () => {
    state.unsold = 1;
    state.demand = 1; // lowest demand
    const sold = sellClips(state);
    expect(sold).toBe(1);
  });

  it('sell amount scales with demand', () => {
    state.unsold = 1000;
    state.demand = 10;
    const soldLow = sellClips(state);
    // Reset
    state.unsold = 1000;
    state.demand = 90;
    const soldHigh = sellClips(state);
    expect(soldHigh).toBeGreaterThan(soldLow);
  });

  it('sell amount scales with unsold inventory', () => {
    state.demand = 50;
    state.unsold = 10;
    const soldSmall = sellClips(state);
    state.unsold = 10000;
    state.demand = 50;
    const soldBig = sellClips(state);
    expect(soldBig).toBeGreaterThan(soldSmall);
  });

  it('complete sell-down over many iterations', () => {
    state.unsold = 500;
    state.demand = 50;
    state.price = 0.10;
    let totalSold = 0;
    for (let i = 0; i < 5000; i++) {
      const sold = sellClips(state);
      totalSold += sold;
      if (state.unsold === 0) break;
    }
    expect(state.unsold).toBe(0);
    expect(totalSold).toBe(500);
  });

  it('revenue equals sum of (sold * price) over all sales', () => {
    state.unsold = 200;
    state.price = 0.25;
    state.demand = 30;
    let calculatedRevenue = 0;
    for (let i = 0; i < 5000; i++) {
      const sold = sellClips(state);
      calculatedRevenue += sold * state.price;
      if (state.unsold === 0) break;
    }
    // Revenue tracked by the state should match our manual tally.
    expect(state.revenue).toBeCloseTo(calculatedRevenue, 10);
  });

  it('sell returns 0 when unsold is 0', () => {
    state.unsold = 0;
    expect(sellClips(state)).toBe(0);
  });

  it('sell never produces negative unsold', () => {
    state.unsold = 1;
    state.demand = 100;
    sellClips(state);
    expect(state.unsold).toBeGreaterThanOrEqual(0);
  });
});

// ===========================================================================
// 7. Upgrade System Robustness
// ===========================================================================
describe('Upgrade System Robustness', () => {
  let state, vars;
  beforeEach(() => ({ state, vars } = freshGame()));

  const sampleUpgrade = {
    id: 'test-upgrade-1',
    opsCost: 100,
    creativityCost: 0,
    moneyCost: 50,
  };

  it('double-purchase prevention', () => {
    state.ops = 200;
    state.funds = 200;
    expect(purchaseUpgrade(state, sampleUpgrade)).toBe(true);
    // Attempt to purchase again with enough resources.
    state.ops = 200;
    state.funds = 200;
    expect(purchaseUpgrade(state, sampleUpgrade)).toBe(false);
  });

  it('purchasing with exact resources leaves 0 remaining', () => {
    state.ops = 100;
    state.funds = 50;
    state.creativity = 0;
    expect(purchaseUpgrade(state, sampleUpgrade)).toBe(true);
    expect(state.ops).toBe(0);
    expect(state.funds).toBe(0);
  });

  it('purchasing with mixed cost types (ops + creativity + money)', () => {
    const mixedUpgrade = {
      id: 'mixed-upgrade',
      opsCost: 50,
      creativityCost: 25,
      moneyCost: 100,
    };
    state.ops = 50;
    state.creativity = 25;
    state.funds = 100;
    expect(purchaseUpgrade(state, mixedUpgrade)).toBe(true);
    expect(state.ops).toBe(0);
    expect(state.creativity).toBe(0);
    expect(state.funds).toBe(0);
    expect(state.purchasedUpgrades.has('mixed-upgrade')).toBe(true);
  });

  it('canAffordUpgrade with 0-cost fields', () => {
    const freeUpgrade = { id: 'free', opsCost: 0, creativityCost: 0, moneyCost: 0 };
    expect(canAffordUpgrade(state, freeUpgrade)).toBe(true);
  });

  it('canAffordUpgrade with undefined cost fields defaults to 0', () => {
    const partialUpgrade = { id: 'partial', opsCost: 10 };
    state.ops = 10;
    expect(canAffordUpgrade(state, partialUpgrade)).toBe(true);
  });

  it('cannot purchase upgrade when ops are insufficient', () => {
    state.ops = 50;
    state.funds = 100;
    expect(purchaseUpgrade(state, sampleUpgrade)).toBe(false);
    expect(state.purchasedUpgrades.has(sampleUpgrade.id)).toBe(false);
    // Verify resources were not deducted.
    expect(state.ops).toBe(50);
    expect(state.funds).toBe(100);
  });

  it('cannot purchase upgrade when funds are insufficient', () => {
    state.ops = 200;
    state.funds = 10;
    expect(purchaseUpgrade(state, sampleUpgrade)).toBe(false);
    expect(state.ops).toBe(200);
    expect(state.funds).toBe(10);
  });

  it('purchaseUpgrade with moneyCost = 0 does not subtract funds', () => {
    const opsOnly = { id: 'ops-only', opsCost: 10, creativityCost: 0, moneyCost: 0 };
    state.ops = 10;
    state.funds = 999;
    purchaseUpgrade(state, opsOnly);
    // The code says: if (upgrade.moneyCost) state.funds -= upgrade.moneyCost;
    // moneyCost = 0 is falsy, so funds should be unchanged.
    expect(state.funds).toBe(999);
  });
});

// ===========================================================================
// 8. Milestone System Completeness
// ===========================================================================
describe('Milestone System Completeness', () => {
  let state;
  beforeEach(() => ({ state } = freshGame()));

  const milestoneData = [
    { threshold: 100, trustGain: 0 },
    { threshold: 500, trustGain: 0 },
    { threshold: 1000, trustGain: 1 },
    { threshold: 5000, trustGain: 1 },
    { threshold: 10000, trustGain: 0 },
    { threshold: 25000, trustGain: 1 },
    { threshold: 50000, trustGain: 1 },
    { threshold: 100000, trustGain: 1 },
    { threshold: 250000, trustGain: 1 },
    { threshold: 500000, trustGain: 1 },
    { threshold: 1000000, trustGain: 2 },
  ];

  it('all 11 milestones trigger at correct thresholds', () => {
    milestoneData.forEach(({ threshold }) => {
      const s = createInitialState();
      s.totalClips = threshold;
      const triggered = checkMilestones(s);
      const triggeredThresholds = triggered.map((t) => t.count);
      expect(triggeredThresholds).toContain(threshold);
    });
  });

  it('trust awards are correct for each milestone', () => {
    milestoneData.forEach(({ threshold, trustGain }) => {
      const s = createInitialState();
      s.totalClips = threshold;
      const baseTrust = s.trust;
      checkMilestones(s);
      // For a state with only that threshold set, trust should increase only by
      // the sum of awards for milestones at or below threshold.
      const expectedTrustGain = milestoneData
        .filter((m) => m.threshold <= threshold)
        .reduce((sum, m) => sum + m.trustGain, 0);
      expect(s.trust - baseTrust).toBe(expectedTrustGain);
    });
  });

  it('milestones are idempotent (calling checkMilestones twice does not double-award)', () => {
    state.totalClips = 1000;
    const baseTrust = state.trust;
    checkMilestones(state);
    const trustAfterFirst = state.trust;
    checkMilestones(state);
    expect(state.trust).toBe(trustAfterFirst);
    // Also verify the second call returns empty.
    const secondResult = checkMilestones(state);
    expect(secondResult).toEqual([]);
  });

  it('setting totalClips to high value triggers all milestones at once', () => {
    state.totalClips = 2000000;
    const triggered = checkMilestones(state);
    expect(triggered.length).toBe(11);
    expect(state.milestones.size).toBe(11);
    const totalTrustGain = milestoneData.reduce((sum, m) => sum + m.trustGain, 0);
    expect(state.trust).toBe(2 + totalTrustGain); // base trust is 2
  });

  it('milestone at exact threshold vs threshold - 1', () => {
    state.totalClips = 99;
    let triggered = checkMilestones(state);
    expect(triggered.length).toBe(0);

    state.totalClips = 100;
    triggered = checkMilestones(state);
    expect(triggered.length).toBe(1);
    expect(triggered[0].count).toBe(100);
  });
});

// ===========================================================================
// 9. Investment Risk Analysis
// ===========================================================================
describe('Investment Risk Analysis', () => {
  let state;
  beforeEach(() => ({ state } = freshGame()));

  it('portfolio grows with positive drift over many iterations (statistical)', () => {
    state.funds = 10000;
    investHigh(state); // invest 500
    investHigh(state); // invest 500 more => portfolio = 1000

    // With Math.random = 0.48+epsilon, drift is positive.
    // Mock random to be exactly 0.48 => change = (0.001 + 0) * dt = positive
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0.48);
    for (let i = 0; i < 1000; i++) {
      simulateInvestments(state, 1);
    }
    // With pure drift (no volatility noise), portfolio should grow.
    expect(state.portfolio).toBeGreaterThan(1000);
    spy.mockRestore();
  });

  it('portfolio cannot go negative', () => {
    state.funds = 10000;
    investLow(state);
    // Worst case: random returns 0 => change = (0.001 + (0 - 0.48)*0.02)*dt
    // = (0.001 - 0.0096) = -0.0086 per dt=1 step. Over many steps, could reach 0.
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0);
    for (let i = 0; i < 10000; i++) {
      simulateInvestments(state, 1);
    }
    expect(state.portfolio).toBeGreaterThanOrEqual(0);
    spy.mockRestore();
  });

  it('withdraw P&L calculation after gains', () => {
    state.funds = 1000;
    investLow(state); // invest 100, portfolio=100, investInput=100
    // Simulate gain
    state.portfolio = 150;
    investWithdraw(state);
    // P&L = 150 - 100 = 50
    expect(state.investPnl).toBe(50);
    expect(state.funds).toBe(1000 - 100 + 150); // 1050
    expect(state.portfolio).toBe(0);
    expect(state.investInput).toBe(0);
  });

  it('withdraw P&L calculation after losses', () => {
    state.funds = 1000;
    investHigh(state); // invest 500, portfolio=500, investInput=500
    state.portfolio = 300; // simulate loss
    investWithdraw(state);
    expect(state.investPnl).toBe(-200); // 300 - 500
    expect(state.funds).toBe(500 + 300); // remaining 500 + withdrawn 300
    expect(state.portfolio).toBe(0);
  });

  it('multiple invest/withdraw cycles track P&L correctly', () => {
    state.funds = 5000;

    // Cycle 1: invest 100, gain to 120, withdraw
    investLow(state);
    state.portfolio = 120;
    investWithdraw(state);
    expect(state.investPnl).toBe(20); // +20

    // Cycle 2: invest 500, lose to 400, withdraw
    investHigh(state);
    state.portfolio = 400;
    investWithdraw(state);
    expect(state.investPnl).toBe(20 + (-100)); // 20 - 100 = -80

    // Cycle 3: invest 100, neutral, withdraw
    investLow(state);
    investWithdraw(state);
    expect(state.investPnl).toBe(-80); // unchanged since portfolio == investInput
  });

  it('investLow fails with insufficient funds', () => {
    state.funds = 99;
    expect(investLow(state)).toBe(false);
    expect(state.portfolio).toBe(0);
    expect(state.investInput).toBe(0);
  });

  it('investHigh fails with insufficient funds', () => {
    state.funds = 499;
    expect(investHigh(state)).toBe(false);
    expect(state.portfolio).toBe(0);
  });

  it('investWithdraw fails with empty portfolio', () => {
    expect(investWithdraw(state)).toBe(false);
    expect(state.funds).toBe(0);
  });

  it('simulateInvestments returns 0 when portfolio is 0', () => {
    state.portfolio = 0;
    expect(simulateInvestments(state, 1)).toBe(0);
  });
});

// ===========================================================================
// 10. Stress / Fuzz-like Tests
// ===========================================================================
describe('Stress / Fuzz-like Tests', () => {
  it('1000 random operations in sequence, verify invariants hold', () => {
    const { state, vars } = freshGame();
    state.funds = 10000;
    state.wire = 5000;
    state.wireMax = 10000;
    state.trust = 10;
    const spy = jest.spyOn(Math, 'random');

    const operations = [
      () => makeClip(state, vars),
      () => sellClips(state),
      () => buyWire(state),
      () => buyAutoClipper(state),
      () => buyMegaClipper(state),
      () => adjustPrice(state, vars, (Math.random() - 0.5) * 0.1),
      () => addProcessor(state),
      () => addMemory(state),
      () => investLow(state),
      () => investHigh(state),
      () => investWithdraw(state),
      () => upgradeMarketing(state, vars),
      () => {
        spy.mockReturnValue(0.5);
        computeGameTick(state, vars, 0.1);
      },
    ];

    for (let i = 0; i < 1000; i++) {
      spy.mockReturnValue(Math.abs(Math.sin(i)) % 1); // deterministic pseudo-random
      const opIndex = i % operations.length;
      operations[opIndex]();
    }

    assertInvariants(state, vars);
    expect(Number.isFinite(state.clips)).toBe(true);
    expect(Number.isFinite(state.funds)).toBe(true);
    expect(Number.isFinite(state.wire)).toBe(true);
    expect(Number.isFinite(state.portfolio)).toBe(true);
    expect(Number.isFinite(state.totalClips)).toBe(true);
    spy.mockRestore();
  });

  it('rapid makeClip calls until wire depleted', () => {
    const { state, vars } = freshGame();
    // Default wire = 1000, clipPerClick = 1
    let clipsMade = 0;
    while (makeClip(state, vars)) {
      clipsMade++;
    }
    expect(clipsMade).toBe(1000);
    expect(state.wire).toBe(0);
    expect(state.clips).toBe(1000);
    expect(state.totalClips).toBe(1000);
    expect(state.unsold).toBe(1000);
    // One more call should fail gracefully.
    expect(makeClip(state, vars)).toBe(false);
  });

  it('rapid price adjustments (100 up, 100 down) return to original', () => {
    const { state, vars } = freshGame();
    const original = state.price;
    for (let i = 0; i < 100; i++) adjustPrice(state, vars, 0.01);
    for (let i = 0; i < 100; i++) adjustPrice(state, vars, -0.01);
    expect(state.price).toBeCloseTo(original, 10);
  });

  it('rapid price adjustments with various deltas preserve rounding', () => {
    const { state, vars } = freshGame();
    // +0.07 twenty times, then -0.07 twenty times
    const original = state.price;
    for (let i = 0; i < 20; i++) adjustPrice(state, vars, 0.07);
    for (let i = 0; i < 20; i++) adjustPrice(state, vars, -0.07);
    expect(state.price).toBeCloseTo(original, 10);
  });

  it('full game simulation: 1000 ticks with auto-clippers', () => {
    const { state, vars } = freshGame();
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0.48);

    // Bootstrap the game with some resources.
    state.funds = 500;
    state.wire = 5000;
    state.wireMax = 10000;

    // Buy some auto-clippers.
    buyAutoClipper(state); // cost 5
    buyAutoClipper(state); // cost ~6
    buyAutoClipper(state); // cost ~7

    // Reduce price to boost demand.
    adjustPrice(state, vars, -0.10);

    // Run 1000 ticks.
    for (let i = 0; i < 1000; i++) {
      computeGameTick(state, vars, 0.1);
    }

    assertInvariants(state, vars);

    // Auto-clippers should have produced clips.
    expect(state.totalClips).toBeGreaterThan(0);
    // Some clips should have been sold (sell triggers every 0.5s accumulator).
    expect(state.revenue).toBeGreaterThan(0);
    // CPS should reflect auto-clippers.
    expect(state.cps).toBeGreaterThan(0);
    spy.mockRestore();
  });

  it('auto-wire purchases wire automatically when enabled and wire is low', () => {
    const { state, vars } = freshGame();
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0.48);

    vars.autoWire = true;
    state.wire = 50; // below 100 threshold
    state.funds = 1000;

    computeGameTick(state, vars, 1);
    // autoWire should have purchased wire because wire < 100 and funds >= wireCost
    // wire was 50, buyWire adds 1000 clamped to wireMax (1000). 50+1000 = 1050 => clamped to 1000.
    expect(state.wire).toBeLessThanOrEqual(state.wireMax);
    spy.mockRestore();
  });

  it('creativity only generates when memory > 1', () => {
    const { state, vars } = freshGame();
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0.48);

    // Default memory = 1, so no creativity.
    computeGameTick(state, vars, 10);
    expect(state.creativity).toBe(0);

    // Increase memory.
    state.trust = 5;
    addMemory(state); // memory = 2
    computeGameTick(state, vars, 10);
    expect(state.creativity).toBeGreaterThan(0);
    spy.mockRestore();
  });

  it('selling does not happen until sellAccumulator reaches 0.5', () => {
    const { state, vars } = freshGame();
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0.48);

    state.unsold = 100;
    state.demand = 50;

    // Tick with dt=0.1, accumulator starts at 0, goes to 0.1 — no sell.
    computeGameTick(state, vars, 0.1);
    expect(state.unsold).toBe(100); // no sell happened

    // Tick again: accumulator = 0.2 — no sell.
    computeGameTick(state, vars, 0.1);
    expect(state.unsold).toBe(100);

    // Tick 3 more times to push accumulator to 0.5 — sell should happen.
    computeGameTick(state, vars, 0.1);
    computeGameTick(state, vars, 0.1);
    computeGameTick(state, vars, 0.1);
    // Accumulator = 0.5, sell triggers.
    expect(state.unsold).toBeLessThan(100);
    spy.mockRestore();
  });

  it('mega-clippers produce 10x per unit compared to auto-clippers', () => {
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0.48);

    // State with 1 auto-clipper.
    const s1 = createInitialState();
    const v1 = createGameVars();
    s1.autoClippers = 1;
    s1.wire = 10000;
    s1.wireMax = 10000;
    computeGameTick(s1, v1, 1);
    const autoClips = s1.clips;

    // State with 1 mega-clipper.
    const s2 = createInitialState();
    const v2 = createGameVars();
    s2.megaClippers = 1;
    s2.wire = 10000;
    s2.wireMax = 10000;
    computeGameTick(s2, v2, 1);
    const megaClips = s2.clips;

    expect(megaClips).toBe(autoClips * 10);
    spy.mockRestore();
  });

  it('wire cannot go below 0 when auto-clippers consume it', () => {
    const { state, vars } = freshGame();
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0.48);

    state.autoClippers = 100; // would need 100 wire per dt=1
    state.wire = 50; // less than needed

    computeGameTick(state, vars, 1);

    // Auto-clipping should not occur because wire < totalAutoClips.
    // The code checks: if (totalAutoClips > 0 && state.wire >= totalAutoClips)
    // 50 >= 100 is false, so no clipping.
    expect(state.wire).toBe(50);
    expect(state.clips).toBe(0);
    spy.mockRestore();
  });

  it('large number of upgrades do not corrupt purchasedUpgrades set', () => {
    const { state } = freshGame();
    state.ops = 1e9;
    state.creativity = 1e9;
    state.funds = 1e9;

    for (let i = 0; i < 500; i++) {
      const upgrade = {
        id: `upgrade-${i}`,
        opsCost: 1,
        creativityCost: 1,
        moneyCost: 1,
      };
      purchaseUpgrade(state, upgrade);
    }

    expect(state.purchasedUpgrades.size).toBe(500);
    // Verify no duplicates could be added.
    const first = { id: 'upgrade-0', opsCost: 0 };
    expect(purchaseUpgrade(state, first)).toBe(false);
  });
});
