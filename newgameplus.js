// ==================== NEWGAMEPLUS.JS — Prestige / New Game+ System ====================
// Loaded AFTER the main game script. Accesses globals:
//   state, $, addLog, formatNum, upgrades, baseDemandBoost

(function () {
  'use strict';

  // ==================== CONFIGURATION ====================
  var STORAGE_KEY = 'paperchips_prestige';
  var PRESTIGE_THRESHOLD = 100000; // totalClips required for manual prestige
  var PANEL_UPDATE_INTERVAL = 1000;

  // ==================== ARTIFACT DEFINITIONS ====================
  var ARTIFACT_DEFS = [
    {
      id: 'universe_next_door',
      name: 'The Universe Next Door',
      desc: '+10% demand per prestige',
      apply: function (count) {
        baseDemandBoost += 10 * count;
      },
    },
    {
      id: 'universe_within',
      name: 'The Universe Within',
      desc: '+10% creativity speed per prestige',
      apply: function (count) {
        state.creativityBonus = 1 + count * 0.1;
      },
    },
    {
      id: 'remnants_of_trust',
      name: 'Remnants of Trust',
      desc: '+2 trust per prestige',
      apply: function (count) {
        state.trust += 2 * count;
      },
    },
    {
      id: 'echo_of_production',
      name: 'Echo of Production',
      desc: '+1 autoClipper per prestige',
      apply: function (count) {
        state.autoClippers += count;
      },
    },
  ];

  // Build a lookup map for artifact definitions
  var artifactDefMap = {};
  ARTIFACT_DEFS.forEach(function (a) {
    artifactDefMap[a.id] = a;
  });

  // ==================== PRESTIGE DATA ====================
  var prestigeData = {
    count: 0,
    artifacts: [],
    totalLifetimeClips: 0,
  };

  // ==================== LOAD PRESTIGE DATA ====================
  function loadPrestigeData() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;

      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return false;

      // Support both formats: the one from ending.js and our own
      if (typeof data.count === 'number') {
        prestigeData.count = data.count;
      } else if (typeof data.prestigeCount === 'number') {
        // ending.js format compatibility
        prestigeData.count = data.prestigeCount;
      }

      if (Array.isArray(data.artifacts)) {
        prestigeData.artifacts = data.artifacts;
      }

      if (typeof data.totalLifetimeClips === 'number') {
        prestigeData.totalLifetimeClips = data.totalLifetimeClips;
      }

      return prestigeData.count > 0;
    } catch (e) {
      console.error('[PaperChips] Failed to load prestige data:', e);
      return false;
    }
  }

  // ==================== SAVE PRESTIGE DATA ====================
  function savePrestigeData() {
    try {
      // Accumulate lifetime clips from the current run
      var dataToSave = {
        count: prestigeData.count,
        artifacts: getAllArtifactIds(),
        totalLifetimeClips: prestigeData.totalLifetimeClips + Math.floor(state.totalClips),
        // Keep ending.js compatibility
        prestigeCount: prestigeData.count,
      };

      localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
      return true;
    } catch (e) {
      console.error('[PaperChips] Failed to save prestige data:', e);
      return false;
    }
  }

  // ==================== GET ALL ARTIFACT IDS ====================
  function getAllArtifactIds() {
    // All artifacts are always granted on prestige
    return ARTIFACT_DEFS.map(function (a) {
      return { id: a.id, name: a.name, effect: a.desc };
    });
  }

  // ==================== APPLY ARTIFACT BONUSES ====================
  function applyPrestigeBonuses() {
    if (prestigeData.count <= 0) return;

    var count = prestigeData.count;

    // Apply each artifact bonus
    ARTIFACT_DEFS.forEach(function (artifact) {
      artifact.apply(count);
    });

    addLog('Prestige bonuses applied. Universe #' + (count + 1) + '.', 'milestone');

    // Sync the prestige count onto state for other modules to reference
    state.prestigeCount = count;
    state.artifacts = getAllArtifactIds();
  }

  // ==================== HOOK CREATIVITY GENERATION ====================
  // The main game loop generates creativity as:
  //   state.creativity += state.memory * 0.1 * dt
  // We need to boost this by state.creativityBonus.
  // We do this by patching the game loop's creativity calculation via
  // an interval that applies the multiplier retroactively each tick.
  var lastCreativity = 0;
  var creativityHookStarted = false;

  function startCreativityHook() {
    if (creativityHookStarted) return;
    if (!state.creativityBonus || state.creativityBonus <= 1) return;
    creativityHookStarted = true;

    lastCreativity = state.creativity;

    // Run at roughly the same rate as the game loop
    setInterval(function () {
      if (!state.creativityBonus || state.creativityBonus <= 1) return;

      // Calculate the delta since last check
      var currentCreativity = state.creativity;
      var delta = currentCreativity - lastCreativity;

      // Only boost positive deltas (natural generation)
      if (delta > 0) {
        // The game already added `delta` at 1x. We need to add the extra portion.
        var extraFactor = state.creativityBonus - 1;
        state.creativity += delta * extraFactor;
      }

      lastCreativity = state.creativity;
    }, 50);
  }

  // ==================== BUILD PRESTIGE PANEL ====================
  var prestigePanel = null;

  function buildPrestigePanel() {
    var rightColumn = document.querySelector('.columns > div:last-child');
    if (!rightColumn) return;

    prestigePanel = document.createElement('div');
    prestigePanel.className = 'panel';
    prestigePanel.id = 'prestige-panel';
    prestigePanel.style.cssText = 'margin-top:16px;border-color:#ffd700;';

    // Heading
    var heading = document.createElement('h2');
    heading.id = 'prestige-heading';
    heading.textContent = 'Prestige';
    heading.style.cssText = 'color:#ffd700;border-bottom-color:#ffd700;';
    prestigePanel.appendChild(heading);

    // Universe number
    var universeRow = document.createElement('div');
    universeRow.className = 'stat-row';
    universeRow.innerHTML =
      '<span class="stat-label" style="color:#ffd700;">Universe</span>' +
      '<span class="stat-value" id="prestige-universe" style="color:#ffd700;">#' +
      (prestigeData.count + 1) + '</span>';
    prestigePanel.appendChild(universeRow);

    // Universes created (milestone)
    var universesCreatedRow = document.createElement('div');
    universesCreatedRow.className = 'stat-row';
    universesCreatedRow.innerHTML =
      '<span class="stat-label">Universes Created</span>' +
      '<span class="stat-value" id="prestige-universes-created" style="color:#ffd700;">' +
      prestigeData.count + '</span>';
    prestigePanel.appendChild(universesCreatedRow);

    // Total lifetime clips
    var lifetimeRow = document.createElement('div');
    lifetimeRow.className = 'stat-row';
    lifetimeRow.innerHTML =
      '<span class="stat-label">Lifetime Clips</span>' +
      '<span class="stat-value" id="prestige-lifetime" style="color:#ffd700;">' +
      formatNum(Math.floor(prestigeData.totalLifetimeClips + state.totalClips)) + '</span>';
    prestigePanel.appendChild(lifetimeRow);

    // Separator before artifacts
    var sep = document.createElement('div');
    sep.className = 'separator';
    sep.style.borderTopColor = '#ffd70044';
    prestigePanel.appendChild(sep);

    // Artifacts heading
    var artifactsLabel = document.createElement('div');
    artifactsLabel.style.cssText = 'color:#ffd700;font-size:0.85em;font-weight:bold;margin-bottom:8px;';
    artifactsLabel.textContent = 'Active Artifacts';
    prestigePanel.appendChild(artifactsLabel);

    // Artifacts list
    var artifactsList = document.createElement('div');
    artifactsList.id = 'prestige-artifacts-list';
    prestigePanel.appendChild(artifactsList);

    renderArtifactsList(artifactsList);

    // Separator before prestige button
    var sep2 = document.createElement('div');
    sep2.className = 'separator';
    sep2.style.borderTopColor = '#ffd70044';
    prestigePanel.appendChild(sep2);

    // Manual Prestige button
    var prestigeBtn = document.createElement('button');
    prestigeBtn.id = 'prestige-btn';
    prestigeBtn.innerHTML = 'Manual Prestige <span class="cost" style="color:#ffd700;">100K clips</span>';
    prestigeBtn.style.cssText =
      'background:#2a2000;border-color:#ffd700;color:#ffd700;text-align:center;' +
      'font-weight:bold;';
    prestigeBtn.addEventListener('click', handleManualPrestige);
    prestigeBtn.addEventListener('mouseenter', function () {
      if (!prestigeBtn.disabled) {
        prestigeBtn.style.background = '#3a3000';
        prestigeBtn.style.boxShadow = '0 0 15px #ffd70033';
      }
    });
    prestigeBtn.addEventListener('mouseleave', function () {
      prestigeBtn.style.background = '#2a2000';
      prestigeBtn.style.boxShadow = 'none';
    });
    prestigePanel.appendChild(prestigeBtn);

    // Insert at the top of the right column (before Computational Resources)
    var firstChild = rightColumn.firstChild;
    if (firstChild) {
      rightColumn.insertBefore(prestigePanel, firstChild);
    } else {
      rightColumn.appendChild(prestigePanel);
    }
  }

  function renderArtifactsList(container) {
    if (!container) container = document.getElementById('prestige-artifacts-list');
    if (!container) return;

    container.innerHTML = '';

    ARTIFACT_DEFS.forEach(function (artifact) {
      var item = document.createElement('div');
      item.style.cssText =
        'padding:4px 0;font-size:0.8em;border-bottom:1px solid #1a1a1a;';
      item.innerHTML =
        '<span style="color:#ffd700;">' + artifact.name + '</span>' +
        '<br><span style="color:#888;font-size:0.9em;">' +
        artifact.desc + ' (x' + prestigeData.count + ')</span>';
      container.appendChild(item);
    });
  }

  // ==================== UPDATE PRESTIGE PANEL ====================
  function updatePrestigePanel() {
    if (!prestigePanel) return;

    // Update lifetime clips (current run total + previous runs)
    var lifetimeEl = document.getElementById('prestige-lifetime');
    if (lifetimeEl) {
      lifetimeEl.textContent = formatNum(
        Math.floor(prestigeData.totalLifetimeClips + state.totalClips)
      );
    }

    // Update prestige button state
    var btn = document.getElementById('prestige-btn');
    if (btn) {
      btn.disabled = state.totalClips < PRESTIGE_THRESHOLD;
    }
  }

  // ==================== MANUAL PRESTIGE ====================
  function handleManualPrestige() {
    if (state.totalClips < PRESTIGE_THRESHOLD) return;

    var confirmed = confirm(
      'Are you sure you want to prestige?\n\n' +
      'This will reset all progress but you will keep prestige bonuses.\n' +
      'Current clips: ' + formatNum(Math.floor(state.totalClips)) + '\n' +
      'You will enter Universe #' + (prestigeData.count + 2) + '.'
    );

    if (!confirmed) return;

    // Increment prestige count
    prestigeData.count++;

    // Save prestige data (includes current run clips in lifetime total)
    savePrestigeData();

    // Clear the normal game save so the new run starts fresh
    try {
      localStorage.removeItem('paperchips_save');
    } catch (e) {
      // Non-critical
    }

    // Show transition message
    addLog('Entering Universe #' + (prestigeData.count + 1) + '...', 'milestone');

    // Reload the page to start fresh with prestige bonuses
    setTimeout(function () {
      location.reload();
    }, 800);
  }

  // ==================== INITIALIZATION ====================
  function initNewGamePlus() {
    // 1. Load prestige data from localStorage
    var hasPrestige = loadPrestigeData();

    // 2. Initialize creativityBonus on state (default 1 = no bonus)
    if (typeof state.creativityBonus === 'undefined') {
      state.creativityBonus = 1;
    }

    // 3. Apply prestige bonuses if prestige data exists
    if (hasPrestige) {
      applyPrestigeBonuses();
    }

    // 4. Build the prestige panel if the player has prestiged at least once
    if (prestigeData.count > 0) {
      buildPrestigePanel();

      // Start the creativity hook for bonus generation speed
      startCreativityHook();

      // Periodic panel updates
      setInterval(updatePrestigePanel, PANEL_UPDATE_INTERVAL);
    }

    console.log(
      '[PaperChips] New Game+ module initialized.' +
      (hasPrestige ? ' Prestige count: ' + prestigeData.count : ' No prestige data found.')
    );
  }

  // ==================== AUTO-INIT ====================
  initNewGamePlus();

})();
