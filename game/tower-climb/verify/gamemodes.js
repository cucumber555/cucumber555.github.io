#!/usr/bin/env node
/* =========================================================
   WORLD TOWER CLIMB — game modes verifier (hard · thief · tsunami · invisible)
   Checks, with the real js/data.js + js/physics.js:
     · GAME_MODES registry (hard / thief / tsunami / invisible), GAME_MODE_MAX = 2,
       modeKey() combinations for every sorted pair ('hard+thief' … 'tsunami+invisible')
     · reward skins exist (thief → 도둑모드 · star → 하드모드 · water → 쓰나미모드 · phantom → 투명모드),
       reward-only, bound to their rewardMode
     · v1.3.0 modes: tsunami config / per-stage flood speed balance, invisible anchor rule
       (deterministic opaque blocks, every hidden block within the reveal view, checkpoints &
       summit opaque) and the phantom skin's unique glide ability verified against real physics
     · every stage has a valid patrol-police layout for thief mode
     · baseline 12-stage reachability stays 12/12 PASS (reachability.js)
   Usage: node verify/gamemodes.js [--json path]
   ========================================================= */
'use strict';
const path = require('path');
const fs = require('fs');
const DATA = require(path.join(__dirname, '..', 'js', 'data.js'));
const PHYS = require(path.join(__dirname, '..', 'js', 'physics.js'));
const C = PHYS.C;

const problems = [];
const checks = [];
function check(cond, name, detail) {
  checks.push({ name: name, pass: !!cond, detail: detail === undefined ? '' : detail });
  if (!cond) problems.push(name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : ''));
  return !!cond;
}

/* ---------- 1. registry & keys ---------- */
const ids = DATA.GAME_MODES.map(function (m) { return m.id; });
check(ids.indexOf('hard') !== -1 && ids.indexOf('thief') !== -1, 'GAME_MODES has hard & thief', ids);
check(DATA.GAME_MODE_MAX === 2, 'GAME_MODE_MAX is 2', DATA.GAME_MODE_MAX);
check(DATA.modeKey([]) === 'normal', 'modeKey([]) === normal', DATA.modeKey([]));
check(DATA.modeKey(['hard']) === 'hard', 'modeKey([hard]) === hard');
check(DATA.modeKey(['thief']) === 'thief', 'modeKey([thief]) === thief');
check(DATA.modeKey(['thief', 'hard']) === 'hard+thief' && DATA.modeKey(['hard', 'thief']) === 'hard+thief', 'modeKey sorts ids → hard+thief');
check(DATA.modeKey(['hard', 'hard']) === 'hard', 'modeKey de-duplicates');
check(DATA.modeKey(['nope']) === 'normal', 'modeKey ignores unknown ids');
check(ids.indexOf('tsunami') !== -1 && ids.indexOf('invisible') !== -1, 'v1.3.0: GAME_MODES has tsunami & invisible', ids);
check(ids.length === 4, 'GAME_MODES has exactly 4 modes (hard · thief · tsunami · invisible)', ids);
[
  [['tsunami'], 'tsunami'], [['invisible'], 'invisible'],
  [['hard', 'tsunami'], 'hard+tsunami'], [['tsunami', 'hard'], 'hard+tsunami'],
  [['hard', 'invisible'], 'hard+invisible'], [['thief', 'tsunami'], 'thief+tsunami'],
  [['thief', 'invisible'], 'invisible+thief'], [['tsunami', 'invisible'], 'invisible+tsunami'],
  [['invisible', 'tsunami'], 'invisible+tsunami'], [['hard', 'thief'], 'hard+thief'],
  [['thief', 'hard', 'tsunami'], 'hard+thief+tsunami'],
].forEach(function (pair) {
  check(DATA.modeKey(pair[0]) === pair[1], 'modeKey ' + JSON.stringify(pair[0]) + ' === ' + pair[1], DATA.modeKey(pair[0]));
});
/* all 4 singles + all 6 unordered pairs = 10 distinct non-normal keys */
const keySet = {};
for (let i = 0; i < ids.length; i++) {
  keySet[DATA.modeKey([ids[i]])] = 1;
  for (let j = i + 1; j < ids.length; j++) keySet[DATA.modeKey([ids[i], ids[j]])] = 1;
}
check(Object.keys(keySet).length === 10, 'all 4 singles + 6 pairs produce 10 distinct mode keys', Object.keys(keySet).sort());

