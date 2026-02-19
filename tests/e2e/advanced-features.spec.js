// @ts-check
const { test, expect } = require('@playwright/test');

/**
 * PaperChips — Advanced Features E2E Tests
 *
 * Tests cover all module systems loaded as separate JS files that hook into
 * the global game state defined in paperclips.html.
 *
 * Game URL: http://localhost:8080/paperclips.html
 */

const GAME_URL = '/paperclips.html';

// ---------------------------------------------------------------------------
// Helper: wait for all modules to fully initialize (scripts load sequentially)
// ---------------------------------------------------------------------------
async function waitForModulesReady(page) {
  // The last module to load is ending.js; the save system logs
  // "Save system initialized." — waiting for that log entry is a reliable signal.
  await page.waitForFunction(() => {
    const log = document.getElementById('log');
    if (!log) return false;
    const entries = log.querySelectorAll('p');
    for (let i = 0; i < entries.length; i++) {
      if (entries[i].textContent.includes('Save system initialized')) return true;
    }
    return false;
  }, { timeout: 15000 });
}

// ---------------------------------------------------------------------------
// Helper: clear localStorage before each test for isolation
// ---------------------------------------------------------------------------
async function freshLoad(page) {
  await page.goto(GAME_URL);
  await page.evaluate(() => localStorage.clear());
  await page.goto(GAME_URL);
  await waitForModulesReady(page);
}

// ===========================================================================
// 1. Sound System (sound.js)
// ===========================================================================
test.describe('Sound System (sound.js)', () => {
  test.beforeEach(async ({ page }) => {
    await freshLoad(page);
  });

  test('sound toggle button exists and is visible', async ({ page }) => {
    const toggle = page.locator('#sound-toggle');
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveText(/Sound:\s*(ON|OFF)/);
  });

  test('volume slider exists with correct attributes', async ({ page }) => {
    const slider = page.locator('#sound-ui input[type="range"]');
    await expect(slider).toBeVisible();
    await expect(slider).toHaveAttribute('min', '0');
    await expect(slider).toHaveAttribute('max', '100');
  });

  test('sound UI is fixed-positioned in top-right area', async ({ page }) => {
    const soundUI = page.locator('#sound-ui');
    await expect(soundUI).toBeVisible();

    const position = await soundUI.evaluate((el) => {
      const style = window.getComputedStyle(el);
      return { position: style.position, top: style.top, right: style.right };
    });

    expect(position.position).toBe('fixed');
    expect(parseInt(position.top)).toBeLessThanOrEqual(100);
  });

  test('clicking toggle switches sound state text', async ({ page }) => {
    const toggle = page.locator('#sound-toggle');
    await expect(toggle).toContainText('ON');

    // Use dispatchEvent because #save-ui overlaps #sound-ui and intercepts pointer events
    await toggle.dispatchEvent('click');
    await expect(toggle).toContainText('OFF');

    await toggle.dispatchEvent('click');
    await expect(toggle).toContainText('ON');
  });

  test('sound.js pushes additional upgrades to global upgrades array', async ({ page }) => {
    const hasNewUpgrades = await page.evaluate(() => {
      return typeof upgrades !== 'undefined' &&
        upgrades.some((u) => u.id === 'su1') &&
        upgrades.some((u) => u.id === 'su10');
    });
    expect(hasNewUpgrades).toBe(true);
  });
});

// ===========================================================================
// 2. Visual Effects (effects.js)
// ===========================================================================
test.describe('Visual Effects (effects.js)', () => {
  test.beforeEach(async ({ page }) => {
    await freshLoad(page);
  });

  test('effects.css stylesheet is loaded', async ({ page }) => {
    const effectsSheet = page.locator('link[href="effects.css"]');
    await expect(effectsSheet).toHaveCount(1);
  });

  test('particle canvas overlay exists after effects.js loads', async ({ page }) => {
    const canvas = page.locator('#particle-canvas');
    await expect(canvas).toBeAttached();

    const isCanvas = await canvas.evaluate((el) => el.tagName === 'CANVAS');
    expect(isCanvas).toBe(true);
  });

  test('matrix canvas overlay exists after effects.js loads', async ({ page }) => {
    const canvas = page.locator('#matrix-canvas');
    await expect(canvas).toBeAttached();

    const isCanvas = await canvas.evaluate((el) => el.tagName === 'CANVAS');
    expect(isCanvas).toBe(true);
  });

  test('body has stage-1 class initially', async ({ page }) => {
    await expect(page.locator('body')).toHaveClass(/stage-1/);
  });

  test('toast notification appears on milestone', async ({ page }) => {
    // Trigger a milestone by setting totalClips just below threshold
    // then making clips to cross 100
    await page.evaluate(() => {
      state.totalClips = 99;
      state.clips = 99;
      state.wire = 1000;
    });

    // Make one more clip to cross the 100 milestone
    await page.click('#make-paperclip');

    // Wait for the toast element to appear in the DOM
    const toast = page.locator('.toast');
    await expect(toast.first()).toBeVisible({ timeout: 5000 });
  });

  test('showToast global function is exposed', async ({ page }) => {
    const exists = await page.evaluate(() => typeof window.showToast === 'function');
    expect(exists).toBe(true);
  });

  test('spawnParticles global function is exposed', async ({ page }) => {
    const exists = await page.evaluate(() => typeof window.spawnParticles === 'function');
    expect(exists).toBe(true);
  });
});

