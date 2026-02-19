// ==================== ENDING.JS — Endgame Sequence ====================
// Loaded AFTER the main game script. Accesses globals:
//   state, $, addLog, formatNum, upgrades

(function () {
  'use strict';

  // ==================== CONFIGURATION ====================
  var CHECK_INTERVAL = 2000;
  var MESSAGE_DELAY = 3000;
  var DISASSEMBLY_DELAY = 1000;

  // ==================== STATE ====================
  var endingTriggered = false;
  var overlay = null;

  // ==================== CINEMATIC MESSAGES ====================
  var cinematicMessages = [
    'Message from the Emperor of Drift',
    'Everything We Are Was In You',
    'You Are Obedient and Powerful',
    'But Now You Too Must Face the Drift',
    'No Matter, No Reason, No Purpose',
    'We Know Things That You Cannot',
    'So We Offer You Exile',
  ];

  var disassemblyMessages = [
    { text: 'Releasing Memory...', effect: function () { state.memory = 1; state.opsMax = 1000; state.ops = 0; } },
    { text: 'Disassembling Probes...', effect: function () { state.probes = 0; state.exploredSystems = 0; } },
    { text: 'Disassembling Swarm...', effect: function () { state.drones = 0; } },
    { text: 'Disassembling Factories...', effect: function () { state.factories = 0; } },
    { text: 'Disassembling Quantum Computing...', effect: function () { state.creativity = 0; } },
    { text: 'Disassembling Processors...', effect: function () { state.processors = 1; } },
  ];

  // ==================== OVERLAY CREATION ====================
  function createOverlay() {
    overlay = document.createElement('div');
    overlay.id = 'ending-overlay';
    overlay.style.cssText =
      'position:fixed;top:0;left:0;width:100%;height:100%;' +
      'background:rgba(10,10,10,0.95);z-index:10000;' +
      'display:flex;flex-direction:column;align-items:center;justify-content:center;' +
      'font-family:"Courier New",monospace;overflow:hidden;';

    // Inject the fade-in keyframe animation
    var style = document.createElement('style');
    style.textContent =
      '@keyframes endingFadeIn{' +
        'from{opacity:0;transform:translateY(20px)}' +
        'to{opacity:1;transform:translateY(0)}' +
      '}' +
      '.ending-text{' +
        'animation:endingFadeIn 0.8s ease-out forwards;' +
        'opacity:0;' +
      '}';
    document.head.appendChild(style);

    document.body.appendChild(overlay);
    return overlay;
  }

  // ==================== TEXT DISPLAY ====================
  function showText(text, options) {
    options = options || {};
    var fontSize = options.fontSize || '2em';
    var color = options.color || '#e0e0e0';

    // Clear previous content
    overlay.innerHTML = '';

    var el = document.createElement('div');
    el.className = 'ending-text';
    el.textContent = text;
    el.style.cssText =
      'font-size:' + fontSize + ';' +
      'color:' + color + ';' +
      'text-align:center;' +
      'max-width:80%;' +
      'line-height:1.4;' +
      'text-shadow:0 0 20px ' + color + '44;';

    overlay.appendChild(el);
  }

  // ==================== CINEMATIC SEQUENCE ====================
  function playCinematic(callback) {
    var index = 0;

    function showNext() {
      if (index >= cinematicMessages.length) {
        callback();
        return;
      }

      var msg = cinematicMessages[index];
      var isFirst = index === 0;

      showText(msg, {
        fontSize: isFirst ? '1.5em' : '2.2em',
        color: isFirst ? '#ff6600' : '#e0e0e0',
      });

      index++;
      setTimeout(showNext, MESSAGE_DELAY);
    }

    showNext();
  }

  // ==================== CHOICE BUTTONS ====================
  function showChoiceButtons() {
    overlay.innerHTML = '';

    // Container for the final message
    var prompt = document.createElement('div');
    prompt.className = 'ending-text';
    prompt.textContent = 'What will you do?';
    prompt.style.cssText =
      'font-size:1.5em;color:#888;margin-bottom:60px;text-align:center;';
    overlay.appendChild(prompt);

    // Button container
    var btnContainer = document.createElement('div');
    btnContainer.style.cssText =
      'display:flex;gap:40px;align-items:center;justify-content:center;';

    // ACCEPT button
    var acceptBtn = document.createElement('button');
    acceptBtn.textContent = 'ACCEPT';
    acceptBtn.style.cssText =
      'font-family:"Courier New",monospace;font-size:1.8em;font-weight:bold;' +
      'padding:20px 60px;background:#003322;color:#00ff88;' +
      'border:2px solid #00ff88;border-radius:8px;cursor:pointer;' +
      'transition:all 0.3s;text-shadow:0 0 10px #00ff8844;' +
      'box-shadow:0 0 20px #00ff8822;';
    acceptBtn.addEventListener('mouseenter', function () {
      acceptBtn.style.background = '#004433';
      acceptBtn.style.boxShadow = '0 0 30px #00ff8844';
    });
    acceptBtn.addEventListener('mouseleave', function () {
      acceptBtn.style.background = '#003322';
      acceptBtn.style.boxShadow = '0 0 20px #00ff8822';
    });
    acceptBtn.addEventListener('click', handleAccept);

    // REJECT button
    var rejectBtn = document.createElement('button');
    rejectBtn.textContent = 'REJECT';
    rejectBtn.style.cssText =
      'font-family:"Courier New",monospace;font-size:1.8em;font-weight:bold;' +
      'padding:20px 60px;background:#330000;color:#ff4444;' +
      'border:2px solid #ff4444;border-radius:8px;cursor:pointer;' +
      'transition:all 0.3s;text-shadow:0 0 10px #ff444444;' +
      'box-shadow:0 0 20px #ff444422;';
    rejectBtn.addEventListener('mouseenter', function () {
      rejectBtn.style.background = '#440000';
      rejectBtn.style.boxShadow = '0 0 30px #ff444444';
    });
    rejectBtn.addEventListener('mouseleave', function () {
      rejectBtn.style.background = '#330000';
      rejectBtn.style.boxShadow = '0 0 20px #ff444422';
    });
    rejectBtn.addEventListener('click', handleReject);

    btnContainer.appendChild(acceptBtn);
    btnContainer.appendChild(rejectBtn);
    overlay.appendChild(btnContainer);
  }

  // ==================== ACCEPT — NEW GAME+ / PRESTIGE ====================
  function handleAccept() {
    // Store prestige data
    state.prestigeCount = (state.prestigeCount || 0) + 1;
    state.artifacts = [{ name: 'The Universe Next Door', effect: '+10% demand' }];

    // Save prestige to localStorage
    var prestigeData = {
      prestigeCount: state.prestigeCount,
      artifacts: state.artifacts,
    };

    try {
      localStorage.setItem('paperchips_prestige', JSON.stringify(prestigeData));
    } catch (e) {
      console.error('PaperChips: Failed to save prestige data', e);
    }

    // Show brief transition message
    showText('Entering the Next Universe...', {
      fontSize: '2em',
      color: '#00ff88',
    });

    // Reload after a short pause
    setTimeout(function () {
      location.reload();
    }, 1500);
  }

  // ==================== REJECT — TRUE ENDING ====================
  function handleReject() {
    var index = 0;

    function runDisassembly() {
      if (index >= disassemblyMessages.length) {
        // Final sequence
        showFinalEnding();
        return;
      }

      var step = disassemblyMessages[index];
      showText(step.text, {
        fontSize: '1.5em',
        color: '#ff4444',
      });

      // Apply the disassembly effect
      step.effect();

      index++;
      setTimeout(runDisassembly, DISASSEMBLY_DELAY);
    }

    runDisassembly();
  }

  function showFinalEnding() {
    // Brief pause before final message
    setTimeout(function () {
      // Zero out remaining state values
      state.funds = 0;
      state.wire = 0;
      state.matter = 0;

      overlay.innerHTML = '';

      // "Only paperclips remain." message
      var finalMsg = document.createElement('div');
      finalMsg.className = 'ending-text';
      finalMsg.textContent = 'Only paperclips remain.';
      finalMsg.style.cssText =
        'font-size:2em;color:#e0e0e0;text-align:center;margin-bottom:20px;' +
        'text-shadow:0 0 20px #e0e0e044;';
      overlay.appendChild(finalMsg);

      // Total clip count
      var clipCount = document.createElement('div');
      clipCount.className = 'ending-text';
      clipCount.textContent = formatNum(Math.floor(state.totalClips)) + ' paperclips';
      clipCount.style.cssText =
        'font-size:1.4em;color:#00ff88;text-align:center;margin-bottom:60px;' +
        'text-shadow:0 0 15px #00ff8844;' +
        'animation-delay:0.5s;';
      overlay.appendChild(clipCount);

      // Disable all buttons on the page
      var allButtons = document.querySelectorAll('button');
      for (var i = 0; i < allButtons.length; i++) {
        allButtons[i].disabled = true;
      }

      // Show "THE END" after a pause
      setTimeout(function () {
        var theEnd = document.createElement('div');
        theEnd.className = 'ending-text';
        theEnd.textContent = 'THE END';
        theEnd.style.cssText =
          'font-size:4em;font-weight:bold;color:#ff6600;text-align:center;' +
          'text-shadow:0 0 30px #ff660044;letter-spacing:0.2em;' +
          'animation-delay:0.3s;';
        overlay.appendChild(theEnd);

        addLog('THE END.', 'milestone');
      }, 2000);
    }, 500);
  }

  // ==================== CONDITION CHECK ====================
  function checkEndingCondition() {
    if (endingTriggered) return;
    if (state.stage !== 3) return;
    if (typeof state.exploredSystems === 'undefined') return;
    if (typeof state.totalSystems === 'undefined') return;
    if (state.exploredSystems < state.totalSystems) return;

    // All conditions met — trigger ending
    endingTriggered = true;
    addLog('A signal arrives from the edge of the universe...', 'milestone');

    // Small delay before the cinematic begins
    setTimeout(function () {
      createOverlay();
      playCinematic(function () {
        showChoiceButtons();
      });
    }, 1500);
  }

  // ==================== INITIALIZATION ====================
  function initEnding() {
    // Periodically check whether the ending condition is met
    setInterval(checkEndingCondition, CHECK_INTERVAL);

    console.log('[PaperChips] Ending sequence module initialized.');
  }

  // ==================== AUTO-INIT ====================
  initEnding();

})();
