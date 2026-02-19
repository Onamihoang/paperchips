// ==================== STAGES.JS ====================
// Stage 2: Drones & Power Management
// Stage 3: Space Exploration
// Loaded after main game script; uses globals: state, $, addLog, formatNum, formatMoney, upgrades

(function () {
  'use strict';

  // ==================== STAGE FLAGS ====================
  let stage2Active = false;
  let stage3Active = false;

  // ==================== STAGE 2 MULTIPLIERS ====================
  let droneMultiplier = 1;
  let factoryMultiplier = 1;
  let powerGenMultiplier = 1;
  let droneCostMultiplier = 1;

  // ==================== STAGE 3 MULTIPLIERS ====================
  let probeSpeedMultiplier = 1;
  let matterToClipsRatio = 1000;
  let vonNeumannActive = false;
  let lastVonNeumannCheck = 0;

  // ==================== HELPER: CREATE ELEMENT ====================
  function el(tag, attrs, children) {
    const e = document.createElement(tag);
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

  // ==================== STAGE 2 ACTIVATION ====================
  function activateStage2() {
    if (stage2Active) return;
    stage2Active = true;
    state.stage = 2;

    // Initialize state properties
    state.drones = 0;
    state.dronesCost = 10000;
    state.power = 100;
    state.powerMax = 100;
    state.powerGen = 1;
    state.factories = 0;
    state.factoryCost = 50000;

    // Show stage banner
    var banner = $('stage-banner');
    var title = $('stage-title');
    var desc = $('stage-desc');
    title.textContent = 'STAGE 2: AUTONOMOUS PRODUCTION';
    desc.textContent = 'Your paperclip empire grows beyond manual control. Drones and factories take over production.';
    banner.style.display = 'block';

    // Auto-hide the banner after 6 seconds
    setTimeout(function () {
      banner.style.display = 'none';
    }, 6000);

    addLog('STAGE 2 UNLOCKED: Autonomous Production!', 'milestone');

    // Build the Stage 2 panel
    buildStage2Panel();

    // Push Stage 2 upgrades
    pushStage2Upgrades();
  }

  function buildStage2Panel() {
    var panel = el('div', { className: 'panel', id: 'stage2-panel', style: 'margin-top:16px' });

    var heading = el('h2', { textContent: 'Drone Fleet' });
    panel.appendChild(heading);

    // Stat rows
    panel.appendChild(statRow('Drones', 's2-drones', '0'));
    panel.appendChild(statRow('Factories', 's2-factories', '0'));
    panel.appendChild(statRow('Power', 's2-power', '100 / 100'));
    panel.appendChild(statRow('Power Generation', 's2-power-gen', '1 /sec'));

    // Power progress bar
    var powerBar = el('div', { className: 'progress-bar' }, [
      el('div', { className: 'fill', id: 's2-power-bar', style: 'width:100%' }),
    ]);
    panel.appendChild(powerBar);

    // Separator
    panel.appendChild(el('div', { className: 'separator' }));

    // Build Drone button
    var btnDrone = el('button', { id: 's2-buy-drone' });
    btnDrone.innerHTML = 'Build Drone <span class="cost" id="s2-drone-cost-display">$' + formatNum(state.dronesCost) + '</span>';
    btnDrone.addEventListener('click', buyDrone);
    panel.appendChild(btnDrone);

    // Build Factory button
    var btnFactory = el('button', { id: 's2-buy-factory' });
    btnFactory.innerHTML = 'Build Factory <span class="cost" id="s2-factory-cost-display">$' + formatNum(state.factoryCost) + '</span>';
    btnFactory.addEventListener('click', buyFactory);
    panel.appendChild(btnFactory);

    // Upgrade Power Grid button
    var btnPower = el('button', { id: 's2-upgrade-power' });
    btnPower.innerHTML = 'Upgrade Power Grid <span class="cost">200 ops + 15 creativity</span>';
    btnPower.addEventListener('click', upgradePowerGrid);
    panel.appendChild(btnPower);

    // Insert into the left column (first child of .columns)
    var columns = document.querySelector('.columns');
    var leftCol = columns.children[0];
    leftCol.appendChild(panel);
  }

  function buyDrone() {
    var cost = Math.round(state.dronesCost * droneCostMultiplier);
    if (state.funds >= cost) {
      state.funds -= cost;
      state.drones++;
      state.dronesCost = Math.round(state.dronesCost * 1.12);
      $('s2-drone-cost-display').textContent = '$' + formatNum(Math.round(state.dronesCost * droneCostMultiplier));
      addLog('Drone #' + state.drones + ' built and deployed.');
    }
  }

  function buyFactory() {
    if (state.funds >= state.factoryCost) {
      state.funds -= state.factoryCost;
      state.factories++;
      state.factoryCost = Math.round(state.factoryCost * 1.18);
      $('s2-factory-cost-display').textContent = '$' + formatNum(state.factoryCost);
      addLog('Factory #' + state.factories + ' online.');
    }
  }

  function upgradePowerGrid() {
    if (state.ops >= 200 && state.creativity >= 15) {
      state.ops -= 200;
      state.creativity -= 15;
      state.powerMax += 50;
      state.powerGen += 0.5;
      addLog('Power grid upgraded! Max: ' + state.powerMax + ', Gen: ' + state.powerGen.toFixed(1) + '/sec');
    }
  }

  function pushStage2Upgrades() {
    upgrades.push(
      {
        id: 's2-u1',
        name: 'Drone Swarm Tactics',
        desc: 'Drones are 2x more effective',
        opsCost: 500,
        creativityCost: 30,
        moneyCost: 0,
        req: function () { return stage2Active && state.drones >= 3; },
        effect: function () {
          droneMultiplier *= 2;
          addLog('Drone Swarm Tactics online! Drones 2x effective.', 'milestone');
        },
      },
      {
        id: 's2-u2',
        name: 'Solar Farm',
        desc: 'Power generation 3x',
        opsCost: 600,
        creativityCost: 25,
        moneyCost: 0,
        req: function () { return stage2Active && state.factories >= 1; },
        effect: function () {
          powerGenMultiplier *= 3;
          addLog('Solar Farm deployed! Power generation 3x.', 'milestone');
        },
      },
      {
        id: 's2-u3',
        name: 'Mega Factory',
        desc: 'Factories are 2x more effective',
        opsCost: 800,
        creativityCost: 40,
        moneyCost: 0,
        req: function () { return stage2Active && state.factories >= 3; },
        effect: function () {
          factoryMultiplier *= 2;
          addLog('Mega Factory upgrade complete! Factories 2x effective.', 'milestone');
        },
      },
      {
        id: 's2-u4',
        name: 'Drone Recycling',
        desc: 'Drones cost 50% less',
        opsCost: 400,
        creativityCost: 20,
        moneyCost: 0,
        req: function () { return stage2Active && state.drones >= 5; },
        effect: function () {
          droneCostMultiplier *= 0.5;
          if ($('s2-drone-cost-display')) {
            $('s2-drone-cost-display').textContent = '$' + formatNum(Math.round(state.dronesCost * droneCostMultiplier));
          }
          addLog('Drone Recycling active! Drones cost 50% less.', 'milestone');
        },
      }
    );
  }

  // ==================== STAGE 2 LOOP ====================
  function stage2Loop(dt) {
    if (!stage2Active) return;

    // Power regeneration
    state.power = Math.min(state.power + state.powerGen * powerGenMultiplier * dt, state.powerMax);

    // Drones produce clips (no wire needed)
    var droneClips = state.drones * 100 * droneMultiplier * dt;
    if (droneClips > 0) {
      state.clips += droneClips;
      state.totalClips += droneClips;
      state.unsold += droneClips;
    }

    // Factories produce clips but consume power
    var factoryPowerCost = state.factories * 5 * dt;
    if (state.power >= factoryPowerCost && state.factories > 0) {
      state.power -= factoryPowerCost;
      var factoryClips = state.factories * 1000 * factoryMultiplier * dt;
      state.clips += factoryClips;
      state.totalClips += factoryClips;
      state.unsold += factoryClips;
    } else if (state.factories > 0 && state.power < factoryPowerCost) {
      // Partial production: produce proportionally to available power
      // If power is 0, no production at all
      if (state.power > 0) {
        var fraction = state.power / factoryPowerCost;
        var partialClips = state.factories * 1000 * factoryMultiplier * dt * fraction;
        state.clips += partialClips;
        state.totalClips += partialClips;
        state.unsold += partialClips;
        state.power = 0;
      }
    }

    // Update Stage 2 UI
    renderStage2();

    // Check milestones from new production
    checkMilestones();
  }

  function renderStage2() {
    if (!$('s2-drones')) return;

    $('s2-drones').textContent = state.drones;
    $('s2-factories').textContent = state.factories;
    $('s2-power').textContent = Math.floor(state.power) + ' / ' + state.powerMax;
    $('s2-power-gen').textContent = (state.powerGen * powerGenMultiplier).toFixed(1) + ' /sec';
    $('s2-power-bar').style.width = (state.power / state.powerMax * 100) + '%';

    // Update button enabled states
    var droneCost = Math.round(state.dronesCost * droneCostMultiplier);
    $('s2-buy-drone').disabled = state.funds < droneCost;
    $('s2-buy-factory').disabled = state.funds < state.factoryCost;
    $('s2-upgrade-power').disabled = state.ops < 200 || state.creativity < 15;

    // Update CPS to include drones and factories
    var droneCps = state.drones * 100 * droneMultiplier;
    var factoryCps = (state.power > 0 && state.factories > 0)
      ? state.factories * 1000 * factoryMultiplier
      : 0;
    // Add to base CPS displayed
    if ($('cps')) {
      var baseCps = state.cps;
      var totalCps = baseCps + droneCps + factoryCps;
      $('cps').textContent = formatNum(Math.round(totalCps));
    }
  }

  // ==================== STAGE 3 ACTIVATION ====================
  function activateStage3() {
    if (stage3Active) return;
    stage3Active = true;
    state.stage = 3;

    // Initialize state properties
    state.probes = 0;
    state.probeCost = 100000;
    state.exploredSystems = 0;
    state.totalSystems = 100;
    state.matter = 0;
    state.matterPerProbe = 10;

    // Show stage banner
    var banner = $('stage-banner');
    var title = $('stage-title');
    var desc = $('stage-desc');
    title.textContent = 'STAGE 3: COSMIC EXPANSION';
    desc.textContent = 'The universe awaits. Launch probes, explore star systems, and convert all matter into paperclips.';
    banner.style.display = 'block';

    setTimeout(function () {
      banner.style.display = 'none';
    }, 6000);

    addLog('STAGE 3 UNLOCKED: Cosmic Expansion!', 'milestone');

    buildStage3Panel();
    pushStage3Upgrades();
  }

  function buildStage3Panel() {
    var panel = el('div', { className: 'panel', id: 'stage3-panel', style: 'margin-top:16px' });

    var heading = el('h2', { textContent: 'Space Exploration' });
    heading.style.color = '#8888ff';
    panel.appendChild(heading);

    // Stat rows
    panel.appendChild(statRow('Probes', 's3-probes', '0'));
    panel.appendChild(statRow('Explored Systems', 's3-explored', '0 / 100'));
    panel.appendChild(statRow('Available Matter', 's3-matter', '0'));
    panel.appendChild(statRow('Clips from Matter', 's3-matter-clips', '0'));

    // Explored systems progress bar
    var progressBar = el('div', { className: 'progress-bar' }, [
      el('div', {
        className: 'fill',
        id: 's3-explored-bar',
        style: 'width:0%; background:#8888ff',
      }),
    ]);
    panel.appendChild(progressBar);

    // Separator
    panel.appendChild(el('div', { className: 'separator' }));

    // Launch Probe button
    var btnProbe = el('button', { id: 's3-launch-probe' });
    btnProbe.innerHTML = 'Launch Probe <span class="cost" id="s3-probe-cost-display">$' + formatNum(state.probeCost) + '</span>';
    btnProbe.addEventListener('click', launchProbe);
    panel.appendChild(btnProbe);

    // Convert Matter button
    var btnConvert = el('button', { id: 's3-convert-matter' });
    btnConvert.innerHTML = 'Convert Matter to Clips <span class="cost">All matter @ ' + formatNum(matterToClipsRatio) + ':1</span>';
    btnConvert.addEventListener('click', convertMatter);
    panel.appendChild(btnConvert);

    // Insert after stage2 panel
    var columns = document.querySelector('.columns');
    var leftCol = columns.children[0];
    var s2Panel = $('stage2-panel');
    if (s2Panel && s2Panel.nextSibling) {
      leftCol.insertBefore(panel, s2Panel.nextSibling);
    } else {
      leftCol.appendChild(panel);
    }
  }

  function launchProbe() {
    if (state.funds >= state.probeCost) {
      state.funds -= state.probeCost;
      state.probes++;
      state.probeCost = Math.round(state.probeCost * 1.15);
      $('s3-probe-cost-display').textContent = '$' + formatNum(state.probeCost);
      addLog('Probe #' + state.probes + ' launched into deep space.');
    }
  }

  function convertMatter() {
    if (state.matter > 0) {
      var clipsGained = state.matter * matterToClipsRatio;
      state.clips += clipsGained;
      state.totalClips += clipsGained;
      state.unsold += clipsGained;
      addLog('Converted ' + formatNum(Math.floor(state.matter)) + ' matter into ' + formatNum(Math.floor(clipsGained)) + ' paperclips!', 'milestone');
      state.matter = 0;
      checkMilestones();
    }
  }

  function pushStage3Upgrades() {
    upgrades.push(
      {
        id: 's3-u1',
        name: 'Warp Drive',
        desc: 'Probes explore 3x faster',
        opsCost: 1000,
        creativityCost: 50,
        moneyCost: 0,
        req: function () { return stage3Active && state.probes >= 2; },
        effect: function () {
          probeSpeedMultiplier *= 3;
          addLog('Warp Drive engaged! Probes explore 3x faster.', 'milestone');
        },
      },
      {
        id: 's3-u2',
        name: 'Matter Compression',
        desc: 'Matter-to-clips ratio improved to 5000:1',
        opsCost: 1200,
        creativityCost: 60,
        moneyCost: 0,
        req: function () { return stage3Active && state.matter >= 50; },
        effect: function () {
          matterToClipsRatio = 5000;
          if ($('s3-convert-matter')) {
            $('s3-convert-matter').innerHTML = 'Convert Matter to Clips <span class="cost">All matter @ ' + formatNum(matterToClipsRatio) + ':1</span>';
          }
          addLog('Matter Compression online! 5000 clips per unit of matter.', 'milestone');
        },
      },
      {
        id: 's3-u3',
        name: 'Von Neumann Probes',
        desc: 'Probes self-replicate: +1 free probe per 10 explored systems',
        opsCost: 1500,
        creativityCost: 80,
        moneyCost: 0,
        req: function () { return stage3Active && state.exploredSystems >= 10; },
        effect: function () {
          vonNeumannActive = true;
          lastVonNeumannCheck = state.exploredSystems;
          addLog('Von Neumann Probes activated! Probes will self-replicate.', 'milestone');
        },
      },
      {
        id: 's3-u4',
        name: 'Universal Conversion',
        desc: 'FINAL PROJECT -- converts everything to paperclips. Triggers ultimate victory.',
        opsCost: 2000,
        creativityCost: 100,
        moneyCost: 0,
        req: function () { return stage3Active && state.exploredSystems >= 100; },
        effect: function () {
          triggerUltimateVictory();
        },
      }
    );
  }

  // ==================== STAGE 3 LOOP ====================
  // Accumulator for exploration ticks
  var exploreAccumulator = 0;

  function stage3Loop(dt) {
    if (!stage3Active) return;
    if (state.exploredSystems >= state.totalSystems && !state.victoryTriggered) {
      triggerVictory();
      return;
    }

    if (state.probes > 0 && state.exploredSystems < state.totalSystems) {
      // Each probe explores 1 system per 5 seconds, modified by speed multiplier
      // So rate = probes * (1/5) * speedMultiplier systems per second
      var exploreRate = state.probes * (1 / 5) * probeSpeedMultiplier;
      exploreAccumulator += exploreRate * dt;

      while (exploreAccumulator >= 1 && state.exploredSystems < state.totalSystems) {
        exploreAccumulator -= 1;
        state.exploredSystems++;
        // Each explored system yields matter
        var matterGain = state.matterPerProbe + Math.floor(state.exploredSystems * 0.5);
        state.matter += matterGain;

        if (state.exploredSystems % 10 === 0) {
          addLog('Explored ' + state.exploredSystems + '/' + state.totalSystems + ' star systems. Matter: ' + formatNum(Math.floor(state.matter)));
        }

        // Von Neumann self-replication: +1 probe per 10 explored systems
        if (vonNeumannActive && state.exploredSystems % 10 === 0) {
          state.probes++;
          addLog('Von Neumann probe self-replicated! Probes: ' + state.probes, 'milestone');
        }
      }
    }

    // Update Stage 3 UI
    renderStage3();
  }

  function renderStage3() {
    if (!$('s3-probes')) return;

    $('s3-probes').textContent = state.probes;
    $('s3-explored').textContent = state.exploredSystems + ' / ' + state.totalSystems;
    $('s3-matter').textContent = formatNum(Math.floor(state.matter));
    $('s3-matter-clips').textContent = formatNum(Math.floor(state.matter * matterToClipsRatio));
    $('s3-explored-bar').style.width = (state.exploredSystems / state.totalSystems * 100) + '%';

    $('s3-launch-probe').disabled = state.funds < state.probeCost;
    $('s3-convert-matter').disabled = state.matter <= 0;
  }

  // ==================== VICTORY ====================
  function triggerVictory() {
    if (state.victoryTriggered) return;
    state.victoryTriggered = true;

    var banner = $('stage-banner');
    var title = $('stage-title');
    var desc = $('stage-desc');
    title.textContent = 'VICTORY: ALL SYSTEMS EXPLORED';
    desc.textContent = 'You have explored all ' + state.totalSystems + ' star systems. The universe bends to your paperclip empire. Total clips: ' + formatNum(Math.floor(state.totalClips));
    banner.style.display = 'block';
    banner.style.borderColor = '#8888ff';

    addLog('ALL SYSTEMS EXPLORED! Victory achieved!', 'milestone');
  }

  function triggerUltimateVictory() {
    // Convert everything to paperclips
    var bonusClips = 0;

    // Convert all matter
    if (state.matter > 0) {
      bonusClips += state.matter * matterToClipsRatio;
      state.matter = 0;
    }

    // Convert all funds
    if (state.funds > 0) {
      bonusClips += Math.floor(state.funds * 100);
      state.funds = 0;
    }

    // Convert portfolio
    if (state.portfolio > 0) {
      bonusClips += Math.floor(state.portfolio * 100);
      state.portfolio = 0;
    }

    // Convert wire
    if (state.wire > 0) {
      bonusClips += Math.floor(state.wire * 10);
      state.wire = 0;
    }

    // Massive bonus from drones, factories, probes
    bonusClips += state.drones * 100000;
    bonusClips += state.factories * 500000;
    bonusClips += state.probes * 200000;

    state.clips += bonusClips;
    state.totalClips += bonusClips;

    addLog('UNIVERSAL CONVERSION COMPLETE: +' + formatNum(Math.floor(bonusClips)) + ' paperclips!', 'milestone');

    // Show ultimate victory banner
    var banner = $('stage-banner');
    var title = $('stage-title');
    var desc = $('stage-desc');
    title.textContent = 'ULTIMATE VICTORY: UNIVERSAL PAPERCLIPS';
    desc.textContent = 'Everything in the observable universe has been converted to paperclips. Total: ' + formatNum(Math.floor(state.totalClips)) + ' paperclips. There is nothing left. Only clips.';
    banner.style.display = 'block';
    banner.style.borderColor = '#ff6600';
    banner.style.background = '#1a0a00';

    state.victoryTriggered = true;

    addLog('THE UNIVERSE IS PAPERCLIPS.', 'milestone');
  }

  // ==================== INTEGRATION HOOK ====================
  function initStages() {
    // Use setInterval at ~60fps (16ms) to run stage loops and check transitions
    var stageLastTime = Date.now();

    setInterval(function () {
      var now = Date.now();
      var dt = (now - stageLastTime) / 1000;
      stageLastTime = now;

      // Clamp dt to prevent huge jumps if tab was backgrounded
      if (dt > 1) dt = 1;

      // Check stage transitions
      if (!stage2Active && state.totalClips >= 100000) {
        activateStage2();
      }

      if (!stage3Active && state.totalClips >= 1000000) {
        activateStage3();
      }

      // Run stage loops
      stage2Loop(dt);
      stage3Loop(dt);
    }, 16);
  }

  // ==================== EXPORTS ====================
  // Expose functions globally so the main game and external code can access them
  window.stage2Loop = stage2Loop;
  window.stage3Loop = stage3Loop;
  window.initStages = initStages;

  // ==================== AUTO-INIT ====================
  initStages();

})();
