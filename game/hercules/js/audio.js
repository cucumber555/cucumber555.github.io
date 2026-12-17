/* =========================================================
   HERCULES · 12 LABORS — 8-bit audio (WebAudio square/triangle)
   ========================================================= */
(function () {
  'use strict';
  const HC = (window.HC = window.HC || {});

  const A = (HC.Audio = {
    ctx: null,
    muted: false,
    supported: true,
    master: null,
    musicVol: 0.5
  });

  function ctxNow() {
    return A.ctx ? A.ctx.currentTime : 0;
  }

  A.init = function () {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) { A.supported = false; return false; }
    if (!A.ctx) {
      try {
        A.ctx = new Ctor();
        A.master = A.ctx.createGain();
        A.master.gain.value = 0.55;
        A.master.connect(A.ctx.destination);
      } catch (e) { A.supported = false; return false; }
    }
    if (A.ctx.state === 'suspended' && A.ctx.resume) A.ctx.resume();
    return true;
  };

  A.setMuted = function (m) {
    A.muted = !!m;
    if (A.master) A.master.gain.value = A.muted ? 0 : 0.55;
    try { localStorage.setItem('hercules_muted', A.muted ? '1' : '0'); } catch (e) { /* ignore */ }
  };
  A.toggle = function () {
    A.setMuted(!A.muted);
    return A.muted;
  };
  A.loadPref = function () {
    try { A.muted = localStorage.getItem('hercules_muted') === '1'; } catch (e) { /* ignore */ }
  };

  function tone(freq, dur, type, vol, slideTo, when, dest) {
    if (!A.ctx || A.muted) return;
    const t = when == null ? ctxNow() : when;
    const o = A.ctx.createOscillator();
    const g = A.ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol || 0.08), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest || A.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  let noiseBuf = null;
  function noise(dur, vol, when, filt) {
    if (!A.ctx || A.muted) return;
    const t = when == null ? ctxNow() : when;
    if (!noiseBuf) {
      const len = Math.floor(A.ctx.sampleRate * 0.6);
      noiseBuf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = A.ctx.createBufferSource();
    src.buffer = noiseBuf;
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.1, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const bp = A.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = filt || 1200;
    bp.Q.value = 0.8;
    src.connect(bp);
    bp.connect(g);
    g.connect(A.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  const SFX = {
    jump: () => tone(320, 0.16, 'square', 0.09, 640),
    swing: () => noise(0.1, 0.06, null, 2400),
    hit: () => { tone(180, 0.1, 'square', 0.11, 90); noise(0.09, 0.08, null, 900); },
    hitHeavy: () => { tone(120, 0.18, 'square', 0.13, 60); noise(0.16, 0.11, null, 600); },
    hurt: () => { tone(240, 0.22, 'sawtooth', 0.12, 90); noise(0.12, 0.07, null, 500); },
    kill: () => { tone(300, 0.12, 'square', 0.1, 120); },
    pickup: () => { tone(880, 0.07, 'square', 0.08); tone(1320, 0.1, 'square', 0.07, null, ctxNow() + 0.07); },
    special: () => tone(520, 0.1, 'triangle', 0.08, 780),
    roll: () => noise(0.16, 0.06, null, 700),
    arrow: () => { noise(0.12, 0.05, null, 3000); tone(900, 0.06, 'square', 0.04, 400); },
    fire: () => noise(0.2, 0.06, null, 900),
    roar: () => { tone(110, 0.4, 'sawtooth', 0.1, 60); noise(0.3, 0.05, null, 300); },
    snort: () => noise(0.18, 0.09, null, 260),
    thud: () => { tone(90, 0.14, 'square', 0.1, 60); noise(0.1, 0.07, null, 400); },
    stun: () => { tone(660, 0.08, 'square', 0.08); tone(440, 0.1, 'square', 0.08, null, ctxNow() + 0.08); tone(300, 0.16, 'square', 0.08, null, ctxNow() + 0.17); },
    block: () => { tone(1200, 0.06, 'square', 0.07); noise(0.06, 0.06, null, 4000); },
    crash: () => { noise(0.35, 0.16, null, 320); tone(70, 0.3, 'square', 0.1, 40); },
    throw: () => noise(0.14, 0.07, null, 1400),
    lever: () => { tone(200, 0.08, 'square', 0.09); tone(300, 0.1, 'square', 0.08, null, ctxNow() + 0.08); },
    water: () => { noise(0.6, 0.09, null, 700); tone(200, 0.5, 'triangle', 0.05, 120); },
    select: () => tone(660, 0.06, 'square', 0.07),
    open: () => { tone(440, 0.08, 'square', 0.06); tone(660, 0.08, 'square', 0.06, null, ctxNow() + 0.07); tone(880, 0.12, 'square', 0.06, null, ctxNow() + 0.14); },
    dead: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, 'triangle', 0.09, null, ctxNow() + i * 0.16)); },
    clear: () => {
      const seq = [523, 659, 784, 1047, 784, 1047, 1319];
      seq.forEach((f, i) => {
        tone(f, 0.16, 'square', 0.08, null, ctxNow() + i * 0.11);
        tone(f / 2, 0.16, 'triangle', 0.05, null, ctxNow() + i * 0.11);
      });
    }
  };

  A.sfx = function (name) {
    if (!A.ctx || A.muted) return;
    const fn = SFX[name];
    if (fn) {
      try { fn(); } catch (e) { /* ignore */ }
    }
  };

  /* ---------- tiny sequencer for background music ---------- */
  const TRACKS = {
    title: {
      bpm: 104, wave: 'triangle',
      lead: [69, 0, 72, 0, 76, 0, 72, 0, 69, 0, 72, 0, 74, 0, 72, 0, 76, 0, 79, 0, 76, 0, 72, 0, 69, 0, 67, 0, 69, 0, 0, 0],
      bass: [45, 0, 45, 0, 41, 0, 41, 0, 43, 0, 43, 0, 40, 0, 40, 0, 45, 0, 45, 0, 41, 0, 41, 0, 43, 0, 40, 0, 45, 0, 0, 0]
    },
    map: {
      bpm: 96, wave: 'triangle',
      lead: [72, 74, 76, 74, 72, 69, 72, 0, 71, 72, 74, 72, 71, 67, 71, 0],
      bass: [48, 0, 48, 0, 45, 0, 45, 0, 43, 0, 43, 0, 40, 0, 40, 0]
    },
    stage: {
      bpm: 132, wave: 'square',
      lead: [76, 76, 79, 76, 81, 79, 76, 74, 72, 72, 74, 76, 74, 72, 69, 0, 76, 76, 79, 81, 83, 81, 79, 76, 74, 76, 74, 72, 69, 0, 67, 0],
      bass: [40, 0, 40, 0, 40, 0, 43, 0, 45, 0, 45, 0, 43, 0, 40, 0, 40, 0, 40, 0, 40, 0, 43, 0, 45, 0, 47, 0, 40, 0, 40, 0]
    },
    boss: {
      bpm: 150, wave: 'square',
      lead: [64, 64, 67, 64, 70, 67, 64, 62, 60, 60, 63, 60, 67, 63, 60, 58, 64, 64, 67, 70, 72, 70, 67, 64, 62, 63, 64, 65, 67, 0, 64, 0],
      bass: [33, 0, 33, 0, 31, 0, 31, 0, 29, 0, 29, 0, 28, 0, 28, 0, 33, 0, 33, 0, 31, 0, 31, 0, 29, 0, 28, 0, 33, 0, 0, 0]
    }
  };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  let music = { name: null, idx: 0, next: 0, timer: null };

  function stopMusic() {
    if (music.timer) clearInterval(music.timer);
    music.timer = null;
    music.name = null;
    music.idx = 0;
  }

  function schedule() {
    if (!A.ctx || A.muted || !music.name) return;
    const tr = TRACKS[music.name];
    if (!tr) return;
    const stepDur = 60 / tr.bpm / 2;
    if (music.next < A.ctx.currentTime - 0.5) music.next = A.ctx.currentTime + 0.05;
    const ahead = A.ctx.currentTime + 0.25;
    let guard = 0;
    while (music.next < ahead && guard < 24) {
      const i = music.idx % tr.lead.length;
      const n = tr.lead[i];
      const b = tr.bass[i % tr.bass.length];
      if (n) tone(mtof(n), stepDur * 1.6, tr.wave, 0.035, null, music.next);
      if (b) tone(mtof(b), stepDur * 1.9, 'triangle', 0.055, null, music.next);
      if (i % 4 === 0) noise(0.04, 0.02, music.next, 6000);
      music.next += stepDur;
      music.idx++;
      guard++;
    }
  }

  A.music = function (name) {
    if (music.name === name && music.timer) return;
    stopMusic();
    if (!A.ctx || A.muted || !name) { music.name = name; return; }
    music.name = name;
    music.idx = 0;
    music.next = A.ctx.currentTime + 0.1;
    music.timer = setInterval(schedule, 80);
  };

  A.pauseMusic = function () {
    if (music.timer) clearInterval(music.timer);
    music.timer = null;
  };
  A.resumeMusic = function () {
    if (music.name && !music.timer && !A.muted) {
      music.next = A.ctx ? A.ctx.currentTime + 0.1 : 0;
      music.timer = setInterval(schedule, 80);
    }
  };
  A.loadPref();
})();
