/* =========================================================
   HERCULES · 12 LABORS — screens, HUD, glue
   ========================================================= */
(function () {
  'use strict';
  const HC = (window.HC = window.HC || {});
  const G = (HC.G = HC.G || {});
  const A = (HC.Audio = HC.Audio || {});
  const UI = (HC.UI = HC.UI || {});

  const $ = (id) => document.getElementById(id);
  const LS = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) { /* ignore */ } }
  };
  const els = {};
  let currentScreen = 's-title';
  let story = null;
  let bannerTimer = null;
  let toastTimer = null;

  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    currentScreen = id;
  }
  UI.screen = () => currentScreen;

  function url(packed) {
    if (!packed) return '';
    try { return G.img(packed).toDataURL(); } catch (e) { return ''; }
  }

  /* =========================================================
     boot
     ========================================================= */
  UI.init = function () {
    ['s-title', 's-map', 's-story', 's-game', 's-modal',
      'hearts', 'hud-no', 'hud-name', 'hud-tool', 'objective',
      'bossbar', 'bossname', 'bosshp', 'banner', 'banner-no', 'banner-name',
      'toast', 'paused', 'map-nodes', 'map-path', 'mapstat', 'free-mode',
      'story-face', 'story-who', 'story-text', 'story-title', 'story-no',
      'modal-title', 'modal-sub', 'modal-body', 'modal-actions', 'modal-art',
      'fig-hero', 'fig-lion', 'fig-cerb'
    ].forEach((id) => { els[id] = $(id); });

    A.loadPref();
    G.buildAssets();
    G.mount();
    G.installInput();

    G.touchLock = () => currentScreen === 's-game';
    G.onEscape = () => {
      if (currentScreen !== 's-game' || G.state !== 'play') return;
      if (G.paused) {
        G.paused = false;
        els.paused.hidden = true;
        A.resumeMusic();
        return;
      }
      if (G.player && G.player.hp <= 0) return;
      G.paused = true;
      els.paused.hidden = false;
      A.pauseMusic();
    };
    /* keyboard shortcuts for the non-game screens */
    window.addEventListener('keydown', (e) => {
      if (currentScreen === 's-story' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        storyNext();
      } else if (currentScreen === 's-title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        $('btn-continue').click();
      }
    });

    /* first gesture unlocks audio */
    const unlock = () => {
      A.init();
      if (!A.muted) A.music(G.state === 'play' ? 'stage' : 'title');
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      syncSound();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    wire();

    els['fig-hero'].src = url(G.spr.hero.idle0_lion || G.spr.hero.idle0);
    els['fig-lion'].src = url(G.spr.mon.lion[0]);
    els['fig-cerb'].src = url(G.spr.mon.cerberus[2]);

    buildMap();
    updateContinue();
    show('s-title');
    G.state = 'title';
    G.start();
    syncSound();
    A.music('title');
  };

  function syncSound() {
    const on = !A.muted;
    ['btn-sound', 'btn-map-sound', 'btn-gamesound'].forEach((id) => {
      const b = $(id);
      if (!b) return;
      b.classList.toggle('off', !on);
      b.textContent = on ? '♪' : '×';
      b.setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기');
    });
  }

  /* =========================================================
     wiring
     ========================================================= */
  function wire() {
    const start = (stage) => {
      A.init();
      if (!A.muted) A.music('map');
      showStory(stage);
    };

    $('btn-continue').addEventListener('click', () => {
      A.sfx('select');
      const next = nextStage();
      start(next == null ? 1 : next);
    });
    $('btn-map').addEventListener('click', () => { A.sfx('select'); UI.showMap(); });
    $('btn-help').addEventListener('click', () => { A.sfx('select'); showHelp(); });
    $('btn-map-back').addEventListener('click', () => { A.sfx('select'); UI.showTitle(); });
    $('btn-story-next').addEventListener('click', () => { A.sfx('select'); storyNext(); });
    $('btn-story-skip').addEventListener('click', () => { A.sfx('select'); startStage(); });
    $('btn-pause').addEventListener('click', () => {
      if (G.paused) return;
      G.paused = true;
      els.paused.hidden = false;
      A.pauseMusic();
    });
    $('btn-resume').addEventListener('click', () => {
      G.paused = false;
      els.paused.hidden = true;
      A.resumeMusic();
    });
    $('btn-quit').addEventListener('click', () => {
      G.paused = false;
      els.paused.hidden = true;
      UI.showMap();
    });
    ['btn-sound', 'btn-map-sound', 'btn-gamesound'].forEach((id) => {
      const b = $(id);
      b.addEventListener('click', () => {
        A.init();
        A.toggle();
        if (!A.muted) A.resumeMusic();
        syncSound();
      });
    });
    $('free-mode').addEventListener('change', () => {
      A.sfx('select');
      buildMap();
    });
  }

  function nextStage() {
    for (let i = 1; i <= 12; i++) {
      if (!LS.get('hercules_cleared_' + i)) return i;
    }
    return null;
  }
  function updateContinue() {
    const n = nextStage();
    const btn = $('btn-continue');
    if (!n) {
      btn.textContent = '처음부터';
    } else {
      btn.textContent = n === 1 ? '모험 시작' : n + '과업 이어서';
    }
  }

  /* =========================================================
     title / map
     ========================================================= */
  UI.showTitle = function () {
    G.state = 'title';
    G.stage = null;
    updateContinue();
    show('s-title');
    A.music('title');
  };

  function isCleared(i) { return !!LS.get('hercules_cleared_' + i); }
  function unlocked(i) {
    if (i === 1) return true;
    if ($('free-mode') && $('free-mode').checked) return true;
    return isCleared(i - 1);
  }

  UI.showMap = function () {
    G.state = 'map';
    G.stage = null;
    G.player = null;
    buildMap();
    show('s-map');
    A.music('map');
  };

  function buildMap() {
    const wrap = els['map-nodes'];
    if (!wrap) return;
    wrap.innerHTML = '';
    const pts = HC.MAP_POS || [];
    const stages = HC.STAGES || [];
    let clearedCount = 0;
    let d = '';
    stages.forEach((st, i) => {
      const pos = pts[i] || { x: 10 + i * 7, y: 60 };
      if (i === 0) d += 'M ' + pos.x * 10 + ' ' + pos.y * 4.6;
      else d += ' L ' + pos.x * 10 + ' ' + pos.y * 4.6;
      const open = unlocked(st.id);
      const done = isCleared(st.id);
      if (done) clearedCount++;
      const b = document.createElement('button');
      b.className = 'node' + (open ? '' : ' locked') + (done ? ' cleared' : '') + (open && !done ? ' next' : '');
      b.style.left = pos.x + '%';
      b.style.top = pos.y + '%';
      b.innerHTML = '<span class="dot">' + (open ? st.id : '🔒') + '</span><span class="nm">' + st.name + '</span>';
      b.title = open ? st.sub + ' — ' + st.name : '이전 과업을 완료하면 열립니다';
      b.addEventListener('click', () => {
        if (!open) {
          A.sfx('block');
          mapStat('아직 잠겨 있습니다 — ' + (st.id - 1) + '과업을 먼저 완료하세요');
          return;
        }
        A.sfx('select');
        showStory(st.id);
      });
      wrap.appendChild(b);
    });
    els['map-path'].setAttribute('d', d);
    /* decorative islands */
    const land = $('map-land');
    if (land) {
      let g = '';
      stages.forEach((st, i) => {
        const pos = pts[i] || { x: 10 + i * 7, y: 60 };
        const cx = pos.x * 10, cy = pos.y * 4.6;
        const rx = 46 + (i % 3) * 8, ry = 26 + (i % 2) * 6;
        g += '<ellipse cx="' + cx + '" cy="' + (cy + 14) + '" rx="' + rx + '" ry="' + ry + '"/>';
      });
      land.innerHTML = g;
    }
    const stat = $('mapstat');
    if (stat) stat.textContent = 'CLEARED ' + clearedCount + ' / 12';
  }

  function mapStat(msg) {
    const s = $('mapstat');
    if (!s) return;
    s.textContent = msg;
    clearTimeout(s._t);
    s._t = setTimeout(() => buildMap(), 2200);
  }

  /* =========================================================
     cutscene
     ========================================================= */
  UI.showStory = function (id) {
    showStory(id);
  };

  function showStory(id) {
    const def = HC.STAGES[id - 1];
    if (!def) return;
    story = { id, idx: 0, lines: def.intro || [], typing: null, full: '' };
    show('s-story');
    els['story-no'].textContent = id + '과업 · ' + def.sub;
    els['story-title'].textContent = def.name;
    storyRender();
    A.music('map');
  }

  function storyRender() {
    if (!story) return;
    const line = story.lines[story.idx];
    if (!line) { startStage(); return; }
    els['story-who'].textContent = line.who;
    els['story-face'].src = url(G.world.faces[line.face] || G.world.faces.narrator);
    els['story-text'].textContent = '';
    story.full = line.text;
    let i = 0;
    clearInterval(story.typing);
    story.typing = setInterval(() => {
      i += 1;
      els['story-text'].textContent = story.full.slice(0, i);
      if (i >= story.full.length) clearInterval(story.typing);
    }, 26);
    const b = $('btn-story-next');
    b.textContent = story.idx >= story.lines.length - 1 ? '싸운다 ▶' : '계속 ▶';
  }

  function storyNext() {
    if (!story) return;
    const line = story.lines[story.idx];
    const shown = els['story-text'].textContent || '';
    if (line && shown.length < story.full.length) {
      clearInterval(story.typing);
      els['story-text'].textContent = story.full;
      return;
    }
    story.idx++;
    if (story.idx >= story.lines.length) startStage();
    else storyRender();
  }

  function startStage() {
    if (!story) return;
    clearInterval(story.typing);
    const id = story.id;
    story = null;
    show('s-game');
    G.playStage(id);
  }

  /* =========================================================
     game HUD
     ========================================================= */
  UI.showGame = function () {
    show('s-game');
  };

  UI.hearts = function (hp, max) {
    const wrap = els.hearts;
    if (!wrap) return;
    const total = max / 2;
    let html = '';
    for (let i = 0; i < total; i++) {
      const v = hp - i * 2;
      const kind = v >= 2 ? 'heartFull' : v === 1 ? 'heartHalf' : 'heartEmpty';
      const spr = G.world && G.world.items ? G.world.items[kind] : null;
      html += '<img alt="' + (v >= 2 ? '가득' : v === 1 ? '반' : '빈') + '" src="' + url(spr) + '">';
    }
    wrap.innerHTML = html;
  };

  UI.stageInfo = function (def, S) {
    if (els['hud-no']) els['hud-no'].textContent = def.id + '과업';
    if (els['hud-name']) els['hud-name'].textContent = def.name;
    UI.objective(S);
    UI.hearts(G.player.hp, G.player.maxhp);
    UI.bossBar(null);
  };

  UI.objective = function (S) {
    if (!els.objective || !S) return;
    let t = S.def.objective || '';
    if (S.target > 1) t += '  (' + Math.min(S.progress, S.target) + '/' + S.target + ')';
    els.objective.textContent = t;
  };

  UI.progress = function (n, target) {
    if (!G.stage) return;
    G.stage.progress = n;
    UI.objective(G.stage);
  };

  UI.tool = function (name) {
    const t = {
      bow: '활', torch: '횃불', rattle: '딸랑이', reins: '고삐', none: '구르기'
    }[name] || '구르기';
    if (els['hud-tool']) els['hud-tool'].textContent = t + ' (X)';
  };

  UI.bossBar = function (boss) {
    if (!els.bossbar) return;
    if (!boss || boss.dead) {
      els.bossbar.hidden = true;
      return;
    }
    els.bossbar.hidden = false;
    els.bossname.textContent = boss.name || '보스';
    const pct = Math.max(0, Math.min(100, (boss.hp / boss.maxhp) * 100));
    els.bosshp.style.width = pct + '%';
  };

  UI.flashStageName = function (def) {
    if (!els.banner) return;
    els['banner-no'].textContent = def.id + '과업';
    els['banner-name'].textContent = def.name;
    els.banner.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => els.banner.classList.remove('show'), 2100);
    updateContinue();
  };

  UI.onFrame = function () {
    const S = G.stage;
    if (!S || G.state !== 'play') return;
    if (S.msg) {
      if (els.toast.textContent !== S.msg.text) els.toast.textContent = S.msg.text;
      els.toast.classList.add('show');
    } else {
      els.toast.classList.remove('show');
    }
    if (S.boss && !S.boss.dead) UI.bossBar(S.boss);
    if (S.target > 1) {
      const o = (S.def.objective || '') + '  (' + Math.min(S.progress, S.target) + '/' + S.target + ')';
      if (els.objective.textContent !== o) els.objective.textContent = o;
    }
  };

  UI.togglePause = function (on) {
    if (!els.paused) return;
    els.paused.hidden = !on;
  };

  /* =========================================================
     modals
     ========================================================= */
  function modal(opts) {
    els['modal-title'].textContent = opts.title || '';
    els['modal-sub'].textContent = opts.sub || '';
    els['modal-body'].innerHTML = opts.body || '';
    els['modal-art'].innerHTML = (opts.art || []).map((u) => (u ? '<img src="' + u + '" alt="">' : '')).join('');
    const actions = els['modal-actions'];
    actions.innerHTML = '';
    (opts.actions || []).forEach((a) => {
      const b = document.createElement('button');
      b.className = 'btn' + (a.primary ? ' primary' : '');
      b.textContent = a.label;
      b.addEventListener('click', () => { A.sfx('select'); a.run(); });
      actions.appendChild(b);
    });
    show('s-modal');
  }
  UI.modal = modal;

  UI.showClear = function (S, time) {
    const def = S.def;
    const best = LS.get('hercules_best_' + S.id);
    const artMon = {
      1: 'lion', 2: 'hydra', 3: 'hind', 4: 'boar', 5: 'golem', 6: 'bird',
      7: 'bull', 8: 'mare', 9: 'amazon', 10: 'geryon', 11: 'ladon', 12: 'cerberus'
    };
    const mon = artMon[S.id] || 'lion';
    const art = [url(G.spr.mon[mon] && G.spr.mon[mon][0]), url(G.spr.hero.idle0_lion)];
    const rows = [
      ['클리어 시간', time.toFixed(1) + '초'],
      ['최고 기록', (best || time.toFixed(1)) + '초'],
      ['보상', def.reward || '—']
    ].map(([k, v]) => '<div class="row"><span>' + k + '</span><span>' + v + '</span></div>').join('');
    const lore = '<div class="lore"><b>도감 · ' + def.name + '</b><br>' + (def.bestiary || '') + '</div>';
    const extra = S.id === 1 ? '<div class="lore">네메아 사자의 가죽을 뒤집어썼습니다. 이제 헤라클레스가 사자 가죽을 걸치고 싸웁니다.</div>' : '';
    modal({
      title: S.id === 12 ? '열두 과업 완료!' : '과업 완료!',
      sub: def.id + '과업 · ' + def.name,
      art,
      body: rows + lore + extra,
      actions: [
        { label: S.id === 12 ? '엔딩 보기' : '다음 과업', primary: true, run: () => { UI.showNextFrom(S.id); } },
        { label: '지도', run: () => UI.showMap() },
        { label: '다시 하기', run: () => { show('s-game'); G.retry(); } }
      ]
    });
  };

  UI.showNextFrom = function (id) {
    if (id >= 12) { UI.showEnding(); return; }
    showStory(id + 1);
  };

  UI.showDead = function () {
    const S = G.stage;
    modal({
      title: '쓰러졌다',
      sub: S ? S.def.name + ' — 다시 도전하세요' : '',
      body: '<div class="lore">과업은 아직 남아 있습니다. 몽둥이 콤보(ZZZ)와 구르기(아래+X)를 활용해 보세요.</div>',
      actions: [
        { label: '다시 도전', primary: true, run: () => { show('s-game'); G.retry(); } },
        { label: '지도로', run: () => UI.showMap() }
      ]
    });
  };

  UI.showEnding = function () {
    G.state = 'ending';
    const rows = [];
    let total = 0;
    for (let i = 1; i <= 12; i++) {
      const b = parseFloat(LS.get('hercules_best_' + i) || '0');
      if (b) total += b;
      rows.push('<div class="row"><span>' + i + '과업 · ' + HC.STAGES[i - 1].name + '</span><span>' + (b ? b.toFixed(1) + '초' : '—') + '</span></div>');
    }
    modal({
      title: '열두 과업, 모두 완수',
      sub: '헤라클레스는 신이 되었다',
      art: [url(G.spr.hero.cheer_lion), url(G.spr.mon.cerberus[2])],
      body: rows.join('') +
        '<div class="lore">에우리스테우스의 명령 열둘을 모두 마쳤다. 네메아의 사자부터 지하세계의 케르베로스까지 — 이제 그대의 이름은 별자리가 된다.<br><br>총 기록: <b>' + total.toFixed(1) + '초</b></div>',
      actions: [
        { label: '지도로', primary: true, run: () => UI.showMap() }
      ]
    });
  };

  UI.showHelp = function () { showHelp(); };
  function showHelp() {
    modal({
      title: '조작법',
      sub: '키보드와 터치 모두 지원합니다',
      body:
        '<div class="keys">' +
        '<kbd>← → / A D</kbd><span>이동</span>' +
        '<kbd>SPACE / W / ↑</kbd><span>점프 (길게 누르면 더 높이)</span>' +
        '<kbd>Z / J</kbd><span>몽둥이 공격 (연타로 3단 콤보)</span>' +
        '<kbd>X / K</kbd><span>과업별 특수기 (활·횃불·딸랑이·고삐)</span>' +
        '<kbd>↓ + X</kbd><span>구르기 회피 (무적)</span>' +
        '<kbd>ESC</kbd><span>일시정지</span>' +
        '</div>' +
        '<div class="lore">모바일에서는 화면 아래 가상 패드로 조작합니다. 왼쪽 ◀ ▶, 오른쪽 Z(공격)·X(특수)·▲(점프).</div>'
        ,
      actions: [{ label: '닫기', primary: true, run: () => { UI.showTitle(); } }]
    });
  }

  /* =========================================================
     start
     ========================================================= */
  window.addEventListener('DOMContentLoaded', () => {
    try {
      UI.init();
    } catch (err) {
      console.error(err);
      document.body.insertAdjacentHTML('beforeend',
        '<pre style="position:fixed;inset:0;background:#120d1e;color:#f6efdc;padding:16px;z-index:99;overflow:auto;font-size:12px">' +
        '게임을 시작하지 못했습니다: ' + (err && err.message ? err.message : err) + '</pre>');
    }
  });
})();
