(() => {
  "use strict";

  const MESSAGE = "A little magic is being prepared just for you...";
  const TARGET_URL = "../home.html";

  const loadingScene = document.getElementById("loadingScene");
  const heartEmblem = document.getElementById("heartEmblem");
  const romanticMessage = document.getElementById("romanticMessage");
  const progressWrap = document.getElementById("progressWrap");
  const progressFill = document.getElementById("progressFill");
  const progressPct = document.getElementById("progressPct");
  const bloomVeil = document.getElementById("bloomVeil");
  const canvas = document.getElementById("magicCanvas");
  const ctx = canvas.getContext("2d");

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ===== Canvas: Stars, Glowing Particles & Floating Hearts =====
  let width = 0;
  let height = 0;
  let stars = [];
  let floaters = [];

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initParticles() {
    const starCount = Math.min(90, Math.max(40, Math.floor(width / 14)));
    stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.6 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 1.4 + Math.random() * 2,
    }));

    const floaterCount = Math.min(34, Math.max(18, Math.floor(width / 32)));
    floaters = Array.from({ length: floaterCount }, () => makeFloater(false));
  }

  function makeFloater(fromBottom) {
    const isHeart = Math.random() < 0.42;
    const colors = ["#ff9ec7", "#ff6da8", "#d8a8ff", "#ffe2f1"];
    return {
      x: Math.random() * width,
      y: fromBottom ? height + 20 : Math.random() * height,
      size: isHeart ? 6 + Math.random() * 7 : 1.5 + Math.random() * 2.5,
      vy: 0.3 + Math.random() * 0.65,
      vx: (Math.random() - 0.5) * 0.35,
      alpha: 0.25 + Math.random() * 0.5,
      isHeart,
      color: colors[Math.floor(Math.random() * colors.length)],
    };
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

  let canvasStart = performance.now();
  function renderLoop(now) {
    const elapsed = (now - canvasStart) / 1000;
    const globalFade = Math.min(1, elapsed / 1.0); // 0-1s gradual fade in

    ctx.clearRect(0, 0, width, height);

    // Twinkling stars
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = reducedMotion ? 0.7 : 0.35 + 0.65 * Math.sin(elapsed * s.speed + s.phase);
      ctx.globalAlpha = globalFade * tw;
      ctx.fillStyle = "#fff5fb";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating hearts & glowing particles
    for (let i = 0; i < floaters.length; i++) {
      const f = floaters[i];
      if (!reducedMotion) {
        f.y -= f.vy;
        f.x += f.vx;
        if (f.y < -20) {
          floaters[i] = makeFloater(true);
          continue;
        }
      }
      if (f.isHeart) {
        drawHeart(f.x, f.y, f.size, f.color, f.alpha * globalFade);
      } else {
        ctx.save();
        ctx.globalAlpha = f.alpha * globalFade;
        ctx.fillStyle = f.color;
        ctx.shadowColor = f.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.globalAlpha = 1;
    if (!reducedMotion) requestAnimationFrame(renderLoop);
  }

  // ===== Letter-by-Letter Message Reveal (2-4s) =====
  function buildMessageSpans() {
    romanticMessage.innerHTML = "";
    Array.from(MESSAGE).forEach((ch, idx) => {
      if (ch === " ") {
        romanticMessage.appendChild(document.createTextNode(" "));
        return;
      }
      const span = document.createElement("span");
      span.className = "msg-char";
      span.textContent = ch;
      span.style.animationDelay = `${idx * 34}ms`;
      romanticMessage.appendChild(span);
    });
  }

  // ===== Smooth Progress Bar (4-5s: 0% -> 100%) =====
  function animateProgress(durationMs) {
    const start = performance.now();
    function step(now) {
      const raw = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - raw, 2.2);
      const pct = Math.round(eased * 100);
      progressFill.style.width = `${pct}%`;
      progressPct.textContent = `${pct}%`;
      if (raw < 1) {
        requestAnimationFrame(step);
      }
    }
    requestAnimationFrame(step);
  }

  // ===== Run 5.8s Cinematic Timeline =====
  function startTimeline() {
    if (reducedMotion) {
      heartEmblem.classList.add("visible");
      romanticMessage.textContent = MESSAGE;
      progressWrap.classList.add("visible");
      progressFill.style.width = "100%";
      progressPct.textContent = "100%";
      setTimeout(() => window.location.replace(TARGET_URL), 1800);
      return;
    }

    // 1.0s: Central Heart appears
    setTimeout(() => {
      heartEmblem.classList.add("visible");
    }, 950);

    // 2.0s: Letter-by-letter romantic message
    setTimeout(() => {
      buildMessageSpans();
    }, 1950);

    // 4.0s: Progress bar 0% -> 100%
    setTimeout(() => {
      progressWrap.classList.add("visible");
      animateProgress(1050);
    }, 3950);

    // 5.15s: Central heart expands into glowing light bloom + fade out
    setTimeout(() => {
      bloomVeil.classList.add("expand");
      loadingScene.classList.add("fade-out");
    }, 5150);

    // 5.85s: Navigate to main birthday homepage
    setTimeout(() => {
      window.location.replace(TARGET_URL);
    }, 5850);
  }

  window.addEventListener("resize", () => {
    resizeCanvas();
    initParticles();
  });

  resizeCanvas();
  initParticles();
  requestAnimationFrame(renderLoop);
  startTimeline();
})();
