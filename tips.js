// ==================== TIPS.JS — Contextual Tips/Hints System ====================
// Loads Vue.js 3 via CDN, creates a floating tips panel with contextual game hints.
// Accesses globals: state, $, addLog, formatNum

(function () {
  'use strict';

  // ==================== INJECT STYLES ====================
  var styleEl = document.createElement('style');
  styleEl.textContent = [
    /* Container & panel */
    '#tips-app { position: fixed; bottom: 20px; left: 20px; z-index: 1000; font-family: "Courier New", monospace; max-width: 350px; }',
    '.tips-panel { background: #111111; border: 1px solid #2a2a2a; border-left: 3px solid #00ff88; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.5); }',

    /* Toggle button */
    '.tips-toggle { display: flex; align-items: center; gap: 8px; padding: 8px 14px; background: #141414; border: none; color: #00ff88; font-family: "Courier New", monospace; font-size: 0.85em; cursor: pointer; width: 100%; text-align: left; transition: background 0.2s; border-radius: 8px; }',
    '.tips-toggle:hover { background: #1a2a1f; }',
    '.tips-panel .tips-toggle { border-radius: 0; }',

    /* Lightbulb icon — CSS-only */
    '.tips-bulb { position: relative; display: inline-block; width: 16px; height: 16px; flex-shrink: 0; }',
    '.tips-bulb-core { width: 10px; height: 10px; background: #ffdd44; border-radius: 50%; position: absolute; top: 3px; left: 3px; box-shadow: 0 0 4px 2px rgba(255,221,68,0.5), 0 0 8px 4px rgba(255,221,68,0.25), 4px 0 0 -3px rgba(255,221,68,0.4), -4px 0 0 -3px rgba(255,221,68,0.4), 0 -4px 0 -3px rgba(255,221,68,0.4), 0 4px 0 -3px rgba(255,221,68,0.4), 3px -3px 0 -3px rgba(255,221,68,0.3), -3px -3px 0 -3px rgba(255,221,68,0.3), 3px 3px 0 -3px rgba(255,221,68,0.3), -3px 3px 0 -3px rgba(255,221,68,0.3); animation: tips-bulb-pulse 2s ease-in-out infinite; }',
    '@keyframes tips-bulb-pulse { 0%, 100% { box-shadow: 0 0 4px 2px rgba(255,221,68,0.5), 0 0 8px 4px rgba(255,221,68,0.25), 4px 0 0 -3px rgba(255,221,68,0.4), -4px 0 0 -3px rgba(255,221,68,0.4), 0 -4px 0 -3px rgba(255,221,68,0.4), 0 4px 0 -3px rgba(255,221,68,0.4), 3px -3px 0 -3px rgba(255,221,68,0.3), -3px -3px 0 -3px rgba(255,221,68,0.3), 3px 3px 0 -3px rgba(255,221,68,0.3), -3px 3px 0 -3px rgba(255,221,68,0.3); } 50% { box-shadow: 0 0 6px 3px rgba(255,221,68,0.7), 0 0 12px 6px rgba(255,221,68,0.35), 5px 0 0 -2px rgba(255,221,68,0.5), -5px 0 0 -2px rgba(255,221,68,0.5), 0 -5px 0 -2px rgba(255,221,68,0.5), 0 5px 0 -2px rgba(255,221,68,0.5), 4px -4px 0 -2px rgba(255,221,68,0.4), -4px -4px 0 -2px rgba(255,221,68,0.4), 4px 4px 0 -2px rgba(255,221,68,0.4), -4px 4px 0 -2px rgba(255,221,68,0.4); } }',

    /* Tip body area */
    '.tips-body { padding: 12px 14px; }',
    '.tips-category { font-size: 0.7em; color: #00ff88; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 4px; }',
    '.tips-text { font-size: 0.82em; color: #e0e0e0; line-height: 1.45; }',

    /* Buttons row */
    '.tips-actions { display: flex; gap: 6px; padding: 0 14px 10px; }',
    '.tips-btn { flex: 1; padding: 5px 8px; background: #1a1a2e; border: 1px solid #333; border-radius: 4px; color: #aaa; font-family: "Courier New", monospace; font-size: 0.72em; cursor: pointer; transition: all 0.15s; text-align: center; }',
    '.tips-btn:hover { border-color: #00ff88; color: #fff; background: #16213e; }',
    '.tips-btn-accent { border-color: #00ff88; color: #00ff88; }',

    /* Vue transitions */
    '.tip-fade-enter-active { transition: opacity 0.35s ease, transform 0.35s ease; }',
    '.tip-fade-leave-active { transition: opacity 0.25s ease, transform 0.25s ease; }',
    '.tip-fade-enter-from { opacity: 0; transform: translateY(8px); }',
    '.tip-fade-leave-to { opacity: 0; transform: translateY(-8px); }',

    /* Panel expand/collapse */
    '.panel-slide-enter-active { transition: max-height 0.35s ease, opacity 0.3s ease; }',
    '.panel-slide-leave-active { transition: max-height 0.25s ease, opacity 0.2s ease; }',
    '.panel-slide-enter-from, .panel-slide-leave-to { max-height: 0; opacity: 0; overflow: hidden; }',
    '.panel-slide-enter-to, .panel-slide-leave-from { max-height: 300px; opacity: 1; overflow: hidden; }',
  ].join('\n');
  document.head.appendChild(styleEl);

  // ==================== CREATE MOUNT POINT ====================
  var mountDiv = document.createElement('div');
  mountDiv.id = 'tips-app';
  document.body.appendChild(mountDiv);

  // ==================== TIP DEFINITIONS ====================
  var tipDefinitions = [
    { id: 't01', category: 'Getting Started', text: "Click 'Make Paperclip' or press Space to start!", condition: function () { return state.totalClips === 0; } },
    { id: 't02', category: 'Getting Started', text: 'Keep clicking! You need clips to sell.', condition: function () { return state.totalClips > 0 && state.totalClips < 10; } },
    { id: 't03', category: 'Pricing', text: 'Lower your price to increase demand and start selling.', condition: function () { return state.funds < 1 && state.totalClips > 10; } },
    { id: 't04', category: 'Pricing', text: "Try lowering the price \u2014 high inventory + low demand means clips aren't selling.", condition: function () { return state.unsold > 50 && state.demand < 20; } },
    { id: 't05', category: 'Automation', text: 'Buy an Auto-Clipper to automate production!', condition: function () { return state.funds > 5 && state.autoClippers === 0; } },
    { id: 't06', category: 'Wire', text: 'Wire is running low! Buy more wire.', condition: function () { return state.wire < 100 && state.funds > state.wireCost; } },
    { id: 't07', category: 'Wire', text: "You're out of wire! Buy more to continue making clips.", condition: function () { return state.wire === 0; } },
    { id: 't08', category: 'Trust', text: 'Earn Trust by hitting clip milestones. Allocate to Processors or Memory.', condition: function () { return state.autoClippers >= 1 && state.trust === 2; } },
    { id: 't09', category: 'Resources', text: 'Add a Processor to generate Ops faster, or Memory for more Ops capacity.', condition: function () { return state.processors === 1 && state.memory === 1; } },
    { id: 't10', category: 'Projects', text: 'You have Ops! Check the Projects panel for upgrades.', condition: function () { return state.ops > 100 && state.purchasedUpgrades.size === 0; } },
    { id: 't11', category: 'Creativity', text: 'Creativity is generated by Memory. Some projects require it.', condition: function () { return state.creativity > 0 && state.creativity < 20; } },
    { id: 't12', category: 'Marketing', text: 'Upgrade Marketing to boost demand!', condition: function () { return state.marketingLevel === 1 && state.funds > 100; } },
    { id: 't13', category: 'Pricing', text: 'Demand is high! Consider raising the price for more profit.', condition: function () { return state.demand > 80; } },
    { id: 't14', category: 'Pricing', text: 'Price is high \u2014 demand drops fast above $0.50.', condition: function () { return state.price > 0.50; } },
    { id: 't15', category: 'Automation', text: 'With 10+ Auto-Clippers, look for Mega-Clipper unlock.', condition: function () { return state.autoClippers >= 10 && !state.purchasedUpgrades.has('u5'); } },
    { id: 't16', category: 'Milestone', text: 'Milestone! 1K clips. Keep growing for more Trust.', condition: function () { return state.totalClips >= 1000 && state.totalClips < 5000; } },
    { id: 't17', category: 'Strategy', text: 'Consider investing in wire upgrades for efficiency.', condition: function () { return state.totalClips >= 5000 && state.totalClips < 10000; } },
    { id: 't18', category: 'Strategy', text: "You're scaling up! Focus on automation and Ops generation.", condition: function () { return state.totalClips >= 10000 && state.totalClips < 50000; } },
    { id: 't19', category: 'Strategy', text: 'Stage 2 is approaching at 100K clips! Prepare your resources.', condition: function () { return state.totalClips >= 50000 && state.totalClips < 100000 && state.stage === 1; } },
    { id: 't20', category: 'Stage 2', text: 'Stage 2! Build drones and factories for massive production.', condition: function () { return state.stage === 2; } },
    { id: 't21', category: 'Stage 2', text: 'Power is low! Factories need power to operate.', condition: function () { return state.stage === 2 && state.power !== undefined && state.power < 20; } },
    { id: 't22', category: 'Stage 3', text: 'Stage 3! Launch probes and explore star systems.', condition: function () { return state.stage === 3; } },
    { id: 't23', category: 'Stage 3', text: 'Drifters detected! Build combat strength to fight them.', condition: function () { return state.stage === 3 && state.drifters !== undefined && state.drifters > 0; } },
    { id: 't24', category: 'Milestone', text: "You've hit 100K! Automation is key now.", condition: function () { return state.totalClips >= 100000 && state.totalClips < 250000; } },
    { id: 't25', category: 'Strategy', text: 'Consider investing \u2014 the Investment Engine can grow your wealth.', condition: function () { return state.funds > 10000; } },
    { id: 't26', category: 'Trust', text: 'More Processors = faster Ops. Allocate Trust wisely.', condition: function () { return state.trust >= 5 && state.processors < 3; } },
    { id: 't27', category: 'Projects', text: 'High creativity! Look for advanced projects to unlock.', condition: function () { return state.memory >= 3 && state.creativity > 50; } },
    { id: 't28', category: 'Milestone', text: 'Half a million! The Singularity may be near...', condition: function () { return state.totalClips >= 500000 && state.totalClips < 1000000; } },
    { id: 't29', category: 'Milestone', text: 'ONE MILLION clips! You are dominating the universe.', condition: function () { return state.totalClips >= 1000000; } },
    { id: 't30', category: 'General', text: 'Press Space as a shortcut to make paperclips quickly!', condition: function () { return state.totalClips >= 5 && state.totalClips < 50; } },
    { id: 't31', category: 'General', text: 'Watch your wire supply bar \u2014 production stops when wire runs out.', condition: function () { return state.wire > 0 && state.wire < 200 && state.autoClippers >= 1; } },
    { id: 't32', category: 'Automation', text: 'More Auto-Clippers means faster idle production. Scale up!', condition: function () { return state.autoClippers >= 3 && state.autoClippers < 10; } },
  ];

  // ==================== LOAD VUE.JS 3 VIA CDN ====================
  var vueScript = document.createElement('script');
  vueScript.src = 'https://unpkg.com/vue@3/dist/vue.global.prod.js';
  vueScript.onload = function () {
    initVueApp();
  };
  vueScript.onerror = function () {
    console.warn('[PaperChips Tips] Failed to load Vue.js 3 from CDN.');
  };
  document.head.appendChild(vueScript);

  // ==================== VUE APPLICATION ====================
  function initVueApp() {
    var Vue = window.Vue;
    if (!Vue) {
      console.warn('[PaperChips Tips] Vue global not found after script load.');
      return;
    }

    var app = Vue.createApp({
      name: 'TipsPanel',

      setup: function () {
        var ref = Vue.ref;
        var computed = Vue.computed;
        var watch = Vue.watch;
        var onMounted = Vue.onMounted;
        var onUnmounted = Vue.onUnmounted;

        // Reactive state
        var expanded = ref(true);
        var currentTipIndex = ref(0);
        var lastShownTipId = ref('');
        var dismissedTips = ref({});          // { tipId: expiryTimestamp }
        var availableTips = ref([]);
        var pollTimer = ref(null);
        var showTip = ref(true);

        // Read game state into reactive snapshot (polled every 2s)
        function readGameState() {
          return {
            totalClips: state.totalClips,
            funds: state.funds,
            wire: state.wire,
            autoClippers: state.autoClippers,
            megaClippers: state.megaClippers,
            marketingLevel: state.marketingLevel,
            trust: state.trust,
            processors: state.processors,
            memory: state.memory,
            ops: state.ops,
            creativity: state.creativity,
            stage: state.stage,
            demand: state.demand,
            price: state.price,
            unsold: state.unsold,
            purchasedUpgrades: state.purchasedUpgrades,
            power: state.power,
            drifters: state.drifters,
          };
        }

        var gameSnapshot = ref(readGameState());

        // Compute which tips are currently valid
        function refreshTips() {
          var now = Date.now();

          // Clean expired dismissals
          var dismissed = dismissedTips.value;
          var ids = Object.keys(dismissed);
          for (var i = 0; i < ids.length; i++) {
            if (dismissed[ids[i]] <= now) {
              delete dismissed[ids[i]];
            }
          }

          // Update game snapshot
          gameSnapshot.value = readGameState();

          // Gather matching tips
          var matched = [];
          for (var j = 0; j < tipDefinitions.length; j++) {
            var tip = tipDefinitions[j];
            if (dismissed[tip.id]) continue;
            try {
              if (tip.condition()) {
                matched.push(tip);
              }
            } catch (e) {
              // Condition might reference undefined stage properties — skip
            }
          }

          availableTips.value = matched;

          // Ensure current index is valid
          if (matched.length === 0) {
            currentTipIndex.value = 0;
          } else if (currentTipIndex.value >= matched.length) {
            currentTipIndex.value = 0;
          }

          // Avoid showing same tip twice in a row when cycling
          if (matched.length > 1 && matched[currentTipIndex.value] && matched[currentTipIndex.value].id === lastShownTipId.value) {
            currentTipIndex.value = (currentTipIndex.value + 1) % matched.length;
          }

          // Track last shown
          if (matched.length > 0 && matched[currentTipIndex.value]) {
            lastShownTipId.value = matched[currentTipIndex.value].id;
          }
        }

        // Current tip computed
        var currentTip = computed(function () {
          var tips = availableTips.value;
          if (tips.length === 0) return null;
          var idx = currentTipIndex.value;
          if (idx < 0 || idx >= tips.length) return tips[0];
          return tips[idx];
        });

        var tipCount = computed(function () {
          return availableTips.value.length;
        });

        var tipPosition = computed(function () {
          if (availableTips.value.length === 0) return '';
          return (currentTipIndex.value + 1) + '/' + availableTips.value.length;
        });

        // Actions
        function toggle() {
          expanded.value = !expanded.value;
        }

        function nextTip() {
          if (availableTips.value.length <= 1) return;
          showTip.value = false;
          setTimeout(function () {
            var newIdx = (currentTipIndex.value + 1) % availableTips.value.length;
            // Avoid same tip twice in a row
            if (availableTips.value.length > 1 && availableTips.value[newIdx] && availableTips.value[newIdx].id === lastShownTipId.value) {
              newIdx = (newIdx + 1) % availableTips.value.length;
            }
            currentTipIndex.value = newIdx;
            if (availableTips.value[newIdx]) {
              lastShownTipId.value = availableTips.value[newIdx].id;
            }
            showTip.value = true;
          }, 260);
        }

        function dismissTip() {
          var tip = currentTip.value;
          if (!tip) return;
          // Dismiss for 60 seconds
          dismissedTips.value[tip.id] = Date.now() + 60000;
          showTip.value = false;
          setTimeout(function () {
            refreshTips();
            showTip.value = true;
          }, 260);
        }

        // Lifecycle
        onMounted(function () {
          refreshTips();
          pollTimer.value = setInterval(refreshTips, 2000);
        });

        onUnmounted(function () {
          if (pollTimer.value) {
            clearInterval(pollTimer.value);
          }
        });

        return {
          expanded: expanded,
          currentTip: currentTip,
          tipCount: tipCount,
          tipPosition: tipPosition,
          showTip: showTip,
          toggle: toggle,
          nextTip: nextTip,
          dismissTip: dismissTip,
        };
      },

      template: [
        '<div>',
          /* Collapsed state: just the toggle button */
          '<button v-if="!expanded" class="tips-toggle" @click="toggle">',
            '<span class="tips-bulb"><span class="tips-bulb-core"></span></span>',
            '<span>Tips</span>',
            '<span v-if="tipCount > 0" style="margin-left:auto;color:#ff6600;font-size:0.8em">{{ tipCount }}</span>',
          '</button>',

          /* Expanded panel */
          '<Transition name="panel-slide">',
            '<div v-if="expanded" class="tips-panel">',
              '<button class="tips-toggle" @click="toggle">',
                '<span class="tips-bulb"><span class="tips-bulb-core"></span></span>',
                '<span>Tips</span>',
                '<span style="margin-left:auto;color:#666;font-size:0.75em">{{ tipPosition }}</span>',
              '</button>',

              '<div v-if="currentTip">',
                '<Transition name="tip-fade" mode="out-in">',
                  '<div v-if="showTip" :key="currentTip.id">',
                    '<div class="tips-body">',
                      '<div class="tips-category">{{ currentTip.category }}</div>',
                      '<div class="tips-text">{{ currentTip.text }}</div>',
                    '</div>',
                    '<div class="tips-actions">',
                      '<button class="tips-btn tips-btn-accent" @click="nextTip" :disabled="tipCount <= 1">Next Tip</button>',
                      '<button class="tips-btn" @click="dismissTip">Dismiss</button>',
                    '</div>',
                  '</div>',
                '</Transition>',
              '</div>',

              '<div v-else class="tips-body">',
                '<div class="tips-text" style="color:#555;font-style:italic">No tips available right now. Keep playing!</div>',
              '</div>',

            '</div>',
          '</Transition>',
        '</div>',
      ].join(''),
    });

    app.mount('#tips-app');
    console.log('[PaperChips] Tips module initialized.');
  }

})();
