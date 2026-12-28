/* =========================================================
   WORLD TOWER CLIMB — game engine (Canvas 2D)
   Camera, platforms, movers, crumble beams, springs, wind,
   bolts, checkpoints, coins, particles, HUD snapshots & debug.
   ========================================================= */
(function () {
  'use strict';
  const TOWER = window.TOWER = window.TOWER || {};
  const TArt = TOWER.Art;
  const PHYS = TPhysics;
  const C = PHYS.C;
  const DATA = TOWER.Data;
  const VW = 480, VH = 270;
  const STEP = 1 / 60;
  const MAX_HEARTS = 3;
  const CRUMBLE_DELAY = 0.45;
  const CRUMBLE_REGEN = 2.4;
  const CLEAR_SHOW_DELAY = 1.5;
  /* 하드모드 낙사 기준(px): 공중 최고점과 착지 지점의 차이가 이 값 이상이면 즉시 낙사.
     data.js의 GAME_MODES 설명 문구와 같은 값을 쓴다. */
  const HARD_FALL_LETHAL_PX = (DATA && DATA.HARD_FALL_LETHAL_PX) || 120;
  /* v1.3.0 신규 모드 설정 (data.js 와 같은 값) */
  const TSUNAMI = (DATA && DATA.TSUNAMI_CONFIG) || { graceSec: 4, floodParFactor: 1.35, respawnResetBelow: 100, minWaterY: -40, hurtMarginPx: 3 };

  let hooks = {};
  let ctx = null, canvas = null;
  let rafId = 0, lastTs = 0, acc = 0, running = false;

  const Input = { left: false, right: false, jumpHeld: false, dashHeld: false, jumpQueued: false, dashQueued: false };

  const G = {
    active: false, paused: false, over: false, cleared: false, clearReported: false,
    stageIdx: -1, stage: null, t: 0, clearT: 0, clearTime: 0,
    platforms: [], coins: [], cps: [], player: null,
    camBottom: -20, baseFloor: -20, respawn: { x: 60, y: 0, platId: 0 }, lastCp: null,
    hearts: MAX_HEARTS, maxHearts: MAX_HEARTS, invuln: 0, hurtT: 0, shake: 0,
    particles: [], floaters: [],
    wind: null, tipIndex: 0, tipsShown: [],
    stats: { falls: 0, hits: 0, jumps: 0, doubleJumps: 0, dashes: 0, springs: 0 },
    boltWarned: [], fireT: 0, dustT: 0, streakT: 0,
    skin: 'classic', skinLevel: 1, ability: null,
    paint: null, items: { hat: null, back: null },
    modes: [], modeKey: 'normal', hard: false, thief: false, playSkin: 'classic', police: [],
    tsunami: false, invisible: false, waterY: -40, waterT: 0, waterSpeed: 0,
    anchorIds: [], anchors: {}, anchored: false, revealHidden: false,
    isCustom: false, customMeta: null, hazards: [],
    failCause: null
  };
  G.ability = DATA.resolveAbility('classic', 1);

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* =========================================================
     stage build
     ========================================================= */
  function buildStage(idx, customStage) {
    const stage = customStage || DATA.STAGES[idx];
    G.stage = stage;
    G.stageIdx = customStage ? -1 : idx;
    G.isCustom = !!customStage;
    G.customMeta = customStage ? (customStage.customMeta || null) : null;
    G.hazards = (stage.hazards || []).map(function (h, i) {
      return { id: i, x: h.x, y: h.y, w: h.w, h: h.h || 11 };
    });
    G.t = 0; G.clearT = 0; G.clearTime = 0; G.clearReported = false;
    G.cleared = false; G.over = false; G.paused = false; G.failCause = null;
    /* ---- active game modes (hard · thief · tsunami · invisible) ---- */
    const modeIds = Array.isArray(G.modes) ? G.modes : [];
    G.hard = modeIds.indexOf('hard') !== -1;
    G.thief = modeIds.indexOf('thief') !== -1;
    /* 쓰나미 · 투명 모드는 공식 12개 타워 전용 (나만의 스테이지/공유 스테이지는 적용하지 않는다) */
    G.tsunami = modeIds.indexOf('tsunami') !== -1 && !customStage;
    G.invisible = modeIds.indexOf('invisible') !== -1 && !customStage;
    G.modeKey = DATA.modeKey ? DATA.modeKey(modeIds) : 'normal';
    G.playSkin = G.thief ? 'thief' : G.skin;
    G.ability = DATA.resolveAbility(G.playSkin, G.playSkin === 'thief' ? 1 : (G.skinLevel || 1));
    /* HARD: always exactly 1 heart — skin bonus hearts are ignored */
    G.maxHearts = G.hard ? 1 : (MAX_HEARTS + ((G.ability && G.ability.bonusHearts) || 0));
    G.hearts = G.maxHearts; G.invuln = 0; G.hurtT = 0; G.shake = 0;
    G.particles = []; G.floaters = [];
    G.wind = null; G.tipIndex = 0; G.tipsShown = [];
    G.stats = { falls: 0, hits: 0, jumps: 0, doubleJumps: 0, dashes: 0, springs: 0 };
    G.fireT = 0; G.dustT = 0; G.streakT = 0;
    G.police = G.thief ? (DATA.policeForStage ? DATA.policeForStage(stage) : []).map(function (pc, i) {
      return {
        id: i, x: pc.x1 + (pc.x2 - pc.x1) * pc.phase, x1: pc.x1, x2: pc.x2, y: pc.y,
        h: pc.h || DATA.POLICE_H || 14, dir: pc.phase < 0.5 ? 1 : -1, speed: pc.speed, platId: pc.platId, alert: false
      };
    }) : [];
    G.boltWarned = [];

    const plats = [];
    plats.push({
      id: 0, kind: 'ground', baseX: 0, baseY: 0, x: 0, y: 0, yPrev: 0, w: VW, dx: 0, dy: 0,
      spring: false, crumble: false, slippery: false, summit: false, cp: null, move: null,
      dead: false, state: 'idle', timer: 0, shakeT: 0, bounceAnim: 0
    });
    stage.platforms.forEach(function (p, i) {
      plats.push({
        id: i + 1, kind: p.kind, baseX: p.x, baseY: p.y, x: p.x, y: p.y, yPrev: p.y, w: p.w, dx: 0, dy: 0,
        spring: !!p.spring, crumble: !!p.crumble, slippery: !!p.slippery, summit: !!p.summit,
        cp: p.cp || null, move: p.move || null, design: p.design || null,
        dead: false, state: 'idle', timer: 0, shakeT: 0, bounceAnim: 0
      });
    });
    G.platforms = plats;

    G.coins = stage.coins.map(function (c) { return { x: c.x, y: c.y, got: false }; });
    /* ---- 쓰나미 모드: 파도 높이 초기화 ---- */
    G.waterSpeed = G.tsunami && DATA.tsunamiSpeedForStage ? DATA.tsunamiSpeedForStage(stage) : 0;
    G.waterY = G.tsunami ? TSUNAMI.minWaterY : -9999;
    G.waterT = 0;
    /* ---- 투명 모드: 불투명한 기준 블록(anchor) 결정 — 인덱스/좌표 기반 고정 규칙 ---- */
    G.anchorIds = G.invisible && DATA.invisibleAnchors ? DATA.invisibleAnchors(stage) : [];
    G.anchors = {};
    if (G.invisible) {
      G.anchors[0] = true;   /* 지면도 불투명한 기준 블록 */
      G.anchorIds.forEach(function (id) { G.anchors[id] = true; });
    }
    G.anchored = G.invisible;
    G.revealHidden = G.invisible;
    G.cps = [];
    plats.forEach(function (p) {
      if (!p.cp) return;
      G.cps.push({
        name: p.cp, platId: p.id, x: Math.round(p.baseX + p.w / 2), y: p.baseY,
        active: false, index: G.cps.length
      });
    });
    G.cps.sort(function (a, b) { return a.y - b.y; });
    G.cps.forEach(function (c, i) { c.index = i; });

    G.respawn = { x: stage.start.x, y: stage.start.y, platId: 0 };
    G.lastCp = null;
    G.baseFloor = -20;
    G.camBottom = -20;

    const s = PHYS.createPlayerState(stage.start.x, stage.start.y);
    s.onGround = true; s.platformId = 0; s.coyote = C.COYOTE; s.jumpsLeft = 1; s.airDash = true;
    s.maxY = stage.start.y;
    s.airPeakY = s.y; s.lastFallDist = 0;
    G.player = s;

    Input.left = Input.right = Input.jumpHeld = Input.dashHeld = false;
    Input.jumpQueued = Input.dashQueued = false;
  }

  /* =========================================================
     particles
     ========================================================= */
  function addParticle(p) { if (G.particles.length < 260) G.particles.push(p); }
  function burst(x, y, n, colors, opts) {
    opts = opts || {};
    for (let i = 0; i < n; i++) {
      const a = (opts.angle !== undefined ? opts.angle : Math.random() * Math.PI * 2) + rnd(-0.4, 0.4);
      const sp = rnd(opts.minSpeed !== undefined ? opts.minSpeed : 30, opts.speed || 120);
      addParticle({
        kind: 'px', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: rnd(0.25, opts.life || 0.6), max: 0.6, col: colors[Math.floor(Math.random() * colors.length)],
        size: opts.size || 2, grav: opts.grav !== undefined ? opts.grav : 220, add: !!opts.add
      });
    }
  }
  function ringBurst(x, y, color) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      addParticle({ kind: 'ring', x: x, y: y, vx: Math.cos(a) * 70, vy: Math.sin(a) * 70, life: 0.3, max: 0.3, col: color, size: 2, grav: 0 });
    }
  }
  function confetti(x, y, n) {
    const cols = ['#ffd23e', '#ff5a8a', '#5ae0ff', '#8affa0', '#ffffff', '#ff8a2a', '#c88aff'];
    for (let i = 0; i < n; i++) {
      addParticle({
        kind: 'confetti', x: x + rnd(-40, 40), y: y + rnd(-10, 30),
        vx: rnd(-90, 90), vy: rnd(40, 190), life: rnd(1.0, 2.2), max: 2.2,
        col: cols[Math.floor(Math.random() * cols.length)], size: Math.random() > 0.5 ? 3 : 2, grav: 120
      });
    }
  }
  function firework(x, y) {
    const cols = [['#ffd23e', '#fff2b8'], ['#ff5a8a', '#ffc0d8'], ['#5ae0ff', '#d0f6ff'], ['#8affa0', '#e0ffe8'], ['#c88aff', '#f0e0ff']];
    const c = cols[Math.floor(Math.random() * cols.length)];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + rnd(0, 0.2), sp = rnd(40, 110);
      addParticle({ kind: 'px', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(0.5, 1.0), max: 1.0, col: i % 3 === 0 ? '#ffffff' : c[0], size: 2, grav: 90 });
    }
    addParticle({ kind: 'flash', x: x, y: y, vx: 0, vy: 0, life: 0.25, max: 0.25, col: c[1], size: 16, grav: 0 });
  }
  function updateParticles(dt) {
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.life -= dt;
      if (p.life <= 0) { G.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy -= (p.grav || 0) * dt;
      if (p.kind === 'confetti') p.vx += Math.sin((p.life * 10) + p.x) * 30 * dt;
    }
  }

  /* =========================================================
     wind
     ========================================================= */
  function gustInfo(w, t) {
    // returns {phase:'active'|'warn'|'none', dir, strength01, label}
    const tt = t - w.first;
    if (tt < 0) {
      if (-tt <= (w.warn || 0.8)) return { phase: 'warn', dir: 1, strength: 0, label: w.label || '강풍' };
      return null;
    }
    const idx = Math.floor(tt / w.period);
    const u = tt - idx * w.period;
    const dir = idx % 2 === 0 ? 1 : -1;
    if (u < w.duration) {
      return { phase: 'active', dir: dir, strength: Math.min(1, 0.35 + u / 0.3), label: w.label || '강풍' };
    }
    if (u > w.period - (w.warn || 0.8)) {
      return { phase: 'warn', dir: (idx + 1) % 2 === 0 ? 1 : -1, strength: 0, label: w.label || '강풍' };
    }
    return null;
  }
  function windAt(stage, y, t) {
    if (stage.wind) {
      const info = gustInfo(stage.wind, t);
      if (!info) return { accel: 0, max: stage.wind.max, dir: 1, phase: 'none', strength: 0, label: '' };
      return { accel: info.phase === 'active' ? stage.wind.strength * info.dir * info.strength : 0, max: stage.wind.max, dir: info.dir, phase: info.phase, strength: info.phase === 'active' ? info.strength : 0, label: info.label };
    }
    if (stage.windZones && stage.windZones.length) {
      let zone = null;
      for (let i = 0; i < stage.windZones.length; i++) {
        if (y >= stage.windZones[i].yMin) zone = stage.windZones[i];
      }
      if (!zone) return { accel: 0, max: 30, dir: 1, phase: 'none', strength: 0, label: '' };
      const info = gustInfo(zone, t);
      if (!info) return { accel: 0, max: zone.max, dir: 1, phase: 'none', strength: 0, label: '' };
      return { accel: info.phase === 'active' ? zone.strength * info.dir * info.strength : 0, max: zone.max, dir: info.dir, phase: info.phase, strength: info.phase === 'active' ? info.strength : 0, label: info.label, color: zone.color || '#ffffff' };
    }
    return { accel: 0, max: 30, dir: 1, phase: 'none', strength: 0, label: '' };
  }

  /* =========================================================
     bolts
     ========================================================= */
  function boltState(b, t) {
    let local = (t + b.offset) % b.period;
    if (local < 0) local += b.period;
    if (local < b.warn) return { phase: 'warn', y: b.y };
    const drop = (local - b.warn) * b.speed;
    if (drop > b.fall) return { phase: 'gone', y: b.y };
    return { phase: 'fall', y: b.y - drop };
  }

  /* =========================================================
     game flow helpers
     ========================================================= */
  function camMaxFor(stage) { return Math.max(0, stage.heightPx - 205); }
  function camTarget() { return clamp(G.player.y - 110, G.baseFloor, camMaxFor(G.stage)); }

  function resetCrumble() {
    G.platforms.forEach(function (p) {
      if (!p.crumble) return;
      p.state = 'idle'; p.dead = false; p.timer = 0; p.shakeT = 0;
    });
  }

  function respawnPlayer() {
    const p = G.player;
    p.x = G.respawn.x; p.y = G.respawn.y; p.vx = 0; p.vy = 0;
    p.onGround = true; p.platformId = -1; p.coyote = C.COYOTE; p.jumpsLeft = 1;
    p.usedDouble = false; p.dashT = 0; p.dashCd = 0; p.airDash = true; p.windV = 0; p.slippery = false;
    p.lastLandId = -1; p.airPeakY = p.y; p.lastFallDist = 0;
    G.invuln = 1.6 * ((G.ability && G.ability.invulnMul) || 1); G.hurtT = 0.35;
    /* 쓰나미 모드: 부활한 체크포인트(또는 시작점) 아래로 파도를 물러나게 해 연속 익사를 막는다 */
    if (G.tsunami) {
      G.waterY = Math.max(TSUNAMI.minWaterY, Math.min(G.waterY, G.respawn.y - TSUNAMI.respawnResetBelow));
    }
    resetCrumble();
    G.camBottom = camTarget();
    ringBurst(p.x, p.y + 8, '#8affc0');
    burst(p.x, p.y + 8, 12, ['#8affc0', '#ffffff', '#ffd23e'], { speed: 100, grav: 120 });
  }

  /* 투명 모드: 플레이어가 불투명한 기준 블록 위에 서 있을 때만 나머지 발판이 보인다. */
  function updateInvisibleState() {
    if (!G.invisible || !G.player) { G.anchored = false; G.revealHidden = false; return; }
    const p = G.player;
    G.anchored = !!(p.onGround && G.anchors && G.anchors[p.platformId]);
    G.revealHidden = G.anchored;
  }

  function loseHeart(cause, opts) {
    if (G.cleared || G.over || G.invuln > 0 || !G.active) return;
    G.hearts = Math.max(0, G.hearts - 1);
    if (cause === 'fall') G.stats.falls++; else G.stats.hits++;
    G.shake = 0.35;
    TOWER.Audio.play(cause === 'fall' ? 'fall' : 'hurt');
    burst(G.player.x, G.player.y + 8, 16, ['#ff5a4a', '#ffd23e', '#ffffff'], { speed: 130, grav: 200 });
    if (G.hearts <= 0) {
      G.over = true; G.failCause = cause;
      TOWER.Audio.play('fail');
      if (hooks.onFail) hooks.onFail(resultSummary('fail', cause));
      return;
    }
    /* Thief mode police touch: lose 1 heart, get knocked back away from the
       cop and become briefly invulnerable (no teleport back to checkpoint). */
    if (cause === 'police') {
      const p = G.player;
      const cop = opts && opts.cop;
      const push = cop ? (p.x >= cop.x ? 1 : -1) : -p.face;
      p.vx = push * 190; p.vy = 175;
      p.onGround = false; p.platformId = -1; p.coyote = 0; p.jumpsLeft = 1; p.usedDouble = false;
      p.dashT = 0; p.airDash = true; p.slippery = false;
      G.invuln = 1.7 * ((G.ability && G.ability.invulnMul) || 1); G.hurtT = 0.45;
      ringBurst(p.x, p.y + 8, '#ffd23e');
      return;
    }
    respawnPlayer();
  }

  function triggerClear() {
    if (G.cleared) return;
    G.cleared = true; G.clearT = 0; G.clearTime = G.t;
    G.player.vx = 0; G.player.vy = 0;
    TOWER.Audio.play('clear');
    confetti(G.player.x, G.player.y + 20, 46);
    firework(G.stage.goal.x - 60, G.stage.goal.y + 60);
    firework(G.stage.goal.x + 60, G.stage.goal.y + 80);
  }

  function resultSummary(kind, cause) {
    const st = G.stage;
    const total = G.coins.length;
    const got = G.coins.filter(function (c) { return c.got; }).length;
    let stars = 0;
    if (kind === 'clear') {
      stars = 1;
      if (got >= Math.ceil(total * 0.6)) stars = 2;
      if (got >= Math.ceil(total * 0.8) && G.clearTime <= st.star3Time) stars = 3;
    }
    return {
      kind: kind, cause: cause || null,
      stageId: st.id, stageIdx: G.stageIdx, stageNo: st.no, stageName: st.name, stageCity: st.city,
      time: kind === 'clear' ? G.clearTime : G.t,
      coins: got, totalCoins: total, hearts: G.hearts, maxHearts: G.maxHearts, stars: stars,
      parTime: st.parTime, star3Time: st.star3Time,
      falls: G.stats.falls, hits: G.stats.hits, heightM: st.heightM,
      custom: !!G.isCustom, customMeta: G.customMeta, author: st.author || '',
      modes: G.modes.slice(), modeKey: G.modeKey, hard: G.hard, thief: G.thief, playSkin: G.playSkin,
      tsunami: !!G.tsunami, invisible: !!G.invisible,
      maxAltM: Math.round(Math.min(st.heightPx, G.player.maxY) / st.heightPx * st.heightM)
    };
  }

  /* =========================================================
     update
     ========================================================= */
  function update(dt) {
    const stage = G.stage;
    const p = G.player;

    if (G.cleared) {
      G.clearT += dt;
      G.fireT -= dt;
      if (G.fireT <= 0) {
        G.fireT = 0.38;
        firework(rnd(60, VW - 60), rnd(G.camBottom + 120, G.camBottom + 250));
      }
      if (G.clearT >= CLEAR_SHOW_DELAY && !G.clearReported) {
        G.clearReported = true;
        if (hooks.onClear) hooks.onClear(resultSummary('clear'));
      }
    } else if (!G.over) {
      G.t += dt;
      /* ---- 쓰나미 모드: 유예 뒤부터 파도가 일정 속도로 차오른다 ---- */
      if (G.tsunami) {
        G.waterT += dt;
        if (G.waterT > TSUNAMI.graceSec) {
          G.waterY = Math.min(G.stage.heightPx + 90, G.waterY + G.waterSpeed * dt);
        }
      }
    }

    if (G.over) { updateParticles(dt); return; }

    /* ---- movers ---- */
    for (let i = 0; i < G.platforms.length; i++) {
      const pl = G.platforms[i];
      if (!pl.move) continue;
      const k = DATA.moverK(pl, G.t);
      const nx = pl.baseX + (pl.move.toX - pl.baseX) * k;
      const ny = pl.baseY + (pl.move.toY - pl.baseY) * k;
      pl.yPrev = pl.y;
      pl.dx = nx - pl.x; pl.dy = ny - pl.y;
      pl.x = nx; pl.y = ny;
      if (p.onGround && p.platformId === pl.id && !G.cleared) {
        p.x = clamp(p.x + pl.dx, C.W / 2, VW - C.W / 2);
        p.y += pl.dy;
      }
    }

    /* ---- crumble beams ---- */
    for (let i = 0; i < G.platforms.length; i++) {
      const pl = G.platforms[i];
      if (pl.bounceAnim > 0) pl.bounceAnim = Math.max(0, pl.bounceAnim - dt);
      if (!pl.crumble) continue;
      if (pl.state === 'shake') {
        pl.timer -= dt;
        pl.shakeT = Math.max(0, pl.timer);
        if (pl.timer <= 0) {
          pl.state = 'broken'; pl.timer = CRUMBLE_REGEN; pl.dead = true; pl.shakeT = 0;
          TOWER.Audio.play('crumble');
          for (let k = 0; k < 12; k++) {
            addParticle({ kind: 'px', x: pl.x + rnd(4, pl.w - 4), y: pl.y + rnd(0, 6), vx: rnd(-30, 30), vy: rnd(-20, 60), life: rnd(0.4, 0.9), max: 0.9, col: k % 2 ? '#9a5a2a' : '#5e3418', size: 2, grav: 320 });
          }
          if (p.platformId === pl.id) { p.onGround = false; p.platformId = -1; p.coyote = 0; p.slippery = false; }
        }
      } else if (pl.state === 'broken') {
        pl.timer -= dt;
        if (pl.timer <= 0) {
          pl.state = 'idle'; pl.dead = false; pl.timer = 0;
          TOWER.Audio.play('regen');
          burst(pl.x + pl.w / 2, pl.y + 4, 8, ['#ffe9a6', '#d8a878'], { speed: 50, grav: 120, life: 0.4 });
        }
      }
    }

    if (G.cleared) { updateParticles(dt); updateCamera(dt); return; }

    /* ---- wind ---- */
    const wind = windAt(stage, p.y, G.t);
    G.wind = wind.phase === 'none' ? null : wind;

    /* ---- input & physics ---- */
    if (G.invuln > 0) G.invuln = Math.max(0, G.invuln - dt);
    if (G.hurtT > 0) G.hurtT = Math.max(0, G.hurtT - dt);
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt);

    const dir = (Input.right ? 1 : 0) - (Input.left ? 1 : 0);
    const inp = {
      dir: dir, jumpPressed: Input.jumpQueued, dashPressed: Input.dashQueued,
      wind: wind.accel, windMax: wind.max, mods: G.ability
    };
    Input.jumpQueued = false; Input.dashQueued = false;

    const prevVy = p.vy;
    const wasAir = !p.onGround;
    const ev = PHYS.step(p, inp, G.platforms, dt, VW);
    updateInvisibleState();

    /* ---- 쓰나미 모드: 물이 발에 닿으면 익사 (체크포인트로 복귀 · 파도 후퇴) ----
       hard 모드(하트 1개)와 함께면 즉시 실패한다. */
    if (G.tsunami && !G.cleared && !G.over && p.y <= G.waterY + TSUNAMI.hurtMarginPx) {
      loseHeart('water');
      if (G.over) return;
    }

    /* ---- hard-mode fall tracking: airPeakY = highest altitude while airborne ----
       Reset while grounded; on a landing step (wasAir && onGround) the drop
       from the air peak to the landing spot is the fall distance. Springs keep
       the climber airborne (no 'land' event) so a full bounce is never scored
       until the climber actually lands on a platform. */
    let landedFallDist = 0;
    if (p.onGround) {
      if (wasAir) {
        landedFallDist = p.airPeakY - p.y;
        p.lastFallDist = landedFallDist;
      }
      p.airPeakY = p.y;
    } else if (p.y > p.airPeakY) {
      p.airPeakY = p.y;
    }

    for (let i = 0; i < ev.length; i++) {
      const e = ev[i];
      if (e === 'jump') {
        G.stats.jumps++;
        TOWER.Audio.play('jump');
        burst(p.x, p.y, 5, ['#f4f0e4', '#8aa4d8'], { speed: 45, grav: 60, life: 0.3, angle: -Math.PI / 2 });
      } else if (e === 'djump') {
        G.stats.doubleJumps++;
        TOWER.Audio.play('djump');
        ringBurst(p.x, p.y + 4, '#8fe8ff');
        burst(p.x, p.y, 6, ['#8fe8ff', '#ffffff'], { speed: 60, grav: 30, life: 0.35 });
      } else if (e === 'dash') {
        G.stats.dashes++;
        TOWER.Audio.play('dash');
        for (let k = 0; k < 6; k++) {
          addParticle({ kind: 'px', x: p.x - p.vx * 0.02 * k, y: p.y + rnd(2, 14), vx: -p.vx * 0.4, vy: rnd(-10, 10), life: 0.22, max: 0.22, col: '#ffffff', size: 2, grav: 0 });
        }
      } else if (e === 'spring') {
        G.stats.springs++;
        TOWER.Audio.play('spring');
        const sp = G.platforms[p.lastLandId];
        if (sp) sp.bounceAnim = 0.26;
        ringBurst(p.x, p.y, '#ffe14a');
        burst(p.x, p.y, 10, ['#ffe14a', '#fff6cf', '#ff8a2a'], { speed: 110, grav: 120, life: 0.45 });
        p.maxY = Math.max(p.maxY, p.y);
      } else if (e === 'land') {
        const pl = G.platforms[p.lastLandId];
        if (pl) {
          if (pl.crumble && pl.state === 'idle') {
            pl.state = 'shake'; pl.timer = CRUMBLE_DELAY; pl.shakeT = CRUMBLE_DELAY;
            TOWER.Audio.play('crack');
          }
          if (prevVy < -240) {
            TOWER.Audio.play('land');
            burst(p.x, p.y, 5, ['#f4f0e4', '#c8c8e0'], { speed: 45, grav: 80, life: 0.28, angle: -Math.PI / 2 });
          }
        }
      }
    }

    /* ---- hard mode: a fall from a high spot is instantly lethal ----
       Only when hard mode is ON (normal · thief-only never apply this).
       With 1 heart in hard mode, loseHeart('fall') ends the run at once. */
    if (G.hard && wasAir && p.onGround && landedFallDist >= HARD_FALL_LETHAL_PX && !G.cleared) {
      loseHeart('fall');
      if (G.over) return;
    }

    /* ---- thief mode patrol police ---- */
    if (G.thief && G.police.length && !G.cleared && !G.over) {
      for (let i = 0; i < G.police.length; i++) {
        const cop = G.police[i];
        cop.x += cop.dir * cop.speed * dt;
        if (cop.x <= cop.x1) { cop.x = cop.x1; cop.dir = 1; }
        else if (cop.x >= cop.x2) { cop.x = cop.x2; cop.dir = -1; }
        cop.alert = Math.abs(cop.x - p.x) < 68 && Math.abs(cop.y - p.y) < 60;
      }
      if (G.invuln <= 0) {
        for (let i = 0; i < G.police.length; i++) {
          const cop = G.police[i];
          if (PHYS.rectsOverlap(p.x - C.W / 2, p.y, C.W, C.H, cop.x - 5, cop.y, 10, cop.h)) {
            loseHeart('police', { cop: cop });
            break;
          }
        }
        if (G.over) return;
      }
    }

    /* ---- custom stage hazard blocks (가시 블록) ---- */
    if (G.hazards.length && G.invuln <= 0 && !G.cleared && !G.over) {
      for (let i = 0; i < G.hazards.length; i++) {
        const hz = G.hazards[i];
        if (PHYS.rectsOverlap(p.x - C.W / 2, p.y, C.W, C.H, hz.x, hz.y, hz.w, hz.h)) {
          loseHeart('spike');
          if (G.over) return;
          break;
        }
      }
    }

    /* ---- coins ---- */
    for (let i = 0; i < G.coins.length; i++) {
      const c = G.coins[i];
      if (c.got) continue;
      if (PHYS.rectsOverlap(p.x - C.W / 2, p.y, C.W, C.H, c.x - 4, c.y - 4, 8, 8)) {
        c.got = true;
        TOWER.Audio.play('coin');
        burst(c.x, c.y, 8, ['#ffe14a', '#fff6cf', '#ffb81a'], { speed: 70, grav: 60, life: 0.4 });
        if (hooks.onCoin) hooks.onCoin(c);
      }
    }

    /* ---- checkpoints (disabled in hard mode) ---- */
    if (p.onGround && !G.hard) {
      for (let i = 0; i < G.cps.length; i++) {
        const cp = G.cps[i];
        if (cp.active) continue;
        if (p.platformId === cp.platId) {
          cp.active = true;
          G.lastCp = cp;
          G.respawn = { x: cp.x, y: cp.y, platId: cp.platId };
          G.baseFloor = Math.max(G.baseFloor, cp.y - 118);
          TOWER.Audio.play('checkpoint');
          ringBurst(cp.x, cp.y - 16, '#28c878');
          burst(cp.x, cp.y - 14, 18, ['#28c878', '#8affc0', '#fff2b8'], { speed: 110, grav: 120, life: 0.6 });
          if (hooks.onCheckpoint) hooks.onCheckpoint({ name: cp.name, y: cp.y, index: cp.index });
        }
      }
    }

    /* ---- falling bolts ---- */
    if (stage.bolts.length) {
      for (let i = 0; i < stage.bolts.length; i++) {
        const b = stage.bolts[i];
        const bs = boltState(b, G.t);
        if (bs.phase === 'warn' && !G.boltWarned[i]) {
          G.boltWarned[i] = true;
          if (Math.abs(b.x - p.x) < 120 && b.y > G.camBottom - 10 && b.y < G.camBottom + VH + 20) TOWER.Audio.play('boltWarn');
        } else if (bs.phase !== 'warn') {
          G.boltWarned[i] = false;
        }
        if (bs.phase === 'fall' && G.invuln <= 0) {
          if (PHYS.rectsOverlap(p.x - C.W / 2, p.y, C.W, C.H, b.x - 3, bs.y - 6, 6, 11)) {
            TOWER.Audio.play('hit');
            loseHeart('bolt');
            if (G.over) return;
          }
        }
      }
    }

    /* ---- goal ---- */
    const g = stage.goal;
    if (p.x + 5 > g.x - 9 && p.x - 5 < g.x + 9 && p.y + C.H > g.y && p.y < g.y + 28) {
      triggerClear();
    }

    /* ---- fall out of the climbable zone ---- */
    if (!G.cleared && p.y < G.baseFloor - 14) {
      loseHeart('fall');
      if (G.over) return;
    }

    /* ---- hints / tips ---- */
    if (stage.tips && G.tipIndex < stage.tips.length) {
      const tip = stage.tips[G.tipIndex];
      if (p.y >= tip.y) {
        G.tipIndex++;
        if (hooks.onTip) hooks.onTip(tip.text);
      }
    }

    /* ---- wind particles / streaks ---- */
    if (G.wind && G.wind.phase === 'active') {
      G.streakT -= dt;
      if (G.streakT <= 0) {
        G.streakT = 0.03;
        const dirx = G.wind.dir;
        addParticle({
          kind: 'streak', x: dirx > 0 ? rnd(-20, VW * 0.5) : rnd(VW * 0.5, VW + 20), y: rnd(G.camBottom, G.camBottom + VH),
          vx: dirx * rnd(200, 340), vy: rnd(-20, 20), life: rnd(0.5, 0.9), max: 0.9, col: G.wind.color || '#ffffff', size: rnd(10, 26), grav: 0
        });
      }
    }

    updateParticles(dt);
    updateCamera(dt);
  }

  function updateCamera(dt) {
    const target = camTarget();
    const d = target - G.camBottom;
    if (Math.abs(d) > 0.05) G.camBottom += d * Math.min(1, dt * 8);
  }

  /* =========================================================
     render
     ========================================================= */
  function playerStateNow() {
    const p = G.player;
    if (G.cleared) return 'cheer';
    if (G.hurtT > 0) return 'hurt';
    if (p.dashT > 0) return 'dash';
    if (!p.onGround) {
      if (p.usedDouble && p.vy > -40) return 'doublejump';
      return p.vy > 0 ? 'jump' : 'fall';
    }
    if (Math.abs(p.vx) > 12) return 'run';
    return 'idle';
  }

  function render() {
    if (!ctx || !G.stage) return;
    ctx.imageSmoothingEnabled = false;
    const stage = G.stage, p = G.player;
    const shakeX = G.shake > 0 ? Math.round(rnd(-3, 3) * (G.shake / 0.35)) : 0;
    const shakeY = G.shake > 0 ? Math.round(rnd(-2, 2) * (G.shake / 0.35)) : 0;
    const cam = G.camBottom;

    TArt.drawBackdrop(ctx, stage, cam, G.cleared ? G.t + G.clearT : G.t);

    ctx.save();
    ctx.translate(shakeX, shakeY);
    const SY = function (alt) { return VH - (alt - cam); };

    /* ground */
    const gsy = SY(0);
    if (gsy < VH) {
      const cols = {
        namsan: ['#3a8a5a', '#1c3a2c', '#12261e'],
        eiffel: ['#8a7a9a', '#3a2c4e', '#241a34'],
        tokyo: ['#4a5a9a', '#1c2450', '#101634'],
        taipei: ['#3aa89a', '#123a44', '#0a2430'],
        guangzhou: ['#e08a5a', '#4a2434', '#281420'],
        onewtc: ['#7fa8e0', '#1a2a5c', '#0e1838'],
        lotte: ['#3a6ab0', '#142a5c', '#0a1838'],
        pingan: ['#c8d4ec', '#22304e', '#121a30'],
        makkah: ['#d8a860', '#4a3030', '#2a1a20'],
        shanghai: ['#5f8ad8', '#152654', '#0c1834'],
        merdeka: ['#5fd8c8', '#123a4a', '#0a2230'],
        burj: ['#b8c8e8', '#1c2c54', '#101a36']
      }[stage.id] || ['#6a6a8a', '#2a2a44', '#1a1a2c'];
      if (stage.custom && DATA.customDesignMeta) {
        const dm = DATA.customDesignMeta(stage.customDesign);
        if (dm && dm.colors) { cols[0] = dm.colors.top; cols[1] = dm.colors.dark; cols[2] = dm.colors.dark; }
      }
      TArt.rect(ctx, 0, gsy, VW, VH - gsy + 4, cols[1]);
      TArt.rect(ctx, 0, gsy, VW, 4, cols[0]);
      TArt.rect(ctx, 0, gsy + 4, VW, 2, cols[2]);
      for (let x = 8; x < VW; x += 24) TArt.rect(ctx, x, gsy + 8, 8, 2, cols[2]);
    }

    /* platforms */
    for (let i = 0; i < G.platforms.length; i++) {
      const pl = G.platforms[i];
      if (pl.id === 0 || pl.dead) continue;
      const sy = SY(pl.y);
      if (sy < -26 || sy > VH + 26) continue;
      if (G.invisible) {
        const isAnchor = !!G.anchors[pl.id];
        if (isAnchor) {
          TArt.drawPlatform(ctx, pl, pl.x, sy, G.t);
          TArt.drawAnchorMark(ctx, pl.x, sy, pl.w, G.t, pl.id);
        } else if (G.revealHidden) {
          if (TArt.drawGhostPlatform) TArt.drawGhostPlatform(ctx, pl, pl.x, sy, G.t);
          else {
            ctx.save(); ctx.globalAlpha = 0.32;
            TArt.drawPlatform(ctx, pl, pl.x, sy, G.t);
            ctx.restore();
          }
        }
        continue;
      }
      TArt.drawPlatform(ctx, pl, pl.x, sy, G.t);
    }

    /* custom stage hazard blocks (가시) */
    for (let i = 0; i < G.hazards.length; i++) {
      const hz = G.hazards[i];
      const hy = SY(hz.y);
      if (hy < -24 || hy > VH + 24) continue;
      TArt.drawSpike(ctx, hz.x, hy, hz.w, G.t, i);
    }

    /* checkpoints */
    for (let i = 0; i < G.cps.length; i++) {
      const cp = G.cps[i];
      const sy = SY(cp.y);
      if (sy < -40 || sy > VH + 30) continue;
      TArt.drawCheckpoint(ctx, cp.x, sy, cp.active, G.t, G.hard);
    }

    /* goal flag */
    const goal = stage.goal;
    const gsy2 = SY(goal.y);
    if (gsy2 > -60 && gsy2 < VH + 20) TArt.drawGoal(ctx, goal.x, gsy2, G.cleared, G.t + G.clearT);

    /* coins */
    for (let i = 0; i < G.coins.length; i++) {
      const c = G.coins[i];
      if (c.got) continue;
      const sy = SY(c.y);
      if (sy < -12 || sy > VH + 12) continue;
      TArt.drawCoin(ctx, c.x, sy, G.t, i);
    }

    /* bolts */
    for (let i = 0; i < stage.bolts.length; i++) {
      const b = stage.bolts[i];
      const bs = boltState(b, G.t);
      if (bs.phase === 'gone') continue;
      const sy = SY(bs.y);
      if (sy < -20 || sy > VH + 24) continue;
      TArt.drawBolt(ctx, b.x, sy, bs.phase === 'warn', G.t);
      if (bs.phase === 'warn') {
        // guide line where it will fall
        ctx.fillStyle = 'rgba(255, 225, 74, 0.25)';
        for (let yy = sy + 4; yy < Math.min(VH, SY(bs.y - b.fall)); yy += 6) ctx.fillRect(Math.round(b.x), Math.round(yy), 1, 2);
      }
    }

    /* thief-mode patrol police */
    if (G.thief && G.police.length) {
      for (let i = 0; i < G.police.length; i++) {
        const cop = G.police[i];
        const sy = SY(cop.y);
        if (sy < -26 || sy > VH + 26) continue;
        TArt.drawPolice(ctx, cop.x, sy, cop.dir >= 0 ? 1 : -1, G.t, !!cop.alert);
      }
    }

    /* particles behind player (rings, streaks, flashes) */
    for (let i = 0; i < G.particles.length; i++) {
      const q = G.particles[i];
      const sy = SY(q.y);
      if (sy < -30 || sy > VH + 30) continue;
      const a = Math.max(0, Math.min(1, q.life / q.max));
      if (q.kind === 'streak') {
        ctx.globalAlpha = 0.35 * a;
        TArt.rect(ctx, q.x, sy, q.size, 1, q.col);
        ctx.globalAlpha = 1;
      } else if (q.kind === 'flash') {
        ctx.globalAlpha = a * 0.8;
        TArt.disc(ctx, q.x, sy, Math.round(q.size * (1.2 - a * 0.6)), q.col);
        ctx.globalAlpha = 1;
      } else if (q.kind === 'ring') {
        TArt.rect(ctx, q.x - q.size / 2, sy - q.size / 2, q.size, q.size, q.col);
      } else {
        TArt.rect(ctx, q.x, sy, q.size, q.size, q.col);
      }
    }

    /* player */
    const psy = SY(p.y);
    const blink = G.invuln > 0 && !G.cleared;
    const state = playerStateNow();
    const animT = G.cleared ? G.clearT : (state === 'run' ? G.t : G.t);
    const drawSkin = G.playSkin || G.skin;
    TArt.drawClimber(ctx, p.x, psy, p.face >= 0 ? 1 : -1, state, animT, {
      blink: blink, blinkT: G.t, skin: drawSkin, paint: G.paint, items: G.items
    });
    /* 쓰나미 모드: 물을 플레이어 위에 반투명하게 덮어 잠긴 부분까지 보이게 한다 */
    if (G.tsunami && TArt.drawTsunami) {
      TArt.drawTsunami(ctx, SY(G.waterY), G.t, VW, VH, G);
    }
    ctx.restore();
    /* fusion (합성) aura around the climber — stronger with each level */
    TArt.drawFusionAura(ctx, p.x, psy, (G.ability && G.ability.level) || 1, G.cleared ? G.t + G.clearT : G.t);

    /* wind direction banner inside canvas (large arrow chevrons) */
    if (G.wind && G.wind.phase === 'active' && !G.cleared) {
      const blinkOn = Math.floor(G.t * 8) % 2 === 0;
      if (blinkOn) {
        const dirx = G.wind.dir;
        const bx = dirx > 0 ? 14 : VW - 14;
        for (let k = 0; k < 3; k++) {
          const off = k * 10;
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.fillRect(dirx > 0 ? bx + off : bx - off - 8, 111, 8, 3);
          ctx.fillRect(dirx > 0 ? bx + off - 3 : bx - off - 8, 107, 3, 11);
        }
      }
    }
  }

  /* =========================================================
     snapshot / debug
     ========================================================= */
  function snapshot() {
    if (!G.stage) return { active: false };
    const st = G.stage, p = G.player;
    const got = G.coins.filter(function (c) { return c.got; }).length;
    return {
      active: G.active, paused: G.paused, over: G.over, cleared: G.cleared, skin: G.skin, skinLevel: G.skinLevel,
      paint: G.paint ? { cap: G.paint.cap ? G.paint.cap.color : null, jacket: G.paint.jacket ? G.paint.jacket.color : null, scarf: G.paint.scarf ? G.paint.scarf.color : null } : null,
      items: { hat: (G.items && G.items.hat) || null, back: (G.items && G.items.back) || null },
      playSkin: G.playSkin || G.skin, modes: G.modes.slice(), modeKey: G.modeKey, hard: !!G.hard, thief: !!G.thief,
      checkpointsDisabled: !!G.hard,
      tsunamiActive: !!G.tsunami, invisibleActive: !!G.invisible,
      tsunami: G.tsunami ? {
        active: true, waterY: +G.waterY.toFixed(1),
        waterM: Math.max(0, Math.round(Math.max(0, G.waterY) / st.heightPx * st.heightM)),
        speed: +G.waterSpeed.toFixed(3), graceSec: TSUNAMI.graceSec,
        graceLeft: +Math.max(0, TSUNAMI.graceSec - G.waterT).toFixed(2),
        hurtMarginPx: TSUNAMI.hurtMarginPx, floodParFactor: TSUNAMI.floodParFactor
      } : { active: false, waterY: -9999 },
      invisible: G.invisible ? {
        active: true, reveal: !!G.revealHidden, anchored: !!G.anchored,
        anchors: G.anchorIds.slice(), anchorCount: G.anchorIds.length,
        playerPlatformId: p.platformId, onGround: p.onGround
      } : { active: false, reveal: false, anchored: false, anchors: [], anchorCount: 0 },
      police: G.police.map(function (c) { return { x: +c.x.toFixed(1), y: c.y, x1: c.x1, x2: c.x2, dir: c.dir, alert: !!c.alert, platId: c.platId }; }),
      ability: G.ability ? { id: G.ability.id, name: G.ability.name, level: G.ability.level, speedMul: +G.ability.speedMul.toFixed(3), jumpMul: +G.ability.jumpMul.toFixed(3), windResist: +G.ability.windResist.toFixed(3), invulnMul: +G.ability.invulnMul.toFixed(3), iceGrip: +G.ability.iceGrip.toFixed(3), bonusHearts: G.ability.bonusHearts, coinBonus: G.ability.coinBonus, glide: +((G.ability.glide !== undefined ? G.ability.glide : 1)).toFixed(3) } : null,
      stageIdx: G.stageIdx, stageId: st.id, stageNo: st.no, stageName: st.name, stageCity: st.city,
      custom: !!G.isCustom, customMeta: G.customMeta, hazards: G.hazards.length,
      heightM: st.heightM, heightPx: st.heightPx,
      hardFallLimitPx: HARD_FALL_LETHAL_PX, failCause: G.failCause || null,
      altitudePx: Math.round(p.y), altitudeM: Math.min(st.heightM, Math.max(0, Math.round((p.y / st.heightPx) * st.heightM))),
      progress: Math.max(0, Math.min(1, p.y / st.heightPx)),
      time: +G.t.toFixed(2), clearTime: G.cleared ? +G.clearTime.toFixed(2) : null,
      hearts: G.hearts, maxHearts: G.maxHearts,
      coins: got, totalCoins: G.coins.length,
      checkpoint: G.lastCp ? { name: G.lastCp.name, y: G.lastCp.y, index: G.lastCp.index } : null,
      checkpoints: G.cps.map(function (c) { return { name: c.name, x: c.x, y: c.y, active: c.active }; }),
      wind: G.wind ? { phase: G.wind.phase, dir: G.wind.dir, label: G.wind.label, strength: +G.wind.strength.toFixed(2), color: G.wind.color || '#ffffff' } : null,
      player: {
        x: +p.x.toFixed(1), y: +p.y.toFixed(1), vx: +p.vx.toFixed(1), vy: +p.vy.toFixed(1),
        onGround: p.onGround, platformId: p.platformId, jumpsLeft: p.jumpsLeft, usedDouble: p.usedDouble,
        dashCd: +p.dashCd.toFixed(2), dashT: +p.dashT.toFixed(2), slippery: p.slippery, airDash: p.airDash,
        windV: +p.windV.toFixed(1), maxY: +p.maxY.toFixed(1),
        airPeakY: +(+p.airPeakY || 0).toFixed(1), lastFallDist: +(p.lastFallDist || 0).toFixed(1),
        invuln: +G.invuln.toFixed(2), state: playerStateNow(), face: p.face
      },
      camBottom: +G.camBottom.toFixed(1), floorY: G.baseFloor,
      respawn: { x: G.respawn.x, y: G.respawn.y },
      bolts: st.bolts.map(function (b) { const bs = boltState(b, G.t); return { x: b.x, phase: bs.phase, y: +bs.y.toFixed(1) }; }),
      crumble: G.platforms.filter(function (pl) { return pl.crumble; }).map(function (pl) { return { id: pl.id, state: pl.state, dead: pl.dead, timer: +pl.timer.toFixed(2) }; }),
      movers: G.platforms.filter(function (pl) { return pl.move; }).map(function (pl) { return { id: pl.id, x: +pl.x.toFixed(1), y: +pl.y.toFixed(1) }; }),
      platformStats: { total: G.platforms.length - 1, movers: G.platforms.filter(function (pl) { return pl.move; }).length },
      particles: G.particles.length, stats: Object.assign({}, G.stats)
    };
  }

  /* =========================================================
     public API
     ========================================================= */
  function init(canvasEl, h) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    hooks = h || {};
    if (!running) {
      running = true;
      lastTs = 0;
      rafId = requestAnimationFrame(frame);
    }
  }

  function frame(ts) {
    rafId = requestAnimationFrame(frame);
    if (!lastTs) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (dt > 0.1) dt = 0.1;
    if (!G.active) return;
    if (!G.paused && !G.over) {
      acc += dt;
      let steps = 0;
      while (acc >= STEP && steps < 4) {
        update(STEP);
        acc -= STEP;
        steps++;
        if (G.paused || G.over) break;
      }
      if (steps === 4) acc = 0;
    } else if (G.over) {
      updateParticles(Math.min(dt, 0.05));
    }
    render();
    if (hooks.onHud) hooks.onHud(snapshot());
  }

  function startStage(idx) {
    if (idx < 0 || idx >= DATA.STAGES.length) return false;
    G.active = true;
    buildStage(idx);
    acc = 0; lastTs = 0;
    if (hooks.onStageStart) hooks.onStageStart(DATA.STAGES[idx], snapshot());
    return true;
  }

  /* 나만의 스테이지 · 공유 스테이지 — buildCustomStageData() 결과 객체로 시작 */
  function startCustomStage(stageData) {
    if (!stageData || !Array.isArray(stageData.platforms)) return false;
    G.active = true;
    buildStage(-1, stageData);
    acc = 0; lastTs = 0;
    if (hooks.onStageStart) hooks.onStageStart(stageData, snapshot());
    return true;
  }

  function stop() { G.active = false; }
  function setPaused(b) {
    if (G.active && !G.over && !G.cleared) {
      G.paused = !!b;
      if (G.paused) releaseAll();
      if (!G.paused) { acc = 0; lastTs = 0; }
    }
    return G.paused;
  }

  function keyDown(action) {
    if (action === 'left') Input.left = true;
    else if (action === 'right') Input.right = true;
    else if (action === 'jump') { if (!Input.jumpHeld) Input.jumpQueued = true; Input.jumpHeld = true; }
    else if (action === 'dash') { if (!Input.dashHeld) Input.dashQueued = true; Input.dashHeld = true; }
  }
  function keyUp(action) {
    if (action === 'left') Input.left = false;
    else if (action === 'right') Input.right = false;
    else if (action === 'jump') Input.jumpHeld = false;
    else if (action === 'dash') Input.dashHeld = false;
  }
  function releaseAll() { Input.left = Input.right = Input.jumpHeld = Input.dashHeld = false; Input.jumpQueued = Input.dashQueued = false; }

  /* ---------- debug hooks (tests only) ---------- */
  const debug = {
    state: snapshot,
    raw: function () { return G; },
    hazards: function () { return G.hazards.map(function (h) { return { x: h.x, y: h.y, w: h.w, h: h.h }; }); },
    platforms: function () {
      return G.platforms.map(function (p) {
        return { id: p.id, kind: p.kind, x: +p.x.toFixed(1), y: +p.y.toFixed(1), w: p.w, cp: p.cp, spring: p.spring, crumble: p.crumble, slippery: p.slippery, move: !!p.move, dead: p.dead, state: p.state };
      });
    },
    teleport: function (x, y, opts) {
      if (!G.player) return;
      opts = opts || {};
      const p = G.player;
      p.x = clamp(x, C.W / 2, VW - C.W / 2); p.y = y; p.vx = opts.vx || 0; p.vy = opts.vy || 0;
      p.onGround = !!opts.onGround; p.platformId = -1; p.jumpsLeft = 1; p.usedDouble = false; p.dashT = 0; p.dashCd = 0; p.windV = 0;
      p.airPeakY = p.y; p.lastFallDist = 0;
      G.camBottom = camTarget();
      if (hooks.onHud) hooks.onHud(snapshot());
    },
    setHearts: function (n) { G.hearts = Math.max(0, Math.min(G.maxHearts || MAX_HEARTS, n)); },
    setTime: function (t) { G.t = t; },
    setWaterY: function (y) { if (G.tsunami) G.waterY = Number(y); },
    setInvuln: function (t) { G.invuln = t; },
    hurt: function (cause) { G.invuln = 0; loseHeart(cause || 'bolt'); },
    hurtByPolice: function () { G.invuln = 0; const cop = G.police[0] || null; loseHeart('police', { cop: cop }); },
    collectAllCoins: function () { G.coins.forEach(function (c) { c.got = true; }); },
    breakCrumble: function (id) { const pl = G.platforms[id]; if (pl && pl.crumble) { pl.state = 'broken'; pl.dead = true; pl.timer = CRUMBLE_REGEN; } },
    firework: firework,
    input: function () { return Object.assign({}, Input); },
    windAt: function (y) { return G.stage ? windAt(G.stage, y, G.t) : null; },
    police: function () { return G.police.map(function (c) { return { x: +c.x.toFixed(1), y: c.y, x1: c.x1, x2: c.x2, dir: c.dir, alert: !!c.alert }; }); }
  };

  /* Set the active game modes (array of GAME_MODES ids, max GAME_MODE_MAX).
     Applied when the next stage is built — call before startStage(). */
  function setModes(ids) {
    const valid = (DATA.GAME_MODES || []).map(function (m) { return m.id; });
    const list = [];
    (Array.isArray(ids) ? ids : []).forEach(function (id) {
      if (valid.indexOf(id) !== -1 && list.indexOf(id) === -1) list.push(id);
    });
    G.modes = list.slice(0, DATA.GAME_MODE_MAX || 2);
    return G.modes.slice();
  }

  function setSkin(id, level) {
    G.skin = (typeof id === 'string' && id) ? id : 'classic';
    G.skinLevel = Math.max(1, Math.floor(Number(level) || 1));
    if (G.thief) { G.playSkin = 'thief'; G.ability = DATA.resolveAbility('thief', 1); }
    else { G.playSkin = G.skin; G.ability = DATA.resolveAbility(G.skin, G.skinLevel); }
    if (G.active && G.stage && G.maxHearts) {
      const newMax = G.hard ? 1 : (MAX_HEARTS + (G.ability.bonusHearts || 0));
      const delta = newMax - G.maxHearts;
      G.maxHearts = newMax;
      if (delta > 0 && !G.over) G.hearts = Math.min(newMax, G.hearts + delta);
      else if (G.hearts > newMax) G.hearts = newMax;
    }
    if (hooks.onSkin) hooks.onSkin(G.skin);
    return G.skin;
  }

  /* 물감 팔레트 (부위별 {color, shade, light} 또는 null) — 다음 프레임부터 바로 적용 */
  function setPaint(paint) {
    G.paint = (paint && (paint.cap || paint.jacket || paint.scarf)) ? paint : null;
    return G.paint;
  }
  /* 장착 아이템 (꾸미기 전용 — 능력치·도달성에 영향 없음) */
  function setItems(items) {
    const next = { hat: null, back: null };
    if (items && typeof items === 'object') {
      if (typeof items.hat === 'string' && items.hat) next.hat = items.hat;
      if (typeof items.back === 'string' && items.back) next.back = items.back;
    }
    G.items = next;
    return next;
  }

  TOWER.Game = {
    init: init, startStage: startStage, startCustomStage: startCustomStage, stop: stop, setPaused: setPaused,
    isActive: function () { return G.active; }, isPaused: function () { return G.paused; },
    isOver: function () { return G.over; }, isCleared: function () { return G.cleared; },
    keyDown: keyDown, keyUp: keyUp, releaseAll: releaseAll,
    setSkin: setSkin, setModes: setModes, setPaint: setPaint, setItems: setItems,
    getPaint: function () { return G.paint; }, getItems: function () { return { hat: G.items.hat, back: G.items.back }; },
    getModes: function () { return G.modes.slice(); },
    getPlaySkin: function () { return G.playSkin || G.skin; },
    getSkin: function () { return G.skin; },
    getSkinLevel: function () { return G.skinLevel; },
    HARD_FALL_LETHAL_PX: HARD_FALL_LETHAL_PX,
    getAbility: function () { return G.ability; },
    snapshot: snapshot, debug: debug
  };
  window.__TOWER = { state: snapshot, debug: debug, game: TOWER.Game };
})();
