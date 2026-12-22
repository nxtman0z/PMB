(() => {
  const GAME_DURATION = 20;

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
  const bubuVideoStage = document.getElementById("bubuVideoStage");
  const videoProgressFill = document.getElementById("videoProgressFill");
  const videoHeartsLayer = document.getElementById("videoHeartsLayer");
  const bearsActorWrap = document.getElementById("bearsActorWrap");
  const videoCaptionBubble = document.getElementById("videoCaptionBubble");
  const resultActions = document.getElementById("resultActions");
  const replaySceneBtn = document.getElementById("replaySceneBtn");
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
  let videoInterval = null;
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

  function playTone(freq, duration, type = "sine", volume = 0.08, delay = 0) {
    const ctx = getSfxCtx();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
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
  }

  const sfx = {
    click: () => playTone(520, 0.09, "triangle", 0.07),
    countdown: () => playTone(660, 0.12, "sine", 0.07),
    go: () => playTone(880, 0.22, "sine", 0.09),
    catchPink: () => playTone(740, 0.11, "sine", 0.08),
    catchRainbow: () => {
      playTone(660, 0.1, "sine", 0.08, 0);
      playTone(880, 0.14, "sine", 0.08, 0.06);
    },
    catchGolden: () => {
      playTone(784, 0.1, "triangle", 0.09, 0);
      playTone(988, 0.12, "triangle", 0.09, 0.06);
      playTone(1318, 0.2, "sine", 0.1, 0.12);
    },
    finish: () => {
      playTone(523, 0.14, "sine", 0.08, 0);
      playTone(659, 0.14, "sine", 0.08, 0.1);
      playTone(784, 0.26, "sine", 0.09, 0.2);
    },
    gift: () => {
      playTone(587, 0.14, "triangle", 0.08, 0);
      playTone(880, 0.24, "sine", 0.09, 0.1);
      playTone(1174, 0.3, "sine", 0.09, 0.22);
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
    clearInterval(videoInterval);
    clearTimeout(toastTimeout);
    chatTimeouts.forEach((t) => clearTimeout(t));
    chatTimeouts = [];
    countdownInterval = null;
    gameTimerInterval = null;
    spawnInterval = null;
    videoInterval = null;
    toastTimeout = null;
  }

  function clearArenaHearts() {
    gameArena.querySelectorAll(".spawn-heart, .float-points").forEach((el) => el.remove());
    funnyToast.setAttribute("hidden", "");
  }

  // ===== Countdown (3 -> 2 -> 1 -> GO! ❤️) =====
  function startCountdown() {
    clearAllTimers();
    clearArenaHearts();
    isPlaying = false;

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
    if (r < 0.09) return { type: "golden", points: 5, emoji: "💛" };
    if (r < 0.23) return { type: "rainbow", points: 3, emoji: "🌈" };
    return { type: "pink", points: 1, emoji: "💖" };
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

    const lifetime = type === "golden" ? 1550 : 2100;
    setTimeout(() => {
      if (btn.parentElement && btn.dataset.caught !== "1") {
        btn.remove();
      }
    }, lifetime);
  }

  function handleHeartCatch(btn, type, points, centerX, topY) {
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

  function showFunnyToast() {
    const msg = funnyMessages[Math.floor(Math.random() * funnyMessages.length)];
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
    bubuVideoStage.setAttribute("hidden", "");
    resultActions.setAttribute("hidden", "");

    const messages = [
      {
        who: "dudu",
        avatar: "🐻",
        name: "Dudu",
        text: `Bubu! Tumne 20 seconds mein ${finalScore} hearts catch kiye! 🥺❤️`,
      },
      {
        who: "bubu",
        avatar: "🐼",
        name: "Bubu (You)",
        text: "Hehe! Dekha meri speed? Ab mera birthday gift do! 😤🎁",
      },
      {
        who: "dudu",
        avatar: "🐻",
        name: "Dudu",
        text: "Tumne jitne bhi hearts collect kiye, woh sab tumhare hain... par ek heart abhi bhi missing hai! 💓",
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
        text: "Woh mera dil hai, jo kab ka tumhara ho chuka hai! 🥹❤️",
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
          const startVideoTimer = setTimeout(() => {
            playBubuDuduAnimatedVideo();
          }, 1100);
          chatTimeouts.push(startVideoTimer);
        }
      }, index * 950);

      chatTimeouts.push(timer);
    });
  }

  function spawnVideoHeart() {
    if (!videoHeartsLayer) return;
    const h = document.createElement("span");
    h.className = "v-heart";
    const icons = ["❤️", "💖", "💕", "✨"];
    h.textContent = icons[Math.floor(Math.random() * icons.length)];
    h.style.left = `${10 + Math.random() * 80}%`;
    videoHeartsLayer.appendChild(h);
    setTimeout(() => h.remove(), 2600);
  }

  function playBubuDuduAnimatedVideo() {
    clearInterval(videoInterval);
    bubuVideoStage.removeAttribute("hidden");
    resultActions.setAttribute("hidden", "");
    videoHeartsLayer.innerHTML = "";
    videoProgressFill.style.width = "0%";

    // Scene 1: Dudu hugs Bubu -> "Happy Birthday Mo Pagili Maa ❤️"
    bearsActorWrap.className = "bears-actor-wrap scene-hug";
    videoCaptionBubble.textContent = "Happy Birthday Mo Pagili Maa ❤️";
    sfx.catchRainbow();

    let elapsed = 0;
    const totalMs = 7000;
    let switchedToPropose = false;

    videoInterval = setInterval(() => {
      elapsed += 250;
      const pct = Math.min(100, (elapsed / totalMs) * 100);
      videoProgressFill.style.width = `${pct}%`;

      if (elapsed % 500 === 0) {
        spawnVideoHeart();
      }

      // Scene 2 at 3.5s: Dudu proposes -> "I Love You Mo Gelhi Maa ❤️"
      if (!switchedToPropose && elapsed >= 3500) {
        switchedToPropose = true;
        bearsActorWrap.className = "bears-actor-wrap scene-propose";
        videoCaptionBubble.textContent = "I Love You Mo Gelhi Maa ❤️";
        videoCaptionBubble.style.animation = "none";
        void videoCaptionBubble.offsetWidth;
        videoCaptionBubble.style.animation = "";
        sfx.gift();
        spawnVideoHeart();
        spawnVideoHeart();
      }

      if (elapsed >= totalMs) {
        clearInterval(videoInterval);
        videoInterval = null;
        resultActions.removeAttribute("hidden");
      }
    }, 250);
  }

  // ===== Button Wiring =====
  startBtn.addEventListener("click", () => {
    sfx.click();
    startCountdown();
  });

  replaySceneBtn.addEventListener("click", () => {
    sfx.click();
    playBubuDuduAnimatedVideo();
  });

  playAgainBtn.addEventListener("click", () => {
    sfx.click();
    startCountdown();
  });
})();
