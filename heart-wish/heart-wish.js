(() => {
  const targetCanvas = document.getElementById("heartWishCanvas");
  const section = document.getElementById("heartWishSection");
  const heartSong = document.getElementById("heartSong");

  // Play song on open, unlock on first tap if browser blocks autoplay, and stop on leave/close
  function playHeartSong() {
    if (!heartSong) return;
    heartSong.play().catch(() => {});
  }

  function stopHeartSong(resetTime = false) {
    if (!heartSong) return;
    heartSong.pause();
    if (resetTime) heartSong.currentTime = 0;
  }

  playHeartSong();
  window.addEventListener("pointerdown", () => {
    if (heartSong && heartSong.paused && !document.hidden) {
      playHeartSong();
    }
  }, { once: true });

  window.addEventListener("pagehide", () => stopHeartSong(true));
  window.addEventListener("beforeunload", () => stopHeartSong(true));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopHeartSong(false);
    else playHeartSong();
  });

  if (!targetCanvas || !section) return;

  class Tool {
    static randomNumber(min, max) {
      return Math.floor(Math.random() * (max - min + 1) + min);
    }

    static randomColorHSL(hue, saturation, lightness) {
      return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
    }
  }

  class Angle {
    constructor(a) {
      this.a = a;
      this.rad = (this.a * Math.PI) / 180;
    }

    incDec(num) {
      this.a += num;
      this.rad = (this.a * Math.PI) / 180;
    }
  }

  let mainCanvas;
  let offCanvas;

  class Heart {
    constructor(ctx, x, y, r, i) {
      this.ctx = ctx;
      this.init(x, y, r, i);
    }

    init(x, y, r, i) {
      this.x = x;
      this.xi = x;
      this.y = y;
      this.yi = y;
      this.r = r;
      this.i = (i || 0) * 0.5 + 200;
      this.l = this.i;
      this.c = Tool.randomColorHSL(Tool.randomNumber(-5, 5), 80, 60);
      this.a = new Angle(Tool.randomNumber(0, 360));
      this.v = {
        x: Math.random(),
        y: -Math.random(),
      };
      this.ga = Math.random();
    }

    draw() {
      const ctx = this.ctx;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = this.ga;
      ctx.beginPath();
      ctx.fillStyle = this.c;
      ctx.moveTo(this.x, this.y + this.r);
      ctx.bezierCurveTo(
        this.x - this.r - this.r / 5,
        this.y + this.r / 1.5,
        this.x - this.r,
        this.y - this.r,
        this.x,
        this.y - this.r / 5
      );
      ctx.bezierCurveTo(
        this.x + this.r,
        this.y - this.r,
        this.x + this.r + this.r / 5,
        this.y + this.r / 1.5,
        this.x,
        this.y + this.r
      );
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    updateParams() {
      this.a.incDec(1);
      this.r = Math.abs(Math.sin(this.a.rad)) * 20;
    }

    updatePosition() {
      this.l -= 1;
      if (this.l < 0) {
        this.v.y -= 0.01;
        this.v.x += 0.02;
        this.y += this.v.y;
        this.x += this.v.x;
      }
    }

    wrapPosition() {
      if (this.x > mainCanvas.width * 1.5) {
        this.init(this.xi, this.yi, Tool.randomNumber(6, 12), this.i);
      }
    }

    render() {
      this.wrapPosition();
      this.updateParams();
      this.updatePosition();
      this.draw();
    }

    offRender() {
      this.draw();
    }
  }

  class HeartCanvas {
    constructor(canvasEl) {
      this.canvas = canvasEl || document.createElement("canvas");
      this.ctx = this.canvas.getContext("2d");
      this.resize();
      this.hearts = [];
      this.offHeartNum = 1;
      this.offHearts = [];
      this.data = null;
    }

    onInit() {
      let index = 0;
      for (let i = 0; i < this.height; i += 12) {
        for (let j = 0; j < this.width; j += 12) {
          const oI = (j + i * this.width) * 4 + 3;
          if (this.data[oI] > 0) {
            index++;
            const h = new Heart(
              mainCanvas.ctx,
              j + Tool.randomNumber(-3, 3),
              i + Tool.randomNumber(-3, 3),
              Tool.randomNumber(6, 12),
              index
            );
            mainCanvas.hearts.push(h);
          }
        }
      }
    }

    offInit() {
      for (let i = 0; i < this.offHeartNum; i++) {
        // Position heart slightly lower so "Happy Birthday Princess" stays cleanly above it
        const s = new Heart(this.ctx, this.width / 2, this.height * 0.57, this.heartSize);
        this.offHearts.push(s);
      }
      for (let i = 0; i < this.offHearts.length; i++) {
        this.offHearts[i].offRender();
      }
      this.data = this.ctx.getImageData(0, 0, this.width, this.height).data;
      this.onInit();
    }

    render() {
      this.ctx.clearRect(0, 0, this.width, this.height);
      for (let i = 0; i < this.hearts.length; i++) {
        this.hearts[i].render();
      }
    }

    resize() {
      this.offHearts = [];
      this.hearts = [];
      this.width = this.canvas.width = section.clientWidth || window.innerWidth;
      this.height = this.canvas.height = section.clientHeight || window.innerHeight;
      this.heartSize = Math.min(this.width * 0.48, this.height * 0.34, 310);
    }
  }

  window.addEventListener("load", () => {
    offCanvas = new HeartCanvas(null);
    mainCanvas = new HeartCanvas(targetCanvas);
    offCanvas.offInit();

    function loop() {
      mainCanvas.render();
      requestAnimationFrame(loop);
    }
    loop();

    window.addEventListener("resize", () => {
      mainCanvas.resize();
      offCanvas.resize();
      offCanvas.offInit();
    });
  });
})();