/* ---------- 2. reward skins (thief → 도둑모드 · star → 하드모드) ---------- */
function neutralLikeClassic(id) {
  const a = DATA.resolveAbility(id, 1), c = DATA.resolveAbility('classic', 1);
  return a.speedMul === c.speedMul && a.jumpMul === c.jumpMul && a.windResist === c.windResist && a.invulnMul === c.invulnMul &&
    a.iceGrip === c.iceGrip && a.bonusHearts === c.bonusHearts && a.coinBonus === c.coinBonus;
}
const thiefSkin = DATA.SKINS.filter(function (s) { return s.id === 'thief'; })[0];
check(!!thiefSkin, 'thief skin exists in SKINS');
if (thiefSkin) {
  check(thiefSkin.reward === true, 'thief skin is reward-only (not sold in shop)');
  check(thiefSkin.rewardMode === 'thief', 'thief skin is bound to thief mode reward (rewardMode thief)', thiefSkin.rewardMode);
  check(!thiefSkin.premium && !(thiefSkin.price > 0), 'thief skin has no shop price', thiefSkin.price);
  check(neutralLikeClassic('thief'), 'thief skin ability is neutral (= classic physics, reachability unchanged)');
}
const starSkin = DATA.SKINS.filter(function (s) { return s.id === 'star'; })[0];
check(!!starSkin, 'star skin exists in SKINS');
if (starSkin) {
  check(starSkin.reward === true, 'star skin is reward-only (not sold in shop)');
  check(starSkin.rewardMode === 'hard', 'star skin is bound to hard mode reward (rewardMode hard)', starSkin.rewardMode);
  check(!starSkin.premium && !(starSkin.price > 0), 'star skin has no shop price', starSkin.price);
  check(neutralLikeClassic('star'), 'star skin ability is neutral (= classic physics, reachability unchanged)');
}
/* every rewardSkin declared by a mode must point at a real reward-only skin bound to that mode */
DATA.GAME_MODES.forEach(function (m) {
  if (!m.rewardSkin) return;
  const rs = DATA.SKINS.filter(function (s) { return s.id === m.rewardSkin; })[0];
  check(!!rs && rs.reward === true && rs.rewardMode === m.id,
    'mode ' + m.id + ' rewardSkin (' + m.rewardSkin + ') is a reward-only skin for that mode', rs ? { reward: rs.reward, rewardMode: rs.rewardMode } : null);
});

/* ---------- 2b. hard-mode reward skin & fall lethality threshold ---------- */
const FALL_LIMIT = DATA.HARD_FALL_LETHAL_PX;
const hardMode = DATA.getGameMode('hard');
check(!!hardMode && hardMode.rewardSkin === 'star', 'hard mode entry carries rewardSkin = star', hardMode && hardMode.rewardSkin);
check(!!hardMode && (hardMode.rules || []).join(' ').indexOf('별 머리 스킨') !== -1, 'hard mode card explains the star skin reward', hardMode && hardMode.rules);
check(typeof FALL_LIMIT === 'number' && FALL_LIMIT > 0, 'HARD_FALL_LETHAL_PX exposed by data.js', FALL_LIMIT);
check(!!hardMode && hardMode.fallLethalPx === FALL_LIMIT, 'hard mode entry carries fallLethalPx', hardMode && hardMode.fallLethalPx);
check(!!hardMode && (hardMode.rules || []).join(' ').indexOf('높은 곳에서 추락') !== -1, 'hard mode card explains high-fall lethality', hardMode && hardMode.rules);
check(!!hardMode && (hardMode.rules || []).join(' ').indexOf(String(FALL_LIMIT) + 'px') !== -1, 'hard mode card states the threshold in px', hardMode && hardMode.rules);
/* analytic max heights (crisp, continuous form of js/physics.js constants):
   single 48.05px · double +40.61px · spring 135.2px; strongest jump skin is
   the dragon (1.12) fused to Lv.5 (+0.04 → jumpMul 1.16). */