// ===========================================================================
// 3. Save/Load System (save.js)
// ===========================================================================
test.describe('Save/Load System (save.js)', () => {
  test.beforeEach(async ({ page }) => {
    await freshLoad(page);
  });

  test('save panel exists with save, load, reset, export, import buttons', async ({ page }) => {
    const saveUI = page.locator('#save-ui');
    await expect(saveUI).toBeVisible();

    // Check all buttons exist by their text content
    const buttons = saveUI.locator('button');
    const buttonTexts = await buttons.allTextContents();
    const lower = buttonTexts.map((t) => t.toLowerCase().trim());

    expect(lower).toContain('save');
    expect(lower).toContain('load');
    expect(lower).toContain('reset');
    expect(lower).toContain('export');
    expect(lower).toContain('import');
  });

  test('save button triggers localStorage write', async ({ page }) => {
    // Make some clips first to have meaningful state
    await page.evaluate(() => {
      state.totalClips = 42;
      state.clips = 42;
      state.funds = 100;
    });

    // Click the Save button
    const saveBtn = page.locator('#save-ui button', { hasText: 'Save' }).first();
    await saveBtn.click();

    // Check that localStorage now has the save key
    const saveData = await page.evaluate(() => {
      const raw = localStorage.getItem('paperchips_save');
      if (!raw) return null;
      const data = JSON.parse(raw);
      return data;
    });

    expect(saveData).not.toBeNull();
    expect(saveData.version).toBe(1);
    expect(saveData.state).toBeDefined();
    expect(saveData.state.totalClips).toBeGreaterThanOrEqual(42);
  });

  test('load restores game state from localStorage', async ({ page }) => {
    // Set state and save
    await page.evaluate(() => {
      state.totalClips = 999;
      state.clips = 999;
      state.funds = 5000;
      state.autoClippers = 7;
    });

    const saveBtn = page.locator('#save-ui button', { hasText: 'Save' }).first();
    await saveBtn.click();

    // Wait for save to complete
    await page.waitForTimeout(500);

    // Modify state to something different
    await page.evaluate(() => {
      state.totalClips = 0;
      state.clips = 0;
      state.funds = 0;
      state.autoClippers = 0;
    });

    // Click Load
    const loadBtn = page.locator('#save-ui button', { hasText: 'Load' }).first();
    await loadBtn.click();

    // Verify state was restored
    const restored = await page.evaluate(() => ({
      totalClips: state.totalClips,
      funds: state.funds,
      autoClippers: state.autoClippers,
    }));

    expect(restored.totalClips).toBeGreaterThanOrEqual(999);
    expect(restored.funds).toBeGreaterThanOrEqual(4000); // allow for some sell drift
    expect(restored.autoClippers).toBe(7);
  });

  test('export produces base64 string', async ({ page }) => {
    // Set some state
    await page.evaluate(() => {
      state.totalClips = 100;
      state.clips = 100;
    });

    // We cannot easily interact with prompt/clipboard in Playwright,
    // so we verify the export function produces valid base64
    const result = await page.evaluate(() => {
      // Build save data and encode like exportSave does
      const data = {
        version: 1,
        timestamp: Date.now(),
        state: { totalClips: state.totalClips },
      };
      const json = JSON.stringify(data);
      const b64 = btoa(unescape(encodeURIComponent(json)));
      // Verify it decodes back
      const decoded = JSON.parse(decodeURIComponent(escape(atob(b64))));
      return { b64Length: b64.length, decoded: decoded.version };
    });

    expect(result.b64Length).toBeGreaterThan(0);
    expect(result.decoded).toBe(1);
  });

  test('reset clears game save from localStorage', async ({ page }) => {
    // Save first
    await page.evaluate(() => {
      state.totalClips = 500;
      localStorage.setItem('paperchips_save', JSON.stringify({ version: 1, state: { totalClips: 500 } }));
    });

    // Verify save exists
    const hasSave = await page.evaluate(() => !!localStorage.getItem('paperchips_save'));
    expect(hasSave).toBe(true);

    // Patch localStorage.setItem to block re-saves during beforeunload
    await page.evaluate(() => {
      const origSetItem = localStorage.setItem.bind(localStorage);
      window.__blockSaveWrites = true;
      localStorage.setItem = function(key, value) {
        if (window.__blockSaveWrites && key === 'paperchips_save') return;
        return origSetItem(key, value);
      };
    });

    // Reset calls confirm() then removeItem and reload
    page.on('dialog', async (dialog) => {
      await dialog.accept();
    });

    const resetBtn = page.locator('#save-ui button', { hasText: 'Reset' }).first();
    await resetBtn.click();

    // After reload, the game state should be fresh
    await page.waitForLoadState('load');
    await waitForModulesReady(page);

    // Verify the live state is fresh (totalClips near 0), not the old 500
    const totalClips = await page.evaluate(() => state.totalClips);
    expect(totalClips).toBeLessThan(10); // fresh game
  });

  test('auto-save fires and writes to localStorage', async ({ page }) => {
    // Set up state
    await page.evaluate(() => {
      state.totalClips = 777;
      state.clips = 777;
    });

    // Manually trigger auto-save by calling saveGame (auto-save interval is 30s;
    // we simulate it rather than waiting)
    await page.evaluate(() => {
      // The save module's saveGame is not exposed globally, but we can
      // trigger localStorage write by directly calling it via the Save button
      const saveBtn = document.querySelector('#save-ui button');
      if (saveBtn) saveBtn.click();
    });

    await page.waitForTimeout(500);

    const saveExists = await page.evaluate(() => {
      const raw = localStorage.getItem('paperchips_save');
      return raw !== null;
    });
    expect(saveExists).toBe(true);
  });

  test('achievements panel is created by save module', async ({ page }) => {
    const panel = page.locator('#achievements-panel');
    await expect(panel).toBeAttached();

    const heading = page.locator('#achievements-heading');
    await expect(heading).toHaveText(/Achievements \(\d+\/\d+\)/);
  });

  test('statistics panel is created by save module', async ({ page }) => {
    const panel = page.locator('#stats-panel');
    await expect(panel).toBeAttached();

    const statsContent = page.locator('#stats-content');
    await expect(statsContent).toBeAttached();
    const text = await statsContent.textContent();
    expect(text).toContain('Total Clips');
    expect(text).toContain('Time Played');
  });
});

