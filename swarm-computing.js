// ==================== SWARM-COMPUTING.JS ====================
// Swarm Computing: drones contribute to computational power.
// Loaded after main game script and stages.js. Accesses globals:
//   state, $, addLog, formatNum, upgrades

(function () {
  'use strict';

  // ==================== STATE INITIALIZATION ====================
  state.swarmEnabled = false;
  state.swarmDistributed = false;   // "Distributed Processing" purchased
  state.swarmHiveMind = false;      // "Hive Mind" purchased
  state.swarmNeuralLink = false;    // "Neural Swarm Link" purchased

  // ==================== LOCAL VARIABLES ====================
  var BASE_DRONE_OPS = 0.5;   // ops/sec per drone
  var BASE_FACTORY_OPS = 2;   // ops/sec per factory
  var panelElement = null;
  var panelVisible = false;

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

  // ==================== BONUS CALCULATIONS ====================
  function getDroneOps() {
    var multiplier = state.swarmDistributed ? 2 : 1;
    var drones = state.drones || 0;
    return drones * BASE_DRONE_OPS * multiplier;
  }

  function getFactoryOps() {
    var multiplier = state.swarmHiveMind ? 3 : 1;
    var factories = state.factories || 0;
    return factories * BASE_FACTORY_OPS * multiplier;
  }

  function getTotalSwarmOps() {
    return getDroneOps() + getFactoryOps();
  }

  function getSwarmNodes() {
    return (state.drones || 0) + (state.factories || 0);
  }

  function getTotalSwarmPower() {
    // Total Swarm Power: cumulative representation of swarm strength
    // Drones contribute 1 power each, factories contribute 5 power each
    var dronePower = (state.drones || 0) * 1;
    var factoryPower = (state.factories || 0) * 5;
    var base = dronePower + factoryPower;
    // Multiply by upgrade factors
    if (state.swarmDistributed) base *= 1.5;
    if (state.swarmHiveMind) base *= 1.5;
    if (state.swarmNeuralLink) base *= 2;
    return Math.floor(base);
  }

  // ==================== INJECT CSS ====================
  function injectStyles() {
    var style = document.createElement('style');
    style.textContent =
      '/* Swarm Computing — network node pulse */\n' +
      '@keyframes swarmNodePulse {\n' +
      '  0%, 100% {\n' +
      '    opacity: 0.4;\n' +
      '    transform: scale(0.8);\n' +
      '    box-shadow: 0 0 4px rgba(0, 255, 136, 0.3);\n' +
      '  }\n' +
      '  50% {\n' +
      '    opacity: 1;\n' +
      '    transform: scale(1.2);\n' +
      '    box-shadow: 0 0 12px rgba(0, 255, 136, 0.8);\n' +
      '  }\n' +
      '}\n' +
      '\n' +
      '@keyframes swarmLinkPulse {\n' +
      '  0%, 100% {\n' +
      '    opacity: 0.15;\n' +
      '  }\n' +
      '  50% {\n' +
      '    opacity: 0.5;\n' +
      '  }\n' +
      '}\n' +
      '\n' +
      '.swarm-network {\n' +
      '  position: relative;\n' +
      '  height: 60px;\n' +
      '  margin: 10px 0;\n' +
      '  overflow: hidden;\n' +
      '  border: 1px solid #1a1a2e;\n' +
      '  border-radius: 6px;\n' +
      '  background: #0a0a12;\n' +
      '}\n' +
      '\n' +
      '.swarm-node {\n' +
      '  position: absolute;\n' +
      '  width: 6px;\n' +
      '  height: 6px;\n' +
      '  border-radius: 50%;\n' +
      '  background: #00ff88;\n' +
      '  animation: swarmNodePulse 2s ease-in-out infinite;\n' +
      '}\n' +
      '\n' +
      '.swarm-link {\n' +
      '  position: absolute;\n' +
      '  height: 1px;\n' +
      '  background: linear-gradient(90deg, transparent, #00ff88, transparent);\n' +
      '  animation: swarmLinkPulse 3s ease-in-out infinite;\n' +
      '  transform-origin: left center;\n' +
      '}\n' +
      '\n' +
      '.swarm-status-active {\n' +
      '  color: #00ff88 !important;\n' +
      '}\n' +
      '\n' +
      '.swarm-status-inactive {\n' +
      '  color: #555 !important;\n' +
      '}\n';
    document.head.appendChild(style);
  }

  // ==================== BUILD PANEL ====================
  function buildSwarmPanel() {
    panelElement = el('div', {
      className: 'panel',
      id: 'swarm-computing-panel',
      style: 'margin-top:16px;display:none',
    });

    // Heading
    var heading = el('h2', { textContent: 'Swarm Computing' });
    heading.style.color = '#00ff88';
    panelElement.appendChild(heading);

    // Stat rows
    panelElement.appendChild(statRow('Swarm Nodes', 'swarm-nodes', '0'));
    panelElement.appendChild(statRow('Bonus Ops/sec', 'swarm-bonus-ops', '0'));
    panelElement.appendChild(statRow('Total Swarm Power', 'swarm-total-power', '0'));

    // Network indicator container
    var networkContainer = el('div', { className: 'swarm-network', id: 'swarm-network' });
    panelElement.appendChild(networkContainer);

    // Separator
    panelElement.appendChild(el('div', { className: 'separator' }));

    // Status indicator
    var statusRow = el('div', { className: 'stat-row' }, [
      el('span', { className: 'stat-label', textContent: 'Status' }),
      el('span', {
        className: 'stat-value swarm-status-active',
        id: 'swarm-status',
        textContent: 'Online',
      }),
    ]);
    panelElement.appendChild(statusRow);

    // Insert into right column, after the Computational Resources panel
    var columns = document.querySelector('.columns');
    var rightCol = columns.children[2];
    // Place after the first panel (Computational Resources)
    var compResourcesPanel = rightCol.children[0];
    if (compResourcesPanel && compResourcesPanel.nextSibling) {
      rightCol.insertBefore(panelElement, compResourcesPanel.nextSibling);
    } else {
      rightCol.appendChild(panelElement);
    }
  }

  // ==================== NETWORK VISUALIZATION ====================
  var lastNodeCount = -1;

  function updateNetworkVisualization() {
    var container = $('swarm-network');
    if (!container) return;

    var nodeCount = getSwarmNodes();
    // Cap the visual nodes to 20 for readability
    var visualNodes = Math.min(nodeCount, 20);

    // Only rebuild if count changed
    if (visualNodes === lastNodeCount) return;
    lastNodeCount = visualNodes;

    container.innerHTML = '';

    if (visualNodes === 0) {
      var emptyText = el('div', {
        textContent: 'No nodes connected',
      });
      emptyText.style.cssText =
        'text-align:center;color:#333;font-size:0.75em;line-height:60px;';
      container.appendChild(emptyText);
      return;
    }

    // Generate node positions
    var positions = [];
    var containerWidth = container.offsetWidth || 200;
    var containerHeight = 60;
    var paddingX = 14;
    var paddingY = 12;

    for (var i = 0; i < visualNodes; i++) {
      // Use a deterministic but spread-out placement based on index
      var seed = (i * 7 + 3) % 17;
      var x = paddingX + ((containerWidth - paddingX * 2) * i) / Math.max(visualNodes - 1, 1);
      var y = paddingY + (seed / 17) * (containerHeight - paddingY * 2);
      positions.push({ x: x, y: y });

      // Create node dot
      var node = el('div', { className: 'swarm-node' });
      node.style.left = x + 'px';
      node.style.top = y + 'px';
      // Stagger animation delays for pulsing effect
      node.style.animationDelay = (i * 0.15) + 's';
      container.appendChild(node);
    }

    // Draw links between nearby nodes
    for (var a = 0; a < positions.length; a++) {
      for (var b = a + 1; b < positions.length; b++) {
        // Only link adjacent or close nodes
        if (b - a > 3) continue;

        var dx = positions[b].x - positions[a].x;
        var dy = positions[b].y - positions[a].y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var angle = Math.atan2(dy, dx) * (180 / Math.PI);

        var link = el('div', { className: 'swarm-link' });
        link.style.left = (positions[a].x + 3) + 'px';
        link.style.top = (positions[a].y + 3) + 'px';
        link.style.width = dist + 'px';
        link.style.transform = 'rotate(' + angle + 'deg)';
        link.style.animationDelay = ((a + b) * 0.2) + 's';
        container.appendChild(link);
      }
    }
  }

  // ==================== RENDER ====================
  function renderSwarmPanel() {
    if (!panelElement) return;

    var nodesEl = $('swarm-nodes');
    if (nodesEl) {
      nodesEl.textContent = getSwarmNodes();
    }

    var bonusOpsEl = $('swarm-bonus-ops');
    if (bonusOpsEl) {
      bonusOpsEl.textContent = formatNum(Math.floor(getTotalSwarmOps() * 10) / 10);
    }

    var totalPowerEl = $('swarm-total-power');
    if (totalPowerEl) {
      totalPowerEl.textContent = formatNum(getTotalSwarmPower());
    }

    var statusEl = $('swarm-status');
    if (statusEl) {
      if (getSwarmNodes() > 0) {
        statusEl.textContent = 'Online';
        statusEl.className = 'stat-value swarm-status-active';
      } else {
        statusEl.textContent = 'No Nodes';
        statusEl.className = 'stat-value swarm-status-inactive';
      }
    }

    // Update network visualization
    updateNetworkVisualization();
  }

  // ==================== PUSH PROJECTS TO GLOBAL UPGRADES ARRAY ====================
  function pushSwarmProjects() {
    upgrades.push(
      {
        id: 'swarm-u1',
        name: 'Swarm Computing',
        desc: 'Enable swarm computing: drones add 0.5 ops/sec, factories add 2 ops/sec.',
        opsCost: 36000,
        creativityCost: 0,
        moneyCost: 0,
        req: function () { return state.stage >= 2 && !state.swarmEnabled; },
        effect: function () {
          state.swarmEnabled = true;
          addLog('Swarm Computing enabled! Drones and factories now contribute to ops.', 'milestone');
        },
      },
      {
        id: 'swarm-u2',
        name: 'Distributed Processing',
        desc: 'Drones contribute 2x ops to swarm computing.',
        opsCost: 50000,
        creativityCost: 30,
        moneyCost: 0,
        req: function () { return state.swarmEnabled && !state.swarmDistributed; },
        effect: function () {
          state.swarmDistributed = true;
          addLog('Distributed Processing online! Drone ops contribution doubled.', 'milestone');
        },
      },
      {
        id: 'swarm-u3',
        name: 'Hive Mind',
        desc: 'Factories contribute 3x ops to swarm computing.',
        opsCost: 80000,
        creativityCost: 50,
        moneyCost: 0,
        req: function () { return state.swarmEnabled && !state.swarmHiveMind; },
        effect: function () {
          state.swarmHiveMind = true;
          addLog('Hive Mind activated! Factory ops contribution tripled.', 'milestone');
        },
      },
      {
        id: 'swarm-u4',
        name: 'Neural Swarm Link',
        desc: 'Swarm also boosts creativity generation by 50%.',
        opsCost: 100000,
        creativityCost: 80,
        moneyCost: 0,
        req: function () { return state.swarmEnabled && !state.swarmNeuralLink; },
        effect: function () {
          state.swarmNeuralLink = true;
          addLog('Neural Swarm Link established! Creativity generation boosted by 50%.', 'milestone');
        },
      }
    );
  }

  // ==================== OPS GENERATION LOOP (100ms) ====================
  function startOpsLoop() {
    setInterval(function () {
      if (!state.swarmEnabled) return;

      var bonusPerSec = getTotalSwarmOps();
      if (bonusPerSec <= 0) return;

      // 100ms tick = 0.1 seconds
      var opsGain = bonusPerSec * 0.1;
      state.ops = Math.min(state.ops + opsGain, state.opsMax);

      // Neural Swarm Link: boost creativity generation by 50%
      if (state.swarmNeuralLink && state.memory > 1) {
        // Base creativity is state.memory * 0.1 per second (from main loop)
        // Add 50% of that as bonus: memory * 0.1 * 0.5 * 0.1 (for 100ms tick)
        var creativityBonus = state.memory * 0.1 * 0.5 * 0.1;
        state.creativity += creativityBonus;
      }
    }, 100);
  }

  // ==================== VISIBILITY CHECK ====================
  function startVisibilityCheck() {
    setInterval(function () {
      if (!panelElement) return;

      var shouldShow = state.stage >= 2 && state.swarmEnabled;

      if (shouldShow && !panelVisible) {
        panelVisible = true;
        panelElement.style.display = '';
        addLog('Swarm Computing network online!', 'milestone');
      } else if (!shouldShow && panelVisible) {
        panelVisible = false;
        panelElement.style.display = 'none';
      }
    }, 500);
  }

  // ==================== RENDER LOOP ====================
  function startRenderLoop() {
    setInterval(function () {
      if (!panelVisible) return;
      renderSwarmPanel();
    }, 100);
  }

  // ==================== INITIALIZATION ====================
  function initSwarmComputing() {
    // Inject CSS for animations
    injectStyles();

    // Build the panel DOM
    buildSwarmPanel();

    // Push projects to the global upgrades array
    pushSwarmProjects();

    // Start the ops generation loop (100ms)
    startOpsLoop();

    // Start the visibility check interval
    startVisibilityCheck();

    // Start the render loop
    startRenderLoop();

    // If already enabled (e.g., loaded from save), show immediately
    if (state.swarmEnabled && state.stage >= 2) {
      panelVisible = true;
      if (panelElement) {
        panelElement.style.display = '';
      }
    }

    console.log('[PaperChips] Swarm Computing module initialized.');
  }

  // ==================== AUTO-INIT ====================
  initSwarmComputing();

})();