let maxJumpMul = 0;
DATA.SKINS.forEach(function (s) {
  if (s.reward) return;                       /* thief = neutral skin (not used with bonuses) */
  const a = DATA.resolveAbility(s.id, DATA.FUSION.maxLevel);
  if (a.jumpMul > maxJumpMul) maxJumpMul = a.jumpMul;
});
const DBL_ANALYTIC = ((C.JUMP_V * C.JUMP_V) + (C.DJUMP_V * C.DJUMP_V)) / (2 * C.GRAVITY) * maxJumpMul * maxJumpMul;
const SPRING_ANALYTIC = (C.SPRING_V * C.SPRING_V) / (2 * C.GRAVITY);
check(FALL_LIMIT > DBL_ANALYTIC, 'lethal limit is above every double jump peak (self jump-back is safe)', { limit: FALL_LIMIT, doubleMax: +DBL_ANALYTIC.toFixed(2), maxJumpMul: +maxJumpMul.toFixed(2) });
check(FALL_LIMIT < SPRING_ANALYTIC, 'lethal limit is below a full base spring bounce (missing the next ledge after a spring is lethal)', { limit: FALL_LIMIT, springPeak: +SPRING_ANALYTIC.toFixed(2) });

/* ---------- 2c. v1.3.0 modes & reward skins: tsunami (water) · invisible (phantom) ---------- */
const tsunamiMode = DATA.getGameMode('tsunami');
const invisibleMode = DATA.getGameMode('invisible');
check(!!tsunamiMode && tsunamiMode.rewardSkin === 'water' && tsunamiMode.tsunami === true, 'tsunami mode entry carries tsunami:true · rewardSkin water', tsunamiMode && tsunamiMode.rewardSkin);
check(!!invisibleMode && invisibleMode.rewardSkin === 'phantom' && invisibleMode.invisible === true, 'invisible mode entry carries invisible:true · rewardSkin phantom', invisibleMode && invisibleMode.rewardSkin);
check(!!tsunamiMode && (tsunamiMode.rules || []).join(' ').indexOf('물 등반가') !== -1, 'tsunami mode card explains the water skin reward', tsunamiMode && tsunamiMode.rules);
check(!!invisibleMode && (invisibleMode.rules || []).join(' ').indexOf('유령 등반가') !== -1, 'invisible mode card explains the phantom skin reward', invisibleMode && invisibleMode.rules);

