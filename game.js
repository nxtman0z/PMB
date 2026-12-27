(() => {
  const GAME_DURATION = 30;

  // Screen elements
  const welcomeScreen = document.getElementById("gameWelcomeScreen");
  const countdownScreen = document.getElementById("gameCountdownScreen");
  const playScreen = document.getElementById("gamePlayScreen");
  const resultScreen = document.getElementById("gameResultScreen");

  // Controls & HUD
  const soundToggleBtn = document.getElementById("gameSoundToggle");
  const soundIcon = document.getElementById("gameSoundIcon");
  const soundLabel = document.getElementById("gameSoundLabel");
  const startBtn = document.getElementById("startChallengeBtn");
  const rulesModal = document.getElementById("gameRulesModal");
  const rulesStartBtn = document.getElementById("rulesStartBtn");
  const countdownNumber = document.getElementById("countdownNumber");
  const hudScore = document.getElementById("hudScore");
  const hudScoreBox = document.querySelector(".hud-score");
  const hudTimer = document.getElementById("hudTimer");
  const hudTimerBox = document.getElementById("hudTimerBox");
  const gameArena = document.getElementById("gameArena");
  const funnyToast = document.getElementById("funnyToast");
  const resultScoreEl = document.getElementById("resultScore");
  const resultMessageEl = document.getElementById("resultMessage");
  const bubuChatBox = document.getElementById("bubuChatBox");
  const wishVideoWrap = document.getElementById("wishVideoWrap");
  const wishVideo = document.getElementById("wishVideo");
  const resultActions = document.getElementById("resultActions");
  const watchVideoBtn = document.getElementById("watchVideoBtn");
  const playAgainBtn = document.getElementById("playAgainBtn");

  if (!welcomeScreen || !gameArena) return;

  // Game state
  let score = 0;
  let timeLeft = GAME_DURATION;
  let isPlaying = false;
  let soundEnabled = true;
  let sfxCtx = null;
  let countdownInterval = null;
  let gameTimerInterval = null;
  let spawnInterval = null;
  let toastTimeout = null;
  let chatTimeouts = [];
  let lastToastAt = 0;

  const funnyMessages = [
    "Arey wah! Kitni fast ho baby! 😂",
    "Itna pyaar? Sambhal ke! ❤️",
    "Mera dil bhi collect kar lo! 🥹",
    "Princess mode activated! 👑",
    "Baby, tum toh pro nikli! 😍",
  ];

  // ===== Optional Synthesized Sound Effects (User-Interaction Safe) =====
  function getSfxCtx() {
    if (!soundEnabled) return null;
    try {
      if (!sfxCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return null;
        sfxCtx = new AudioContextClass();
      }
      if (sfxCtx.state === "suspended") {
        sfxCtx.resume().catch(() => {});
      }
      return sfxCtx;
    } catch {
      return null;
    }
  }

  function playTone(freq, duration, type = "sine", volume = 0.3, delay = 0, endFreq = null) {
    const ctx = getSfxCtx();
    if (!ctx) return;

    const trigger = () => {
      try {
        const start = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        if (endFreq) {
          osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
        }
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration + 0.02);
      } catch {
        // Ignore audio errors gracefully
      }
    };

    if (ctx.state === "suspended") {
      ctx.resume().then(trigger).catch(() => {});
    } else {
      trigger();
    }
  }

  const sfx = {
    click: () => playTone(520, 0.11, "triangle", 0.25, 0, 680),
    countdown: () => playTone(660, 0.15, "sine", 0.28),
    go: () => playTone(880, 0.26, "triangle", 0.32, 0, 1175),
    catchPink: () => playTone(620, 0.14, "sine", 0.32, 0, 980),
    catchRainbow: () => {
      playTone(660, 0.12, "sine", 0.3, 0, 880);
      playTone(880, 0.16, "triangle", 0.3, 0.07, 1175);
    },
    catchGolden: () => {
      playTone(784, 0.12, "triangle", 0.34, 0);
      playTone(988, 0.14, "triangle", 0.34, 0.07);
      playTone(1318, 0.22, "sine", 0.36, 0.14);
    },
    finish: () => {
      playTone(523, 0.16, "triangle", 0.3, 0);
      playTone(659, 0.16, "triangle", 0.3, 0.11);
      playTone(784, 0.3, "sine", 0.34, 0.22);
    },
    gift: () => {
      playTone(587, 0.15, "triangle", 0.3, 0);
      playTone(880, 0.22, "triangle", 0.32, 0.11);
      playTone(1174, 0.32, "sine", 0.34, 0.22);
    },
    bomb: () => {
      playTone(220, 0.18, "sawtooth", 0.3, 0, 90);
      playTone(130, 0.26, "sawtooth", 0.28, 0.12, 65);
    },
  };

  soundToggleBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundToggleBtn.setAttribute("aria-pressed", String(soundEnabled));
    soundIcon.textContent = soundEnabled ? "🔊" : "🔇";
    soundLabel.textContent = soundEnabled ? "Sound ON" : "Sound OFF";
    if (soundEnabled) sfx.click();
  });

  // ===== Screen & Timer Management =====
  function showScreen(target) {
    [welcomeScreen, countdownScreen, playScreen, resultScreen].forEach((el) => {
      el.setAttribute("hidden", "");
    });
    target.removeAttribute("hidden");
  }

  function clearAllTimers() {
    clearInterval(countdownInterval);
    clearInterval(gameTimerInterval);
    clearInterval(spawnInterval);
    clearTimeout(toastTimeout);
    chatTimeouts.forEach((t) => clearTimeout(t));
    chatTimeouts = [];
    countdownInterval = null;
    gameTimerInterval = null;
    spawnInterval = null;
    toastTimeout = null;
  }

  function clearArenaHearts() {
    gameArena.querySelectorAll(".spawn-heart, .float-points").forEach((el) => el.remove());
    funnyToast.setAttribute("hidden", "");
  }

  const gameShell = document.querySelector(".game-shell");

  function scrollGameIntoView() {
    if (gameShell) {
      gameShell.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  // ===== Countdown (3 -> 2 -> 1 -> GO! ❤️) =====
  function startCountdown() {
    clearAllTimers();
    clearArenaHearts();
    isPlaying = false;
    scrollGameIntoView();

    showScreen(countdownScreen);
    const steps = ["3...", "2...", "1...", "GO! ❤️"];
    let idx = 0;

    function renderStep() {
      countdownNumber.textContent = steps[idx];
      countdownNumber.style.animation = "none";
      void countdownNumber.offsetWidth;
      countdownNumber.style.animation = "";

      if (idx < 3) {
        sfx.countdown();
      } else {
        sfx.go();
      }
    }

    renderStep();
    countdownInterval = setInterval(() => {
      idx += 1;
      if (idx < steps.length) {
        renderStep();
      } else {
        clearInterval(countdownInterval);
        countdownInterval = null;
        startGameplay();
      }
    }, 850);
  }

  // ===== Main 20-Second Gameplay =====
  function startGameplay() {
    clearAllTimers();
    clearArenaHearts();

    score = 0;
    timeLeft = GAME_DURATION;
    isPlaying = true;
    hudScore.textContent = "0";
    hudTimer.textContent = `${timeLeft}s`;
    hudTimerBox.classList.remove("warning");

    showScreen(playScreen);

    // Initial burst of hearts
    spawnHeart();
    spawnHeart();

    spawnInterval = setInterval(() => {
      if (!isPlaying) return;
      spawnHeart();
    }, 480);

    gameTimerInterval = setInterval(() => {
      timeLeft -= 1;
      hudTimer.textContent = `${Math.max(0, timeLeft)}s`;

      if (timeLeft <= 5 && timeLeft > 0) {
        hudTimerBox.classList.add("warning");
      }

      if (timeLeft <= 0) {
        endGameplay();
      }
    }, 1000);
  }

  function pickHeartType() {
    const r = Math.random();
    if (r < 0.14) return { type: "bomb", points: 0, emoji: "💣" };
    if (r < 0.23) return { type: "golden", points: 5, emoji: "🩷" };
    if (r < 0.36) return { type: "rainbow", points: 3, emoji: "💙" };
    return { type: "pink", points: 1, emoji: "❤️" };
  }

  function spawnHeart() {
    const arenaW = gameArena.clientWidth;
    const arenaH = gameArena.clientHeight;
    if (arenaW < 80 || arenaH < 80) return;

    const { type, points, emoji } = pickHeartType();
    const size = window.innerWidth <= 600
      ? Math.floor(48 + Math.random() * 16)
      : Math.floor(46 + Math.random() * 20);

    const pad = 12;
    const maxX = Math.max(pad, arenaW - size - pad);
    const maxY = Math.max(pad, arenaH - size - pad);
    const x = pad + Math.random() * (maxX - pad);
    const y = pad + Math.random() * (maxY - pad);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `spawn-heart ${type}`;
    btn.style.width = `${size}px`;
    btn.style.height = `${size}px`;
    btn.style.fontSize = `${Math.round(size * 0.72)}px`;
    btn.style.left = `${x}px`;
    btn.style.top = `${y}px`;
    btn.setAttribute("aria-label", `${type} heart worth ${points} points`);
    btn.textContent = emoji;

    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (!isPlaying || btn.dataset.caught === "1") return;
      btn.dataset.caught = "1";
      handleHeartCatch(btn, type, points, x + size / 2, y);
    });

    gameArena.appendChild(btn);

    const lifetime = type === "golden" ? 1550 : type === "bomb" ? 2300 : 2100;
    setTimeout(() => {
      if (btn.parentElement && btn.dataset.caught !== "1") {
        btn.remove();
      }
    }, lifetime);
  }

  function handleHeartCatch(btn, type, points, centerX, topY) {
    if (type === "bomb") {
      score = 0;
      hudScore.textContent = "0";
      sfx.bomb();
      btn.classList.add("caught");
      setTimeout(() => btn.remove(), 260);

      gameArena.classList.remove("bomb-flash");
      void gameArena.offsetWidth;
      gameArena.classList.add("bomb-flash");

      const pop = document.createElement("span");
      pop.className = "float-points";
      pop.textContent = "BOOM! 0";
      pop.style.left = `${centerX}px`;
      pop.style.top = `${Math.max(16, topY)}px`;
      gameArena.appendChild(pop);
      setTimeout(() => pop.remove(), 750);

      showFunnyToast("Boom! 💣 Score reset to 0! Sambhal ke baby! 😂");
      return;
    }

    score += points;
    hudScore.textContent = String(score);
    hudScoreBox.classList.remove("score-bump");
    void hudScoreBox.offsetWidth;
    hudScoreBox.classList.add("score-bump");

    if (type === "golden") sfx.catchGolden();
    else if (type === "rainbow") sfx.catchRainbow();
    else sfx.catchPink();

    btn.classList.add("caught");
    setTimeout(() => btn.remove(), 260);

    // Floating +points indicator
    const pop = document.createElement("span");
    pop.className = `float-points ${type}`;
    pop.textContent = `+${points}`;
    pop.style.left = `${centerX}px`;
    pop.style.top = `${Math.max(16, topY)}px`;
    gameArena.appendChild(pop);
    setTimeout(() => pop.remove(), 750);

    // Occasional funny message
    const now = Date.now();
    if (now - lastToastAt > 2600 && Math.random() < 0.35) {
      lastToastAt = now;
      showFunnyToast();
    }
  }

  function showFunnyToast(customText = null) {
    const msg = customText || funnyMessages[Math.floor(Math.random() * funnyMessages.length)];
    funnyToast.textContent = msg;
    funnyToast.removeAttribute("hidden");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      funnyToast.setAttribute("hidden", "");
    }, 1500);
  }

  // ===== End Gameplay -> Result Screen =====
  function getResultMessage(finalScore) {
    if (finalScore <= 9) return "Arey baby! Hearts se zyada tumne mujhe miss kiya kya? 😂";
    if (finalScore <= 19) return "Not bad princess! Thoda aur practice chahiye! 😘";
    if (finalScore <= 29) return "Wow! Tum toh love-catching expert nikli! ❤️";
    return "OMG! Itna pyaar! Ab mera dil kaise bachayega? 😂❤️";
  }

  function endGameplay() {
    isPlaying = false;
    clearAllTimers();
    clearArenaHearts();
    sfx.finish();

    showScreen(resultScreen);
    resultScoreEl.textContent = String(score);
    resultMessageEl.textContent = getResultMessage(score);

    playBubuDuduConversation(score);
  }

  function playBubuDuduConversation(finalScore) {
    bubuChatBox.innerHTML = "";
    bubuChatBox.removeAttribute("hidden");
    wishVideoWrap.setAttribute("hidden", "");
    if (wishVideo) {
      wishVideo.pause();
      wishVideo.currentTime = 0;
    }
    watchVideoBtn.removeAttribute("hidden");
    resultActions.setAttribute("hidden", "");

    const messages = [
      {
        who: "dudu",
        avatar: "🐻",
        name: "Dudu",
        text: `Bubu ❤️ Tumne 30 seconds mein ${finalScore} hearts catch kiye! 🥺❤️`,
      },
      {
        who: "bubu",
        avatar: "🐼",
        name: "Bubu (You)",
        text: "Hehe Dekha meri speed? Ab mera birthday gift do! 😘🎁",
      },
      {
        who: "dudu",
        avatar: "🐻",
        name: "Dudu",
        text: "Tumne jitne bhi hearts collect kiye, woh sab tumhare hain... par ek heart abhi bhi missing hai 💓",
      },
      {
        who: "bubu",
        avatar: "🐼",
        name: "Bubu (You)",
        text: "Kaunsa heart Dudu? 🤔",
      },
      {
        who: "dudu",
        avatar: "🐻",
        name: "Dudu",
        text: "Woh mera dil hai, jo kab ka tumhara ho chuka hai! Happy Birthday Mo Pagili Maa 🥹❤️",
      },
    ];

    messages.forEach((msg, index) => {
      const timer = setTimeout(() => {
        const row = document.createElement("div");
        row.className = `chat-row ${msg.who}`;
        row.innerHTML = `
          <span class="chat-avatar" aria-hidden="true">${msg.avatar}</span>
          <div class="chat-bubble">
            <span class="chat-name">${msg.name}</span>
            <span>${msg.text}</span>
          </div>
        `;
        bubuChatBox.appendChild(row);
        sfx.catchPink();

        if (index === messages.length - 1) {
          sfx.gift();
          resultActions.removeAttribute("hidden");
        }
      }, index * 950);

      chatTimeouts.push(timer);
    });
  }

  // ===== Button Wiring =====
  function openRulesAndThenStart() {
    sfx.click();
    if (rulesModal) {
      rulesModal.removeAttribute("hidden");
    } else {
      startCountdown();
    }
  }

  function closeRulesAndStart() {
    sfx.click();
    if (rulesModal) {
      rulesModal.setAttribute("hidden", "");
    }
    startCountdown();
  }

  startBtn.addEventListener("click", openRulesAndThenStart);
  if (rulesStartBtn) rulesStartBtn.addEventListener("click", closeRulesAndStart);

  watchVideoBtn.addEventListener("click", () => {
    sfx.click();
    watchVideoBtn.setAttribute("hidden", "");
    wishVideoWrap.removeAttribute("hidden");

    // Pause background song so video audio plays cleanly
    const bgAudio = document.getElementById("bgAudio");
    const musicToggle = document.getElementById("musicToggle");
    if (bgAudio && !bgAudio.paused) {
      bgAudio.pause();
      if (musicToggle) {
        musicToggle.classList.remove("playing");
        musicToggle.setAttribute("aria-pressed", "false");
      }
    }

    if (wishVideo) {
      wishVideo.currentTime = 0;
      wishVideo.play().catch(() => {});
      wishVideoWrap.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });

  playAgainBtn.addEventListener("click", () => {
    sfx.click();
    if (wishVideo) {
      wishVideo.pause();
      wishVideo.currentTime = 0;
    }
    startCountdown();
  });
})();
