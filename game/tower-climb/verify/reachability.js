#!/usr/bin/env node
/* =========================================================
   WORLD TOWER CLIMB — reachability verifier
   Proves, with the EXACT in-game physics (js/physics.js), that
   every platform, checkpoint, coin and the summit flag of all
   12 towers can be reached from the ground.

   Method: BFS over platforms. From every reachable platform we
   simulate real jumps (single / double / dash, left / right /
   straight, 7 take-off positions on the platform, and for moving
   platforms 5 phases of the world) and record where the climber
   lands. Any platform never landed on is reported as a failure.

   Usage:  node verify/reachability.js [--json path] [--quiet]
   ========================================================= */
'use strict';
const path = require('path');
const fs = require('fs');
const DATA = require(path.join(__dirname, '..', 'js', 'data.js'));
const PHYS = require(path.join(__dirname, '..', 'js', 'physics.js'));
const C = PHYS.C;
const DT = 1 / 60;
const KS = [0, 0.25, 0.5, 0.75, 1];
const MAX_FRAMES = 120; // 2 s of air time is plenty
const X_SAMPLES = 7;

function buildPlatforms(stage) {
  const list = [{ id: 0, x: 0, y: 0, w: DATA.WORLD_W, kind: 'ground' }];
  stage.platforms.forEach(function (p, i) {
    list.push(Object.assign({ id: i + 1 }, p));
  });
  return list;
}

function snapshot(list, k) {
  return list.map(function (p) {
    if (!p.move) {
      return { id: p.id, x: p.x, y: p.y, yPrev: p.y, w: p.w, spring: !!p.spring, slippery: !!p.slippery, crumble: !!p.crumble };
    }
    const pos = DATA.moverAt(p, k);
    return { id: p.id, x: pos.x, y: pos.y, yPrev: pos.y, w: p.w, spring: !!p.spring, slippery: !!p.slippery, crumble: !!p.crumble };
  });
}

function coinRectHit(s, coin) {
  return PHYS.rectsOverlap(s.x - C.W / 2, s.y, C.W, C.H, coin.x - 4, coin.y - 4, 8, 8);
}

function simulate(plats, startPs, x0, act, coins) {
  const s = PHYS.createPlayerState(x0, startPs.y);
  s.onGround = true; s.platformId = startPs.id; s.coyote = C.COYOTE;
  s.jumpsLeft = 1; s.airDash = true; s.slippery = !!startPs.slippery;
  const isSpring = !!startPs.spring;
  if (isSpring) {
    s.onGround = false; s.vy = C.SPRING_V; s.platformId = -1; s.coyote = 0;
    s.jumpsLeft = 1; s.airDash = true;
  }
  const got = [];
  for (let i = 0; i < coins.length; i++) if (coinRectHit(s, coins[i])) got.push(i);

  for (let f = 0; f < MAX_FRAMES; f++) {
    const inp = { dir: act.dir, jumpPressed: false, dashPressed: false, wind: 0 };
    if (isSpring) {
      if (act.djFrame !== null && act.djFrame === f) inp.jumpPressed = true;
    } else {
      if (f === 0) inp.jumpPressed = true;
      if (act.djFrame !== null && act.djFrame === f) inp.jumpPressed = true;
    }
    if (act.dashFrame !== null && act.dashFrame === f && act.dir !== 0) inp.dashPressed = true;
    const ev = PHYS.step(s, inp, plats, DT, DATA.WORLD_W);

    for (let i = 0; i < coins.length; i++) {
      if (got.indexOf(i) === -1 && coinRectHit(s, coins[i])) got.push(i);
    }
    if (ev.indexOf('land') !== -1 || ev.indexOf('spring') !== -1) {
      if (s.lastLandId !== -1 && s.lastLandId !== startPs.id) {
        return { to: s.lastLandId, coins: got, frames: f + 1 };
      }
      if (s.lastLandId === startPs.id) return { to: -1, coins: got, frames: f + 1 };
    }
    if (s.y < -40) break;
  }
  return { to: -2, coins: got, frames: MAX_FRAMES };
}

