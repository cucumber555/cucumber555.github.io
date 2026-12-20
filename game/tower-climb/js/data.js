/* =========================================================
   WORLD TOWER CLIMB — stage data (browser + Node verifier)
   4 towers · world width 480 · altitude (y) measured in px from
   the ground (y = 0) upward. Units on the HUD are converted to
   real metres with stage.heightPx -> stage.heightM.
   ========================================================= */
(function (root, factory) {
  var data = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
  root.TOWER = root.TOWER || {};
  root.TOWER.Data = data;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var WORLD_W = 480, VIEW_W = 480, VIEW_H = 270;

  function P(x, y, w, kind, extra) {
    var p = { x: x, y: y, w: w, kind: kind || 'stone' };
    if (extra) for (var k in extra) p[k] = extra[k];
    return p;
  }
  /* Moving platform: ping-pongs between (x, y) and (toX, toY) at `speed` px/s,
     resting for `dwell` seconds (default MOVER_DWELL) at each end before it
     sets off again. phase = 0..1 offset of the full round-trip cycle
     (0 = starts at "from"). */
  function M(x, y, w, kind, toX, toY, speed, phase, extra) {
    var p = P(x, y, w, kind, extra);
    p.move = { toX: toX, toY: toY, speed: speed, phase: phase || 0 };
    return p;
  }
  function C(x, y) { return { x: x, y: y }; }

  /* ---------- moving-platform maths (shared with the verifier) ----------
     pl = platform object { x, y, w, move: { toX, toY, speed, phase, dwell? } }
     where x/y is the "from" (rest) position of the left edge / top surface.
     The live game object also keeps baseX/baseY (the fixed "from" coords)
     while its x/y follow the mover, so the rest position is read from
     baseX/baseY whenever they are present. */
  var MOVER_DWELL = 0.6;                 // seconds rest at each end of the track
  function moverRestX(pl) { return pl.baseX !== undefined ? pl.baseX : pl.x; }
  function moverRestY(pl) { return pl.baseY !== undefined ? pl.baseY : pl.y; }
  function moverDwell(pl) {
    var d = pl.move.dwell;
    return (d !== undefined && d !== null) ? d : MOVER_DWELL;
  }
  function moverLength(pl) { return Math.hypot(pl.move.toX - moverRestX(pl), pl.move.toY - moverRestY(pl)); }
  /* full round trip = travel + dwell + travel + dwell */
  function moverCycleTime(pl) { return (2 * moverLength(pl)) / pl.move.speed + 2 * moverDwell(pl); }
  /* k = 0..1 path fraction (0 = from, 1 = to) */
  function moverAt(pl, k) {
    var x0 = moverRestX(pl), y0 = moverRestY(pl);
    return { x: x0 + (pl.move.toX - x0) * k, y: y0 + (pl.move.toY - y0) * k };
  }
  /* k of a mover at stage time t.
     One full round-trip cycle:
       dwell            rest at "from" (k = 0)
       travel (len/speed)  0 -> 1 at `speed` px/s
       dwell            rest at "to"   (k = 1)
       travel (len/speed)  1 -> 0 at `speed` px/s */
  function moverK(pl, t) {
    var len = moverLength(pl), speed = pl.move.speed;
    if (!(len > 0) || !(speed > 0)) return 0;
    var dwell = moverDwell(pl);
    if (!(dwell > 0)) dwell = 0;
    var travel = len / speed;
    var cyc = 2 * travel + 2 * dwell;
    var u = ((t / cyc) + (pl.move.phase || 0)) % 1;
    if (u < 0) u += 1;
    var s = u * cyc;
    if (s < dwell) return 0;
    s -= dwell;
    if (s < travel) return s / travel;
    s -= travel;
    if (s < dwell) return 1;
    s -= dwell;
    if (s < travel) return 1 - s / travel;
    return 0;
  }

  /* =========================================================
     STAGE 1 — 남산서울타워 (236m · 서울)
     ========================================================= */
  var namsan = {
    id: 'namsan', no: 1, name: '남산서울타워', en: 'NAMSAN SEOUL TOWER', city: '서울',
    heightM: 236, heightPx: 668,
    tagline: '남산 숲과 서울 야경, 케이블카를 타고 전망대까지',
    gimmicks: ['케이블카 리프트', '왕복 리프트', '입문 난이도'],
    parTime: 60, star3Time: 48,
    start: { x: 62, y: 0 },
    goal: { x: 432, y: 668 },
    wind: null, windZones: [], bolts: [],
    tips: [
      { y: 40, text: 'A / D · ◀ ▶ 로 이동, Space · 점프 버튼으로 점프! 공중에서 한 번 더 누르면 2단 점프!' },
      { y: 440, text: '공중에서 점프를 한 번 더 누르면 2단 점프! 넓은 틈을 건너보자' },
      { y: 560, text: 'Shift · X 대시로 짧게 가속할 수 있어요' }
    ],
    platforms: [
      P(50, 36, 64, 'wood'),
      P(150, 70, 56, 'wood'),
      P(244, 104, 52, 'wood'),
      M(330, 104, 46, 'cablecar', 330, 190, 11, 0),           // cable-car lift A
      P(398, 206, 54, 'stone'),
      P(312, 240, 52, 'wood'),
      P(214, 272, 56, 'wood'),
      P(120, 306, 60, 'stone'),
      P(40, 340, 56, 'stone', { cp: '남산 중턱 전망대' }),
      P(130, 378, 48, 'wood'),
      M(220, 392, 44, 'wood', 300, 392, 10, 0.25),            // moving plank
      P(380, 420, 50, 'stone'),
      P(290, 454, 48, 'wood'),
      P(170, 486, 52, 'wood'),                                 // 2단 점프 구간 (68px)
      P(70, 516, 56, 'stone', { cp: '전망대 입구' }),
      P(150, 550, 46, 'wood'),
      M(240, 550, 44, 'cablecar', 240, 630, 12, 0.3),          // cable-car lift B
      P(320, 640, 50, 'stone'),
      P(400, 668, 64, 'summit')
    ],
    coins: [
      C(82, 52), C(178, 86), C(270, 120), C(425, 222), C(338, 256),
      C(150, 322), C(154, 394), C(405, 436), C(314, 470), C(98, 532),
      C(173, 566), C(432, 684)
    ]
  };

  /* =========================================================
     STAGE 2 — 에펠탑 (330m · 파리)
     ========================================================= */
  var eiffel = {
    id: 'eiffel', no: 2, name: '에펠탑', en: 'TOUR EIFFEL', city: '파리',
    heightM: 330, heightPx: 980,
    tagline: '센강 노을과 황금빛 철제 트러스, 1층·2층 전망대 체크포인트',
    gimmicks: ['주기적 강풍', '왕복 철제 리프트', '1·2층 전망대 체크포인트'],
    parTime: 90, star3Time: 72,
    start: { x: 60, y: 0 },
    goal: { x: 425, y: 980 },
    wind: { period: 6.5, duration: 2.0, first: 2.4, strength: 95, max: 30, warn: 0.8 },
    windZones: [], bolts: [],
    tips: [
      { y: 60, text: '철제 발판을 밟고 올라가자. 강풍이 불면 HUD 화살표를 확인!' },
      { y: 330, text: '1층 전망대 체크포인트! 여기서부터 다시 오를 수 있어요' },
      { y: 560, text: '강풍은 좌우로 살짝 밀어요. 반대 방향 키로 버티면 돼요' }
    ],
    platforms: [
      P(60, 38, 60, 'iron'),
      P(160, 74, 54, 'iron'),
      P(254, 108, 52, 'iron'),
      P(350, 140, 52, 'iron'),
      P(170, 170, 130, 'iron', { cp: '1층 전망대' }),
      P(70, 204, 56, 'iron'),
      P(160, 238, 50, 'iron'),
      M(250, 238, 52, 'lift', 250, 336, 18, 0),               // 왕복 철제 리프트 1
      P(310, 342, 120, 'iron', { cp: '2층 전망대' }),
      P(250, 396, 52, 'iron'),                                 // 2단 점프 (54px)
      P(160, 430, 52, 'iron'),
      M(70, 452, 44, 'iron', 150, 452, 14, 0.2),               // horizontal beam
      P(36, 486, 58, 'iron'),
      P(116, 520, 50, 'iron'),
      P(208, 580, 48, 'iron'),                                 // 2단 점프 (60px)
      P(296, 612, 52, 'iron'),
      M(372, 612, 50, 'lift', 372, 730, 20, 0.25),             // 왕복 철제 리프트 2
      P(300, 744, 52, 'iron'),
      P(208, 778, 50, 'iron'),
      P(120, 812, 52, 'iron'),
      P(40, 846, 56, 'iron', { cp: '상층 전망대' }),
      P(120, 880, 48, 'iron'),
      P(210, 912, 48, 'iron'),
      P(300, 944, 52, 'iron'),
      P(390, 980, 70, 'summit')
    ],
    coins: [
      C(90, 54), C(187, 90), C(280, 124), C(376, 156), C(200, 186), C(98, 220),
      C(185, 254), C(235, 358), C(276, 412), C(186, 446), C(120, 468), C(64, 502),
      C(141, 536), C(232, 596), C(322, 628), C(326, 760), C(233, 794), C(146, 828),
      C(68, 862), C(144, 896), C(234, 928), C(326, 960), C(425, 996)
    ]
  };

  /* =========================================================
     STAGE 3 — 도쿄타워 (333m · 도쿄)
     ========================================================= */
  var tokyo = {
    id: 'tokyo', no: 3, name: '도쿄타워', en: 'TOKYO TOWER', city: '도쿄',
    heightM: 333, heightPx: 985,
    tagline: '주황빛 철탑과 도쿄 야경, 점프 스프링과 낡은 철골, 낙하 볼트',
    gimmicks: ['점프 스프링', '부서지는 철골 발판', '낙하 볼트 주의'],
    parTime: 95, star3Time: 75,
    start: { x: 62, y: 0 },
    goal: { x: 366, y: 985 },
    wind: null, windZones: [],
    bolts: [
      { x: 428, y: 296, period: 4.2, offset: 0.6, warn: 0.7, speed: 190, fall: 210 },
      { x: 70, y: 430, period: 4.6, offset: 1.9, warn: 0.7, speed: 190, fall: 210 },
      { x: 342, y: 540, period: 5.0, offset: 0.2, warn: 0.7, speed: 200, fall: 210 },
      { x: 356, y: 800, period: 4.0, offset: 2.1, warn: 0.7, speed: 200, fall: 200 },
      { x: 300, y: 840, period: 5.2, offset: 1.3, warn: 0.7, speed: 200, fall: 240 },
      { x: 264, y: 980, period: 4.4, offset: 3.1, warn: 0.7, speed: 200, fall: 220 }
    ],
    tips: [
      { y: 60, text: '노란 스프링을 밟으면 하늘 높이 튀어 오릅니다!' },
      { y: 250, text: '녹슨 철골 발판은 밟고 잠시 뒤 부서져요. 바로 다음 발판으로!' },
      { y: 420, text: '머리 위 ! 표시가 뜨면 볼트가 떨어져요. 위치를 피하세요!' }
    ],
    platforms: [
      P(60, 38, 58, 'steel'),
      P(150, 72, 54, 'steel'),
      P(244, 106, 50, 'steel'),
      P(336, 122, 48, 'spring'),                                // spring → 135px boost
      P(402, 200, 50, 'steel'),
      P(312, 234, 46, 'crumble'),
      P(222, 268, 50, 'steel'),
      P(126, 302, 54, 'steel'),
      P(40, 336, 58, 'steel'),
      P(128, 370, 48, 'crumble'),
      P(216, 406, 50, 'steel'),
      P(310, 444, 140, 'steel', { cp: '메인 데크 (150m)' }),
      P(210, 444, 46, 'spring'),
      P(120, 520, 50, 'steel'),
      P(48, 560, 50, 'crumble'),
      P(130, 596, 46, 'steel'),
      P(218, 620, 46, 'spring'),
      P(330, 700, 52, 'steel'),
      P(250, 740, 120, 'steel', { cp: '톱 데크 (250m)' }),
      P(160, 774, 52, 'crumble'),
      P(70, 808, 54, 'steel'),
      P(150, 842, 46, 'crumble'),
      P(240, 876, 48, 'steel'),
      P(330, 910, 50, 'steel'),
      P(398, 946, 52, 'steel'),
      P(330, 985, 72, 'summit')
    ],
    coins: [
      C(89, 54), C(177, 88), C(269, 122), C(360, 138), C(427, 216), C(335, 250),
      C(247, 284), C(153, 318), C(69, 352), C(152, 386), C(241, 422), C(404, 460),
      C(233, 460), C(145, 536), C(73, 576), C(153, 612), C(241, 636), C(356, 716),
      C(334, 756), C(186, 790), C(97, 824), C(173, 858), C(264, 892), C(355, 926),
      C(424, 962), C(366, 1001)
    ]
  };

  /* =========================================================
     STAGE 4 — 롯데월드타워 (555m · 서울)
     ========================================================= */
  var lotte = {
    id: 'lotte', no: 4, name: '롯데월드타워', en: 'LOTTE WORLD TOWER', city: '서울',
    heightM: 555, heightPx: 1820,
    tagline: '123층 유리 커튼월 외벽, 한강과 구름 위 야경 — 초고속 곤돌라와 고공 돌풍',
    gimmicks: ['초고속 외벽 곤돌라', '고공 돌풍', '미끄러운 유리 구간'],
    parTime: 150, star3Time: 120,
    start: { x: 62, y: 0 },
    goal: { x: 419, y: 1820 },
    wind: null,
    windZones: [
      { yMin: 780, period: 5.8, duration: 1.8, first: 2.0, strength: 110, max: 28, warn: 0.8, label: '고공 돌풍' },
      { yMin: 1250, period: 4.8, duration: 2.0, first: 1.0, strength: 160, max: 42, warn: 0.8, label: '돌풍' }
    ],
    bolts: [],
    tips: [
      { y: 60, text: '유리 외벽 곤돌라를 타고 빠르게 올라가자!' },
      { y: 380, text: '반짝이는 유리 구간은 미끄러워요. 멈추려면 미리 키를 떼세요' },
      { y: 800, text: '고공 돌풍이 불면 몸이 좌우로 밀려요! 반대 키로 버티세요' },
      { y: 1600, text: '거의 다 왔다! 123층 전망대가 눈앞이에요' }
    ],
    platforms: [
      P(56, 38, 60, 'glass'),
      P(150, 72, 54, 'glass'),
      P(244, 106, 50, 'glass'),
      M(336, 106, 48, 'gondola', 336, 226, 34, 0),              // 고속 곤돌라 1
      P(400, 242, 50, 'glass'),
      P(310, 276, 52, 'glass', { slippery: true }),
      P(218, 310, 52, 'glass'),
      P(128, 344, 50, 'glass', { slippery: true }),
      P(40, 378, 56, 'glass'),
      P(120, 412, 48, 'glass', { slippery: true }),
      P(206, 446, 50, 'glass'),
      M(296, 466, 46, 'glass', 386, 466, 20, 0.25),              // 이동 유리 발판
      P(230, 498, 54, 'glass'),
      P(136, 532, 50, 'glass', { slippery: true }),
      P(46, 566, 56, 'glass', { cp: '42층 라운지' }),
      P(126, 600, 46, 'glass'),
      P(212, 634, 50, 'glass', { slippery: true }),
      M(300, 634, 48, 'gondola', 300, 754, 38, 0.2),             // 고속 곤돌라 2
      P(380, 770, 52, 'glass'),
      P(290, 804, 50, 'glass', { slippery: true }),
      P(200, 838, 52, 'glass'),
      P(108, 872, 50, 'glass', { slippery: true }),
      P(200, 906, 46, 'glass'),
      P(288, 940, 48, 'glass'),
      M(378, 940, 46, 'gondola', 378, 1070, 42, 0),              // 고속 곤돌라 3
      P(300, 1086, 50, 'glass', { slippery: true }),
      P(206, 1120, 50, 'glass'),
      P(120, 1154, 110, 'glass', { cp: '83층 스카이 데크' }),
      P(40, 1188, 56, 'glass', { slippery: true }),
      M(130, 1208, 44, 'glass', 220, 1208, 22, 0.3),             // 이동 유리 발판
      P(306, 1242, 50, 'glass', { slippery: true }),
      P(396, 1276, 52, 'glass'),
      P(296, 1310, 50, 'glass', { slippery: true }),
      M(206, 1310, 46, 'gondola', 206, 1440, 44, 0.15),          // 고속 곤돌라 4
      P(120, 1456, 52, 'glass'),
      P(44, 1490, 54, 'glass', { slippery: true }),
      P(136, 1524, 48, 'glass'),
      P(224, 1558, 52, 'glass', { cp: '110층 전망대' }),
      P(318, 1592, 50, 'glass', { slippery: true }),
      P(404, 1626, 50, 'glass'),
      M(300, 1646, 46, 'glass', 380, 1646, 24, 0.2),             // 이동 유리 발판
      P(210, 1680, 50, 'glass', { slippery: true }),
      P(120, 1714, 50, 'glass'),
      P(206, 1748, 48, 'glass', { slippery: true }),
      P(296, 1782, 52, 'glass'),
      P(382, 1820, 74, 'summit')
    ],
    coins: [
      C(86, 54), C(177, 88), C(269, 122), C(425, 258), C(336, 292), C(244, 326),
      C(153, 360), C(68, 394), C(144, 428), C(231, 462), C(338, 482), C(257, 514),
      C(161, 548), C(74, 582), C(149, 616), C(237, 650), C(406, 786), C(315, 820),
      C(226, 854), C(133, 888), C(223, 922), C(312, 956), C(325, 1102), C(231, 1136),
      C(175, 1170), C(68, 1204), C(331, 1258), C(422, 1292), C(321, 1326), C(146, 1472),
      C(71, 1506), C(160, 1540), C(250, 1574), C(343, 1608), C(429, 1642), C(235, 1696),
      C(145, 1730), C(230, 1764), C(322, 1798), C(419, 1836)
    ]
  };

  var STAGES = [namsan, eiffel, tokyo, lotte];

  /* Derive behaviour flags from the visual kind so physics, renderer
     and verifier all agree (kind 'spring' bounces, kind 'crumble' breaks). */
  STAGES.forEach(function (st) {
    st.platforms.forEach(function (p) {
      if (p.kind === 'spring') p.spring = true;
      if (p.kind === 'crumble') p.crumble = true;
      if (p.kind === 'summit') p.summit = true;
    });
  });

  return {
    WORLD_W: WORLD_W, VIEW_W: VIEW_W, VIEW_H: VIEW_H,
    STAGES: STAGES,
    MOVER_DWELL: MOVER_DWELL,
    moverDwell: moverDwell,
    moverLength: moverLength,
    moverCycleTime: moverCycleTime,
    moverAt: moverAt,
    moverK: moverK
  };
});