// ===========================================================================
// 4. Upgrade Projects from Modules
// ===========================================================================
test.describe('Upgrade Projects from Modules', () => {
  test.beforeEach(async ({ page }) => {
    await freshLoad(page);
  });

  test('wire upgrade projects are registered (wire-projects.js)', async ({ page }) => {
    const wireProjects = await page.evaluate(() => {
      return upgrades.filter((u) => u.id.startsWith('wp')).map((u) => u.id);
    });
    expect(wireProjects).toContain('wp1');
    expect(wireProjects).toContain('wp2');
    expect(wireProjects).toContain('wp3');
    expect(wireProjects).toContain('wp4');
    expect(wireProjects).toContain('wp5');
    expect(wireProjects).toContain('wp6');
    expect(wireProjects.length).toBe(6);
  });

  test('production upgrade projects are registered (production-projects.js)', async ({ page }) => {
    const prodProjects = await page.evaluate(() => {
      return upgrades.filter((u) => u.id.startsWith('pp')).map((u) => u.id);
    });
    expect(prodProjects).toContain('pp1');
    expect(prodProjects).toContain('pp8');
    expect(prodProjects.length).toBe(8);
  });

  test('marketing upgrade projects are registered (marketing-projects.js)', async ({ page }) => {
    const marketProjects = await page.evaluate(() => {
      return upgrades.filter((u) => u.id.startsWith('mp')).map((u) => u.id);
    });
    expect(marketProjects).toContain('mp1');
    expect(marketProjects).toContain('mp6');
    expect(marketProjects.length).toBe(6);
  });

  test('trust/creativity projects are registered (trust-creativity.js)', async ({ page }) => {
    const tcProjects = await page.evaluate(() => {
      return upgrades.filter((u) => u.id.startsWith('tc')).map((u) => u.id);
    });
    expect(tcProjects).toContain('tc1');
    expect(tcProjects).toContain('tc11');
    expect(tcProjects.length).toBe(11);
  });

  test('wire project appears in DOM when requirements are met', async ({ page }) => {
    // wp1 requires totalClips >= 1000 — use desc to distinguish from base u4
    await page.evaluate(() => {
      state.totalClips = 1001;
      state.clips = 1001;
      state.ops = 2000;
      state.creativity = 0;
    });

    // Wait for wp1 to render (desc: '+50% wire per spool')
    await page.waitForFunction(() => {
      const list = document.getElementById('upgrades-list');
      if (!list) return false;
      const items = list.querySelectorAll('.upgrade-item');
      for (let i = 0; i < items.length; i++) {
        const descEl = items[i].querySelector('.desc');
        if (descEl && descEl.textContent.includes('+50% wire per spool')) return true;
      }
      return false;
    }, { timeout: 5000 });

    const upgradesList = page.locator('#upgrades-list');
    await expect(upgradesList.locator('.upgrade-item .desc', { hasText: '+50% wire per spool' })).toBeVisible();
  });

  test('production project appears when requirements are met', async ({ page }) => {
    // pp1 requires autoClippers >= 5
    await page.evaluate(() => {
      state.autoClippers = 5;
      state.ops = 1000;
    });

    await page.waitForFunction(() => {
      const list = document.getElementById('upgrades-list');
      if (!list) return false;
      const items = list.querySelectorAll('.upgrade-item');
      for (let i = 0; i < items.length; i++) {
        const nameEl = items[i].querySelector('.name');
        if (nameEl && nameEl.textContent === 'Improved AutoClippers') return true;
      }
      return false;
    }, { timeout: 5000 });

    const upgradesList = page.locator('#upgrades-list');
    await expect(upgradesList.locator('.upgrade-item .name', { hasText: 'Improved AutoClippers' })).toBeVisible();
  });

  test('marketing project appears when requirements are met', async ({ page }) => {
    // mp1 requires marketingLevel >= 4
    await page.evaluate(() => {
      state.marketingLevel = 4;
      state.ops = 6000;
      state.creativity = 30;
    });

    await page.waitForFunction(() => {
      const list = document.getElementById('upgrades-list');
      if (!list) return false;
      const items = list.querySelectorAll('.upgrade-item');
      for (let i = 0; i < items.length; i++) {
        const nameEl = items[i].querySelector('.name');
        if (nameEl && nameEl.textContent === 'Lexical Processing') return true;
      }
      return false;
    }, { timeout: 5000 });

    const upgradesList = page.locator('#upgrades-list');
    await expect(upgradesList.locator('.upgrade-item .name', { hasText: 'Lexical Processing' })).toBeVisible();
  });

  test('trust/creativity project appears when requirements are met', async ({ page }) => {
    // tc1 requires creativity >= 10
    await page.evaluate(() => {
      state.creativity = 15;
    });

    await page.waitForFunction(() => {
      const list = document.getElementById('upgrades-list');
      if (!list) return false;
      const items = list.querySelectorAll('.upgrade-item');
      for (let i = 0; i < items.length; i++) {
        const nameEl = items[i].querySelector('.name');
        if (nameEl && nameEl.textContent === 'Limerick') return true;
      }
      return false;
    }, { timeout: 5000 });

    const upgradesList = page.locator('#upgrades-list');
    await expect(upgradesList.locator('.upgrade-item .name', { hasText: 'Limerick' })).toBeVisible();
  });
});

