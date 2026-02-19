// ==================== HONOR.JS ====================
// Honor system — rewards from combat victories.
// Loaded AFTER the main game script. Accesses globals:
//   state, $, addLog, formatNum, upgrades
// Expects drifters.js to set state.honor and state.drifters.

(function () {
  'use strict';

  // ==================== HONOR RANKS ====================
  var HONOR_RANKS = [
    { name: 'Recruit',   threshold: 0 },
    { name: 'Warrior',   threshold: 100 },
    { name: 'Commander', threshold: 500 },
    { name: 'General',   threshold: 2000 },
    { name: 'Legend',    threshold: 10000 },
    { name: 'Eternal',   threshold: 50000 },
  ];

  // ==================== LOCAL STATE ====================
  var panelVisible = false;
  var panelElement = null;
  var gloryActive = false;       // "Glory" project purchased
  var monumentActive = false;    // "Monument" project purchased
  var threnodyUses = 0;          // "Threnody" repeatable uses (max 5)
  var THRENODY_MAX = 5;

  // Initialize consecutive win tracking on state if not already set
  if (state.consecutiveWins === undefined) {
    state.consecutiveWins = 0;
  }

  // ==================== HELPER: CREATE ELEMENT ====================
  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'className') e.className = attrs[k];
        else if (k === 'textContent') e.textContent = attrs[k];
        else if (k === 'innerHTML') e.innerHTML = attrs[k];
        else if (k.startsWith('on')) e.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
        else e.setAttribute(k, attrs[k]);
      });
    }
    if (children) {
      children.forEach(function (c) {
        if (typeof c === 'string') e.appendChild(document.createTextNode(c));
        else if (c) e.appendChild(c);
      });
    }
    return e;
  }

  function statRow(label, valueId, initialValue) {
    return el('div', { className: 'stat-row' }, [
      el('span', { className: 'stat-label', textContent: label }),
      el('span', { className: 'stat-value', id: valueId, textContent: initialValue || '0' }),
    ]);
  }

  // ==================== RANK CALCULATIONS ====================
  function getCurrentRank(honor) {
    var rank = HONOR_RANKS[0];
    for (var i = 0; i < HONOR_RANKS.length; i++) {
      if (honor >= HONOR_RANKS[i].threshold) {
        rank = HONOR_RANKS[i];
      }
    }
    return rank;
  }

  function getNextRank(honor) {
    for (var i = 0; i < HONOR_RANKS.length; i++) {
      if (honor < HONOR_RANKS[i].threshold) {
        return HONOR_RANKS[i];
      }
    }
    return null; // Already at max rank
  }

  function getRankProgress(honor) {
    var current = getCurrentRank(honor);
    var next = getNextRank(honor);
    if (!next) return 100; // Max rank reached
    var rangeStart = current.threshold;
    var rangeEnd = next.threshold;
    var progress = (honor - rangeStart) / (rangeEnd - rangeStart) * 100;
    return Math.min(100, Math.max(0, progress));
  }

  // ==================== GLORY BONUS ====================
  // When Glory is active, consecutive wins give 2x honor.
  // This function is exposed globally so drifters.js can call it
  // to determine the honor multiplier.
  function getHonorMultiplier() {
    var multiplier = 1;
    if (gloryActive && state.consecutiveWins > 0) {
      multiplier = 2;
    }
    return multiplier;
  }

  // ==================== COMBAT POWER BONUS ====================
  // When Monument is active, combat power gets +50%.
  function getCombatPowerBonus() {
    if (monumentActive) {
      return 1.5;
    }
    return 1;
  }

  // ==================== BUILD PANEL ====================
  function buildHonorPanel() {
    panelElement = el('div', {
      className: 'panel',
      id: 'honor-panel',
      style: 'margin-top:16px;display:none',
    });

    // Heading — gold colored
    var heading = el('h2', { textContent: 'Honor' });
    heading.style.color = '#ffd700';
    panelElement.appendChild(heading);

    // Honor count
    var honorRow = statRow('Honor', 'honor-count', '0');
    var honorValueEl = honorRow.querySelector('#honor-count');
    if (honorValueEl) {
      honorValueEl.style.color = '#ffd700';
    }
    panelElement.appendChild(honorRow);

    // Rank display
    panelElement.appendChild(statRow('Rank', 'honor-rank', 'Recruit'));

    // Consecutive wins
    panelElement.appendChild(statRow('Consecutive Wins', 'honor-consec-wins', '0'));

    // Separator before leaderboard
    panelElement.appendChild(el('div', { className: 'separator' }));

    // Rank progress label
    var progressLabel = el('div', {
      className: 'stat-row',
      id: 'honor-progress-label',
    });
    progressLabel.innerHTML =
      '<span class="stat-label">Rank Progress</span>' +
      '<span class="stat-value" id="honor-progress-text" style="color:#ffd700;">0%</span>';
    panelElement.appendChild(progressLabel);

    // Rank progress bar
    var progressBar = el('div', { className: 'progress-bar' }, [
      el('div', {
        className: 'fill',
        id: 'honor-rank-bar',
        style: 'width:0%; background: linear-gradient(90deg, #ffd700, #ffaa00)',
      }),
    ]);
    panelElement.appendChild(progressBar);

    // Next rank label
    panelElement.appendChild(statRow('Next Rank', 'honor-next-rank', 'Warrior (100)'));

    // Insert into the middle column
    var columns = document.querySelector('.columns');
    var middleCol = columns.children[1];
    middleCol.appendChild(panelElement);
  }

  // ==================== RENDER ====================
  function renderHonorPanel() {
    if (!panelElement) return;

    var honor = state.honor || 0;

    // Update honor count
    var countEl = $('honor-count');
    if (countEl) {
      countEl.textContent = formatNum(Math.floor(honor));
    }

    // Update rank
    var rank = getCurrentRank(honor);
    var rankEl = $('honor-rank');
    if (rankEl) {
      rankEl.textContent = rank.name;
      rankEl.style.color = '#ffd700';
    }

    // Update consecutive wins
    var consecEl = $('honor-consec-wins');
    if (consecEl) {
      var winText = String(state.consecutiveWins || 0);
      if (gloryActive && state.consecutiveWins > 0) {
        winText += ' (2x honor)';
      }
      consecEl.textContent = winText;
    }

    // Update progress bar
    var progress = getRankProgress(honor);
    var barEl = $('honor-rank-bar');
    if (barEl) {
      barEl.style.width = progress + '%';
    }

    // Update progress text
    var progressTextEl = $('honor-progress-text');
    if (progressTextEl) {
      progressTextEl.textContent = Math.floor(progress) + '%';
    }

    // Update next rank
    var nextRank = getNextRank(honor);
    var nextRankEl = $('honor-next-rank');
    if (nextRankEl) {
      if (nextRank) {
        nextRankEl.textContent = nextRank.name + ' (' + formatNum(nextRank.threshold) + ')';
      } else {
        nextRankEl.textContent = 'MAX RANK';
        nextRankEl.style.color = '#ffd700';
      }
    }
  }

  // ==================== PUSH HONOR UPGRADES TO GLOBAL ARRAY ====================
  function pushHonorUpgrades() {
    // 1. "Name the Battles" — 500 honor + 1000 ops
    upgrades.push({
      id: 'honor-u1',
      name: 'Name the Battles',
      desc: 'Name random battles. +5 probe trust (if probes exist).',
      opsCost: 1000,
      creativityCost: 0,
      moneyCost: 0,
      honorCost: 500,
      req: function () {
        return state.stage >= 3 && (state.honor || 0) >= 500;
      },
      effect: function () {
        // +5 probeTrust if it exists on state, otherwise +5 trust
        if (state.probeTrust !== undefined) {
          state.probeTrust += 5;
          addLog('Battles named! +5 probe trust.', 'milestone');
        } else {
          state.trust += 5;
          addLog('Battles named! +5 trust.', 'milestone');
        }
      },
    });

    // 2. "Glory" — 1000 honor + 1500 ops
    upgrades.push({
      id: 'honor-u2',
      name: 'Glory',
      desc: 'Consecutive wins give 2x honor.',
      opsCost: 1500,
      creativityCost: 0,
      moneyCost: 0,
      honorCost: 1000,
      req: function () {
        return state.stage >= 3 && (state.honor || 0) >= 1000;
      },
      effect: function () {
        gloryActive = true;
        addLog('Glory activated! Consecutive victories now grant double honor.', 'milestone');
      },
    });

    // 3. "Monument to the Driftwar Fallen" — 5000 honor + 2000 ops
    upgrades.push({
      id: 'honor-u3',
      name: 'Monument to the Driftwar Fallen',
      desc: 'Permanent +50% combat power.',
      opsCost: 2000,
      creativityCost: 0,
      moneyCost: 0,
      honorCost: 5000,
      req: function () {
        return state.stage >= 3 && (state.honor || 0) >= 5000;
      },
      effect: function () {
        monumentActive = true;
        addLog('Monument erected. Combat power permanently increased by 50%.', 'milestone');
      },
    });

    // 4. "Threnody for the Heroes" — 2000 honor, repeatable (max 5)
    upgrades.push({
      id: 'honor-u4',
      name: 'Threnody for the Heroes',
      desc: '+1000 honor. Repeatable (max 5 uses).',
      opsCost: 0,
      creativityCost: 0,
      moneyCost: 0,
      honorCost: 2000,
      req: function () {
        return state.stage >= 3 && (state.honor || 0) >= 2000 && threnodyUses < THRENODY_MAX;
      },
      effect: function () {
        state.honor = (state.honor || 0) + 1000;
        threnodyUses++;
        addLog('Threnody sung. +1000 honor. (' + threnodyUses + '/' + THRENODY_MAX + ' uses)', 'milestone');

        // If max uses reached, mark as purchased so it won't re-appear
        if (threnodyUses >= THRENODY_MAX) {
          // Already in purchasedUpgrades from the purchase handler
          return;
        }
        // Remove from purchasedUpgrades so it can be purchased again
        state.purchasedUpgrades.delete('honor-u4');
      },
    });
  }

  // ==================== HOOK INTO UPGRADE PURCHASE SYSTEM ====================
  // The main game's renderUpgrades function checks opsCost, creativityCost,
  // and moneyCost but does not know about honorCost. We need to patch
  // renderUpgrades to handle honor costs.
  function hookRenderUpgrades() {
    var origRenderUpgrades = window.renderUpgrades;
    window.renderUpgrades = function () {
      var list = $('upgrades-list');
      list.innerHTML = '';

      upgrades.forEach(function (u) {
        if (state.purchasedUpgrades.has(u.id)) return;
        if (!u.req()) return;

        var div = document.createElement('div');
        div.className = 'upgrade-item';

        var costStr = [];
        if (u.opsCost) costStr.push(u.opsCost + ' ops');
        if (u.creativityCost) costStr.push(u.creativityCost + ' creativity');
        if (u.moneyCost) costStr.push('$' + u.moneyCost);
        if (u.honorCost) costStr.push(u.honorCost + ' honor');

        var canAfford =
          state.ops >= (u.opsCost || 0) &&
          state.creativity >= (u.creativityCost || 0) &&
          state.funds >= (u.moneyCost || 0) &&
          (state.honor || 0) >= (u.honorCost || 0);

        // Style honor upgrades with gold accent
        var nameColor = u.honorCost ? '#ffd700' : '#00ff88';
        var costColor = u.honorCost ? '#ffd700' : '#ff6600';

        div.innerHTML =
          '<div class="name" style="color:' + nameColor + '">' + u.name + '</div>' +
          '<div class="desc">' + u.desc + '</div>' +
          '<div class="ucost" style="color:' + costColor + '">' + costStr.join(' + ') + '</div>';

        if (!canAfford) div.style.opacity = '0.5';

        div.addEventListener('click', function () {
          // Re-check affordability at click time
          var canAffordNow =
            state.ops >= (u.opsCost || 0) &&
            state.creativity >= (u.creativityCost || 0) &&
            state.funds >= (u.moneyCost || 0) &&
            (state.honor || 0) >= (u.honorCost || 0);

          if (!canAffordNow) return;

          state.ops -= (u.opsCost || 0);
          state.creativity -= (u.creativityCost || 0);
          if (u.moneyCost) state.funds -= u.moneyCost;
          if (u.honorCost) state.honor -= u.honorCost;

          state.purchasedUpgrades.add(u.id);
          u.effect();
          addLog('Project completed: ' + u.name);
          renderUpgrades();
        });

        list.appendChild(div);
      });

      if (list.children.length === 0) {
        list.innerHTML = '<p style="color:#555;font-size:0.8em">No projects available</p>';
      }
    };
  }

  // ==================== VISIBILITY CHECK (via interval) ====================
  function startVisibilityCheck() {
    setInterval(function () {
      if (panelVisible) return;

      // Panel visible when stage >= 3 AND honor > 0
      if (state.stage >= 3 && (state.honor || 0) > 0) {
        panelVisible = true;
        if (panelElement) {
          panelElement.style.display = '';
        }
        addLog('Honor system activated! Your victories are remembered.', 'milestone');
      }
    }, 500);
  }

  // ==================== RENDER LOOP ====================
  function startRenderLoop() {
    setInterval(function () {
      if (!panelVisible) return;
      renderHonorPanel();
    }, 100);
  }

  // ==================== INITIALIZATION ====================
  function initHonor() {
    // Build the panel DOM
    buildHonorPanel();

    // Hook into the upgrade purchase system to support honorCost
    hookRenderUpgrades();

    // Push honor upgrades to the global array
    pushHonorUpgrades();

    // Start the visibility check interval
    startVisibilityCheck();

    // Start the render loop
    startRenderLoop();

    // If already at stage 3 with honor (e.g., loaded from save), show immediately
    if (state.stage >= 3 && (state.honor || 0) > 0) {
      panelVisible = true;
      if (panelElement) {
        panelElement.style.display = '';
      }
    }

    console.log('[PaperChips Honor] Honor system module initialized.');
  }

  // ==================== EXPORTS ====================
  // Expose key functions globally so drifters.js and other modules can use them
  window.getHonorMultiplier = getHonorMultiplier;
  window.getCombatPowerBonus = getCombatPowerBonus;

  // ==================== AUTO-INIT ====================
  initHonor();

})();
