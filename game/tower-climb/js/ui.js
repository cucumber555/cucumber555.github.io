/* =========================================================
   WORLD TOWER CLIMB — UI controller
   Screens, stage select, HUD, save data (localStorage),
   keyboard + touch input, pause/result overlays.
   ========================================================= */
(function () {
  'use strict';
  const TOWER = window.TOWER = window.TOWER || {};
  const DATA = TOWER.Data;
  const STAGES = DATA.STAGES;
  const Game = TOWER.Game;
  const Audio = TOWER.Audio;
  const TArt = TOWER.Art;
  const SAVE_KEY = 'tower_climb_8bit_v1';
  const $ = function (id) { return document.getElementById(id); };

  let save = loadSave();
  let screen = 's-title';
  let currentStageIdx = -1;
  let lastSnap = null;
  let toastTimer = 0, tipTimer = 0, bannerTimer = 0;
  const hudCache = {};
  let resultShown = false;

  /* =========================================================
     save data
     ========================================================= */
  function defaultSave() { return { unlocked: 1, muted: false, best: {} }; }
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      const s = defaultSave();
      if (parsed && typeof parsed === 'object') {
        s.unlocked = Math.max(1, Math.min(STAGES.length, parseInt(parsed.unlocked, 10) || 1));
        s.muted = !!parsed.muted;
        s.best = (parsed.best && typeof parsed.best === 'object') ? parsed.best : {};
        /* Migration: the stage order now follows real tower height, so a save
           from the 4-tower build may have cleared a tower that moved later in
           the list. Keep every cleared tower's next stage open. */
        STAGES.forEach(function (st, idx) {
          const b = s.best[st.id];
          if (b && b.cleared && s.unlocked < STAGES.length && s.unlocked < idx + 2) s.unlocked = Math.min(STAGES.length, idx + 2);
        });
      }
      return s;
    } catch (e) { return defaultSave(); }
  }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* storage unavailable */ }
  }
  function totalStars() {
    return STAGES.reduce(function (n, st) { const b = save.best[st.id]; return n + (b && b.stars ? b.stars : 0); }, 0);
  }
  function clearedCount() {
    return STAGES.filter(function (st) { return save.best[st.id] && save.best[st.id].cleared; }).length;
  }

  /* =========================================================
     screens
     ========================================================= */
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(function (el) {
      el.classList.toggle('active', el.id === id);
    });
    screen = id;
    if (id !== 's-game') { Game.releaseAll(); }
    if (id === 's-stages') renderStageList();
    if (id === 's-title') refreshTitle();
  }

  function refreshTitle() {
    const el = $('title-stats');
    if (!el) return;
    const cleared = clearedCount();
    el.innerHTML = '<span class="stat-chip">정복한 타워 <b>' + cleared + '</b> / ' + STAGES.length + '</span>'
      + '<span class="stat-chip">★ <b>' + totalStars() + '</b> / ' + (STAGES.length * 3) + '</span>';
  }

  /* =========================================================
     stage select
     ========================================================= */
  function renderStageList() {
    const list = $('stage-list');
    list.innerHTML = '';
    STAGES.forEach(function (st, idx) {
      const locked = (idx + 1) > save.unlocked;
      const best = save.best[st.id];
      const card = document.createElement('article');
      card.className = 'stage-card' + (locked ? ' locked' : '') + (best && best.cleared ? ' cleared' : '');
      card.setAttribute('data-idx', String(idx));
      card.setAttribute('data-stage', st.id);
      card.tabIndex = locked ? -1 : 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', 'STAGE ' + st.no + ' ' + st.name + (locked ? ' (잠김)' : ''));
      const stars = best && best.stars ? best.stars : 0;
      let starsHtml = '';
      for (let i = 0; i < 3; i++) starsHtml += '<span class="' + (i < stars ? 'on' : 'off') + '">★</span>';
      const bestHtml = (best && best.cleared)
        ? '<div class="card-record"><span class="rec-time">최고 ' + fmtTime(best.time) + '</span>' + starsHtml + '<span class="rec-coins">★ ' + (best.coins || 0) + '/' + (best.totalCoins || st.coins.length) + '</span></div>'
        : '<div class="card-record none">기록 없음 — 아직 오르지 않았어요</div>';
      card.innerHTML =
        '<div class="card-top"><span class="stage-no">STAGE ' + st.no + '</span><span class="stage-city">' + st.city + '</span></div>'
        + '<div class="card-art-wrap"><canvas class="card-art" width="160" height="92"></canvas>'
        + (locked ? '<div class="card-lock"><span class="lock-glyph" aria-hidden="true"></span><small>이전 타워를 정복하면 열립니다</small></div>' : '')
        + '</div>'
        + '<div class="card-body">'
        + '<h3>' + st.name + ' <small>' + st.heightM + 'm</small></h3>'
        + '<p class="card-tagline">' + st.tagline + '</p>'
        + '<div class="chips">' + st.gimmicks.map(function (g) { return '<span class="chip">' + g + '</span>'; }).join('') + '</div>'
        + bestHtml
        + '</div>';
      if (!locked) {
        card.addEventListener('click', function () { Audio.unlock(); Audio.play('start'); startStage(idx); });
        card.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startStage(idx); }
        });
      }
      list.appendChild(card);
    });
    $('total-stars').textContent = '★ ' + totalStars() + ' / ' + (STAGES.length * 3);
    drawStageThumbs(true);
  }

  function drawStageThumbs(force) {
    if (screen !== 's-stages') return;
    const cards = document.querySelectorAll('#stage-list .stage-card');
    const t = performance.now() / 1000;
    cards.forEach(function (card, i) {
      const cv = card.querySelector('canvas.card-art');
      if (!cv) return;
      TArt.drawStageThumb(cv, STAGES[i], force ? 0.6 : t);
    });
  }

  /* =========================================================
     stage start / HUD
     ========================================================= */
  function startStage(idx) {
    currentStageIdx = idx;
    resultShown = false;
    for (const k in hudCache) delete hudCache[k];
    $('paused').hidden = true;
    $('result').hidden = true;
    $('tip').hidden = true;
    $('toast').className = 'toast';
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    showScreen('s-game');
    Game.startStage(idx);
  }

  function onStageStart(stage, snap) {
    lastSnap = snap;
    // progress bar checkpoint marks
    const marks = $('prog-marks');
    marks.innerHTML = '';
    snap.checkpoints.forEach(function (cp, i) {
      const m = document.createElement('i');
      m.className = 'prog-mark';
      m.style.left = Math.max(0, Math.min(100, (cp.y / stage.heightPx) * 100)) + '%';
      m.title = cp.name;
      m.setAttribute('data-cp', String(i));
      marks.appendChild(m);
    });
    const goalMark = document.createElement('i');
    goalMark.className = 'prog-mark goal';
    goalMark.style.left = '100%';
    marks.appendChild(goalMark);
    // banner
    const banner = $('banner');
    $('banner-no').textContent = 'STAGE ' + stage.no;
    $('banner-name').textContent = stage.name;
    $('banner-height').textContent = stage.heightM + 'm · ' + stage.city + ' · ' + stage.en;
    banner.hidden = false;
    banner.classList.remove('show');
    void banner.offsetWidth;
    banner.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { banner.hidden = true; }, 2300);
    updateHud(snap);
  }

  function fmtTime(t) {
    if (t == null || isNaN(t)) return '00:00.00';
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    const c = Math.floor((t * 100) % 100);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(c).padStart(2, '0');
  }
  function setText(id, val) {
    if (hudCache[id] === val) return;
    hudCache[id] = val;
    const el = $(id);
    if (el) el.textContent = val;
  }

  function updateHud(snap) {
    lastSnap = snap;
    if (screen !== 's-game' || !snap || !snap.active) return;
    setText('hud-stage-no', 'STAGE ' + snap.stageNo);
    setText('hud-stage-name', snap.stageName);
    setText('hud-target', String(snap.heightM));
    setText('hud-alt', String(snap.altitudeM));
    setText('hud-time', fmtTime(snap.cleared ? snap.clearTime : snap.time));
    setText('hud-coins', String(snap.coins));
    setText('hud-coins-total', String(snap.totalCoins));

    const pct = Math.round(Math.max(0, Math.min(1, snap.progress)) * 1000) / 10;
    if (hudCache.prog !== pct) {
      hudCache.prog = pct;
      $('prog-fill').style.width = pct + '%';
      $('prog-player').style.left = pct + '%';
    }
    // hearts
    let hh = '';
    for (let i = 0; i < snap.maxHearts; i++) hh += '<span class="heart' + (i < snap.hearts ? ' on' : ' off') + '">♥</span>';
    if (hudCache.hearts !== hh) {
      hudCache.hearts = hh;
      $('hud-hearts').innerHTML = hh;
      $('hud-hearts').classList.toggle('low', snap.hearts <= 1);
    }
    // checkpoint marks
    const cpState = snap.checkpoints.map(function (c) { return c.active ? '1' : '0'; }).join('');
    if (hudCache.cpState !== cpState) {
      hudCache.cpState = cpState;
      document.querySelectorAll('#prog-marks .prog-mark[data-cp]').forEach(function (el) {
        const i = parseInt(el.getAttribute('data-cp'), 10);
        el.classList.toggle('active', !!(snap.checkpoints[i] && snap.checkpoints[i].active));
      });
    }
    // wind indicator
    const wb = $('windbox');
    if (snap.wind) {
      wb.hidden = false;
      wb.classList.toggle('warn', snap.wind.phase === 'warn');
      wb.classList.toggle('active', snap.wind.phase === 'active');
      wb.classList.toggle('sand', !!snap.wind.color && snap.wind.color !== '#ffffff');
      setText('wind-label', snap.wind.phase === 'warn' ? (snap.wind.label || '강풍') + ' 예보!' : (snap.wind.label || '강풍') + '!');
      const arrow = $('wind-arrow');
      if (hudCache.windDir !== snap.wind.dir) {
        hudCache.windDir = snap.wind.dir;
        arrow.style.transform = snap.wind.dir > 0 ? 'scaleX(1)' : 'scaleX(-1)';
      }
    } else {
      if (hudCache.windHidden !== true) {
        hudCache.windHidden = true;
        wb.hidden = true;
      }
    }
    if (snap.wind) hudCache.windHidden = false;
  }

  /* =========================================================
     toast / tip
     ========================================================= */
  function showToast(text, kind) {
    const el = $('toast');
    el.textContent = text;
    el.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast'; }, 2200);
  }
  function showTip(text) {
    const el = $('tip');
    el.textContent = text;
    el.hidden = false;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(tipTimer);
    tipTimer = setTimeout(function () { el.hidden = true; }, 5200);
  }

  /* =========================================================
     result overlay
     ========================================================= */
  const RESULT_ACTIONS = { clear: 'clear', fail: 'fail', pause: 'pause' };

  function showResult(result) {
    resultShown = true;
    const isClear = result.kind === 'clear';
    const overlay = $('result');
    overlay.hidden = false;
    overlay.classList.toggle('fail', !isClear);
    const isFinal = isClear && result.stageIdx === STAGES.length - 1;
    $('result-kicker').textContent = isClear ? (isFinal ? 'ALL TOWERS CLEARED · WORLD COMPLETE' : 'TOWER CLEARED') : 'OUT OF HEARTS';
    $('result-title').textContent = isClear ? result.stageName + ' 정상 정복!' : '하트를 모두 잃었어요';
    $('result-sub').textContent = isClear
      ? result.stageCity + ' · ' + result.heightM + 'm — ' + (isFinal ? '세계의 모든 타워를 정복했습니다!' : '세계의 타워를 하나 정복했습니다!')
      : '도달 고도 ' + result.maxAltM + 'm / ' + result.heightM + 'm — 다시 도전해 보세요!';

    const starsEl = $('result-stars');
    if (isClear) {
      let s = '';
      for (let i = 0; i < 3; i++) s += '<span class="rstar ' + (i < result.stars ? 'on' : 'off') + '">★</span>';
      starsEl.innerHTML = s;
      starsEl.hidden = false;
    } else {
      starsEl.hidden = true;
    }

    const prev = save.best[result.stageId];
    let newBest = false, newStars = false;
    if (isClear) {
      if (!prev || !prev.cleared || result.time < prev.time) newBest = true;
      if (!prev || result.stars > (prev.stars || 0)) newStars = true;
      save.best[result.stageId] = {
        cleared: true,
        time: (prev && prev.cleared && prev.time < result.time) ? prev.time : result.time,
        coins: Math.max(result.coins, (prev && prev.coins) || 0),
        totalCoins: result.totalCoins,
        stars: Math.max(result.stars, (prev && prev.stars) || 0),
        clears: ((prev && prev.clears) || 0) + 1
      };
      if (result.stageIdx + 1 < STAGES.length && save.unlocked < result.stageIdx + 2) {
        save.unlocked = result.stageIdx + 2;
      }
      persist();
      window.dispatchEvent(new CustomEvent('tower-save-updated'));
    }

    const stats = $('result-stats');
    if (isClear) {
      stats.innerHTML =
        row('클리어 타임', fmtTime(result.time) + (newBest ? ' <span class="badge">NEW BEST!</span>' : ''))
        + row('코인', '★ ' + result.coins + ' / ' + result.totalCoins)
        + row('남은 하트', '♥ ' + result.hearts + ' / ' + result.maxHearts)
        + row('별점', '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars) + (newStars ? ' <span class="badge gold">신기록</span>' : ''))
        + row('기록 기준', '2★ 코인 60% · 3★ 코인 80% + ' + fmtTime(result.star3Time) + ' 이내')
        + row('낙하 · 피격', result.falls + '회 · ' + result.hits + '회');
      if (isFinal) {
        stats.innerHTML += row('세계 완주', '★ ' + STAGES.length + ' / ' + STAGES.length + ' 타워 · ' + totalStars() + ' / ' + (STAGES.length * 3) + '★');
      }
    } else {
      stats.innerHTML =
        row('도달 고도', result.maxAltM + 'm / ' + result.heightM + 'm')
        + row('진행 시간', fmtTime(result.time))
        + row('모은 코인', '★ ' + result.coins + ' / ' + result.totalCoins)
        + row('낙하 · 피격', result.falls + '회 · ' + result.hits + '회');
    }

    const actions = $('result-actions');
    actions.innerHTML = '';
    function addBtn(label, cls, fn) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ' + cls;
      b.textContent = label;
      b.addEventListener('click', function () { Audio.unlock(); Audio.play('click'); fn(); });
      actions.appendChild(b);
      return b;
    }
    if (isClear && result.stageIdx + 1 < STAGES.length) {
      const next = addBtn('다음 타워 ▶', 'primary', function () { startStage(result.stageIdx + 1); });
      next.id = 'btn-next-stage';
    }
    const again = addBtn(isClear ? '다시 오르기' : '다시 도전', isClear ? '' : 'primary', function () { startStage(result.stageIdx); });
    again.id = 'btn-retry-stage';
    const toList = addBtn('타워 선택', '', function () { quitToStages(); });
    toList.id = 'btn-result-stages';
    if (isClear && result.stageIdx === STAGES.length - 1) {
      const sub = document.createElement('p');
      sub.className = 'all-clear-note';
      sub.textContent = '★ 세계의 모든 타워를 정복했습니다! ★ · ★ ' + totalStars() + ' / ' + (STAGES.length * 3) + '★';
      actions.appendChild(sub);
    }
    // first button focus for keyboard users
    const first = actions.querySelector('button');
    if (first) first.focus();
  }
  function row(k, v) {
    return '<div class="stat-row"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>';
  }

  function quitToStages() {
    $('result').hidden = true;
    $('paused').hidden = true;
    Game.stop();
    showScreen('s-stages');
  }

  /* =========================================================
     pause
     ========================================================= */
  function togglePause(force) {
    if (screen !== 's-game' || !Game.isActive()) return;
    if (Game.isOver() || Game.isCleared()) return;
    const next = (force !== undefined) ? force : !Game.isPaused();
    Game.setPaused(next);
    $('paused').hidden = !next;
    if (next) Audio.play('click');
  }

  /* =========================================================
     audio / mute
     ========================================================= */
  function applyMute() {
    Audio.setMuted(save.muted);
    document.querySelectorAll('.sound-toggle').forEach(function (b) {
      b.classList.toggle('muted', save.muted);
      b.textContent = '♪';
      b.setAttribute('aria-label', save.muted ? '소리 켜기' : '소리 끄기');
      b.setAttribute('aria-pressed', save.muted ? 'false' : 'true');
    });
  }
  function toggleMute() {
    save.muted = !save.muted;
    persist();
    applyMute();
    if (!save.muted) { Audio.unlock(); Audio.play('click'); }
  }

  /* =========================================================
     input — keyboard
     ========================================================= */
  const KEY_ACTIONS = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'jump', KeyW: 'jump', ArrowUp: 'jump', KeyZ: 'jump',
    ShiftLeft: 'dash', ShiftRight: 'dash', KeyX: 'dash'
  };

  function onKeyDown(e) {
    const code = e.code || '';
    if (screen === 's-game') {
      if (code === 'Escape' || code === 'KeyP') {
        e.preventDefault();
        if (!$('result').hidden) return;
        togglePause();
        return;
      }
      if (code === 'KeyM') { e.preventDefault(); toggleMute(); return; }
      const act = KEY_ACTIONS[code];
      if (act) {
        if (Game.isPaused() || Game.isOver() || Game.isCleared() || resultShown) return;
        e.preventDefault();
        Audio.unlock();
        if (!e.repeat || act === 'left' || act === 'right') Game.keyDown(act);
        return;
      }
      if (code === 'Enter' && resultShown) {
        const b = $('result-actions').querySelector('button');
        if (b) { e.preventDefault(); b.click(); }
      }
      return;
    }
    if (screen === 's-help' && (code === 'Escape')) { closeHelp(); return; }
    if (code === 'KeyM') { toggleMute(); }
  }
  function onKeyUp(e) {
    const code = e.code || '';
    const act = KEY_ACTIONS[code];
    if (act) Game.keyUp(act);
  }
  function onBlur() {
    Game.releaseAll();
    if (screen === 's-game' && Game.isActive() && !Game.isPaused() && !Game.isOver() && !Game.isCleared()) togglePause(true);
  }

  /* =========================================================
     input — touch buttons
     ========================================================= */
  function bindHold(el, action) {
    if (!el) return;
    const down = function (e) {
      e.preventDefault();
      Audio.unlock();
      document.body.classList.add('touch-mode');
      Game.keyDown(action);
      if (el.setPointerCapture && e.pointerId !== undefined) {
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
      }
      el.classList.add('pressed');
    };
    const up = function (e) {
      if (e) e.preventDefault();
      Game.keyUp(action);
      el.classList.remove('pressed');
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  /* =========================================================
     wiring
     ========================================================= */
  function openHelp() { showScreen('s-help'); }
  function closeHelp() { showScreen($('s-title').dataset.prev === 'stages' && false ? 's-stages' : 's-title'); }

  function wire() {
    // title
    $('btn-play').addEventListener('click', function () { Audio.unlock(); Audio.play('start'); showScreen('s-stages'); });
    $('btn-help').addEventListener('click', function () { Audio.unlock(); Audio.play('click'); openHelp(); });
    $('btn-help-close').addEventListener('click', function () { Audio.play('click'); closeHelp(); });
    $('btn-stages-back').addEventListener('click', function () { Audio.play('click'); showScreen('s-title'); });
    document.querySelectorAll('.sound-toggle').forEach(function (b) {
      b.addEventListener('click', function () { toggleMute(); });
    });
    $('btn-pause').addEventListener('click', function () { togglePause(); });
    $('btn-resume').addEventListener('click', function () { togglePause(false); });
    $('btn-restart').addEventListener('click', function () { Audio.play('click'); startStage(currentStageIdx); });
    $('btn-quit').addEventListener('click', function () { Audio.play('click'); quitToStages(); });

    bindHold($('tbtn-left'), 'left');
    bindHold($('tbtn-right'), 'right');
    bindHold($('tbtn-jump'), 'jump');
    bindHold($('tbtn-dash'), 'dash');

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && screen === 's-game' && Game.isActive() && !Game.isPaused() && !Game.isOver() && !Game.isCleared()) togglePause(true);
    });
    window.addEventListener('touchstart', function () {
      document.body.classList.add('touch-mode');
    }, { passive: true });
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      document.body.classList.add('touch-mode');
    }
  }

  /* =========================================================
     animation loops (title scene + stage thumbs)
     ========================================================= */
  function startTitleLoop() {
    const cv = $('title-canvas');
    const tctx = cv.getContext('2d');
    tctx.imageSmoothingEnabled = false;
    let last = 0;
    function tick(ts) {
      requestAnimationFrame(tick);
      if (screen !== 's-title') return;
      if (ts - last < 40) return;
      last = ts;
      TArt.drawTitleScene(tctx, ts / 1000);
    }
    requestAnimationFrame(tick);
  }
  function startThumbLoop() {
    setInterval(function () { drawStageThumbs(false); }, 130);
  }

  /* =========================================================
     init
     ========================================================= */
  function init() {
    wire();
    applyMute();
    refreshTitle();
    const gameCanvas = $('game');
    Game.init(gameCanvas, {
      onHud: updateHud,
      onTip: function (text) { showTip(text); },
      onCheckpoint: function (cp) { showToast('체크포인트! ' + cp.name, 'checkpoint'); },
      onCoin: function () {},
      onClear: function (result) { showResult(result); },
      onFail: function (result) { showResult(result); },
      onStageStart: onStageStart
    });
    startTitleLoop();
    startThumbLoop();
    showScreen('s-title');
  }

  TOWER.UI = {
    init: init,
    screen: function () { return screen; },
    save: function () { return save; },
    resetSave: function () { save = defaultSave(); persist(); refreshTitle(); if (screen === 's-stages') renderStageList(); },
    startStage: startStage,
    showScreen: showScreen,
    togglePause: togglePause,
    toggleMute: toggleMute,
    lastSnap: function () { return lastSnap; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