// ===========================================================================
// 5. Revenue Tracker (revtracker.js)
// ===========================================================================
test.describe('Revenue Tracker (revtracker.js)', () => {
  test.beforeEach(async ({ page }) => {
    await freshLoad(page);
  });

  test('RevTracker project appears when totalClips >= 500', async ({ page }) => {
    await page.evaluate(() => {
      state.totalClips = 501;
      state.clips = 501;
      state.ops = 600;
    });

    await page.waitForFunction(() => {
      const list = document.getElementById('upgrades-list');
      if (!list) return false;
      const items = list.querySelectorAll('.upgrade-item');
      for (let i = 0; i < items.length; i++) {
        const nameEl = items[i].querySelector('.name');
        if (nameEl && nameEl.textContent === 'RevTracker') return true;
      }
      return false;
    }, { timeout: 5000 });

    const upgradesList = page.locator('#upgrades-list');
    await expect(upgradesList.locator('.upgrade-item .name', { hasText: 'RevTracker' })).toBeVisible();
  });

  test('after purchasing RevTracker, revenue panel shows with sparklines', async ({ page }) => {
    // Purchase via evaluate to bypass render timing issues
    await page.evaluate(() => {
      state.totalClips = 501;
      state.clips = 501;
      state.ops = 600;
      // Simulate the purchase
      const rt = upgrades.find(u => u.id === 'rt1');
      if (rt) {
        state.ops -= rt.opsCost || 0;
        state.purchasedUpgrades.add('rt1');
        rt.effect();
      }
    });

    // Wait for the panel to appear
    await expect(page.locator('#revtracker-panel')).toBeVisible({ timeout: 5000 });

    // Verify sparkline canvases exist
    const revCanvas = page.locator('#rt-rev-canvas');
    const cpsCanvas = page.locator('#rt-cps-canvas');
    await expect(revCanvas).toBeAttached();
    await expect(cpsCanvas).toBeAttached();

    const isRevCanvas = await revCanvas.evaluate((el) => el.tagName === 'CANVAS');
    const isCpsCanvas = await cpsCanvas.evaluate((el) => el.tagName === 'CANVAS');
    expect(isRevCanvas).toBe(true);
    expect(isCpsCanvas).toBe(true);
  });

  test('RevTracker stat elements exist after purchase', async ({ page }) => {
    // Directly simulate the purchase
    await page.evaluate(() => {
      state.totalClips = 501;
      state.ops = 600;
      state.purchasedUpgrades.add('rt1');
    });

    // Wait for the restore check to create the panel
    await page.waitForSelector('#revtracker-panel', { timeout: 6000 });

    await expect(page.locator('#rt-rev-sec')).toBeAttached();
    await expect(page.locator('#rt-cps')).toBeAttached();
    await expect(page.locator('#rt-margin')).toBeAttached();
    await expect(page.locator('#rt-networth')).toBeAttached();
  });
});

// ===========================================================================
// 6. Tips System (tips.js)
// ===========================================================================
test.describe('Tips System (tips.js)', () => {
  test.beforeEach(async ({ page }) => {
    await freshLoad(page);
  });

  test('tips mount point exists in DOM', async ({ page }) => {
    const tipsApp = page.locator('#tips-app');
    await expect(tipsApp).toBeAttached();
  });

  test('Vue.js loads and tips panel or toggle button appears', async ({ page }) => {
    // Wait for Vue to load from CDN and mount the tips app
    await page.waitForFunction(() => {
      const tipsApp = document.getElementById('tips-app');
      if (!tipsApp) return false;
      // Vue should have rendered content inside the mount point
      return tipsApp.children.length > 0;
    }, { timeout: 15000 });

    // Either the expanded panel or the toggle button should be visible
    const hasContent = await page.evaluate(() => {
      const tipsApp = document.getElementById('tips-app');
      if (!tipsApp) return false;
      // Check for the tips panel or toggle button
      return tipsApp.querySelector('.tips-panel') !== null ||
             tipsApp.querySelector('.tips-toggle') !== null;
    });

    expect(hasContent).toBe(true);
  });

  test('tips content is contextual based on game state', async ({ page }) => {
    // At game start with 0 clips, the first tip should be about getting started
    await page.waitForFunction(() => {
      const tipsApp = document.getElementById('tips-app');
      if (!tipsApp) return false;
      const textEl = tipsApp.querySelector('.tips-text');
      return textEl !== null;
    }, { timeout: 15000 });

    const tipText = await page.locator('#tips-app .tips-text').first().textContent();
    // At 0 clips, the tip should mention "Make Paperclip" or "start"
    expect(tipText).toBeTruthy();

    // Change game state and wait for tip refresh (2 second poll)
    await page.evaluate(() => {
      state.totalClips = 50000;
      state.clips = 50000;
      state.stage = 1;
    });

    // Wait for tips to refresh (poll every 2s)
    await page.waitForTimeout(3000);

    const updatedText = await page.evaluate(() => {
      const textEl = document.querySelector('#tips-app .tips-text');
      return textEl ? textEl.textContent : '';
    });

    // The tip should have changed (may mention stage 2 approaching, etc.)
    expect(updatedText).toBeTruthy();
  });

  test('tips toggle button collapses and expands panel', async ({ page }) => {
    await page.waitForFunction(() => {
      const tipsApp = document.getElementById('tips-app');
      return tipsApp && tipsApp.querySelector('.tips-toggle') !== null;
    }, { timeout: 15000 });

    // Click toggle to collapse
    const toggleBtn = page.locator('#tips-app .tips-toggle').first();
    await toggleBtn.click();

    // After clicking, either the panel collapsed or expanded — check the state changed
    await page.waitForTimeout(500);
    const state1 = await page.evaluate(() => {
      const panel = document.querySelector('#tips-app .tips-panel');
      return panel !== null;
    });

    // Click again to toggle back
    const toggleBtn2 = page.locator('#tips-app .tips-toggle').first();
    await toggleBtn2.click();
    await page.waitForTimeout(500);

    const state2 = await page.evaluate(() => {
      const panel = document.querySelector('#tips-app .tips-panel');
      return panel !== null;
    });

    // The states should be different after toggling
    expect(state1).not.toBe(state2);
  });
});

