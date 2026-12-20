(() => {
  const VALID_ID = "pagilimaa";
  const VALID_PASSWORD = "2203";

  const loginForm = document.getElementById("loginForm");
  const userIdInput = document.getElementById("userId");
  const userPasswordInput = document.getElementById("userPassword");
  const togglePasswordBtn = document.getElementById("togglePassword");
  const errorMessage = document.getElementById("errorMessage");
  const loginCard = document.getElementById("loginCard");

  // Toggle password visibility
  togglePasswordBtn.addEventListener("click", () => {
    const isHidden = userPasswordInput.type === "password";
    userPasswordInput.type = isHidden ? "text" : "password";
    togglePasswordBtn.setAttribute(
      "aria-label",
      isHidden ? "Hide password" : "Show password"
    );
    togglePasswordBtn.textContent = isHidden ? "🙈" : "👁";
  });

  // Clear error when typing
  [userIdInput, userPasswordInput].forEach((input) => {
    input.addEventListener("input", () => {
      if (errorMessage.textContent) {
        errorMessage.textContent = "";
      }
    });
  });

  // Strict login validation
  loginForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const enteredId = userIdInput.value.trim();
    const enteredPassword = userPasswordInput.value;

    if (enteredId === VALID_ID && enteredPassword === VALID_PASSWORD) {
      errorMessage.textContent = "";
      window.location.href = "home.html";
      return;
    }

    errorMessage.textContent = "Wrong ID or Password! Only Pagili Maa can enter.";
    loginCard.classList.remove("shake");
    void loginCard.offsetWidth; // Reflow to restart shake animation
    loginCard.classList.add("shake");
  });

  // ===== Floating Pink Hearts & Sparkles Canvas =====
  const canvas = document.getElementById("particleCanvas");
  const ctx = canvas.getContext("2d");

  let width = 0;
  let height = 0;
  let particles = [];

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createParticle(startAtBottom = false) {
    const isHeart = Math.random() < 0.45;
    return {
      x: Math.random() * width,
      y: startAtBottom ? height + 20 : Math.random() * height,
      size: isHeart ? 7 + Math.random() * 10 : 1.5 + Math.random() * 3,
      speedY: 0.35 + Math.random() * 0.9,
      speedX: (Math.random() - 0.5) * 0.45,
      alpha: 0.25 + Math.random() * 0.55,
      wobblePhase: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.015 + Math.random() * 0.02,
      isHeart,
      hue: 325 + Math.random() * 25,
    };
  }

  function initParticles() {
    const count = Math.min(55, Math.max(24, Math.floor(width / 22)));
    particles = Array.from({ length: count }, () => createParticle(false));
  }

  function drawHeart(x, y, size, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.shadowColor = "rgba(255, 105, 180, 0.7)";
    ctx.shadowBlur = 10;

    ctx.beginPath();
    const topCurveHeight = size * 0.3;
    ctx.moveTo(0, topCurveHeight);
    ctx.bezierCurveTo(0, 0, -size / 2, 0, -size / 2, topCurveHeight);
    ctx.bezierCurveTo(-size / 2, (size + topCurveHeight) / 2, 0, (size + topCurveHeight) / 1.35, 0, size);
    ctx.bezierCurveTo(0, (size + topCurveHeight) / 1.35, size / 2, (size + topCurveHeight) / 2, size / 2, topCurveHeight);
    ctx.bezierCurveTo(size / 2, 0, 0, 0, 0, topCurveHeight);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawSparkle(x, y, size, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.shadowColor = "rgba(255, 192, 220, 0.9)";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function animate() {
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.wobblePhase += p.wobbleSpeed;
      p.y -= p.speedY;
      p.x += p.speedX + Math.sin(p.wobblePhase) * 0.35;

      if (p.y < -30 || p.x < -30 || p.x > width + 30) {
        particles[i] = createParticle(true);
        continue;
      }

      const color = `hsl(${p.hue}, 100%, 78%)`;
      if (p.isHeart) {
        drawHeart(p.x, p.y, p.size, color, p.alpha);
      } else {
        drawSparkle(p.x, p.y, p.size, color, p.alpha);
      }
    }

    requestAnimationFrame(animate);
  }

  window.addEventListener("resize", () => {
    resizeCanvas();
    initParticles();
  });

  resizeCanvas();
  initParticles();
  animate();
})();
