// ==================== SAVE/LOAD & ACHIEVEMENTS SYSTEM ====================
// Loaded after paperclips.html main script. Accesses globals:
//   state, $, addLog, formatNum, formatMoney,
//   clipPerClick, autoBonus, megaBonus, marketingBonus,
//   opsMultiplier, baseDemandBoost, autoWire

(function () {
  'use strict';

  const SAVE_KEY = 'paperchips_save';
  const SAVE_VERSION = 1;
  const AUTOSAVE_INTERVAL = 30000;
  const ACHIEVEMENT_CHECK_INTERVAL = 1000;
  const STATS_UPDATE_INTERVAL = 1000;

  // ==================== STATISTICS TRACKING ====================
  const stats = {
    wirePurchases: 0,
    totalSold: 0,
    totalMoneyEarned: 0,
    totalUpgradesPurchased: 0,
    highestCPS: 0,
    startTime: Date.now(),
    timePlayed: 0,
  };

  let lastSaveTimestamp = 0;

  // ==================== TRACK GAME EVENTS ====================
  // We track wire purchases via a click listener on the buy-wire button.
  // A mousedown listener snapshots the wire count; the click listener
  // compares to detect whether a purchase actually happened.
  // For autoWire (automatic purchases), we also poll wire jumps each tick.
  let _wireSnap = 0;
  let _prevWire = 0;
  let _prevRevenue = 0;
  let _prevUnsold = 0;

  function setupEventTracking() {
    // Wire purchase tracking via button click
    var wireBtn = $('buy-wire');
    if (wireBtn) {
      wireBtn.addEventListener('mousedown', function () {
        _wireSnap = state.wire;
      }, true);
      wireBtn.addEventListener('click', function () {
        // If wire went up compared to the mousedown snapshot, a purchase succeeded
        if (state.wire > _wireSnap) {
          stats.wirePurchases++;
        }
      });
    }

    // Initialize polling snapshots
    _prevWire = state.wire;
    _prevRevenue = state.revenue;
    _prevUnsold = state.unsold;
  }

  // Called every stats interval to detect changes via polling
  function pollStateChanges() {
    // Detect autoWire purchases: wire jumps up by a large amount between ticks
    // Normal clipping decreases wire; a sudden increase means a purchase happened
    if (state.wire > _prevWire + 500) {
      // Likely an auto-wire purchase (adds 1000, minus any clipping)
      stats.wirePurchases++;
    }
    _prevWire = state.wire;

    // Track total money earned (revenue is cumulative)
    stats.totalMoneyEarned = Math.max(stats.totalMoneyEarned, state.revenue);

    // Track total sold (unsold decreases when clips sell)
    if (state.unsold < _prevUnsold) {
      stats.totalSold += (_prevUnsold - state.unsold);
    }
    _prevUnsold = state.unsold;
    // Also account for unsold increasing (new clips added)
    if (state.unsold > _prevUnsold) {
      _prevUnsold = state.unsold;
    }

    // Track upgrades
    stats.totalUpgradesPurchased = state.purchasedUpgrades.size;

    // Track highest CPS
    if (state.cps > stats.highestCPS) {
      stats.highestCPS = state.cps;
    }
  }

  // ==================== ACHIEVEMENTS ====================
  const achievements = [
    {
      id: 'first_clip',
      name: 'First Clip',
      description: 'Make your first paperclip',
      icon: '\u{1F4CE}',
      unlocked: false,
      check: function () { return state.totalClips >= 1; },
    },
    {
      id: 'centurion',
      name: 'Centurion',
      description: 'Produce 100 clips',
      icon: '\u{1F4AF}',
      unlocked: false,
      check: function () { return state.totalClips >= 100; },
    },
    {
      id: 'thousandaire',
      name: 'Thousandaire',
      description: 'Produce 1,000 clips',
      icon: '\u{1F3C6}',
      unlocked: false,
      check: function () { return state.totalClips >= 1000; },
    },
    {
      id: 'mass_production',
      name: 'Mass Production',
      description: 'Produce 10,000 clips',
      icon: '\u{1F3ED}',
      unlocked: false,
      check: function () { return state.totalClips >= 10000; },
    },
    {
      id: 'clip_mogul',
      name: 'Clip Mogul',
      description: 'Produce 100,000 clips',
      icon: '\u{1F451}',
      unlocked: false,
      check: function () { return state.totalClips >= 100000; },
    },
    {
      id: 'millionaire',
      name: 'Millionaire',
      description: 'Produce 1,000,000 clips',
      icon: '\u{1F48E}',
      unlocked: false,
      check: function () { return state.totalClips >= 1000000; },
    },
    {
      id: 'money_maker',
      name: 'Money Maker',
      description: 'Earn $100 total revenue',
      icon: '\u{1F4B5}',
      unlocked: false,
      check: function () { return state.revenue >= 100; },
    },
    {
      id: 'big_spender',
      name: 'Big Spender',
      description: 'Earn $10,000 total revenue',
      icon: '\u{1F4B0}',
      unlocked: false,
      check: function () { return state.revenue >= 10000; },
    },
    {
      id: 'automation',
      name: 'Automation',
      description: 'Buy your first auto-clipper',
      icon: '\u{2699}\u{FE0F}',
      unlocked: false,
      check: function () { return state.autoClippers >= 1; },
    },
    {
      id: 'factory_floor',
      name: 'Factory Floor',
      description: 'Own 10 auto-clippers',
      icon: '\u{1F3ED}',
      unlocked: false,
      check: function () { return state.autoClippers >= 10; },
    },
    {
      id: 'speed_demon',
      name: 'Speed Demon',
      description: 'Reach 100 clips per second',
      icon: '\u{26A1}',
      unlocked: false,
      check: function () { return state.cps >= 100; },
    },
    {
      id: 'marketing_guru',
      name: 'Marketing Guru',
      description: 'Reach marketing level 5',
      icon: '\u{1F4E3}',
      unlocked: false,
      check: function () { return state.marketingLevel >= 5; },
    },
    {
      id: 'trust_fund',
      name: 'Trust Fund',
      description: 'Earn 10 trust',
      icon: '\u{1F91D}',
      unlocked: false,
      check: function () { return state.trust >= 10; },
    },
    {
      id: 'wire_master',
      name: 'Wire Master',
      description: 'Buy wire 50 times',
      icon: '\u{1F9F5}',
      unlocked: false,
      check: function () { return stats.wirePurchases >= 50; },
    },
    {
      id: 'investor',
      name: 'Investor',
      description: 'Make a profit from investments',
      icon: '\u{1F4C8}',
      unlocked: false,
      check: function () { return state.investPnl > 0; },
    },
    {
      id: 'upgrade_addict',
      name: 'Upgrade Addict',
      description: 'Purchase 5 upgrades',
      icon: '\u{1F527}',
      unlocked: false,
      check: function () { return state.purchasedUpgrades.size >= 5; },
    },
    {
      id: 'price_gouger',
      name: 'Price Gouger',
      description: 'Set price above $1.00',
      icon: '\u{1F4B2}',
      unlocked: false,
      check: function () { return state.price > 1.00; },
    },
    {
      id: 'penny_pincher',
      name: 'Penny Pincher',
      description: 'Set price below $0.05',
      icon: '\u{1FA99}',
      unlocked: false,
      check: function () { return state.price < 0.05; },
    },
  ];

  // Map for fast lookup by id
  const achievementMap = {};
  achievements.forEach(function (a) { achievementMap[a.id] = a; });

  // ==================== SAVE SERIALIZATION ====================
  function buildSaveData() {
    return {
      version: SAVE_VERSION,
      timestamp: Date.now(),
      state: {
        clips: state.clips,
        totalClips: state.totalClips,
        unsold: state.unsold,
        funds: state.funds,
        revenue: state.revenue,
        price: state.price,
        wire: state.wire,
        wireMax: state.wireMax,
        wireCost: state.wireCost,
        demand: state.demand,
        autoClippers: state.autoClippers,
        autoCost: state.autoCost,
        megaClippers: state.megaClippers,
        megaCost: state.megaCost,
        marketingLevel: state.marketingLevel,
        marketingCost: state.marketingCost,
        trust: state.trust,
        processors: state.processors,
        memory: state.memory,
        ops: state.ops,
        opsMax: state.opsMax,
        creativity: state.creativity,
        portfolio: state.portfolio,
        investInput: state.investInput,
        investPnl: state.investPnl,
        cps: state.cps,
        stage: state.stage,
        milestones: Array.from(state.milestones),
        purchasedUpgrades: Array.from(state.purchasedUpgrades),
      },
      gameVars: {
        clipPerClick: clipPerClick,
        autoBonus: autoBonus,
        megaBonus: megaBonus,
        marketingBonus: marketingBonus,
        opsMultiplier: opsMultiplier,
        baseDemandBoost: baseDemandBoost,
        autoWire: autoWire,
      },
      stats: {
        wirePurchases: stats.wirePurchases,
        totalSold: stats.totalSold,
        totalMoneyEarned: stats.totalMoneyEarned,
        totalUpgradesPurchased: stats.totalUpgradesPurchased,
        highestCPS: stats.highestCPS,
        startTime: stats.startTime,
        timePlayed: stats.timePlayed,
      },
      achievements: achievements.map(function (a) {
        return { id: a.id, unlocked: a.unlocked };
      }),
    };
  }

  function saveGame() {
    try {
      var data = buildSaveData();
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      lastSaveTimestamp = Date.now();
      return true;
    } catch (e) {
      console.error('PaperChips: Save failed', e);
      return false;
    }
  }

  function loadFromData(data) {
    if (!data || typeof data !== 'object') return false;

    // Version check / migration placeholder
    var version = data.version || 0;
    if (version > SAVE_VERSION) {
      console.warn('PaperChips: Save data is from a newer version.');
    }

    // Restore state properties
    if (data.state) {
      var s = data.state;
      var stateKeys = [
        'clips', 'totalClips', 'unsold', 'funds', 'revenue', 'price',
        'wire', 'wireMax', 'wireCost', 'demand', 'autoClippers', 'autoCost',
        'megaClippers', 'megaCost', 'marketingLevel', 'marketingCost',
        'trust', 'processors', 'memory', 'ops', 'opsMax', 'creativity',
        'portfolio', 'investInput', 'investPnl', 'cps', 'stage'
      ];
      stateKeys.forEach(function (key) {
        if (s[key] !== undefined) {
          state[key] = s[key];
        }
      });

      // Reconstruct Sets from arrays
      if (Array.isArray(s.milestones)) {
        state.milestones = new Set(s.milestones);
      }
      if (Array.isArray(s.purchasedUpgrades)) {
        state.purchasedUpgrades = new Set(s.purchasedUpgrades);
      }
    }

    // Restore game variables
    // These are 'let' declarations in the main script's top-level scope,
    // which live in the shared global lexical environment and are accessible
    // and assignable from any script in the same document.
    if (data.gameVars) {
      var g = data.gameVars;
      if (g.clipPerClick !== undefined) clipPerClick = g.clipPerClick;
      if (g.autoBonus !== undefined) autoBonus = g.autoBonus;
      if (g.megaBonus !== undefined) megaBonus = g.megaBonus;
      if (g.marketingBonus !== undefined) marketingBonus = g.marketingBonus;
      if (g.opsMultiplier !== undefined) opsMultiplier = g.opsMultiplier;
      if (g.baseDemandBoost !== undefined) baseDemandBoost = g.baseDemandBoost;
      if (g.autoWire !== undefined) autoWire = g.autoWire;
    }

    // Restore stats
    if (data.stats) {
      var st = data.stats;
      if (st.wirePurchases !== undefined) stats.wirePurchases = st.wirePurchases;
      if (st.totalSold !== undefined) stats.totalSold = st.totalSold;
      if (st.totalMoneyEarned !== undefined) stats.totalMoneyEarned = st.totalMoneyEarned;
      if (st.totalUpgradesPurchased !== undefined) stats.totalUpgradesPurchased = st.totalUpgradesPurchased;
      if (st.highestCPS !== undefined) stats.highestCPS = st.highestCPS;
      if (st.startTime !== undefined) stats.startTime = st.startTime;
      if (st.timePlayed !== undefined) stats.timePlayed = st.timePlayed;
    }

    // Restore achievements
    if (Array.isArray(data.achievements)) {
      data.achievements.forEach(function (saved) {
        if (achievementMap[saved.id]) {
          achievementMap[saved.id].unlocked = saved.unlocked;
        }
      });
    }

    // Sync UI elements that depend on restored state
    syncUIAfterLoad();

    return true;
  }

  function syncUIAfterLoad() {
    try {
      $('auto-cost-display').textContent = '$' + state.autoCost;
      $('mega-cost-display').textContent = '$' + state.megaCost;
      $('marketing-cost-display').textContent = '$' + state.marketingCost;
      $('wire-cost').textContent = state.wireCost;
      $('buy-wire').querySelector('.cost').textContent = '$' + state.wireCost;

      // Show mega section if the unlock upgrade was purchased
      if (state.purchasedUpgrades.has('u5')) {
        $('mega-section').style.display = 'block';
      }

      // Show investment panel if the unlock upgrade was purchased
      if (state.purchasedUpgrades.has('u8')) {
        $('investment-panel').style.display = 'block';
      }
    } catch (e) {
      console.warn('PaperChips: Error syncing UI after load', e);
    }
  }

  function loadGame() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;

      var data = JSON.parse(raw);
      if (!loadFromData(data)) return false;

      // Calculate offline progress
      var savedTimestamp = data.timestamp || 0;
      if (savedTimestamp > 0) {
        var elapsed = (Date.now() - savedTimestamp) / 1000; // seconds
        if (elapsed > 5 && state.cps > 0) {
          var offlineClips = Math.floor(elapsed * state.cps * 0.5);
          if (offlineClips > 0) {
            // Only produce clips if wire is available
            var canProduce = Math.min(offlineClips, Math.floor(state.wire));
            if (canProduce > 0) {
              state.wire -= canProduce;
              state.clips += canProduce;
              state.totalClips += canProduce;
              state.unsold += canProduce;
              addLog('Welcome back! You earned ' + formatNum(canProduce) + ' clips while away.', 'milestone');
            } else {
              addLog('Welcome back! No wire was available for offline production.', 'warning');
            }
          } else {
            addLog('Welcome back!', 'milestone');
          }
        } else {
          addLog('Welcome back!', 'milestone');
        }
      }

      lastSaveTimestamp = Date.now();
      return true;
    } catch (e) {
      console.error('PaperChips: Load failed (corrupted save?)', e);
      addLog('Warning: Failed to load saved game. Data may be corrupted.', 'warning');
      return false;
    }
  }

  function resetGame() {
    if (!confirm('Are you sure you want to reset ALL progress? This cannot be undone!')) {
      return;
    }
    localStorage.removeItem(SAVE_KEY);
    location.reload();
  }

  function exportSave() {
    try {
      var data = buildSaveData();
      var json = JSON.stringify(data);
      var b64 = btoa(unescape(encodeURIComponent(json)));
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(b64).then(function () {
          addLog('Save data copied to clipboard!', 'milestone');
        }).catch(function () {
          prompt('Copy this save data:', b64);
        });
      } else {
        prompt('Copy this save data:', b64);
      }
    } catch (e) {
      console.error('PaperChips: Export failed', e);
      addLog('Export failed.', 'warning');
    }
  }

  function importSave() {
    var b64 = prompt('Paste your save data:');
    if (!b64 || b64.trim() === '') return;

    try {
      var json = decodeURIComponent(escape(atob(b64.trim())));
      var data = JSON.parse(json);
      if (loadFromData(data)) {
        lastSaveTimestamp = Date.now();
        addLog('Save data imported successfully!', 'milestone');
        renderAchievements();
        updateStatsPanel();
      } else {
        addLog('Import failed: invalid save data.', 'warning');
      }
    } catch (e) {
      console.error('PaperChips: Import failed', e);
      addLog('Import failed: corrupted or invalid data.', 'warning');
    }
  }

  // ==================== SAVE UI ====================
  function createSaveUI() {
    var container = document.createElement('div');
    container.id = 'save-ui';
    container.style.cssText =
      'position:fixed;top:10px;right:10px;z-index:1000;' +
      'background:#141414;border:1px solid #333;border-radius:8px;padding:12px;' +
      "font-family:'Courier New',monospace;font-size:0.75em;color:#888;";

    var btnStyle =
      'display:inline-block;width:auto;padding:4px 8px;margin:2px;' +
      'background:#1a1a2e;color:#e0e0e0;border:1px solid #333;border-radius:4px;' +
      "font-family:'Courier New',monospace;font-size:0.85em;cursor:pointer;";
    var btnHoverStyle =
      'background:#16213e;border-color:#00ff88;color:#fff;';

    function makeBtn(label, onClick) {
      var btn = document.createElement('button');
      btn.textContent = label;
      btn.style.cssText = btnStyle;
      btn.addEventListener('click', onClick);
      btn.addEventListener('mouseenter', function () {
        btn.style.cssText = btnStyle + btnHoverStyle;
      });
      btn.addEventListener('mouseleave', function () {
        btn.style.cssText = btnStyle;
      });
      return btn;
    }

    var row1 = document.createElement('div');
    row1.style.cssText = 'margin-bottom:6px;';
    row1.appendChild(makeBtn('Save', function () {
      if (saveGame()) addLog('Game saved!', 'milestone');
    }));
    row1.appendChild(makeBtn('Load', function () {
      if (loadGame()) {
        addLog('Game loaded!', 'milestone');
        renderAchievements();
        updateStatsPanel();
      }
    }));
    row1.appendChild(makeBtn('Reset', resetGame));

    var row2 = document.createElement('div');
    row2.style.cssText = 'margin-bottom:6px;';
    row2.appendChild(makeBtn('Export', exportSave));
    row2.appendChild(makeBtn('Import', importSave));

    var lastSavedText = document.createElement('div');
    lastSavedText.id = 'save-last-saved';
    lastSavedText.style.cssText = 'color:#555;font-size:0.9em;margin-top:4px;';
    lastSavedText.textContent = 'Last saved: never';

    container.appendChild(row1);
    container.appendChild(row2);
    container.appendChild(lastSavedText);

    document.body.appendChild(container);
  }

  function updateLastSavedText() {
    var el = document.getElementById('save-last-saved');
    if (!el) return;

    if (lastSaveTimestamp === 0) {
      el.textContent = 'Last saved: never';
    } else {
      var seconds = Math.floor((Date.now() - lastSaveTimestamp) / 1000);
      if (seconds < 5) {
        el.textContent = 'Last saved: just now';
      } else if (seconds < 60) {
        el.textContent = 'Last saved: ' + seconds + 's ago';
      } else {
        var mins = Math.floor(seconds / 60);
        el.textContent = 'Last saved: ' + mins + 'm ago';
      }
    }
  }

  // ==================== ACHIEVEMENTS UI ====================
  function createAchievementsPanel() {
    var rightColumn = document.querySelector('.columns > div:last-child');
    if (!rightColumn) return;

    var panel = document.createElement('div');
    panel.className = 'panel';
    panel.id = 'achievements-panel';
    panel.style.marginTop = '16px';

    var heading = document.createElement('h2');
    heading.id = 'achievements-heading';
    heading.textContent = 'Achievements (0/' + achievements.length + ')';
    panel.appendChild(heading);

    var list = document.createElement('div');
    list.id = 'achievements-list';
    list.style.cssText = 'max-height:200px;overflow-y:auto;';
    panel.appendChild(list);

    rightColumn.appendChild(panel);
    renderAchievements();
  }

  function renderAchievements() {
    var list = document.getElementById('achievements-list');
    if (!list) return;

    var unlockedCount = 0;
    for (var i = 0; i < achievements.length; i++) {
      if (achievements[i].unlocked) unlockedCount++;
    }

    var heading = document.getElementById('achievements-heading');
    if (heading) {
      heading.textContent = 'Achievements (' + unlockedCount + '/' + achievements.length + ')';
    }

    list.innerHTML = '';

    achievements.forEach(function (a) {
      var item = document.createElement('div');
      item.style.cssText = 'padding:4px 0;font-size:0.85em;border-bottom:1px solid #1a1a1a;';

      if (a.unlocked) {
        item.innerHTML =
          '<span style="color:#00ff88;">' + a.icon + ' ' + a.name + '</span>' +
          ' <span style="color:#555;font-size:0.85em;">- ' + a.description + '</span>';
      } else {
        item.innerHTML = '<span style="color:#444;">??? - ???</span>';
      }

      list.appendChild(item);
    });
  }

  function checkAchievements() {
    var changed = false;

    achievements.forEach(function (a) {
      if (a.unlocked) return;

      try {
        if (a.check()) {
          a.unlocked = true;
          changed = true;

          // Toast notification if available
          if (typeof showToast === 'function') {
            showToast(a.name, a.description);
          }

          addLog('Achievement unlocked: ' + a.icon + ' ' + a.name + ' - ' + a.description, 'milestone');
        }
      } catch (e) {
        // Silently ignore check errors for robustness
      }
    });

    if (changed) {
      renderAchievements();
    }
  }

  // ==================== STATISTICS PANEL ====================
  function createStatsPanel() {
    var rightColumn = document.querySelector('.columns > div:last-child');
    if (!rightColumn) return;

    var panel = document.createElement('div');
    panel.className = 'panel';
    panel.id = 'stats-panel';
    panel.style.marginTop = '16px';

    var heading = document.createElement('h2');
    heading.textContent = 'Statistics';
    panel.appendChild(heading);

    var content = document.createElement('div');
    content.id = 'stats-content';
    panel.appendChild(content);

    rightColumn.appendChild(panel);
    updateStatsPanel();
  }

  function formatTimePlayed(totalSeconds) {
    var h = Math.floor(totalSeconds / 3600);
    var m = Math.floor((totalSeconds % 3600) / 60);
    var s = Math.floor(totalSeconds % 60);
    return (h < 10 ? '0' : '') + h + ':' +
           (m < 10 ? '0' : '') + m + ':' +
           (s < 10 ? '0' : '') + s;
  }

  function updateStatsPanel() {
    var content = document.getElementById('stats-content');
    if (!content) return;

    var rows = [
      ['Total Clips Ever Made', formatNum(Math.floor(state.totalClips))],
      ['Total Money Earned', '$' + formatMoney(stats.totalMoneyEarned)],
      ['Wire Purchased', stats.wirePurchases + ' times'],
      ['Total Upgrades', String(stats.totalUpgradesPurchased)],
      ['Time Played', formatTimePlayed(stats.timePlayed)],
      ['Highest CPS', String(stats.highestCPS)],
      ['Current Stage', String(state.stage)],
    ];

    content.innerHTML = '';
    rows.forEach(function (r) {
      var div = document.createElement('div');
      div.className = 'stat-row';
      div.innerHTML =
        '<span class="stat-label">' + r[0] + '</span>' +
        '<span class="stat-value">' + r[1] + '</span>';
      content.appendChild(div);
    });
  }

  // ==================== INITIALIZATION ====================
  function initSaveSystem() {
    // 1. Create the save UI elements
    createSaveUI();

    // 2. Create the achievements panel
    createAchievementsPanel();

    // 3. Create the statistics panel
    createStatsPanel();

    // 4. Set up event tracking hooks
    setupEventTracking();

    // 5. Load saved game if exists
    var loaded = loadGame();
    if (loaded) {
      renderAchievements();
      updateStatsPanel();
      // Re-snapshot after load so polling doesn't misdetect
      _prevWire = state.wire;
      _prevRevenue = state.revenue;
      _prevUnsold = state.unsold;
    }

    // 6. Start auto-save interval (every 30 seconds)
    setInterval(function () {
      saveGame();
    }, AUTOSAVE_INTERVAL);

    // Save on page unload
    window.addEventListener('beforeunload', function () {
      saveGame();
    });

    // 7. Start achievement check interval (every 1 second)
    setInterval(function () {
      checkAchievements();
    }, ACHIEVEMENT_CHECK_INTERVAL);

    // 8. Start statistics update interval (every 1 second)
    var sessionTickTime = Date.now();
    setInterval(function () {
      var now = Date.now();
      stats.timePlayed += (now - sessionTickTime) / 1000;
      sessionTickTime = now;

      pollStateChanges();
      updateStatsPanel();
      updateLastSavedText();
    }, STATS_UPDATE_INTERVAL);

    addLog('Save system initialized.', 'milestone');
  }

  // ==================== AUTO-INIT ====================
  initSaveSystem();

})();
