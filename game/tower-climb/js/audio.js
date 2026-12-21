/* =========================================================
   WORLD TOWER CLIMB — 8-bit chiptune SFX (Web Audio API)
   Synth square / triangle / noise effects. Every call is
   guarded: without Web Audio the game simply runs silently.
   ========================================================= */
(function () {
  'use strict';
  const TOWER = window.TOWER = window.TOWER || {};

  TOWER.Audio = (function () {
    let ctx = null, master = null, sfx = null, noiseBuf = null;
    let muted = false;

    function ensure() {
      if (ctx) return true;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.5;
        master.connect(ctx.destination);
        sfx = ctx.createGain();
        sfx.gain.value = 0.9;
        sfx.connect(master);
        noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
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
        try { master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.02); }
        catch (e) { try { master.gain.value = muted ? 0 : 0.5; } catch (e2) {} }
      }
    }
    function isMuted() { return muted; }

    function tone(o) {
      if (!ctx || muted) return;
      try {
        const t0 = ctx.currentTime + (o.delay || 0);
        const dur = o.dur || 0.1;
        const osc = ctx.createOscillator();
        const gn = ctx.createGain();
        osc.type = o.type || 'square';
        osc.frequency.setValueAtTime(Math.max(20, o.freq), t0);
        if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + dur);
        const vol = Math.max(0.0002, o.vol || 0.12);
        gn.gain.setValueAtTime(0.0001, t0);
        gn.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
        gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gn);
        gn.connect(sfx);
        osc.start(t0);
        osc.stop(t0 + dur + 0.03);
      } catch (e) { /* silent */ }
    }

    function noise(o) {
      if (!ctx || muted || !noiseBuf) return;
      try {
        const t0 = ctx.currentTime + (o.delay || 0);
        const dur = o.dur || 0.1;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const filt = ctx.createBiquadFilter();
        filt.type = o.filter || 'highpass';
        filt.frequency.setValueAtTime(o.freq || 1200, t0);
        if (o.to) filt.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), t0 + dur);
        const gn = ctx.createGain();
        gn.gain.setValueAtTime(Math.max(0.0002, o.vol || 0.1), t0);
        gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(filt); filt.connect(gn); gn.connect(sfx);
        src.start(t0);
        src.stop(t0 + dur + 0.02);
      } catch (e) { /* silent */ }
    }

    /* ---------- sound effects ---------- */
    const S = {
      jump: function () {
        tone({ freq: 300, to: 620, dur: 0.13, type: 'square', vol: 0.1 });
      },
      djump: function () {
        tone({ freq: 480, to: 960, dur: 0.14, type: 'square', vol: 0.1 });
        tone({ freq: 720, to: 1280, dur: 0.1, type: 'triangle', vol: 0.08, delay: 0.03 });
      },
      dash: function () {
        noise({ freq: 2400, to: 500, dur: 0.14, vol: 0.12, filter: 'bandpass' });
        tone({ freq: 520, to: 180, dur: 0.12, type: 'sawtooth', vol: 0.05 });
      },
      coin: function () {
        tone({ freq: 988, dur: 0.06, type: 'square', vol: 0.1 });
        tone({ freq: 1319, dur: 0.16, type: 'square', vol: 0.1, delay: 0.055 });
      },
      checkpoint: function () {
        [523, 659, 784, 1047].forEach(function (f, i) {
          tone({ freq: f, dur: 0.13, type: 'square', vol: 0.1, delay: i * 0.075 });
        });
        tone({ freq: 1568, dur: 0.22, type: 'triangle', vol: 0.07, delay: 0.3 });
      },
      spring: function () {
        tone({ freq: 170, to: 900, dur: 0.24, type: 'triangle', vol: 0.16 });
        tone({ freq: 340, to: 1400, dur: 0.2, type: 'square', vol: 0.05, delay: 0.02 });
      },
      land: function () {
        noise({ freq: 500, to: 160, dur: 0.06, vol: 0.06, filter: 'lowpass' });
      },
      hurt: function () {
        tone({ freq: 420, to: 90, dur: 0.34, type: 'sawtooth', vol: 0.1 });
        noise({ freq: 900, to: 200, dur: 0.18, vol: 0.08, filter: 'lowpass' });
      },
      fall: function () {
        tone({ freq: 620, to: 70, dur: 0.5, type: 'square', vol: 0.09 });
      },
      crack: function () {
        noise({ freq: 1800, to: 300, dur: 0.16, vol: 0.1, filter: 'bandpass' });
        tone({ freq: 190, to: 70, dur: 0.16, type: 'square', vol: 0.06 });
      },
      crumble: function () {
        noise({ freq: 600, to: 120, dur: 0.22, vol: 0.08, filter: 'lowpass' });
      },
      regen: function () {
        tone({ freq: 500, to: 900, dur: 0.08, type: 'triangle', vol: 0.05 });
      },
      gust: function () {
        noise({ freq: 300, to: 1100, dur: 0.5, vol: 0.07, filter: 'bandpass' });
        noise({ freq: 900, to: 300, dur: 0.5, vol: 0.05, filter: 'bandpass', delay: 0.5 });
      },
      boltWarn: function () {
        tone({ freq: 1320, dur: 0.05, type: 'square', vol: 0.05 });
        tone({ freq: 1320, dur: 0.05, type: 'square', vol: 0.05, delay: 0.1 });
      },
      hit: function () {
        noise({ freq: 1200, to: 200, dur: 0.2, vol: 0.12, filter: 'lowpass' });
        tone({ freq: 150, to: 60, dur: 0.2, type: 'square', vol: 0.1 });
      },
      clear: function () {
        // victory fanfare (C major arpeggio + flourish)
        const seq = [
          [523, 0.00, 0.12], [659, 0.11, 0.12], [784, 0.22, 0.12], [1047, 0.33, 0.2],
          [784, 0.55, 0.1], [1047, 0.65, 0.1], [1319, 0.75, 0.1], [1568, 0.85, 0.42]
        ];
        seq.forEach(function (n) {
          tone({ freq: n[0], dur: n[2], type: 'square', vol: 0.11, delay: n[1] });
          tone({ freq: n[0] / 2, dur: n[2], type: 'triangle', vol: 0.09, delay: n[1] });
        });
        tone({ freq: 262, dur: 1.2, type: 'triangle', vol: 0.08, delay: 0.85 });
        noise({ freq: 3000, to: 1200, dur: 0.6, vol: 0.05, filter: 'highpass', delay: 0.85 });
      },
      click: function () {
        tone({ freq: 660, dur: 0.05, type: 'square', vol: 0.07 });
      },
      buy: function () {
        [784, 988, 1319, 1568].forEach(function (f, i) {
          tone({ freq: f, dur: 0.1, type: 'square', vol: 0.09, delay: i * 0.055 });
        });
        tone({ freq: 523, dur: 0.2, type: 'triangle', vol: 0.08, delay: 0.22 });
      },
      equip: function () {
        tone({ freq: 440, to: 880, dur: 0.12, type: 'square', vol: 0.09 });
        tone({ freq: 1320, dur: 0.12, type: 'triangle', vol: 0.07, delay: 0.1 });
      },
      fuse: function () {
        [523, 659, 784, 1047, 1319].forEach(function (f, i) {
          tone({ freq: f, dur: 0.09, type: 'square', vol: 0.08, delay: i * 0.045 });
        });
        tone({ freq: 659, to: 1568, dur: 0.22, type: 'triangle', vol: 0.09, delay: 0.2 });
      },
      start: function () {
        [392, 523, 659].forEach(function (f, i) {
          tone({ freq: f, dur: 0.1, type: 'square', vol: 0.09, delay: i * 0.07 });
        });
      },
      fail: function () {
        [392, 349, 294, 196].forEach(function (f, i) {
          tone({ freq: f, dur: 0.2, type: 'triangle', vol: 0.11, delay: i * 0.16 });
        });
      }
    };

    function play(name) {
      if (!ensure()) return;
      if (muted) return;
      const fn = S[name];
      if (fn) { try { fn(); } catch (e) { /* silent */ } }
    }

    return { ensure: ensure, unlock: unlock, play: play, setMuted: setMuted, isMuted: isMuted };
  })();
})();