function verifyStage(stage) {
  const list = buildPlatforms(stage);
  const byId = new Map(list.map(function (p) { return [p.id, p]; }));
  const hasMovers = list.some(function (p) { return !!p.move; });
  const phases = hasMovers ? KS : [0];
  const coins = stage.coins;
  const reached = new Map();       // id -> info
  const coinCollected = new Array(coins.length).fill(false);
  const problems = [];
  const unreachedSims = [];

  /* ---------- layout sanity ---------- */
  list.forEach(function (p) {
    if (p.x < 0 || p.x + p.w > DATA.WORLD_W) problems.push('platform ' + p.id + ' out of world bounds');
    if (p.id !== 0 && p.y <= 0) problems.push('platform ' + p.id + ' not above ground');
    if (p.w < 20) problems.push('platform ' + p.id + ' too narrow (' + p.w + ')');
    if (p.move) {
      if (p.move.toX < 0 || p.move.toX + p.w > DATA.WORLD_W) problems.push('mover ' + p.id + ' out of bounds');
    }
  });
  /* static platforms must not overlap each other at the same height */
  for (let i = 1; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.move || b.move) continue;
      if (Math.abs(a.y - b.y) < 6 && a.x < b.x + b.w && a.x + a.w > b.x) {
        problems.push('platforms ' + a.id + ' and ' + b.id + ' overlap at y=' + a.y);
      }
    }
  }
  /* goal flag must sit on a platform top */
  const goalPlat = list.find(function (p) { return !p.move && Math.abs(p.y - stage.goal.y) < 0.01 && stage.goal.x >= p.x && stage.goal.x <= p.x + p.w; });
  if (!goalPlat) problems.push('goal flag is not on top of any static platform');
  /* coins inside world, not embedded inside a static platform */
  coins.forEach(function (c, i) {
    if (c.x < 4 || c.x > DATA.WORLD_W - 4 || c.y < 4) problems.push('coin ' + i + ' out of bounds');
    list.forEach(function (p) {
      if (p.move) return;
      if (c.x > p.x && c.x < p.x + p.w && c.y > p.y - 4 && c.y < p.y + 6) problems.push('coin ' + i + ' embedded in platform ' + p.id);
    });
  });

  /* ---------- BFS ---------- */
  const queue = [0];
  reached.set(0, { via: 'start (ground)', k: 0 });
  while (queue.length) {
    const pid = queue.shift();
    for (const k of phases) {
      const snap = snapshot(list, k);
      const startPs = snap[pid];
      const xMin = Math.max(C.W / 2, startPs.x - 4);
      const xMax = Math.min(DATA.WORLD_W - C.W / 2, startPs.x + startPs.w + 4);
      for (let xi = 0; xi < X_SAMPLES; xi++) {
        const x0 = xMin + (xMax - xMin) * (xi / (X_SAMPLES - 1));
        /* standing coin pickup on the platform itself */
        for (let i = 0; i < coins.length; i++) {
          if (!coinCollected[i] && PHYS.rectsOverlap(x0 - C.W / 2, startPs.y, C.W, C.H, coins[i].x - 4, coins[i].y - 4, 8, 8)) {
            coinCollected[i] = true;
          }
        }
        const dirs = [-1, 0, 1];
        const djs = [null, 5, 10, 15, 19, 23, 26];
        for (const dir of dirs) {
          const dashes = dir === 0 ? [null] : [null, 3, 9, 17];
          for (const dj of djs) {
            for (const da of dashes) {
              const act = { dir: dir, djFrame: dj, dashFrame: da };
              const res = simulate(snap, startPs, x0, act, coins);
              res.coins.forEach(function (ci) { coinCollected[ci] = true; });
              if (res.to >= 0 && !reached.has(res.to)) {
                reached.set(res.to, {
                  via: 'from #' + pid + (byId.get(pid).move ? ' (mover)' : '') + ' at k=' + k,
                  k: k, x0: Math.round(x0 * 10) / 10, dir: dir, djFrame: dj, dashFrame: da, frames: res.frames
                });
                queue.push(res.to);
              } else if (res.to >= 0 && res.to !== pid) {
                unreachedSims.push(res.to);
              }
            }
          }
        }
      }
    }
  }

  /* ---------- results ---------- */
  const unreachable = [];
  list.forEach(function (p) {
    if (!reached.has(p.id)) unreachable.push(p);
  });
  const checkpoints = list.filter(function (p) { return !!p.cp; });
  const cpUnreachable = checkpoints.filter(function (p) { return !reached.has(p.id); });
  const coinsMissing = [];
  coins.forEach(function (c, i) { if (!coinCollected[i]) coinsMissing.push(i); });
  const goalReached = !!goalPlat && reached.has(goalPlat.id);
  const movers = list.filter(function (p) { return !!p.move; });
  const springs = list.filter(function (p) { return !!p.spring; });
  const crumbles = list.filter(function (p) { return !!p.crumble; });
  const icies = list.filter(function (p) { return !!p.slippery; });

  const pass = unreachable.length === 0 && cpUnreachable.length === 0 && coinsMissing.length === 0 && goalReached && problems.length === 0;

  return {
    id: stage.id, no: stage.no, name: stage.name, heightM: stage.heightM,
    pass: pass,
    platformsTotal: list.length, platformsReachable: reached.size,
    unreachable: unreachable.map(function (p) { return { id: p.id, x: p.x, y: p.y, w: p.w }; }),
    checkpointsTotal: checkpoints.length, checkpointsReachable: checkpoints.length - cpUnreachable.length,
    checkpointsDetail: checkpoints.map(function (p) { return { name: p.cp, y: p.y, ok: reached.has(p.id) }; }),
    coinsTotal: coins.length, coinsCollected: coinCollected.filter(Boolean).length,
    coinsMissing: coinsMissing,
    goalReached: goalReached,
    movers: movers.length, springs: springs.length, crumbles: crumbles.length, slippery: icies.length, bolts: stage.bolts.length,
    problems: problems,
    route: Array.from(reached.entries()).sort(function (a, b) { return a[0] - b[0]; }).map(function (e) {
      const p = byId.get(e[0]);
      return { id: e[0], kind: p.kind, x: p.x, y: p.y, w: p.w, via: e[1].via, dir: e[1].dir, djFrame: e[1].djFrame, dashFrame: e[1].dashFrame, x0: e[1].x0 };
    })
  };
}

