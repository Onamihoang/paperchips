// ==================== QUANTUM-CHIPS.JS ====================
// Quantum Computing system for PaperChips game.
// Loaded AFTER the main game script. Accesses globals:
//   state, $, addLog, formatNum, upgrades

(function () {
  'use strict';

  // ==================== STATE INITIALIZATION ====================
  state.photonicChips = 0;

  // ==================== LOCAL VARIABLES ====================
  var PHOTONIC_MAX = 10;
  var BASE_CHIP_COST = 10000;
  var BASE_OPS_PER_CHIP = 10; // ops per second per chip
  var chipOpsMultiplier = 1;  // upgraded by Photonic Lattice, Quantum Foam Resonance
  var panelVisible = false;
  var panelElement = null;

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

  // ==================== COST CALCULATION ====================
  function getChipCost() {
    // First chip = $10000, each subsequent doubles
    return BASE_CHIP_COST * Math.pow(2, state.photonicChips);
  }

  // ==================== CURRENT BONUS OPS/SEC ====================
  function getBonusOps() {
    return state.photonicChips * BASE_OPS_PER_CHIP * chipOpsMultiplier;
  }

  // ==================== BUY PHOTONIC CHIP ====================
  function buyPhotonicChip() {
    var cost = getChipCost();
    if (state.funds >= cost && state.photonicChips < PHOTONIC_MAX) {
      state.funds -= cost;
      state.photonicChips++;
      addLog('Photonic Chip #' + state.photonicChips + ' fabricated and installed.');
      updateChipCostDisplay();
    }
  }

  function updateChipCostDisplay() {
    var costEl = $('qc-chip-cost-display');
    if (costEl) {
      if (state.photonicChips >= PHOTONIC_MAX) {
        costEl.textContent = 'MAX';
      } else {
        costEl.textContent = '$' + formatNum(getChipCost());
      }
    }
  }

  // ==================== QUANTUM TEMPORAL REVERSION ====================
  function quantumTemporalReversion() {
    if (state.ops < 5000) return;
    if (!confirm('QUANTUM TEMPORAL REVERSION\n\nThis will RESET your entire game, erasing all progress.\n\nAre you sure you want to proceed?')) {
      return;
    }
    state.ops -= 5000;
    addLog('QUANTUM TEMPORAL REVERSION initiated... reality unravels.', 'warning');
    // Clear save data and reload
    try {
      localStorage.removeItem('paperchips_save');
    } catch (e) {
      // Ignore localStorage errors
    }
    setTimeout(function () {
      location.reload();
    }, 500);
  }

  // ==================== BUILD PANEL ====================
  function buildQuantumPanel() {
    panelElement = el('div', {
      className: 'panel',
      id: 'quantum-computing-panel',
      style: 'margin-top:16px;display:none',
    });

    // Heading
    var heading = el('h2', { textContent: 'Quantum Computing' });
    heading.style.color = '#aa00ff';
    panelElement.appendChild(heading);

    // Stat rows
    panelElement.appendChild(statRow('Photonic Chips', 'qc-chip-count', '0 / ' + PHOTONIC_MAX));
    panelElement.appendChild(statRow('Bonus Ops/sec', 'qc-bonus-ops', '0'));

    // Progress bar (shows chip count as fraction of max)
    var progressBar = el('div', { className: 'progress-bar' }, [
      el('div', {
        className: 'fill',
        id: 'qc-chip-bar',
        style: 'width:0%; background: linear-gradient(90deg, #aa00ff, #cc44ff)',
      }),
    ]);
    panelElement.appendChild(progressBar);

    // Separator
    panelElement.appendChild(el('div', { className: 'separator' }));

    // Buy Photonic Chip button
    var btnBuy = el('button', { id: 'qc-buy-chip' });
    btnBuy.innerHTML = 'Buy Photonic Chip <span class="cost" id="qc-chip-cost-display">$' + formatNum(getChipCost()) + '</span>';
    btnBuy.addEventListener('click', buyPhotonicChip);
    panelElement.appendChild(btnBuy);

    // Quantum Temporal Reversion button
    var btnRevert = el('button', { id: 'qc-temporal-reversion' });
    btnRevert.innerHTML = 'Quantum Temporal Reversion <span class="cost">5000 ops</span>';
    btnRevert.style.borderColor = '#ff4444';
    btnRevert.style.color = '#ff4444';
    btnRevert.addEventListener('click', quantumTemporalReversion);
    panelElement.appendChild(btnRevert);

    // Insert into right column, after the Computational Resources panel
    var columns = document.querySelector('.columns');
    var rightCol = columns.children[2];
    // The first panel in the right column is Computational Resources
    var compResourcesPanel = rightCol.children[0];
    if (compResourcesPanel && compResourcesPanel.nextSibling) {
      rightCol.insertBefore(panelElement, compResourcesPanel.nextSibling);
    } else {
      rightCol.appendChild(panelElement);
    }
  }

  // ==================== RENDER ====================
  function renderQuantumPanel() {
    if (!panelElement) return;

    // Update chip count
    var chipCountEl = $('qc-chip-count');
    if (chipCountEl) {
      chipCountEl.textContent = state.photonicChips + ' / ' + PHOTONIC_MAX;
    }

    // Update bonus ops display
    var bonusOpsEl = $('qc-bonus-ops');
    if (bonusOpsEl) {
      bonusOpsEl.textContent = formatNum(Math.floor(getBonusOps()));
    }

    // Update progress bar
    var chipBar = $('qc-chip-bar');
    if (chipBar) {
      chipBar.style.width = (state.photonicChips / PHOTONIC_MAX * 100) + '%';
    }

    // Update cost display
    updateChipCostDisplay();

    // Update button disabled states
    var buyBtn = $('qc-buy-chip');
    if (buyBtn) {
      buyBtn.disabled = state.funds < getChipCost() || state.photonicChips >= PHOTONIC_MAX;
    }

    var revertBtn = $('qc-temporal-reversion');
    if (revertBtn) {
      revertBtn.disabled = state.ops < 5000;
    }
  }

  // ==================== PUSH UPGRADES TO GLOBAL ARRAY ====================
  function pushQuantumUpgrades() {
    upgrades.push(
      {
        id: 'qc-u1',
        name: 'Photonic Lattice',
        desc: 'Photonic chips generate 2x ops.',
        opsCost: 1000,
        creativityCost: 50,
        moneyCost: 0,
        req: function () { return panelVisible && state.photonicChips >= 1; },
        effect: function () {
          chipOpsMultiplier *= 2;
          addLog('Photonic Lattice online! Chip ops generation doubled.', 'milestone');
        },
      },
      {
        id: 'qc-u2',
        name: 'Quantum Foam Resonance',
        desc: 'Photonic chips generate 5x ops.',
        opsCost: 2000,
        creativityCost: 100,
        moneyCost: 0,
        req: function () { return panelVisible && state.purchasedUpgrades.has('qc-u1') && state.photonicChips >= 3; },
        effect: function () {
          chipOpsMultiplier *= 5;
          addLog('Quantum Foam Resonance achieved! Chip ops generation 5x.', 'milestone');
        },
      },
      {
        id: 'qc-u3',
        name: 'Quantum Temporal Reversion',
        desc: 'DANGER: Resets the entire game. Costs 5000 ops.',
        opsCost: 0,
        creativityCost: 0,
        moneyCost: 0,
        req: function () { return panelVisible && state.photonicChips >= 5; },
        effect: function () {
          quantumTemporalReversion();
        },
      }
    );
  }

  // ==================== PASSIVE OPS GENERATION (100ms INTERVAL) ====================
  var opsAccumulator = 0;

  function startOpsLoop() {
    setInterval(function () {
      if (state.photonicChips <= 0) return;

      var bonusPerSec = getBonusOps();
      // 100ms tick = 0.1 seconds
      var opsGain = bonusPerSec * 0.1;
      state.ops = Math.min(state.ops + opsGain, state.opsMax);
    }, 100);
  }

  // ==================== VISIBILITY CHECK (via interval) ====================
  function startVisibilityCheck() {
    setInterval(function () {
      if (panelVisible) return;

      // Panel visible only after purchasing 3+ processors
      if (state.processors >= 3) {
        panelVisible = true;
        if (panelElement) {
          panelElement.style.display = '';
        }
        addLog('Quantum Computing research lab detected!', 'milestone');
      }
    }, 500);
  }

  // ==================== RENDER LOOP (synced to panel update) ====================
  function startRenderLoop() {
    setInterval(function () {
      if (!panelVisible) return;
      renderQuantumPanel();
    }, 100);
  }

  // ==================== INITIALIZATION ====================
  function initQuantumChips() {
    // Build the panel DOM
    buildQuantumPanel();

    // Push upgrades to the global array
    pushQuantumUpgrades();

    // Start the passive ops generation loop (100ms)
    startOpsLoop();

    // Start the visibility check interval
    startVisibilityCheck();

    // Start the render loop
    startRenderLoop();

    // If processors already >= 3 (e.g., loaded from save), show immediately
    if (state.processors >= 3) {
      panelVisible = true;
      if (panelElement) {
        panelElement.style.display = '';
      }
    }

    console.log('[PaperChips QC] Quantum Computing module initialized.');
  }

  // ==================== AUTO-INIT ====================
  initQuantumChips();

})();
