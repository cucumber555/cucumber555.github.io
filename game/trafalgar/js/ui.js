/* =========================================================
   TRAFALGAR 1805 — UI screens, HUD, port refit, touch controls
   ========================================================= */
(function () {
  'use strict';
  const TG = window.TG;
  const $ = function (id) { return document.getElementById(id); };

  let save = null;
  let currentStage = 0;
  let screenName = 'title';
  let helpReturn = 'title';
  let confirmCb = null;
  let pausedOpen = false;
  let overShown = false;
  let toastTimer = 0, bannerTimer = 0, tutHideTimer = 0;
  let titleRaf = 0, titleLast = 0, titleTime = 0;
  let resultStageIndex = 0;
  let resultNextPort = 1;
  let lastHud = {};

  /* ---------------- tiny DOM helpers (write only on change) ---------------- */
  function setText(el, v) {
    if (el && el.__txt !== v) { el.textContent = v; el.__txt = v; }
  }
  function setWidth(el, frac) {
    if (!el) return;
    const v = (TG.clamp(frac, 0, 1) * 100).toFixed(1) + '%';
    if (el.__w !== v) { el.style.width = v; el.__w = v; }
  }
  function toggleClass(el, cls, on) {
    if (!el) return;
    if (el.classList.contains(cls) !== !!on) el.classList.toggle(cls, !!on);
  }

  /* ---------------- screens ---------------- */
  function showScreen(name) {
    screenName = name;
    const all = document.querySelectorAll('.screen');
    for (let i = 0; i < all.length; i++) {
      all[i].classList.toggle('active', all[i].id === 's-' + name);
    }
    if (name === 'title') { updateTitleMenu(); startTitleLoop(); }
    else stopTitleLoop();
    if (name === 'game') requestAnimationFrame(updateHudScale);
    if (name === 'port') requestAnimationFrame(updateHudScale);
  }

  function updateHudScale() {
    const wrap = $('stagewrap');
    if (!wrap) return;
    const w = wrap.clientWidth || 480;
    document.documentElement.style.setProperty('--u', (w / 480).toFixed(3) + 'px');
  }

  function detectTouch() {
    let coarse = false;
    try {
      coarse = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
        ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    } catch (e) { coarse = false; }
    document.body.classList.toggle('touch-mode', !!coarse);
  }

  /* ---------------- title ---------------- */
  function updateTitleMenu() {
    const has = TG.Save.hasProgress(save);
    const btn = $('btn-continue');
    const btnNew = $('btn-new');
    if (has) {
      const idx = TG.clamp(save.maxUnlocked, 0, 3);
      const allCleared = save.cleared.every(Boolean);
      const st = TG.STAGES[idx];
      btn.textContent = allCleared ? '이어서 항해 — 전 해역 제압 완료 ★' : '이어서 항해 — ' + st.chapter + ' ' + st.name;
      btnNew.hidden = false;
    } else {
      btn.textContent = '새 항해 시작';
      btnNew.hidden = true;
    }
  }

  const TITLE_THEME = { key: 'title', base: '#081c5e', deep: '#05123e', light: '#12369a', wave: '#ffcf7a' };

  function drawTitleIsland(g, t) {
    const P = TG.PAL;
    const cx = 420, cy = 262, rx = 110, ry = 44;
    for (let by = Math.floor((cy - ry) / 5) * 5; by < 270; by += 5) {
      for (let bx = Math.floor((cx - rx) / 5) * 5; bx < 480; bx += 5) {
        const mx = bx + 2.5, my = by + 2.5;
        const nd = Math.pow((mx - cx) / rx, 2) + Math.pow((my - cy) / ry, 2);
        const n = TG.hash2(bx + 31, by - 17) - 0.5;
        const q = nd + n * 0.10;
        if (q >= 1) continue;
        let col;
        if (q > 0.9) col = P.sandDark;
        else if (q > 0.78) col = P.sand;
        else if (q > 0.7) col = P.grassDark;
        else col = TG.hash2(bx, by) > 0.5 ? P.grassDark : P.grass;
        g.fillStyle = col;
        g.fillRect(bx, by, 5, 5);
      }
    }
  }

  function drawTitle(g, t) {
    const W = TG.VIEW_W, H = TG.VIEW_H;
    g.imageSmoothingEnabled = false;
    TG.drawSea(g, TITLE_THEME, (t * 9) % 2048, (t * 4) % 2048, t, 0.45);
    drawTitleIsland(g, t);

    const ships = [
      { spr: TG.sprites.player, x: 30 + ((t * 17 + 90) % 620) - 60, y: 158 + Math.sin(t * 0.5) * 20, ang: Math.PI / 2 + Math.cos(t * 0.5) * 0.20, flag: 'uk', len: 44 },
      { spr: TG.sprites.frigate, x: 560 - ((t * 12 + 160) % 620), y: 100 + Math.sin(t * 0.42 + 1.3) * 15, ang: -Math.PI / 2 + Math.cos(t * 0.42 + 1.3) * 0.18, flag: 'fr', len: 42 },
      { spr: TG.sprites.sloop, x: 560 - ((t * 9 + 420) % 640), y: 224 + Math.sin(t * 0.35 + 2) * 10, ang: -Math.PI / 2 + 0.12, flag: 'es', len: 28 }
    ];

    for (const s of ships) {
      // foam wake
      const bx = Math.sin(s.ang), by = -Math.cos(s.ang);
      for (let i = 1; i <= 10; i++) {
        const px = s.x - bx * (s.len * 0.42 + i * 3.4) + Math.sin(t * 5 + i * 1.7 + s.x) * 1.4;
        const py = s.y - by * (s.len * 0.42 + i * 3.4) + Math.cos(t * 5 + i * 1.7) * 1.2;
        g.globalAlpha = Math.max(0, 0.7 - i * 0.065);
        g.fillStyle = TG.PAL.foam;
        g.fillRect(Math.round(px), Math.round(py), i % 3 === 0 ? 2 : 1, 1);
      }
      g.globalAlpha = 1;
      // sprite
      g.save();
      g.translate(Math.round(s.x), Math.round(s.y));
      g.rotate(s.ang);
      g.drawImage(s.spr.canvas, -Math.round(s.spr.w / 2), -Math.round(3 + s.spr.length / 2));
      g.restore();
      // flag streaming downwind
      const fc = TG.flags[s.flag] || TG.flags.uk;
      const wdir = Math.atan2(-Math.cos(0.45), Math.sin(0.45));
      g.save();
      g.translate(Math.round(s.x), Math.round(s.y));
      g.rotate(wdir + Math.sin(t * 7 + s.x * 0.07) * 0.12);
      g.drawImage(fc, 0, -3);
      g.restore();
      // drifting gunsmoke on the leeward side
      for (let i = 0; i < 5; i++) {
        const ph = ((t * 0.26 + i * 0.21 + s.x * 0.003) % 1);
        const side = s.ang + Math.PI / 2 + Math.sin(t * 0.2 + i) * 0.4;
        const px = s.x + Math.sin(side) * (10 + ph * 26) + Math.sin(ph * 9 + i) * 3;
        const py = s.y - Math.cos(side) * (10 + ph * 26) - ph * 6;
        g.globalAlpha = (1 - ph) * 0.5;
        g.fillStyle = i % 2 ? TG.PAL.smoke : TG.PAL.smokeDark;
        const sz = 2 + Math.floor(ph * 3);
        g.fillRect(Math.round(px), Math.round(py), sz, sz);
      }
      g.globalAlpha = 1;
    }
  }

  function startTitleLoop() {
    if (titleRaf) return;
    const cv = $('title-canvas');
    if (!cv) return;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    titleLast = 0;
    function frame(ts) {
      titleRaf = requestAnimationFrame(frame);
      if (!titleLast) titleLast = ts;
      let dt = (ts - titleLast) / 1000;
      titleLast = ts;
      if (dt < 0) dt = 0;
      if (dt > 0.1) dt = 0.1;
      titleTime += dt;
      drawTitle(g, titleTime);
    }
    titleRaf = requestAnimationFrame(frame);
  }
  function stopTitleLoop() {
    if (titleRaf) { cancelAnimationFrame(titleRaf); titleRaf = 0; }
  }

  /* ---------------- help ---------------- */
  function openHelp(from) {
    helpReturn = from || 'title';
    showScreen('help');
  }

  /* ---------------- confirm modal ---------------- */
  function askConfirm(text, cb) {
    $('confirm-text').textContent = text;
    confirmCb = cb;
    $('confirm').hidden = false;
  }
  function closeConfirm() {
    $('confirm').hidden = true;
    confirmCb = null;
  }

  /* ---------------- stage select ---------------- */
  function openStageSelect() {
    renderStageList();
    showScreen('stages');
  }
  function renderStageList() {
    const list = $('stage-list');
    if (!list) return;
    list.innerHTML = '';
    TG.STAGES.forEach(function (st, i) {
      const unlocked = i <= save.maxUnlocked;
      const cleared = !!save.cleared[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stage-card';
      btn.dataset.stage = String(i);
      btn.disabled = !unlocked;
      const stateCls = cleared ? 'cleared' : (unlocked ? 'open' : '');
      const stateTxt = cleared ? '제압 완료' : (unlocked ? '출항 가능' : '잠김');
      btn.innerHTML =
        '<span class="stage-num">' + (i + 1) + '</span>' +
        '<span class="stage-info"><h3>' + st.name + '</h3><p>' + st.place + ' — ' + st.objectiveHint + '</p></span>' +
        '<span class="stage-state ' + stateCls + '">' + stateTxt + '</span>';
      list.appendChild(btn);
    });
  }

  /* ---------------- port / refit ---------------- */
  function openPort(stageIndex) {
    currentStage = TG.clamp(stageIndex | 0, 0, 3);
    renderPort();
    showScreen('port');
  }

  function renderPort() {
    const st = TG.STAGES[currentStage];
    setText($('port-gold'), String(save.gold));
    setText($('port-chapter'), st.chapter);
    setText($('port-place'), st.place);
    setText($('port-name'), st.name);
    const brief = $('port-brief');
    brief.innerHTML = '';
    st.brief.forEach(function (line) {
      const p = document.createElement('p');
      p.textContent = line;
      brief.appendChild(p);
    });
    setText($('port-objective'), st.objectiveHint);
    setText($('port-tip'), st.tip);
    const cleared = !!save.cleared[currentStage];
    const stateEl = $('port-state');
    stateEl.textContent = cleared ? '제압 완료 · 재출항' : (currentStage <= save.maxUnlocked ? '출항 준비 완료' : '잠김');
    stateEl.className = 'state-tag' + (cleared ? ' cleared' : '');
    drawPortMap(st);
    renderUpgrades();
    renderShipStats();
    const sailBtn = $('btn-sail');
    sailBtn.disabled = currentStage > save.maxUnlocked;
    sailBtn.textContent = cleared ? '재출항 ▶' : '출항 ▶';
  }

  function drawPortMap(st) {
    const cv = $('port-map');
    if (!cv) return;
    const g = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    g.imageSmoothingEnabled = false;
    g.globalAlpha = 1;
    g.fillStyle = st.sea.base;
    g.fillRect(0, 0, W, H);
    // wave dashes
    g.fillStyle = st.sea.light;
    for (let i = 0; i < 28; i++) {
      g.globalAlpha = 0.45;
      g.fillRect(Math.floor(TG.hash2(i, st.id * 3) * (W - 6)), Math.floor(TG.hash2(i + 7, st.id * 5) * H), 4, 1);
    }
    g.globalAlpha = 1;
    const sx = W / st.world.w, sy = H / st.world.h;
    for (const isl of (st.islands || [])) {
      g.fillStyle = TG.PAL.sand;
      g.beginPath(); g.ellipse(isl.x * sx, isl.y * sy, isl.rx * sx, isl.ry * sy, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = isl.city ? '#b89a70' : TG.PAL.grass;
      g.beginPath(); g.ellipse(isl.x * sx, isl.y * sy, isl.rx * sx * 0.82, isl.ry * sy * 0.82, 0, 0, Math.PI * 2); g.fill();
    }
    const ships = TG.stageShips(st);
    for (const s of ships) {
      const x = Math.round(s.x * sx), y = Math.round(s.y * sy);
      if (s.type === 'supply') { g.fillStyle = TG.PAL.gold; g.fillRect(x - 2, y - 2, 4, 4); g.fillStyle = '#7a5a10'; g.fillRect(x - 1, y, 2, 1); }
      else if (s.type === 'fort') { g.fillStyle = '#ff9a2e'; g.fillRect(x - 3, y - 3, 6, 6); g.fillStyle = '#fff'; g.fillRect(x - 1, y - 1, 2, 2); }
      else if (s.type === 'fireship') { g.fillStyle = '#ff6a58'; g.fillRect(x - 1, y - 1, 2, 2); }
      else if (TG.SHIP_TYPES[s.type].boss) { g.fillStyle = '#ff5a4a'; g.fillRect(x - 3, y - 3, 6, 6); g.fillStyle = '#ffe25a'; g.fillRect(x - 1, y - 1, 2, 2); }
      else { g.fillStyle = '#ff6a58'; g.fillRect(x - 2, y - 2, 4, 4); }
    }
    // player marker
    const px = st.player.x * sx, py = st.player.y * sy;
    g.save();
    g.translate(px, py);
    g.rotate(st.player.angle || 0);
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(0, -5); g.lineTo(3.5, 4); g.lineTo(-3.5, 4); g.closePath(); g.fill();
    g.restore();
    // wind indicator
    const wa = (st.wind && st.wind.angle) || 0;
    g.save();
    g.translate(W - 17, 17);
    g.fillStyle = 'rgba(6,12,32,.62)'; g.fillRect(-11, -11, 22, 22);
    g.strokeStyle = '#4470c4'; g.strokeRect(-10.5, -10.5, 21, 21);
    g.rotate(wa);
    g.fillStyle = TG.PAL.gold;
    g.fillRect(-1, -6, 2, 11);
    g.beginPath(); g.moveTo(0, -9); g.lineTo(3.5, -3); g.lineTo(-3.5, -3); g.closePath(); g.fill();
    g.restore();
  }

  function renderUpgrades() {
    const wrap = $('upgrade-list');
    if (!wrap) return;
    wrap.innerHTML = '';
    TG.UPGRADES.forEach(function (up) {
      const lvl = save.upgrades[up.key] || 0;
      const maxed = lvl >= up.max;
      const cost = maxed ? 0 : up.costs[lvl];
      const can = !maxed && save.gold >= cost;
      let pips = '';
      for (let i = 0; i < up.max; i++) pips += '<i class="' + (i < lvl ? 'on' : '') + '"></i>';
      const label = maxed ? '최대 강화' : ('구매 ' + cost + ' G');
      const card = document.createElement('div');
      card.className = 'upg-card';
      card.innerHTML =
        '<div class="upg-top"><span class="upg-tag">' + up.tag + '</span><span class="upg-lvl">Lv.<b>' + lvl + '</b>/' + up.max + '</span></div>' +
        '<h4>' + up.name + '</h4>' +
        '<div class="pips">' + pips + '</div>' +
        '<p class="upg-desc">' + up.desc + '</p>' +
        '<button type="button" class="btn small buy' + (can ? ' can-buy' : '') + '" data-key="' + up.key + '"' + (can ? '' : ' disabled') + '>' + label + '</button>';
      wrap.appendChild(card);
    });
  }

  function renderShipStats() {
    const st = TG.getPlayerStats(save);
    const rows = [
      ['최대 내구도', String(Math.round(st.maxHp))],
      ['장갑 피해 감소', Math.round(st.armor * 100) + '%'],
      ['대포 피해', Math.round(st.dmg) + ' × 3문'],
      ['재장전 시간', st.reload.toFixed(2) + '초'],
      ['기본 선속', String(Math.round(st.speed))],
      ['선회력', st.turn.toFixed(2)]
    ];
    const el = $('ship-stats');
    if (el) el.innerHTML = rows.map(function (r) { return '<div><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; }).join('');
  }

  function buyUpgrade(key) {
    let up = null;
    for (const u of TG.UPGRADES) if (u.key === key) up = u;
    if (!up) return;
    const lvl = save.upgrades[key] || 0;
    if (lvl >= up.max) return;
    const cost = up.costs[lvl];
    if (save.gold < cost) { TG.Audio.deny(); return; }
    save.gold -= cost;
    save.upgrades[key] = lvl + 1;
    TG.Save.write();
    TG.Audio.upgrade();
    renderPort();
  }

  /* ---------------- game start / pause / quit ---------------- */
  function beginStage(idx) {
    currentStage = TG.clamp(idx | 0, 0, 3);
    overShown = false;
    pausedOpen = false;
    $('paused').hidden = true;
    $('result').hidden = true;
    const st = TG.STAGES[currentStage];
    showScreen('game');
    updateHudScale();
    lastHud = {};
    $('hud-stage-no').textContent = st.chapter;
    $('hud-stage-name').textContent = st.name;
    // banner
    $('banner-no').textContent = st.chapter;
    $('banner-name').textContent = st.name;
    const banner = $('banner');
    banner.hidden = true;
    void banner.offsetWidth;
    banner.hidden = false;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { banner.hidden = true; }, 2500);
    // tutorial panel
    clearTimeout(tutHideTimer);
    tutHideTimer = 0;
    const tut = $('tutorial');
    if (st.tutorial) {
      tut.hidden = false;
      const items = tut.querySelectorAll('.tut-item');
      items.forEach(function (it) { it.classList.remove('done'); });
    } else {
      tut.hidden = true;
    }
    $('toast').classList.remove('show');
    TG.Audio.unlock();
    TG.Audio.startMusic();
    TG.Game.startStage(currentStage, save);
    requestAnimationFrame(updateHudScale);
  }

  function openPause() {
    if (pausedOpen || overShown) return;
    pausedOpen = true;
    TG.Game.setPaused(true);
    $('paused').hidden = false;
    TG.Audio.click();
  }
  function resumeGame() {
    if (!pausedOpen) return;
    pausedOpen = false;
    $('paused').hidden = true;
    TG.Game.setPaused(false);
    TG.Audio.click();
  }
  function handlePauseKey() {
    if (screenName !== 'game' || overShown) return;
    if (pausedOpen) resumeGame(); else openPause();
  }
  function quitToPort() {
    TG.Game.stop();
    pausedOpen = false;
    overShown = false;
    $('paused').hidden = true;
    $('result').hidden = true;
    openPort(currentStage);
  }

  /* ---------------- toasts ---------------- */
  function showToast(msg, ms) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 2200);
  }

  /* ---------------- HUD ---------------- */
  function onHud(s) {
    if (screenName !== 'game' || !s) return;
    setWidth($('hp-fill'), s.hpPct);
    setText($('hp-text'), s.hp + '/' + s.maxHp);
    toggleClass($('hp-bar'), 'low', s.hpPct <= 0.3);
    const maxR = s.reloadMax || 1;
    const pctL = s.rlL <= 0 ? 1 : Math.max(0, 1 - s.rlL / maxR);
    const pctR = s.rlR <= 0 ? 1 : Math.max(0, 1 - s.rlR / maxR);
    setWidth($('rl-port'), pctL);
    setWidth($('rl-star'), pctR);
    toggleClass($('gun-port'), 'ready', s.rlL <= 0);
    toggleClass($('gun-star'), 'ready', s.rlR <= 0);
    const pips = $('sail-pips').children;
    for (let i = 0; i < pips.length; i++) toggleClass(pips[i], 'on', i <= s.sail);
    setText($('sail-name'), s.sailName);
    const deg = (s.wind * 180 / Math.PI).toFixed(1);
    if (lastHud.windDeg !== deg) {
      $('wind-arrow').style.transform = 'rotate(' + deg + 'deg)';
      lastHud.windDeg = deg;
    }
    setText($('hud-gold'), String(s.gold));
    setText($('objective'), s.objective);
    const buffEl = $('buff');
    const wantBuff = s.buff > 0;
    if (buffEl.hidden === wantBuff) buffEl.hidden = !wantBuff;
    if (wantBuff) setText($('buff-time'), s.buff.toFixed(1));
    const chips = $('ammo-bar').querySelectorAll('.ammo-chip');
    for (let i = 0; i < chips.length; i++) toggleClass(chips[i], 'active', chips[i].dataset.ammo === s.ammoType);
    setText($('ammo-chain'), String(s.ammo.chain));
    setText($('ammo-explosive'), String(s.ammo.explosive));
    toggleClass($('ammo-chain').parentElement, 'empty', s.ammo.chain <= 0);
    toggleClass($('ammo-explosive').parentElement, 'empty', s.ammo.explosive <= 0);
    const bossEl = $('bossbar');
    if (s.boss) {
      if (bossEl.hidden) bossEl.hidden = false;
      setText($('bossname'), s.boss.name + '  ' + s.boss.hp + ' / ' + s.boss.maxHp);
      setWidth($('bosshp'), s.boss.pct);
    } else if (!bossEl.hidden) {
      bossEl.hidden = true;
    }
    const tut = $('tutorial');
    const st = TG.STAGES[s.stageIndex];
    const wantTut = !!(s.tut && !s.tut.hidden && st && st.tutorial);
    if (wantTut) {
      if (tut.hidden) tut.hidden = false;
      const items = tut.querySelectorAll('.tut-item');
      let all = true;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const done = !!s.tut[it.dataset.tut];
        toggleClass(it, 'done', done);
        if (!done) all = false;
      }
      if (all && !tutHideTimer) {
        tutHideTimer = setTimeout(function () {
          TG.Game.markTutorialDone();
          $('tutorial').hidden = true;
          tutHideTimer = 0;
        }, 1300);
      }
    } else if (!tut.hidden) {
      tut.hidden = true;
    }
    lastHud.snap = s;
  }

  /* ---------------- result / fail overlays ---------------- */
  function onClear(r) {
    overShown = true;
    resultStageIndex = r.stageIndex;
    resultNextPort = r.isFinal ? 3 : Math.min(3, r.stageIndex + 1);
    const st = TG.STAGES[r.stageIndex];
    $('result-kicker').textContent = r.isFinal ? 'VICTORY · TRAFALGAR 1805' : 'STAGE CLEAR';
    $('result-title').textContent = r.isFinal ? '트라팔가 대승리!' : '해역 제압!';
    $('result-sub').textContent = r.isFinal
      ? '넬슨 제독의 기치 아래 연합함대를 꺾었다! 대서양의 제해권은 이제 영국 함대의 것이다.'
      : st.chapter + ' 「' + st.name + '」 임무 완료!';
    const rows = [];
    rows.push(['격침한 적', r.kills + '척']);
    if (r.captures > 0 || r.sunkSupplies > 0) rows.push(['나포한 보급선', r.captures + '척 (격침 ' + r.sunkSupplies + '척)']);
    if (r.tbreaks > 0) rows.push(['T자 돌파 성공', r.tbreaks + '회']);
    rows.push(['전투 획득 금화', '+' + r.goldBattle + ' G']);
    rows.push(['해역 보상', '+' + r.bonus + ' G']);
    let html = '';
    for (const x of rows) html += '<div class="stat-row"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>';
    html += '<div class="stat-row total"><span>이번 항해 합계</span><b>+' + r.total + ' G</b></div>';
    html += '<div class="stat-row after"><span>보유 금화</span><b>' + r.goldAfter + ' G</b></div>';
    $('result-stats').innerHTML = html;
    const actions = $('result-actions');
    if (r.isFinal) {
      actions.innerHTML = '<button type="button" class="btn primary" data-act="title">타이틀 화면으로 ▶</button>' +
        '<button type="button" class="btn" data-act="stages">해역 선택</button>' +
        '<button type="button" class="btn" data-act="port">항구 정비</button>';
    } else {
      actions.innerHTML = '<button type="button" class="btn primary" data-act="port">항구로 귀환 ▶</button>' +
        '<button type="button" class="btn" data-act="stages">해역 선택</button>';
    }
    $('result').hidden = false;
  }

  function onFail(f) {
    overShown = true;
    $('result-kicker').textContent = 'DEFEAT';
    $('result-title').textContent = '함선 침몰…';
    $('result-sub').textContent = 'HMS 빅토리가 바다에 잠겼다. 정비 후 다시 도전하라!';
    let html = '';
    html += '<div class="stat-row"><span>이번 전투 격침</span><b>' + (f.kills || 0) + '척</b></div>';
    html += '<div class="stat-row"><span>획득 예정이던 금화</span><b>+' + (f.goldRun || 0) + ' G</b></div>';
    html += '<div class="stat-row after"><span>보유 금화 (변동 없음)</span><b>' + save.gold + ' G</b></div>';
    $('result-stats').innerHTML = html;
    $('result-actions').innerHTML = '<button type="button" class="btn primary" data-act="retry">다시 도전 ▶</button>' +
      '<button type="button" class="btn" data-act="quit">항구로 돌아가기</button>';
    $('result').hidden = false;
  }

  function onResultAction(act) {
    $('result').hidden = true;
    overShown = false;
    if (act === 'port') {
      TG.Game.stop();
      openPort(resultNextPort);
    } else if (act === 'title') {
      TG.Game.stop();
      showScreen('title');
    } else if (act === 'stages') {
      TG.Game.stop();
      openStageSelect();
    } else if (act === 'retry') {
      beginStage(currentStage);
    } else if (act === 'quit') {
      TG.Game.stop();
      openPort(currentStage);
    }
  }

  /* ---------------- sound ---------------- */
  function updateSoundButtons() {
    const btns = document.querySelectorAll('.sound-toggle');
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      b.classList.toggle('muted', !!save.muted);
      b.textContent = '♪';
      b.setAttribute('aria-pressed', String(!save.muted));
      b.title = save.muted ? '소리 켜기' : '소리 끄기';
    }
  }
  function toggleMute() {
    save.muted = !save.muted;
    TG.Save.write();
    TG.Audio.setMuted(save.muted);
    if (!save.muted) { TG.Audio.unlock(); TG.Audio.click(); }
    updateSoundButtons();
  }
  function unlockAudio() {
    TG.Audio.unlock();
    TG.Audio.startMusic();
  }

  /* ---------------- touch controls ---------------- */
  function bindTouch() {
    const stick = $('stick'), knob = $('knob');
    if (!stick || !knob) return;
    let stickId = null;
    function moveStick(e) {
      const r = stick.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
      const m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      knob.style.transform = 'translate(' + (dx * r.width * 0.26).toFixed(1) + 'px,' + (dy * r.height * 0.26).toFixed(1) + 'px)';
      TG.Game.touchStick(dx, dy, true);
    }
    function endStick() {
      if (stickId === null) return;
      stickId = null;
      knob.style.transform = 'translate(0px,0px)';
      TG.Game.touchStick(0, 0, false);
    }
    stick.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      stickId = e.pointerId;
      try { stick.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
      moveStick(e);
    });
    stick.addEventListener('pointermove', function (e) {
      if (e.pointerId === stickId) { e.preventDefault(); moveStick(e); }
    });
    stick.addEventListener('pointerup', endStick);
    stick.addEventListener('pointercancel', endStick);
    stick.addEventListener('lostpointercapture', function () {
      if (stickId !== null) {
        stickId = null;
        knob.style.transform = 'translate(0px,0px)';
        TG.Game.touchStick(0, 0, false);
      }
    });
    function holdBtn(el, fn) {
      if (!el) return;
      el.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        TG.Audio.unlock();
        fn();
      });
      el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
    holdBtn($('tbtn-port'), function () { TG.Game.playerFire(-1); });
    holdBtn($('tbtn-star'), function () { TG.Game.playerFire(1); });
    holdBtn($('tbtn-broad'), function () { TG.Game.playerBroadside(); });
    holdBtn($('tbtn-ammo'), function () { TG.Game.cycleAmmo(); });
  }

  /* ---------------- bindings ---------------- */
  function bindUI() {
    // sounds
    const soundBtns = document.querySelectorAll('.sound-toggle');
    for (let i = 0; i < soundBtns.length; i++) {
      soundBtns[i].addEventListener('click', function (e) { e.stopPropagation(); toggleMute(); });
    }
    // title
    $('btn-continue').addEventListener('click', function () {
      TG.Audio.click();
      if (TG.Save.hasProgress(save)) openPort(save.maxUnlocked);
      else openPort(0);
    });
    $('btn-new').addEventListener('click', function () {
      TG.Audio.click();
      askConfirm('저장된 항해 기록(금화 · 개조 · 해역 진행)을 지우고 처음부터 시작할까요?', function () {
        save = TG.Save.reset();
        TG.Audio.setMuted(save.muted);
        updateSoundButtons();
        updateTitleMenu();
        openPort(0);
      });
    });
    $('btn-stage-select').addEventListener('click', function () { TG.Audio.click(); openStageSelect(); });
    $('btn-help').addEventListener('click', function () { TG.Audio.click(); openHelp('title'); });
    $('btn-help-close').addEventListener('click', function () { TG.Audio.click(); showScreen(helpReturn); });
    // stage select
    $('btn-stages-back').addEventListener('click', function () { TG.Audio.click(); showScreen('title'); });
    $('stage-list').addEventListener('click', function (e) {
      const card = e.target.closest ? e.target.closest('.stage-card') : null;
      if (!card || card.disabled) return;
      TG.Audio.click();
      openPort(parseInt(card.dataset.stage, 10) || 0);
    });
    // port
    $('btn-port-back').addEventListener('click', function () { TG.Audio.click(); showScreen('title'); });
    $('btn-port-stages').addEventListener('click', function () { TG.Audio.click(); openStageSelect(); });
    $('btn-sail').addEventListener('click', function () {
      if (currentStage > save.maxUnlocked) return;
      TG.Audio.click();
      beginStage(currentStage);
    });
    $('upgrade-list').addEventListener('click', function (e) {
      const b = e.target.closest ? e.target.closest('button.buy') : null;
      if (!b || b.disabled) return;
      buyUpgrade(b.dataset.key);
    });
    // game HUD
    $('btn-pause').addEventListener('click', function () { handlePauseKey(); });
    $('ammo-bar').addEventListener('click', function (e) {
      const chip = e.target.closest ? e.target.closest('.ammo-chip') : null;
      if (!chip) return;
      TG.Game.setAmmo(chip.dataset.ammo);
    });
    $('btn-resume').addEventListener('click', resumeGame);
    $('btn-restart').addEventListener('click', function () {
      TG.Audio.click();
      beginStage(currentStage);
    });
    $('btn-quit').addEventListener('click', quitToPort);
    $('result-actions').addEventListener('click', function (e) {
      const b = e.target.closest ? e.target.closest('button[data-act]') : null;
      if (!b) return;
      TG.Audio.click();
      onResultAction(b.dataset.act);
    });
    // confirm modal
    $('btn-confirm-no').addEventListener('click', function () { TG.Audio.click(); closeConfirm(); });
    $('btn-confirm-yes').addEventListener('click', function () {
      const cb = confirmCb;
      closeConfirm();
      TG.Audio.click();
      if (cb) cb();
    });
    window.addEventListener('keydown', function (e) {
      if (e.code === 'Escape') {
        if (!$('confirm').hidden) { closeConfirm(); }
        else if (screenName === 'help') { showScreen(helpReturn); }
      }
    });
    bindTouch();
  }

  /* ---------------- init ---------------- */
  function init() {
    TG.initArt();
    save = TG.Save.load();
    TG.Audio.setMuted(save.muted);
    updateSoundButtons();

    TG.Game.init($('game'));
    TG.Game.setHooks({
      onHud: onHud,
      onClear: onClear,
      onFail: onFail,
      onPauseRequest: handlePauseKey,
      onMuteRequest: toggleMute,
      onToast: showToast,
      onStageStart: function (stage) {
        $('toast').classList.remove('show');
        updateHudScale();
      }
    });

    bindUI();
    detectTouch();
    updateHudScale();
    window.addEventListener('resize', function () {
      updateHudScale();
      detectTouch();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && screenName === 'game' && TG.Game.isActive() && !TG.Game.isPaused() && !TG.Game.isOver() && !overShown) {
        openPause();
      }
    });
    document.addEventListener('pointerdown', unlockAudio, true);
    document.addEventListener('keydown', unlockAudio, true);

    // Jump special: Space/Enter on help close etc is native.
    updateTitleMenu();
    showScreen('title');
  }

  TG.UI = {
    init: init,
    openPort: openPort,
    beginStage: beginStage
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
