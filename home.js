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

  // ===== Music Box Melody (Web Audio API) =====
  const musicToggle = document.getElementById("musicToggle");
  const musicLabel = musicToggle.querySelector(".music-label");
  let audioCtx = null;
  let isPlaying = false;
  let melodyTimer = null;

  // Happy Birthday notes (Hz, duration in beats)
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
    if (!isPlaying) return;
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
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    musicToggle.classList.remove("playing");
    musicToggle.setAttribute("aria-pressed", "false");
    if (musicLabel) musicLabel.textContent = "Play Music";
  }

  musicToggle.addEventListener("click", () => {
    if (isPlaying) {
      stopMusic();
    } else {
      isPlaying = true;
      musicToggle.classList.add("playing");
      musicToggle.setAttribute("aria-pressed", "true");
      if (musicLabel) musicLabel.textContent = "Pause Music";
      scheduleLoop();
    }
  });

  // ===== Interactive Modals =====
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalClose = document.getElementById("modalClose");
  const modalIcon = document.getElementById("modalIcon");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");

  const modalContent = {
    surprise: {
      icon: "🎁",
      title: "Happy Birthday, Pagili Maa!",
      body: `
        <p>You are the brightest part of every single day. Thank you for filling my life with laughter, warmth, and endless love.</p>
        <p>May this year bring you every dream your heart wishes for—and I promise to be right beside you cheering for every single one! 💖</p>
      `,
    },
    letter: {
      icon: "💌",
      title: "A Love Letter For You",
      body: `
        <p>Dearest Pagili Maa,</p>
        <p>From the moment you came into my life, everything turned softer, brighter, and happier. Your smile is my favorite sight in the whole world.</p>
        <p>Happy Birthday, my love. Always yours, forever grateful for you. ♥</p>
      `,
    },
    memories: {
      icon: "📸",
      title: "Our Sweetest Memories",
      body: `
        <p>Every late-night talk, every silly laugh, and every quiet moment together is a memory I treasure deep in my heart.</p>
        <p>Here’s to making a thousand more unforgettable memories together this year! ✨</p>
      `,
    },
    surprises: {
      icon: "🎀",
      title: "Birthday Surprises",
      body: `
        <p>1. Unlimited hugs &amp; forehead kisses (redeemable anytime!)</p>
        <p>2. A special birthday date planned just for you</p>
        <p>3. My heart, today and every day after. 💕</p>
      `,
    },
    wishes: {
      icon: "🎈",
      title: "Sweet Wishes",
      body: `
        <p>May your heart always stay as pure and radiant as it is today. May every step you take lead to joy, peace, and success.</p>
        <p>Happy Birthday once again, my Pagili Maa! 🌸</p>
      `,
    },
  };

  function openModal(key) {
    const data = modalContent[key] || modalContent.surprise;
    modalIcon.textContent = data.icon;
    modalTitle.textContent = data.title;
    modalBody.innerHTML = data.body;
    modalBackdrop.removeAttribute("hidden");
  }

  function closeModal() {
    modalBackdrop.setAttribute("hidden", "");
  }

  document.getElementById("openSurpriseBtn").addEventListener("click", () => {
    openModal("surprise");
  });

  document.querySelectorAll("[data-open]").forEach((btn) => {
    btn.addEventListener("click", () => openModal(btn.dataset.open));
  });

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

  // ===== Mobile Carousel Pagination Dots =====
  const cardsGrid = document.getElementById("cardsGrid");
  const dots = document.querySelectorAll("#carouselDots .dot");

  cardsGrid.addEventListener("scroll", () => {
    const cardWidth = cardsGrid.clientWidth;
    if (!cardWidth) return;
    const index = Math.round(cardsGrid.scrollLeft / cardWidth);
    dots.forEach((dot, i) => dot.classList.toggle("active", i === index));
  });

  dots.forEach((dot, i) => {
    dot.style.cursor = "pointer";
    dot.addEventListener("click", () => {
      cardsGrid.scrollTo({
        left: i * cardsGrid.clientWidth,
        behavior: "smooth",
      });
    });
  });

  // ===== Floating Hearts & Sparkles + Heart Burst Button =====
  const canvas = document.getElementById("heroParticles");
  const ctx = canvas.getContext("2d");
  let particles = [];
  let cw = 0;
  let ch = 0;

  function resizeHeroCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = rect.width;
    ch = rect.height;
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makeParticle(x, y, burst = false) {
    return {
      x: x ?? Math.random() * cw,
      y: y ?? Math.random() * ch,
      size: burst ? 8 + Math.random() * 8 : 4 + Math.random() * 7,
      vx: burst ? (Math.random() - 0.5) * 4.5 : (Math.random() - 0.5) * 0.4,
      vy: burst ? -2 - Math.random() * 3.5 : -(0.35 + Math.random() * 0.65),
      alpha: burst ? 0.95 : 0.35 + Math.random() * 0.45,
      isHeart: burst || Math.random() < 0.5,
      life: burst ? 85 : Infinity,
    };
  }

  function initHeroParticles() {
    const count = Math.min(30, Math.max(14, Math.floor(cw / 42)));
    particles = Array.from({ length: count }, () => makeParticle());
  }

  function drawHeart(x, y, s, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#ff5c9d";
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
      p.x += p.vx;
      p.y += p.vy;
      if (p.life !== Infinity) {
        p.life -= 1;
        p.alpha = Math.max(0, p.life / 85);
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
      } else if (p.y < -20) {
        particles[i] = makeParticle(Math.random() * cw, ch + 15);
      }

      if (p.isHeart) {
        drawHeart(p.x, p.y, p.size, p.alpha);
      } else {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    requestAnimationFrame(renderParticles);
  }

  const heartBurstBtn = document.getElementById("heartBurstBtn");
  heartBurstBtn.addEventListener("click", () => {
    heartBurstBtn.classList.toggle("liked");
    heartBurstBtn.textContent = heartBurstBtn.classList.contains("liked") ? "♥" : "♡";
    const rect = heartBurstBtn.getBoundingClientRect();
    const heroRect = canvas.getBoundingClientRect();
    const originX = rect.left - heroRect.left + rect.width / 2;
    const originY = rect.top - heroRect.top + rect.height / 2;
    for (let i = 0; i < 18; i++) {
      particles.push(makeParticle(originX, originY, true));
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
