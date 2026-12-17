/* =========================================================
   HERCULES · 12 LABORS — boss brains (one per labor)
   ========================================================= */
(function () {
  'use strict';
  const HC = (window.HC = window.HC || {});
  const G = (HC.G = HC.G || {});
  const B = (HC.BOSS = {});
  const F = 1; // dt unit = frames

  G.spawnBoss = function (kind, x, y, o) {
    o = o || {};
    const S = G.stage;
    const frames = G.spr.mon[kind] || G.spr.mon.lion;
    const b = {
      kind,
      boss: true,
      x: x - (o.w || 40) / 2,
      y: (y == null ? G.GROUND_Y : y) - (o.h || 34),
      w: o.w || 40,
      h: o.h || 34,
      vx: 0, vy: 0, dir: -1,
      hp: o.hp || 10, maxhp: o.hp || 10,
      frames, anim: 0, frame: 0, spr: frames[0],
      state: 'idle', t: 0, timer: 0, grounded: false,
      hitFlash: 0, dead: false, invuln: 0, contact: false,
      name: o.name || '', color: o.color || '#e0c060',
      stunMeter: 0, phase: 1
    };
    S.enemies.push(b);
    return b;
  };

  function distX(b, p) {
    return (p.x + p.w / 2) - (b.x + b.w / 2);
  }
  function face(b, p) {
    b.dir = distX(b, p) > 0 ? 1 : -1;
  }
  function gravity(b, g) {
    b.vy += g == null ? 0.6 : g;
    if (b.vy > 13) b.vy = 13;
    G.collide(b);
    /* the arena walls are not in G.solids, and G.collide() resets hitWall every tick,
       so the wall test has to happen here — after the collide — or a charging beast
       runs straight through the arena edge and never gets its wall stun. */
    clampArena(b, G.stage);
  }
  /* keep a boss inside the boss arena (stage arena bounds when the fight started,
     otherwise the level bounds) and report the wall it ran into as b.hitWall (-1 left / 1 right) */
  function clampArena(b, S) {
    if (!S) return;
    const left = S.arenaLeft != null ? S.arenaLeft : 0;
    const right = S.arenaRight != null ? S.arenaRight : S.width;
    if (b.x <= left) {
      b.x = left;
      if (b.vx <= 0) { b.vx = 0; b.hitWall = -1; }
    }
    if (b.x + b.w >= right) {
      b.x = right - b.w;
      if (b.vx >= 0) { b.vx = 0; b.hitWall = 1; }
    }
  }
  function clampWorld(b, S) {
    if (!S) return;
    const left = S.arenaLeft != null ? S.arenaLeft : 0;
    const right = S.arenaRight != null ? S.arenaRight : S.width;
    if (b.x < left) b.x = left;
    if (b.x + b.w > right) b.x = right - b.w;
  }
  function spit(S, b, x, y, spd, color, dmg, grav) {
    const p = G.player;
    const dx = p.x + p.w / 2 - x, dy = p.y + p.h / 2 - y;
    const d = Math.hypot(dx, dy) || 1;
    S.projectiles.push({
      x, y,
      vx: (dx / d) * spd, vy: (dy / d) * spd - (grav ? 0.5 : 0),
      grav: grav || 0, life: 200, hostile: true, dmg: dmg || 1,
      color: color || '#ffd45a', spr: null, dead: false
    });
    if (HC.Audio) HC.Audio.sfx('fire');
  }

  /* =========================================================
     1 — NEMEAN LION
     ========================================================= */
  B[1] = function (S, b, dt) {
    const p = G.player;
    b.timer -= dt;
    face(b, p);
    const dx = distX(b, p), ad = Math.abs(dx);
    switch (b.state) {
      case 'idle':
        b.contact = false;
        b.vx = Math.sign(dx) * 0.7;
        gravity(b);
        if (ad < 62 && b.timer <= 0) { b.state = 'swipe'; b.timer = 44; if (HC.Audio) HC.Audio.sfx('roar'); }
        else if (b.timer <= 0) { b.state = 'roar'; b.timer = 40; }
        break;
      case 'roar':
        b.contact = false;
        b.vx = 0;
        gravity(b);
        if (b.timer <= 0) { b.state = 'charge'; b.timer = 64; if (HC.Audio) HC.Audio.sfx('roar'); }
        break;
      case 'charge':
        b.contact = true;
        b.vx = b.dir * 3.7;
        gravity(b);
        if (b.hitWall || b.timer <= 0) {
          b.state = 'idle'; b.timer = 44; b.vx = 0;
        }
        break;
      case 'swipe':
        b.vx = 0;
        gravity(b);
        b.contact = b.timer > 14 && b.timer < 32;
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 46; }
        break;
      case 'stunned':
        b.contact = false;
        b.vx = 0;
        gravity(b);
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 40; b.stunMeter = 0; }
        break;
    }
    clampWorld(b, S);
  };
  B[1].onHit = function (b, dmg, dir, opts) {
    const S = G.stage;
    if (b.state === 'stunned') return true;
    if (opts && opts.projectile) {
      /* arrows never hurt the lion: bounce them off with a visible/audible reaction (무반응 방지) */
      b.hitFlash = Math.max(b.hitFlash || 0, 6);
      if (HC.Audio) HC.Audio.sfx('block');
      G.spawnParticles(b.x + b.w / 2, b.y + b.h / 3, 5, { color: '#e8e0c8', speed: 1.8, life: 12 });
      if (S) S.say('화살이 사자 가죽에 튕겨 나간다! 몽둥이로 때려야 한다', 70);
      return false;
    }
    b.stunMeter += opts && opts.heavy ? 2 : 1;
    if (HC.Audio) HC.Audio.sfx('thud');
    b.hitFlash = Math.max(b.hitFlash || 0, 5);
    G.spawnParticles(b.x + b.w / 2, b.y + b.h / 3, 4, { color: '#f4ecd0', speed: 1.4, life: 12 });
    if (b.stunMeter >= 6) {
      b.state = 'stunned';
      b.timer = 210;
      b.stunMeter = 0;
      if (HC.Audio) HC.Audio.sfx('stun');
      S.say('사자가 휘청인다! 지금 공격!', 120);
    } else {
      S.say('몽둥이가 통한다! ' + b.stunMeter + '/6', 60);
    }
    return false;
  };

  /* =========================================================
     2 — LERNAEAN HYDRA
     ========================================================= */
  B[2] = function (S, b, dt) {
    const p = G.player;
    face(b, p);
    gravity(b);
    b.timer -= dt;
    if (!b.heads) {
      b.heads = [
        { hp: 3, burning: 0, dead: false, timer: 0, ox: -16, oy: -34 },
        { hp: 3, burning: 0, dead: false, timer: 0, ox: 2, oy: -42 },
        { hp: 3, burning: 0, dead: false, timer: 0, ox: 18, oy: -30 }
      ];
      b.bodyHp = 6;
      b.bodyOpen = false;
      b.smoke = 0;
    }
    if (b.smoke > 0) b.smoke -= dt;
    for (const h of b.heads) {
      if (h.burning > 0) h.burning -= dt;
      if (h.dead) {
        if (b.smoke <= 0) {
          const hx = b.x + b.w / 2 + h.ox * b.dir, hy = b.y + b.h + h.oy;
          G.spawnParticles(hx, hy, 1, { color: '#6a7a5a', speed: 0.4, life: 26, size: 2, grav: -0.02 });
          b.smoke = 16;
        }
        continue;
      }
      if (h.hp <= 0) {
        if (h.burning > 0) {
          h.dead = true;
          if (HC.Audio) HC.Audio.sfx('kill');
          S.say('목 하나가 불에 타 재생하지 못한다!', 100);
        } else {
          if (h.timer <= 0) h.timer = 150;
          h.timer -= dt;
          if (h.timer <= 0) {
            h.hp = 3;
            h.timer = 0;
            S.say('불 없이 베었더니 머리가 다시 자란다!', 80);
          }
        }
      }
    }
    if (b.heads.every((h) => h.dead)) {
      if (!b.bodyOpen) S.say('목이 모두 타 버렸다! 몸통을 공격하라', 140);
      b.bodyOpen = true;
    }
    /* spitting */
    if (b.timer <= 0 && !b.bodyOpen) {
      const live = b.heads.filter((h) => !h.dead && h.hp > 0);
      if (live.length) {
        const h = live[(Math.random() * live.length) | 0];
        const hx = b.x + b.w / 2 + h.ox * b.dir;
        const hy = b.y + b.h + h.oy;
        spit(S, b, hx, hy, 2.1, '#8fd45a', 1, 0.05);
      }
      b.timer = 96;
    }
    b.contact = !b.bodyOpen && Math.abs(distX(b, p)) < 34;
    /* torch: every living head catches fire */
    b.torch = function () {
      const alive = b.heads.filter((h) => !h.dead);
      if (!alive.length) return false;
      if (Math.abs(distX(b, p)) > 190) {
        S.say('횃불이 닿지 않는다 — 히드라 가까이로', 90);
        return false;
      }
      alive.forEach((h) => { h.burning = 480; if (h.hp < 1) h.hp = 1; });
      S.say('히드라의 목이 모두 불붙었다! 불타는 동안 베어 내라', 130);
      G.spawnParticles(b.x + b.w / 2, b.y + 8, 14, { color: '#ffa838', speed: 2, life: 24 });
      if (HC.Audio) HC.Audio.sfx('fire');
      return true;
    };
    /* NOTE: b.onHit is set once in stages.js (L2.spawnBoss). It used to be re-assigned here
       every tick with a version that skipped the burn check and gave no hit sound/flash,
       which made head hits look like nothing was happening — keep the single version. */
    clampWorld(b, S);
  };

  /* =========================================================
     4 — ERYMANTHIAN BOAR
     ========================================================= */
  B[4] = function (S, b, dt) {
    const p = G.player;
    b.timer -= dt;
    switch (b.state) {
      case 'idle':
        b.contact = false;
        face(b, p);
        b.vx = Math.sign(distX(b, p)) * 0.5;
        gravity(b);
        if (b.timer <= 0) { b.state = 'roar'; b.timer = 26; if (HC.Audio) HC.Audio.sfx('snort'); }
        break;
      case 'roar':
        b.contact = false;
        b.vx = 0;
        gravity(b);
        if (b.timer <= 0) { b.state = 'charge'; b.timer = 90; }
        break;
      case 'charge':
        b.contact = true;
        b.vx = b.dir * 3.5;
        gravity(b);
        if (b.hitWall) {
          b.state = 'stunned';
          b.timer = 160;
          G.shake(8);
          G.freeze = 6;
          if (HC.Audio) HC.Audio.sfx('crash');
          S.say('멧돼지가 벽에 부딪혀 기절했다!', 110);
        } else if (b.timer <= 0) { b.state = 'idle'; b.timer = 60; b.vx = 0; }
        break;
      case 'stunned':
        b.contact = false;
        b.vx = 0;
        gravity(b);
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 40; }
        break;
    }
    /* ice pillars */
    if (S.pillars) {
      for (const pil of S.pillars) {
        if (!pil.alive) continue;
        if (b.state === 'charge' && G.aabb(b, { x: pil.x - 10, y: pil.y - 46, w: 20, h: 46 })) {
          pil.alive = false;
          pil.spr = S.theme.rockBig;
          if (pil.deco) pil.deco.spr = S.theme.rock;
          b.state = 'stunned';
          b.timer = 170;
          b.vx = 0;
          b.x -= b.dir * 6;
          G.shake(9);
          G.freeze = 8;
          G.spawnParticles(pil.x, pil.y - 20, 18, { color: '#dff2ff', speed: 3, life: 26, size: 2 });
          if (HC.Audio) HC.Audio.sfx('crash');
          S.say('멧돼지가 얼음기둥에 부딪혀 기절했다!', 110);
        }
      }
    }
    clampWorld(b, S);
  };
  B[4].onHit = function (b, dmg, dir, opts) {
    if (b.state === 'stunned') return true;
    /* not stunned yet: the club bounces off the thick hide — give clear feedback instead of silence */
    const S = G.stage;
    b.hitFlash = Math.max(b.hitFlash || 0, 6);
    if (HC.Audio) HC.Audio.sfx('block');
    G.spawnParticles(b.x + b.w / 2, b.y + b.h / 2, 5, { color: '#e8f4ff', speed: 1.8, life: 12 });
    if (S) S.say('두꺼운 털가죽에 몽둥이가 튕긴다! 얼음기둥에 부딪히게 하라', 70);
    return false;
  };

  /* =========================================================
     7 — CRETAN BULL
     ========================================================= */
  B[7] = function (S, b, dt) {
    const p = G.player;
    b.timer -= dt;
    switch (b.state) {
      case 'idle':
        b.contact = false;
        face(b, p);
        b.vx = Math.sign(distX(b, p)) * 0.8;
        gravity(b);
        if (b.timer <= 0) { b.state = 'charge'; b.timer = 115; if (HC.Audio) HC.Audio.sfx('snort'); }
        break;
      case 'charge':
        b.contact = true;
        b.vx = b.dir * 4.2;
        gravity(b);
        if (b.hitWall) {
          /* arena wall is wide enough (450px) that 115 ticks at 4.2 covers it even from the far end */
          b.state = 'stunned';
          b.timer = 175;
          b.vx = 0;
          b.x -= b.dir * 3;              /* small recoil so the horns visibly bounce off the stone */
          G.shake(8);
          G.freeze = 6;
          if (HC.Audio) HC.Audio.sfx('crash');
          G.spawnParticles(b.x + b.w / 2 + b.dir * (b.w / 2), b.y + 10, 12, { color: '#e8e0d0', speed: 2.2, life: 22 });
          S.say('황소가 벽에 부딪혀 비틀거린다 — 몽둥이로 제압!', 140);
        } else if (b.timer <= 0) { b.state = 'idle'; b.timer = 50; b.vx = 0; }
        break;
      case 'stunned':
        b.contact = false;
        b.vx = 0;
        gravity(b);
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 40; }
        break;
    }
    clampWorld(b, S);
  };
  B[7].onHit = function (b, dmg, dir, opts) {
    if (b.state === 'stunned') return true;
    /* not stunned yet: the club bounces off the bull's hide — give clear feedback instead of silence */
    const S = G.stage;
    b.hitFlash = Math.max(b.hitFlash || 0, 6);
    if (HC.Audio) HC.Audio.sfx('block');
    G.spawnParticles(b.x + b.w / 2, b.y + b.h / 2, 5, { color: '#fff2c8', speed: 1.8, life: 12 });
    if (S) S.say('뿔과 가죽이 단단하다! 벽에 부딪히게 하라', 70);
    return false;
  };

  /* =========================================================
     9 — HIPPOLYTE, QUEEN OF THE AMAZONS
     ========================================================= */
  B[9] = function (S, b, dt) {
    const p = G.player;
    b.timer -= dt;
    b.blocking = false;
    switch (b.state) {
      case 'idle':
        b.contact = false;
        face(b, p);
        b.vx = Math.sign(distX(b, p)) * (Math.abs(distX(b, p)) > 60 ? 1.5 : 0.3);
        gravity(b);
        if (b.timer <= 0) {
          if (Math.abs(distX(b, p)) < 56) { b.state = 'attack'; b.timer = 34; b.hitDone = false; }
          else { b.state = 'leap'; b.timer = 30; b.vy = -7; b.vx = b.dir * 2.6; }
        }
        break;
      case 'leap':
        b.contact = false;
        gravity(b);
        if (b.grounded && b.timer < 24) { b.state = 'idle'; b.timer = 30; }
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 20; }
        break;
      case 'attack':
        b.vx *= 0.8;
        gravity(b);
        b.contact = b.timer > 10 && b.timer < 26;
        if (b.timer <= 0) { b.state = 'recover'; b.timer = 44; }
        break;
      case 'recover':
        b.contact = false;
        b.blocking = true;
        b.vx *= 0.8;
        gravity(b);
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 40; }
        break;
      case 'stagger':
        b.contact = false;
        b.vx *= 0.85;
        gravity(b);
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 26; }
        break;
    }
    b.onHit = function (bb, dmg, dir) {
      /* front = the queen is facing the player (dirX>0 & facing right, or dirX<0 & facing left).
         This sign was inverted, so frontal hits were landing instead of being blocked. */
      const front = (dirX(bb, p) > 0 && bb.dir > 0) || (dirX(bb, p) < 0 && bb.dir < 0);
      if (bb.state === 'recover' || bb.state === 'stagger' || dir === bb.dir) {
        return true;
      }
      if (front) {
        bb.hitFlash = Math.max(bb.hitFlash || 0, 5);
        G.spawnParticles(bb.x + bb.w / 2, bb.y + bb.h / 2, 5, { color: '#f0d47c', speed: 1.6, life: 10 });
        if (HC.Audio) HC.Audio.sfx('block');
        S.say('방패로 막았다! 뒤로 돌거나 공격 직후를 노려라', 70);
        return false;
      }
      return true;
    };
    clampWorld(b, S);
  };
  function dirX(b, p) {
    return p.x + p.w / 2 - (b.x + b.w / 2);
  }

  /* =========================================================
     10 — ORTHRUS then GERYON
     ========================================================= */
  B[10] = function (S, b, dt) {
    const p = G.player;
    b.timer -= dt;
    if (b.kind === 'orthrus') {
      switch (b.state) {
        case 'idle':
          b.contact = false;
          face(b, p);
          b.vx = Math.sign(distX(b, p)) * 1.0;
          gravity(b);
          if (Math.abs(distX(b, p)) < 46 && b.timer <= 0) { b.state = 'bite'; b.timer = 40; }
          else if (b.timer <= 0) { b.state = 'charge'; b.timer = 70; if (HC.Audio) HC.Audio.sfx('roar'); }
          break;
        case 'charge':
          b.contact = true;
          b.vx = b.dir * 3.6;
          gravity(b);
          if (b.timer <= 0 || b.hitWall) { b.state = 'idle'; b.timer = 40; b.vx = 0; }
          break;
        case 'bite':
          b.contact = b.timer > 10 && b.timer < 30;
          b.vx = 0;
          gravity(b);
          if (b.timer <= 0) { b.state = 'idle'; b.timer = 50; }
          break;
      }
      clampWorld(b, S);
      return;
    }
    /* Geryon: giant, hurls rocks */
    switch (b.state) {
      case 'idle':
        b.contact = false;
        face(b, p);
        b.vx = Math.sign(distX(b, p)) * 0.35;
        gravity(b);
        if (b.timer <= 0) {
          b.state = Math.random() < 0.55 ? 'throw' : 'stomp';
          b.timer = b.state === 'throw' ? 50 : 60;
          if (b.state === 'stomp') { b.vy = -4; }
        }
        break;
      case 'throw':
        b.vx = 0;
        gravity(b);
        if (b.timer === 30) {
          const hx = b.x + b.w / 2 + b.dir * 20, hy = b.y + 18;
          const dx = p.x + p.w / 2 - hx, dy = p.y + p.h / 2 - hy;
          const d = Math.hypot(dx, dy) || 1;
          S.projectiles.push({ x: hx, y: hy, vx: (dx / d) * 3.2, vy: (dy / d) * 3.2 - 1, grav: 0.16, life: 220, hostile: true, dmg: 2, color: '#9a9aa8', dead: false });
          if (HC.Audio) HC.Audio.sfx('throw');
        }
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 40; }
        break;
      case 'stomp':
        b.vx = b.dir * 2.4;
        b.contact = true;
        gravity(b);
        if (b.grounded && b.timer < 26) {
          G.shake(10);
          G.freeze = 5;
          if (HC.Audio) HC.Audio.sfx('crash');
          if (Math.abs(p.x + p.w / 2 - (b.x + b.w / 2)) < 70 && p.y + p.h >= G.GROUND_Y - 6) {
            G.damagePlayer(2, b.x + b.w / 2, b.y);
          }
          b.state = 'idle';
          b.timer = 46;
        }
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 30; }
        break;
    }
    clampWorld(b, S);
  };

  /* =========================================================
     11 — LADON, DRAGON OF THE HESPERIDES
     ========================================================= */
  B[11] = function (S, b, dt) {
    const p = G.player;
    b.timer -= dt;
    face(b, p);
    switch (b.state) {
      case 'idle':
        b.contact = false;
        b.vx = 0;
        gravity(b);
        if (b.timer <= 0) { b.state = 'breath'; b.timer = 76; b.shot = 0; }
        break;
      case 'breath':
        b.vx = 0;
        gravity(b);
        b.contact = false;
        if (b.timer % 12 === 0 && b.timer > 20) {
          const hx = b.x + b.w / 2 - 26, hy = b.y + 16;
          const dx = p.x + p.w / 2 - hx, dy = p.y + p.h / 2 - hy;
          const d = Math.hypot(dx, dy) || 1;
          S.projectiles.push({ x: hx, y: hy, vx: (dx / d) * 2.6, vy: (dy / d) * 2.6, grav: 0.02, life: 200, hostile: true, dmg: 1, color: '#f28a2a', dead: false });
          if (HC.Audio) HC.Audio.sfx('fire');
        }
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 70; }
        break;
    }
    clampWorld(b, S);
  };

  /* =========================================================
     12 — CERBERUS
     ========================================================= */
  B[12] = function (S, b, dt) {
    const p = G.player;
    b.timer -= dt;
    if (b.hp <= b.maxhp * 0.5 && !b.phase2) {
      b.phase2 = true;
      b.speedMul = 1.35;
      S.say('케르베로스가 지옥불을 뿜어댄다!', 120);
      G.shake(10);
    }
    const sm = b.speedMul || 1;
    switch (b.state) {
      case 'idle':
        b.contact = false;
        face(b, p);
        b.vx = Math.sign(distX(b, p)) * 1.1 * sm;
        gravity(b);
        if (b.timer <= 0) {
          const r = Math.random();
          if (r < 0.42) { b.state = 'breath'; b.timer = 80; }
          else if (r < 0.72) {
            b.state = 'leap';
            b.timer = 50;
            b.vy = -8.4;
            b.vx = b.dir * 2.8 * sm;
          } else { b.state = 'swipe'; b.timer = 46; }
        }
        break;
      case 'breath':
        b.vx *= 0.9;
        gravity(b);
        b.contact = false;
        if (b.timer % 10 === 0 && b.timer > 18) {
          const hx = b.x + b.w / 2 - 30 * b.dir, hy = b.y + 14;
          const dx = p.x + p.w / 2 - hx, dy = p.y + p.h / 2 - hy;
          const d = Math.hypot(dx, dy) || 1;
          S.projectiles.push({ x: hx, y: hy, vx: (dx / d) * 3 * sm, vy: (dy / d) * 3 * sm, grav: 0.01, life: 160, hostile: true, dmg: 1, color: '#5ac8f0', dead: false });
          if (HC.Audio) HC.Audio.sfx('fire');
        }
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 50; }
        break;
      case 'leap':
        b.contact = true;
        gravity(b);
        if (b.grounded && b.timer < 40) {
          G.shake(8);
          b.state = 'idle';
          b.timer = 32;
        }
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 24; }
        break;
      case 'swipe':
        b.vx = 0;
        gravity(b);
        b.contact = b.timer > 12 && b.timer < 32;
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 40; }
        break;
    }
    clampWorld(b, S);
  };
})();