function main() {
  const args = process.argv.slice(2);
  const jsonIdx = args.indexOf('--json');
  const outPath = jsonIdx !== -1 ? args[jsonIdx + 1] : path.join(__dirname, 'report.json');
  const quiet = args.indexOf('--quiet') !== -1;
  const results = [];
  let allPass = true;

  for (const stage of DATA.STAGES) {
    const t0 = Date.now();
    const r = verifyStage(stage);
    r.ms = Date.now() - t0;
    results.push(r);
    allPass = allPass && r.pass;
    if (!quiet) {
      console.log('\n=== STAGE ' + r.no + ' · ' + r.name + ' (' + r.heightM + 'm) ===');
      console.log('  platforms : ' + r.platformsReachable + '/' + r.platformsTotal + ' reachable'
        + '  (movers ' + r.movers + ', springs ' + r.springs + ', crumble ' + r.crumbles + ', slippery ' + r.slippery + ')');
      console.log('  checkpoints: ' + r.checkpointsReachable + '/' + r.checkpointsTotal
        + '  [' + r.checkpointsDetail.map(function (c) { return c.name + ' ' + (c.ok ? 'OK' : 'FAIL'); }).join(', ') + ']');
      console.log('  coins     : ' + r.coinsCollected + '/' + r.coinsTotal + (r.coinsMissing.length ? '  missing #' + r.coinsMissing.join(',#') : ''));
      console.log('  goal flag : ' + (r.goalReached ? 'REACHABLE' : 'UNREACHABLE'));
      if (r.unreachable.length) console.log('  !! UNREACHABLE platforms:', JSON.stringify(r.unreachable));
      if (r.problems.length) console.log('  !! layout problems:', r.problems);
      console.log('  route (BFS order):');
      r.route.forEach(function (n) {
        console.log('    #' + String(n.id).padStart(2, ' ') + ' ' + n.kind.padEnd(8) + ' y=' + String(n.y).padStart(4)
          + ' x=' + String(n.x).padStart(3) + '..' + String(n.x + n.w).padStart(3) + '  ' + n.via
          + (n.id === 0 ? '' : ' x0=' + n.x0 + ' dir=' + n.dir + ' dj=' + n.djFrame + ' dash=' + n.dashFrame));
      });
      console.log('  => ' + (r.pass ? 'PASS' : 'FAIL') + '  (' + r.ms + ' ms)');
    }
  }
  fs.writeFileSync(outPath, JSON.stringify({ generatedAt: new Date().toISOString(), allPass: allPass, stages: results }, null, 2));
  console.log('\nALL STAGES: ' + (allPass ? 'PASS ✓ (' + results.length + '/' + results.length + ' towers fully reachable)' : 'FAIL ✗'));
  if (outPath) console.log('report written to ' + outPath);
  process.exit(allPass ? 0 : 1);
}

if (require.main === module) main();
module.exports = { verifyStage: verifyStage, buildPlatforms: buildPlatforms, snapshot: snapshot, simulate: simulate };
