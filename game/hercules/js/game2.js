/* =========================================================
   HERCULES · 12 LABORS — stage runtime, enemies, loop
   ========================================================= */
(function () {
  'use strict';
  const HC = (window.HC = window.HC || {});
  const G = (HC.G = HC.G || {});

  /* ---------- save ---------- */
  const Save = (HC.Save = {
    get(k) {
      try { return localStorage.getItem(k); } catch (e) { return null; }
    },
    set(k, v) {
      try { localStorage.setItem(k, String(v)); } catch (e) { /* ignore */ }
    },
    del(k) {
      try { localStorage.removeItem(k); } catch (e) { /* ignore */ }
    },
    num(k) {
      const v = this.get(k);
      return v == null ? null : Number(v);
    }
  });

  /* ---------- enemy table ---------- */
  const EDEF = {
    shade: { w: 16, h: 30, hp: 3, spd: 0.85, ai: 'walk', dmg: 1, gold: '#d8d0c0' },
    golem: { w: 20, h: 26, hp: 5, spd: 0.42, ai: 'walk', dmg: 1, gold: '#9a7a44' },
    bird: { w: 18, h: 12, hp: 2, spd: 1.35, ai: 'fly', dmg: 1, gold: '#8fa0b0' },
    mare: { w: 28, h: 26, hp: 5, spd: 1.0, ai: 'charge', dmg: 1, gold: '#5a4444' }
  };

  G.EDEF = EDEF;

  G.spawnEnemy = function (kind, x, y, opts) {
    const S = G.stage;
    const d = EDEF[kind] || EDEF.shade;
    const frames = G.spr.mon[kind] || G.spr.mon.shade;
    const e = {
      kind,
      x: x - d.w / 2,
      y: (y == null ? G.GROUND_Y : y) - d.h,
      w: d.w, h: d.h, vx: 0, vy: 0, dir: -1,
      hp: d.hp, maxhp: d.hp, spd: d.spd, ai: d.ai, dmg: d.dmg,
      frames, anim: Math.random() * 8, frame: 0, spr: frames[0],
      grounded: false, hitFlash: 0, dead: false, t: 0,
      state: 'idle', timer: 0, color: d.gold, boss: false,
      homeX: x, homeY: y == null ? G.GROUND_Y : y
    };
    if (opts) Object.assign(e, opts);
    S.enemies.push(e);
    return e;
  };

  G.frameOf = function (e, dt) {
    e.anim += dt;
    const f = e.frames[Math.floor(e.anim / (e.frameRate || 10)) % e.frames.length];
    e.spr = f;
  };

  /* ---------- player damage ---------- */
  G.damagePlayer = function (dmg, sx, sy, ignoreIframes) {
    const p = G.player;
    if (!p || G.state !== 'play') return;
    if (p.iframes > 0 && !ignoreIframes) return;
    p.hp -= dmg;
    p.iframes = 64;
    p.hurtT = 16;
    p.vx = (p.x + p.w / 2 < sx ? -1 : 1) * 2.4;
    p.vy = -3.4;
    G.freeze = Math.max(G.freeze, 5);
    G.shake(7);
    G.spawnParticles(p.x + p.w / 2, p.y + p.h / 2, 8, { color: '#e04a3a', speed: 2, life: 22 });
    if (HC.Audio) HC.Audio.sfx('hurt');
    if (HC.UI) HC.UI.hearts(p.hp, p.maxhp);
    if (p.hp <= 0) {
      p.hp = 0;
      G.gameOver();
    }
  };

  G.healPlayer = function (n) {
    const p = G.player;
    if (!p) return;
    p.hp = Math.min(p.maxhp, p.hp + n);
    if (HC.UI) HC.UI.hearts(p.hp, p.maxhp);
  };

  /* ---------- enemy damage ---------- */
  G.hitEnemy = function (e, dmg, dirX, opts) {
    if (e.dead || e.invuln > 0) return false;
    opts = opts || {};
    if (e.onHit && e.onHit(e, dmg, dirX, opts) === false) return false;
    e.hp -= dmg;
    e.hitFlash = 7;
    if (!e.boss) {
      e.x += dirX * 3;
      e.vx = dirX * 1.5;
    }
    G.freeze = Math.max(G.freeze, opts.heavy ? 7 : 3);
    G.shake(opts.heavy ? 5 : 3);
    G.spawnParticles(e.x + e.w / 2, e.y + e.h / 2, opts.heavy ? 12 : 7, { color: '#ffe08a', speed: 2.2, life: 18 });
    if (HC.Audio) HC.Audio.sfx(opts.heavy ? 'hitHeavy' : 'hit');
    if (e.hp <= 0) G.killEnemy(e, dirX);
    if (HC.UI && e.boss) HC.UI.bossBar(e);
    return true;
  };

  G.killEnemy = function (e, dirX) {
    if (e.dead) return;
    e.dead = true;
    G.spawnParticles(e.x + e.w / 2, e.y + e.h / 2, 16, { color: e.color || '#e0c060', speed: 2.6, life: 26, size: 2 });
    G.shake(4);
    if (HC.Audio) HC.Audio.sfx('kill');
    if (e.onDeath) e.onDeath(e);
    const S = G.stage;
    if (S && !e.boss && Math.random() < 0.22) {
      S.items.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, spr: G.world.items.heartHalf, kind: 'heal1', taken: false });
    }
  };

  /* ---------- stage runtime ---------- */
  G.state = 'boot';
  G.stage = null;
  G.player = null;

  G.rebuildSolids = function () {
    const S = G.stage;
    G.solids.length = 0;
    for (const g of S.grounds) G.solids.push({ x: g.x, y: g.y, w: g.w, h: 44 });
    for (const p of S.plats) G.solids.push({ x: p.x, y: p.y, w: p.w, h: p.h || 16 });
    /* invisible level edges so charging beasts hit a wall */
    G.solids.push({ x: -24, y: -260, w: 24, h: 900 });
    G.solids.push({ x: S.width, y: -260, w: 24, h: 900 });
  };

  G.loadStage = function (id) {
    const def = HC.STAGES[id - 1];
    if (!def) return;
    const theme = G.world.themes[def.theme] || G.world.themes.nemea;
    const S = (G.stage = {
      id,
      def,
      theme,
      width: def.width,
      grounds: [],
      plats: [],
      decor: [],
      enemies: [],
      items: [],
      projectiles: [],
      levers: [],
      flags: {},
      t: 0,
      time: 0,
      objective: def.objective || '',
      progress: 0,
      target: def.target || 1,
      locked: false,
      bossActive: false,
      boss: null,
      clearFlag: false,
      arenaX: 0,
      tools: def.tool || 'none',
      lastSafe: { x: def.startX || 48, y: G.GROUND_Y },
      flash: 0,
      msg: null
    });
    G.solids.length = 0;
    G.particles.length = 0;
    G.camera.x = 0;
    G.camera.y = G.GROUND_Y - (G.view().h - 52);
    G.camera.shake = 0;
    G.freeze = 0;

    G.player = G.newPlayer(def.startX || 48, G.GROUND_Y);
    G.player.lion = !!Save.get('hercules_lionskin');
    G.player.hp = G.player.maxhp = 8;

    S.ground = (x0, x1, y) => {
      const yy = y == null ? G.GROUND_Y : y;
      S.grounds.push({ x: x0, y: yy, w: x1 - x0 });
    };
    S.plat = (x, y, w) => S.plats.push({ x, y, w, h: 16 });
    S.prop = (kind, x, y, alpha) => {
      const spr = S.theme[kind] || S.theme.tree;
      const d = { spr, x, y: y == null ? G.GROUND_Y : y, alpha: alpha == null ? 1 : alpha, kind };
      S.decor.push(d);
      return d;
    };
    S.item = (kind, x, y) => {
      const it = { x, y, spr: G.world.items[kind], kind, taken: false };
      S.items.push(it);
      return it;
    };
    S.say = (text, ms) => {
      S.msg = { text, t: ms || 120 };
    };

    def.setup(S);
    G.rebuildSolids();
    G.state = 'play';
    if (HC.UI) {
      HC.UI.hearts(G.player.hp, G.player.maxhp);
      HC.UI.stageInfo(def, S);
      HC.UI.bossBar(null);
      HC.UI.tool(def.tool || 'none');
      HC.UI.flashStageName(def);
    }
    if (HC.Audio) HC.Audio.music('stage');
  };

  /* ---------- stage tick ---------- */
  G.updateStage = function (dt) {
    const S = G.stage;
    if (!S) return;
    const p = G.player;
    S.t += dt;
    S.time += dt / 60;
    if (S.flash > 0) S.flash -= dt;
    if (S.msg) {
      S.msg.t -= dt;
      if (S.msg.t <= 0) S.msg = null;
    }

    /* camera */
    const target = Math.max(0, Math.min(S.width - G.view().w, p.x + p.w / 2 - G.view().w / 2));
    G.camera.x += (target - G.camera.x) * 0.14;
    if (G.camera.x < 0) G.camera.x = 0;
    if (G.camera.shake > 0) G.camera.shake *= 0.86;
    if (G.camera.shake < 0.4) G.camera.shake = 0;

    G.updatePlayer(p, dt);
    if (S.arenaLeft != null) {
      if (p.x < S.arenaLeft) { p.x = S.arenaLeft; if (p.vx < 0) p.vx = 0; }
      if (p.x + p.w > S.arenaRight) { p.x = S.arenaRight - p.w; if (p.vx > 0) p.vx = 0; }
    }

    /* safe spot for pit respawn: remember the last solid surface (ground or platform) the player stood on */
    if (p.grounded) {
      S.lastSafe.x = p.x;
      S.lastSafe.y = p.y + p.h;
    }

    /* boss trigger */
    if (S.def.bossAt != null && !S.bossActive && !S.bossDead) {
      if (p.x + p.w / 2 > S.def.bossAt) {
        S.bossActive = true;
        if (S.def.arena) {
          S.arenaLeft = Math.max(0, S.def.bossAt - 90);
          S.arenaRight = Math.min(S.width, S.def.bossAt + 360);
        }
        S.boss = S.def.spawnBoss(S);
        S.bossActive = true;
        if (HC.UI) HC.UI.bossBar(S.boss);
        if (HC.Audio) {
          HC.Audio.music('boss');
          HC.Audio.sfx('roar');
        }
      }
    }

    /* enemies */
    for (const e of S.enemies) {
      if (e.dead) continue;
      e.t += dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.invuln > 0) e.invuln -= dt;
      if (e.boss) {
        const ai = HC.BOSS[S.def.bossKind || S.id];
        if (ai) ai(S, e, dt);
        G.frameOf(e, dt);
      } else {
        updateEnemy(S, e, dt);
        G.frameOf(e, dt);
      }
      /* contact damage — applies to bosses too (their AI sets `contact` for attack windows) */
      if (e.contact !== false && G.aabb(p, e) && p.iframes <= 0) {
        G.damagePlayer(e.dmg || 1, e.x + e.w / 2, e.y + e.h / 2);
      }
    }

    /* player melee */
    const box = G.playerAttackBox(p);
    if (box) {
      for (const e of S.enemies) {
        if (e.dead || e.hitBy === p.atk) continue;
        if (G.aabb(box, e)) {
          e.hitBy = p.atk;
          const dmg = p.atk.heavy ? 3 : 1;
          G.hitEnemy(e, dmg, p.dir, { heavy: p.atk.heavy });
          if (p.atk) p.atk.done = true;
        }
      }
    }

    /* projectiles */
    for (const pr of S.projectiles) {
      if (pr.dead) continue;
      pr.x += pr.vx;
      pr.y += pr.vy;
      if (pr.grav) pr.vy += pr.grav;
      pr.life -= dt;
      if (pr.life <= 0 || pr.x < -40 || pr.x > S.width + 40 || pr.y > G.GROUND_Y + 60) {
        pr.dead = true;
        continue;
      }
      if (pr.hostile && G.aabb({ x: pr.x - 4, y: pr.y - 4, w: 8, h: 8 }, p)) {
        G.damagePlayer(pr.dmg || 1, pr.x, pr.y);
        pr.dead = true;
        G.spawnParticles(pr.x, pr.y, 6, { color: pr.color || '#ffd45a', speed: 1.6, life: 14 });
      } else if (!pr.hostile) {
        for (const e of S.enemies) {
          if (e.dead) continue;
          if (e.hitBy === pr) continue;
          if (G.aabb({ x: pr.x - 4, y: pr.y - 4, w: 8, h: 8 }, e)) {
            e.hitBy = pr;
            G.hitEnemy(e, pr.dmg || 1, Math.sign(pr.vx) || 1, { projectile: true });
            pr.dead = true;
            break;
          }
        }
      }
    }
    for (let i = S.projectiles.length - 1; i >= 0; i--) if (S.projectiles[i].dead) S.projectiles.splice(i, 1);

    /* items pickup */
    for (const it of S.items) {
      if (it.taken) continue;
      if (G.aabb({ x: it.x - 8, y: it.y - 12, w: 16, h: 16 }, p)) {
        it.taken = true;
        if (it.kind === 'heal1' || it.kind === 'heal2') {
          G.healPlayer(it.kind === 'heal2' ? 2 : 1);
          if (HC.Audio) HC.Audio.sfx('pickup');
          G.spawnParticles(it.x, it.y, 6, { color: '#ff8090', speed: 1.2, life: 16 });
        } else {
          if (HC.Audio) HC.Audio.sfx('pickup');
          if (S.def.onItem) S.def.onItem(S, it);
        }
      }
    }

    /* stage hook */
    if (S.def.onTick) S.def.onTick(S, dt);

    /* clear condition */
    if (!S.clearFlag && S.def.check && S.def.check(S)) {
      G.clearStage();
    }
  };

  function updateEnemy(S, e, dt) {
    const p = G.player;
    if (e.tamed) { e.vx = 0; e.contact = false; return; }   /* a tamed mare (8과업) stays calm */
    const dx = (p.x + p.w / 2) - (e.x + e.w / 2);
    const dist = Math.abs(dx);
    switch (e.ai) {
      case 'walk': {
        if (dist < 240) e.dir = dx > 0 ? 1 : -1;
        e.vx = e.dir * e.spd;
        /* turn at ledges */
        const aheadX = e.x + (e.dir > 0 ? e.w + 2 : -2);
        if (e.grounded && !groundAt(aheadX, e.y + e.h + 4)) {
          e.vx = 0;
          e.dir *= -1;
        }
        e.vy += 0.5;
        if (e.vy > 12) e.vy = 12;
        G.collide(e);
        if (e.hitWall) e.dir *= -1;
        break;
      }
      case 'fly': {
        const ty = p.y - 30 + Math.sin(e.t * 0.05) * 12;
        e.vy += ((ty - e.y) * 0.02);
        e.vy *= 0.94;
        if (e.state === 'dive') {
          e.timer -= dt;
          e.vx = e.dir * 2.6;
          e.vy = 2.2;
          e.contact = true;            /* diving dive-bomb hurts on contact */
          if (e.timer <= 0) { e.state = 'idle'; e.contact = false; }
        } else {
          e.contact = false;
          e.dir = dx > 0 ? 1 : -1;
          e.vx = e.dir * e.spd;
          if (dist < 90 && e.t < 1) { /* keep drifting */ }
          if (dist < 70 && Math.random() < 0.01) { e.state = 'dive'; e.timer = 30; }
          e.vy += Math.sin(e.t * 0.2) * 0.02;
        }
        e.x += e.vx;
        e.y += e.vy;
        break;
      }
      case 'charge': {
        if (e.state === 'idle') {
          e.vx *= 0.9;
          if (dist < 200 && Math.abs(p.y + p.h - (e.y + e.h)) < 40) {
            e.state = 'charge';
            e.timer = 70;
            e.dir = dx > 0 ? 1 : -1;
            e.chargeCd = 90;
            if (HC.Audio) HC.Audio.sfx('snort');
          }
          e.vy += 0.5;
          G.collide(e);
        } else {
          e.timer -= dt;
          e.vx = e.dir * 3.4;
          e.vy += 0.5;
          G.collide(e);
          if (e.hitWall || e.timer <= 0) {
            e.state = 'idle';
            e.stunT = 20;
          }
          if (e.stunT > 0) e.stunT -= dt;
        }
        break;
      }
    }
    if (e.x < 0) e.x = 0;
    if (e.x + e.w > S.width) e.x = S.width - e.w;
  }

  function groundAt(x, y) {
    for (const s of G.solids) {
      if (x >= s.x && x <= s.x + s.w && y >= s.y - 6 && y <= s.y + 14) return true;
    }
    return false;
  }
  G.groundAt = groundAt;

  /* ---------- clear / fail ---------- */
  G.clearStage = function () {
    const S = G.stage;
    if (S.clearFlag) return;
    S.clearFlag = true;
    const key = 'hercules_cleared_' + S.id;
    Save.set(key, '1');
    if (S.id === 1) Save.set('hercules_lionskin', '1');
    const t = Math.round(S.time * 10) / 10;
    const bestKey = 'hercules_best_' + S.id;
    const best = Save.num(bestKey);
    if (best == null || t < best) Save.set(bestKey, t.toFixed(1));
    Save.set('hercules_bestiary_' + S.id, '1');
    G.state = 'clear';
    if (HC.Audio) HC.Audio.sfx('clear');
    if (HC.UI) HC.UI.showClear(S, t);
  };

  G.gameOver = function () {
    G.state = 'dead';
    if (HC.Audio) HC.Audio.sfx('dead');
    if (HC.UI) HC.UI.showDead();
  };

  /* ---------- special ---------- */
  G.useSpecial = function (p) {
    const S = G.stage;
    if (p.specialCd > 0) return;
    if (HC.Audio) HC.Audio.sfx('special');
    if (S.def.special) {
      if (S.def.special(S, p) !== false) return;
    }
    /* default: dodge roll */
    p.rollT = 20;
    p.vx = p.dir * 4.4;
    p.iframes = Math.max(p.iframes, 16);
    p.specialCd = 18;
  };

  /* ---------- main loop ---------- */
  let lastTs = 0, acc = 0, running = false;
  G.paused = false;
  G.time = 0;

  function step(dt) {
    G.time += dt;
    if (G.freeze > 0) {
      G.freeze -= dt;
      G.updateParticles();
      G.clearPressed();
      return;
    }
    if (G.state === 'play') G.updateStage(dt);
    G.updateParticles();
    G.clearPressed();
  }

  function render() {
    const ctx = G.ctx();
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    if (G.stage) {
      G.drawWorld();
      if (G.stage.flash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.8, G.stage.flash / 20) + ')';
        ctx.fillRect(0, 0, G.view().w, G.view().h);
      }
    } else {
      ctx.fillStyle = '#120e1a';
      ctx.fillRect(0, 0, G.view().w, G.view().h);
    }
    if (HC.UI && HC.UI.onFrame) HC.UI.onFrame();
  }

  function frame(ts) {
    if (!running) return;
    requestAnimationFrame(frame);
    const now = ts || performance.now();
    if (!lastTs) lastTs = now;
    let delta = now - lastTs;
    lastTs = now;
    if (delta > 90) delta = 90;
    if (G.paused) return;
    acc += delta;
    const STEP = 1000 / 60;
    let guard = 0;
    while (acc >= STEP && guard < 5) {
      step(1);
      acc -= STEP;
      guard++;
    }
    if (guard >= 5) acc = 0;
    render();
  }

  G.start = function () {
    if (running) return;
    running = true;
    lastTs = 0;
    requestAnimationFrame(frame);
  };
  G.stop = function () { running = false; };

  /* ---------- app control ---------- */
  G.toTitle = function () {
    G.state = 'title';
    G.stage = null;
    G.player = null;
    if (HC.UI) HC.UI.showTitle();
    if (HC.Audio) HC.Audio.music('title');
  };
  G.toMap = function () {
    G.state = 'map';
    G.stage = null;
    G.player = null;
    if (HC.UI) HC.UI.showMap();
    if (HC.Audio) HC.Audio.music('map');
  };
  G.playStage = function (id) {
    G.loadStage(id);
    if (HC.UI) HC.UI.showGame();
  };
  G.retry = function () {
    const id = G.stage ? G.stage.id : 1;
    G.loadStage(id);
    if (HC.UI) HC.UI.showGame();
  };
  G.nextStage = function () {
    const id = G.stage ? G.stage.id : 1;
    if (id >= 12) {
      G.state = 'ending';
      if (HC.UI) HC.UI.showEnding();
      if (HC.Audio) HC.Audio.music('title');
      return;
    }
    if (HC.UI) HC.UI.showStory(id + 1);
  };
  G.onEscape = function () {
    if (G.state === 'play') {
      G.paused = !G.paused;
      if (HC.UI) HC.UI.togglePause(G.paused);
    }
  };
})();