function sameStats(a, b, skipGlide) {
  const keys = ['speedMul', 'jumpMul', 'windResist', 'invulnMul', 'iceGrip', 'bonusHearts', 'coinBonus'];
  const okCore = keys.every(function (k) { return a[k] === b[k]; });
  if (skipGlide) return okCore;
  return okCore && a.glide === b.glide;
}
const waterSkin = DATA.SKINS.filter(function (s) { return s.id === 'water'; })[0];
check(!!waterSkin, 'water skin exists in SKINS');
if (waterSkin) {
  check(waterSkin.reward === true && waterSkin.rewardMode === 'tsunami' && !waterSkin.premium && !(waterSkin.price > 0),
    'water skin is reward-only for tsunami (not sold, rewardMode tsunami)', { reward: waterSkin.reward, rewardMode: waterSkin.rewardMode, price: waterSkin.price });
  check(waterSkin.name === '물 등반가' && !!waterSkin.giftName, 'water skin named 물 등반가 with a giftName', waterSkin.name);
  check(sameStats(DATA.resolveAbility('water', 1), DATA.resolveAbility('classic', 1), false),
    'water skin ability is neutral (= classic physics incl. glide 1)', DATA.resolveAbility('water', 1));
}
const phantomSkin = DATA.SKINS.filter(function (s) { return s.id === 'phantom'; })[0];
check(!!phantomSkin, 'phantom skin exists in SKINS');
if (phantomSkin) {
  check(phantomSkin.reward === true && phantomSkin.rewardMode === 'invisible' && !phantomSkin.premium && !(phantomSkin.price > 0),
    'phantom skin is reward-only for invisible (not sold, rewardMode invisible)', { reward: phantomSkin.reward, rewardMode: phantomSkin.rewardMode, price: phantomSkin.price });
  check(phantomSkin.name === '유령 등반가' && !!phantomSkin.giftName, 'phantom skin named 유령 등반가 with a giftName', phantomSkin.name);
  const phAb = DATA.resolveAbility('phantom', 1);
  check(phAb.glide < 1 && Math.abs(phAb.glide - 0.55) < 1e-9, 'phantom skin has unique glide ability (glide 0.55 = 낙하 중력 45% 감소)', phAb.glide);
  check(sameStats(phAb, DATA.resolveAbility('classic', 1), true), 'phantom skin keeps every other stat neutral (only glide differs)', phAb);
  check(String(phantomSkin.desc).indexOf('활공') !== -1 && String(phantomSkin.desc).indexOf('45%') !== -1,
    'phantom skin description matches the code (활공 · 낙하 중력 45% 감소)', phantomSkin.desc);
  /* real physics probe: falling with phantom's ability is slower; upward jump height is unchanged */
  function fallProbe(mods) {
    const s = PHYS.createPlayerState(200, 300);
    s.onGround = false; s.vy = 0; s.platformId = -1; s.jumpsLeft = 0;
    for (let i = 0; i < 45; i++) PHYS.step(s, { dir: 0, jumpPressed: false, dashPressed: false, mods: mods }, [], 1 / 60, 480);
    return { dropped: 300 - s.y, vy: s.vy };
  }
  const fallBase = fallProbe(DATA.resolveAbility('classic', 1));
  const fallPhantom = fallProbe(phAb);
  check(fallPhantom.dropped < fallBase.dropped * 0.75 && Math.abs(fallPhantom.vy) < Math.abs(fallBase.vy) * 0.85,
    'physics: phantom falls noticeably slower than classic (glide active while vy < 0)', { base: fallBase, phantom: fallPhantom });
  function jumpApexProbe(mods) {
    const s = PHYS.createPlayerState(200, 0);
    s.onGround = true; s.vy = 0; s.platformId = 99;
    const plats = [{ id: 99, x: 100, y: 0, yPrev: 0, w: 200 }];
    PHYS.step(s, { dir: 0, jumpPressed: true, dashPressed: false, mods: mods }, plats, 1 / 60, 480);
    let apex = 0;
    for (let i = 0; i < 60; i++) { PHYS.step(s, { dir: 0, jumpPressed: false, dashPressed: false, mods: mods }, plats, 1 / 60, 480); apex = Math.max(apex, s.y); }
    return apex;
  }
  const apexBase = jumpApexProbe(DATA.resolveAbility('classic', 1));
  const apexPhantom = jumpApexProbe(phAb);
  check(Math.abs(apexPhantom - apexBase) < 0.05 && apexBase > 45,
    'physics: phantom jump height is unchanged (glide applies only while falling)', { base: +apexBase.toFixed(2), phantom: +apexPhantom.toFixed(2) });
  /* glide must never make a stage unreachable: classic reachability is the base; phantom adds only slower falls */
  check(phAb.speedMul === 1 && phAb.jumpMul === 1, 'phantom does not change run speed or jump power (reachability 12/12 stays valid)');
}

/* tsunami flood balance: grace window > 0, water speed slower than par pace, floods to the summit after par time */
const ts = DATA.TSUNAMI_CONFIG;
check(!!ts && ts.graceSec > 0 && ts.minWaterY <= 0 && ts.respawnResetBelow > 0, 'TSUNAMI_CONFIG: grace · minWaterY · respawnResetBelow exposed', ts);
let tsunamiOk = true;
const tsunamiReport = [];
DATA.STAGES.forEach(function (st) {
  const speed = DATA.tsunamiSpeedForStage(st);
  const parPace = st.heightPx / st.parTime;
  const floodAt = ts.graceSec + (st.heightPx - ts.minWaterY) / speed;
  const row = { no: st.no, id: st.id, speed: +speed.toFixed(2), floodAt: +floodAt.toFixed(1), parTime: st.parTime };
  tsunamiReport.push(row);
  /* must threaten (slower than par pace is ok, but not unreachable-fast) and flood after the par time */
  if (!(speed > 0 && speed < parPace)) { tsunamiOk = false; problems.push('STAGE ' + st.no + ' tsunami speed ' + speed + ' not below par pace ' + parPace); }
  if (!(floodAt > st.parTime && floodAt < st.parTime * 1.8)) { tsunamiOk = false; problems.push('STAGE ' + st.no + ' tsunami floodAt ' + floodAt + ' outside par window'); }
  /* water reaches ground only after the grace window */
  const groundAt = ts.graceSec + (0 - ts.minWaterY) / speed;
  if (!(groundAt > ts.graceSec + 2)) { tsunamiOk = false; problems.push('STAGE ' + st.no + ' tsunami reaches the ground too fast (' + groundAt + 's)'); }
});
check(tsunamiOk, 'tsunami balance 12/12: positive grace · speed below par pace · floods after par time (8~90s window)', tsunamiReport.map(function (r) { return r.id + ':' + r.speed + 'px/s'; }).join(' '));

