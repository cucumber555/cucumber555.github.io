/* =========================================================
   TRAFALGAR 1805 — core naval battle engine
   Fixed-step simulation at 60Hz, Canvas 2D pixel rendering.
   ========================================================= */
(function () {
  'use strict';
  const TG = window.TG;
  const VW = TG.VIEW_W, VH = TG.VIEW_H;
  const STEP = 1 / 60;
  const SAIL_FACTOR = [0.22, 0.62, 1.0];
  const SAIL_NAMES = ['접기', '반돛', '전개'];
  const CAPTURE_TIME = 2.2;

  let canvas = null, ctx = null, landCanvas = null;
  let rafId = 0, lastTs = 0, acc = 0;
  let hooks = {};
  let bound = false;

  function blankRun() {
    return {
      gold: 0, kills: 0, captures: 0, sunkSupplies: 0, tbreaks: 0,
      ammo: { round: Infinity, chain: 6, explosive: 4 }, ammoType: 'round',
      buff: 0, buffCd: 0, flash: 0,
      cleared: false, clearTimer: 0, failTimer: 0,
      trinidadSpawned: false, trinidad: null, pending: [],
      tut: { sail: false, turn: false, fire: false, hit: false, hidden: false }
    };
  }

  let G = {
    active: false, paused: false, over: false,
    stageIndex: 0, stage: null, save: null, theme: null,
    world: { w: 480, h: 270 }, islands: [],
    ships: [], registry: [], balls: [], parts: [], texts: [], windLines: [],
    player: null,
    cam: { x: 0, y: 0, shake: 0 },
    wind: { angle: 0, target: 0, base: 0, range: 0.4, drift: 0.05, timer: 15 },
    time: 0, run: blankRun(),
    keys: { left: false, right: false },
    stick: { active: false, x: 0, y: 0, latch: 0 },
    ramT: -9
  };

  function toast(msg, ms) {
    if (hooks.onToast) hooks.onToast(msg, ms || 2200);
  }
  function addShake(n) { G.cam.shake = Math.max(G.cam.shake, n); }

  /* =========================================================
     Setup / stage start
     ========================================================= */
  function init(cv) {
    canvas = cv;
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    if (!TG.sprites || !TG.sprites.player) TG.initArt();
    if (!bound) { bound = true; bindInput(); }
  }

  function setHooks(h) { hooks = h || {}; }

  function createShip(type, o) {
    const def = TG.SHIP_TYPES[type];
    if (!def) return null;
    const spr = TG.sprites[def.sprite] || TG.sprites.frigate || TG.sprites.player;
    const orig = o.origTeam || (type === 'supply' ? 'supply' : (type === 'ally' || type === 'player' ? 'uk' : 'enemy'));
    const s = {
      type: type, def: def, sprite: spr, isPlayer: !!o.isPlayer,
      origTeam: orig, team: orig === 'supply' ? 'supply' : orig,
      flag: o.flag || (orig === 'supply' ? 'neutral' : (orig === 'uk' ? 'uk' : 'fr')),
      x: o.x, y: o.y, prevX: o.x, prevY: o.y, angle: o.angle || 0,
      hp: def.hp, maxHp: def.hp,
      speed: 0, baseSpeed: def.speed, baseTurn: def.turn || 1,
      sail: 1, rlL: 0, rlR: 0, reloadTime: def.reload || 999,
      dmg: def.dmg || 0, guns: def.guns || 0, range: def.range || 0, ballSpeed: def.ballSpeed || 200,
      armor: def.armor || 0, hitR: def.hitR || 10, length: def.length || 40, beam: def.beam || 18,
      slow: 0, hitFlash: 0, sinking: false, sinkT: 0, sinkDur: 1.0, sinkDir: Math.random() < 0.5 ? 1 : -1,
      sunk: false, remove: false, captured: false, capture: 0, crippled: false,
      isBoss: !!def.boss, name: def.name, gold: def.gold || 0,
      ai: def.ai || 'warship', aiSide: o.aiSide !== undefined ? o.aiSide : (Math.random() < 0.5 ? 1 : -1),
      wakeT: 0, smokeT: 0, fireT: 0, fireAnim: 0, groundT: -99, spawnT: 0,
      allyIndex: o.allyIndex || 0, homeX: o.x, homeY: o.y,
      lineShip: !!o.lineShip, lineIndex: o.lineIndex === undefined ? -1 : o.lineIndex
    };
    if (type === 'player') {
      const st = TG.getPlayerStats(G.save);
      s.maxHp = st.maxHp; s.hp = st.maxHp; s.armor = st.armor; s.dmg = st.dmg;
      s.reloadTime = st.reload; s.baseSpeed = st.speed; s.baseTurn = st.turn;
      s.guns = 3; s.range = 225; s.ballSpeed = 215; s.name = 'HMS 빅토리';
    }
    if (type === 'fort') { s.flag = o.flag || 'es'; }
    if (o.lineShip) s.aiSide = 1;
    return s;
  }

  function buildLandLayer(stage) {
    const W = stage.world.w, H = stage.world.h;
    const P = TG.PAL;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    for (const isl of stage.islands || []) {
      const step = 4;
      const x0 = Math.floor((isl.x - isl.rx) / step) * step, x1 = Math.ceil((isl.x + isl.rx) / step) * step;
      const y0 = Math.floor((isl.y - isl.ry) / step) * step, y1 = Math.ceil((isl.y + isl.ry) / step) * step;
      for (let by = Math.max(0, y0); by < Math.min(H, y1); by += step) {
        for (let bx = Math.max(0, x0); bx < Math.min(W, x1); bx += step) {
          const mx = bx + 2, my = by + 2;
          const nd = Math.pow((mx - isl.x) / isl.rx, 2) + Math.pow((my - isl.y) / isl.ry, 2);
          const noise = TG.hash2(bx + (isl.seed || 1) * 7, by + (isl.seed || 1) * 13) - 0.5;
          const q = nd + noise * 0.10;
          if (q >= 1) continue;
          let col;
          if (q > 0.92) col = P.sandDark;
          else if (q > 0.82) col = P.sand;
          else if (q > 0.74) col = P.grassDark;
          else col = TG.hash2(bx + 3, by + 5) > 0.55 ? P.grassDark : P.grass;
          if (q > 0.95) col = P.sand;
          g.fillStyle = col;
          g.fillRect(bx, by, step, step);
          if (!isl.city && q < 0.7 && TG.hash2(bx + (isl.seed || 0), by - (isl.seed || 0)) > 0.86) {
            g.fillStyle = P.stone; g.fillRect(bx + 1, by + 1, 2, 2);
          }
          if (isl.city && q < 0.64) {
            const hh = TG.hash2(bx * 3 + (isl.seed || 0), by * 5 - (isl.seed || 0));
            g.fillStyle = q < 0.5 ? '#c8b890' : '#b8a078';
            g.fillRect(bx, by, step, step);
            if (hh > 0.72) {
              g.fillStyle = hh > 0.86 ? P.redDark : '#8a5a34';
              g.fillRect(bx, by, step, step - 1);
              g.fillStyle = P.white; g.fillRect(bx + 1, by + 2, 1, 1);
            } else if (hh < 0.12) {
              g.fillStyle = P.sandDark; g.fillRect(bx, by, step, step);
            }
          }
        }
      }
      if (isl.city) {
        const piers = [470, 600, 730];
        for (const px of piers) {
          const coastY = isl.y + isl.ry * Math.sqrt(Math.max(0, 1 - Math.pow((px - isl.x) / isl.rx, 2)));
          g.fillStyle = P.woodDark; g.fillRect(px - 6, Math.round(coastY) - 12, 12, 42);
          g.fillStyle = P.wood; g.fillRect(px - 5, Math.round(coastY) - 10, 10, 38);
          g.fillStyle = P.woodDark;
          for (let yy = Math.round(coastY) - 8; yy < Math.round(coastY) + 28; yy += 4) g.fillRect(px - 5, yy, 10, 1);
        }
      }
    }
    return c;
  }

  function startStage(index, save) {
    const stage = TG.STAGES[index];
    if (!stage) return;
    stopLoop();
    G.stageIndex = index;
    G.stage = stage;
    G.save = save || TG.Save.load();
    G.theme = stage.sea;
    G.world = { w: stage.world.w, h: stage.world.h };
    G.islands = stage.islands || [];
    G.ships = []; G.registry = []; G.balls = []; G.parts = []; G.texts = []; G.windLines = [];
    G.run = blankRun();
    G.run.tut.hidden = false;
    G.time = 0;
    G.over = false; G.paused = false; G.active = true;
    G.keys.left = false; G.keys.right = false;
    G.stick.active = false; G.stick.x = 0; G.stick.y = 0; G.stick.latch = 0;
    G.ramT = -9;

    // wind
    const wd = stage.wind || { angle: 0.5, range: 0.4, drift: 0.05 };
    G.wind = {
      angle: wd.angle, target: wd.angle, base: wd.angle,
      range: wd.range || 0.4, drift: wd.drift || 0.05, timer: TG.rnd(10, 16)
    };
    // wind streaks (screen space)
    for (let i = 0; i < 22; i++) {
      G.windLines.push({ x: TG.rnd(0, VW), y: TG.rnd(0, VH), len: TG.rnd(2, 5) });
    }

    landCanvas = buildLandLayer(stage);

    // player
    const ps = stage.player;
    const player = createShip('player', { x: ps.x, y: ps.y, angle: ps.angle || 0, isPlayer: true, origTeam: 'uk', flag: 'uk' });
    player.gold = 0;
    G.player = player;
    G.ships.push(player);
    G.registry.push(player);

    // allies
    const allies = stage.allies || [];
    for (let i = 0; i < allies.length; i++) {
      const al = allies[i];
      const a = createShip('ally', { x: al.x, y: al.y, angle: al.angle || 0, origTeam: 'uk', flag: 'uk', allyIndex: i });
      G.ships.push(a);
      G.registry.push(a);
    }

    // enemies / supplies
    const spawns = TG.stageShips(stage);
    for (const sp of spawns) {
      const s = createShip(sp.type, {
        x: sp.x, y: sp.y, angle: sp.angle || 0, flag: sp.flag,
        origTeam: sp.type === 'supply' ? 'supply' : 'enemy',
        lineShip: !!sp.lineShip, lineIndex: sp.lineIndex === undefined ? -1 : sp.lineIndex,
        aiSide: sp.lineShip ? 1 : undefined
      });
      if (s) { G.ships.push(s); G.registry.push(s); }
    }

    // camera
    G.cam.x = TG.clamp(player.x - VW / 2, 0, Math.max(0, G.world.w - VW));
    G.cam.y = TG.clamp(player.y - VH / 2, 0, Math.max(0, G.world.h - VH));
    G.cam.shake = 0;
    acc = 0; lastTs = 0;

    if (hooks.onStageStart) hooks.onStageStart(stage, index);
    rafId = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    lastTs = 0;
  }

  function stop() {
    G.active = false;
    G.paused = false;
    stopLoop();
  }

  function setPaused(p) {
    G.paused = !!p;
    if (!p) lastTs = 0;
  }

  /* =========================================================
     Input
     ========================================================= */
  function canAct() {
    return G.active && !G.paused && !G.over && G.player && !G.player.sunk && !G.run.cleared && G.run.failTimer <= 0;
  }

  function sailUp() {
    const p = G.player;
    if (!canAct()) return;
    if (p.sail < 2) { p.sail++; G.run.tut.sail = true; TG.Audio.click(); }
  }
  function sailDown() {
    const p = G.player;
    if (!canAct()) return;
    if (p.sail > 0) { p.sail--; G.run.tut.sail = true; TG.Audio.click(); }
  }

  function firePlayerSide(side) {
    if (!canAct()) return false;
    return fireBroadside(G.player, side);
  }

  function firePlayerBest() {
    if (!canAct()) return false;
    let fired = false;
    if (G.player.rlL <= 0) fired = fireBroadside(G.player, -1) || fired;
    if (G.player.rlR <= 0) fired = fireBroadside(G.player, 1) || fired;
    return fired;
  }

  function setAmmo(type) {
    if (!G.run) return false;
    if (type !== 'round' && type !== 'chain' && type !== 'explosive') return false;
    if (type !== 'round' && G.run.ammo[type] <= 0) {
      TG.Audio.deny();
      toast('탄종이 모두 소진되었다!', 1500);
      return false;
    }
    if (G.run.ammoType === type) return true;
    G.run.ammoType = type;
    TG.Audio.click();
    return true;
  }

  function cycleAmmo() {
    const order = ['round', 'chain', 'explosive'];
    const cur = order.indexOf(G.run.ammoType);
    for (let i = 1; i <= 3; i++) {
      const t = order[(cur + i) % 3];
      if (t === 'round' || G.run.ammo[t] > 0) { setAmmo(t); return; }
    }
  }

  function touchStick(x, y, active) {
    G.stick.x = x; G.stick.y = y;
    G.stick.active = !!active;
    if (!active) { G.stick.x = 0; G.stick.y = 0; G.stick.latch = 0; }
  }

  function bindInput() {
    window.addEventListener('keydown', function (e) {
      if (!G.active) return;
      const c = e.code;
      const gameKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyZ', 'KeyX', 'KeyP', 'KeyM', 'Escape', 'Digit1', 'Digit2', 'Digit3'];
      if (gameKeys.indexOf(c) >= 0) e.preventDefault();
      if (c === 'Escape' || c === 'KeyP') {
        if (!e.repeat && hooks.onPauseRequest) hooks.onPauseRequest();
        return;
      }
      if (c === 'KeyM') {
        if (!e.repeat && hooks.onMuteRequest) hooks.onMuteRequest();
        return;
      }
      if (G.paused || G.over) return;
      if (c === 'ArrowLeft' || c === 'KeyA') { G.keys.left = true; return; }
      if (c === 'ArrowRight' || c === 'KeyD') { G.keys.right = true; return; }
      if (e.repeat) return;
      switch (c) {
        case 'KeyW': case 'ArrowUp': sailUp(); break;
        case 'KeyS': case 'ArrowDown': sailDown(); break;
        case 'KeyQ': case 'KeyZ': firePlayerSide(-1); break;
        case 'KeyE': case 'KeyX': firePlayerSide(1); break;
        case 'Space': firePlayerBest(); break;
        case 'Digit1': setAmmo('round'); break;
        case 'Digit2': setAmmo('chain'); break;
        case 'Digit3': setAmmo('explosive'); break;
      }
    });
    window.addEventListener('keyup', function (e) {
      const c = e.code;
      if (c === 'ArrowLeft' || c === 'KeyA') G.keys.left = false;
      if (c === 'ArrowRight' || c === 'KeyD') G.keys.right = false;
    });
    window.addEventListener('blur', function () {
      G.keys.left = false; G.keys.right = false;
      G.stick.active = false; G.stick.x = 0; G.stick.y = 0;
    });
  }

  /* =========================================================
     Combat helpers
     ========================================================= */
  function hostile(ballTeam, ship) {
    if (ballTeam === 'uk') return ship.origTeam === 'enemy' || (ship.origTeam === 'supply' && !ship.captured);
    return ship.origTeam === 'uk';
  }

  function nearestUk(ship) {
    let best = null, bd = 1e9;
    for (const u of G.ships) {
      if (u.origTeam !== 'uk' || u.sunk || u.sinking) continue;
      const d = Math.hypot(u.x - ship.x, u.y - ship.y);
      // prefer the player slightly so escorts converge on the hero ship
      const w = d * (u.isPlayer ? 0.85 : 1.1);
      if (w < bd) { bd = w; best = u; }
    }
    return best;
  }

  function nearestEnemy(ship, allowSupply) {
    let best = null, bd = 1e9;
    for (const e of G.ships) {
      if (e.sunk || e.sinking || e.captured) continue;
      if (e.origTeam !== 'enemy' && !(allowSupply && e.origTeam === 'supply')) continue;
      const d = Math.hypot(e.x - ship.x, e.y - ship.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  function leadAngle(sx, sy, tx, ty, tvx, tvy, ballSpeed, inaccuracy) {
    const dx = tx - sx, dy = ty - sy;
    const d = Math.hypot(dx, dy) || 1;
    const t = d / ballSpeed;
    const px = tx + tvx * t, py = ty + tvy * t;
    return Math.atan2(px - sx, -(py - sy)) + (inaccuracy || 0);
  }

  function pickAutoTarget(ship, side) {
    let best = null, bestScore = 1e9;
    const sideAngle = ship.angle + side * Math.PI / 2;
    for (const t of G.ships) {
      if (t.sunk || t.sinking || t.captured) continue;
      if (t.origTeam !== 'enemy' && t.origTeam !== 'supply') continue;
      if (t.origTeam === 'supply' && t.crippled) continue; // don't auto-aim at a target you are boarding
      const dx = t.x - ship.x, dy = t.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d > ship.range || d < 1) continue;
      const ang = Math.atan2(dx, -dy);
      const rel = TG.normAngle(ang - sideAngle);
      if (Math.abs(rel) > 0.95) continue;
      let score = d + Math.abs(rel) * 140;
      if (t.ai === 'fireship') score -= 20;
      if (score < bestScore) { bestScore = score; best = t; }
    }
    return best;
  }

  function spawnBall(x, y, ang, spd, team, dmg, type, owner, maxDist) {
    G.balls.push({
      x: x, y: y, vx: Math.sin(ang) * spd, vy: -Math.cos(ang) * spd,
      spd: spd, team: team, dmg: dmg, type: type || 'round', owner: owner || null,
      dist: 0, maxDist: maxDist || 200, dead: false
    });
  }

  function fireBroadside(ship, side, aimTarget) {
    if (!ship || ship.sunk || ship.sinking || ship.captured) return false;
    if (ship.type === 'supply' || ship.type === 'fireship' || ship.type === 'fort') return false;
    if (ship.origTeam !== 'uk' && ship.origTeam !== 'enemy') return false;
    if (side < 0) { if (ship.rlL > 0) return false; } else { if (ship.rlR > 0) return false; }
    if (ship.guns <= 0) return false;

    let ammo = 'round';
    if (ship.isPlayer) {
      ammo = G.run.ammoType;
      if (ammo !== 'round' && G.run.ammo[ammo] <= 0) { ammo = 'round'; G.run.ammoType = 'round'; }
    }
    if (side < 0) ship.rlL = ship.reloadTime; else ship.rlR = ship.reloadTime;
    ship.fireAnim = 0.16;

    const perp = ship.angle + side * Math.PI / 2;
    const svx = Math.sin(perp), svy = -Math.cos(perp);
    const fvx = Math.sin(ship.angle), fvy = -Math.cos(ship.angle);

    let target = aimTarget || null;
    if (!target && ship.isPlayer) target = pickAutoTarget(ship, side);

    const muzzleX = ship.x + svx * ship.beam * 0.36;
    const muzzleY = ship.y + svy * ship.beam * 0.36;
    let tvx = 0, tvy = 0, err = 0;
    if (target) {
      tvx = Math.sin(target.angle) * target.speed;
      tvy = -Math.cos(target.angle) * target.speed;
      if (ship.isPlayer || ship.origTeam === 'ally') err = TG.rnd(-0.018, 0.018);
      else err = TG.rnd(-1, 1) * (ship.isBoss ? 0.075 : 0.14);
    }

    let dmg = ship.dmg;
    if (ammo === 'chain') dmg *= 0.55;
    else if (ammo === 'explosive') dmg *= 1.15;
    if (ship.isPlayer && G.run.buff > 0) dmg *= 1.5;

    const gunCount = ship.guns;
    const spreadBase = ship.isPlayer ? 0.02 : (ship.isBoss ? 0.045 : 0.055);
    for (let i = 0; i < gunCount; i++) {
      const t = gunCount === 1 ? 0 : (i / (gunCount - 1) - 0.5);
      const ox = muzzleX + fvx * t * ship.length * 0.58;
      const oy = muzzleY + fvy * t * ship.length * 0.58;
      // each cannon aims from its own port toward the target (converging volley)
      let ang;
      if (target) {
        ang = leadAngle(ox, oy, target.x, target.y, tvx, tvy, ship.ballSpeed, err);
        const relG = Math.abs(TG.normAngle(ang - perp));
        if (relG > 1.05) ang = leadAngle(muzzleX, muzzleY, target.x, target.y, tvx, tvy, ship.ballSpeed, err);
      } else {
        ang = perp;
      }
      const spread = TG.rnd(-spreadBase, spreadBase) + t * (target ? 0.006 : 0.04);
      spawnBall(ox, oy, ang + spread, ship.ballSpeed, ship.origTeam, dmg, ammo, ship, ship.range);
    }

    // muzzle flash + smoke (one billowing bank per gun along the hull)
    for (let i = 0; i < 7; i++) {
      const o = (i - 3) * 0.22;
      spawnPart({
        layer: 'above', x: muzzleX + fvx * o * ship.length * 0.5 + TG.rnd(-2, 2), y: muzzleY + fvy * o * ship.length * 0.5 + TG.rnd(-2, 2),
        vx: svx * TG.rnd(14, 46) + TG.rnd(-8, 8), vy: svy * TG.rnd(14, 46) + TG.rnd(-8, 8),
        life: TG.rnd(0.45, 0.9), max: 0.9, size: TG.rnd(2.5, 5) | 0, color: i % 3 === 0 ? TG.PAL.smokeDark : TG.PAL.smoke, alpha: 0.8, smoke: true
      });
    }
    for (let i = 0; i < 3; i++) {
      const o = (i - 1) * 0.42;
      const fx = muzzleX + fvx * o * ship.length * 0.5, fy = muzzleY + fvy * o * ship.length * 0.5;
      spawnPart({ layer: 'above', x: fx, y: fy, vx: svx * 30, vy: svy * 30, life: 0.09, max: 0.09, size: 5, color: TG.PAL.fireHot, alpha: 1 });
      spawnPart({ layer: 'above', x: fx, y: fy, vx: svx * TG.rnd(34, 72), vy: svy * TG.rnd(34, 72), life: 0.18, max: 0.18, size: 2, color: TG.PAL.fire, alpha: 1 });
    }

    if (ship.isPlayer) {
      addShake(2.2);
      G.run.tut.fire = true;
      if (ammo !== 'round') {
        G.run.ammo[ammo]--;
        if (G.run.ammo[ammo] <= 0) {
          G.run.ammoType = 'round';
          toast(ammo === 'chain' ? '사슬탄 소진 — 일반탄으로 전환' : '폭열탄 소진 — 일반탄으로 전환', 1700);
        }
      }
    } else if (ship.isBoss) {
      addShake(1.4);
    } else {
      addShake(0.6);
    }
    TG.Audio.cannon(ship.isPlayer, ship.isBoss);
    return true;
  }

  function dealDamage(ship, amount, source, kind) {
    if (!ship || ship.sunk || ship.sinking || ship.captured) return;
    if (ship.team === 'captured') return;
    let dmg = amount;
    if (ship.origTeam === 'uk') dmg *= (1 - (ship.armor || 0));
    if (dmg < 0.5) dmg = 0.5;
    ship.hp -= dmg;
    ship.hitFlash = 0.14;
    if (source && source.isPlayer) {
      G.run.tut.hit = true;
      spawnText(String(Math.max(1, Math.round(dmg))), ship.x + TG.rnd(-4, 4), ship.y - ship.length * 0.5 - 4, dmg >= 18 ? '#ffe25a' : '#ffffff');
    }
    if (ship.hp <= 0) {
      ship.hp = 0;
      destroyShip(ship, source, kind);
    }
  }

  function awardEnemy(ship) {
    G.run.kills++;
    const g = ship.gold || ship.def.gold || 0;
    if (g > 0) {
      G.run.gold += g;
      spawnText('+' + g + 'G', ship.x, ship.y - ship.length * 0.4, TG.PAL.gold);
    }
    if (ship.isBoss) {
      toast('적 기함 「' + ship.name + '」 격침!! +' + g + ' 금화', 3000);
    }
  }

  function destroyShip(ship, source, kind) {
    if (ship.sunk) return;
    if (ship.type === 'fireship') { explodeFireship(ship); return; }
    const x = ship.x, y = ship.y;
    if (ship.isPlayer) {
      ship.sunk = true; ship.sinking = true; ship.sinkT = 0; ship.sinkDur = 1.9; ship.speed = 0;
      spawnExplosion(x, y, 1.6);
      TG.Audio.explosion(true);
      addShake(7);
      G.run.failTimer = 2.0;
      toast('HMS 빅토리가 침몰했다…', 2200);
      return;
    }
    if (ship.type === 'fort') {
      ship.sunk = true; ship.sinking = true; ship.sinkT = 0; ship.sinkDur = 0.55; ship.speed = 0;
      spawnExplosion(x, y, 1.4);
      for (let i = 0; i < 16; i++) {
        spawnPart({ layer: 'above', x: x + TG.rnd(-12, 12), y: y + TG.rnd(-12, 12), vx: TG.rnd(-46, 46), vy: TG.rnd(-46, 46), life: TG.rnd(0.4, 0.85), max: 0.85, size: 2 + (Math.random() * 2 | 0), color: Math.random() < 0.5 ? TG.PAL.stone : TG.PAL.stoneDark, alpha: 1 });
      }
      TG.Audio.explosion(true);
      addShake(5);
      awardEnemy(ship);
      toast('해안 포대 파괴! +' + ship.def.gold + ' 금화', 2000);
      return;
    }
    if (ship.origTeam === 'supply') {
      ship.sunk = true; ship.sinking = true; ship.sinkT = 0; ship.sinkDur = 1.0; ship.speed = 0;
      spawnExplosion(x, y, 0.9);
      TG.Audio.explosion(false);
      addShake(2.5);
      G.run.sunkSupplies++;
      G.run.kills++;
      G.run.gold += ship.def.gold || 30;
      spawnText('+' + (ship.def.gold || 30) + 'G', x, y - 20, TG.PAL.gold);
      toast('보급선 격침 (+' + (ship.def.gold || 30) + 'G) — 나포하면 금화가 3배!', 2400);
      return;
    }
    if (ship.origTeam === 'ally') {
      ship.sunk = true; ship.sinking = true; ship.sinkT = 0; ship.sinkDur = 1.1; ship.speed = 0;
      spawnExplosion(x, y, 1.1);
      TG.Audio.explosion(false);
      addShake(3);
      toast('아군 프리깃이 침몰했다!', 2000);
      return;
    }
    // ordinary enemy warship
    ship.sunk = true; ship.sinking = true; ship.sinkT = 0; ship.sinkDur = ship.isBoss ? 2.1 : 1.1; ship.speed = 0;
    spawnExplosion(x, y, ship.isBoss ? 2.0 : 1.0);
    TG.Audio.explosion(ship.isBoss);
    addShake(ship.isBoss ? 7 : 3);
    awardEnemy(ship);
    if (G.stage.bossAfter === ship.type && !G.run.trinidadSpawned) {
      G.run.pending.push({ t: 1.8, fn: spawnTrinidad });
    }
  }

  function explodeFireship(ship) {
    if (ship.sunk) return;
    const x = ship.x, y = ship.y;
    ship.sunk = true; ship.sinking = false; ship.remove = true; ship.hp = 0;
    for (const u of G.ships) {
      if (u.origTeam !== 'uk' || u.sunk || u.sinking) continue;
      const d = Math.hypot(u.x - x, u.y - y);
      const reach = 44 + u.hitR;
      if (d < reach) {
        const dmg = 22 * (1 - 0.55 * TG.clamp(d / reach, 0, 1));
        dealDamage(u, dmg, ship, 'fire');
      }
    }
    spawnExplosion(x, y, 1.5);
    for (let i = 0; i < 12; i++) spawnFire(x + TG.rnd(-10, 10), y + TG.rnd(-10, 10));
    TG.Audio.explosion(true);
    addShake(5.5);
    G.run.kills++;
    G.run.gold += ship.def.gold || 20;
    spawnText('+' + (ship.def.gold || 20) + 'G', x, y - 18, TG.PAL.gold);
  }

  function spawnTrinidad() {
    const bs = G.stage.bossSpawn;
    if (!bs || G.run.trinidadSpawned) return;
    G.run.trinidadSpawned = true;
    const ang = G.player ? TG.angleTo(G.player.x - bs.x, G.player.y - bs.y) : Math.PI * 0.7;
    const s = createShip(bs.type, { x: bs.x, y: bs.y, angle: ang, flag: bs.flag || 'es', origTeam: 'enemy', aiSide: -1 });
    if (!s) return;
    s.name = TG.SHIP_TYPES[bs.type].name;
    G.ships.push(s);
    G.registry.push(s);
    G.run.trinidad = s;
    TG.Audio.alarm();
    addShake(4);
    toast('적 거대함 「산티시마 트리니다드」 출현!!', 3200);
    for (let i = 0; i < 24; i++) spawnFoam(s.x + TG.rnd(-24, 24), s.y + TG.rnd(-24, 24), 1);
  }

  function captureSupply(ship) {
    if (ship.captured) return;
    ship.captured = true; ship.capture = 1;
    ship.team = 'captured';
    ship.flag = 'white';
    ship.speed = 22; ship.sail = 1;
    ship.rlL = ship.rlR = 999;
    G.run.captures++;
    const g = ship.def.captureGold || 90;
    G.run.gold += g;
    spawnText('+' + g + 'G', ship.x, ship.y - 22, TG.PAL.gold);
    for (let i = 0; i < 14; i++) spawnSpark(ship.x + TG.rnd(-12, 12), ship.y + TG.rnd(-12, 12), TG.PAL.gold);
    TG.Audio.capture();
    toast('보급선 나포 성공! +' + g + ' 금화', 2400);
  }

  /* =========================================================
     Particles / texts
     ========================================================= */
  function spawnPart(p) {
    if (!p.max) p.max = p.life;
    if (!p.alpha) p.alpha = 1;
    G.parts.push(p);
    if (G.parts.length > 620) G.parts.splice(0, G.parts.length - 620);
  }
  function spawnSmoke(x, y, dark) {
    const wa = G.wind.angle;
    spawnPart({
      layer: 'above', x: x, y: y,
      vx: Math.sin(wa) * 16 + TG.rnd(-7, 7), vy: -Math.cos(wa) * 16 + TG.rnd(-9, 2),
      life: TG.rnd(0.55, 1.05), max: 1.05, size: 2 + (Math.random() * 3 | 0),
      color: dark ? '#5a6070' : TG.PAL.smoke, alpha: 0.7, smoke: true
    });
  }
  function spawnFoam(x, y, n) {
    for (let i = 0; i < n; i++) {
      spawnPart({ layer: 'below', x: x + TG.rnd(-2, 2), y: y + TG.rnd(-2, 2), vx: TG.rnd(-9, 9), vy: TG.rnd(-9, 9), life: TG.rnd(0.3, 0.7), max: 0.7, size: 1 + (Math.random() * 2 | 0), color: TG.PAL.foam, alpha: 0.8 });
    }
  }
  function spawnSpark(x, y, color) {
    spawnPart({ layer: 'above', x: x, y: y, vx: TG.rnd(-70, 70), vy: TG.rnd(-70, 70), life: TG.rnd(0.14, 0.28), max: 0.28, size: 2, color: color || '#ffe25a', alpha: 1 });
  }
  function spawnFire(x, y) {
    spawnPart({ layer: 'above', x: x, y: y, vx: TG.rnd(-10, 10), vy: TG.rnd(-22, -2), life: TG.rnd(0.25, 0.45), max: 0.45, size: 2 + (Math.random() * 2 | 0), color: Math.random() < 0.5 ? TG.PAL.fire : TG.PAL.fireHot, alpha: 1 });
  }
  function spawnHit(x, y, type) {
    const colors = type === 'chain' ? ['#c8ccd8', '#9ae0ff', '#8a6a4a'] : (type === 'explosive' ? ['#ffe25a', '#ff9a2e', '#d8401e'] : ['#ffe25a', '#ffffff', '#9aa0b8']);
    const n = type === 'chain' ? 5 : 6;
    for (let i = 0; i < n; i++) spawnSpark(x + TG.rnd(-3, 3), y + TG.rnd(-3, 3), TG.pick(colors));
    for (let i = 0; i < 2; i++) spawnSmoke(x + TG.rnd(-3, 3), y + TG.rnd(-3, 3), i === 0);
  }
  function spawnExplosion(x, y, scale) {
    scale = scale || 1;
    const n = Math.round(16 * scale);
    for (let i = 0; i < n; i++) spawnFire(x + TG.rnd(-8, 8) * scale, y + TG.rnd(-8, 8) * scale);
    for (let i = 0; i < Math.round(10 * scale); i++) spawnSpark(x + TG.rnd(-6, 6), y + TG.rnd(-6, 6), TG.pick(['#ffe25a', '#ff9a2e', '#d8401e', '#ffffff']));
    for (let i = 0; i < Math.round(8 * scale); i++) spawnSmoke(x + TG.rnd(-10, 10) * scale, y + TG.rnd(-10, 10) * scale, i % 3 === 0);
    for (let i = 0; i < Math.round(5 * scale); i++) {
      spawnPart({ layer: 'above', x: x, y: y, vx: TG.rnd(-55, 55), vy: TG.rnd(-55, 55), life: TG.rnd(0.4, 0.9), max: 0.9, size: 2, color: TG.PAL.hull, alpha: 1 });
    }
  }
  function spawnText(text, x, y, color) {
    G.texts.push({ text: String(text), x: x, y: y, vy: -22, life: 0.95, max: 0.95, color: color || '#ffffff' });
  }

  /* =========================================================
     Simulation
     ========================================================= */
  function sailSpeed(ship) {
    const wf = 0.6 + 0.4 * Math.cos(ship.angle - G.wind.angle); // 0.2 (upwind) .. 1.0 (downwind)
    let mult = 1;
    if (ship.slow > 0) mult *= 0.45;
    if (ship.isPlayer && G.run.buff > 0) mult *= 1.1;
    return ship.baseSpeed * SAIL_FACTOR[ship.sail] * wf * mult;
  }

  function moveShip(ship, dt) {
    ship.prevX = ship.x; ship.prevY = ship.y;
    ship.x += Math.sin(ship.angle) * ship.speed * dt;
    ship.y += -Math.cos(ship.angle) * ship.speed * dt;
    resolveWorld(ship);
  }

  function resolveWorld(ship) {
    const m = 16;
    let hit = false;
    if (ship.x < m) { ship.x = m; hit = true; }
    else if (ship.x > G.world.w - m) { ship.x = G.world.w - m; hit = true; }
    if (ship.y < m) { ship.y = m; hit = true; }
    else if (ship.y > G.world.h - m) { ship.y = G.world.h - m; hit = true; }
    for (const isl of G.islands) {
      const rx = isl.rx + 3, ry = isl.ry + 3;
      const ex = (ship.x - isl.x) / rx, ey = (ship.y - isl.y) / ry;
      const q = ex * ex + ey * ey;
      if (q < 1) {
        const k = 1 / Math.sqrt(Math.max(q, 0.0001));
        ship.x = isl.x + (ship.x - isl.x) * k;
        ship.y = isl.y + (ship.y - isl.y) * k;
        hit = true;
      }
    }
    if (hit) {
      if (ship.speed > 6 && G.time - (ship.groundT || -99) > 0.45) {
        ship.groundT = G.time;
        spawnFoam(ship.x + TG.rnd(-6, 6), ship.y + TG.rnd(-6, 6), 6);
        if (ship.isPlayer) addShake(1.4);
      }
      ship.speed *= 0.82;
    }
  }

  function emitWake(ship, dt) {
    ship.wakeT -= dt;
    if (ship.wakeT > 0 || ship.speed < 6) return;
    ship.wakeT = 0.055;
    const back = 0.40 * ship.length;
    const bx = ship.x - Math.sin(ship.angle) * back + TG.rnd(-2, 2);
    const by = ship.y + Math.cos(ship.angle) * back + TG.rnd(-2, 2);
    const k = Math.min(1, ship.speed / 50);
    spawnPart({
      layer: 'below', x: bx, y: by,
      vx: -Math.sin(ship.angle) * ship.speed * 0.12 + TG.rnd(-4, 4),
      vy: Math.cos(ship.angle) * ship.speed * 0.12 + TG.rnd(-4, 4),
      life: 0.5 + k * 0.55, max: 1.0, size: 1 + (Math.random() * 2 | 0),
      color: TG.PAL.foam, alpha: 0.5 * (0.5 + 0.5 * k)
    });
    if (ship.speed > 28 && Math.random() < 0.55) {
      const fx = ship.x + Math.sin(ship.angle) * ship.length * 0.42;
      const fy = ship.y - Math.cos(ship.angle) * ship.length * 0.42;
      const px = Math.cos(ship.angle), py = Math.sin(ship.angle);
      const side = Math.random() < 0.5 ? -1 : 1;
      spawnPart({
        layer: 'below', x: fx + px * side * TG.rnd(2, 5), y: fy + py * side * TG.rnd(2, 5),
        vx: px * side * TG.rnd(8, 22), vy: py * side * TG.rnd(8, 22),
        life: 0.3, max: 0.3, size: 1, color: TG.PAL.foam, alpha: 0.65
      });
    }
  }

  function preUpdate(ship, dt) {
    ship.spawnT += dt;
    if (ship.hitFlash > 0) ship.hitFlash -= dt;
    if (ship.fireAnim > 0) ship.fireAnim -= dt;
    if (ship.slow > 0) ship.slow -= dt;
    if (ship.sinking) {
      ship.sinkT += dt;
      if (Math.random() < dt * 16) spawnFoam(ship.x + TG.rnd(-ship.hitR, ship.hitR), ship.y + TG.rnd(-ship.hitR, ship.hitR), 1);
      if (ship.sinkT >= ship.sinkDur && !ship.isPlayer) ship.remove = true;
      return true;
    }
    if (ship.reloadTime < 900) {
      const rate = (ship.isPlayer && G.run.buff > 0) ? 1.5 : 1;
      if (ship.rlL > 0) {
        const was = ship.rlL;
        ship.rlL = Math.max(0, ship.rlL - dt * rate);
        if (was > 0 && ship.rlL === 0 && ship.isPlayer) TG.Audio.ready();
      }
      if (ship.rlR > 0) {
        const was = ship.rlR;
        ship.rlR = Math.max(0, ship.rlR - dt * rate);
        if (was > 0 && ship.rlR === 0 && ship.isPlayer) TG.Audio.ready();
      }
    }
    emitWake(ship, dt);
    // battle damage smoke
    const damaged = ship.hp < ship.maxHp * 0.45 || (ship.origTeam === 'supply' && ship.crippled);
    if (damaged && !ship.isPlayer && !ship.captured) {
      ship.smokeT -= dt;
      if (ship.smokeT <= 0) { ship.smokeT = 0.22; spawnSmoke(ship.x + TG.rnd(-5, 5), ship.y + TG.rnd(-5, 5), true); }
    }
    return false;
  }

  function avoidObstacles(ship, desired) {
    let a = desired;
    const m = 74;
    if (ship.x < m || ship.x > G.world.w - m || ship.y < m || ship.y > G.world.h - m) {
      const toCenter = TG.angleTo(G.world.w / 2 - ship.x, G.world.h / 2 - ship.y);
      a += TG.normAngle(toCenter - a) * 0.6;
    }
    const probeX = ship.x + Math.sin(ship.angle) * 48;
    const probeY = ship.y - Math.cos(ship.angle) * 48;
    for (const isl of G.islands) {
      const ex = (probeX - isl.x) / (isl.rx + 26);
      const ey = (probeY - isl.y) / (isl.ry + 26);
      if (ex * ex + ey * ey < 1) {
        const away = TG.angleTo(ship.x - isl.x, ship.y - isl.y);
        a += TG.normAngle(away - a) * 0.85;
        break;
      }
    }
    return a;
  }

  function updatePlayer(dt) {
    const p = G.player;
    if (!p || p.sunk) return;
    if (preUpdate(p, dt)) return;

    let turn = 0;
    if (G.keys.left) turn -= 1;
    if (G.keys.right) turn += 1;
    if (G.stick.active) {
      turn += TG.clamp(G.stick.x, -1, 1) * 1.25;
      const sy = G.stick.y;
      if (sy < -0.55) { if (G.stick.latch !== -1) { sailUp(); G.stick.latch = -1; } }
      else if (sy > 0.55) { if (G.stick.latch !== 1) { sailDown(); G.stick.latch = 1; } }
      else G.stick.latch = 0;
    }
    turn = TG.clamp(turn, -1, 1);
    if (Math.abs(turn) > 0.05) G.run.tut.turn = true;

    const speedRatio = TG.clamp(p.speed / (p.baseSpeed * 0.8), 0, 1);
    const turnRate = p.baseTurn * (0.6 + 0.4 * speedRatio);
    p.angle = TG.normAngle(p.angle + turn * turnRate * dt);

    const spd = sailSpeed(p);
    p.speed += (spd - p.speed) * Math.min(1, dt * 2.2);
    moveShip(p, dt);

    if (G.stage.line) checkTBreak(p);
  }

  function updateWarship(ship, dt) {
    const tgt = nearestUk(ship);
    if (!tgt) {
      ship.sail = 1;
      ship.speed += (sailSpeed(ship) - ship.speed) * Math.min(1, dt * 1.5);
      moveShip(ship, dt);
      return;
    }
    const dx = tgt.x - ship.x, dy = tgt.y - ship.y;
    const d = Math.hypot(dx, dy) || 1;
    const angTo = TG.angleTo(dx, dy);
    const rel = TG.normAngle(angTo - ship.angle);

    let side = ship.aiSide;
    if (rel > 0.5) side = 1; else if (rel < -0.5) side = -1;
    ship.aiSide = side;

    let desired;
    if (d > ship.range * 0.95) desired = angTo - side * (Math.PI / 2) * 0.42;
    else if (d > 78) desired = angTo - side * (Math.PI / 2);
    else desired = angTo - side * (Math.PI * 0.68);
    desired = avoidObstacles(ship, desired);

    const diff = TG.normAngle(desired - ship.angle);
    const turnRate = ship.baseTurn * (0.65 + 0.35 * Math.min(1, ship.speed / (ship.baseSpeed * 0.8)));
    ship.angle = TG.normAngle(ship.angle + TG.clamp(diff, -turnRate * dt, turnRate * dt));

    ship.sail = d > ship.range * 1.2 ? 2 : (d < 55 ? 0 : 1);
    const spd = sailSpeed(ship);
    ship.speed += (spd - ship.speed) * Math.min(1, dt * 1.6);
    moveShip(ship, dt);

    if (d < ship.range) {
      const arc = 0.95;
      if (!ship.sunk && ship.rlR <= 0 && Math.abs(TG.normAngle(rel - Math.PI / 2)) <= arc) fireBroadside(ship, 1, tgt);
      if (!ship.sunk && ship.rlL <= 0 && Math.abs(TG.normAngle(rel + Math.PI / 2)) <= arc) fireBroadside(ship, -1, tgt);
    }
  }

  function updateAlly(ship, dt) {
    const p = G.player;
    let desired = ship.angle;
    if (p && !p.sunk) {
      const back = 44 * (ship.allyIndex + 1) + 14;
      const tx = p.x - Math.sin(p.angle) * back;
      const ty = p.y + Math.cos(p.angle) * back;
      const dx = tx - ship.x, dy = ty - ship.y;
      const d = Math.hypot(dx, dy);
      if (d > 26) desired = TG.angleTo(dx, dy); else desired = p.angle;
      ship.sail = d > 80 ? 2 : 1;
    } else {
      const e = nearestEnemy(ship);
      if (e) { desired = TG.angleTo(e.x - ship.x, e.y - ship.y); ship.sail = 1; }
    }
    desired = avoidObstacles(ship, desired);
    const diff = TG.normAngle(desired - ship.angle);
    const turnRate = ship.baseTurn * 1.1;
    ship.angle = TG.normAngle(ship.angle + TG.clamp(diff, -turnRate * dt, turnRate * dt));

    const spd = sailSpeed(ship);
    if (ship.speed > spd) ship.speed += (spd - ship.speed) * Math.min(1, dt * 3.5);
    else ship.speed += (spd - ship.speed) * Math.min(1, dt * 1.8);
    moveShip(ship, dt);

    if (ship.rlL <= 0 || ship.rlR <= 0) {
      const e = nearestEnemy(ship);
      if (e) {
        const dx = e.x - ship.x, dy = e.y - ship.y;
        const d = Math.hypot(dx, dy);
        if (d < ship.range) {
          const rel = TG.normAngle(TG.angleTo(dx, dy) - ship.angle);
          if (ship.rlR <= 0 && Math.abs(TG.normAngle(rel - Math.PI / 2)) <= 0.95) fireBroadside(ship, 1, e);
          else if (ship.rlL <= 0 && Math.abs(TG.normAngle(rel + Math.PI / 2)) <= 0.95) fireBroadside(ship, -1, e);
        }
      }
    }
  }

  function updateSupply(ship, dt) {
    let nearest = null, nd = 1e9;
    if (!ship.crippled) {
      for (const u of G.ships) {
        if (u.origTeam !== 'uk' || u.sunk || u.sinking) continue;
        const d = Math.hypot(u.x - ship.x, u.y - ship.y);
        if (d < nd) { nd = d; nearest = u; }
      }
    }
    let desired = ship.angle;
    if (nearest && nd < 320) {
      desired = TG.angleTo(ship.x - nearest.x, ship.y - nearest.y);
    } else if (!ship.crippled) {
      // cruise gently north-east
      desired = 0.35;
    }
    desired = avoidObstacles(ship, desired);
    const diff = TG.normAngle(desired - ship.angle);
    const tr = ship.baseTurn * (ship.crippled ? 0.35 : 1);
    ship.angle = TG.normAngle(ship.angle + TG.clamp(diff, -tr * dt, tr * dt));
    ship.sail = ship.crippled ? 0 : 1;
    let spd = sailSpeed(ship);
    if (ship.crippled) spd = 0;
    ship.speed += (spd - ship.speed) * Math.min(1, dt * (ship.crippled ? 2.5 : 1.4));
    moveShip(ship, dt);

    if (!ship.crippled && ship.hp <= ship.maxHp * 0.5) {
      ship.crippled = true;
      ship.speed = 0;
      TG.Audio.deny();
      toast('보급선 무력화! 가까이 접현해 나포하라!', 2600);
      for (let i = 0; i < 10; i++) spawnSmoke(ship.x + TG.rnd(-8, 8), ship.y + TG.rnd(-8, 8), true);
    }
    if (ship.crippled) {
      const p = G.player;
      if (p && !p.sunk && !p.sinking) {
        const d = Math.hypot(p.x - ship.x, p.y - ship.y);
        if (d < 86) {
          ship.capture += dt / CAPTURE_TIME;
          if (Math.random() < dt * 12) spawnSpark(ship.x + TG.rnd(-8, 8), ship.y + TG.rnd(-8, 8), TG.PAL.gold);
          if (ship.capture >= 1) captureSupply(ship);
        } else {
          ship.capture = Math.max(0, ship.capture - dt * 0.5);
        }
      } else {
        ship.capture = Math.max(0, ship.capture - dt * 0.5);
      }
    }
  }

  function updateCaptured(ship, dt) {
    const diff = TG.normAngle(0 - ship.angle);
    ship.angle = TG.normAngle(ship.angle + TG.clamp(diff, -0.5 * dt, 0.5 * dt));
    ship.speed += (22 - ship.speed) * Math.min(1, dt * 1.5);
    moveShip(ship, dt);
    if (ship.y < -36 || ship.x < -36 || ship.x > G.world.w + 36) ship.remove = true;
  }

  function updateFireship(ship, dt) {
    const tgt = nearestUk(ship);
    let desired = ship.angle, chasing = false;
    if (tgt) {
      const d = Math.hypot(tgt.x - ship.x, tgt.y - ship.y);
      if (d < 330) {
        chasing = true;
        desired = TG.angleTo(tgt.x - ship.x, tgt.y - ship.y);
        if (d < tgt.hitR + ship.hitR + 4) { explodeFireship(ship); return; }
      }
    }
    if (!chasing) desired = TG.angleTo(ship.homeX - ship.x, ship.homeY - ship.y);
    desired = avoidObstacles(ship, desired);
    const diff = TG.normAngle(desired - ship.angle);
    ship.angle = TG.normAngle(ship.angle + TG.clamp(diff, -ship.baseTurn * dt, ship.baseTurn * dt));
    const spd = chasing ? ship.baseSpeed * (ship.slow > 0 ? 0.5 : 1) : 16;
    ship.speed += (spd - ship.speed) * Math.min(1, dt * 2);
    moveShip(ship, dt);
    ship.fireT -= dt;
    if (ship.fireT <= 0) {
      ship.fireT = 0.055;
      spawnFire(ship.x + TG.rnd(-4, 4), ship.y + TG.rnd(-4, 4));
      if (Math.random() < 0.45) spawnSmoke(ship.x + TG.rnd(-4, 4), ship.y + TG.rnd(-4, 4), true);
    }
  }

  function updateFort(ship, dt) {
    if (ship.rlL > 0) return;
    const tgt = nearestUk(ship);
    if (!tgt) return;
    const dx = tgt.x - ship.x, dy = tgt.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > ship.range) return;
    ship.rlL = ship.reloadTime;
    ship.fireAnim = 0.2;
    const baseAng = TG.angleTo(dx, dy);
    for (let i = 0; i < ship.guns; i++) {
      const spread = (i - (ship.guns - 1) / 2) * 0.15 + TG.rnd(-0.05, 0.05);
      const ang = baseAng + spread;
      spawnBall(ship.x + Math.sin(ang) * 14, ship.y - Math.cos(ang) * 14, ang, ship.ballSpeed, 'enemy', ship.dmg, 'round', ship, ship.range + 25);
    }
    for (let i = 0; i < 8; i++) spawnSmoke(ship.x + TG.rnd(-10, 10), ship.y + TG.rnd(-10, 10));
    for (let i = 0; i < 3; i++) spawnPart({ layer: 'above', x: ship.x + Math.sin(baseAng) * 15, y: ship.y - Math.cos(baseAng) * 15, vx: Math.sin(baseAng) * 40, vy: -Math.cos(baseAng) * 40, life: 0.1, max: 0.1, size: 4, color: TG.PAL.fireHot, alpha: 1 });
    addShake(1.2);
    TG.Audio.cannon(false, true);
  }

  function updateBalls(dt) {
    for (const b of G.balls) {
      if (b.dead) continue;
      const px = b.x, py = b.y;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.dist += b.spd * dt;
      let hit = null;
      for (const s of G.ships) {
        if (s.sunk || s.sinking || s.captured || s.remove) continue;
        if (!hostile(b.team, s)) continue;
        const rr = s.hitR + 1.5;
        const ddx = b.x - s.x, ddy = b.y - s.y;
        if (ddx * ddx + ddy * ddy <= rr * rr) { hit = s; break; }
      }
      if (hit) {
        b.dead = true;
        b.x = hit.x + (b.x - hit.x) * 0.5;
        b.y = hit.y + (b.y - hit.y) * 0.5;
        hitShipWithBall(b, hit);
        continue;
      }
      if (b.dist >= b.maxDist || b.x < -8 || b.y < -8 || b.x > G.world.w + 8 || b.y > G.world.h + 8) {
        b.dead = true;
        if (b.type === 'explosive') {
          spawnExplosion(b.x, b.y, 0.6);
          TG.Audio.explosion(false);
          for (const s of G.ships) {
            if (s.sunk || s.sinking || s.captured) continue;
            if (!hostile(b.team, s)) continue;
            const dd = Math.hypot(s.x - b.x, s.y - b.y);
            if (dd < 30 + s.hitR) dealDamage(s, b.dmg * 0.55, b.owner, 'explosive');
          }
          addShake(1.5);
        } else {
          spawnFoam(b.x, b.y, 3);
          spawnPart({ layer: 'above', x: b.x, y: b.y, vx: 0, vy: -18, life: 0.22, max: 0.22, size: 2, color: TG.PAL.foam, alpha: 0.9 });
          TG.Audio.splash();
        }
      }
    }
    if (G.balls.some(function (b) { return b.dead; })) {
      G.balls = G.balls.filter(function (b) { return !b.dead; });
    }
  }

  function hitShipWithBall(b, ship) {
    if (b.type === 'explosive') {
      spawnExplosion(b.x, b.y, 0.8);
      TG.Audio.explosion(false);
      addShake(2.2);
      dealDamage(ship, b.dmg, b.owner, 'explosive');
      for (const o of G.ships) {
        if (o === ship || o.sunk || o.sinking || o.captured) continue;
        if (!hostile(b.team, o)) continue;
        const d = Math.hypot(o.x - b.x, o.y - b.y);
        if (d < 34 + o.hitR) dealDamage(o, b.dmg * 0.55, b.owner, 'explosive');
      }
    } else {
      if (b.type === 'chain' && !ship.crippled) {
        ship.slow = Math.max(ship.slow, ship.isBoss ? 2.8 : 4.8);
      }
      spawnHit(b.x, b.y, b.type);
      TG.Audio.hit();
      if (ship.origTeam === 'uk') TG.Audio.hullHit();
      dealDamage(ship, b.dmg, b.owner, b.type);
    }
  }

  function separateShips() {
    const arr = G.ships;
    for (let i = 0; i < arr.length; i++) {
      const a = arr[i];
      if (a.sunk || a.sinking || a.captured || a.remove) continue;
      for (let j = i + 1; j < arr.length; j++) {
        const b = arr[j];
        if (b.sunk || b.sinking || b.captured || b.remove) continue;
        if (a.origTeam === 'supply' && b.origTeam === 'supply') continue;
        const af = a.type === 'fort', bf = b.type === 'fort';
        if (af && bf) continue;
        let dx = b.x - a.x, dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        const minD = (a.hitR + b.hitR) * (af || bf ? 0.95 : 0.82);
        if (d < minD) {
          if (d < 0.001) { dx = 1; dy = 0; d = 1; }
          const nx = dx / d, ny = dy / d;
          const push = minD - d;
          if (af) { b.x += nx * push; b.y += ny * push; b.speed *= 0.9; }
          else if (bf) { a.x -= nx * push; a.y -= ny * push; a.speed *= 0.9; }
          else {
            a.x -= nx * push * 0.5; a.y -= ny * push * 0.5;
            b.x += nx * push * 0.5; b.y += ny * push * 0.5;
            a.speed *= 0.97; b.speed *= 0.97;
            if ((a.isPlayer || b.isPlayer) && G.time - G.ramT > 0.5) {
              G.ramT = G.time;
              addShake(1.2);
              spawnFoam((a.x + b.x) / 2, (a.y + b.y) / 2, 4);
            }
          }
        }
      }
    }
  }

  function checkTBreak(p) {
    const run = G.run, line = G.stage.line;
    if (!line || run.buff > 0 || run.buffCd > 0) return;
    const x1 = p.prevX, y1 = p.prevY, x2 = p.x, y2 = p.y;
    const x3 = line.ax, y3 = line.ay, x4 = line.bx, y4 = line.by;
    const d1 = (x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1);
    const d2 = (x2 - x1) * (y4 - y1) - (y2 - y1) * (x4 - x1);
    const d3 = (x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3);
    const d4 = (x4 - x3) * (y2 - y3) - (y4 - y3) * (x2 - x3);
    if (((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0))) {
      const lineAng = Math.atan2(x4 - x3, -(y4 - y3));
      const diff = Math.abs(TG.normAngle(p.angle - lineAng));
      const parallel = Math.abs(Math.cos(diff));
      if (parallel < 0.62) {
        const ix = (x1 + x2) / 2, iy = (y1 + y2) / 2;
        let near = false;
        for (const s of G.ships) {
          if (s.origTeam === 'enemy' && !s.sunk && s.lineShip && Math.hypot(s.x - ix, s.y - iy) < 250) { near = true; break; }
        }
        if (near) triggerTBreak(p);
      }
    }
  }

  function triggerTBreak(p) {
    const run = G.run;
    run.buff = 8; run.buffCd = 14; run.tbreaks++;
    run.flash = 0.55;
    addShake(3);
    TG.Audio.tbreak();
    spawnText('T-BREAK!', p.x, p.y - 32, TG.PAL.gold);
    toast('T자 돌파 성공! 사기 상승 — 화력 1.5배 · 장전 속도 ↑', 2800);
    for (let i = 0; i < 20; i++) spawnSpark(p.x + TG.rnd(-16, 16), p.y + TG.rnd(-16, 16), TG.PAL.gold);
  }

  function checkStageClear() {
    const run = G.run;
    if (run.cleared || run.failTimer > 0 || run.pending.length > 0) return;
    let allDown = false;
    const all = G.registry;
    if (G.stage.id === 2) {
      const escorts = all.filter(function (s) { return s.origTeam === 'enemy'; });
      const supplies = all.filter(function (s) { return s.origTeam === 'supply'; });
      allDown = escorts.length > 0 && escorts.every(function (s) { return s.sunk; }) &&
        supplies.length > 0 && supplies.every(function (s) { return s.sunk || s.captured; });
    } else {
      const enemies = all.filter(function (s) { return s.origTeam === 'enemy'; });
      allDown = enemies.length > 0 && enemies.every(function (s) { return s.sunk; });
      if (G.stage.id === 4) {
        allDown = allDown && run.trinidadSpawned && !!run.trinidad && run.trinidad.sunk;
      }
    }
    if (allDown) {
      run.cleared = true;
      run.clearTimer = 1.9;
      TG.Audio.clearFanfare();
      toast('해역 제압!!', 1900);
    }
  }

  function finishStage() {
    const run = G.run, stage = G.stage;
    const bonus = stage.bonus || 0;
    const total = run.gold + bonus;
    const save = G.save;
    save.gold += total;
    save.cleared[G.stageIndex] = true;
    if (G.stageIndex + 1 > save.maxUnlocked) save.maxUnlocked = Math.min(3, G.stageIndex + 1);
    save.stats.kills += run.kills;
    save.stats.captures += run.captures;
    save.stats.tbreaks += run.tbreaks;
    save.stats.runs += 1;
    save.tutorialSeen = true;
    TG.Save.write();
    G.over = true;
    run.finished = true;
    const result = {
      stageIndex: G.stageIndex,
      isFinal: G.stageIndex === TG.STAGES.length - 1,
      kills: run.kills, captures: run.captures, sunkSupplies: run.sunkSupplies, tbreaks: run.tbreaks,
      goldBattle: run.gold, bonus: bonus, total: total, goldAfter: save.gold, time: Math.round(G.time)
    };
    if (hooks.onClear) hooks.onClear(result);
  }

  function triggerFail() {
    G.over = true;
    TG.Audio.fail();
    if (hooks.onFail) hooks.onFail({
      stageIndex: G.stageIndex, kills: G.run.kills, captures: G.run.captures,
      sunkSupplies: G.run.sunkSupplies, tbreaks: G.run.tbreaks, goldRun: G.run.gold
    });
  }

  function updateTimers(dt) {
    const run = G.run;
    if (run.buff > 0) run.buff = Math.max(0, run.buff - dt);
    if (run.buffCd > 0) run.buffCd = Math.max(0, run.buffCd - dt);
    if (run.flash > 0) run.flash = Math.max(0, run.flash - dt * 1.6);
    if (G.cam.shake > 0) G.cam.shake = Math.max(0, G.cam.shake - dt * 16);
    for (let i = run.pending.length - 1; i >= 0; i--) {
      const p = run.pending[i];
      p.t -= dt;
      if (p.t <= 0) { run.pending.splice(i, 1); p.fn(); }
    }
    for (const l of G.windLines) {
      const sp = 34 + l.len * 5;
      l.x += Math.sin(G.wind.angle) * sp * dt;
      l.y += -Math.cos(G.wind.angle) * sp * dt;
      if (l.x < -6) l.x += VW + 12; else if (l.x > VW + 6) l.x -= VW + 12;
      if (l.y < -6) l.y += VH + 12; else if (l.y > VH + 6) l.y -= VH + 12;
    }
  }

  function updateParts(dt) {
    if (G.parts.length) {
      const wa = G.wind.angle;
      for (const p of G.parts) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.smoke) { p.vx += Math.sin(wa) * 10 * dt; p.vy += -Math.cos(wa) * 10 * dt; p.vx *= 0.98; p.vy *= 0.98; }
        p.life -= dt;
      }
      G.parts = G.parts.filter(function (p) { return p.life > 0; });
    }
    if (G.texts.length) {
      for (const t of G.texts) { t.y += t.vy * dt; t.vy *= 0.94; t.life -= dt; }
      G.texts = G.texts.filter(function (t) { return t.life > 0; });
    }
  }

  function update(dt) {
    G.time += dt;
    const run = G.run;

    updateTimers(dt);
    const wd = G.wind;
    wd.timer -= dt;
    if (wd.timer <= 0) {
      wd.timer = TG.rnd(14, 22);
      wd.target = wd.base + TG.rnd(-wd.range, wd.range);
    }
    const wdiff = TG.normAngle(wd.target - wd.angle);
    const wstep = wd.drift * dt;
    if (Math.abs(wdiff) <= wstep) wd.angle = wd.target;
    else wd.angle = TG.normAngle(wd.angle + Math.sign(wdiff) * wstep);

    updatePlayer(dt);

    for (const ship of G.ships) {
      if (!ship || ship === G.player || ship.remove) continue;
      if (preUpdate(ship, dt)) continue;
      if (ship.captured) { updateCaptured(ship, dt); continue; }
      if (ship.ai === 'warship') updateWarship(ship, dt);
      else if (ship.ai === 'ally') updateAlly(ship, dt);
      else if (ship.ai === 'supply') updateSupply(ship, dt);
      else if (ship.ai === 'fireship') updateFireship(ship, dt);
      else if (ship.ai === 'fort') updateFort(ship, dt);
    }

    separateShips();
    updateBalls(dt);
    updateParts(dt);

    // remove dead/sunk ships (keep player reference even if sunk)
    let needFilter = false;
    for (const s of G.ships) { if (s.remove) { needFilter = true; break; } }
    if (needFilter) G.ships = G.ships.filter(function (s) { return !s.remove; });

    // camera follow
    if (G.player) {
      const tx = TG.clamp(G.player.x - VW / 2, 0, Math.max(0, G.world.w - VW));
      const ty = TG.clamp(G.player.y - VH / 2, 0, Math.max(0, G.world.h - VH));
      G.cam.x += (tx - G.cam.x) * Math.min(1, dt * 6);
      G.cam.y += (ty - G.cam.y) * Math.min(1, dt * 6);
    }

    if (run.failTimer > 0) {
      run.failTimer -= dt;
      if (run.failTimer <= 0) { triggerFail(); return; }
    }
    checkStageClear();
    if (run.cleared && run.clearTimer > 0) {
      run.clearTimer -= dt;
      if (run.clearTimer <= 0) finishStage();
    }
  }

  function updateAmbient(dt) {
    G.time += dt;
    if (G.run && G.run.flash > 0) G.run.flash = Math.max(0, G.run.flash - dt * 1.6);
    if (G.cam.shake > 0) G.cam.shake = Math.max(0, G.cam.shake - dt * 16);
    updateParts(dt);
    for (const l of G.windLines) {
      const sp = 34 + l.len * 5;
      l.x += Math.sin(G.wind.angle) * sp * dt;
      l.y += -Math.cos(G.wind.angle) * sp * dt;
      if (l.x < -6) l.x += VW + 12; else if (l.x > VW + 6) l.x -= VW + 12;
      if (l.y < -6) l.y += VH + 12; else if (l.y > VH + 6) l.y -= VH + 12;
    }
  }

  /* =========================================================
     Rendering
     ========================================================= */
  function drawShip(g, s) {
    const spr = s.sprite;
    if (!spr) return;
    g.save();
    if (s.sinking) {
      const t = TG.clamp(s.sinkT / s.sinkDur, 0, 1);
      const scale = s.type === 'fort' ? (1 - 0.5 * t) : (1 - 0.32 * t);
      g.globalAlpha = s.type === 'fort' ? (1 - t) : (1 - 0.85 * t);
      g.translate(s.x, s.y + t * 3);
      g.rotate(s.angle + (s.type === 'fort' ? 0 : t * 0.4 * s.sinkDir));
      g.scale(scale, scale);
    } else {
      g.translate(s.x, s.y);
      g.rotate(s.angle);
    }
    const oy = -(3 + spr.length / 2);
    const ox = -Math.round(spr.w / 2);
    g.drawImage(spr.canvas, ox, Math.round(oy));
    if (s.hitFlash > 0 && !s.sinking) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = TG.clamp(s.hitFlash / 0.14, 0, 1) * 0.55;
      g.drawImage(spr.canvas, ox, Math.round(oy));
      g.globalCompositeOperation = 'source-over';
    }
    g.restore();

    if (!s.sinking && s.type !== 'fort') {
      const fc = TG.flags[s.flag] || TG.flags.fr;
      const back = s.length * 0.10;
      const fx = s.x - Math.sin(s.angle) * back;
      const fy = s.y + Math.cos(s.angle) * back;
      const wdir = Math.atan2(-Math.cos(G.wind.angle), Math.sin(G.wind.angle));
      g.save();
      g.translate(Math.round(fx), Math.round(fy));
      g.rotate(wdir + Math.sin(G.time * 7 + s.x * 0.07) * 0.10);
      g.drawImage(fc, 0, -3);
      g.restore();
    } else if (!s.sinking && s.type === 'fort') {
      const fc = TG.flags[s.flag] || TG.flags.es;
      g.save();
      g.translate(Math.round(s.x), Math.round(s.y - 2));
      g.rotate(Math.atan2(-Math.cos(G.wind.angle), Math.sin(G.wind.angle)));
      g.drawImage(fc, 0, -3);
      g.restore();
    }
  }

  function drawShipOverlays(g, s) {
    if (s.sinking || s.sunk || s.remove || s.isPlayer) return;
    const top = s.y - s.length * 0.52 - 6;
    if (s.hp < s.maxHp || s.origTeam === 'supply') {
      const w = s.isBoss ? 34 : 20;
      const pct = TG.clamp(s.hp / s.maxHp, 0, 1);
      const x = Math.round(s.x - w / 2), y = Math.round(top);
      g.fillStyle = 'rgba(6,10,26,0.8)';
      g.fillRect(x - 1, y - 1, w + 2, 4);
      if (s.origTeam === 'supply') g.fillStyle = s.crippled ? '#ffe25a' : TG.PAL.gold;
      else if (s.origTeam === 'ally') g.fillStyle = '#6ad06a';
      else g.fillStyle = '#e05040';
      g.fillRect(x, y, Math.max(1, Math.round(w * pct)), 2);
    }
    if (s.origTeam === 'supply' && s.crippled && !s.captured) {
      const w = 28, x = Math.round(s.x - w / 2), y = Math.round(top - 7);
      g.fillStyle = 'rgba(6,10,26,0.88)'; g.fillRect(x - 1, y - 1, w + 2, 5);
      g.fillStyle = '#3a2a10'; g.fillRect(x, y, w, 3);
      g.fillStyle = s.capture > 0 ? '#ffe25a' : TG.PAL.gold;
      g.fillRect(x, y, Math.round(w * TG.clamp(s.capture, 0, 1)), 3);
      g.fillStyle = TG.PAL.white;
      g.fillRect(x - 5, y, 2, 3); g.fillRect(x - 6, y + 2, 4, 1);
    }
  }

  function drawBalls(g) {
    for (const b of G.balls) {
      if (b.dead) continue;
      const x = Math.round(b.x), y = Math.round(b.y);
      g.fillStyle = 'rgba(0,0,0,0.32)';
      g.fillRect(x - 1, y + 2, 2, 1);
      if (b.type === 'explosive') {
        g.fillStyle = TG.PAL.fire; g.fillRect(x - 2, y - 2, 4, 4);
        g.fillStyle = TG.PAL.fireHot; g.fillRect(x - 1, y - 1, 2, 2);
      } else if (b.type === 'chain') {
        g.fillStyle = '#c8ccd8'; g.fillRect(x - 1, y - 1, 2, 2);
        g.fillStyle = '#7a8094'; g.fillRect(Math.round(x - b.vx * 0.028), Math.round(y - b.vy * 0.028), 2, 1);
      } else {
        g.fillStyle = '#1c1c26'; g.fillRect(x - 1, y - 1, 2, 2);
        g.fillStyle = '#9aa0b8'; g.fillRect(x - 1, y - 1, 1, 1);
      }
    }
  }

  function drawParticles(g, layer) {
    for (const p of G.parts) {
      if (p.layer !== layer) continue;
      const k = TG.clamp(p.life / p.max, 0, 1);
      g.globalAlpha = p.alpha * (p.smoke ? (0.25 + 0.65 * k) : Math.min(1, k * 1.6));
      g.fillStyle = p.color;
      const sz = p.smoke ? Math.max(1, Math.round(p.size * (1.5 - 0.5 * k))) : p.size;
      g.fillRect(Math.round(p.x - sz / 2), Math.round(p.y - sz / 2), sz, sz);
    }
    g.globalAlpha = 1;
  }

  function drawAimGuides(g) {
    const p = G.player;
    if (!p || p.sunk || p.sinking || G.over || G.paused) return;
    const sides = [[-1, p.rlL], [1, p.rlR]];
    for (const item of sides) {
      const side = item[0], rl = item[1];
      if (rl > 0) continue;
      const perp = p.angle + side * Math.PI / 2;
      const svx = Math.sin(perp), svy = -Math.cos(perp);
      const ox = p.x + svx * p.beam * 0.5, oy = p.y + svy * p.beam * 0.5;
      const tgt = pickAutoTarget(p, side);
      let ang = perp, len = 20;
      if (tgt) {
        const tvx = Math.sin(tgt.angle) * tgt.speed, tvy = -Math.cos(tgt.angle) * tgt.speed;
        ang = leadAngle(ox, oy, tgt.x, tgt.y, tvx, tvy, p.ballSpeed, 0);
        len = Math.min(48, Math.hypot(tgt.x - ox, tgt.y - oy));
        const rx = Math.round(tgt.x), ry = Math.round(tgt.y), rr = Math.round(tgt.hitR + 5);
        const blink = 0.55 + 0.35 * Math.sin(G.time * 10);
        g.fillStyle = 'rgba(244,197,74,' + blink.toFixed(2) + ')';
        g.fillRect(rx - rr, ry, 3, 1); g.fillRect(rx + rr - 2, ry, 3, 1);
        g.fillRect(rx, ry - rr, 1, 3); g.fillRect(rx, ry + rr - 2, 1, 3);
      }
      const dx = Math.sin(ang), dy = -Math.cos(ang);
      g.fillStyle = tgt ? 'rgba(244,197,74,0.55)' : 'rgba(200,230,255,0.30)';
      for (let d = 6; d < len; d += 6) {
        g.fillRect(Math.round(ox + dx * d), Math.round(oy + dy * d), 2, 2);
      }
    }
  }

  function drawEnemyLine(g) {
    const line = G.stage.line;
    if (!line) return;
    const ships = G.ships.filter(function (s) { return s.lineShip && s.origTeam === 'enemy' && !s.sunk; });
    if (ships.length < 2) return;
    let minX = 1e9, maxX = -1e9;
    for (const s of ships) { if (s.x < minX) minX = s.x; if (s.x > maxX) maxX = s.x; }
    const dx = line.bx - line.ax, dy = line.by - line.ay;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const t0 = Math.max(0, (minX - 40 - line.ax) / dx);
    const t1 = Math.min(1, (maxX + 40 - line.ax) / dx);
    g.fillStyle = 'rgba(255,210,120,0.28)';
    for (let d = 0; d <= (t1 - t0) * len; d += 14) {
      const px = line.ax + ux * (t0 * len + d);
      const py = line.ay + uy * (t0 * len + d);
      g.fillRect(Math.round(px), Math.round(py), 6, 1);
    }
  }

  function drawEdgeIndicators(g) {
    if (!G.player) return;
    const camX = G.cam.x, camY = G.cam.y;
    const pad = 9;
    let count = 0;
    for (const s of G.ships) {
      if (s.origTeam !== 'enemy' || s.sunk || s.sinking || s.remove) continue;
      const sx = s.x - camX, sy = s.y - camY;
      if (sx >= 0 && sx <= VW && sy >= 0 && sy <= VH) continue;
      if (count > 10) break;
      count++;
      const px = TG.clamp(sx, pad, VW - pad);
      const py = TG.clamp(sy, pad, VH - pad);
      const boss = s.isBoss;
      const col = boss ? TG.PAL.gold : (s.origTeam === 'supply' ? '#ffe25a' : '#ff6a58');
      const blink = 0.65 + 0.35 * Math.sin(G.time * 8 + s.x * 0.02);
      g.globalAlpha = blink;
      g.fillStyle = '#07102a'; g.fillRect(Math.round(px) - 3, Math.round(py) - 3, boss ? 7 : 5, boss ? 7 : 5);
      g.fillStyle = col; g.fillRect(Math.round(px) - 2, Math.round(py) - 2, boss ? 5 : 3, boss ? 5 : 3);
      g.globalAlpha = 1;
    }
  }

  function render() {
    if (!ctx || !G.stage) return;
    const g = ctx;
    g.imageSmoothingEnabled = false;
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';

    const shk = G.cam.shake;
    let shx = 0, shy = 0;
    if (shk > 0.15) {
      shx = Math.round(TG.rnd(-shk, shk));
      shy = Math.round(TG.rnd(-shk, shk));
    }
    const camX = Math.round(G.cam.x) + shx;
    const camY = Math.round(G.cam.y) + shy;

    TG.drawSea(g, G.theme, camX, camY, G.time, G.wind.angle);

    // wind streaks (screen space)
    g.fillStyle = 'rgba(205,232,255,0.28)';
    for (const l of G.windLines) {
      g.fillRect(Math.round(l.x), Math.round(l.y), 1, 1);
      g.fillRect(Math.round(l.x + Math.sin(G.wind.angle) * l.len), Math.round(l.y - Math.cos(G.wind.angle) * l.len), 1, 1);
      g.fillRect(Math.round(l.x + Math.sin(G.wind.angle) * l.len * 2), Math.round(l.y - Math.cos(G.wind.angle) * l.len * 2), 1, 1);
    }

    g.save();
    g.translate(-camX, -camY);

    if (landCanvas) g.drawImage(landCanvas, 0, 0);
    if (G.stage.line) drawEnemyLine(g);
    drawParticles(g, 'below');

    const list = G.ships.filter(function (s) { return !s.remove; }).slice().sort(function (a, b) { return a.y - b.y; });
    for (const s of list) drawShip(g, s);
    drawBalls(g);
    drawParticles(g, 'above');
    drawAimGuides(g);
    for (const s of list) drawShipOverlays(g, s);

    for (const t of G.texts) {
      const k = TG.clamp(t.life / t.max, 0, 1);
      g.globalAlpha = Math.min(1, k * 2);
      TG.drawPixelText(g, t.text, t.x, t.y, t.color, 1, 'center', '#07102a');
      g.globalAlpha = 1;
    }
    g.restore();

    drawEdgeIndicators(g);

    if (G.run && G.run.flash > 0) {
      g.fillStyle = 'rgba(255,215,110,' + (Math.min(1, G.run.flash * 1.6) * 0.30).toFixed(3) + ')';
      g.fillRect(0, 0, VW, VH);
    }
  }

  /* =========================================================
     HUD snapshot
     ========================================================= */
  function objectiveText() {
    const st = G.stage, run = G.run;
    const all = G.registry;
    const enemies = all.filter(function (s) { return s.origTeam === 'enemy'; });
    if (st.id === 2) {
      const escorts = enemies;
      const supplies = all.filter(function (s) { return s.origTeam === 'supply'; });
      const eDown = escorts.filter(function (s) { return s.sunk; }).length;
      const cap = supplies.filter(function (s) { return s.captured; }).length;
      const sunked = supplies.filter(function (s) { return s.sunk; }).length;
      return '호위함 격파 ' + eDown + '/' + escorts.length + ' · 보급선 나포 ' + cap + ' · 격침 ' + sunked + ' (총 ' + supplies.length + '척)';
    }
    if (st.id === 3) {
      const forts = enemies.filter(function (s) { return s.type === 'fort'; });
      const war = enemies.filter(function (s) { return s.type !== 'fort'; });
      return '해안 포대 ' + forts.filter(function (s) { return s.sunk; }).length + '/' + forts.length +
        ' · 적 함선 격침 ' + war.filter(function (s) { return s.sunk; }).length + '/' + war.length;
    }
    if (st.id === 4) {
      const total = st.totalEnemies || enemies.length;
      const down = enemies.filter(function (s) { return s.sunk; }).length;
      const buc = enemies.find(function (s) { return s.type === 'bucentaure'; });
      const tri = enemies.find(function (s) { return s.type === 'trinidad'; });
      let txt = '연합함대 격파 ' + down + '/' + total + ' · 부상당트 ' + (buc && buc.sunk ? '격침' : '생존');
      if (tri) txt += ' · 트리니다드 ' + (tri.sunk ? '격침' : '생존');
      return txt;
    }
    const total = enemies.length;
    const down = enemies.filter(function (s) { return s.sunk; }).length;
    return '적 함선 격침 ' + down + '/' + total;
  }

  function bossInfo() {
    let best = null;
    for (const s of G.ships) {
      if (!s.isBoss || s.origTeam !== 'enemy' || s.sunk || s.sinking || s.remove) continue;
      if (s.spawnT < 0.3) continue;
      if (!best || s.type === 'trinidad') best = s;
    }
    if (!best) return null;
    return { name: best.name, hp: Math.max(0, Math.ceil(best.hp)), maxHp: Math.ceil(best.maxHp), pct: TG.clamp(best.hp / best.maxHp, 0, 1), type: best.type };
  }

  function snapshot() {
    const p = G.player;
    const run = G.run;
    if (!G.stage) {
      return {
        active: false, paused: false, over: false, stageIndex: 0, hp: 0, maxHp: 0, alive: false, hpPct: 0,
        rlL: 0, rlR: 0, reloadMax: 1, sail: 0, sailName: '반돛', wind: 0, gold: G.save ? G.save.gold : 0, goldRun: 0,
        ammo: run.ammo, ammoType: 'round', buff: 0, buffCd: 0, objective: '', boss: null,
        tut: run.tut, kills: 0, captures: 0, sunkSupplies: 0, tbreaks: 0, cleared: false, time: 0, enemyCount: 0
      };
    }
    return {
      active: G.active, paused: G.paused, over: G.over,
      stageIndex: G.stageIndex,
      stageChapter: G.stage ? G.stage.chapter : '',
      stageName: G.stage ? G.stage.name : '',
      hp: p ? Math.max(0, Math.ceil(p.hp)) : 0,
      maxHp: p ? Math.ceil(p.maxHp) : 0,
      alive: !!p && !p.sunk && !p.sinking,
      hpPct: p ? TG.clamp(p.hp / p.maxHp, 0, 1) : 0,
      rlL: p ? p.rlL : 0, rlR: p ? p.rlR : 0,
      reloadMax: p ? p.reloadTime : 1,
      sail: p ? p.sail : 0,
      sailName: SAIL_NAMES[p ? p.sail : 0],
      x: p ? Math.round(p.x) : 0, y: p ? Math.round(p.y) : 0,
      speed: p ? Math.round(p.speed) : 0,
      angle: p ? p.angle : 0,
      wind: G.wind.angle,
      gold: (G.save ? G.save.gold : 0) + (run.finished ? 0 : run.gold),
      goldRun: run.gold,
      ammo: { round: Infinity, chain: run.ammo.chain, explosive: run.ammo.explosive },
      ammoType: run.ammoType,
      buff: run.buff, buffCd: run.buffCd,
      objective: objectiveText(),
      boss: bossInfo(),
      tut: { sail: run.tut.sail, turn: run.tut.turn, fire: run.tut.fire, hit: run.tut.hit, hidden: run.tut.hidden },
      kills: run.kills, captures: run.captures, sunkSupplies: run.sunkSupplies, tbreaks: run.tbreaks,
      cleared: run.cleared, time: G.time,
      enemyCount: G.registry.filter(function (s) { return s.origTeam === 'enemy' && !s.sunk; }).length,
      shipCount: G.ships.length, ballCount: G.balls.length
    };
  }

  function markTutorialDone() {
    if (G.run && G.run.tut) { G.run.tut.hidden = true; }
    if (G.save) { G.save.tutorialSeen = true; TG.Save.write(); }
  }

  /* =========================================================
     Main loop
     ========================================================= */
  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    if (!G.active) return;
    if (!lastTs) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (dt < 0) dt = 0;
    if (dt > 0.1) dt = 0.1;

    if (G.paused) {
      if (hooks.onHud) hooks.onHud(snapshot());
      return;
    }
    if (!G.over) {
      acc += dt;
      let steps = 0;
      while (acc >= STEP && steps < 6) {
        update(STEP);
        acc -= STEP;
        steps++;
        if (G.over) break;
      }
      if (acc > STEP) acc = 0;
    } else {
      updateAmbient(dt);
    }
    render();
    if (hooks.onHud) hooks.onHud(snapshot());
  }

  /* =========================================================
     Debug / test hooks (not used by gameplay)
     ========================================================= */
  const debug = {
    state: function () { return snapshot(); },
    raw: function () { return G; },
    teleport: function (x, y, angle) {
      if (!G.player) return;
      G.player.x = x; G.player.y = y; G.player.prevX = x; G.player.prevY = y;
      if (angle !== undefined) G.player.angle = angle;
      G.cam.x = TG.clamp(x - VW / 2, 0, Math.max(0, G.world.w - VW));
      G.cam.y = TG.clamp(y - VH / 2, 0, Math.max(0, G.world.h - VH));
    },
    placeEnemyAtSide: function (side, dist) {
      const p = G.player;
      const e = G.ships.find(function (s) { return s.origTeam === 'enemy' && !s.sunk && !s.sinking && s.type !== 'fort' && s.type !== 'fireship'; });
      if (!p || !e) return null;
      dist = dist || 84;
      const perp = p.angle + side * Math.PI / 2;
      e.x = p.x + Math.sin(perp) * dist;
      e.y = p.y - Math.cos(perp) * dist;
      e.speed = 0; e.slow = 30; e.angle = p.angle; // hold still while test fires
      e.rlL = 99; e.rlR = 99;
      return e.type;
    },
    resetReload: function () { if (G.player) { G.player.rlL = 0; G.player.rlR = 0; } },
    weakenEnemies: function (hpTo) {
      hpTo = hpTo === undefined ? 4 : hpTo;
      for (const s of G.ships) {
        if (s.origTeam === 'enemy' && !s.sunk && !s.sinking) s.hp = Math.min(s.hp, hpTo);
      }
    },
    crippleSupplies: function () {
      for (const s of G.ships) {
        if (s.origTeam === 'supply' && !s.sunk && !s.captured) {
          s.hp = Math.min(s.hp, s.maxHp * 0.45);
          s.crippled = true; s.speed = 0;
        }
      }
    },
    killEnemies: function (includeSupply) {
      const list = G.registry.slice();
      for (const s of list) {
        if (s.sunk || s.sinking) continue;
        if (s.origTeam === 'enemy' || (includeSupply && s.origTeam === 'supply')) {
          dealDamage(s, 9999, G.player, 'round');
        }
      }
    },
    killAll: function () {
      const list = G.registry.slice();
      for (const s of list) {
        if (s.sunk || s.sinking) continue;
        if (s.origTeam === 'enemy' || s.origTeam === 'supply' || s.origTeam === 'ally') dealDamage(s, 9999, G.player, 'round');
      }
    },
    damagePlayer: function (amount) {
      if (G.player) dealDamage(G.player, amount, null, 'test');
    },
    supplyInfo: function () {
      return G.registry.filter(function (s) { return s.origTeam === 'supply'; }).map(function (s) {
        return { x: Math.round(s.x), y: Math.round(s.y), hp: Math.round(s.hp), maxHp: s.maxHp, crippled: s.crippled, capture: +s.capture.toFixed(2), captured: s.captured, sunk: s.sunk };
      });
    },
    enemyInfo: function () {
      return G.registry.filter(function (s) { return s.origTeam === 'enemy'; }).map(function (s) {
        return {
          type: s.type, x: Math.round(s.x), y: Math.round(s.y), hp: Math.round(s.hp), maxHp: s.maxHp,
          sunk: s.sunk, sinking: s.sinking, lineShip: s.lineShip, boss: s.isBoss,
          slow: +(s.slow || 0).toFixed(1), speed: Math.round(s.speed), rlL: +s.rlL.toFixed(2), rlR: +s.rlR.toFixed(2),
          angle: +s.angle.toFixed(2)
        };
      });
    },
    allyInfo: function () {
      return G.registry.filter(function (s) { return s.origTeam === 'uk' && !s.isPlayer; }).map(function (s) {
        return { type: s.type, x: Math.round(s.x), y: Math.round(s.y), hp: Math.round(s.hp), maxHp: s.maxHp, sunk: s.sunk };
      });
    },
    playerInfo: function () {
      const p = G.player;
      if (!p) return null;
      return {
        x: +p.x.toFixed(1), y: +p.y.toFixed(1), angle: +p.angle.toFixed(3), speed: +p.speed.toFixed(1),
        sail: p.sail, hp: +p.hp.toFixed(1), maxHp: p.maxHp, rlL: +p.rlL.toFixed(2), rlR: +p.rlR.toFixed(2),
        reloadTime: +p.reloadTime.toFixed(2), armor: p.armor, dmg: p.dmg, baseSpeed: +p.baseSpeed.toFixed(1),
        ammoType: G.run.ammoType, ammo: { chain: G.run.ammo.chain, explosive: G.run.ammo.explosive },
        buff: +G.run.buff.toFixed(2), buffCd: +G.run.buffCd.toFixed(2), tbreaks: G.run.tbreaks,
        sunk: p.sunk, hitR: p.hitR, range: p.range, balls: G.balls.length, parts: G.parts.length
      };
    },
    wind: function () { return { angle: +G.wind.angle.toFixed(3), target: +G.wind.target.toFixed(3) }; },
    forceClear: function () {
      G.registry.slice().forEach(function (s) {
        if (s.origTeam === 'enemy' && !s.sunk) dealDamage(s, 9999, G.player, 'round');
        if (s.origTeam === 'supply' && !s.sunk && !s.captured) captureSupply(s) || dealDamage(s, 9999, G.player, 'round');
      });
    },
    grantGold: function (n) { if (G.save) { G.save.gold += n; TG.Save.write(); } }
  };

  TG.Game = {
    init: init, setHooks: setHooks, startStage: startStage, stop: stop, setPaused: setPaused,
    isActive: function () { return G.active; },
    isOver: function () { return G.over; },
    isPaused: function () { return G.paused; },
    playerFire: firePlayerSide, playerBroadside: firePlayerBest,
    sailUp: sailUp, sailDown: sailDown, setAmmo: setAmmo, cycleAmmo: cycleAmmo,
    touchStick: touchStick, snapshot: snapshot, markTutorialDone: markTutorialDone,
    debug: debug
  };

  window.__TRAFALGAR = {
    state: snapshot,
    debug: debug
  };

})();