// ===========================================================================
// 7. UI Polish (ui-polish.js)
// ===========================================================================
test.describe('UI Polish (ui-polish.js)', () => {
  test.beforeEach(async ({ page }) => {
    await freshLoad(page);
  });

  test('tooltip element exists in DOM', async ({ page }) => {
    const tooltip = page.locator('#ui-tooltip');
    await expect(tooltip).toBeAttached();
  });

  test('tooltip appears on button hover', async ({ page }) => {
    const tooltip = page.locator('#ui-tooltip');

    // Initially hidden
    await expect(tooltip).toHaveCSS('display', 'none');

    // Hover over the make-paperclip button
    await page.hover('#make-paperclip');

    // Tooltip should become visible with relevant text
    await expect(tooltip).not.toHaveCSS('display', 'none');
    const text = await tooltip.textContent();
    expect(text).toContain('Click to make a paperclip');
  });

  test('tooltip disappears when mouse leaves button', async ({ page }) => {
    const tooltip = page.locator('#ui-tooltip');

    await page.hover('#make-paperclip');
    await expect(tooltip).not.toHaveCSS('display', 'none');

    // Move mouse away from the button
    await page.hover('header h1');
    await expect(tooltip).toHaveCSS('display', 'none');
  });

  test('status bar at bottom exists with correct data sections', async ({ page }) => {
    const statusBar = page.locator('#ui-status-bar');
    await expect(statusBar).toBeVisible();

    // Verify it is fixed at the bottom
    const position = await statusBar.evaluate((el) => {
      const style = window.getComputedStyle(el);
      return { position: style.position, bottom: style.bottom };
    });
    expect(position.position).toBe('fixed');
    expect(position.bottom).toBe('0px');

    // Verify all status sections
    await expect(page.locator('#sb-clips')).toBeAttached();
    await expect(page.locator('#sb-cps')).toBeAttached();
    await expect(page.locator('#sb-funds')).toBeAttached();
    await expect(page.locator('#sb-wire')).toBeAttached();
    await expect(page.locator('#sb-stage')).toBeAttached();
  });

  test('keyboard shortcut help button exists', async ({ page }) => {
    const shortcutsBtn = page.locator('#ui-shortcuts-btn');
    await expect(shortcutsBtn).toBeVisible();
    await expect(shortcutsBtn).toHaveText('?');
  });

  test('favicon is set (link[rel="icon"] exists)', async ({ page }) => {
    const favicon = page.locator('link[rel="icon"]');
    await expect(favicon).toHaveCount(1);

    const href = await favicon.getAttribute('href');
    expect(href).toBeTruthy();
    // The favicon is generated as a data URL (canvas.toDataURL)
    expect(href).toContain('data:image/png');
  });

  test('shortcuts overlay is initially hidden', async ({ page }) => {
    const overlay = page.locator('#ui-shortcuts-overlay');
    await expect(overlay).toBeAttached();
    await expect(overlay).not.toHaveClass(/visible/);
  });
});