/* invisible mode anchors: deterministic opaque blocks; checkpoints & summit opaque; hidden blocks inside reveal view */
let invisibleOk = true;
const invisibleReport = [];
const REVEAL_VIEW_ABOVE = 160;   /* camera shows 160px above the climber (VH 270 - 110) */
DATA.STAGES.forEach(function (st) {
  const anchorIds = DATA.invisibleAnchors(st);
  const anchorSet = {};
  anchorIds.forEach(function (id) { anchorSet[id] = 1; });
  const again = DATA.invisibleAnchors(st);
  const deterministic = again.length === anchorIds.length && again.every(function (id, i) { return id === anchorIds[i]; });
  let lastAnchorY = 0, worstHidden = -1, maxRun = 0, run = 0, missingCp = 0;
  st.platforms.forEach(function (p, i) {
    const id = i + 1;
    const isAnchor = !!anchorSet[id];
    if (p.cp && !isAnchor) missingCp++;
    if (isAnchor) { lastAnchorY = p.y; maxRun = Math.max(maxRun, run); run = 0; }
    else { run++; worstHidden = Math.max(worstHidden, p.y - lastAnchorY); }
  });
  maxRun = Math.max(maxRun, run);
  const summitIdx = st.platforms.length;
  const summitAnchor = !!anchorSet[summitIdx] && st.platforms[summitIdx - 1].kind === 'summit';
  const row = { no: st.no, id: st.id, total: st.platforms.length, anchors: anchorIds.length, maxRun: maxRun, worstHiddenAboveAnchor: worstHidden, summitAnchor: summitAnchor };
  invisibleReport.push(row);
  if (!deterministic) { invisibleOk = false; problems.push('STAGE ' + st.no + ' invisible anchors not deterministic'); }
  if (missingCp > 0) { invisibleOk = false; problems.push('STAGE ' + st.no + ' checkpoint platform is not an opaque anchor'); }
  if (!summitAnchor) { invisibleOk = false; problems.push('STAGE ' + st.no + ' summit platform is not an opaque anchor'); }
  if (!(anchorIds.length >= 4 && anchorIds.length <= st.platforms.length * 0.5)) { invisibleOk = false; problems.push('STAGE ' + st.no + ' anchor count ' + anchorIds.length + ' out of range'); }
  if (!(worstHidden <= REVEAL_VIEW_ABOVE)) { invisibleOk = false; problems.push('STAGE ' + st.no + ' hidden block ' + worstHidden + 'px above anchor (not visible in reveal view ' + REVEAL_VIEW_ABOVE + 'px)'); }
  if (!(maxRun <= 4)) { invisibleOk = false; problems.push('STAGE ' + st.no + ' too many consecutive hidden platforms (' + maxRun + ')'); }
});
check(invisibleOk, 'invisible anchors 12/12: deterministic · checkpoints & summit opaque · hidden blocks within reveal view · runs <= 4', invisibleReport.map(function (r) { return r.id + ':' + r.anchors + '/' + r.total; }).join(' '));

