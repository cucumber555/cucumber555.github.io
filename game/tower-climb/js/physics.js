/* =========================================================
   WORLD TOWER CLIMB — shared player physics
   The EXACT same step() runs in the browser game and in the
   Node reachability verifier (verify/reachability.js), so every
   jump distance / height proven there is what the player gets.
   Coordinates: x = centre of the climber (0..WORLD_W), y = the
   ALTITUDE of the climber's feet (0 = ground, up is positive).
   Platforms are one-way: you pass through from below and land on
   their top edge (platform.y).
   ========================================================= */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TPhysics = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var C = {
    GRAVITY: 1000,          // px/s^2
    MOVE: 112,              // run speed px/s
    ACCEL_GROUND: 1000,
    ACCEL_ICE: 300,         // slippery glass: slow to get going
    FRICTION_GROUND: 1400,
    FRICTION_ICE: 150,      // ...and slow to stop (slides a little)
    ACCEL_AIR: 760,
    DRAG_AIR: 150,
    JUMP_V: 310,            // single jump  -> 310^2 / 2000 = 48.05 px
    DJUMP_V: 285,           // double jump  -> +40.6 px (max total 88.6 px)
    MAX_FALL: 520,
    COYOTE: 0.09,
    BUFFER: 0.10,
    DASH_V: 300,
    DASH_T: 0.13,           // 300 * 0.13 = 39 px burst
    DASH_CD: 0.5,
    DASH_END_V: 95,
    SPRING_V: 520,          // spring  -> 520^2 / 2000 = 135.2 px
    WIND_MAX_DEFAULT: 36,
    W: 10,                  // collision box width
    H: 16,                  // collision box height
    WORLD_W: 480
  };

  function createPlayerState(x, y) {
    return {
      x: x, y: y, vx: 0, vy: 0, face: 1,
      onGround: true, platformId: -1, slippery: false,
      coyote: 0, jumpBuf: 0, jumpsLeft: 0, usedDouble: false,
      dashT: 0, dashDir: 1, dashCd: 0, dashVY: 0, airDash: true,
      windV: 0, maxY: y, groundT: 0, lastLandId: -1
    };
  }

  function overlapX(x, pl) {
    return x + C.W / 2 > pl.x + 0.01 && x - C.W / 2 < pl.x + pl.w - 0.01;
  }

  /* Advance one step.
     s    : player state (mutated)
     inp  : { dir:-1|0|1, jumpPressed:bool, dashPressed:bool, wind:px/s^2 signed, windMax,
              mods?: { speedMul, jumpMul, windResist, iceGrip } }   ← skin/fusion bonuses (optional;
              when omitted every number is the plain base physics the verifier uses)
     plats: array of CURRENT platform snapshots
            { id, x, y, yPrev?, w, spring?, slippery?, dead? }
     dt   : seconds
     returns array of event names: 'jump','djump','dash','land','spring'
  */
  function step(s, inp, plats, dt, worldW) {
    var ev = [];
    var i, p;
    worldW = worldW || C.WORLD_W;
    /* ---- skin / fusion modifiers (all neutral when mods is absent) ---- */
    var mods = inp.mods || null;
    var speedMul = (mods && mods.speedMul > 0) ? mods.speedMul : 1;
    var jumpMul = (mods && mods.jumpMul > 0) ? mods.jumpMul : 1;
    var windResist = (mods && mods.windResist > 0) ? Math.min(0.9, mods.windResist) : 0;
    var iceGrip = (mods && mods.iceGrip > 0) ? Math.min(0.95, mods.iceGrip) : 0;
    /* 활공(glide): 낙하 중(vy < 0)에만 적용되는 중력 배율 (1 = 일반). 높이 오를 때는 그대로라
       점프 높이·도달성은 변하지 않고, 떨어질 때만 천천히 둥둥 내려온다. */
    var glide = (mods && mods.glide > 0 && mods.glide < 1) ? mods.glide : 1;

    /* ---- timers ---- */
    if (s.dashCd > 0) s.dashCd -= dt;
    if (s.jumpBuf > 0) s.jumpBuf -= dt;
    if (s.coyote > 0) s.coyote -= dt;
    if (s.onGround) s.groundT += dt; else s.groundT = 0;
    if (inp.jumpPressed) s.jumpBuf = C.BUFFER;

    /* ---- wind ---- */
    if (inp.wind) {
      var wmax = inp.windMax || C.WIND_MAX_DEFAULT;
      var wacc = inp.wind * (1 - windResist) * (s.onGround ? 0.35 : 1);
      s.windV += wacc * dt;
      if (s.windV > wmax) s.windV = wmax;
      if (s.windV < -wmax) s.windV = -wmax;
    } else if (s.windV !== 0) {
      if (s.windV > 0) s.windV = Math.max(0, s.windV - 200 * dt);
      else s.windV = Math.min(0, s.windV + 200 * dt);
    }

    /* ---- jump / double jump ---- */
    if (s.jumpBuf > 0) {
      if (s.onGround || s.coyote > 0) {
        s.vy = C.JUMP_V * jumpMul; s.onGround = false; s.coyote = 0; s.jumpBuf = 0;
        s.jumpsLeft = 1; s.usedDouble = false; s.platformId = -1; s.slippery = false;
        ev.push('jump');
      } else if (s.jumpsLeft > 0) {
        s.vy = C.DJUMP_V * jumpMul; s.jumpsLeft = 0; s.jumpBuf = 0; s.usedDouble = true;
        ev.push('djump');
      }
    }

    /* ---- dash ---- */
    if (inp.dashPressed && s.dashCd <= 0 && s.dashT <= 0 && (s.onGround || s.airDash)) {
      var dd = inp.dir || s.face;
      s.dashT = C.DASH_T; s.dashDir = dd; s.dashCd = C.DASH_CD;
      s.vx = C.DASH_V * dd; s.face = dd;
      s.dashVY = s.onGround ? 0 : s.vy;
      if (!s.onGround) s.airDash = false;
      ev.push('dash');
    }

    /* ---- horizontal movement ---- */
    if (s.dashT > 0) {
      s.dashT -= dt;
      s.vx = C.DASH_V * s.dashDir;
      if (s.dashT <= 0) {
        s.dashT = 0;
        if (!s.onGround) s.vx = C.DASH_END_V * s.dashDir;
      }
    } else {
      var dir = inp.dir || 0;
      var ice = s.onGround && s.slippery;
      if (dir !== 0) {
        var acc = s.onGround ? (ice ? (C.ACCEL_ICE + (C.ACCEL_GROUND - C.ACCEL_ICE) * iceGrip) : C.ACCEL_GROUND) : C.ACCEL_AIR;
        var target = dir * C.MOVE * speedMul;
        if (s.vx < target) s.vx = Math.min(target, s.vx + acc * dt);
        else if (s.vx > target) s.vx = Math.max(target, s.vx - acc * dt);
        s.face = dir;
      } else {
        var fr = s.onGround ? (ice ? (C.FRICTION_ICE + (C.FRICTION_GROUND - C.FRICTION_ICE) * iceGrip) : C.FRICTION_GROUND) : C.DRAG_AIR;
        if (s.vx > 0) s.vx = Math.max(0, s.vx - fr * dt);
        else if (s.vx < 0) s.vx = Math.min(0, s.vx + fr * dt);
        if (s.onGround && !ice && Math.abs(s.vx) < 3) s.vx = 0;
      }
    }

    /* ---- vertical velocity ---- */
    if (s.dashT > 0) {
      s.vy = s.onGround ? 0 : s.dashVY;
    } else {
      var falling = s.vy < 0;
      s.vy -= C.GRAVITY * ((falling && glide < 1) ? glide : 1) * dt;
      var maxFall = (glide < 1) ? C.MAX_FALL * (0.5 + 0.5 * glide) : C.MAX_FALL;
      if (s.vy < -maxFall) s.vy = -maxFall;
    }

    /* ---- integrate ---- */
    var oldY = s.y;
    var effVx = s.vx + (s.dashT > 0 ? 0 : s.windV);
    s.x += effVx * dt;
    s.y += s.vy * dt;
    if (s.x < C.W / 2) { s.x = C.W / 2; if (s.vx < 0) s.vx = 0; }
    if (s.x > worldW - C.W / 2) { s.x = worldW - C.W / 2; if (s.vx > 0) s.vx = 0; }
    if (s.y > s.maxY) s.maxY = s.y;

    /* ---- landing (one-way platforms, from above only) ---- */
    var wasOnGround = s.onGround;
    var landed = null;
    s.lastLandId = -1;
    if (s.vy <= 0 && s.dashT <= 0) {
      for (i = 0; i < plats.length; i++) {
        p = plats[i];
        if (p.dead) continue;
        if (!overlapX(s.x, p)) continue;
        var top = p.y;
        /* p.yPrev = the platform's top at the START of this frame (movers).
           Using the lower of the two tops lets a rising lift catch a falling
           climber mid-frame and keeps a rider glued to a descending lift. */
        var prevTop = (p.yPrev !== undefined && p.yPrev < top) ? p.yPrev : top;
        if (oldY >= prevTop - 0.001 && s.y <= top) {
          if (!landed || top > landed.y) landed = p;
        }
      }
    }

    if (landed) {
      s.y = landed.y;
      s.lastLandId = landed.id;
      if (landed.spring) {
        s.vy = C.SPRING_V; s.onGround = false; s.platformId = -1; s.slippery = false;
        s.coyote = 0; s.jumpsLeft = 1; s.airDash = true; s.usedDouble = false;
        ev.push('spring');
      } else {
        s.vy = 0;
        s.onGround = true; s.platformId = landed.id;
        s.coyote = C.COYOTE; s.jumpsLeft = 1; s.airDash = true; s.usedDouble = false;
        s.slippery = !!landed.slippery;
        ev.push('land');
      }
    } else if (wasOnGround && s.dashT <= 0) {
      s.onGround = false;
      s.platformId = -1;
      s.slippery = false;
      ev.push('leave');
    } else if (wasOnGround && s.dashT > 0) {
      /* dashing along the ground: falls off an edge once support is gone */
      var supported = false;
      for (i = 0; i < plats.length; i++) {
        p = plats[i];
        if (p.dead) continue;
        if (!overlapX(s.x, p)) continue;
        if (Math.abs(p.y - s.y) < 0.6) { supported = true; break; }
      }
      if (!supported) { s.onGround = false; s.platformId = -1; s.slippery = false; s.dashVY = 0; }
    }
    return ev;
  }

  /* AABB helpers used for coins / hazards / goal */
  function playerBox(s) {
    return { x: s.x - C.W / 2, y: s.y, w: C.W, h: C.H };
  }
  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  return {
    C: C,
    createPlayerState: createPlayerState,
    step: step,
    overlapX: overlapX,
    playerBox: playerBox,
    rectsOverlap: rectsOverlap
  };
});