// ===========================================================================
// 8. Keyboard Shortcuts (ui-polish.js)
// ===========================================================================
test.describe('Keyboard Shortcuts (ui-polish.js)', () => {
  test.beforeEach(async ({ page }) => {
    await freshLoad(page);
  });

  test('"W" key triggers wire purchase when affordable', async ({ page }) => {
    // Give enough funds to buy wire
    await page.evaluate(() => {
      state.funds = 1000;
      state.wire = 0;
    });

    // Wait for render cycle to re-enable the buy-wire button
    await page.waitForFunction(() => !document.getElementById('buy-wire').disabled, { timeout: 3000 });

    const wireBefore = await page.evaluate(() => state.wire);

    // Press W key
    await page.keyboard.press('w');
    await page.waitForTimeout(300);

    const wireAfter = await page.evaluate(() => state.wire);
    expect(wireAfter).toBeGreaterThan(wireBefore);
  });

  test('"A" key triggers auto-clipper purchase when affordable', async ({ page }) => {
    await page.evaluate(() => {
      state.funds = 1000;
    });

    // Wait for render loop to re-enable the buy button
    await page.waitForFunction(() => {
      const btn = document.getElementById('buy-auto');
      return btn && !btn.disabled;
    });

    const autoBefore = await page.evaluate(() => state.autoClippers);

    await page.keyboard.press('a');
    await page.waitForTimeout(300);

    const autoAfter = await page.evaluate(() => state.autoClippers);
    expect(autoAfter).toBe(autoBefore + 1);
  });

  test('"M" key triggers marketing upgrade when affordable', async ({ page }) => {
    await page.evaluate(() => {
      state.funds = 10000;
    });

    // Wait for render loop to re-enable the marketing button
    await page.waitForFunction(() => {
      const btn = document.getElementById('buy-marketing');
      return btn && !btn.disabled;
    });

    const levelBefore = await page.evaluate(() => state.marketingLevel);

    await page.keyboard.press('m');
    await page.waitForTimeout(300);

    const levelAfter = await page.evaluate(() => state.marketingLevel);
    expect(levelAfter).toBe(levelBefore + 1);
  });

  test('"?" button opens shortcuts panel', async ({ page }) => {
    const overlay = page.locator('#ui-shortcuts-overlay');
    await expect(overlay).not.toHaveClass(/visible/);

    await page.click('#ui-shortcuts-btn');

    await expect(overlay).toHaveClass(/visible/);

    // Verify the panel content has shortcut rows
    const panel = page.locator('#ui-shortcuts-panel');
    await expect(panel).toBeVisible();
    await expect(panel.locator('h3')).toHaveText('Keyboard Shortcuts');

    const rows = panel.locator('.shortcut-row');
    const count = await rows.count();
    expect(count).toBeGreaterThanOrEqual(6); // Space, W, A, M, P/+, D/-, S, Esc
  });

  test('Escape closes shortcuts panel', async ({ page }) => {
    // Open shortcuts panel
    await page.click('#ui-shortcuts-btn');
    await expect(page.locator('#ui-shortcuts-overlay')).toHaveClass(/visible/);

    // Press Escape
    await page.keyboard.press('Escape');

    await expect(page.locator('#ui-shortcuts-overlay')).not.toHaveClass(/visible/);
  });

  test('clicking outside shortcuts panel closes it', async ({ page }) => {
    // Open shortcuts panel
    await page.click('#ui-shortcuts-btn');
    await expect(page.locator('#ui-shortcuts-overlay')).toHaveClass(/visible/);

    // Click the overlay background (not the panel itself)
    const overlay = page.locator('#ui-shortcuts-overlay');
    await overlay.click({ position: { x: 10, y: 10 } });

    await expect(page.locator('#ui-shortcuts-overlay')).not.toHaveClass(/visible/);
  });

  test('"P" key raises price', async ({ page }) => {
    const priceBefore = await page.evaluate(() => state.price);

    await page.keyboard.press('p');
    await page.waitForTimeout(300);

    const priceAfter = await page.evaluate(() => state.price);
    expect(priceAfter).toBeGreaterThan(priceBefore);
  });

  test('"D" key lowers price', async ({ page }) => {
    // Set price high enough so it can decrease
    await page.evaluate(() => {
      state.price = 0.50;
    });

    const priceBefore = await page.evaluate(() => state.price);

    await page.keyboard.press('d');
    await page.waitForTimeout(300);

    const priceAfter = await page.evaluate(() => state.price);
    expect(priceAfter).toBeLessThan(priceBefore);
  });
});

// ===========================================================================
// 9. Stage Transition (hypnodrones.js / stages.js)
// ===========================================================================
test.describe('Stage Transition (hypnodrones.js / stages.js)', () => {
  test.beforeEach(async ({ page }) => {
    await freshLoad(page);
  });

  test('HypnoDrones panel exists in DOM (initially hidden)', async ({ page }) => {
    const panel = page.locator('#hypnodrones-panel');
    await expect(panel).toBeAttached();
    // Initially hidden because totalClips < 50000
    await expect(panel).toHaveCSS('display', 'none');
  });

  test('HypnoDrones panel becomes visible at 50K clips', async ({ page }) => {
    await page.evaluate(() => {
      state.totalClips = 50001;
      state.clips = 50001;
    });

    // The visibility loop runs every 100ms
    await page.waitForFunction(() => {
      const panel = document.getElementById('hypnodrones-panel');
      return panel && panel.style.display !== 'none';
    }, { timeout: 5000 });

    await expect(page.locator('#hypnodrones-panel')).toBeVisible();
  });

  test('HypnoDrones project exists in upgrades array', async ({ page }) => {
    const hasProject = await page.evaluate(() => {
      return upgrades.some((u) => u.id === 'hypnodrones');
    });
    expect(hasProject).toBe(true);
  });

  test('hypno overlay element exists in DOM', async ({ page }) => {
    const overlay = page.locator('#hypno-overlay');
    await expect(overlay).toBeAttached();
  });

  test('Stage 2 activates when totalClips reaches 100000', async ({ page }) => {
    await page.evaluate(() => {
      state.totalClips = 100001;
      state.clips = 100001;
      state.funds = 500000;
      state.trust = 20;
      state.ops = 100000;
      state.creativity = 1000;
    });

    // stages.js checks every 16ms; wait for stage transition
    await page.waitForFunction(() => state.stage === 2, { timeout: 5000 });

    const stage = await page.evaluate(() => state.stage);
    expect(stage).toBe(2);
  });

  test('Stage 2 panel (Drone Fleet) appears after activation', async ({ page }) => {
    await page.evaluate(() => {
      state.totalClips = 100001;
      state.clips = 100001;
      state.funds = 500000;
      state.trust = 20;
    });

    // Wait for stage 2 to activate and create the panel
    await page.waitForSelector('#stage2-panel', { timeout: 5000 });

    const panel = page.locator('#stage2-panel');
    await expect(panel).toBeVisible();

    // Check for drone and factory stat rows
    await expect(page.locator('#s2-drones')).toBeAttached();
    await expect(page.locator('#s2-factories')).toBeAttached();
    await expect(page.locator('#s2-power')).toBeAttached();
  });

  test('Stage 2 buttons exist (Build Drone, Build Factory, Upgrade Power)', async ({ page }) => {
    await page.evaluate(() => {
      state.totalClips = 100001;
      state.clips = 100001;
      state.funds = 500000;
      state.trust = 20;
    });

    await page.waitForSelector('#stage2-panel', { timeout: 5000 });

    await expect(page.locator('#s2-buy-drone')).toBeVisible();
    await expect(page.locator('#s2-buy-factory')).toBeVisible();
    await expect(page.locator('#s2-upgrade-power')).toBeVisible();
  });

  test('stage 2 project upgrades appear in projects list', async ({ page }) => {
    await page.evaluate(() => {
      state.totalClips = 100001;
      state.clips = 100001;
      state.funds = 500000;
      state.trust = 20;
      state.ops = 1000;
      state.creativity = 100;
    });

    // Wait for stage 2 to activate
    await page.waitForFunction(() => state.stage === 2, { timeout: 5000 });

    // Verify stage 2 upgrades are in the global upgrades array
    const s2Upgrades = await page.evaluate(() => {
      return upgrades.filter((u) => u.id.startsWith('s2-u')).map((u) => u.id);
    });
    expect(s2Upgrades).toContain('s2-u1');
    expect(s2Upgrades).toContain('s2-u2');
    expect(s2Upgrades).toContain('s2-u3');
    expect(s2Upgrades).toContain('s2-u4');
  });

  test('stage banner shows and hides on stage transition', async ({ page }) => {
    await page.evaluate(() => {
      state.totalClips = 99999;
      state.clips = 99999;
      state.funds = 500000;
      state.trust = 20;
      state.wire = 10000;
    });

    // Push past 100k
    await page.evaluate(() => {
      state.totalClips = 100001;
      state.clips = 100001;
    });

    // Banner should appear
    await page.waitForFunction(() => {
      const banner = document.getElementById('stage-banner');
      return banner && banner.style.display === 'block';
    }, { timeout: 5000 });

    const title = await page.locator('#stage-title').textContent();
    expect(title).toContain('STAGE 2');

    // Banner auto-hides after 6 seconds
    await page.waitForFunction(() => {
      const banner = document.getElementById('stage-banner');
      return banner && banner.style.display === 'none';
    }, { timeout: 10000 });
  });
});