/* ---------- 3. patrol police layout per stage ---------- */
const JUMP_H = (C.JUMP_V * C.JUMP_V) / (2 * C.GRAVITY);   /* single jump apex ~48px */
const stageReports = [];
DATA.STAGES.forEach(function (st) {
  const cops = DATA.policeForStage(st);
  const expected = Math.max(2, Math.min(6, Math.round(st.heightPx / 420)));
  const cps = st.platforms.filter(function (p) { return !!p.cp; });
  const usedPlat = {};
  let stageOk = true;
  function bad(msg) { stageOk = false; problems.push('STAGE ' + st.no + ' (' + st.id + '): ' + msg); }
  if (!(cops.length >= 2)) bad('expected at least 2 patrol cops, got ' + cops.length);
  if (cops.length !== expected) bad('expected ' + expected + ' cops (height spread), got ' + cops.length);
  cops.forEach(function (cop, i) {
    const p = st.platforms[cop.platId - 1];
    if (!p) { bad('cop ' + i + ' has invalid platId ' + cop.platId); return; }
    if (usedPlat[cop.platId]) bad('two cops on the same platform #' + cop.platId);
    usedPlat[cop.platId] = true;
    if (p.move) bad('cop ' + i + ' is on a moving platform #' + cop.platId);
    if (p.kind === 'summit') bad('cop ' + i + ' is on the summit platform');
    if (p.kind === 'spring') bad('cop ' + i + ' is on a spring platform');
    if (p.kind === 'crumble' || p.kind === 'megacrumble') bad('cop ' + i + ' is on a crumble platform');
    if (p.cp) bad('cop ' + i + ' is on checkpoint platform #' + cop.platId);
    if (p.y !== cop.y) bad('cop ' + i + ' y=' + cop.y + ' != platform y=' + p.y);
    if (!(cop.x1 >= p.x && cop.x2 <= p.x + p.w)) bad('cop ' + i + ' patrol [' + cop.x1 + ',' + cop.x2 + '] leaves platform [' + p.x + ',' + (p.x + p.w) + ']');
    if (!(cop.x2 - cop.x1 >= 12)) bad('cop ' + i + ' patrol span too small (' + (cop.x2 - cop.x1) + ')');
    if (!(cop.speed > 0 && cop.speed < C.MOVE * 0.5)) bad('cop ' + i + ' speed ' + cop.speed + ' must be well below climber MOVE ' + C.MOVE);
    if (!(cop.h < JUMP_H * 0.5)) bad('cop ' + i + ' height ' + cop.h + ' must be jumpable (single jump ' + JUMP_H.toFixed(1) + 'px)');
    if (p.y < 110) bad('cop ' + i + ' sits on intro row y=' + p.y + ' (too close to start)');
    if (p.y < 220 && p.x < st.start.x + 90 && p.x + p.w > st.start.x - 90) bad('cop ' + i + ' camps the start platform');
    cps.forEach(function (c) {
      if (p.y > c.y && p.y - c.y <= 110 && p.x < c.x + c.w && p.x + p.w > c.x) {
        bad('cop ' + i + ' (y=' + p.y + ') sits directly above checkpoint "' + c.cp + '" (y=' + c.y + ')');
      }
    });
    if (p.y > st.goal.y - 80 && p.x < st.goal.x + 56 && p.x + p.w > st.goal.x - 56) bad('cop ' + i + ' camps the summit flag');
  });
  const ys = cops.map(function (c) { return c.y; });
  const span = ys.length ? Math.max.apply(null, ys) - Math.min.apply(null, ys) : 0;
  if (ys.length && span < st.heightPx * 0.25) bad('cops are not distributed over the tower (altitude span ' + span + ' of ' + st.heightPx + ')');
  const phasesOk = cops.every(function (c) { return typeof c.phase === 'number' && c.phase >= 0 && c.phase < 1; });
  if (!phasesOk) bad('cop phase out of [0,1)');
  stageReports.push({
    no: st.no, id: st.id, name: st.name, heightPx: st.heightPx, cops: cops.length,
    ok: stageOk,
    detail: cops.map(function (c) { return { platId: c.platId, y: c.y, x1: c.x1, x2: c.x2, speed: c.speed, phase: c.phase }; })
  });
});

/* ---------- 4. baseline reachability uses the exact mode physics ---------- */
/* thief skin & hard mode never alter movement physics (see resolveAbility
   above and hard-mode rules: only hearts/checkpoints), so the reachability
   verifier's 12/12 PASS applies unchanged to every mode combination. */
