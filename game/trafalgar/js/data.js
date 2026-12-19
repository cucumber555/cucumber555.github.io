/* =========================================================
   TRAFALGAR 1805 — game data: saves, ships, upgrades, stages
   ========================================================= */
(function () {
  'use strict';
  const TG = window.TG = window.TG || {};

  /* ---------------- save data (localStorage) ---------------- */
  TG.Save = (function () {
    const KEY = 'trafalgar_8bit_v1';
    let data = null;

    function fresh() {
      return {
        version: 1,
        gold: 0,
        upgrades: { hull: 0, cannon: 0, reload: 0, sail: 0 },
        cleared: [false, false, false, false],
        maxUnlocked: 0,
        muted: false,
        tutorialSeen: false,
        stats: { kills: 0, captures: 0, tbreaks: 0, runs: 0 }
      };
    }

    function merge(raw) {
      const r = fresh();
      if (!raw || typeof raw !== 'object') return r;
      r.gold = Math.max(0, Math.floor(Number(raw.gold) || 0));
      if (raw.upgrades && typeof raw.upgrades === 'object') {
        for (const k in r.upgrades) r.upgrades[k] = TG.clamp(Math.floor(Number(raw.upgrades[k]) || 0), 0, 4);
      }
      if (Array.isArray(raw.cleared)) {
        for (let i = 0; i < 4; i++) r.cleared[i] = !!raw.cleared[i];
      }
      r.maxUnlocked = TG.clamp(Math.floor(Number(raw.maxUnlocked) || 0), 0, 3);
      r.muted = !!raw.muted;
      r.tutorialSeen = !!raw.tutorialSeen;
      if (raw.stats && typeof raw.stats === 'object') {
        r.stats.kills = Math.max(0, Math.floor(Number(raw.stats.kills) || 0));
        r.stats.captures = Math.max(0, Math.floor(Number(raw.stats.captures) || 0));
        r.stats.tbreaks = Math.max(0, Math.floor(Number(raw.stats.tbreaks) || 0));
        r.stats.runs = Math.max(0, Math.floor(Number(raw.stats.runs) || 0));
      }
      return r;
    }

    function load() {
      if (data) return data;
      try {
        const raw = localStorage.getItem(KEY);
        data = raw ? merge(JSON.parse(raw)) : fresh();
      } catch (e) {
        data = fresh();
      }
      return data;
    }

    function write() {
      if (!data) return;
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ }
    }

    function reset() {
      data = fresh();
      write();
      return data;
    }

    function hasProgress(d) {
      d = d || load();
      return d.gold > 0 || d.maxUnlocked > 0 || d.cleared.some(Boolean) ||
        Object.keys(d.upgrades).some(function (k) { return d.upgrades[k] > 0; });
    }

    return {
      load: load, write: write, reset: reset, hasProgress: hasProgress,
      get data() { return load(); }
    };
  })();

  /* ---------------- upgrades (port refit) ---------------- */
  TG.UPGRADES = [
    {
      key: 'hull', name: '선체 장갑', tag: 'HULL', max: 4,
      desc: '최대 내구도 +25 · 받는 피해 -6%',
      costs: [140, 240, 380, 560]
    },
    {
      key: 'cannon', name: '대포 화력', tag: 'GUNS', max: 4,
      desc: '포탄 피해 +3 (모든 탄종)',
      costs: [160, 270, 420, 620]
    },
    {
      key: 'reload', name: '장전 속도', tag: 'RELOAD', max: 4,
      desc: '재장전 시간 -10%',
      costs: [150, 250, 400, 580]
    },
    {
      key: 'sail', name: '돛 기동성', tag: 'SAIL', max: 4,
      desc: '선속·선회력 +8%',
      costs: [130, 220, 350, 520]
    }
  ];

  TG.getPlayerStats = function (save) {
    const up = (save && save.upgrades) || { hull: 0, cannon: 0, reload: 0, sail: 0 };
    return {
      maxHp: 100 + 25 * up.hull,
      armor: 0.06 * up.hull,
      dmg: 12 + 3 * up.cannon,
      reload: 3.4 * (1 - 0.10 * up.reload),
      speed: 62 * (1 + 0.08 * up.sail),
      turn: 1.55 * (1 + 0.08 * up.sail),
      up: up
    };
  };

  /* ---------------- ship definitions ---------------- */
  TG.SHIP_TYPES = {
    sloop: {
      name: '프랑스 슬루프', sprite: 'sloop', beam: 15, length: 28, hitR: 7.5,
      hp: 36, speed: 56, turn: 1.8, reload: 5.0, dmg: 4, guns: 2, range: 185, ballSpeed: 190,
      armor: 0, gold: 30, ai: 'warship'
    },
    frigate: {
      name: '적 프리깃', sprite: 'frigate', beam: 19, length: 42, hitR: 10.5,
      hp: 72, speed: 50, turn: 1.35, reload: 4.7, dmg: 6, guns: 3, range: 205, ballSpeed: 200,
      armor: 0.05, gold: 50, ai: 'warship'
    },
    manowar: {
      name: '연합 전열함', sprite: 'manowar', beam: 25, length: 52, hitR: 13,
      hp: 115, speed: 42, turn: 1.1, reload: 5.0, dmg: 8, guns: 4, range: 220, ballSpeed: 200,
      armor: 0.1, gold: 70, ai: 'warship'
    },
    supply: {
      name: '보급선', sprite: 'supply', beam: 17, length: 36, hitR: 9.5,
      hp: 85, speed: 36, turn: 0.95, reload: 999, dmg: 0, guns: 0, range: 0, ballSpeed: 0,
      armor: 0, gold: 30, captureGold: 90, ai: 'supply'
    },
    fireship: {
      name: '화선', sprite: 'fireship', beam: 13, length: 24, hitR: 6.5,
      hp: 24, speed: 76, turn: 2.5, reload: 999, dmg: 0, guns: 0, range: 0, ballSpeed: 0,
      armor: 0, gold: 20, ai: 'fireship'
    },
    fort: {
      name: '해안 포대', sprite: 'fort', beam: 32, length: 36, hitR: 16,
      hp: 160, speed: 0, turn: 0, reload: 3.5, dmg: 7, guns: 3, range: 255, ballSpeed: 185,
      armor: 0.15, gold: 110, ai: 'fort'
    },
    bucentaure: {
      name: '부상당트', sprite: 'bucentaure', beam: 27, length: 56, hitR: 14,
      hp: 340, speed: 36, turn: 0.95, reload: 4.3, dmg: 8, guns: 5, range: 230, ballSpeed: 205,
      armor: 0.1, gold: 250, ai: 'warship', boss: true
    },
    trinidad: {
      name: '산티시마 트리니다드', sprite: 'trinidad', beam: 31, length: 66, hitR: 17,
      hp: 520, speed: 31, turn: 0.8, reload: 3.9, dmg: 9, guns: 6, range: 240, ballSpeed: 200,
      armor: 0.12, gold: 350, ai: 'warship', boss: true
    },
    player: {
      name: 'HMS 빅토리', sprite: 'player', beam: 21, length: 44, hitR: 11,
      hp: 100, speed: 62, turn: 1.55, reload: 3.4, dmg: 12, guns: 3, range: 225, ballSpeed: 215,
      armor: 0, gold: 0, ai: 'player'
    },
    ally: {
      name: '영국 프리깃', sprite: 'ally', beam: 19, length: 40, hitR: 10,
      hp: 130, speed: 60, turn: 1.45, reload: 4.2, dmg: 7, guns: 2, range: 205, ballSpeed: 205,
      armor: 0.2, gold: 0, ai: 'ally'
    }
  };

  /* ---------------- stages ---------------- */
  const STAGES = [
    {
      id: 1, chapter: '제1해역', name: '지브롤터 해협 초계전', place: '지브롤터 해협 · 1798년',
      brief: [
        '지중해의 관문 지브롤터 해협. 프랑스 소형 함대가 초계선을 위협하고 있다.',
        '슬루프와 프리깃을 격침해 해협의 제해권을 지켜라!'
      ],
      objectiveHint: '적 함선을 모두 격침하라',
      tip: 'W/S로 돛을 펼치고 접으며, A/D로 조타하라. 적을 현측(옆면)에 두고 Q/E 포격! 바람을 등지면 배가 더 빨라진다.',
      world: { w: 1080, h: 680 },
      sea: { key: 'gibraltar', base: '#10328a', deep: '#0a2268', light: '#1a49b4', wave: '#8fd0ff' },
      wind: { angle: 2.2, range: 0.5, drift: 0.055 },
      islands: [
        { x: 190, y: 220, rx: 105, ry: 78, seed: 11 },
        { x: 890, y: 200, rx: 115, ry: 85, seed: 23 },
        { x: 790, y: 560, rx: 58, ry: 44, seed: 31 }
      ],
      player: { x: 540, y: 545, angle: 0 },
      ships: [
        { type: 'sloop', x: 380, y: 300, angle: 0.4, flag: 'fr' },
        { type: 'sloop', x: 700, y: 280, angle: -0.5, flag: 'fr' },
        { type: 'frigate', x: 250, y: 170, angle: 0.5, flag: 'fr' },
        { type: 'frigate', x: 830, y: 160, angle: -0.4, flag: 'fr' }
      ],
      bonus: 120,
      tutorial: true
    },
    {
      id: 2, chapter: '제2해역', name: '대서양 보급선 호송·나포전', place: '대서양 · 1805년',
      brief: [
        '나폴레옹 함대의 보급선 3척이 호위 프리깃의 엄호 속에 대서양을 항해 중이다.',
        '보급선 선체를 약화(50% 이하)시킨 뒤 가까이 접현해 나포하라. 나포하면 많은 금화를 얻는다!'
      ],
      objectiveHint: '호위함 격파 · 보급선 3척 나포(또는 격침)',
      tip: '보급선은 도망친다. 사슬탄(2번)으로 돛을 묶으면 나포가 쉬워진다. 보급선을 격침하면 금화가 적다.',
      world: { w: 1200, h: 720 },
      sea: { key: 'atlantic', base: '#0c3b66', deep: '#072a4c', light: '#155688', wave: '#9fe0e8' },
      wind: { angle: 0.55, range: 0.55, drift: 0.07 },
      islands: [
        { x: 180, y: 210, rx: 90, ry: 68, seed: 51 },
        { x: 1010, y: 500, rx: 100, ry: 74, seed: 57 }
      ],
      player: { x: 600, y: 570, angle: 0 },
      ships: [
        { type: 'frigate', x: 320, y: 400, angle: 0.3, flag: 'fr' },
        { type: 'frigate', x: 880, y: 390, angle: -0.3, flag: 'fr' },
        { type: 'sloop', x: 600, y: 300, angle: 0, flag: 'fr' },
        { type: 'supply', x: 400, y: 250, angle: 0, flag: 'neutral' },
        { type: 'supply', x: 620, y: 180, angle: 0, flag: 'neutral' },
        { type: 'supply', x: 840, y: 260, angle: 0, flag: 'neutral' }
      ],
      bonus: 160
    },
    {
      id: 3, chapter: '제3해역', name: '카디스 항구 봉쇄전', place: '스페인 카디스 항 · 1805년',
      brief: [
        '프랑스·스페인 연합함대의 본거지 카디스. 항구를 지키는 해안 포대 2기가 포문을 열었다.',
        '화약과 불을 싣고 돌진하는 화선을 조심하라. 포대와 적 함대를 모두 격파하라!'
      ],
      objectiveHint: '해안 포대 2기 파괴 · 적 함선 전멸',
      tip: '화선은 가까이 오면 폭발한다. 멀리서 포격으로 격추하라. 해안 포대는 움직이지 않으니 측면에서 공략하라.',
      world: { w: 1200, h: 760 },
      sea: { key: 'cadiz', base: '#1b2f7a', deep: '#121f5a', light: '#2b47a8', wave: '#f0b878' },
      wind: { angle: 2.05, range: 0.5, drift: 0.05 },
      islands: [
        { x: 600, y: -70, rx: 640, ry: 190, seed: 5, city: true },
        { x: 150, y: 490, rx: 80, ry: 62, seed: 41 },
        { x: 1050, y: 480, rx: 86, ry: 66, seed: 47 }
      ],
      player: { x: 600, y: 655, angle: 0 },
      ships: [
        { type: 'fort', x: 340, y: 170, angle: 0, flag: 'es' },
        { type: 'fort', x: 860, y: 170, angle: 0, flag: 'es' },
        { type: 'frigate', x: 360, y: 360, angle: 0.7, flag: 'fr' },
        { type: 'frigate', x: 840, y: 350, angle: -0.7, flag: 'es' },
        { type: 'manowar', x: 600, y: 300, angle: 0, flag: 'fr' },
        { type: 'fireship', x: 480, y: 230, angle: 2.6, flag: 'fr' },
        { type: 'fireship', x: 720, y: 230, angle: -2.6, flag: 'fr' },
        { type: 'fireship', x: 600, y: 205, angle: 3.1, flag: 'fr' }
      ],
      bonus: 220
    },
    {
      id: 4, chapter: '제4해역', name: '트라팔가 해전', place: '케이프 트라팔가 앞바다 · 1805년 10월 21일',
      brief: [
        '넬슨 제독의 영국 함대가 프랑스·스페인 연합함대의 일렬 횡대를 향해 돌진한다.',
        '적 함선 열을 똑바로 가로질러 종대를 꽂아라 — "T자 돌파"에 성공하면 사기가 치솟아 화력이 1.5배가 된다!',
        '적 기함 부상당트와 거대함 산티시마 트리니다드를 격침하라!'
      ],
      objectiveHint: '연합함대 격파 · 기함 부상당트 & 산티시마 트리니다드 격침',
      tip: '아군 프리깃이 뒤를 따른다. 적 횡대를 직각으로 가로지르면 T자 돌파! 경계가 허술한 적을 노려라.',
      world: { w: 1360, h: 820 },
      sea: { key: 'trafalgar', base: '#0b2a7e', deep: '#071c5c', light: '#1841a8', wave: '#ffd27a' },
      wind: { angle: 0.5, range: 0.35, drift: 0.045 },
      islands: [
        { x: 120, y: 650, rx: 70, ry: 55, seed: 61 },
        { x: 1250, y: 635, rx: 78, ry: 60, seed: 67 }
      ],
      player: { x: 660, y: 730, angle: 0 },
      allies: [
        { x: 612, y: 775, angle: 0 },
        { x: 712, y: 790, angle: 0 }
      ],
      line: { ax: 190, ay: 250, bx: 1170, by: 300 },
      lineShips: [
        { t: 0.055, type: 'manowar', flag: 'es' },
        { t: 0.265, type: 'frigate', flag: 'fr' },
        { t: 0.50, type: 'bucentaure', flag: 'fr' },
        { t: 0.735, type: 'manowar', flag: 'es' },
        { t: 0.945, type: 'frigate', flag: 'fr' }
      ],
      bossSpawn: { type: 'trinidad', x: 1215, y: 120, flag: 'es' },
      bossAfter: 'bucentaure',
      bonus: 500,
      totalEnemies: 6
    }
  ];

  TG.STAGES = STAGES;

  TG.linePoint = function (line, t) {
    return {
      x: line.ax + (line.bx - line.ax) * t,
      y: line.ay + (line.by - line.ay) * t
    };
  };

  TG.lineSpawn = function (line, item) {
    const p = TG.linePoint(line, item.t);
    const dx = line.bx - line.ax, dy = line.by - line.ay;
    return {
      type: item.type, x: p.x, y: p.y,
      angle: Math.atan2(dx, -dy), flag: item.flag, lineShip: true
    };
  };

  TG.stageShips = function (stage) {
    const list = (stage.ships || []).slice();
    if (stage.lineShips && stage.line) {
      for (let i = 0; i < stage.lineShips.length; i++) {
        const it = stage.lineShips[i];
        const sp = TG.lineSpawn(stage.line, it);
        sp.lineIndex = i;
        list.push(sp);
      }
    }
    return list;
  };

})();