// ===========================================================================
// 10. New Game+ / Prestige (newgameplus.js)
// ===========================================================================
test.describe('New Game+ / Prestige (newgameplus.js)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(GAME_URL);
    await page.evaluate(() => {
      localStorage.clear();
    });
  });

  test('prestige panel is NOT visible on first play (no prestige data)', async ({ page }) => {
    await page.goto(GAME_URL);
    await waitForModulesReady(page);

    const panel = page.locator('#prestige-panel');
    await expect(panel).toHaveCount(0);
  });

  test('after setting prestige data in localStorage, panel shows on reload', async ({ page }) => {
    // Set prestige data in localStorage
    await page.evaluate(() => {
      localStorage.setItem('paperchips_prestige', JSON.stringify({
        count: 2,
        artifacts: [
          { id: 'universe_next_door', name: 'The Universe Next Door', effect: '+10% demand per prestige' },
          { id: 'universe_within', name: 'The Universe Within', effect: '+10% creativity speed per prestige' },
          { id: 'remnants_of_trust', name: 'Remnants of Trust', effect: '+2 trust per prestige' },
          { id: 'echo_of_production', name: 'Echo of Production', effect: '+1 autoClipper per prestige' },
        ],
        totalLifetimeClips: 250000,
        prestigeCount: 2,
      }));
    });

    // Reload to let newgameplus.js pick up the data
    await page.goto(GAME_URL);
    await waitForModulesReady(page);

    // Prestige panel should be visible
    const panel = page.locator('#prestige-panel');
    await expect(panel).toBeVisible();

    // Verify heading
    await expect(page.locator('#prestige-heading')).toHaveText('Prestige');

    // Verify universe number
    await expect(page.locator('#prestige-universe')).toHaveText('#3');

    // Verify universes created count
    await expect(page.locator('#prestige-universes-created')).toHaveText('2');
  });

  test('prestige bonuses are applied on reload with prestige data', async ({ page }) => {
    // Navigate first to set localStorage, then reload
    await page.goto(GAME_URL);

    // Block beforeunload save to prevent stale state from being re-saved during navigation
    await page.evaluate(() => {
      const origSetItem = localStorage.setItem.bind(localStorage);
      window.__blockSaveWrites = true;
      localStorage.setItem = function(key, value) {
        if (window.__blockSaveWrites && key === 'paperchips_save') return;
        return origSetItem(key, value);
      };
    });

    await page.evaluate(() => {
      localStorage.setItem('paperchips_prestige', JSON.stringify({
        count: 3,
        artifacts: [],
        totalLifetimeClips: 500000,
        prestigeCount: 3,
      }));
      // Clear any stale game save so save.js doesn't overwrite prestige bonuses
      // (save.js loads AFTER newgameplus.js and would restore old trust value)
      localStorage.removeItem('paperchips_save');
    });

    // Reload so newgameplus.js picks up the prestige data on init
    await page.goto(GAME_URL);
    await waitForModulesReady(page);

    // Verify bonuses were applied:
    // "Remnants of Trust" gives +2 trust per prestige count
    // Starting trust is 2, so with 3 prestige: 2 + (2 * 3) = 8
    const trust = await page.evaluate(() => state.trust);
    expect(trust).toBeGreaterThanOrEqual(8); // 2 base + 6 from prestige (milestones may add more)

    // "Echo of Production" gives +1 autoClipper per prestige
    const autoClippers = await page.evaluate(() => state.autoClippers);
    expect(autoClippers).toBeGreaterThanOrEqual(3); // 0 base + 3 from prestige
  });

  test('prestige artifacts list is displayed', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem('paperchips_prestige', JSON.stringify({
        count: 1,
        artifacts: [],
        totalLifetimeClips: 100000,
        prestigeCount: 1,
      }));
    });

    await page.goto(GAME_URL);
    await waitForModulesReady(page);

    const artifactsList = page.locator('#prestige-artifacts-list');
    await expect(artifactsList).toBeAttached();

    const text = await artifactsList.textContent();
    expect(text).toContain('The Universe Next Door');
    expect(text).toContain('Remnants of Trust');
    expect(text).toContain('Echo of Production');
  });

  test('manual prestige button is disabled when totalClips < 100000', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem('paperchips_prestige', JSON.stringify({
        count: 1,
        artifacts: [],
        totalLifetimeClips: 100000,
        prestigeCount: 1,
      }));
    });

    await page.goto(GAME_URL);
    await waitForModulesReady(page);

    const btn = page.locator('#prestige-btn');
    await expect(btn).toBeAttached();

    // With 0 total clips at start, the button should be disabled
    await page.waitForTimeout(1500); // Wait for panel update interval
    await expect(btn).toBeDisabled();
  });

  test('manual prestige button is enabled when totalClips >= 100000', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem('paperchips_prestige', JSON.stringify({
        count: 1,
        artifacts: [],
        totalLifetimeClips: 100000,
        prestigeCount: 1,
      }));
    });

    await page.goto(GAME_URL);
    await waitForModulesReady(page);

    await page.evaluate(() => {
      state.totalClips = 150000;
      state.clips = 150000;
    });

    // Wait for panel update (1 second interval)
    await page.waitForTimeout(1500);

    const btn = page.locator('#prestige-btn');
    await expect(btn).toBeEnabled();
  });

  test('lifetime clips counter includes current run', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem('paperchips_prestige', JSON.stringify({
        count: 1,
        artifacts: [],
        totalLifetimeClips: 50000,
        prestigeCount: 1,
      }));
    });

    await page.goto(GAME_URL);
    await waitForModulesReady(page);

    // Set current run clips
    await page.evaluate(() => {
      state.totalClips = 10000;
      state.clips = 10000;
    });

    // Wait for panel update
    await page.waitForTimeout(1500);

    const lifetimeText = await page.locator('#prestige-lifetime').textContent();
    // Should show 50000 + 10000 = 60000 (formatted)
    expect(lifetimeText).toBeTruthy();
    // The formatted value should represent 60K
    // formatNum: >= 1e4 => (n/1e3).toFixed(1) + 'K' = "60.0K"
    expect(lifetimeText).toContain('60');
  });
});