const reach = require(path.join(__dirname, 'reachability.js'));
let reachPass = 0;
DATA.STAGES.forEach(function (st) {
  const r = reach.verifyStage(st);
  if (r.pass) reachPass++;
  else problems.push('STAGE ' + st.no + ' reachability FAIL');
  /* every police post platform must itself be reachable */
  const reachedIds = new Set(r.route.map(function (n) { return n.id; }));
  DATA.policeForStage(st).forEach(function (cop) {
    if (!reachedIds.has(cop.platId)) problems.push('STAGE ' + st.no + ': police platform #' + cop.platId + ' is unreachable');
  });
});
check(reachPass === DATA.STAGES.length, 'baseline reachability 12/12 (exact physics for hard & thief)', reachPass + '/' + DATA.STAGES.length);

const allPass = problems.length === 0;
const jsonIdx = process.argv.indexOf('--json');
const outPath = jsonIdx !== -1 ? process.argv[jsonIdx + 1] : path.join(__dirname, 'gamemodes-report.json');
fs.writeFileSync(outPath, JSON.stringify({
  generatedAt: new Date().toISOString(), allPass: allPass,
  gameModes: DATA.GAME_MODES.map(function (m) { return { id: m.id, name: m.name, badge: m.badge }; }),
  maxActive: DATA.GAME_MODE_MAX,
  modeKeys: { none: DATA.modeKey([]), hard: DATA.modeKey(['hard']), thief: DATA.modeKey(['thief']), both: DATA.modeKey(['thief', 'hard']),
    tsunami: DATA.modeKey(['tsunami']), invisible: DATA.modeKey(['invisible']), hardTsunami: DATA.modeKey(['hard', 'tsunami']),
    hardInvisible: DATA.modeKey(['hard', 'invisible']), thiefTsunami: DATA.modeKey(['thief', 'tsunami']),
    thiefInvisible: DATA.modeKey(['thief', 'invisible']), tsunamiInvisible: DATA.modeKey(['tsunami', 'invisible']) },
  thiefSkin: thiefSkin ? { id: thiefSkin.id, name: thiefSkin.name, reward: !!thiefSkin.reward, price: thiefSkin.price } : null,
  starSkin: starSkin ? { id: starSkin.id, name: starSkin.name, reward: !!starSkin.reward, rewardMode: starSkin.rewardMode, price: starSkin.price } : null,
  waterSkin: waterSkin ? { id: waterSkin.id, name: waterSkin.name, reward: !!waterSkin.reward, rewardMode: waterSkin.rewardMode, price: waterSkin.price } : null,
  phantomSkin: phantomSkin ? { id: phantomSkin.id, name: phantomSkin.name, reward: !!phantomSkin.reward, rewardMode: phantomSkin.rewardMode, price: phantomSkin.price, ability: DATA.resolveAbility('phantom', 1) } : null,
  tsunami: { config: DATA.TSUNAMI_CONFIG, stages: tsunamiReport },
  invisible: { config: DATA.INVISIBLE_CONFIG, stages: invisibleReport },
  checks: checks, stages: stageReports, problems: problems
}, null, 2));

checks.forEach(function (c) {
  console.log((c.pass ? 'PASS ' : 'FAIL ') + c.name + (c.detail !== '' ? ' — ' + (typeof c.detail === 'string' ? c.detail : JSON.stringify(c.detail)) : ''));
});
stageReports.forEach(function (s) {
  console.log((s.ok ? 'PASS ' : 'FAIL ') + 'STAGE ' + String(s.no).padStart(2) + ' ' + s.id + ' — ' + s.cops + ' patrol cops ' +
    s.detail.map(function (d) { return 'y' + d.y + ' x' + d.x1 + '-' + d.x2 + ' @' + d.speed + 'px/s'; }).join(', '));
});
if (!allPass) {
  console.log('\nPROBLEMS:');
  problems.forEach(function (p) { console.log('  - ' + p); });
}
console.log('\nGAME MODES: ' + (allPass ? 'PASS ✓ (' + checks.length + ' checks · ' + stageReports.length + ' patrol layouts · reachability ' + reachPass + '/' + DATA.STAGES.length + ')' : 'FAIL ✗'));
console.log('report written to ' + outPath);
process.exit(allPass ? 0 : 1);
