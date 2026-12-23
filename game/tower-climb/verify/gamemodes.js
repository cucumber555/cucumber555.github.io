#!/usr/bin/env node
/* =========================================================
   WORLD TOWER CLIMB — game modes verifier (hard · thief)
   Checks, with the real js/data.js + js/physics.js:
     · GAME_MODES registry (hard / thief), GAME_MODE_MAX = 2,
       modeKey() combinations ('normal' / 'hard' / 'thief' / 'hard+thief')
     · reward skins exist (thief → 도둑모드 · star → 하드모드), reward-only,
       neutral ability (= classic physics) and bound to their rewardMode
     · every stage has a valid patrol-police layout for thief mode:
         - at least 1 cop per stage (target 2..6 spread over the altitude)
         - every patrol segment stays on top of a solid static platform
         - never on checkpoint platforms / directly above a checkpoint /
           intro rows near the start / springs / crumble beams / summit
         - slow enough to dodge (speed << climber MOVE), short enough to
           jump over (cop height < single-jump height)
     · baseline 12-stage reachability stays 12/12 PASS (reachability.js),
       which is also the exact physics of thief skin (no stat bonus) and of
       hard mode (only hearts/checkpoints change, never movement).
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
  modeKeys: { none: DATA.modeKey([]), hard: DATA.modeKey(['hard']), thief: DATA.modeKey(['thief']), both: DATA.modeKey(['thief', 'hard']) },
  thiefSkin: thiefSkin ? { id: thiefSkin.id, name: thiefSkin.name, reward: !!thiefSkin.reward, price: thiefSkin.price } : null,
  starSkin: starSkin ? { id: starSkin.id, name: starSkin.name, reward: !!starSkin.reward, rewardMode: starSkin.rewardMode, price: starSkin.price } : null,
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
