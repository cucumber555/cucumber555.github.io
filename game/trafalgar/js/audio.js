/* =========================================================
   TRAFALGAR 1805 — 8-bit chiptune audio (Web Audio API)
   Synth SFX + looping square/triangle sea-shanty BGM.
   Every call is guarded: if Web Audio is unavailable the
   game simply runs silently.
   ========================================================= */
(function () {
  'use strict';
  const TG = window.TG = window.TG || {};

  TG.Audio = (function () {
    let ctx = null, master = null, sfxGain = null, musicGain = null, noiseBuf = null;
    let muted = false;
    let musicTimer = null, musicOn = false, nextNoteTime = 0, step = 0;

    function ensure() {
      if (ctx) return true;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.55;
        master.connect(ctx.destination);
        sfxGain = ctx.createGain();
        sfxGain.gain.value = 0.9;
        sfxGain.connect(master);
        musicGain = ctx.createGain();
        musicGain.gain.value = 0.34;
        musicGain.connect(master);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        return true;
      } catch (e) {
        ctx = null;
        return false;
      }
    }

    function unlock() {
      if (!ensure()) return;
      try {
        if (ctx.state === 'suspended') {
          const p = ctx.resume();
          if (p && p.catch) p.catch(function () {});
        }
      } catch (e) { /* silent */ }
    }

    function setMuted(m) {
      muted = !!m;
      if (master && ctx) {
        try { master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.02); }
        catch (e) { try { master.gain.value = muted ? 0 : 0.55; } catch (e2) {} }
      }
    }
    function isMuted() { return muted; }

    function tone(o) {
      if (!ctx || muted) return;
      try {
        const t0 = ctx.currentTime + (o.delay || 0);
        const osc = ctx.createOscillator();
        const gn = ctx.createGain();
        osc.type = o.type || 'square';
        osc.frequency.setValueAtTime(Math.max(20, o.freq), t0);
        if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slideTo), t0 + (o.dur || 0.1));
        const vol = Math.max(0.0002, o.vol || 0.12);
        gn.gain.setValueAtTime(0.0001, t0);
        gn.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
        gn.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 0.1));
        osc.connect(gn);
        gn.connect(o.dest || sfxGain);
        osc.start(t0);
        osc.stop(t0 + (o.dur || 0.1) + 0.04);
      } catch (e) { /* silent */ }
    }

    function noise(o) {
      if (!ctx || muted || !noiseBuf) return;
      try {
        const t0 = ctx.currentTime + (o.delay || 0);
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = o.type || 'lowpass';
        f.frequency.setValueAtTime(o.freq || 1000, t0);
        if (o.slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.slideTo), t0 + o.dur);
        f.Q.value = o.q || 1;
        const gn = ctx.createGain();
        gn.gain.setValueAtTime(o.vol || 0.2, t0);
        gn.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
        src.connect(f);
        f.connect(gn);
        gn.connect(o.dest || sfxGain);
        src.start(t0);
        src.stop(t0 + o.dur + 0.04);
      } catch (e) { /* silent */ }
    }

    /* ---------------- sound effects ---------------- */
    function click() { tone({ freq: 640, slideTo: 880, dur: 0.06, type: 'square', vol: 0.08 }); }

    function cannon(isPlayer, big) {
      const v = big ? 0.55 : (isPlayer ? 0.42 : 0.28);
      noise({ freq: 1100, slideTo: 170, dur: 0.30, vol: v, type: 'lowpass' });
      noise({ freq: 2400, slideTo: 600, dur: 0.07, vol: 0.14, type: 'bandpass', delay: 0.01 });
      tone({ freq: big ? 110 : 150, slideTo: 42, dur: 0.26, type: 'square', vol: v * 0.55 });
      if (isPlayer) tone({ freq: 90, slideTo: 36, dur: 0.34, type: 'triangle', vol: v * 0.7, delay: 0.04 });
    }

    function hit() {
      noise({ freq: 1800, dur: 0.07, vol: 0.17, type: 'highpass' });
      tone({ freq: 230, slideTo: 85, dur: 0.07, type: 'square', vol: 0.12 });
    }

    function hullHit() {
      noise({ freq: 600, slideTo: 180, dur: 0.16, vol: 0.26, type: 'lowpass' });
      tone({ freq: 120, slideTo: 52, dur: 0.14, type: 'square', vol: 0.2 });
    }

    function splash() {
      noise({ freq: 1500, slideTo: 480, dur: 0.17, vol: 0.11, type: 'bandpass', q: 1.4 });
    }

    function explosion(big) {
      const v = big ? 0.5 : 0.36;
      noise({ freq: 800, slideTo: 70, dur: big ? 0.7 : 0.45, vol: v, type: 'lowpass' });
      noise({ freq: 320, dur: 0.3, vol: v * 0.5, type: 'bandpass', delay: 0.03 });
      tone({ freq: 105, slideTo: 28, dur: big ? 0.6 : 0.4, type: 'square', vol: v * 0.5 });
    }

    function ready() { tone({ freq: 880, slideTo: 1175, dur: 0.05, type: 'square', vol: 0.05 }); }

    function capture() {
      const seq = [523, 659, 784, 1047];
      for (let i = 0; i < seq.length; i++) {
        tone({ freq: seq[i], dur: 0.12, type: 'square', vol: 0.11, delay: i * 0.075 });
        tone({ freq: seq[i] / 2, dur: 0.12, type: 'triangle', vol: 0.13, delay: i * 0.075 });
      }
    }

    function upgradeSound() {
      const seq = [392, 523, 659, 784, 1047];
      for (let i = 0; i < seq.length; i++) tone({ freq: seq[i], dur: 0.1, type: 'square', vol: 0.09, delay: i * 0.06 });
    }

    function deny() { tone({ freq: 190, slideTo: 130, dur: 0.12, type: 'square', vol: 0.1 }); }

    function tbreak() {
      const seq = [523, 659, 784, 1047, 1319, 1568];
      for (let i = 0; i < seq.length; i++) {
        tone({ freq: seq[i], dur: 0.11, type: 'square', vol: 0.11, delay: i * 0.055 });
      }
      tone({ freq: 131, dur: 0.4, type: 'triangle', vol: 0.2 });
      noise({ freq: 2600, dur: 0.3, vol: 0.1, type: 'bandpass', delay: 0.05 });
    }

    function alarm() {
      tone({ freq: 147, dur: 0.34, type: 'sawtooth', vol: 0.16 });
      tone({ freq: 147, dur: 0.34, type: 'sawtooth', vol: 0.16, delay: 0.4 });
      tone({ freq: 116, dur: 0.5, type: 'sawtooth', vol: 0.18, delay: 0.8 });
    }

    function clearFanfare() {
      const mel = [
        [523, 0.13], [523, 0.13], [659, 0.13], [784, 0.24], [659, 0.13],
        [784, 0.24], [1047, 0.46], [988, 0.14], [1047, 0.6]
      ];
      let t = 0;
      for (let i = 0; i < mel.length; i++) {
        tone({ freq: mel[i][0], dur: mel[i][1] * 1.05, type: 'square', vol: 0.12, delay: t });
        if (i % 2 === 0 || i === mel.length - 1) {
          tone({ freq: mel[i][0] / 2, dur: mel[i][1] * 1.05, type: 'triangle', vol: 0.16, delay: t });
        }
        t += mel[i][1];
      }
    }

    function fail() {
      const seq = [392, 349, 311, 262, 196];
      for (let i = 0; i < seq.length; i++) {
        tone({ freq: seq[i], dur: 0.26, type: 'triangle', vol: 0.2, delay: i * 0.2 });
        tone({ freq: seq[i], dur: 0.22, type: 'square', vol: 0.06, delay: i * 0.2 });
      }
    }

    /* ---------------- looping BGM ---------------- */
    // Original sea-shanty jig in C major (eighth-note grid, 4 bars of 8)
    const MEL = [
      67, 67, 67, 72, 71, 67, 64, 67,
      69, 69, 69, 72, 71, 69, 67, 64,
      65, 65, 69, 72, 71, 69, 67, 69,
      64, 67, 72, 76, 74, 72, 71, 67
    ];
    const BASS = [48, 48, 43, 48, 45, 41, 43, 48];
    function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }

    function schedule() {
      if (!ctx || !musicOn) return;
      const stepDur = 0.25;
      let guard = 0;
      try {
        while (nextNoteTime < ctx.currentTime + 0.28 && guard < 32) {
          guard++;
          if (nextNoteTime < ctx.currentTime - 0.5) nextNoteTime = ctx.currentTime + 0.05;
          const i = step % MEL.length;
          const bar = Math.floor(i / 8);
          const pos = i % 8;
          const delay = Math.max(0, nextNoteTime - ctx.currentTime);
          if (!muted) {
            tone({ freq: midi(MEL[i]), dur: 0.19, type: 'square', vol: 0.048, delay: delay, dest: musicGain });
            if (pos === 0 || pos === 3 || pos === 4 || pos === 6) {
              tone({ freq: midi(BASS[bar]), dur: 0.22, type: 'triangle', vol: 0.16, delay: delay, dest: musicGain });
            } else if (pos === 2 || pos === 7) {
              tone({ freq: midi(BASS[bar] + 7), dur: 0.14, type: 'triangle', vol: 0.10, delay: delay, dest: musicGain });
            }
            if (pos === 0 || pos === 4) {
              noise({ freq: 3200, dur: 0.03, vol: 0.03, type: 'highpass', delay: delay, dest: musicGain });
            }
          }
          nextNoteTime += stepDur;
          step++;
        }
      } catch (e) { /* silent */ }
    }

    function startMusic() {
      if (!ensure()) return;
      if (musicOn) return;
      musicOn = true;
      step = 0;
      nextNoteTime = ctx.currentTime + 0.12;
      if (!musicTimer) musicTimer = setInterval(schedule, 70);
    }

    function stopMusic() {
      musicOn = false;
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    }

    return {
      unlock: unlock, setMuted: setMuted, isMuted: isMuted,
      click: click, cannon: cannon, hit: hit, hullHit: hullHit, splash: splash,
      explosion: explosion, ready: ready, capture: capture, upgrade: upgradeSound,
      deny: deny, tbreak: tbreak, alarm: alarm, clearFanfare: clearFanfare, fail: fail,
      startMusic: startMusic, stopMusic: stopMusic
    };
  })();

})();
