(() => {
  // ===== Mobile Menu Toggle =====
  const menuToggle = document.getElementById("menuToggle");
  const mobileMenu = document.getElementById("mobileMenu");

  menuToggle.addEventListener("click", () => {
    const isHidden = mobileMenu.hasAttribute("hidden");
    if (isHidden) {
      mobileMenu.removeAttribute("hidden");
      menuToggle.setAttribute("aria-expanded", "true");
    } else {
      mobileMenu.setAttribute("hidden", "");
      menuToggle.setAttribute("aria-expanded", "false");
    }
  });

  // ===== Live Days Counter from 03.01.2005 =====
  const daysCounter = document.getElementById("daysCounter");
  const birthDate = new Date(2005, 0, 3); // 03 Jan 2005
  const today = new Date();
  const diffDays = Math.max(0, Math.floor((today - birthDate) / (1000 * 60 * 60 * 24)));
  if (daysCounter) {
    daysCounter.textContent = `${diffDays.toLocaleString()} Days of Magic`;
  }

  // ===== Music Player (Custom assets/song.mp3 with Web Audio Fallback) =====
  const musicToggle = document.getElementById("musicToggle");
  const musicLabel = musicToggle.querySelector(".music-label");
  const bgAudio = document.getElementById("bgAudio");
  let audioCtx = null;
  let isPlaying = false;
  let usingMp3 = false;
  let melodyTimer = null;

  const melody = [
    [261.63, 0.75], [261.63, 0.25], [293.66, 1], [261.63, 1], [349.23, 1], [329.63, 2],
    [261.63, 0.75], [261.63, 0.25], [293.66, 1], [261.63, 1], [392.0, 1], [349.23, 2],
    [261.63, 0.75], [261.63, 0.25], [523.25, 1], [440.0, 1], [349.23, 1], [329.63, 1], [293.66, 2],
    [466.16, 0.75], [466.16, 0.25], [440.0, 1], [349.23, 1], [392.0, 1], [349.23, 2.5],
  ];

  function playNote(freq, startTime, duration) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(0.11, startTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.92);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  function scheduleLoop() {
    if (!isPlaying || usingMp3) return;
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    const beatSec = 0.42;
    let cursor = audioCtx.currentTime + 0.05;
    let totalMs = 0;

    melody.forEach(([freq, beats]) => {
      const dur = beats * beatSec;
      playNote(freq, cursor, dur);
      cursor += dur;
      totalMs += dur * 1000;
    });

    melodyTimer = setTimeout(scheduleLoop, totalMs + 350);
  }

  function stopMusic() {
    isPlaying = false;
    clearTimeout(melodyTimer);
    if (bgAudio) {
      bgAudio.pause();
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    usingMp3 = false;
    musicToggle.classList.remove("playing");
    musicToggle.setAttribute("aria-pressed", "false");
    if (musicLabel) musicLabel.textContent = "Play Music";
  }

  musicToggle.addEventListener("click", () => {
    if (isPlaying) {
      stopMusic();
      return;
    }

    isPlaying = true;
    musicToggle.classList.add("playing");
    musicToggle.setAttribute("aria-pressed", "true");
    if (musicLabel) musicLabel.textContent = "Pause Music";

    if (bgAudio) {
      bgAudio.play().then(() => {
        usingMp3 = true;
      }).catch(() => {
        usingMp3 = false;
        scheduleLoop();
      });
    } else {
      scheduleLoop();
    }
  });

  // ===== Particles, Hearts & Confetti Canvas =====
  const canvas = document.getElementById("heroParticles");
  const ctx = canvas.getContext("2d");
  let particles = [];
  let cw = 0;
  let ch = 0;

  function resizeHeroCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = window.innerWidth;
    ch = window.innerHeight;
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makeParticle(x, y, burst = false) {
    const palette = ["#ff4d94", "#ff85b8", "#ffd1e6", "#ffb703", "#ffffff"];
    return {
      x: x ?? Math.random() * cw,
      y: y ?? Math.random() * ch,
      size: burst ? 6 + Math.random() * 7 : 4 + Math.random() * 6,
      vx: burst ? (Math.random() - 0.5) * 6 : (Math.random() - 0.5) * 0.4,
      vy: burst ? -2.5 - Math.random() * 4.5 : -(0.3 + Math.random() * 0.6),
      gravity: burst ? 0.08 : 0,
      alpha: burst ? 1 : 0.35 + Math.random() * 0.45,
      isHeart: Math.random() < 0.6,
      color: palette[Math.floor(Math.random() * palette.length)],
      life: burst ? 95 : Infinity,
    };
  }

  function initHeroParticles() {
    const count = Math.min(28, Math.max(14, Math.floor(cw / 42)));
    particles = Array.from({ length: count }, () => makeParticle());
  }

  function spawnBurst(originX, originY, count = 26) {
    for (let i = 0; i < count; i++) {
      particles.push(makeParticle(originX, originY, true));
    }
  }

  function drawHeart(x, y, s, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    const t = s * 0.3;
    ctx.moveTo(0, t);
    ctx.bezierCurveTo(0, 0, -s / 2, 0, -s / 2, t);
    ctx.bezierCurveTo(-s / 2, (s + t) / 2, 0, (s + t) / 1.35, 0, s);
    ctx.bezierCurveTo(0, (s + t) / 1.35, s / 2, (s + t) / 2, s / 2, t);
    ctx.bezierCurveTo(s / 2, 0, 0, 0, 0, t);
    ctx.fill();
    ctx.restore();
  }

  function renderParticles() {
    ctx.clearRect(0, 0, cw, ch);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += p.gravity;
      p.x += p.vx;
      p.y += p.vy;

      if (p.life !== Infinity) {
        p.life -= 1;
        p.alpha = Math.max(0, p.life / 95);
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
      } else if (p.y < -20) {
        particles[i] = makeParticle(Math.random() * cw, ch + 15);
      }

      if (p.isHeart) {
        drawHeart(p.x, p.y, p.size, p.color, p.alpha);
      } else {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    requestAnimationFrame(renderParticles);
  }

  // ===== Stage 1 -> Stage 2: 3D Envelope Open =====
  const envelopeStage = document.getElementById("envelopeStage");
  const cardStage = document.getElementById("cardStage");
  const openEnvelopeBtn = document.getElementById("openEnvelopeBtn");

  openEnvelopeBtn.addEventListener("click", () => {
    if (openEnvelopeBtn.classList.contains("opening")) return;
    openEnvelopeBtn.classList.add("opening");

    const rect = openEnvelopeBtn.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 32);

    setTimeout(() => {
      envelopeStage.setAttribute("hidden", "");
      cardStage.removeAttribute("hidden");
    }, 680);
  });

  // ===== Interactive Candle Blow (Idea 1) =====
  const interactiveCake = document.getElementById("interactiveCake");
  const blowBtn = document.getElementById("blowBtn");
  const cakeStatus = document.getElementById("cakeStatus");
  const openSurpriseBtn = document.getElementById("openSurpriseBtn");
  const candles = document.querySelectorAll(".candle");
  let candlesBlown = false;

  function blowOutCandles() {
    if (candlesBlown) return;
    candlesBlown = true;

    candles.forEach((candle, idx) => {
      setTimeout(() => {
        candle.classList.add("blown");
      }, idx * 140);
    });

    const rect = interactiveCake.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + 10, 45);

    cakeStatus.textContent = "Wish made! May all your dreams come true, Pagili Maa! ✨💖";
    blowBtn.textContent = "Wish Granted ✨";
    blowBtn.disabled = true;
    openSurpriseBtn.classList.add("celebrate-pulse");
  }

  interactiveCake.addEventListener("click", blowOutCandles);
  interactiveCake.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      blowOutCandles();
    }
  });
  blowBtn.addEventListener("click", blowOutCandles);

  // ===== Open Your Surprise (navigates to untouched surprise/surprise.html) =====
  openSurpriseBtn.addEventListener("click", () => {
    window.location.href = "surprise/surprise.html";
  });

  // ===== Heart Burst Button =====
  const heartBurstBtn = document.getElementById("heartBurstBtn");
  heartBurstBtn.addEventListener("click", () => {
    heartBurstBtn.classList.toggle("liked");
    heartBurstBtn.textContent = heartBurstBtn.classList.contains("liked") ? "♥" : "♡";
    const rect = heartBurstBtn.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 20);
  });

  // ===== Interactive Modal for Navbar Links =====
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalClose = document.getElementById("modalClose");
  const modalIcon = document.getElementById("modalIcon");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");

  const modalContent = {
    letter: {
      icon: "💌",
      title: "About You, Pagili Maa",
      body: `
        <p>Since 03.01.2005, the world has been blessed with the sweetest soul.</p>
        <p>Your smile, your innocence, and the way you care make every single day brighter for me. ♥</p>
      `,
    },
    memories: {
      icon: "📸",
      title: "Our Memories",
      body: `
        <p>Our special Memories &amp; Gallery section is coming next!</p>
        <p>Every laugh and moment with you is already saved in my heart forever. ✨</p>
      `,
    },
    surprises: {
      icon: "🎁",
      title: "Birthday Surprises",
      body: `
        <p>Blow out your birthday candles on the card and tap <strong>Open Your Surprise</strong> for your special fireworks &amp; message! 💖</p>
      `,
    },
    wishes: {
      icon: "🎈",
      title: "Sweet Wishes",
      body: `
        <p>Happy Birthday, my Cutie Princess! May this year bring you endless happiness, love, and success.</p>
        <p>Always yours! 🌸</p>
      `,
    },
  };

  function openModal(key) {
    const data = modalContent[key] || modalContent.letter;
    modalIcon.textContent = data.icon;
    modalTitle.textContent = data.title;
    modalBody.innerHTML = data.body;
    modalBackdrop.removeAttribute("hidden");
  }

  function closeModal() {
    modalBackdrop.setAttribute("hidden", "");
  }

  document.querySelectorAll("[data-modal]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      mobileMenu.setAttribute("hidden", "");
      menuToggle.setAttribute("aria-expanded", "false");
      openModal(link.dataset.modal);
    });
  });

  modalClose.addEventListener("click", closeModal);
  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modalBackdrop.hasAttribute("hidden")) {
      closeModal();
    }
  });

  window.addEventListener("resize", () => {
    resizeHeroCanvas();
    initHeroParticles();
  });

  resizeHeroCanvas();
  initHeroParticles();
  renderParticles();
})();
