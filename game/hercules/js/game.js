/* =========================================================
   HERCULES · 12 LABORS — engine core
   canvas, sprite baking, input, physics, camera, player, render
   ========================================================= */
(function () {
  'use strict';
  const HC = (window.HC = window.HC || {});
  const G = (HC.G = HC.G || {});
  const Art = HC.Art;

  let canvas = null, ctx = null;
  let CW = 320, CH = 200;              // logical (pixel) resolution
  const GROUND_Y = 176;                // world y of the ground surface

  G.view = () => ({ w: CW, h: CH });
  G.GROUND_Y = GROUND_Y;
  G.canvasEl = () => canvas;
  G.ctx = () => ctx;

  /* =========================================================
     sprite baking — packed pixel data -> offscreen canvas
     ========================================================= */
  const hexCache = {};
  function parseHex(h) {
    if (!h) return null;
    if (hexCache[h]) return hexCache[h];
    let s = h.replace('#', '');
    if (s.length === 3) s = s.split('').map((c) => c + c).join('');
    const v = [parseInt(s.substr(0, 2), 16), parseInt(s.substr(2, 2), 16), parseInt(s.substr(4, 2), 16), 255];
    hexCache[h] = v;
    return v;
  }
  function bake(s) {
    if (!s || s._cv) return s && s._cv;
    const cv = document.createElement('canvas');
    cv.width = s.w;
    cv.height = s.h;
    const c = cv.getContext('2d');
    const img = c.createImageData(s.w, s.h);
    const data = img.data;
    for (let i = 0; i < s.w * s.h; i++) {
      const v = s.d[i];
      if (!v) continue;
      const col = parseHex(s.pal[v]);
      if (!col) continue;
      data[i * 4] = col[0];
      data[i * 4 + 1] = col[1];
      data[i * 4 + 2] = col[2];
      data[i * 4 + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    s._cv = cv;
    return cv;
  }
  function flipCanvas(s) {
    if (s._cvF) return s._cvF;
    const src = bake(s);
    const cv = document.createElement('canvas');
    cv.width = s.w;
    cv.height = s.h;
    const c = cv.getContext('2d');
    c.translate(s.w, 0);
    c.scale(-1, 1);
    c.drawImage(src, 0, 0);
    s._cvF = cv;
    return cv;
  }
  G.bake = bake;
  G.img = (s, flip) => (flip ? flipCanvas(s) : bake(s));
  /* draw sprite by its anchor (feet / centre) */
  G.ds = function (s, x, y, flip, alpha) {
    if (!s) return;
    const img = G.img(s, flip);
    if (alpha != null && alpha < 1) {
      ctx.globalAlpha = alpha;
    }
    ctx.drawImage(img, Math.round(x - s.ax), Math.round(y - s.ay));
    if (alpha != null && alpha < 1) ctx.globalAlpha = 1;
  };

  /* =========================================================
     assets
     ========================================================= */
  G.spr = {};
  G.world = null;
  G.ready = false;

  G.buildAssets = function () {
    const spr = G.spr;
    spr.hero = {};
    if (Art.HERO_POSES) {
      for (const pose in Art.HERO_POSES) {
        spr.hero[pose] = Art.hero(pose, false);
        spr.hero[pose + '_lion'] = Art.hero(pose, true);
      }
    }
    spr.mon = {};
    const frames = Art.monsterFrames || {};
    for (const name in frames) spr.mon[name] = frames[name].map((f) => Art.monster(name, f));
    /* the dodge-roll ball is drawn by the art engine but is not part of HERO_POSES */
    spr.hero.roll = Art.hero('roll', false);
    spr.hero.roll_lion = Art.hero('roll', true);
    G.world = Art.buildWorld();
    /* bake everything up-front so the first frame does not stutter */
    for (const p in spr.hero) bake(spr.hero[p]);
    for (const m in spr.mon) spr.mon[m].forEach(bake);
    for (const k in G.world.themes) {
      const t = G.world.themes[k];
      for (const key in t) if (t[key] && t[key].d) bake(t[key]);
    }
    for (const k in G.world.items) bake(G.world.items[k]);
    for (const k in G.world.faces) bake(G.world.faces[k]);
    G.ready = true;
  };

  /* =========================================================
     canvas
     ========================================================= */
  function resize() {
    if (!canvas) return;
    const box = canvas.parentElement.getBoundingClientRect();
    const boxW = Math.max(180, box.width || 320);
    const boxH = Math.max(160, box.height || 240);
    const aspect = boxW / boxH;
    let w, h;
    if (aspect >= 1.15) {
      /* landscape / desktop: fixed logical height */
      h = 200;
      w = Math.round(h * aspect);
      if (w > 460) w = 460;
    } else {
      /* portrait phone: fixed logical width, capped height */
      w = 216;
      h = Math.round(w / aspect);
      if (h > 312) h = 312;
      if (h < 190) h = 190;
    }
    CW = Math.max(180, w);
    CH = Math.max(170, h);
    canvas.width = CW;
    canvas.height = CH;
    /* letterbox: keep the pixel aspect, centre the screen */
    const scale = Math.min(boxW / CW, boxH / CH);
    canvas.style.width = Math.round(CW * scale) + 'px';
    canvas.style.height = Math.round(CH * scale) + 'px';
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    if (G.camera && G.stage) {
      G.camera.x = Math.max(0, Math.min(G.camera.x, G.stage.width - CW));
      G.camera.y = GROUND_Y - (CH - 52);
    }
  }
  G.resize = resize;

  G.mount = function () {
    canvas = document.getElementById('game');
    if (!canvas) return false;
    resize();
    window.addEventListener('resize', resize);
    if (window.ResizeObserver && canvas.parentElement) {
      new ResizeObserver(() => resize()).observe(canvas.parentElement);
    }
    return true;
  };

  /* =========================================================
     input — keyboard + touch pad + gamepad-less mobile
     ========================================================= */
  const held = { left: false, right: false, jump: false, attack: false, special: false, down: false };
  const pressed = { left: false, right: false, jump: false, attack: false, special: false, down: false };
  G.input = held;
  G.pressed = function (a) { return !!pressed[a]; };
  G.clearPressed = function () { for (const k in pressed) pressed[k] = false; };

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowDown: 'down', KeyS: 'down',
    ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
    KeyZ: 'attack', KeyJ: 'attack',
    KeyX: 'special', KeyK: 'special',
    ShiftLeft: 'special', ShiftRight: 'special'
  };
  G.installInput = function () {
    window.addEventListener('keydown', (e) => {
      const a = KEYMAP[e.code];
      if (!a) {
        if (e.code === 'Escape' && G.onEscape) G.onEscape();
        return;
      }
      e.preventDefault();
      if (!held[a]) pressed[a] = true;
      held[a] = true;
    });
    window.addEventListener('keyup', (e) => {
      const a = KEYMAP[e.code];
      if (!a) return;
      e.preventDefault();
      held[a] = false;
    });
    window.addEventListener('blur', () => {
      for (const k in held) held[k] = false;
    });
    /* virtual pad */
    document.querySelectorAll('[data-act]').forEach((btn) => {
      const act = btn.dataset.act;
      const on = (e) => {
        e.preventDefault();
        btn.classList.add('down');
        if (!held[act]) pressed[act] = true;
        held[act] = true;
        if (btn.setPointerCapture && e.pointerId != null) {
          try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        }
      };
      const off = (e) => {
        e.preventDefault();
        btn.classList.remove('down');
        held[act] = false;
      };
      btn.addEventListener('pointerdown', on);
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointercancel', off);
      btn.addEventListener('pointerleave', off);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    document.addEventListener('touchmove', (e) => {
      if (G.touchLock() && e.cancelable) e.preventDefault();
    }, { passive: false });
  };

  /* =========================================================
     camera / particles / shake
     ========================================================= */
  G.camera = { x: 0, y: 0, shake: 0 };
  G.particles = [];
  G.freeze = 0;

  G.shake = function (n) {
    G.camera.shake = Math.max(G.camera.shake, n);
  };
  G.spawnParticles = function (x, y, n, opts) {
    opts = opts || {};
    for (let i = 0; i < n; i++) {
      const a = opts.angle != null ? opts.angle + (Math.random() - 0.5) * (opts.spread || 1.6) : Math.random() * Math.PI * 2;
      const sp = (opts.speed || 1.6) * (0.4 + Math.random());
      G.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (opts.lift || 0.4),
        life: opts.life || 24,
        max: opts.life || 24,
        color: opts.color || '#ffe08a',
        size: opts.size || 2,
        grav: opts.grav != null ? opts.grav : 0.12
      });
    }
  };
  G.updateParticles = function () {
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.grav;
      p.vx *= 0.97;
      p.life--;
      if (p.life <= 0) G.particles.splice(i, 1);
    }
  };
  G.drawParticles = function () {
    for (const p of G.particles) {
      ctx.fillStyle = p.color;
      const s = Math.max(1, Math.round(p.size * (p.life / p.max) + 0.4));
      ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
    }
  };

  /* =========================================================
     physics helpers (AABB vs platform rects)
     ========================================================= */
  G.solids = [];
  G.collide = function (e) {
    e.grounded = false;
    e.hitWall = 0;
    /* X axis */
    e.x += e.vx;
    for (const s of G.solids) {
      if (!aabb(e, s)) continue;
      if (e.vx > 0) { e.x = s.x - e.w; e.hitWall = 1; }
      else if (e.vx < 0) { e.x = s.x + s.w; e.hitWall = -1; }
      e.vx = 0;
    }
    /* Y axis */
    e.y += e.vy;
    for (const s of G.solids) {
      if (!aabb(e, s)) continue;
      if (e.vy > 0) { e.y = s.y - e.h; e.grounded = true; }
      else if (e.vy < 0) { e.y = s.y + s.h; }
      e.vy = 0;
    }
  };
  function aabb(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  G.aabb = aabb;
  G.box = function (e) {
    return { x: e.x, y: e.y, w: e.w, h: e.h };
  };

  /* =========================================================
     player
     ========================================================= */
  const PC = {
    w: 14, h: 30,
    accel: 0.55, maxSpeed: 2.35, friction: 0.44,
    grav: 0.56, jump: -9.5, term: 13
  };

  G.newPlayer = function (x, y) {
    return {
      x, y: y - PC.h, w: PC.w, h: PC.h,
      vx: 0, vy: 0, dir: 1, grounded: false,
      hp: 8, maxhp: 8,
      state: 'idle', anim: 0, frame: 0,
      iframes: 0, atk: null, combo: 0, comboTimer: 0,
      specialCd: 0, rollT: 0, hurtT: 0,
      lion: false,
      spawnX: x, spawnY: y - PC.h,
      fatigue: 0
    };
  };
  G.PC = PC;

  G.player = null;
  G.playerAttackBox = function (p) {
    if (!p.atk) return null;
    if (p.atk.t < 4 || p.atk.t > 11) return null;
    const w = p.atk.heavy ? 30 : 24;
    const x = p.dir > 0 ? p.x + p.w - 2 : p.x + 2 - w;
    return { x, y: p.y + 2, w, h: p.atk.heavy ? 30 : 24 };
  };

  G.startAttack = function (p) {
    if (p.atk) return;
    let combo = p.comboTimer > 0 ? Math.min(3, p.combo + 1) : 1;
    if (combo > 3) combo = 1;
    p.combo = combo;
    p.comboTimer = 32;
    p.atk = { t: 0, dur: combo === 3 ? 26 : 20, heavy: combo === 3, hit: false, done: false };
    if (HC.Audio) HC.Audio.sfx('swing');
  };

  G.updatePlayer = function (p, dt) {
    const S = G.stage;
    if (!p || !S) return;
    p.anim += dt;

    if (p.iframes > 0) p.iframes -= dt;
    if (p.specialCd > 0) p.specialCd -= dt;
    if (p.comboTimer > 0) p.comboTimer -= dt; else p.combo = 0;

    /* roll */
    if (p.rollT > 0) {
      p.rollT -= dt;
      p.vx *= 0.9;
      p.state = 'roll';
      p.x += p.vx;
      p.vy += PC.grav * 0.6;
      if (p.vy > PC.term) p.vy = PC.term;
      G.collide(p);
      if (p.rollT <= 0) { p.state = 'idle'; p.combo = 0; }
      return;
    }

    const wantLeft = G.input.left;
    const wantRight = G.input.right;
    p.coyote = p.grounded ? 6 : Math.max(0, (p.coyote || 0) - dt);
    if (G.pressed('jump')) p.jumpBuf = 7;
    else p.jumpBuf = Math.max(0, (p.jumpBuf || 0) - dt);

    if (p.hurtT > 0) {
      p.hurtT -= dt;
      p.state = 'hurt';
      p.vx *= 0.9;
    } else {
      if (wantLeft) { p.vx -= PC.accel; p.dir = -1; }
      else if (wantRight) { p.vx += PC.accel; p.dir = 1; }
      else {
        if (p.vx > 0) p.vx = Math.max(0, p.vx - PC.friction);
        else if (p.vx < 0) p.vx = Math.min(0, p.vx + PC.friction);
      }
      if (p.vx > PC.maxSpeed) p.vx = PC.maxSpeed;
      if (p.vx < -PC.maxSpeed) p.vx = -PC.maxSpeed;

      /* jump */
      if (p.jumpBuf > 0 && p.coyote > 0) {
        p.vy = PC.jump;
        p.grounded = false;
        p.coyote = 0;
        p.jumpBuf = 0;
        if (HC.Audio) HC.Audio.sfx('jump');
      }
      if (!G.input.jump && p.vy < -3.2) p.vy *= 0.86;

      /* attack */
      if (G.pressed('attack') && !p.atk) {
        if (p.atk === null) G.startAttack(p);
      }
      /* roll (down + special) or special */
      if (G.pressed('special')) {
        if (G.input.down && p.grounded && p.rollT <= 0) {
          p.rollT = 22;
          p.vx = p.dir * 4.2;
          p.iframes = Math.max(p.iframes, 18);
          if (HC.Audio) HC.Audio.sfx('roll');
        } else if (G.useSpecial) {
          G.useSpecial(p);
        }
      }
    }

    /* gravity */
    p.vy += PC.grav;
    if (p.vy > PC.term) p.vy = PC.term;

    /* attack progression */
    if (p.atk) {
      p.atk.t += dt;
      if (p.atk.t >= p.atk.dur) {
        p.atk = null;
      }
    }

    /* move */
    G.collide(p);

    /* animation state */
    if (p.hurtT > 0) p.state = 'hurt';
    else if (p.atk) p.state = 'atk';
    else if (!p.grounded) p.state = p.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(p.vx) > 0.25) p.state = 'run';
    else p.state = 'idle';

    /* footstep dust */
    if (p.state === 'run' && p.grounded && Math.random() < 0.12) {
      G.spawnParticles(p.x + p.w / 2, p.y + p.h, 1, { color: S.theme.pal.top2 || '#c8b48a', speed: 0.5, life: 12, size: 1, grav: 0.04 });
    }

    /* fell off the world: lose 1 hp (not instant death) and return to the last solid surface we stood on */
    if (p.y > GROUND_Y + 140) {
      G.damagePlayer(1, p.x, p.y, true);
      const safeX = (S.lastSafe && S.lastSafe.x != null) ? S.lastSafe.x : p.spawnX;
      const safeTop = (S.lastSafe && S.lastSafe.y != null) ? S.lastSafe.y : p.spawnY + PC.h;
      let rx = Math.max(8, safeX);
      /* land a little inside the surface rather than on its lip, so holding a direction
         after the respawn does not walk straight back into the same pit */
      let surf = null;
      for (const g of S.grounds) if (Math.abs(g.y - safeTop) < 1 && rx + p.w > g.x && rx < g.x + g.w) { surf = g; break; }
      if (!surf) for (const pl of S.plats) if (Math.abs(pl.y - safeTop) < 1 && rx + p.w > pl.x && rx < pl.x + pl.w) { surf = pl; break; }
      if (surf) {
        const m = Math.min(20, Math.max(0, (surf.w - p.w) / 2));
        rx = Math.min(Math.max(rx, surf.x + m), surf.x + surf.w - p.w - m);
      }
      p.x = rx;
      p.y = safeTop - PC.h;
      p.vx = 0;
      p.vy = 0;
      p.iframes = 70;
    }
  };

  /* Every player state has to resolve to a baked sprite.  Returning an
     undefined key made drawPlayer skip the hero, so Hercules vanished
     whenever he stood still (state 'idle' has no sprite called 'idle'). */
  G.heroSprite = function (p) {
    const hero = G.spr.hero;
    const lion = p.lion ? '_lion' : '';
    let name;
    switch (p.state) {
      case 'run': name = 'run' + (Math.floor(p.anim / 4) % 4); break;
      case 'atk': name = p.combo === 3 ? 'atk2' : (p.atk && p.atk.t < 6 ? 'atk0' : 'atk1'); break;
      case 'roll': name = 'roll'; break;
      case 'jump': case 'fall': case 'hurt': case 'cheer': name = p.state; break;
      default: name = 'idle' + (Math.floor(p.anim / 22) % 2); break;   /* idle0 / idle1 breath */
    }
    return hero[name + lion] || hero[name] || hero['idle0' + lion] || hero.idle0;
  };

  /* =========================================================
     render
     ========================================================= */
  const bgCache = {};
  function rng(seed) {
    let a = seed;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  function buildBg(key) {
    if (bgCache[key]) return bgCache[key];
    const t = Art.THEMES[key];
    const W = 512, H = 200;
    const rand = rng(hashStr(key));
    const mk = (h) => {
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = h;
      return cv;
    };
    /* far hills */
    const far = mk(H);
    let c = far.getContext('2d');
    c.fillStyle = t.far;
    let base = 120;
    for (let x = 0; x < W; x += 2) {
      const y = base - 26 * Math.sin((x / W) * Math.PI * 2 * 2 + 0.6) - 10 * Math.sin(x * 0.07) - 8 * Math.sin(x * 0.19 + 1.2);
      c.fillRect(x, y, 2, H - y);
    }
    /* distant snow caps / highlights */
    c.fillStyle = t.moon;
    c.globalAlpha = 0.14;
    for (let x = 0; x < W; x += 2) {
      const y = base - 26 * Math.sin((x / W) * Math.PI * 2 * 2 + 0.6) - 10 * Math.sin(x * 0.07) - 8 * Math.sin(x * 0.19 + 1.2);
      if (y < 96) c.fillRect(x, y, 2, 3);
    }
    c.globalAlpha = 1;

    /* near ridge with props */
    const near = mk(150);
    c = near.getContext('2d');
    c.fillStyle = t.near;
    for (let x = 0; x < W; x += 2) {
      const y = 96 - 18 * Math.sin((x / W) * Math.PI * 2 * 3 + 2.1) - 6 * Math.sin(x * 0.11 + 0.4);
      c.fillRect(x, y, 2, 150 - y);
    }
    if (t.kind === 'grass' || t.kind === 'garden' || t.kind === 'gold') {
      c.fillStyle = t.near;
      for (let i = 0; i < 26; i++) {
        const x = Math.floor(rand() * W);
        const h = 10 + rand() * 16;
        c.fillRect(x, 96 - h * 0.5, 2, h);
        c.fillRect(x - 3, 96 - h * 0.7, 2, h * 0.7);
        c.fillRect(x + 3, 96 - h * 0.65, 2, h * 0.65);
      }
    }
    if (t.kind === 'stone' || t.kind === 'cliff' || t.kind === 'hell') {
      c.fillStyle = t.far;
      for (let i = 0; i < 12; i++) {
        const x = Math.floor(rand() * W);
        const h = 28 + rand() * 40;
        c.fillRect(x, 96 - h, 10, h);
      }
    }
    bgCache[key] = { far, near, stars: t.star, moon: t.moon, kind: t.kind };
    return bgCache[key];
  }
  G.buildBg = buildBg;

  function drawSky(t) {
    const bands = t.sky;
    const n = 18;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const seg = f * (bands.length - 1);
      const k = Math.min(bands.length - 2, Math.floor(seg));
      const fr = seg - k;
      const a = parseHex(bands[k]), b = parseHex(bands[k + 1]);
      const r = Math.round(a[0] + (b[0] - a[0]) * fr);
      const g = Math.round(a[1] + (b[1] - a[1]) * fr);
      const bl = Math.round(a[2] + (b[2] - a[2]) * fr);
      ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + bl + ')';
      ctx.fillRect(0, Math.floor((i * CH) / n), CW, Math.ceil(CH / n) + 1);
    }
  }

  G.drawWorld = function () {
    const S = G.stage;
    if (!S) return;
    const cam = G.camera;
    const t = Art.THEMES[S.def.theme];
    const bg = buildBg(S.def.theme);

    /* sky */
    drawSky(t);

    /* stars + moon (screen space with light parallax) */
    if (t.kind !== 'snow') {
      const st = rng(hashStr(S.def.theme + 'stars'));
      ctx.fillStyle = t.star;
      for (let i = 0; i < 42; i++) {
        const x = (st() * 900 - cam.x * 0.06) % (900);
        const y = st() * CH * 0.55;
        const xx = ((x % 900) + 900) % 900 - 40;
        if (xx > -4 && xx < CW + 4) ctx.fillRect(xx | 0, y | 0, 1, 1);
      }
      const mx = CW - 46 - ((cam.x * 0.03) % 40);
      ctx.fillStyle = t.moon;
      ctx.beginPath();
      ctx.arc(mx, 34, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.sky[1];
      ctx.beginPath();
      ctx.arc(mx - 4, 31, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    /* parallax ridges anchored to the horizon (ground line) */
    const horizon = CH - 52;
    const farOff = ((cam.x * 0.25) % 512);
    for (let i = -1; i < Math.ceil(CW / 512) + 1; i++) {
      ctx.drawImage(bg.far, Math.round(i * 512 - farOff), Math.round(horizon - 160));
    }
    const nearOff = ((cam.x * 0.5) % 512);
    for (let i = -1; i < Math.ceil(CW / 512) + 1; i++) {
      ctx.drawImage(bg.near, Math.round(i * 512 - nearOff), Math.round(horizon - 116));
    }

    /* world */
    const shakeX = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake : 0;
    const shakeY = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake : 0;
    ctx.save();
    ctx.translate(-Math.round(cam.x) + Math.round(shakeX), -Math.round(cam.y) + Math.round(shakeY));

    const x0 = cam.x - 40, x1 = cam.x + CW + 40;

    /* ground */
    const gt = S.theme.ground;
    const gd = S.theme.deep || gt;
    for (const seg of S.grounds) {
      if (seg.x + seg.w < x0 || seg.x > x1) continue;
      const start = Math.floor(seg.x / 16) * 16;
      for (let x = start; x < seg.x + seg.w; x += 16) {
        ctx.drawImage(G.img(gt), x, seg.y);
        for (let y = seg.y + 16; y < seg.y + 56; y += 16) ctx.drawImage(G.img(gd), x, y);
      }
    }
    /* platforms */
    const pt = S.theme.plat;
    for (const p of S.plats) {
      if (p.x + p.w < x0 || p.x > x1) continue;
      for (let x = p.x; x < p.x + p.w; x += 16) {
        ctx.drawImage(G.img(pt), x, p.y);
        if (p.h > 16) ctx.drawImage(G.img(pt), x, p.y + 16);
      }
    }

    /* boss-arena stone walls (stage 7 palace) — the visible wall a charging beast can slam into */
    if (S.def.arenaWalls && S.arenaLeft != null) {
      const pal2 = S.theme.pal;
      const WH = 6 * 16;                       /* taller than the player's jump, so it reads as a wall */
      const WW = 32;                           /* two blocks thick: a wall, not a pillar */
      for (const side of [-1, 1]) {
        const wx = side < 0 ? S.arenaLeft - WW : S.arenaRight;
        if (wx + WW < x0 || wx > x1) continue;
        for (let bx = 0; bx < WW; bx += 16) {
          for (let y = G.GROUND_Y - WH; y < G.GROUND_Y; y += 16) {
            ctx.drawImage(G.img(gt), wx + bx, y);
          }
        }
        /* shaded inner face + coping stone */
        ctx.fillStyle = 'rgba(26,18,28,0.35)';
        ctx.fillRect(side < 0 ? wx + WW - 5 : wx, G.GROUND_Y - WH, 5, WH);
        ctx.fillStyle = pal2.propB;
        ctx.fillRect(wx - 2, G.GROUND_Y - WH - 5, WW + 4, 5);
        ctx.fillStyle = pal2.propA;
        ctx.fillRect(wx - 2, G.GROUND_Y - WH - 5, WW + 4, 2);
      }
    }

    /* decor behind entities */
    for (const d of S.decor) {
      if (d.x < x0 || d.x > x1) continue;
      const s = d.spr;
      if (!s) continue;
      G.ds(s, d.x, d.y, false, d.alpha);
    }

    /* items */
    for (const it of S.items) {
      if (it.taken) continue;
      const bob = Math.sin(G.time * 0.08 + it.x * 0.1) * 2;
      G.ds(it.spr, it.x, it.y + bob, false, 1);
    }

    /* shadows */
    for (const e of S.enemies) {
      if (e.dead) continue;
      ctx.fillStyle = 'rgba(10,6,14,0.28)';
      const w = Math.min(e.w * 0.9, 34);
      ctx.fillRect(Math.round(e.x + e.w / 2 - w / 2), Math.round(e.y + e.h - 2), w, 3);
    }
    ctx.fillStyle = 'rgba(10,6,14,0.28)';
    const p = G.player;
    if (p) ctx.fillRect(Math.round(p.x + p.w / 2 - 8), Math.round(p.y + p.h - 2), 16, 3);

    /* enemies */
    for (const e of S.enemies) {
      if (e.dead) continue;
      const alpha = e.spawnFade != null && e.spawnFade < 1 ? e.spawnFade : 1;
      if (e.hitFlash > 0 && Math.floor(e.hitFlash / 2) % 2 === 0) ctx.globalAlpha = 0.55;
      if (e.shadowOnly) ctx.globalAlpha = 0.4;
      G.ds(e.spr, e.x + e.w / 2, e.y + e.h, e.dir < 0, alpha);
      ctx.globalAlpha = 1;
    }

    /* player */
    if (p) {
      const blink = p.iframes > 0 && Math.floor(p.iframes / 3) % 2 === 0;
      if (!blink) {
        G.ds(G.heroSprite(p), p.x + p.w / 2, p.y + p.h + 1, p.dir < 0);
      }
      /* club swing arc */
      if (p.atk && p.atk.t >= 3 && p.atk.t <= 13) {
        const bx = p.x + p.w / 2 + p.dir * 8;
        const by = p.y + p.h / 2;
        ctx.strokeStyle = 'rgba(255,240,190,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const a0 = p.dir > 0 ? -1.1 : Math.PI + 1.1;
        const a1 = p.dir > 0 ? 0.9 : Math.PI - 0.9;
        ctx.arc(bx, by, p.atk.heavy ? 24 : 19, a0, a1, p.dir < 0);
        ctx.stroke();
      }
    }

    /* projectiles */
    for (const pr of S.projectiles) {
      if (pr.dead) continue;
      if (pr.spr) G.ds(pr.spr, pr.x, pr.y, pr.vx < 0);
      else {
        ctx.fillStyle = pr.color || '#ffd45a';
        ctx.fillRect(Math.round(pr.x - 3), Math.round(pr.y - 3), 6, 6);
      }
    }

    G.drawParticles();
    ctx.restore();
  };

  G.time = 0;
})();
