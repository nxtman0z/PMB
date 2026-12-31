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
  const birthDate = new Date(2005, 0, 3);
  const today = new Date();
  const diffDays = Math.max(0, Math.floor((today - birthDate) / (1000 * 60 * 60 * 24)));
  if (daysCounter) {
    daysCounter.textContent = `${diffDays.toLocaleString()} Days of Magic`;
  }

  // ===== Music Player (User's music/song.mp3 Only) =====
  const musicToggle = document.getElementById("musicToggle");
  const musicLabel = musicToggle.querySelector(".music-label");
  const bgAudio = document.getElementById("bgAudio");
  let isPlaying = false;

  function setPlayingUI(playing) {
    isPlaying = playing;
    musicToggle.classList.toggle("playing", playing);
    musicToggle.setAttribute("aria-pressed", String(playing));
    if (musicLabel) {
      musicLabel.textContent = playing ? "Pause Music" : "Play Music";
    }
  }

  function stopMusic() {
    if (bgAudio) {
      bgAudio.pause();
    }
    setPlayingUI(false);
  }

  function startMusic() {
    if (!bgAudio) return;
    bgAudio.play().then(() => {
      setPlayingUI(true);
    }).catch(() => {
      setPlayingUI(false);
    });
  }

  musicToggle.addEventListener("click", () => {
    if (isPlaying) {
      stopMusic();
    } else {
      startMusic();
    }
  });

  // Auto-play user's song when home page opens (or on first tap if browser blocks autoplay)
  startMusic();

  document.addEventListener("pointerdown", () => {
    if (!isPlaying && bgAudio && bgAudio.paused) {
      startMusic();
    }
  }, { once: true });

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
      vx: burst ? (Math.random() - 0.5) * 6.5 : (Math.random() - 0.5) * 0.4,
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

  function spawnBurst(originX, originY, count = 28) {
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

  // ===== Stage 1 -> Stage 2: Envelope Open -> Blended Photo + Blow Candle =====
  const bubuBg = document.getElementById("bubuBg");
  const gfBg = document.getElementById("gfBg");
  const envelopeStage = document.getElementById("envelopeStage");
  const celebrateStage = document.getElementById("celebrateStage");
  const openEnvelopeBtn = document.getElementById("openEnvelopeBtn");

  openEnvelopeBtn.addEventListener("click", () => {
    if (openEnvelopeBtn.classList.contains("opening")) return;
    openEnvelopeBtn.classList.add("opening");

    const rect = openEnvelopeBtn.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 34);

    setTimeout(() => {
      bubuBg.setAttribute("hidden", "");
      gfBg.removeAttribute("hidden");
      envelopeStage.setAttribute("hidden", "");
      celebrateStage.removeAttribute("hidden");
    }, 680);
  });

  // ===== Blow Your Candle -> Opens surprise/surprise.html =====
  const interactiveCake = document.getElementById("interactiveCake");
  const blowBtn = document.getElementById("blowBtn");
  const cakeStatus = document.getElementById("cakeStatus");
  const candles = document.querySelectorAll(".candle");
  let candlesBlown = false;

  function blowAndOpenSurprise() {
    if (candlesBlown) return;
    candlesBlown = true;

    candles.forEach((candle, idx) => {
      setTimeout(() => {
        candle.classList.add("blown");
      }, idx * 120);
    });

    const rect = interactiveCake.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + 10, 50);

    cakeStatus.textContent = "Wish made! Opening your surprise... ✨💖";
    blowBtn.disabled = true;

    setTimeout(() => {
      window.location.href = "surprise/surprise.html";
    }, 1350);
  }

  interactiveCake.addEventListener("click", blowAndOpenSurprise);
  interactiveCake.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      blowAndOpenSurprise();
    }
  });
  blowBtn.addEventListener("click", blowAndOpenSurprise);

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
    gallery: {
      icon: "🖼️",
      title: "Our Gallery",
      body: `
        <p>Our special Photo Gallery section is coming next!</p>
        <p>Every smile and cute moment of yours belongs in my favorite gallery. 💖</p>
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

  // ===== View Switching & Active/Visited Section Tracking =====
  const homeStageWrapper = document.getElementById("home");
  const catchLoveGameSection = document.getElementById("catchLoveGame");

  function getVisitedNavs() {
    try {
      const arr = JSON.parse(sessionStorage.getItem("visited_navs") || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function markNavVisited(navId) {
    if (!navId) return;
    const visited = getVisitedNavs();
    if (!visited.includes(navId)) {
      visited.push(navId);
      sessionStorage.setItem("visited_navs", JSON.stringify(visited));
    }
  }

  function syncNavUI(activeNav) {
    const visited = getVisitedNavs();
    document.querySelectorAll("[data-nav]").forEach((el) => {
      const id = el.dataset.nav;
      el.classList.toggle("active", id === activeNav);
      el.classList.toggle("visited", visited.includes(id));
    });
  }

  function switchView(viewName) {
    if (!homeStageWrapper || !catchLoveGameSection) return;

    if (viewName === "game") {
      homeStageWrapper.setAttribute("hidden", "");
      catchLoveGameSection.removeAttribute("hidden");
    } else {
      catchLoveGameSection.setAttribute("hidden", "");
      homeStageWrapper.removeAttribute("hidden");
    }

    sessionStorage.setItem("active_nav", viewName);
    markNavVisited(viewName);
    syncNavUI(viewName);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll("[data-nav]").forEach((link) => {
    link.addEventListener("click", (e) => {
      const navId = link.dataset.nav;
      const viewName = link.dataset.view;
      mobileMenu.setAttribute("hidden", "");
      menuToggle.setAttribute("aria-expanded", "false");

      if (viewName) {
        e.preventDefault();
        switchView(viewName);
      } else {
        // External surprise page link: record active & visited before navigating
        sessionStorage.setItem("active_nav", navId);
        markNavVisited(navId);
        syncNavUI(navId);
      }
    });
  });

  // Sync nav state on initial load and when returning via browser Back (bfcache)
  window.addEventListener("pageshow", () => {
    const savedActive = sessionStorage.getItem("active_nav") || "home";
    markNavVisited("home");
    if (savedActive === "game") {
      switchView("game");
    } else {
      if (catchLoveGameSection) catchLoveGameSection.setAttribute("hidden", "");
      if (homeStageWrapper) homeStageWrapper.removeAttribute("hidden");
      syncNavUI(savedActive);
    }
  });

  const brandLink = document.querySelector(".brand");
  if (brandLink) {
    brandLink.addEventListener("click", (e) => {
      e.preventDefault();
      switchView("home");
    });
  }

  window.addEventListener("resize", () => {
    resizeHeroCanvas();
    initHeroParticles();
  });

  resizeHeroCanvas();
  initHeroParticles();
  renderParticles();
})();