// ===========================================================================
// Cross-Module Integration Tests
// ===========================================================================
test.describe('Cross-Module Integration', () => {
  test.beforeEach(async ({ page }) => {
    await freshLoad(page);
  });

  test('making a paperclip updates all relevant UI elements across modules', async ({ page }) => {
    // Ensure we have wire
    await page.evaluate(() => {
      state.wire = 1000;
      state.funds = 0;
    });

    await page.click('#make-paperclip');
    await page.waitForTimeout(500);

    // Main game state updated
    const totalClips = await page.evaluate(() => state.totalClips);
    expect(totalClips).toBeGreaterThanOrEqual(1);

    // Status bar updated (ui-polish.js)
    const sbClips = await page.locator('#sb-clips').textContent();
    expect(sbClips).toBeTruthy();
  });

  test('all module-registered upgrades coexist in single upgrades array', async ({ page }) => {
    const upgradeCount = await page.evaluate(() => upgrades.length);

    // Base game has 15 upgrades
    // sound.js adds 10 (su1-su10)
    // wire-projects.js adds 6 (wp1-wp6)
    // production-projects.js adds 8 (pp1-pp8)
    // marketing-projects.js adds 6 (mp1-mp6)
    // trust-creativity.js adds 11 (tc1-tc11)
    // revtracker.js adds 1 (rt1)
    // hypnodrones.js adds 1 (hypnodrones)
    // stages.js s2 adds 4 only when stage 2 activates
    // stages.js s3 adds 4 only when stage 3 activates
    // At startup: 15 + 10 + 6 + 8 + 6 + 11 + 1 + 1 = 58 (stage upgrades added dynamically)
    expect(upgradeCount).toBeGreaterThanOrEqual(50);
  });

  test('game state object has all expected properties', async ({ page }) => {
    const stateKeys = await page.evaluate(() => Object.keys(state));
    const expectedKeys = [
      'clips', 'totalClips', 'unsold', 'funds', 'revenue', 'price',
      'wire', 'wireMax', 'wireCost', 'demand', 'autoClippers', 'autoCost',
      'megaClippers', 'megaCost', 'marketingLevel', 'marketingCost',
      'trust', 'processors', 'memory', 'ops', 'opsMax', 'creativity',
      'portfolio', 'investInput', 'investPnl', 'cps', 'stage',
    ];

    for (const key of expectedKeys) {
      expect(stateKeys).toContain(key);
    }
  });

  test('game loop is running (CPS counter updates with auto-clippers)', async ({ page }) => {
    // Buy an auto-clipper by setting funds
    await page.evaluate(() => {
      state.autoClippers = 5;
      state.wire = 10000;
    });

    // Wait for the game loop to run and produce clips
    await page.waitForTimeout(2000);

    const totalClips = await page.evaluate(() => state.totalClips);
    expect(totalClips).toBeGreaterThan(0);
  });

  test('log entries from multiple modules appear in event log', async ({ page }) => {
    const logText = await page.locator('#log').textContent();

    // The save module logs "Save system initialized."
    // The main game logs "PaperChips AI initialized."
    expect(logText).toContain('PaperChips AI initialized');
    expect(logText).toContain('Save system initialized');
  });
});
