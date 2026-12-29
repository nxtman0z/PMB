(() => {
  "use strict";

  // =========================================================
  // 1. DOM, URL PARAMS, AND STATE
  // =========================================================
  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d");
  const welcomeEl = document.getElementById("welcome");
  const welcomeNameInput = document.getElementById("welcomeName");
  const welcomeChooseBtn = document.getElementById("welcomeChoose");

  const params = new URLSearchParams(window.location.search);
  const urlPhoto = params.get("photo");
  const urlName = params.get("name");

  let currentName = urlName !== null
    ? urlName.slice(0, 24)
    : (localStorage.getItem("drone_show_name") ?? "Pagili Maa");

  let W = 0;
  let H = 0;
  let DPR = 1;
  let horizon = 0;
  let skylineCanvas = document.createElement("canvas");
  let skylineCtx = skylineCanvas.getContext("2d");

  let sourceImg = null;
  let drones = [];
  let eyeBlinkDrones = [];
  let pLayout = { left: 0, top: 0, width: 0, height: 0, dotR: 2, faceCenterX: 0, faceBottomY: 0, headTopY: 0, faceOval: null };

  let showTime = 0;
  let lastTs = 0;
  let idleTimer = null;

  // Fireworks state
  let rockets = [];
  let sparks = [];
  let flashes = [];
  let nextRocketTimer = 0.6;

  // Math helpers
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const smootherstep = (x) => {
    const c = clamp(x, 0, 1);
    return c * c * c * (c * (c * 6 - 15) + 10);
  };
  const smoothstep = (x) => {
    const c = clamp(x, 0, 1);
    return c * c * (3 - 2 * c);
  };

  // =========================================================
  // 2. WEB AUDIO API — FIRECRACKER SOUND (ON BY DEFAULT)
  // =========================================================
  const AudioEngine = (() => {
    let ac = null;
    let master = null;
    let comp = null;
    let noiseBuf = null;
    let soundOn = true;

    function initCtx() {
      if (ac) return true;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ac = new AC();
        comp = ac.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 6;
        master = ac.createGain();
        master.gain.value = 0.7;
        comp.connect(master);
        master.connect(ac.destination);

        // 2-second white-noise buffer
        const len = ac.sampleRate * 2;
        noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        return true;
      } catch {
        return false;
      }
    }

    function resumeIfWanted() {
      if (!soundOn || !initCtx()) return;
      if (ac.state === "suspended") {
        ac.resume().then(() => {
          // Play 1-sample silent buffer to unlock iOS/Android Web Audio
          try {
            const b = ac.createBuffer(1, 1, 22050);
            const s = ac.createBufferSource();
            s.buffer = b;
            s.connect(ac.destination);
            s.start(0);
          } catch {}
        }).catch(() => {});
      }
    }

    function makePanner(normX) {
      const pan = ac.createStereoPanner();
      pan.pan.value = clamp(normX * 2 - 1, -0.9, 0.9);
      pan.connect(comp);
      return pan;
    }

    function playLaunch(normX, dur) {
      if (!soundOn || !ac) return;
      if (ac.state === "suspended") { ac.resume().catch(() => {}); return; }
      const now = ac.currentTime;
      const pan = makePanner(normX);

      // 55% get a sine whistle sliding 700-1000 Hz -> 1800-2700 Hz
      if (Math.random() < 0.55) {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = "sine";
        const f0 = 700 + Math.random() * 300;
        const f1 = 1800 + Math.random() * 900;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f1, now + dur);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.035, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
        osc.connect(g);
        g.connect(pan);
        osc.start(now);
        osc.stop(now + dur + 0.03);
      }

      // Band-pass noise hiss 2.5 -> 5 kHz
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2500, now);
      bp.frequency.exponentialRampToValueAtTime(5000, now + dur);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.05, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(pan);
      src.start(now);
      src.stop(now + dur);
    }

    function playBurst(normX, distFactor, isWillow) {
      if (!soundOn || !ac) return;
      if (ac.state === "suspended") { ac.resume().catch(() => {}); return; }
      const delay = 0.04 + distFactor * 0.18;
      const vol = 1 - distFactor * 0.55;
      const now = ac.currentTime + delay;
      const pan = makePanner(normX);

      // Sine thump 95 -> 38 Hz over 0.45 s
      const thump = ac.createOscillator();
      const tg = ac.createGain();
      thump.type = "sine";
      thump.frequency.setValueAtTime(95, now);
      thump.frequency.exponentialRampToValueAtTime(38, now + 0.45);
      tg.gain.setValueAtTime(0.45 * vol, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      thump.connect(tg);
      tg.connect(pan);
      thump.start(now);
      thump.stop(now + 0.48);

      // Low-pass noise rumble 1200 -> 160 Hz over 1.2-2 s
      const rumbleDur = 1.2 + Math.random() * 0.8;
      const rSrc = ac.createBufferSource();
      rSrc.buffer = noiseBuf;
      const lp = ac.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1200, now);
      lp.frequency.exponentialRampToValueAtTime(160, now + rumbleDur);
      const rg = ac.createGain();
      rg.gain.setValueAtTime(0.32 * vol, now);
      rg.gain.exponentialRampToValueAtTime(0.001, now + rumbleDur);
      rSrc.connect(lp);
      lp.connect(rg);
      rg.connect(pan);
      rSrc.start(now);
      rSrc.stop(now + rumbleDur);

      // 0.12 s high-pass noise crack
      const cSrc = ac.createBufferSource();
      cSrc.buffer = noiseBuf;
      const hp = ac.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1800;
      const cg = ac.createGain();
      cg.gain.setValueAtTime(0.36 * vol, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      cSrc.connect(hp);
      hp.connect(cg);
      cg.connect(pan);
      cSrc.start(now);
      cSrc.stop(now + 0.13);

      // Crackle pops
      if (isWillow || Math.random() < 0.35) {
        const pops = 26 + Math.floor(Math.random() * 31);
        const startOff = isWillow ? 1.4 : 0.8;
        for (let i = 0; i < pops; i++) {
          const pt = now + startOff + Math.random() * 1.1;
          const pd = 0.012 + Math.random() * 0.02;
          const pSrc = ac.createBufferSource();
          pSrc.buffer = noiseBuf;
          const php = ac.createBiquadFilter();
          php.type = "highpass";
          php.frequency.value = 2600 + Math.random() * 1800;
          const pg = ac.createGain();
          pg.gain.setValueAtTime(0.14 * vol, pt);
          pg.gain.exponentialRampToValueAtTime(0.001, pt + pd);
          pSrc.connect(php);
          php.connect(pg);
          pg.connect(pan);
          pSrc.start(pt, Math.random() * 1.5, pd);
          pSrc.stop(pt + pd + 0.01);
        }
      }
    }

    return { resumeIfWanted, playLaunch, playBurst };
  })();

  // =========================================================
  // 3. CITY SKYLINE (PRE-RENDERED OFFSCREEN)
  // =========================================================
  function buildSkyline() {
    horizon = H * 0.965;
    skylineCanvas.width = W;
    skylineCanvas.height = H;
    const g = skylineCtx;
    g.clearRect(0, 0, W, H);

    // Faint city glow behind buildings (80% H to horizon)
    const glow = g.createLinearGradient(0, H * 0.8, 0, horizon);
    glow.addColorStop(0, "rgba(70, 35, 90, 0)");
    glow.addColorStop(1, "rgba(90, 45, 80, 0.45)");
    g.fillStyle = glow;
    g.fillRect(0, H * 0.8, W, horizon - H * 0.8);

    const wScale = clamp(W / 1100, 0.45, 1);
    let x = 0;
    while (x < W) {
      const bw = (18 + Math.random() * 55) * wScale;
      const r = Math.random();
      const bh = H * (0.03 + r * r * (W > H ? 0.1 : 0.07));
      const by = horizon - bh;

      g.fillStyle = "#030306";
      g.fillRect(x, by, bw + 1, bh + 2);

      // 12% get a 2px antenna
      if (Math.random() < 0.12) {
        const ah = H * 0.025;
        g.fillRect(x + bw * 0.5 - 1, by - ah, 2, ah);
      }

      // Windows on a 6x7 px grid, 6% lit as 2x2 px dots
      for (let wy = by + 5; wy < horizon - 4; wy += 7) {
        for (let wx = x + 4; wx < x + bw - 4; wx += 6) {
          if (Math.random() < 0.06) {
            const gCol = 190 + Math.floor(Math.random() * 50);
            const alpha = 0.25 + Math.random() * 0.35;
            g.fillStyle = `rgba(255, ${gCol}, 120, ${alpha.toFixed(2)})`;
            g.fillRect(wx, wy, 2, 2);
          }
        }
      }
      x += bw;
    }

    // Solid black below horizon
    g.fillStyle = "#000000";
    g.fillRect(0, horizon, W, H - horizon + 2);
  }

  // =========================================================
  // 4. SINGLE-STROKE DRONE FONT (UPPERCASE, MAX 24 CHARS)
  // =========================================================
  const O_ = [[[1,0],[3,0],[4,1],[4,5],[3,6],[1,6],[0,5],[0,1],[1,0]]];
  const P_ = [[[0,6],[0,0],[3,0],[4,1],[4,2],[3,3],[0,3]]];
  const GLYPHS = {
    A: [[[0,6],[2,0],[4,6]], [[0.7,4],[3.3,4]]],
    B: [[[0,6],[0,0],[3,0],[4,1],[4,2],[3,3],[0,3]], [[3,3],[4,4],[4,5],[3,6],[0,6]]],
    C: [[[4,1],[3,0],[1,0],[0,1],[0,5],[1,6],[3,6],[4,5]]],
    D: [[[0,0],[0,6],[2.5,6],[4,4.5],[4,1.5],[2.5,0],[0,0]]],
    E: [[[4,0],[0,0],[0,6],[4,6]], [[0,3],[3,3]]],
    F: [[[4,0],[0,0],[0,6]], [[0,3],[3,3]]],
    G: [[[4,1],[3,0],[1,0],[0,1],[0,5],[1,6],[3,6],[4,5],[4,3.5],[2.5,3.5]]],
    H: [[[0,0],[0,6]], [[4,0],[4,6]], [[0,3],[4,3]]],
    I: [[[1,0],[3,0]], [[2,0],[2,6]], [[1,6],[3,6]]],
    J: [[[4,0],[4,5],[3,6],[1,6],[0,5]]],
    K: [[[0,0],[0,6]], [[4,0],[0,3.5]], [[1.3,2.6],[4,6]]],
    L: [[[0,0],[0,6],[4,6]]],
    M: [[[0,6],[0,0],[2,3],[4,0],[4,6]]],
    N: [[[0,6],[0,0],[4,6],[4,0]]],
    O: O_,
    P: P_,
    Q: [...O_, [[2.5,4.5],[4,6]]],
    R: [...P_, [[2,3],[4,6]]],
    S: [[[4,1],[3,0],[1,0],[0,1],[0,2],[1,3],[3,3],[4,4],[4,5],[3,6],[1,6],[0,5]]],
    T: [[[0,0],[4,0]], [[2,0],[2,6]]],
    U: [[[0,0],[0,5],[1,6],[3,6],[4,5],[4,0]]],
    V: [[[0,0],[2,6],[4,0]]],
    W: [[[0,0],[1,6],[2,3],[3,6],[4,0]]],
    X: [[[0,0],[4,6]], [[4,0],[0,6]]],
    Y: [[[0,0],[2,3],[4,0]], [[2,3],[2,6]]],
    Z: [[[0,0],[4,0],[0,6],[4,6]]],
    0: O_,
    1: [[[1,1],[2,0],[2,6]], [[1,6],[3,6]]],
    2: [[[0,1],[1,0],[3,0],[4,1],[4,2],[0,6],[4,6]]],
    3: [[[0,1],[1,0],[3,0],[4,1],[4,2],[3,3],[1.5,3]], [[3,3],[4,4],[4,5],[3,6],[1,6],[0,5]]],
    4: [[[3,6],[3,0],[0,4],[4,4]]],
    5: [[[4,0],[0,0],[0,3],[3,3],[4,4],[4,5],[3,6],[0,6]]],
    6: [[[4,0.5],[3,0],[1,0],[0,1],[0,5],[1,6],[3,6],[4,5],[4,4],[3,3],[0,3]]],
    7: [[[0,0],[4,0],[1.5,6]]],
    8: [[[1,3],[0,2],[0,1],[1,0],[3,0],[4,1],[4,2],[3,3],[1,3],[0,4],[0,5],[1,6],[3,6],[4,5],[4,4],[3,3]]],
    9: [[[4,3],[1,3],[0,2],[0,1],[1,0],[3,0],[4,1],[4,5],[3,6],[1,6]]],
    "-": [[[1,3],[3,3]]],
    "!": [[[2,0],[2,4.2]], [[2,6],[2,6]]],
    ".": [[[2,6],[2,6]]],
    "♥": [[[2,6],[0,3],[0,1],[1,0],[2,1],[3,0],[4,1],[4,3],[2,6]]],
  };

  function sampleNameDrones(nameStr, centerX, topY, textH) {
    const clean = nameStr.trim().toUpperCase().slice(0, 24);
    if (!clean) return [];
    const chars = Array.from(clean);
    const totalUnitsW = chars.length * 4 + (chars.length - 1) * 1.6;
    let unit = textH / 6;
    if (totalUnitsW * unit > W * 0.82) {
      unit = (W * 0.82) / totalUnitsW;
    }
    const startX = centerX - (totalUnitsW * unit) / 2;
    const pts = [];
    const minDupDist = 0.7 * 0.78 * unit;

    chars.forEach((ch, ci) => {
      const ox = startX + ci * 5.6 * unit;
      const strokes = GLYPHS[ch];
      if (!strokes) return;
      strokes.forEach((poly) => {
        for (let i = 0; i < poly.length; i++) {
          if (i === 0 && poly.length === 1) {
            pts.push([ox + poly[0][0] * unit, topY + poly[0][1] * unit]);
            continue;
          }
          if (i === poly.length - 1) break;
          const [x0, y0] = poly[i];
          const [x1, y1] = poly[i + 1];
          const segLen = Math.hypot(x1 - x0, y1 - y0);
          const steps = Math.max(1, Math.round(segLen / 0.78));
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const px = ox + (x0 + (x1 - x0) * t) * unit;
            const py = topY + (y0 + (y1 - y0) * t) * unit;
            let tooClose = false;
            for (let k = pts.length - 1; k >= Math.max(0, pts.length - 18); k--) {
              if (Math.hypot(pts[k][0] - px, pts[k][1] - py) < minDupDist) {
                tooClose = true;
                break;
              }
            }
            if (!tooClose) pts.push([px, py]);
          }
        }
      });
    });

    return pts.map(([x, y]) => ({
      tx: x,
      ty: y,
      r: 255,
      g: 196,
      b: 140,
      alpha: 0.96,
      isHair: false,
      isEye: false,
      isName: true,
    }));
  }

  // =========================================================
  // 5. PHOTO ANALYSIS & DRONE PLACEMENT
  // =========================================================
  function percentile(arr, p) {
    if (!arr.length) return 0;
    const sorted = Float32Array.from(arr).sort();
    return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  }

  function analyzeRegion(img, cropRect) {
    const AW = 360;
    const srcW = cropRect ? cropRect.w : img.width;
    const srcH = cropRect ? cropRect.h : img.height;
    const sx = cropRect ? cropRect.x : 0;
    const sy = cropRect ? cropRect.y : 0;
    const AH = Math.max(120, Math.round(AW * (srcH / srcW)));

    const c = document.createElement("canvas");
    c.width = AW;
    c.height = AH;
    const g = c.getContext("2d");
    g.drawImage(img, sx, sy, srcW, srcH, 0, 0, AW, AH);
    const px = g.getImageData(0, 0, AW, AH).data;
    const N = AW * AH;

    // a) Background removal: sample top 3 rows + outer 3 cols of upper 62%
    const samples = [];
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < AW; x++) {
        const i = (y * AW + x) * 4;
        if (px[i + 3] >= 128) samples.push([px[i], px[i + 1], px[i + 2]]);
      }
    }
    const upLim = Math.floor(AH * 0.62);
    for (let y = 3; y < upLim; y++) {
      for (let x = 0; x < 3; x++) {
        const i1 = (y * AW + x) * 4;
        const i2 = (y * AW + AW - 1 - x) * 4;
        if (px[i1 + 3] >= 128) samples.push([px[i1], px[i1 + 1], px[i1 + 2]]);
        if (px[i2 + 3] >= 128) samples.push([px[i2], px[i2 + 1], px[i2 + 2]]);
      }
    }

    // k-means (k=4, 10 iterations)
    let clusters = [];
    if (samples.length >= 4) {
      for (let k = 0; k < 4; k++) {
        clusters.push(samples[Math.floor((k / 4) * samples.length)].slice());
      }
      const counts = new Int32Array(4);
      const sums = [[0,0,0],[0,0,0],[0,0,0],[0,0,0]];
      for (let it = 0; it < 10; it++) {
        counts.fill(0);
        for (let k = 0; k < 4; k++) sums[k][0] = sums[k][1] = sums[k][2] = 0;
        for (let s = 0; s < samples.length; s++) {
          const sp = samples[s];
          let best = 0, bestD = 1e9;
          for (let k = 0; k < 4; k++) {
            const d = (sp[0]-clusters[k][0])**2 + (sp[1]-clusters[k][1])**2 + (sp[2]-clusters[k][2])**2;
            if (d < bestD) { bestD = d; best = k; }
          }
          counts[best]++;
          sums[best][0] += sp[0]; sums[best][1] += sp[1]; sums[best][2] += sp[2];
        }
        for (let k = 0; k < 4; k++) {
          if (counts[k] > 0) {
            clusters[k][0] = sums[k][0] / counts[k];
            clusters[k][1] = sums[k][1] / counts[k];
            clusters[k][2] = sums[k][2] / counts[k];
          }
        }
      }
      clusters = clusters.filter((_, k) => counts[k] >= samples.length * 0.1);
    }
    if (!clusters.length) clusters = [[px[0], px[1], px[2]]];

    const bgDist = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const p = i * 4;
      let best = 1e9;
      for (let k = 0; k < clusters.length; k++) {
        const d = Math.hypot(px[p]-clusters[k][0], px[p+1]-clusters[k][1], px[p+2]-clusters[k][2]);
        if (d < best) best = d;
      }
      bgDist[i] = best;
    }

    const sampleDists = [];
    for (let s = 0; s < samples.length; s++) {
      const sp = samples[s];
      let best = 1e9;
      for (let k = 0; k < clusters.length; k++) {
        const d = Math.hypot(sp[0]-clusters[k][0], sp[1]-clusters[k][1], sp[2]-clusters[k][2]);
        if (d < best) best = d;
      }
      sampleDists.push(best);
    }
    const spread = percentile(sampleDists, 0.85);
    const tol = clamp(spread * 1.6 + 16, 24, 72);

    function runFlood(oval) {
      const bg = new Uint8Array(N);
      const q = new Int32Array(N);
      let qh = 0, qt = 0;
      const inOval = (x, y) => ((x - oval.cx) / oval.rx) ** 2 + ((y - oval.cy) / oval.ry) ** 2 <= 1;

      const tryPush = (idx) => {
        if (bg[idx]) return;
        const x = idx % AW, y = (idx / AW) | 0;
        if (inOval(x, y)) return;
        if (px[idx * 4 + 3] < 128 || bgDist[idx] < tol) {
          bg[idx] = 1;
          q[qt++] = idx;
        }
      };

      for (let x = 0; x < AW; x++) { tryPush(x); tryPush((AH - 1) * AW + x); }
      for (let y = 0; y < AH; y++) { tryPush(y * AW); tryPush(y * AW + AW - 1); }

      while (qh < qt) {
        const u = q[qh++];
        const ux = u % AW, uy = (u / AW) | 0;
        if (ux > 0) tryPush(u - 1);
        if (ux < AW - 1) tryPush(u + 1);
        if (uy > 0) tryPush(u - AW);
        if (uy < AH - 1) tryPush(u + AW);
      }

      // Keep largest connected foreground component
      const comp = new Int32Array(N).fill(-1);
      let bestId = -1, bestSize = 0;
      for (let i = 0; i < N; i++) {
        if (bg[i] || px[i * 4 + 3] < 128 || comp[i] !== -1) continue;
        const id = i;
        let sqh = 0, sqt = 0;
        q[sqt++] = i;
        comp[i] = id;
        while (sqh < sqt) {
          const u = q[sqh++];
          const ux = u % AW, uy = (u / AW) | 0;
          const nb = [ux > 0 ? u - 1 : -1, ux < AW - 1 ? u + 1 : -1, uy > 0 ? u - AW : -1, uy < AH - 1 ? u + AW : -1];
          for (let k = 0; k < 4; k++) {
            const v = nb[k];
            if (v >= 0 && !bg[v] && px[v * 4 + 3] >= 128 && comp[v] === -1) {
              comp[v] = id;
              q[sqt++] = v;
            }
          }
        }
        if (sqt > bestSize) { bestSize = sqt; bestId = id; }
      }

      const fg = new Uint8Array(N);
      for (let i = 0; i < N; i++) if (comp[i] === bestId) fg[i] = 1;
      return { fg, count: bestSize };
    }

    let { fg: subj, count: subjCount } = runFlood({ cx: AW * 0.5, cy: AH * 0.42, rx: AW * 0.13, ry: AH * 0.18 });
    let cantSeparate = subjCount < N * 0.05 || subjCount > N * 0.92;

    // b) Face finding in YCbCr
    let chromaSum = 0;
    for (let i = 0; i < N; i++) {
      const p = i * 4;
      chromaSum += Math.max(px[p], px[p+1], px[p+2]) - Math.min(px[p], px[p+1], px[p+2]);
    }
    const isBW = chromaSum / N < 16;

    const skinMask = new Uint8Array(N);
    const skinLum = [];
    for (let i = 0; i < N; i++) {
      if (!cantSeparate && !subj[i]) continue;
      const p = i * 4;
      const r = px[p], g2 = px[p+1], b = px[p+2];
      const Y = 0.299*r + 0.587*g2 + 0.114*b;
      if (isBW) {
        if (((i / AW) | 0) < AH * 0.7) skinLum.push(Y);
      } else {
        const Cb = 128 - 0.1687*r - 0.3313*g2 + 0.5*b;
        const Cr = 128 + 0.5*r - 0.4187*g2 - 0.0813*b;
        if (Y > 30 && Cr > 136 && Cr < 178 && Cb > 80 && Cb < 132 && r > b) {
          skinMask[i] = 1;
          skinLum.push(Y);
        }
      }
    }

    if (isBW) {
      const p62 = percentile(skinLum, 0.62);
      for (let i = 0; i < N; i++) {
        if ((!cantSeparate && !subj[i]) || ((i / AW) | 0) >= AH * 0.7) continue;
        const p = i * 4;
        const Y = 0.299*px[p] + 0.587*px[p+1] + 0.114*px[p+2];
        if (Y > p62) skinMask[i] = 1;
      }
    } else {
      const thresh = 0.55 * percentile(skinLum, 0.9);
      for (let i = 0; i < N; i++) {
        if (!skinMask[i]) continue;
        const p = i * 4;
        const Y = 0.299*px[p] + 0.587*px[p+1] + 0.114*px[p+2];
        if (Y <= thresh) skinMask[i] = 0;
      }
    }

    // Connected blobs
    const minBlob = Math.max(30, Math.floor(N * 0.0004));
    const vis = new Uint8Array(N);
    const bq = new Int32Array(N);
    let bestBlob = null, bestScore = -1;

    for (let i = 0; i < N; i++) {
      if (!skinMask[i] || vis[i]) continue;
      let qh = 0, qt = 0;
      bq[qt++] = i; vis[i] = 1;
      let minX = AW, maxX = 0, minY = AH, maxY = 0, touchesEdge = false;
      const pts = [];
      while (qh < qt) {
        const u = bq[qh++];
        const ux = u % AW, uy = (u / AW) | 0;
        pts.push([ux, uy]);
        if (ux < minX) minX = ux; if (ux > maxX) maxX = ux;
        if (uy < minY) minY = uy; if (uy > maxY) maxY = uy;
        if (ux === 0 || ux === AW - 1 || uy === 0 || uy === AH - 1) touchesEdge = true;
        const nb = [ux > 0 ? u - 1 : -1, ux < AW - 1 ? u + 1 : -1, uy > 0 ? u - AW : -1, uy < AH - 1 ? u + AW : -1];
        for (let k = 0; k < 4; k++) {
          const v = nb[k];
          if (v >= 0 && skinMask[v] && !vis[v]) { vis[v] = 1; bq[qt++] = v; }
        }
      }
      if (qt < minBlob) continue;
      const bw = maxX - minX + 1, bh = maxY - minY + 1;
      const aspect = bh / bw;
      const fill = qt / (bw * bh);
      const shape = (aspect >= 0.7 && aspect <= 3 ? 1 : 0.35) * (fill > 0.4 ? 1 : fill > 0.25 ? 0.6 : 0.3);
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
      const centrality = 1 - Math.abs(cx - AW / 2) / (AW * 0.7);
      const topClose = 1 - (minY / AH) * 0.55;
      const score = Math.sqrt(qt) * shape * (touchesEdge ? 0.12 : 1) * (qt > N * 0.25 ? 0.1 : 1) * Math.max(0.2, centrality) * topClose;
      if (score > bestScore) {
        bestScore = score;
        bestBlob = { pts, minX, maxX, minY, maxY, bw, bh };
      }
    }

    let faceBox = { x: AW * 0.32, y: AH * 0.16, w: AW * 0.36, h: AH * 0.46 };
    if (bestBlob) {
      const topCut = bestBlob.minY + bestBlob.bh * 0.45;
      const rowMin = new Map(), rowMax = new Map();
      let sumX = 0, cnt = 0;
      bestBlob.pts.forEach(([x, y]) => {
        if (y <= topCut) {
          sumX += x; cnt++;
          rowMin.set(y, Math.min(rowMin.get(y) ?? AW, x));
          rowMax.set(y, Math.max(rowMax.get(y) ?? 0, x));
        }
      });
      const widths = [];
      rowMin.forEach((mn, y) => widths.push(rowMax.get(y) - mn + 1));
      const fw = Math.max(24, percentile(widths, 0.7));
      const fh = 1.32 * fw;
      const fcx = cnt ? sumX / cnt : (bestBlob.minX + bestBlob.maxX) / 2;
      faceBox = {
        x: fcx - fw / 2,
        y: Math.max(0, bestBlob.minY - 0.08 * fw),
        w: fw,
        h: fh,
      };
    }

    const faceOval = {
      cx: faceBox.x + faceBox.w / 2,
      cy: faceBox.y + faceBox.h / 2,
      rx: (faceBox.w / 2) * 1.06,
      ry: (faceBox.h / 2) * 1.06,
    };

    // Final flood-fill pass protecting 1.2x face oval
    const finalFlood = runFlood({ cx: faceOval.cx, cy: faceOval.cy, rx: faceOval.rx * 1.2, ry: faceOval.ry * 1.2 });
    subj = finalFlood.fg;
    subjCount = finalFlood.count;
    cantSeparate = subjCount < N * 0.05 || subjCount > N * 0.92;
    if (cantSeparate) {
      subj = new Uint8Array(N);
      for (let y = 0; y < AH; y++) {
        for (let x = 0; x < AW; x++) {
          const dHead = ((x - faceOval.cx) / (faceOval.rx * 1.45)) ** 2 + ((y - faceOval.cy) / (faceOval.ry * 1.35)) ** 2;
          const dShoulders = ((x - faceOval.cx) / (faceOval.rx * 2.4)) ** 2 + ((y - (faceOval.cy + faceOval.ry * 1.5)) / (faceOval.ry * 1.6)) ** 2;
          if (dHead <= 1 || dShoulders <= 1) subj[y * AW + x] = 1;
        }
      }
    }

    return { AW, AH, px, subj, faceBox, faceOval, isBW, srcW, srcH };
  }

  function buildDronesFromImage(img) {
    let res = analyzeRegion(img, null);

    // c) Small person crop & redo once
    if (res.faceBox.h < res.AH * 0.24 && res.faceBox.w < res.AW * 0.26) {
      const scaleX = img.width / res.AW;
      const scaleY = img.height / res.AH;
      const fw = res.faceBox.w * scaleX;
      const fh = res.faceBox.h * scaleY;
      const fx = res.faceBox.x * scaleX;
      const fy = res.faceBox.y * scaleY;
      const cw = Math.min(img.width, fw * 3.6);
      const ch = Math.min(img.height, fh * 3.3);
      const cx = clamp(fx + fw / 2 - cw / 2, 0, img.width - cw);
      const cy = clamp(fy - fh * 0.75, 0, img.height - ch);
      res = analyzeRegion(img, { x: cx, y: cy, w: cw, h: ch });
    }

    const { AW, AH, px, subj, faceBox, faceOval } = res;
    const N = AW * AH;

    // d) Exposure normalization inside subject
    const subjL = [];
    const faceL = [];
    const inFaceOval = (x, y) => ((x - faceOval.cx) / faceOval.rx) ** 2 + ((y - faceOval.cy) / faceOval.ry) ** 2 <= 1;

    for (let i = 0; i < N; i++) {
      if (!subj[i]) continue;
      const p = i * 4;
      const L = (0.299 * px[p] + 0.587 * px[p+1] + 0.114 * px[p+2]) / 255;
      subjL.push(L);
      const x = i % AW, y = (i / AW) | 0;
      if (inFaceOval(x, y)) faceL.push(L);
    }

    const p2 = percentile(subjL, 0.02);
    const p985 = Math.max(p2 + 0.05, percentile(subjL, 0.985));
    const faceP60 = clamp((percentile(faceL, 0.6) - p2) / (p985 - p2), 0.08, 0.95);
    const gamma = Math.log(0.66) / Math.log(faceP60);

    const normRGB = new Float32Array(N * 3);
    const normLum = new Float32Array(N);

    for (let i = 0; i < N; i++) {
      const p = i * 4;
      const oldL = Math.max(0.004, (0.299 * px[p] + 0.587 * px[p+1] + 0.114 * px[p+2]) / 255);
      const stretched = clamp((oldL - p2) / (p985 - p2), 0, 1);
      const newL = Math.pow(stretched, gamma);
      const ratio = newL / oldL;
      normLum[i] = newL;
      normRGB[i * 3] = clamp(px[p] * ratio, 0, 255);
      normRGB[i * 3 + 1] = clamp(px[p+1] * ratio, 0, 255);
      normRGB[i * 3 + 2] = clamp(px[p+2] * ratio, 0, 255);
    }

    // e) Skin map from centre half of face oval
    let fr = 0, fg = 0, fb = 0, fl = 0, fc = 0;
    for (let y = 0; y < AH; y++) {
      for (let x = 0; x < AW; x++) {
        if (((x - faceOval.cx) / (faceOval.rx * 0.5)) ** 2 + ((y - faceOval.cy) / (faceOval.ry * 0.5)) ** 2 <= 1) {
          const idx = y * AW + x;
          if (!subj[idx]) continue;
          fr += normRGB[idx * 3]; fg += normRGB[idx * 3 + 1]; fb += normRGB[idx * 3 + 2];
          fl += normLum[idx]; fc++;
        }
      }
    }
    const faceAvg = fc ? [fr / fc, fg / fc, fb / fc] : [210, 165, 145];
    const FACE_L = Math.max(0.3, fc ? fl / fc : 0.6);

    const isSkin = new Uint8Array(N);
    const bust = new Uint8Array(N);
    let skinArea = 0;

    // f) Bust shape
    for (let y = 0; y < AH; y++) {
      for (let x = 0; x < AW; x++) {
        const idx = y * AW + x;
        if (!subj[idx]) continue;
        const dx = (x - faceOval.cx) / (AW / 2);
        if (y >= AH * 0.985 - AH * 0.06 * dx * dx) continue;
        bust[idx] = 1;
        const dist = Math.hypot(normRGB[idx*3]-faceAvg[0], normRGB[idx*3+1]-faceAvg[1], normRGB[idx*3+2]-faceAvg[2]);
        if (dist < 62 && normLum[idx] > 0.6 * FACE_L) isSkin[idx] = 1;
        if (inFaceOval(x, y) || isSkin[idx]) skinArea++;
      }
    }

    // 3. LAYOUT
    const textH = currentName.trim() ? Math.min(H * 0.06, W * 0.1) : 0;
    const gap = currentName.trim() ? H * 0.02 : 0;
    const room = horizon - H * (W > H ? 0.14 : 0.11);
    const scale = Math.min((W * 0.9) / AW, (room - textH - gap) / AH);
    const pW = AW * scale;
    const pH = AH * scale;
    const spare = room - pH - gap - textH;
    const pTop = Math.max(H * 0.025, W > H ? spare - H * 0.04 : spare * 0.45);
    const pLeft = (W - pW) / 2;

    // 4. THE DRONES
    const sp = Math.max(5, Math.sqrt((skinArea * scale * scale) / (2400 * 0.62 * clamp(pW / 900, 0.6, 1))));
    const rad = Math.max(1, Math.round((sp / scale) * 0.4));
    const dotR = Math.max(1.4, sp * 0.2);

    pLayout = {
      left: pLeft,
      top: pTop,
      width: pW,
      height: pH,
      dotR,
      faceCenterX: pLeft + faceOval.cx * scale,
      faceBottomY: pTop + (faceBox.y + faceBox.h) * scale,
      headTopY: pTop + Math.max(0, faceBox.y - faceBox.h * 0.35) * scale,
      faceOval: {
        cx: pLeft + faceOval.cx * scale,
        cy: pTop + faceOval.cy * scale,
        rx: faceOval.rx * scale,
        ry: faceOval.ry * scale,
      },
    };

    // Integral image for 17x17 local average brightness
    const integ = new Float64Array((AW + 1) * (AH + 1));
    for (let y = 0; y < AH; y++) {
      let rowSum = 0;
      for (let x = 0; x < AW; x++) {
        rowSum += normLum[y * AW + x];
        integ[(y + 1) * (AW + 1) + (x + 1)] = integ[y * (AW + 1) + (x + 1)] + rowSum;
      }
    }
    function localAvg17(cx, cy) {
      const x0 = Math.max(0, cx - 8), x1 = Math.min(AW - 1, cx + 8);
      const y0 = Math.max(0, cy - 8), y1 = Math.min(AH - 1, cy + 8);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum = integ[(y1+1)*(AW+1)+(x1+1)] - integ[y0*(AW+1)+(x1+1)] - integ[(y1+1)*(AW+1)+x0] + integ[y0*(AW+1)+x0];
      return sum / area;
    }

    function isLipColor(r, g2, b) {
      const mx = Math.max(r, g2, b), mn = Math.min(r, g2, b);
      if (mx === mn) return false;
      const sat = (mx - mn) / mx;
      if (sat <= 0.3) return false;
      let hue = 0;
      if (mx === r) hue = ((g2 - b) / (mx - mn)) * 60;
      else if (mx === g2) hue = (2 + (b - r) / (mx - mn)) * 60;
      else hue = (4 + (r - g2) / (mx - mn)) * 60;
      if (hue < 0) hue += 360;
      return hue < 15 || hue > 335;
    }

    function samplePatch(ax, ay) {
      let sr = 0, sg = 0, sb = 0, sl = 0, cnt = 0, darkCnt = 0, skinCnt = 0, eyeDark = 0, eyeWhite = 0;
      for (let dy = -rad; dy <= rad; dy++) {
        const py = ay + dy;
        if (py < 0 || py >= AH) continue;
        for (let dx = -rad; dx <= rad; dx++) {
          const px2 = ax + dx;
          if (px2 < 0 || px2 >= AW) continue;
          const idx = py * AW + px2;
          if (!bust[idx]) continue;
          const r = normRGB[idx*3], g2 = normRGB[idx*3+1], b = normRGB[idx*3+2], L = normLum[idx];
          sr += r; sg += g2; sb += b; sl += L; cnt++;
          if (L < FACE_L * 0.38) { darkCnt++; eyeDark++; }
          if (L > FACE_L * 0.85) eyeWhite++;
          if (isSkin[idx]) skinCnt++;
        }
      }
      if (!cnt) return null;
      return {
        r: sr / cnt, g: sg / cnt, b: sb / cnt, L: sl / cnt,
        darkFrac: darkCnt / cnt, skinFrac: skinCnt / cnt,
        hasEyePair: eyeDark > 0 && eyeWhite > 0,
      };
    }

    function tintColor(r, g2, b, L, isLine) {
      let cr = r * 1.35 + 30, cg = g2 * 1.35 + 20, cb = b * 1.35 + 25;
      const mean = (cr + cg + cb) / 3;
      cr = Math.max(0, mean + (cr - mean) * 1.45);
      cg = Math.max(0, mean + (cg - mean) * 1.45);
      cb = Math.max(0, mean + (cb - mean) * 1.45);
      const mx = Math.max(1, cr, cg, cb);
      cr = (cr / mx) * 255; cg = (cg / mx) * 255; cb = (cb / mx) * 255;
      if (isLine) {
        return [cr * 0.62 + 255 * 0.3, cg * 0.62 + 255 * 0.3, cb * 0.62 + 255 * 0.3];
      }
      const v = Math.min(1, 0.5 + 0.7 * Math.pow(L, 0.9));
      return [cr * v, cg * v, cb * v];
    }

    // Spatial hash for fast min-distance check
    const cellSize = sp;
    const grid = new Map();
    const placed = [];
    eyeBlinkDrones = [];

    function canPlace(sx, sy, minDist) {
      const gx = Math.floor(sx / cellSize), gy = Math.floor(sy / cellSize);
      const minD2 = minDist * minDist;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const arr = grid.get(`${gx + dx},${gy + dy}`);
          if (!arr) continue;
          for (let i = 0; i < arr.length; i++) {
            const p = placed[arr[i]];
            if ((p.tx - sx) ** 2 + (p.ty - sy) ** 2 < minD2) return false;
          }
        }
      }
      return true;
    }

    function addDrone(sx, sy, r, g2, b, ay, isHair, isEye) {
      const fade = 0.12 + 0.88 * smoothstep((AH * 0.985 - ay) / (AH * 0.2));
      const idx = placed.length;
      const gx = Math.floor(sx / cellSize), gy = Math.floor(sy / cellSize);
      const key = `${gx},${gy}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(idx);
      placed.push({ tx: sx, ty: sy, r: r | 0, g: g2 | 0, b: b | 0, alpha: fade, isHair, isEye, isName: false, hiddenLid: false });
    }

    // 1) Silhouette along real edge against background
    for (let y = 1; y < AH - 1; y++) {
      for (let x = 1; x < AW - 1; x++) {
        const idx = y * AW + x;
        if (!bust[idx]) continue;
        const edgeBg = !subj[idx-1] || !subj[idx+1] || !subj[idx-AW] || !subj[idx+AW];
        if (!edgeBg) continue;
        const sx = pLeft + x * scale, sy = pTop + y * scale;
        if (!canPlace(sx, sy, 0.92 * sp)) continue;
        // Sample 2.2*rad inside the edge
        let nx = (!subj[idx-1] ? 1 : 0) - (!subj[idx+1] ? 1 : 0);
        let ny = (!subj[idx-AW] ? 1 : 0) - (!subj[idx+AW] ? 1 : 0);
        const nl = Math.hypot(nx, ny) || 1;
        const ix = clamp(Math.round(x + (nx / nl) * 2.2 * rad), 0, AW - 1);
        const iy = clamp(Math.round(y + (ny / nl) * 2.2 * rad), 0, AH - 1);
        const patch = samplePatch(ix, iy);
        if (!patch) continue;
        const [cr, cg, cb] = tintColor(patch.r, patch.g, patch.b, patch.L, !isSkin[iy * AW + ix]);
        addDrone(sx, sy, cr, cg, cb, y, !inFaceOval(x, y) && !isSkin[idx] && patch.L < FACE_L * 0.6, false);
      }
    }

    // 2) Skin FILL (hex grid)
    const rowStep = sp * 0.866;
    let rowIdx = 0;
    for (let sy = pTop; sy < pTop + pH; sy += rowStep, rowIdx++) {
      const xShift = (rowIdx % 2) * (sp / 2);
      for (let sx = pLeft + xShift; sx < pLeft + pW; sx += sp) {
        const ax = Math.floor((sx - pLeft) / scale);
        const ay = Math.floor((sy - pTop) / scale);
        if (ax < 0 || ax >= AW || ay < 0 || ay >= AH) continue;
        const idx = ay * AW + ax;
        if (!bust[idx]) continue;
        const patch = samplePatch(ax, ay);
        if (!patch) continue;
        const inFace = inFaceOval(ax, ay);
        if (!inFace && patch.skinFrac <= 0.5) continue;

        const inEyeBand = inFace && ay >= faceBox.y + faceBox.h * 0.12 && ay <= faceBox.y + faceBox.h * 0.5;
        if (inFace) {
          const isGap = (patch.darkFrac > 0.3) ||
            (patch.L < localAvg17(ax, ay) * 0.8 && !isLipColor(patch.r, patch.g, patch.b)) ||
            (patch.L < FACE_L * 0.6);
          if (isGap) {
            if (inEyeBand) {
              const [sr, sg, sb] = tintColor(faceAvg[0], faceAvg[1], faceAvg[2], FACE_L, false);
              eyeBlinkDrones.push({ tx: sx, ty: sy, r: sr | 0, g: sg | 0, b: sb | 0, alpha: 0, isHair: false, isEye: true, isName: false, hiddenLid: true });
            }
            continue;
          }
        }
        if (!canPlace(sx, sy, 0.62 * sp)) continue;
        const [cr, cg, cb] = tintColor(patch.r, patch.g, patch.b, patch.L, false);
        addDrone(sx, sy, cr, cg, cb, ay, false, inEyeBand && patch.hasEyePair);
      }
    }

    // 3) Hair and clothes as LINES (3x3 blurred gradient, top 38%)
    const blurL = new Float32Array(N);
    for (let y = 1; y < AH - 1; y++) {
      for (let x = 1; x < AW - 1; x++) {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += normLum[(y+dy)*AW + (x+dx)];
        blurL[y * AW + x] = s / 9;
      }
    }
    const candidates = [];
    for (let y = 2; y < AH - 2; y++) {
      for (let x = 2; x < AW - 2; x++) {
        const idx = y * AW + x;
        if (!bust[idx] || isSkin[idx]) continue;
        const gx = blurL[idx + 1] - blurL[idx - 1];
        const gy = blurL[idx + AW] - blurL[idx - AW];
        candidates.push({ x, y, g: Math.hypot(gx, gy) });
      }
    }
    candidates.sort((a, b) => b.g - a.g);
    const keepN = Math.floor(candidates.length * 0.38);
    for (let i = 0; i < keepN; i++) {
      const cnd = candidates[i];
      const sx = pLeft + cnd.x * scale, sy = pTop + cnd.y * scale;
      if (!canPlace(sx, sy, 0.98 * sp)) continue;
      const patch = samplePatch(cnd.x, cnd.y);
      if (!patch) continue;
      const [cr, cg, cb] = tintColor(patch.r, patch.g, patch.b, patch.L, true);
      addDrone(sx, sy, cr, cg, cb, cnd.y, patch.L < FACE_L * 0.6 && !inFaceOval(cnd.x, cnd.y), false);
    }

    // Add single-stroke name drones underneath
    const nameDrones = sampleNameDrones(currentName, W / 2, pTop + pH + gap, textH);
    const allVisible = placed.concat(nameDrones);
    const allDrones = allVisible.concat(eyeBlinkDrones);

    // 5. GLOBE & LAUNCH ASSIGNMENT
    const totalN = allDrones.length;
    const blockH = pH + gap + textH;
    const globeCenter = { x: W / 2, y: pTop + blockH * 0.47 };
    const globeR = 0.4 * Math.min(W, blockH);

    // Fibonacci sphere points sorted top-to-bottom
    const spherePts = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < totalN; i++) {
      const y = 1 - (i / Math.max(1, totalN - 1)) * 2;
      const rr = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = golden * i;
      spherePts.push({ x: Math.cos(theta) * rr, y, z: Math.sin(theta) * rr });
    }

    // Banded y-sort + x-sort pairing
    const bands = Math.max(1, Math.round(Math.sqrt(totalN) / 1.4));
    const idxByY = allDrones.map((_, i) => i).sort((a, b) => allDrones[a].ty - allDrones[b].ty);
    const sphereByY = spherePts.slice().sort((a, b) => a.y - b.y);
    const bandSize = Math.ceil(totalN / bands);
    for (let b = 0; b < bands; b++) {
      const s0 = b * bandSize, s1 = Math.min(totalN, s0 + bandSize);
      const dBand = idxByY.slice(s0, s1).sort((a, b2) => allDrones[a].tx - allDrones[b2].tx);
      const sBand = sphereByY.slice(s0, s1).sort((a, b2) => a.x - b2.x);
      for (let k = 0; k < dBand.length; k++) {
        allDrones[dBand[k]].sp = sBand[k];
      }
    }

    // Launch spots behind skyline (sorted left-to-right, 10 rows)
    const idxByX = allDrones.map((_, i) => i).sort((a, b) => allDrones[a].tx - allDrones[b].tx);
    const cols = Math.max(1, Math.ceil(totalN / 10));
    idxByX.forEach((di, rank) => {
      const col = Math.floor(rank / 10);
      const row = rank % 10;
      const d = allDrones[di];
      d.lx = W * 0.06 + (col / Math.max(1, cols - 1)) * W * 0.88;
      d.ly = H * 0.975 + row * H * 0.0016;
      d.stagger = Math.random() * 0.22;
      d.globeCenter = globeCenter;
      d.globeR = globeR;
      d.skinAvg = tintColor(faceAvg[0], faceAvg[1], faceAvg[2], FACE_L, false);
    });

    drones = allDrones;
  }

  // =========================================================
  // 6. FIREWORKS
  // =========================================================
  const FW_PALETTE = [[0,30],[45,55],[120,160],[190,210],[280,320],[330,350]];

  function avoidPortrait(x, y) {
    const pad = Math.min(W, H) * 0.1;
    return x >= pLayout.left - pad && x <= pLayout.left + pLayout.width + pad &&
           y >= pLayout.top - pad && y <= pLayout.top + pLayout.height + pad;
  }

  function launchRocket() {
    let tx = W * (0.04 + Math.random() * 0.92);
    let ty = horizon * (0.08 + Math.random() * 0.72);
    for (let tries = 0; tries < 30; tries++) {
      if (!avoidPortrait(tx, ty)) break;
      tx = W * (0.04 + Math.random() * 0.92);
      ty = horizon * (0.08 + Math.random() * 0.72);
    }
    const sx = tx + (Math.random() - 0.5) * W * 0.08;
    const sy = horizon;
    const dur = 0.9 + Math.random() * 0.6;
    rockets.push({ sx, sy, tx, ty, x: sx, y: sy, px: sx, py: sy, t: 0, dur });
    AudioEngine.playLaunch(tx / W, dur);
  }

  function spawnBurst(bx, by, silent = false) {
    const count = 110 + Math.floor(Math.random() * 81);
    const speedBase = Math.min(W, H) * (0.2 + Math.random() * 0.12);
    const isRing = Math.random() < 0.3;
    const isWillow = !isRing && Math.random() < 0.18;
    const hueRange = FW_PALETTE[Math.floor(Math.random() * FW_PALETTE.length)];
    const hue = hueRange[0] + Math.random() * (hueRange[1] - hueRange[0]);
    const color = isWillow ? "rgb(255,200,120)" : `hsl(${hue | 0},100%,64%)`;

    for (let i = 0; i < count; i++) {
      const a = isRing ? (i / count) * Math.PI * 2 : Math.random() * Math.PI * 2;
      const spd = isRing ? speedBase : speedBase * (0.25 + Math.random() * 0.85);
      const maxLife = isWillow ? 2.6 + Math.random() : 1.3 + Math.random() * 0.9;
      sparks.push({
        x: bx, y: by,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        life: 0, maxLife,
        drag: isWillow ? 1.6 : 1.1,
        color,
      });
    }
    flashes.push({ x: bx, y: by, t: 0, dur: 0.6, r: 0.32 * Math.min(W, H) });
    if (!silent) {
      const distF = clamp(Math.hypot(bx - W / 2, by - H / 2) / Math.hypot(W / 2, H / 2), 0, 1);
      AudioEngine.playBurst(bx / W, distF, isWillow);
    }
  }

  function updateAndDrawFireworks(dt, targetCtx, skipLaunch) {
    if (!skipLaunch) {
      nextRocketTimer -= dt;
      if (nextRocketTimer <= 0) {
        launchRocket();
        if (showTime >= 6 && showTime <= 20 && Math.random() < 0.3) launchRocket();
        nextRocketTimer = (showTime >= 6 && showTime <= 20)
          ? 0.3 + Math.random() * 0.5
          : 0.9 + Math.random() * 1.3;
      }
    }

    targetCtx.save();
    targetCtx.globalCompositeOperation = "lighter";

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.t += dt;
      const k = clamp(r.t / r.dur, 0, 1);
      const e = 1 - Math.pow(1 - k, 2.2);
      r.px = r.x; r.py = r.y;
      r.x = r.sx + (r.tx - r.sx) * e;
      r.y = r.sy + (r.ty - r.sy) * e;
      targetCtx.strokeStyle = "rgba(255,220,180,0.8)";
      targetCtx.lineWidth = 2;
      targetCtx.beginPath();
      targetCtx.moveTo(r.px, r.py);
      targetCtx.lineTo(r.x, r.y);
      targetCtx.stroke();
      if (k >= 1) {
        spawnBurst(r.tx, r.ty);
        rockets.splice(i, 1);
      }
    }

    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      f.t += dt;
      if (f.t >= f.dur) { flashes.splice(i, 1); continue; }
      const a = 0.22 * (1 - f.t / f.dur);
      const rg = targetCtx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
      rg.addColorStop(0, `rgba(255,230,200,${a})`);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      targetCtx.fillStyle = rg;
      targetCtx.beginPath();
      targetCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      targetCtx.fill();
    }

    const grav = H * 0.09;
    targetCtx.lineCap = "round";
    targetCtx.lineWidth = 1.8;
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) { sparks.splice(i, 1); continue; }
      const damp = Math.exp(-s.drag * dt);
      s.vx *= damp;
      s.vy = s.vy * damp + grav * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const frac = s.life / s.maxLife;
      let alpha = Math.pow(1 - frac, 1.5);
      if (frac > 0.6) alpha *= 0.6 + 0.4 * Math.sin(40 * s.life);
      targetCtx.globalAlpha = alpha;
      targetCtx.strokeStyle = s.color;
      targetCtx.beginPath();
      targetCtx.moveTo(s.x - s.vx * 0.07, s.y - s.vy * 0.07);
      targetCtx.lineTo(s.x, s.y);
      targetCtx.stroke();
    }

    targetCtx.restore();
  }

  // =========================================================
  // 7. RENDERING THE SHOW AT ANY TIME t
  // =========================================================
  function renderDronesAt(t, targetCtx, forceEyesOpen = false) {
    const rot = 2 * Math.PI * (smootherstep((t - 1.5) / 6.5) + smootherstep((t - 19.6) / 6.5));
    const cosR = Math.cos(rot), sinR = Math.sin(rot);

    // Blink schedule
    let blinkAmt = 0;
    if (!forceEyesOpen) {
      const modT = t % 15.5;
      const blinkTimes = [1.2, 5.1, 5.45, 9.6, 13.4];
      for (let i = 0; i < blinkTimes.length; i++) {
        const dtB = modT - blinkTimes[i];
        if (dtB >= 0 && dtB <= 0.26) {
          blinkAmt = Math.pow(Math.sin(Math.PI * (dtB / 0.26)), 0.7);
          break;
        }
      }
    }

    const breathScale = 1 + 0.007 * Math.sin((2 * Math.PI * t) / 4.8);
    const breathLift = -0.003 * pLayout.height * (0.5 + 0.5 * Math.sin((2 * Math.PI * t) / 4.8));
    const R = pLayout.dotR;

    for (let i = 0; i < drones.length; i++) {
      const d = drones[i];
      const q = (t0, t1) => smootherstep(clamp(((t - t0) / (t1 - t0) - d.stagger) / (1 - d.stagger), 0, 1));

      // Globe position
      const rx = d.sp.x * cosR - d.sp.z * sinR;
      const rz = d.sp.x * sinR + d.sp.z * cosR;
      const persp = 1 / (1.6 - rz * 0.5);
      const gx = d.globeCenter.x + rx * d.globeR * persp * 1.25;
      const gy = d.globeCenter.y + d.sp.y * d.globeR * persp * 1.25;
      const gBright = 0.35 + 0.65 * ((rz + 1) / 2);

      // Alive portrait target
      let px = d.tx, py = d.ty;
      if (!d.isName) {
        px = pLayout.faceCenterX + (px - pLayout.faceCenterX) * breathScale;
        py = pLayout.faceBottomY + (py - pLayout.faceBottomY) * breathScale + breathLift;
        if (d.isHair && pLayout.faceOval) {
          const headFrac = clamp((d.ty - pLayout.headTopY) / Math.max(1, pLayout.height * 0.8), 0, 1);
          const distO = Math.sqrt(((d.tx - pLayout.faceOval.cx) / pLayout.faceOval.rx) ** 2 + ((d.ty - pLayout.faceOval.cy) / pLayout.faceOval.ry) ** 2);
          const w = headFrac * smoothstep((distO - 0.95) / 0.45);
          const side = d.tx >= pLayout.faceCenterX ? 1 : -1;
          px += w * (3.4 * Math.sin(1.1 * t - d.ty * 0.011) + Math.sin(2.3 * t + d.ty * 0.03)) + w * side * 1.1 * Math.sin(0.55 * t - d.ty * 0.0055);
          py += w * 0.6 * Math.sin(1.1 * t - d.ty * 0.011 + 1.3);
        }
      }

      let x = d.lx, y = d.ly, alpha = 1;
      if (t < 1.2) {
        alpha = 0.5 * smootherstep(clamp((t - d.stagger * 2.5) / 0.5, 0, 1));
      } else if (t < 4) {
        const k = q(1.2, 4);
        x = d.lx + (gx - d.lx) * k;
        y = d.ly + (gy - d.ly) * k;
        alpha = 0.5 * (1 - k) + gBright * k;
      } else if (t < 4.8) {
        x = gx; y = gy; alpha = gBright;
      } else if (t < 8.3) {
        const k = q(4.8, 8.3);
        x = gx + (px - gx) * k;
        y = gy + (py - gy) * k;
        alpha = gBright * (1 - k) + d.alpha * k;
      } else if (t < 19.3) {
        x = px; y = py; alpha = d.alpha;
      } else if (t < 22.8) {
        const k = q(19.3, 22.8);
        x = px + (gx - px) * k;
        y = py + (gy - py) * k;
        alpha = d.alpha * (1 - k) + gBright * k;
      } else if (t < 26.2) {
        const k = q(22.8, 26.2);
        x = gx + (d.lx - gx) * k;
        y = gy + (d.ly - gy) * k;
        alpha = gBright * (1 - k) + 0.5 * k;
      } else {
        x = d.lx; y = d.ly;
        alpha = 0.5 * (1 - smootherstep(clamp((t - 26) / 1, 0, 1)));
      }

      if (d.hiddenLid) {
        if (t < 8.3 || t > 19.3 || blinkAmt <= 0.01) continue;
        alpha = blinkAmt * 0.92;
      }
      if (alpha <= 0.01) continue;

      let r = d.r, g2 = d.g, b = d.b;
      if (d.isEye && blinkAmt > 0 && t >= 8.3 && t <= 19.3) {
        r = r * (1 - blinkAmt) + d.skinAvg[0] * blinkAmt;
        g2 = g2 * (1 - blinkAmt) + d.skinAvg[1] * blinkAmt;
        b = b * (1 - blinkAmt) + d.skinAvg[2] * blinkAmt;
      }

      targetCtx.globalAlpha = alpha;
      targetCtx.fillStyle = `rgb(${r | 0},${g2 | 0},${b | 0})`;
      targetCtx.beginPath();
      targetCtx.arc(x, y, R, 0, Math.PI * 2);
      targetCtx.fill();

      // Centre highlight 70% toward white
      const wr = (r * 0.3 + 255 * 0.7) | 0;
      const wg = (g2 * 0.3 + 255 * 0.7) | 0;
      const wb = (b * 0.3 + 255 * 0.7) | 0;
      targetCtx.fillStyle = `rgb(${wr},${wg},${wb})`;
      targetCtx.beginPath();
      targetCtx.arc(x, y, R * 0.58, 0, Math.PI * 2);
      targetCtx.fill();
    }
    targetCtx.globalAlpha = 1;
  }

  function paintSky(targetCtx) {
    const sky = targetCtx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#010207");
    sky.addColorStop(1, "#0a0b1a");
    targetCtx.fillStyle = sky;
    targetCtx.fillRect(0, 0, W, H);
  }

  // =========================================================
  // 8. ANIMATION LOOP, CONTROLS & SAVE PNG
  // =========================================================
  function tick(ts) {
    const dt = Math.min(0.05, (ts - (lastTs || ts)) / 1000);
    lastTs = ts;

    paintSky(ctx);
    updateAndDrawFireworks(dt, ctx, false);

    if (sourceImg && drones.length) {
      showTime = (showTime + dt) % 27;
      renderDronesAt(showTime, ctx, false);
    }

    ctx.drawImage(skylineCanvas, 0, 0);
    requestAnimationFrame(tick);
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buildSkyline();
    if (sourceImg) buildDronesFromImage(sourceImg);
  }

  function onUserActivity() {
    AudioEngine.resumeIfWanted();
  }

  canvas.addEventListener("pointerdown", () => {
    onUserActivity();
    if (sourceImg && showTime < 4.8) showTime = 4.8;
  });

  window.addEventListener("pointerdown", onUserActivity, { capture: true });
  window.addEventListener("touchstart", onUserActivity, { capture: true, passive: true });
  window.addEventListener("click", onUserActivity, { capture: true });
  window.addEventListener("keydown", onUserActivity, { capture: true });

  if (welcomeChooseBtn) {
    welcomeChooseBtn.addEventListener("click", () => {
      if (welcomeNameInput.value.trim()) {
        currentName = welcomeNameInput.value.trim().slice(0, 24);
        localStorage.setItem("drone_show_name", currentName);
      }
    });
  }

  function loadImageSrc(src) {
    const im = new Image();
    im.onload = () => {
      sourceImg = im;
      welcomeEl.setAttribute("hidden", "");
      buildDronesFromImage(im);
      showTime = 0;
    };
    im.src = src;
  }

  window.addEventListener("resize", resize);

  // Boot
  resize();
  AudioEngine.resumeIfWanted();

  const initialSrc = urlPhoto || (window.PHOTO_SRC && window.PHOTO_SRC.length > 20 ? window.PHOTO_SRC : null);
  if (initialSrc) {
    loadImageSrc(initialSrc);
  } else {
    welcomeEl.removeAttribute("hidden");
  }

  requestAnimationFrame(tick);
})();
