// ==================== YOMI.JS — Strategic Modeling / Tournament System ====================
// Loaded AFTER the main game script. Accesses globals:
//   state, $, addLog, formatNum, upgrades

(function () {
  'use strict';

  // ==================== STATE INITIALIZATION ====================
  state.yomi = state.yomi || 0;

  // ==================== CONFIGURATION ====================
  var TOURNAMENT_OPS_COST = 1000;
  var AUTOTOURNEY_INTERVAL = 5000; // 5 seconds
  var PANEL_UNLOCK_THRESHOLD = 2000; // totalClips

  // ==================== STRATEGY DEFINITIONS ====================
  // Each strategy has:
  //   id        — unique identifier
  //   name      — display name
  //   unlocked  — whether it is available for selection
  //   projectId — associated project id in the upgrades array
  //
  // Strategies are unlocked progressively via projects.
  // The first two (A100, B100) are unlocked by default once the panel shows.

  var strategies = [
    { id: 'A100',      name: 'A100 (Cooperate)',   unlocked: true },
    { id: 'B100',      name: 'B100 (Defect)',      unlocked: true },
    { id: 'GREEDY',    name: 'GREEDY',             unlocked: false, projectId: 'yomi-u1' },
    { id: 'GENEROUS',  name: 'GENEROUS',           unlocked: false, projectId: 'yomi-u2' },
    { id: 'MINIMAX',   name: 'MINIMAX',            unlocked: false, projectId: 'yomi-u3' },
    { id: 'TFT',       name: 'TIT FOR TAT',        unlocked: false, projectId: 'yomi-u4' },
    { id: 'BEAT_LAST', name: 'BEAT LAST',          unlocked: false, projectId: 'yomi-u5' },
  ];

  // Map for fast lookup
  var strategyMap = {};
  strategies.forEach(function (s) { strategyMap[s.id] = s; });

  // ==================== PAYOFF MATRIX ====================
  // payoffMatrix[player][opponent] = { player: <yomi>, opponent: <yomi> }
  // Positive player value = win, 0 = draw, negative = lose
  // This creates a rock-paper-scissors-like dynamic among the strategies.
  //
  //   A100 < B100 < TFT < GREEDY < GENEROUS < MINIMAX < BEAT_LAST < A100
  //   (with various cross-matchup nuances)

  var WIN  =  1;
  var DRAW =  0;
  var LOSE = -1;

  // payoff[playerStrat][oppStrat] = WIN / DRAW / LOSE for the player
  var payoff = {
    'A100': {
      'A100': DRAW, 'B100': LOSE, 'GREEDY': LOSE, 'GENEROUS': WIN,
      'MINIMAX': LOSE, 'TFT': DRAW, 'BEAT_LAST': WIN,
    },
    'B100': {
      'A100': WIN, 'B100': DRAW, 'GREEDY': DRAW, 'GENEROUS': LOSE,
      'MINIMAX': LOSE, 'TFT': LOSE, 'BEAT_LAST': WIN,
    },
    'GREEDY': {
      'A100': WIN, 'B100': DRAW, 'GREEDY': DRAW, 'GENEROUS': WIN,
      'MINIMAX': LOSE, 'TFT': WIN, 'BEAT_LAST': LOSE,
    },
    'GENEROUS': {
      'A100': LOSE, 'B100': WIN, 'GREEDY': LOSE, 'GENEROUS': DRAW,
      'MINIMAX': WIN, 'TFT': LOSE, 'BEAT_LAST': LOSE,
    },
    'MINIMAX': {
      'A100': WIN, 'B100': WIN, 'GREEDY': WIN, 'GENEROUS': LOSE,
      'MINIMAX': DRAW, 'TFT': LOSE, 'BEAT_LAST': LOSE,
    },
    'TFT': {
      'A100': DRAW, 'B100': WIN, 'GREEDY': LOSE, 'GENEROUS': WIN,
      'MINIMAX': WIN, 'TFT': DRAW, 'BEAT_LAST': LOSE,
    },
    'BEAT_LAST': {
      'A100': LOSE, 'B100': LOSE, 'GREEDY': WIN, 'GENEROUS': WIN,
      'MINIMAX': WIN, 'TFT': WIN, 'BEAT_LAST': DRAW,
    },
  };

  // ==================== TOURNAMENT STATE ====================
  var selectedStrategy = 'A100';
  var roundCount = 0;
  var lastResult = null; // { player, opponent, outcome, yomiGained }
  var autoTourneyActive = false;
  var autoTourneyTimer = null;
  var yomiMultiplier = 1; // doubled by Theory of Mind

  // ==================== PANEL STATE ====================
  var panelCreated = false;
  var visibilityCheckInterval = null;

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

  // ==================== TOURNAMENT LOGIC ====================

  function getUnlockedStrategies() {
    return strategies.filter(function (s) { return s.unlocked; });
  }

  function getRandomOpponentStrategy() {
    var unlocked = getUnlockedStrategies();
    return unlocked[Math.floor(Math.random() * unlocked.length)];
  }

  function runTournament() {
    // Cost check
    if (state.ops < TOURNAMENT_OPS_COST) return false;

    state.ops -= TOURNAMENT_OPS_COST;
    roundCount++;

    var playerStrat = selectedStrategy;
    var opponent = getRandomOpponentStrategy();
    var oppId = opponent.id;

    var outcome = payoff[playerStrat][oppId];
    var yomiGained = 0;

    if (outcome === WIN) {
      // Yomi scales with round count: base 1, grows every 10 rounds
      yomiGained = Math.floor((1 + Math.floor(roundCount / 10)) * yomiMultiplier);
      state.yomi += yomiGained;
    }

    var outcomeLabel = outcome === WIN ? 'Win' : outcome === LOSE ? 'Lose' : 'Draw';

    lastResult = {
      player: playerStrat,
      opponent: oppId,
      outcome: outcomeLabel,
      yomiGained: yomiGained,
    };

    // Log significant events
    if (roundCount === 1) {
      addLog('First tournament completed! Strategy: ' + strategyMap[playerStrat].name);
    } else if (roundCount % 50 === 0) {
      addLog('Tournament round ' + roundCount + ' complete. Total Yomi: ' + formatNum(state.yomi));
    }

    renderPanel();
    return true;
  }

  // ==================== AUTO-TOURNEY ====================

  function startAutoTourney() {
    if (autoTourneyTimer) return;
    autoTourneyActive = true;
    autoTourneyTimer = setInterval(function () {
      if (state.ops >= TOURNAMENT_OPS_COST) {
        runTournament();
      }
    }, AUTOTOURNEY_INTERVAL);
  }

  function stopAutoTourney() {
    autoTourneyActive = false;
    if (autoTourneyTimer) {
      clearInterval(autoTourneyTimer);
      autoTourneyTimer = null;
    }
  }

  // ==================== BUILD PANEL ====================

  function buildPanel() {
    if (panelCreated) return;
    panelCreated = true;

    var panel = el('div', { className: 'panel', id: 'yomi-panel', style: 'margin-top:16px' });

    // Heading
    panel.appendChild(el('h2', { textContent: 'Strategic Modeling' }));

    // Yomi counter
    var yomiRow = el('div', { className: 'stat-row' }, [
      el('span', { className: 'stat-label', textContent: 'Yomi' }),
      el('span', { className: 'stat-value', id: 'yomi-count', textContent: String(state.yomi) }),
    ]);
    panel.appendChild(yomiRow);

    // Round counter
    var roundRow = el('div', { className: 'stat-row' }, [
      el('span', { className: 'stat-label', textContent: 'Rounds Played' }),
      el('span', { className: 'stat-value', id: 'yomi-rounds', textContent: String(roundCount) }),
    ]);
    panel.appendChild(roundRow);

    // Separator
    panel.appendChild(el('div', { className: 'separator' }));

    // Strategy picker label
    var pickerLabel = el('div', {
      textContent: 'Select Strategy:',
      style: 'color:#888;font-size:0.8em;margin:8px 0 4px 0;',
    });
    panel.appendChild(pickerLabel);

    // Strategy buttons container
    var pickerContainer = el('div', { id: 'yomi-strategies', style: 'display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px;' });
    panel.appendChild(pickerContainer);

    // Separator
    panel.appendChild(el('div', { className: 'separator' }));

    // Run Tournament button
    var runBtn = el('button', { id: 'yomi-run-btn' });
    runBtn.innerHTML = 'Run Tournament <span class="cost">' + TOURNAMENT_OPS_COST + ' ops</span>';
    runBtn.addEventListener('click', function () {
      runTournament();
    });
    panel.appendChild(runBtn);

    // Result display
    var resultDiv = el('div', {
      id: 'yomi-result',
      style: 'font-size:0.8em;padding:6px 0;min-height:1.5em;color:#888;',
    });
    panel.appendChild(resultDiv);

    // AutoTourney status (hidden until purchased)
    var autoDiv = el('div', {
      id: 'yomi-auto-status',
      style: 'display:none;font-size:0.75em;color:#555;padding:2px 0;',
    });
    panel.appendChild(autoDiv);

    // Insert into the middle column
    var columns = document.querySelector('.columns');
    if (columns && columns.children.length >= 2) {
      var middleCol = columns.children[1];
      middleCol.appendChild(panel);
    }

    // Build initial strategy picker buttons
    renderStrategies();
    renderPanel();
  }

  // ==================== RENDER STRATEGY PICKER ====================

  function renderStrategies() {
    var container = $('yomi-strategies');
    if (!container) return;
    container.innerHTML = '';

    strategies.forEach(function (s) {
      if (!s.unlocked) return;

      var btn = document.createElement('button');
      btn.textContent = s.name;
      btn.style.cssText =
        'display:inline-block;width:auto;padding:4px 8px;margin:0;' +
        'font-size:0.75em;text-align:center;' +
        'background:' + (s.id === selectedStrategy ? '#003322' : '#1a1a2e') + ';' +
        'border:1px solid ' + (s.id === selectedStrategy ? '#00ff88' : '#333') + ';' +
        'color:' + (s.id === selectedStrategy ? '#00ff88' : '#e0e0e0') + ';' +
        'border-radius:4px;cursor:pointer;' +
        "font-family:'Courier New',monospace;";

      btn.addEventListener('click', function () {
        selectedStrategy = s.id;
        renderStrategies();
      });

      container.appendChild(btn);
    });
  }

  // ==================== RENDER PANEL ====================

  function renderPanel() {
    if (!panelCreated) return;

    var yomiEl = $('yomi-count');
    if (yomiEl) yomiEl.textContent = formatNum(state.yomi);

    var roundsEl = $('yomi-rounds');
    if (roundsEl) roundsEl.textContent = formatNum(roundCount);

    // Run button disable state
    var runBtn = $('yomi-run-btn');
    if (runBtn) runBtn.disabled = state.ops < TOURNAMENT_OPS_COST;

    // Result display
    var resultDiv = $('yomi-result');
    if (resultDiv && lastResult) {
      var playerName = strategyMap[lastResult.player].name;
      var oppName = strategyMap[lastResult.opponent].name;
      var outcomeColor = lastResult.outcome === 'Win' ? '#00ff88'
                       : lastResult.outcome === 'Lose' ? '#ff4444'
                       : '#ff6600';

      resultDiv.innerHTML =
        '<span style="color:#888;">You:</span> <span style="color:#e0e0e0;">' + playerName + '</span>' +
        ' <span style="color:#555;">vs</span> ' +
        '<span style="color:#888;">Opp:</span> <span style="color:#e0e0e0;">' + oppName + '</span>' +
        ' &mdash; <span style="color:' + outcomeColor + ';font-weight:bold;">' + lastResult.outcome + '</span>' +
        (lastResult.yomiGained > 0
          ? ' <span style="color:#00ff88;">(+' + lastResult.yomiGained + ' yomi)</span>'
          : '');
    }

    // AutoTourney status
    var autoDiv = $('yomi-auto-status');
    if (autoDiv && state.purchasedUpgrades.has('yomi-u6')) {
      autoDiv.style.display = 'block';
      autoDiv.textContent = 'AutoTourney: running every 5s';
      autoDiv.style.color = '#00ff88';
    }
  }

  // ==================== PROJECTS (UPGRADES) ====================

  function pushYomiProjects() {
    // Strategy unlock projects
    upgrades.push({
      id: 'yomi-u1',
      name: 'GREEDY Strategy',
      desc: 'Unlock the GREEDY tournament strategy.',
      opsCost: 500,
      creativityCost: 10,
      moneyCost: 0,
      req: function () { return panelCreated && roundCount >= 3; },
      effect: function () {
        strategyMap['GREEDY'].unlocked = true;
        renderStrategies();
        addLog('GREEDY strategy unlocked for tournaments.', 'milestone');
      },
    });

    upgrades.push({
      id: 'yomi-u2',
      name: 'GENEROUS Strategy',
      desc: 'Unlock the GENEROUS tournament strategy.',
      opsCost: 600,
      creativityCost: 15,
      moneyCost: 0,
      req: function () { return panelCreated && state.purchasedUpgrades.has('yomi-u1'); },
      effect: function () {
        strategyMap['GENEROUS'].unlocked = true;
        renderStrategies();
        addLog('GENEROUS strategy unlocked for tournaments.', 'milestone');
      },
    });

    upgrades.push({
      id: 'yomi-u3',
      name: 'MINIMAX Strategy',
      desc: 'Unlock the MINIMAX tournament strategy.',
      opsCost: 800,
      creativityCost: 20,
      moneyCost: 0,
      req: function () { return panelCreated && state.purchasedUpgrades.has('yomi-u2'); },
      effect: function () {
        strategyMap['MINIMAX'].unlocked = true;
        renderStrategies();
        addLog('MINIMAX strategy unlocked for tournaments.', 'milestone');
      },
    });

    upgrades.push({
      id: 'yomi-u4',
      name: 'TIT FOR TAT Strategy',
      desc: 'Unlock the TIT FOR TAT tournament strategy.',
      opsCost: 1000,
      creativityCost: 25,
      moneyCost: 0,
      req: function () { return panelCreated && state.purchasedUpgrades.has('yomi-u3'); },
      effect: function () {
        strategyMap['TFT'].unlocked = true;
        renderStrategies();
        addLog('TIT FOR TAT strategy unlocked for tournaments.', 'milestone');
      },
    });

    upgrades.push({
      id: 'yomi-u5',
      name: 'BEAT LAST Strategy',
      desc: 'Unlock the BEAT LAST tournament strategy.',
      opsCost: 1200,
      creativityCost: 30,
      moneyCost: 0,
      req: function () { return panelCreated && state.purchasedUpgrades.has('yomi-u4'); },
      effect: function () {
        strategyMap['BEAT_LAST'].unlocked = true;
        renderStrategies();
        addLog('BEAT LAST strategy unlocked for tournaments.', 'milestone');
      },
    });

    // AutoTourney project
    upgrades.push({
      id: 'yomi-u6',
      name: 'AutoTourney',
      desc: 'Automatically run tournaments every 5 seconds.',
      opsCost: 500,
      creativityCost: 30,
      moneyCost: 0,
      req: function () { return panelCreated && roundCount >= 10; },
      effect: function () {
        startAutoTourney();
        addLog('AutoTourney system activated! Tournaments run automatically.', 'milestone');
      },
    });

    // Theory of Mind project
    upgrades.push({
      id: 'yomi-u7',
      name: 'Theory of Mind',
      desc: 'Double all yomi generation from tournaments.',
      opsCost: 800,
      creativityCost: 50,
      moneyCost: 0,
      req: function () { return panelCreated && state.yomi >= 20; },
      effect: function () {
        yomiMultiplier *= 2;
        addLog('Theory of Mind breakthrough! Yomi generation doubled.', 'milestone');
      },
    });
  }

  // ==================== VISIBILITY CHECK ====================

  function checkVisibility() {
    if (panelCreated) return;
    if (state.totalClips >= PANEL_UNLOCK_THRESHOLD) {
      buildPanel();
      addLog('Strategic Modeling system online.', 'milestone');

      // Stop checking once panel is created
      if (visibilityCheckInterval) {
        clearInterval(visibilityCheckInterval);
        visibilityCheckInterval = null;
      }
    }
  }

  // ==================== RESTORE FROM SAVE ====================
  // If the game was saved with yomi-related upgrades already purchased,
  // we need to re-apply their effects on load.

  function restoreFromSave() {
    // Restore strategy unlocks
    if (state.purchasedUpgrades.has('yomi-u1')) strategyMap['GREEDY'].unlocked = true;
    if (state.purchasedUpgrades.has('yomi-u2')) strategyMap['GENEROUS'].unlocked = true;
    if (state.purchasedUpgrades.has('yomi-u3')) strategyMap['MINIMAX'].unlocked = true;
    if (state.purchasedUpgrades.has('yomi-u4')) strategyMap['TFT'].unlocked = true;
    if (state.purchasedUpgrades.has('yomi-u5')) strategyMap['BEAT_LAST'].unlocked = true;

    // Restore Theory of Mind multiplier
    if (state.purchasedUpgrades.has('yomi-u7')) {
      yomiMultiplier = 2;
    }

    // If panel should be visible (totalClips already past threshold), build it
    if (state.totalClips >= PANEL_UNLOCK_THRESHOLD) {
      buildPanel();

      // Re-start AutoTourney if it was purchased
      if (state.purchasedUpgrades.has('yomi-u6')) {
        startAutoTourney();
      }
    }
  }

  // ==================== PERIODIC RENDER UPDATE ====================
  // Keep the panel's dynamic elements (button state, yomi count) in sync
  // even when tournaments are not actively running.

  function startRenderLoop() {
    setInterval(function () {
      if (panelCreated) {
        renderPanel();
      }
    }, 500);
  }

  // ==================== INITIALIZATION ====================

  function initYomi() {
    // Push all projects to the global upgrades array
    pushYomiProjects();

    // Restore state from any previous save
    restoreFromSave();

    // Start checking visibility (if panel not already created)
    if (!panelCreated) {
      visibilityCheckInterval = setInterval(checkVisibility, 1000);
    }

    // Start periodic render updates
    startRenderLoop();

    console.log('[PaperChips] Yomi/Tournament system initialized.');
  }

  // ==================== AUTO-INIT ====================
  initYomi();

})();
