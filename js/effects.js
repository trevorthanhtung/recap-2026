(() => {
  "use strict";

  const Recap = (window.Recap = window.Recap || {});

  // =========================================================================
  // 1. PROCEDURAL WEB AUDIO API ENGINE + iOS NOTIFICATION SOUND
  // =========================================================================
  const iosNotifAudio = new Audio("./assets/ios-notif.mp3");
  iosNotifAudio.preload = "none";
  iosNotifAudio.volume = 0.85;

  const cafeAudio = new Audio("./assets/cafe-ambience.mp3");
  cafeAudio.loop = true;
  cafeAudio.preload = "none";
  cafeAudio.volume = 0;
  let cafeFadeTimer = null;

  const audio = {
    ctx: null,
    master: null,
    rainGain: null,
    targetRain: 0,
    targetCafe: 0,
    muted: false,
    unlock() {
      if (this.targetCafe > 0 && cafeAudio.paused) {
        cafeAudio.muted = this.muted;
        cafeAudio.play().catch(() => {});
      }
      if (this.ctx) {
        if (this.ctx.state === "suspended") this.ctx.resume();
        return;
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.28;
        this.master.connect(this.ctx.destination);

        // 1. Tiếng mưa (filtered white noise)
        const len = this.ctx.sampleRate * 3;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;

        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;

        const filt = this.ctx.createBiquadFilter();
        filt.type = "bandpass";
        filt.frequency.value = 1100;
        filt.Q.value = 0.7;

        this.rainGain = this.ctx.createGain();
        this.rainGain.gain.value = 0.0001;

        src.connect(filt);
        filt.connect(this.rainGain);
        this.rainGain.connect(this.master);
        src.start();

        if (this.targetRain > 0) this.setRain(this.targetRain);
        if (this.targetCafe > 0) this.setCafe(this.targetCafe);
      } catch {}
    },
    setMuted(flag) {
      this.muted = flag;
      cafeAudio.muted = flag;
      iosNotifAudio.muted = flag;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(flag ? 0 : 0.28, this.ctx.currentTime, 0.08);
      }
    },
    setRain(level) {
      this.targetRain = level;
      if (!this.ctx || !this.rainGain) return;
      this.rainGain.gain.setTargetAtTime(Math.max(0.0001, level * 0.22), this.ctx.currentTime, 0.12);
    },
    setCafe(level) {
      this.targetCafe = level;
      const targetVol = Math.max(0, Math.min(1, level * 0.55));
      cafeAudio.muted = this.muted;
      if (targetVol > 0 && cafeAudio.paused) {
        cafeAudio.play().catch(() => {});
      }
      if (cafeFadeTimer) clearInterval(cafeFadeTimer);
      cafeFadeTimer = setInterval(() => {
        const diff = targetVol - cafeAudio.volume;
        if (Math.abs(diff) <= 0.03) {
          cafeAudio.volume = targetVol;
          clearInterval(cafeFadeTimer);
          cafeFadeTimer = null;
          if (targetVol === 0 && !cafeAudio.paused) cafeAudio.pause();
        } else {
          cafeAudio.volume = Math.max(0, Math.min(1, cafeAudio.volume + diff * 0.28));
        }
      }, 35);
    },
    tone(freq, dur = 0.18, type = "sine", vol = 0.18, slideTo = null) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(vol, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    },
    noiseBurst(dur = 0.16, freq = 600, vol = 0.2) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.3));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(freq, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(now);
    },
    primeIosNotif() {
      // Unlock HTML5 Audio element inside user gesture so Safari iOS plays after setTimeout
      try {
        iosNotifAudio.muted = true;
        const p = iosNotifAudio.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            iosNotifAudio.pause();
            iosNotifAudio.currentTime = 0;
            iosNotifAudio.muted = this.muted;
          }, () => { iosNotifAudio.muted = this.muted; });
        } else {
          iosNotifAudio.pause();
          iosNotifAudio.currentTime = 0;
          iosNotifAudio.muted = this.muted;
        }
      } catch {}
    },
    playIosNotif() {
      if (this.muted) return Promise.resolve(false);
      try {
        iosNotifAudio.muted = false;
        iosNotifAudio.currentTime = 0;
        const p = iosNotifAudio.play();
        if (p && typeof p.then === "function") {
          return p.then(() => true, () => false);
        }
        return Promise.resolve(true);
      } catch {
        return Promise.resolve(false);
      }
    },
    sfxMatch() {
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => this.tone(f, 0.35, "triangle", 0.16), i * 80);
      });
    },
    sfxThunder() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const dur = 1.65;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, 1.5);
        d[i] = (Math.random() * 2 - 1) * env;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(190, now);
      f.frequency.exponentialRampToValueAtTime(48, now + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.65, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(now);
    },
    sfxKey() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const jitter = 0.92 + Math.random() * 0.16;
      const len = Math.floor(this.ctx.sampleRate * 0.014);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1950 * jitter, now);
      bp.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.014);
      src.connect(bp).connect(g).connect(this.master);
      src.start(now);

      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(210 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.016);
      og.gain.setValueAtTime(0.09, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
      osc.connect(og).connect(this.master);
      osc.start(now);
      osc.stop(now + 0.02);
    },
    sfxMsgSend() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      // Nốt pop mượt đi lên chuẩn cảm giác gửi tin Messenger/IG
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.068);
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.24, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(g).connect(this.master);
      osc.start(now);
      osc.stop(now + 0.095);

      // Tiếng gió lướt cực nhẹ khi tin nhắn bay lên
      const len = Math.floor(this.ctx.sampleRate * 0.055);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(3400, now + 0.055);
      bp.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.11, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      src.connect(bp).connect(ng).connect(this.master);
      src.start(now);
    },
    sfxMsgRecv() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      // Hai nốt bộp-tinh ấm đặc trưng khi nhận tin nhắn trong khung chat
      const notes = [
        { t: 0,     f0: 480, f1: 540, dur: 0.065, vol: 0.20 },
        { t: 0.052, f0: 760, f1: 790, dur: 0.135, vol: 0.24 }
      ];
      notes.forEach((n) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(n.f0, now + n.t);
        osc.frequency.exponentialRampToValueAtTime(n.f1, now + n.t + n.dur * 0.5);
        g.gain.setValueAtTime(0.001, now + n.t);
        g.gain.exponentialRampToValueAtTime(n.vol, now + n.t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.dur);
        osc.connect(g).connect(this.master);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.dur + 0.015);
      });
    },
    sfxReact() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(560, now);
      osc.frequency.exponentialRampToValueAtTime(1140, now + 0.075);
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.22, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(g).connect(this.master);
      osc.start(now);
      osc.stop(now + 0.1);
    },
    sfxPop() { this.tone(540, 0.1, "sine", 0.14, 780); },
    sfxRip() { this.noiseBurst(0.24, 1800, 0.22); },
    sfxFail() { this.tone(240, 0.24, "sawtooth", 0.08, 150); },
    sfxBoom() { this.noiseBurst(0.32, 340, 0.28); }
  };

  // =========================================================================
  // 2. ON-DEMAND FLOATING HEARTS OVERLAY CANVAS (0% CPU KHI RẢNH)
  // =========================================================================
  let canvas = null;
  let ctx = null;
  let W = 390;
  let H = 844;
  let hearts = [];
  let rafId = null;

  function resize() {
    if (!canvas || !ctx) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function renderHearts() {
    if (!ctx) {
      rafId = null;
      return;
    }
    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = "center";
    for (let i = hearts.length - 1; i >= 0; i--) {
      const h = hearts[i];
      h.x += h.vx;
      h.y += h.vy;
      h.alpha -= 0.012;
      if (h.alpha <= 0) {
        hearts.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, h.alpha);
      ctx.fillStyle = h.color;
      ctx.font = `${h.size}px sans-serif`;
      ctx.fillText("♥", h.x, h.y);
    }
    ctx.globalAlpha = 1;

    if (hearts.length > 0) {
      rafId = requestAnimationFrame(renderHearts);
    } else {
      ctx.clearRect(0, 0, W, H);
      rafId = null;
    }
  }

  function ensureLoop() {
    if (!ctx || rafId !== null) return;
    rafId = requestAnimationFrame(renderHearts);
  }

  function spawnHearts(count = 16) {
    for (let i = 0; i < count; i++) {
      hearts.push({
        x: W * (0.15 + Math.random() * 0.7),
        y: H * (0.55 + Math.random() * 0.35),
        vx: (Math.random() - 0.5) * 1.4,
        vy: -(1.6 + Math.random() * 2.2),
        size: 13 + Math.random() * 11,
        alpha: 1,
        color: i % 2 === 0 ? "#ff6b9d" : "#ffbe6b"
      });
    }
    ensureLoop();
  }

  function clearHearts() {
    hearts.length = 0;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (ctx) ctx.clearRect(0, 0, W, H);
  }

  function startCanvas() {
    canvas = document.getElementById("bgCanvas");
    if (!canvas) return;
    ctx = canvas.getContext("2d");
    resize();

    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(resize).observe(canvas.parentElement);
    }
    window.addEventListener("resize", resize);
    if (hearts.length > 0) ensureLoop();
  }

  Recap.audio = audio;
  Recap.startCanvas = startCanvas;
  Recap.spawnHearts = spawnHearts;
  Recap.clearHearts = clearHearts;
})();
