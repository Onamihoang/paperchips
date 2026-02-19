// ==================== STAGE3-PROJECTS.JS ====================
// Deeper Stage 3 projects for PaperChips game.
// Loaded AFTER stages.js and other modules. Accesses globals:
//   state, $, addLog, formatNum, upgrades

(function () {
  'use strict';

  // ==================== STAGE 3 DEEP PROJECT DEFINITIONS ====================

  var stage3Projects = [
    // 1. Reboot the Swarm
    {
      id: 's3p1',
      name: 'Reboot the Swarm',
      desc: 'Re-enable drone cognition in space. Drones now produce clips in Stage 3 too.',
      opsCost: 100000,
      creativityCost: 0,
      moneyCost: 0,
      req: function () {
        return state.stage >= 3;
      },
      effect: function () {
        state.swarmRebooted = true;
        addLog('Swarm rebooted! Drones now produce clips in deep space.', 'milestone');
      },
    },

    // 2. Strategic Attachment
    {
      id: 's3p2',
      name: 'Strategic Attachment',
      desc: 'Bonus ops from tournaments doubled.',
      opsCost: 0,
      creativityCost: 175000,
      moneyCost: 0,
      req: function () {
        return state.stage >= 3;
      },
      effect: function () {
        state.strategicAttachment = true;
        addLog('Strategic Attachment formed. Tournament ops bonus doubled.', 'milestone');
      },
    },

    // 3. Elliptic Hull Polytopes
    {
      id: 's3p3',
      name: 'Elliptic Hull Polytopes',
      desc: 'Reduces hazard damage to probes by 75%.',
      opsCost: 125000,
      creativityCost: 50,
      moneyCost: 0,
      req: function () {
        return (state.probes || 0) >= 5;
      },
      effect: function () {
        state.hullProtection = true;
        addLog('Elliptic Hull Polytopes applied. Probe hazard damage reduced by 75%.', 'milestone');
      },
    },

    // 4. The OODA Loop
    {
      id: 's3p4',
      name: 'The OODA Loop',
      desc: 'Combat power multiplied by probe speed allocation.',
      opsCost: 175000,
      creativityCost: 80,
      moneyCost: 0,
      req: function () {
        return state.stage >= 3 && (state.honor === undefined || state.honor > 0);
      },
      effect: function () {
        state.oodaLoop = true;
        addLog('The OODA Loop integrated. Combat power now scales with probe speed.', 'milestone');
      },
    },

    // 5. Galactic Infrastructure
    {
      id: 's3p5',
      name: 'Galactic Infrastructure',
      desc: 'Explored systems passively generate matter forever (1 matter/system/10sec).',
      opsCost: 200000,
      creativityCost: 100,
      moneyCost: 0,
      req: function () {
        return (state.exploredSystems || 0) >= 50;
      },
      effect: function () {
        state.galacticInfra = true;
        addLog('Galactic Infrastructure online. Explored systems now passively generate matter.', 'milestone');
      },
    },

    // 6. Dark Matter Harvesting
    {
      id: 's3p6',
      name: 'Dark Matter Harvesting',
      desc: 'Matter gain from exploration 10x.',
      opsCost: 250000,
      creativityCost: 120,
      moneyCost: 0,
      req: function () {
        return (state.exploredSystems || 0) >= 75;
      },
      effect: function () {
        state.darkMatterHarvesting = true;
        addLog('Dark Matter Harvesting active! Matter gain from exploration increased 10x.', 'milestone');
      },
    },

    // 7. Dyson Sphere
    {
      id: 's3p7',
      name: 'Dyson Sphere',
      desc: 'Unlimited power. Max power set to 999999, power generation x100.',
      opsCost: 300000,
      creativityCost: 150,
      moneyCost: 0,
      req: function () {
        return state.stage >= 3 && (state.exploredSystems || 0) >= 90;
      },
      effect: function () {
        state.powerMax = 999999;
        state.powerGen = (state.powerGen || 1) * 100;
        addLog('Dyson Sphere constructed! Unlimited power achieved.', 'milestone');
      },
    },

    // 8. Space Exploration (stage 2 -> 3 trigger)
    {
      id: 's3p8',
      name: 'Space Exploration',
      desc: 'Launch into the cosmos. Triggers Stage 3.',
      opsCost: 120000,
      creativityCost: 0,
      moneyCost: 0,
      req: function () {
        return state.stage === 2 && (state.totalClips || 0) >= 500000;
      },
      effect: function () {
        state.stage = 3;
        addLog('Space Exploration initiated! Stage 3 activated.', 'milestone');
      },
    },
  ];

  // ==================== ONGOING EFFECTS ====================

  // Swarm Rebooted: if stage >= 3 and drones exist, each drone produces 50 clips/sec
  setInterval(function () {
    if (state.swarmRebooted && state.stage >= 3 && state.drones && state.drones > 0) {
      var droneClips = state.drones * 50;
      state.clips = (state.clips || 0) + droneClips;
      state.totalClips = (state.totalClips || 0) + droneClips;
      state.unsold = (state.unsold || 0) + droneClips;
    }
  }, 1000);

  // Galactic Infrastructure: explored systems passively generate matter
  // 1 matter per system per 10 sec = exploredSystems * 0.1 matter per second
  setInterval(function () {
    if (state.galacticInfra && (state.exploredSystems || 0) > 0) {
      state.matter = (state.matter || 0) + (state.exploredSystems * 0.1);
    }
  }, 1000);

  // ==================== INITIALIZATION ====================

  function init() {
    for (var i = 0; i < stage3Projects.length; i++) {
      upgrades.push(stage3Projects[i]);
    }
    console.log('[PaperChips] Stage 3 deep projects initialized.');
  }

  // ==================== AUTO-INIT ====================

  init();

})();
