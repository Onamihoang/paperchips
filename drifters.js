// ==================== DRIFTERS.JS ====================
// Drifter Combat System for Stage 3
// Loaded after main game script; uses globals: state, $, addLog, formatNum, upgrades

(function () {
  'use strict';

  // ==================== STATE INITIALIZATION ====================
  if (state.drifters === undefined) state.drifters = 0;
  if (state.combatPower === undefined) state.combatPower = 0;
  if (state.honor === undefined) state.honor = 0;

  // ==================== LOCAL STATE ====================
  var battleLog = [];           // last 5 battle results
  var combatUnlocked = false;   // set true by project
  var autoCombatActive = false;  // set true by project
  var panelBuilt = false;

  var spawnAccumulator = 0;     // accumulator for drifter spawning (10s interval)
  var autoCombatAccumulator = 0; // accumulator for auto-combat (15s interval)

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

  // ==================== COMBAT CALCULATIONS ====================
  function getPlayerStrength() {
    return state.probes * (1 + state.combatPower * 0.5);
  }

  function getDrifterStrength() {
    return state.drifters * 1.5;
  }

  // ==================== BATTLE ====================
  function attackDrifters() {
    if (!combatUnlocked || state.drifters <= 0 || !state.probes || state.probes <= 0) return;

    var playerStr = getPlayerStrength();
    var drifterStr = getDrifterStrength();
    var result;

    if (playerStr > drifterStr) {
      // WIN
      var driftersDestroyed = Math.floor(state.drifters * 0.6);
      var probesLost = Math.floor(state.probes * 0.05);
      var honorGained = Math.floor(driftersDestroyed * 2);

      state.drifters -= driftersDestroyed;
      state.probes -= probesLost;
      state.honor += honorGained;

      result = 'VICTORY: Destroyed ' + driftersDestroyed + ' drifters, lost ' + probesLost + ' probes. +' + honorGained + ' honor.';
      addLog(result, 'milestone');

    } else if (drifterStr > playerStr) {
      // LOSE
      var probesLost2 = Math.floor(state.probes * 0.2);
      var driftersLost = Math.floor(state.drifters * 0.1);

      state.probes -= probesLost2;
      state.drifters -= driftersLost;

      result = 'DEFEAT: Lost ' + probesLost2 + ' probes. Drifters lost ' + driftersLost + '.';
      addLog(result, 'warning');

    } else {
      // DRAW
      var probesDraw = Math.floor(state.probes * 0.1);
      var driftersDraw = Math.floor(state.drifters * 0.1);

      state.probes -= probesDraw;
      state.drifters -= driftersDraw;

      result = 'DRAW: Both sides lost 10%. Probes -' + probesDraw + ', Drifters -' + driftersDraw + '.';
      addLog(result);
    }

    // Clamp to 0
    if (state.probes < 0) state.probes = 0;
    if (state.drifters < 0) state.drifters = 0;

    // Add to battle log (keep last 5)
    battleLog.push(result);
    if (battleLog.length > 5) battleLog.shift();

    renderBattleLog();
  }

  // ==================== BUILD COMBAT PANEL ====================
  function buildCombatPanel() {
    if (panelBuilt) return;
    panelBuilt = true;

    var panel = el('div', { className: 'panel', id: 'combat-panel', style: 'margin-top:16px;display:none' });

    // Heading — purple for stage 3
    var heading = el('h2', { textContent: 'Combat' });
    heading.style.color = '#aa00ff';
    panel.appendChild(heading);

    // Warning area
    var warning = el('div', {
      id: 'drifter-warning',
      style: 'display:none;color:#ff4444;font-weight:bold;font-size:0.85em;text-align:center;padding:6px 0;margin-bottom:8px;background:#1a0000;border:1px solid #ff4444;border-radius:4px',
    });
    warning.textContent = 'DRIFTER THREAT CRITICAL';
    panel.appendChild(warning);

    // Stat rows
    var drifterRow = statRow('Drifters', 'combat-drifters', '0');
    // Color the drifter value red
    var drifterVal = drifterRow.querySelector('.stat-value');
    if (drifterVal) drifterVal.style.color = '#ff4444';
    panel.appendChild(drifterRow);

    panel.appendChild(statRow('Your Strength', 'combat-player-str', '0'));
    panel.appendChild(statRow('Drifter Strength', 'combat-drifter-str', '0'));
    panel.appendChild(statRow('Honor', 'combat-honor', '0'));

    // Separator
    panel.appendChild(el('div', { className: 'separator' }));

    // Attack button — red themed
    var btnAttack = el('button', { id: 'combat-attack' });
    btnAttack.innerHTML = 'Attack Drifters';
    btnAttack.style.background = '#2e1a1a';
    btnAttack.style.borderColor = '#ff4444';
    btnAttack.style.color = '#ff4444';
    btnAttack.addEventListener('click', attackDrifters);
    panel.appendChild(btnAttack);

    // Auto-combat indicator
    var autoIndicator = el('div', {
      id: 'combat-auto-indicator',
      style: 'display:none;color:#aa00ff;font-size:0.75em;text-align:center;padding:4px 0',
    });
    autoIndicator.textContent = 'AUTO-COMBAT ACTIVE';
    panel.appendChild(autoIndicator);

    // Separator
    panel.appendChild(el('div', { className: 'separator' }));

    // Battle log area
    var logLabel = el('div', { style: 'color:#888;font-size:0.75em;margin-bottom:4px' });
    logLabel.textContent = 'Battle Log';
    panel.appendChild(logLabel);

    var logArea = el('div', {
      id: 'combat-battle-log',
      className: 'log-area',
      style: 'height:80px;font-size:0.7em',
    });
    panel.appendChild(logArea);

    // Insert into the middle column
    var columns = document.querySelector('.columns');
    var midCol = columns.children[1];
    midCol.appendChild(panel);
  }

  // ==================== RENDER ====================
  function renderBattleLog() {
    var logEl = $('combat-battle-log');
    if (!logEl) return;
    logEl.innerHTML = '';
    for (var i = battleLog.length - 1; i >= 0; i--) {
      var p = document.createElement('p');
      var entry = battleLog[i];
      if (entry.indexOf('VICTORY') === 0) {
        p.style.color = '#00ff88';
      } else if (entry.indexOf('DEFEAT') === 0) {
        p.style.color = '#ff4444';
      } else {
        p.style.color = '#ff6600';
      }
      p.textContent = '> ' + entry;
      logEl.appendChild(p);
    }
  }

  function renderCombatPanel() {
    var panel = $('combat-panel');
    if (!panel) return;

    // Visibility: stage >= 3 AND drifters > 0
    var shouldShow = combatUnlocked && state.stage >= 3 && state.drifters > 0;
    panel.style.display = shouldShow ? 'block' : 'none';

    if (!shouldShow) return;

    var playerStr = getPlayerStrength();
    var drifterStr = getDrifterStrength();

    $('combat-drifters').textContent = formatNum(Math.floor(state.drifters));
    $('combat-player-str').textContent = formatNum(Math.round(playerStr * 10) / 10);
    $('combat-drifter-str').textContent = formatNum(Math.round(drifterStr * 10) / 10);
    $('combat-honor').textContent = formatNum(state.honor);

    // Attack button state — need probes and drifters
    var canAttack = state.probes > 0 && state.drifters > 0;
    $('combat-attack').disabled = !canAttack;

    // Warning: drifters > probes * 3
    var warningEl = $('drifter-warning');
    if (warningEl) {
      warningEl.style.display = (state.drifters > (state.probes || 0) * 3) ? 'block' : 'none';
    }

    // Auto-combat indicator
    var autoEl = $('combat-auto-indicator');
    if (autoEl) {
      autoEl.style.display = autoCombatActive ? 'block' : 'none';
    }
  }

  // ==================== DRIFTER SPAWNING ====================
  function spawnDrifters(dt) {
    if (state.stage < 3) return;

    spawnAccumulator += dt;
    if (spawnAccumulator >= 10) {
      spawnAccumulator -= 10;
      var spawnCount = 1 + Math.floor((state.exploredSystems || 0) / 10);
      state.drifters += spawnCount;
    }
  }

  // ==================== AUTO-COMBAT ====================
  function checkAutoCombat(dt) {
    if (!autoCombatActive || state.drifters <= 0 || !state.probes || state.probes <= 0) return;

    autoCombatAccumulator += dt;
    if (autoCombatAccumulator >= 15) {
      autoCombatAccumulator -= 15;
      var playerStr = getPlayerStrength();
      var drifterStr = getDrifterStrength();
      if (playerStr > drifterStr * 1.2) {
        attackDrifters();
      }
    }
  }

  // ==================== PROJECTS ====================
  function pushCombatUpgrades() {
    upgrades.push(
      {
        id: 'drift-u1',
        name: 'Combat Systems',
        desc: 'Unlock drifter combat capabilities',
        opsCost: 1500,
        creativityCost: 50,
        moneyCost: 0,
        req: function () { return state.stage >= 3 && !combatUnlocked; },
        effect: function () {
          combatUnlocked = true;
          buildCombatPanel();
          addLog('Combat Systems online! Drifter threats can now be engaged.', 'milestone');
        },
      },
      {
        id: 'drift-u2',
        name: 'Auto-Combat Protocol',
        desc: 'Automatically engage drifters when strength exceeds theirs by 20%',
        opsCost: 2000,
        creativityCost: 100,
        moneyCost: 0,
        req: function () { return combatUnlocked && state.honor >= 10; },
        effect: function () {
          autoCombatActive = true;
          addLog('Auto-Combat Protocol engaged! Probes will auto-attack when advantageous.', 'milestone');
        },
      }
    );
  }

  // ==================== MAIN LOOP ====================
  var drifterLastTime = Date.now();

  function drifterLoop() {
    var now = Date.now();
    var dt = (now - drifterLastTime) / 1000;
    drifterLastTime = now;

    // Clamp dt to prevent huge jumps if tab was backgrounded
    if (dt > 1) dt = 1;

    // Spawn drifters
    spawnDrifters(dt);

    // Auto-combat check
    checkAutoCombat(dt);

    // Render
    renderCombatPanel();
  }

  // ==================== INITIALIZATION ====================
  function initDrifters() {
    pushCombatUpgrades();
    setInterval(drifterLoop, 16);
  }

  // ==================== AUTO-INIT ====================
  initDrifters();

})();
