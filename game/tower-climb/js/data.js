/* =========================================================
   WORLD TOWER CLIMB — stage data (browser + Node verifier)
   12 towers (ordered by real height) · world width 480 · altitude
   (y) measured in px from the ground (y = 0) upward. Units on
   the HUD are converted to real metres with stage.heightPx -> stage.heightM.
   ========================================================= */
(function (root, factory) {
  var data = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
  root.TOWER = root.TOWER || {};
  root.TOWER.Data = data;
  root.TOWER.hashCode = data.hashCode;
  root.TOWER_HASH = data.hashCode;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  /* =========================================================
     PURE-JS SHA-256 (no crypto.subtle — works on file:// offline)
     Premium unlock codes are never stored as plain text: only their
     SHA-256 lowercase hex digest lives in PREMIUM_CONFIG.codeHashes /
     skinCodeHashes. Open the browser console and run
       TOWER_HASH('내비밀코드')
     (same as TOWER.Data.hashCode('내비밀코드')) to get the 64-char
     hash for a new code, then paste it into codeHashes below.
     ========================================================= */
  var SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  function rotr32(x, n) { return (x >>> n) | (x << (32 - n)); }
  function utf8Bytes(str) {
    var bytes = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        var c2 = str.charCodeAt(i + 1);
        if (c2 >= 0xdc00 && c2 <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00); i++; }
      }
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return bytes;
  }
  function sha256Hex(str) {
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var bytes = utf8Bytes(String(str));
    var len = bytes.length;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    var hi = Math.floor(len / 0x20000000) >>> 0;
    var lo = (len << 3) >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
    bytes.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    var w = new Array(64);
    for (var off = 0; off < bytes.length; off += 64) {
      for (var t = 0; t < 16; t++) {
        w[t] = ((bytes[off + t * 4] << 24) | (bytes[off + t * 4 + 1] << 16) | (bytes[off + t * 4 + 2] << 8) | bytes[off + t * 4 + 3]) >>> 0;
      }
      for (t = 16; t < 64; t++) {
        var s0 = (rotr32(w[t - 15], 7) ^ rotr32(w[t - 15], 18) ^ (w[t - 15] >>> 3)) >>> 0;
        var s1 = (rotr32(w[t - 2], 17) ^ rotr32(w[t - 2], 19) ^ (w[t - 2] >>> 10)) >>> 0;
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) >>> 0;
        var ch = ((e & f) ^ ((~e) & g)) >>> 0;
        var t1 = (h + S1 + ch + SHA256_K[t] + w[t]) >>> 0;
        var S0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) >>> 0;
        var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        var t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var out = '';
    for (var j = 0; j < 8; j++) out += ('00000000' + H[j].toString(16)).slice(-8);
    return out;
  }
  /* Unlock-code hash: trim → UPPERCASE → SHA-256 lowercase hex (64 chars). */
  function hashCode(raw) {
    return sha256Hex(String(raw === null || raw === undefined ? '' : raw).trim().toUpperCase());
  }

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
     STAGE 5 — 광저우 CTF 금융센터 (530m · 광저우)
     ========================================================= */
  var guangzhou = {
    id: 'guangzhou', no: 5, name: '광저우 CTF 금융센터', en: 'GUANGZHOU CTF FINANCE CENTRE', city: '광저우',
    heightM: 530, heightPx: 1700,
    tagline: '테라코타와 유리로 층층이 물러선 계단식 마천루, 초고속 더블 데크 리프트와 스프링으로 주강 야경 위로',
    gimmicks: ['초고속 더블 데크 리프트', '스프링 점프', '테라코타·유리 계단식 타워'],
    parTime: 155, star3Time: 124,
    start: { x: 62, y: 0 },
    goal: { x: 252, y: 1700 },
    wind: null, windZones: [], bolts: [],
    tips: [
      { y: 60, text: '테라코타와 유리로 층층이 물러선 타워! 더블 데크 리프트를 타고 주강 야경 위로 올라가자' },
      { y: 360, text: '반짝이는 유리 구간은 미끄러워요. 멈추려면 미리 키를 떼세요' },
      { y: 740, text: '노란 스프링을 밟으면 4개 층을 단숨에 뛰어넘어요!' },
      { y: 1500, text: '초고속 더블 데크 리프트가 정상까지 데려다줘요! 거의 다 왔어요' }
    ],
    platforms: [
      P(54, 38, 58, 'terracotta'),
      P(150, 72, 54, 'terracotta'),
      P(244, 106, 52, 'terracotta'),
      P(338, 140, 50, 'terracotta'),
      M(232, 174, 52, 'decker', 232, 292, 30, 0),              // 더블 데크 리프트 1 (118px · 30px/s)
      P(150, 308, 50, 'terracotta'),
      P(60, 342, 56, 'terracotta', { cp: '강변 전망대' }),
      P(148, 376, 48, 'glass', { slippery: true }),
      P(234, 410, 48, 'terracotta'),
      P(320, 444, 50, 'terracotta'),
      M(232, 478, 52, 'decker', 232, 598, 32, 0.2),            // 더블 데크 리프트 2 (120px · 32px/s)
      P(148, 614, 50, 'terracotta'),
      P(58, 648, 54, 'terracotta'),
      P(146, 682, 48, 'glass', { slippery: true }),
      P(232, 716, 48, 'terracotta'),
      P(318, 750, 50, 'spring'),                               // 스프링 → 135px (854px 대로)
      P(402, 854, 48, 'terracotta'),
      P(310, 888, 50, 'terracotta'),
      P(220, 922, 48, 'terracotta'),
      P(128, 956, 50, 'terracotta', { cp: '타워 갤러리' }),
      P(44, 990, 54, 'glass', { slippery: true }),
      P(132, 1024, 48, 'terracotta'),
      P(218, 1058, 48, 'terracotta'),
      M(304, 1092, 50, 'decker', 394, 1092, 20, 0.2),          // 가로 더블 데크 리프트 (90px · 20px/s)
      P(396, 1126, 48, 'terracotta'),
      P(306, 1160, 50, 'terracotta'),
      P(216, 1194, 48, 'glass', { slippery: true }),
      P(126, 1228, 50, 'terracotta'),
      P(40, 1262, 54, 'terracotta', { cp: '주강 스카이 데크' }),
      P(128, 1296, 48, 'terracotta'),
      P(214, 1330, 48, 'spring'),                              // 스프링 → 1434px 대로
      P(296, 1434, 50, 'terracotta'),
      P(386, 1468, 48, 'glass', { slippery: true }),
      P(296, 1502, 50, 'terracotta'),
      M(206, 1536, 50, 'decker', 206, 1656, 34, 0.15),         // 더블 데크 리프트 3 (120px · 34px/s)
      P(120, 1672, 50, 'terracotta'),
      P(214, 1700, 76, 'summit')
    ],
    coins: [
      C(83, 54), C(177, 88), C(270, 122), C(363, 156), C(258, 190), C(175, 324),
      C(88, 358), C(172, 392), C(258, 426), C(345, 460), C(258, 494), C(173, 630),
      C(85, 664), C(170, 698), C(256, 732), C(343, 766), C(426, 870), C(335, 904),
      C(244, 938), C(153, 972), C(71, 1006), C(156, 1040), C(242, 1074), C(329, 1108),
      C(420, 1142), C(331, 1176), C(240, 1210), C(151, 1244), C(67, 1278), C(152, 1312),
      C(238, 1346), C(321, 1450), C(410, 1484), C(321, 1518), C(231, 1552), C(145, 1688),
      C(252, 1716), C(64, 682), C(138, 1058), C(302, 1536)
    ]
  };

  /* =========================================================
     STAGE 6 — 원 월드 트레이드 센터 (541m · 뉴욕)
     ========================================================= */
  var onewtc = {
    id: 'onewtc', no: 6, name: '원 월드 트레이드 센터', en: 'ONE WORLD TRADE CENTER', city: '뉴욕',
    heightM: 541, heightPx: 1760,
    tagline: '팔각형으로 깎여 올라가는 은빛 유리 프리즘, 104층 전망대와 첨탑 — 허드슨 강 건너 맨해튼 야경',
    gimmicks: ['허드슨 강풍', '미끄러운 유리 파사드', '팔각형 테이퍼드 프리즘'],
    parTime: 165, star3Time: 132,
    start: { x: 62, y: 0 },
    goal: { x: 344, y: 1760 },
    wind: null,
    windZones: [
      { yMin: 500, period: 5.4, duration: 1.8, first: 2.0, strength: 95, max: 28, warn: 0.8, label: '허드슨 강풍' },
      { yMin: 1160, period: 4.6, duration: 2.0, first: 0.8, strength: 135, max: 38, warn: 0.8, label: '상층 강풍' }
    ],
    bolts: [],
    tips: [
      { y: 60, text: '팔각형 유리 프리즘 타워를 오른다! 반짝이는 유리 발판은 미끄러워요' },
      { y: 520, text: '허드슨 강에서 강풍이 불어와요! 반대 키로 버티거나 대시로 뚫으세요' },
      { y: 1170, text: '상층 강풍이 더 거세졌어요. 미끄러운 유리 위에서 조심!' },
      { y: 1260, text: '104층 전망대! 뉴욕 스카이라인과 첨탑이 눈앞이에요' }
    ],
    platforms: [
      P(54, 38, 58, 'octa'),
      P(150, 72, 54, 'octa', { slippery: true }),
      P(244, 106, 52, 'octa'),
      P(338, 140, 50, 'octa', { slippery: true }),
      M(246, 174, 48, 'elevator', 246, 294, 28, 0),            // 스카이 리프트 1 (120px · 28px/s)
      P(162, 310, 50, 'octa'),
      P(72, 344, 56, 'octa', { cp: '허드슨 광장 전망대' }),
      P(156, 378, 48, 'octa', { slippery: true }),
      P(242, 412, 48, 'octa'),
      P(328, 446, 50, 'octa'),
      M(236, 480, 48, 'elevator', 236, 600, 30, 0.2),          // 스카이 리프트 2 (120px · 30px/s)
      P(150, 616, 50, 'octa'),
      P(60, 650, 54, 'octa', { slippery: true }),
      P(146, 684, 48, 'octa'),
      P(232, 718, 48, 'octa'),
      P(318, 752, 50, 'octa', { slippery: true }),
      P(404, 786, 46, 'octa'),
      P(312, 820, 48, 'octa'),
      M(206, 854, 52, 'elevator', 312, 854, 20, 0.25),         // 가로 스카이 리프트 (106px · 20px/s)
      P(396, 888, 48, 'octa', { slippery: true }),
      P(304, 922, 50, 'octa'),
      P(212, 956, 48, 'octa', { cp: '유리 파사드 데크' }),
      P(122, 990, 52, 'octa', { slippery: true }),
      P(36, 1024, 54, 'octa'),
      P(124, 1058, 50, 'octa'),
      P(212, 1092, 48, 'octa', { slippery: true }),
      P(300, 1126, 50, 'octa'),
      M(388, 1126, 48, 'elevator', 388, 1256, 30, 0.1),        // 스카이 리프트 3 (130px · 30px/s)
      P(302, 1272, 52, 'octa', { cp: '104층 전망대' }),
      P(212, 1306, 48, 'octa', { slippery: true }),
      P(122, 1340, 48, 'octa'),
      P(36, 1374, 54, 'octa', { slippery: true }),
      P(124, 1408, 48, 'octa'),
      P(212, 1442, 48, 'octa', { slippery: true }),
      P(300, 1476, 50, 'octa'),
      M(388, 1476, 48, 'elevator', 388, 1606, 32, 0.2),        // 스카이 리프트 4 (130px · 32px/s)
      P(300, 1622, 50, 'octa', { slippery: true }),
      P(210, 1656, 48, 'octa'),
      P(122, 1690, 48, 'octa', { cp: '첨탑 입구' }),
      P(214, 1726, 48, 'octa', { slippery: true }),
      P(306, 1760, 76, 'summit')
    ],
    coins: [
      C(83, 54), C(177, 88), C(270, 122), C(363, 156), C(270, 190), C(187, 326),
      C(100, 360), C(180, 394), C(266, 428), C(353, 462), C(260, 496), C(175, 632),
      C(87, 666), C(170, 700), C(256, 734), C(343, 768), C(427, 802), C(336, 836),
      C(232, 870), C(420, 904), C(329, 938), C(236, 972), C(148, 1006), C(63, 1040),
      C(149, 1074), C(236, 1108), C(325, 1142), C(412, 1142), C(328, 1288), C(236, 1322),
      C(146, 1356), C(63, 1390), C(148, 1424), C(236, 1458), C(325, 1492), C(412, 1492),
      C(325, 1638), C(234, 1672), C(146, 1706), C(238, 1742), C(344, 1776), C(66, 684),
      C(218, 990), C(216, 1690)
    ]
  };

  /* =========================================================
     STAGE 7 — 롯데월드타워 (555m · 서울)
     ========================================================= */
  var lotte = {
    id: 'lotte', no: 5, name: '롯데월드타워', en: 'LOTTE WORLD TOWER', city: '서울',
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

  /* =========================================================
     STAGE — 타이베이 101 (508m · 타이베이)
     ========================================================= */
  var taipei = {
    id: 'taipei', no: 4, name: '타이베이 101', en: 'TAIPEI 101', city: '타이베이',
    heightM: 508, heightPx: 1440,
    tagline: '대나무 마디처럼 솟은 8층 파고다 타워, 황금 튜닝 매스 댐퍼 진자와 타이베이 야경',
    gimmicks: ['황금 댐퍼 진자 리프트', '대나무 마디 발판', '파고다 정상'],
    parTime: 140, star3Time: 112,
    start: { x: 62, y: 0 },
    goal: { x: 330, y: 1440 },
    wind: null, windZones: [], bolts: [],
    tips: [
      { y: 60, text: '대나무 마디 발판을 밟고 올라가자! 진홍빛 파고다와 타이베이 야경이 펼쳐져요' },
      { y: 470, text: '금빛 댐퍼 리프트는 천천히 오르내려요. 양 끝에서 잠시 멈추니 여유롭게 타면 돼요' },
      { y: 840, text: '거대한 황금 튜닝 매스 댐퍼 진자가 좌우로 흔들려요. 리프트를 타고 건너가자!' },
      { y: 1080, text: '노란 스프링을 밟으면 파고다 윗층까지 단숨에 튀어 올라요!' }
    ],
    platforms: [
      P(54, 38, 58, 'bamboo'),
      P(150, 72, 54, 'bamboo'),
      P(244, 106, 52, 'bamboo'),
      P(338, 140, 50, 'bamboo'),
      M(252, 174, 48, 'damper', 252, 286, 22, 0),              // 황금 댐퍼 리프트 1
      P(166, 302, 52, 'bamboo'),
      P(74, 336, 58, 'bamboo', { cp: '대나무 마디 전망대' }),
      P(152, 370, 50, 'bamboo'),
      P(238, 404, 48, 'bamboo'),
      P(326, 438, 50, 'bamboo'),
      M(232, 472, 48, 'damper', 232, 584, 24, 0.2),            // 황금 댐퍼 리프트 2
      P(148, 600, 52, 'bamboo'),
      P(58, 634, 54, 'bamboo'),
      P(144, 668, 48, 'bamboo'),
      P(230, 702, 48, 'bamboo'),
      P(318, 736, 50, 'glass', { slippery: true }),            // 파고다 유리창 구간
      P(404, 770, 48, 'bamboo'),
      P(310, 804, 50, 'bamboo'),
      M(204, 838, 58, 'damper', 318, 838, 20, 0.2),            // 진자처럼 건너는 댐퍼 플랫폼
      P(396, 872, 50, 'bamboo'),
      P(304, 906, 50, 'bamboo'),
      P(212, 940, 50, 'bamboo'),
      P(122, 974, 56, 'bamboo', { cp: '황금 댐퍼 전망대' }),
      P(44, 1008, 54, 'bamboo'),
      P(132, 1042, 48, 'bamboo'),
      P(220, 1076, 48, 'spring'),                              // 파고다 스프링
      P(304, 1180, 50, 'bamboo'),
      P(394, 1214, 50, 'glass', { slippery: true }),
      P(300, 1248, 48, 'bamboo'),
      P(206, 1282, 48, 'bamboo'),
      P(118, 1316, 52, 'bamboo', { cp: '파고다 첨탑 입구' }),
      P(202, 1350, 48, 'bamboo'),
      M(286, 1384, 48, 'damper', 374, 1384, 18, 0.2),          // 정상 직전 댐퍼 진자
      P(292, 1440, 76, 'summit')
    ],
    coins: [
      C(83, 54), C(177, 88), C(270, 122), C(363, 156), C(276, 190),
      C(192, 318), C(103, 352), C(176, 386), C(262, 420), C(351, 454),
      C(174, 616), C(85, 650), C(168, 684), C(254, 718), C(343, 752),
      C(428, 786), C(335, 820), C(430, 888), C(329, 922), C(237, 956),
      C(150, 990), C(71, 1024), C(156, 1058), C(244, 1092), C(329, 1196),
      C(419, 1230), C(324, 1264), C(230, 1298), C(144, 1332), C(226, 1366),
      C(330, 1400), C(330, 1456)
    ]
  };

  /* =========================================================
     STAGE 8 — 핑안 국제금융센터 (599m · 선전)
     ========================================================= */
  var pingan = {
    id: 'pingan', no: 8, name: '핑안 국제금융센터', en: 'PING AN FINANCE CENTRE', city: '선전',
    heightM: 599, heightPx: 1800,
    tagline: '8개의 웅장한 스테인리스 메가 기둥과 V자 피라미드 정상 — 붕괴 발판과 리프트를 타고 선전 야경을 뚫고',
    gimmicks: ['8개의 스테인리스 메가 기둥', '붕괴 발판', '고공 바람'],
    parTime: 175, star3Time: 140,
    start: { x: 62, y: 0 },
    goal: { x: 338, y: 1800 },
    wind: null,
    windZones: [
      { yMin: 560, period: 5.2, duration: 1.8, first: 2.0, strength: 100, max: 30, warn: 0.8, label: '고공 바람' },
      { yMin: 1210, period: 4.4, duration: 2.0, first: 0.8, strength: 150, max: 40, warn: 0.8, label: '상층 돌풍' }
    ],
    bolts: [],
    tips: [
      { y: 60, text: '스테인리스 메가 기둥 타워! 빛나는 붕괴 발판은 밟고 잠시 뒤 부서져요. 바로 다음 발판으로!' },
      { y: 580, text: '고공 바람이 불기 시작해요. 반대 키로 버티거나 대시로 뚫으세요' },
      { y: 1220, text: '상층 돌풍이 더 강해졌어요! 부서지는 발판 위에서 서두르지 말고 차분히' },
      { y: 1660, text: 'V자 피라미드 정상이 눈앞! 마지막 붕괴 발판을 조심하세요' }
    ],
    platforms: [
      P(54, 38, 58, 'mega'),
      P(150, 72, 54, 'mega'),
      P(244, 106, 52, 'megacrumble'),
      P(338, 140, 50, 'mega'),
      M(246, 174, 48, 'elevator', 246, 294, 28, 0),            // 메가 리프트 1 (120px · 28px/s)
      P(162, 310, 50, 'mega'),
      P(72, 344, 56, 'mega', { cp: '메가 기둥 광장' }),
      P(156, 378, 48, 'megacrumble'),
      P(242, 412, 48, 'mega'),
      P(328, 446, 50, 'mega'),
      M(236, 480, 48, 'elevator', 236, 600, 30, 0.2),          // 메가 리프트 2 (120px · 30px/s)
      P(150, 616, 50, 'mega'),
      P(60, 650, 54, 'mega'),
      P(146, 684, 48, 'megacrumble'),
      P(232, 718, 48, 'mega'),
      P(318, 752, 50, 'mega'),
      P(404, 786, 46, 'megacrumble'),
      P(312, 820, 48, 'mega'),
      M(206, 854, 52, 'elevator', 312, 854, 20, 0.25),         // 가로 메가 리프트 (106px · 20px/s)
      P(396, 888, 48, 'mega'),
      P(304, 922, 50, 'megacrumble'),
      P(212, 956, 48, 'mega'),
      P(122, 990, 52, 'mega', { cp: '스테인리스 데크' }),
      P(36, 1024, 54, 'mega'),
      P(124, 1058, 50, 'megacrumble'),
      P(212, 1092, 48, 'mega'),
      P(300, 1126, 50, 'mega'),
      M(388, 1126, 48, 'elevator', 388, 1256, 30, 0.1),        // 메가 리프트 3 (130px · 30px/s)
      P(302, 1272, 52, 'mega', { cp: 'V자 피라미드 입구' }),
      P(212, 1306, 48, 'megacrumble'),
      P(122, 1340, 48, 'mega'),
      P(36, 1374, 54, 'mega'),
      P(124, 1408, 48, 'megacrumble'),
      P(212, 1442, 48, 'mega'),
      P(300, 1476, 50, 'mega'),
      M(388, 1476, 48, 'elevator', 388, 1606, 32, 0.2),        // 메가 리프트 4 (130px · 32px/s)
      P(300, 1622, 50, 'megacrumble'),
      P(210, 1656, 48, 'mega', { cp: '피라미드 정상 전망대' }),
      P(122, 1690, 48, 'mega'),
      P(210, 1724, 48, 'megacrumble'),
      P(300, 1766, 50, 'mega'),
      P(300, 1800, 76, 'summit')
    ],
    coins: [
      C(83, 54), C(177, 88), C(270, 122), C(363, 156), C(270, 190), C(187, 326),
      C(100, 360), C(180, 394), C(266, 428), C(353, 462), C(260, 496), C(175, 632),
      C(87, 666), C(170, 700), C(256, 734), C(343, 768), C(427, 802), C(336, 836),
      C(232, 870), C(420, 904), C(329, 938), C(236, 972), C(148, 1006), C(63, 1040),
      C(149, 1074), C(236, 1108), C(325, 1142), C(412, 1142), C(328, 1288), C(236, 1322),
      C(146, 1356), C(63, 1390), C(148, 1424), C(236, 1458), C(325, 1492), C(412, 1492),
      C(325, 1638), C(234, 1672), C(146, 1706), C(234, 1740), C(325, 1782), C(338, 1816),
      C(334, 480), C(306, 1160)
    ]
  };

  /* =========================================================
     STAGE 9 — 메카 로얄 시계탑 (601m · 메카)
     ========================================================= */
  var makkah = {
    id: 'makkah', no: 6, name: '메카 로얄 시계탑', en: 'MAKKAH CLOCK ROYAL TOWER', city: '메카',
    heightM: 601, heightPx: 1700,
    tagline: '사막 밤하늘과 거대한 시계판·황금 초승달 첨탑, 톱니 리프트와 모래바람을 뚫고',
    gimmicks: ['모래바람 돌풍', '시계 톱니 리프트', '거대 시계판·초승달 첨탑'],
    parTime: 170, star3Time: 136,
    start: { x: 62, y: 0 },
    goal: { x: 408, y: 1700 },
    wind: null,
    windZones: [
      { yMin: 520, period: 5.6, duration: 1.7, first: 2.0, strength: 90, max: 26, warn: 0.8, label: '모래바람', color: '#ffd27a' },
      { yMin: 1120, period: 4.8, duration: 1.9, first: 1.0, strength: 125, max: 36, warn: 0.8, label: '사막 돌풍', color: '#ffb84a' }
    ],
    bolts: [],
    tips: [
      { y: 60, text: '황금 사암 발판을 밟고 메카의 밤하늘을 올라가자!' },
      { y: 360, text: '청동 톱니 리프트와 진자 플랫폼은 양 끝에서 0.6초 멈춰요. 리듬에 맞춰 타자' },
      { y: 560, text: '모래바람이 불면 HUD에 금빛 화살표가 떠요! 반대 키로 버티세요' },
      { y: 1180, text: '거대한 시계판이 눈앞에! 사막 돌풍을 뚫고 초승달 첨탑으로!' }
    ],
    platforms: [
      P(54, 38, 58, 'sandstone'),
      P(148, 72, 54, 'sandstone'),
      P(242, 106, 50, 'gear'),
      P(338, 140, 50, 'sandstone'),
      M(246, 174, 48, 'gear', 246, 286, 20, 0),                // 시계 톱니 리프트 1
      P(162, 302, 52, 'sandstone'),
      P(72, 336, 56, 'sandstone', { cp: '사원 광장 전망대' }),
      P(150, 370, 48, 'gear'),
      P(236, 404, 48, 'sandstone'),
      P(322, 438, 50, 'sandstone'),
      P(408, 472, 46, 'gear'),
      M(302, 506, 52, 'pendulum', 408, 506, 18, 0.25),          // 좌우로 흔들리는 진자 발판
      P(396, 540, 48, 'sandstone'),
      P(304, 574, 48, 'gear'),
      P(216, 608, 48, 'sandstone'),
      P(128, 642, 50, 'gear'),
      P(44, 676, 54, 'sandstone'),
      M(132, 710, 48, 'gear', 132, 810, 18, 0.15),              // 시계 톱니 리프트 2
      P(220, 826, 50, 'sandstone'),
      P(132, 860, 48, 'gear'),
      P(46, 894, 52, 'sandstone', { cp: '기어 탑 전망대' }),
      P(134, 928, 48, 'sandstone'),
      P(220, 962, 48, 'gear'),
      P(306, 996, 50, 'sandstone'),
      P(394, 1030, 48, 'gear'),
      P(302, 1064, 50, 'sandstone'),
      P(212, 1098, 48, 'sandstone'),
      P(122, 1132, 50, 'gear'),
      M(36, 1166, 48, 'pendulum', 142, 1166, 18, 0.2),          // 시계판 앞 진자 발판
      P(210, 1200, 50, 'sandstone', { cp: '시계판 앞 회랑' }),
      P(298, 1234, 48, 'gear'),
      P(386, 1268, 48, 'sandstone'),
      P(296, 1302, 48, 'gear'),
      P(206, 1336, 50, 'sandstone'),
      P(118, 1370, 48, 'gear'),
      P(34, 1404, 52, 'sandstone'),
      M(124, 1438, 48, 'gear', 124, 1534, 18, 0.1),             // 초승달 직전 톱니 리프트
      P(214, 1550, 50, 'sandstone'),
      P(302, 1584, 48, 'gear'),
      P(390, 1618, 46, 'sandstone'),
      P(298, 1652, 48, 'gear'),
      P(370, 1700, 76, 'summit')
    ],
    coins: [
      C(83, 54), C(175, 88), C(267, 122), C(363, 156), C(270, 190),
      C(188, 318), C(100, 352), C(174, 386), C(260, 420), C(347, 454),
      C(431, 488), C(328, 522), C(420, 556), C(328, 590), C(240, 624),
      C(153, 658), C(71, 692), C(156, 726), C(245, 842), C(156, 876),
      C(72, 910), C(158, 944), C(244, 978), C(331, 1012), C(418, 1046),
      C(327, 1080), C(236, 1114), C(147, 1148), C(60, 1182), C(235, 1216),
      C(322, 1250), C(410, 1284), C(320, 1318), C(230, 1352), C(142, 1386),
      C(60, 1420), C(148, 1454), C(239, 1566), C(326, 1600), C(413, 1634),
      C(322, 1668), C(408, 1716)
    ]
  };

  /* =========================================================
     STAGE 10 — 상하이 타워 (632m · 상하이)
     ========================================================= */
  var shanghai = {
    id: 'shanghai', no: 7, name: '상하이 타워', en: 'SHANGHAI TOWER', city: '상하이',
    heightM: 632, heightPx: 1840,
    tagline: '푸둥 야경과 나선형 유리 타워, 고속 엘리베이터·미끄러운 유리 발판·고공 바람',
    gimmicks: ['초고속 엘리베이터', '미끄러운 유리 발판', '고공 바람'],
    parTime: 180, star3Time: 144,
    start: { x: 62, y: 0 },
    goal: { x: 330, y: 1840 },
    wind: null,
    windZones: [
      { yMin: 760, period: 5.4, duration: 1.8, first: 2.0, strength: 100, max: 28, warn: 0.8, label: '고공 바람' },
      { yMin: 1320, period: 4.4, duration: 2.0, first: 0.8, strength: 150, max: 40, warn: 0.8, label: '상층 돌풍' }
    ],
    bolts: [],
    tips: [
      { y: 60, text: '나선형 유리 타워를 오른다! 반짝이는 유리 발판은 미끄러워요' },
      { y: 550, text: '고속 엘리베이터는 양 끝에서 잠시 멈춰요. 타고 올라가자!' },
      { y: 780, text: '고공 바람이 불면 몸이 좌우로 밀려요. 반대 키로 버티세요' },
      { y: 1340, text: '상층 돌풍이 더 강해졌어요! 유리 위에서 미끄러지지 않게 조심!' }
    ],
    platforms: [
      P(54, 38, 60, 'glass'),
      P(150, 72, 54, 'glass'),
      P(244, 106, 52, 'glass', { slippery: true }),
      P(338, 140, 50, 'glass'),
      M(336, 174, 50, 'elevator', 336, 284, 24, 0),             // 고속 엘리베이터 1
      P(398, 300, 48, 'glass'),
      P(304, 334, 50, 'glass', { slippery: true }),
      P(212, 368, 48, 'glass'),
      P(122, 402, 52, 'glass'),
      P(38, 436, 54, 'glass', { cp: '스카이 로비' }),
      P(124, 470, 48, 'glass', { slippery: true }),
      P(210, 504, 48, 'glass'),
      P(296, 538, 50, 'glass'),
      M(384, 538, 48, 'elevator', 384, 648, 26, 0.2),           // 고속 엘리베이터 2
      P(300, 664, 50, 'glass', { slippery: true }),
      P(210, 698, 48, 'glass'),
      P(122, 732, 50, 'glass'),
      P(38, 766, 54, 'glass', { cp: '유리 전망대' }),
      P(126, 800, 48, 'glass', { slippery: true }),
      P(214, 834, 48, 'glass'),
      M(302, 868, 48, 'glass', 390, 868, 18, 0.25),             // 가로 이동 유리 발판
      P(396, 902, 48, 'glass'),
      P(304, 936, 50, 'glass', { slippery: true }),
      P(214, 970, 48, 'glass'),
      P(124, 1004, 50, 'glass'),
      P(36, 1038, 54, 'glass', { cp: '나선 전망대' }),
      P(124, 1072, 48, 'glass', { slippery: true }),
      P(212, 1106, 48, 'glass'),
      P(298, 1140, 50, 'glass'),
      M(386, 1140, 48, 'elevator', 386, 1270, 28, 0.1),         // 고속 엘리베이터 3
      P(300, 1286, 50, 'glass', { slippery: true }),
      P(210, 1320, 48, 'glass'),
      P(122, 1354, 50, 'glass'),
      P(36, 1388, 52, 'glass', { cp: '고공 바람 전망대' }),
      P(124, 1422, 48, 'glass', { slippery: true }),
      P(212, 1456, 48, 'glass'),
      P(300, 1490, 50, 'glass'),
      M(388, 1490, 48, 'elevator', 388, 1610, 28, 0.25),        // 고속 엘리베이터 4
      P(300, 1626, 48, 'glass', { slippery: true }),
      P(210, 1660, 48, 'glass'),
      P(122, 1694, 48, 'glass'),
      P(208, 1728, 48, 'glass', { slippery: true }),
      P(296, 1762, 48, 'glass'),
      P(384, 1796, 48, 'glass'),
      P(292, 1840, 76, 'summit')
    ],
    coins: [
      C(84, 54), C(177, 88), C(270, 122), C(363, 156), C(361, 190),
      C(422, 316), C(329, 350), C(236, 384), C(148, 418), C(65, 452),
      C(148, 486), C(234, 520), C(321, 554), C(408, 554), C(325, 680),
      C(234, 714), C(147, 748), C(65, 782), C(150, 816), C(238, 850),
      C(326, 884), C(420, 918), C(329, 952), C(238, 986), C(149, 1020),
      C(63, 1054), C(148, 1088), C(236, 1122), C(323, 1156), C(410, 1156),
      C(325, 1302), C(234, 1336), C(147, 1370), C(62, 1404), C(148, 1438),
      C(236, 1472), C(325, 1506), C(412, 1506), C(324, 1642), C(234, 1676),
      C(146, 1710), C(232, 1744), C(320, 1778), C(408, 1812), C(330, 1856)
    ]
  };

  /* =========================================================
     STAGE 11 — 메르데카 118 (679m · 쿠알라룸푸르)
     ========================================================= */
  var merdeka = {
    id: 'merdeka', no: 11, name: '메르데카 118', en: 'MERDEKA 118', city: '쿠알라룸푸르',
    heightM: 679, heightPx: 2020,
    tagline: '비대칭 다이아몬드 면으로 반짝이는 초고층과 세계 2위 첨탑 — 열대의 밤, 돌풍과 유리, 고속 리프트를 뚫고',
    gimmicks: ['비대칭 다이아몬드 파사드', '열대 돌풍', '고속 리프트·스프링', '미끄러운 유리'],
    parTime: 200, star3Time: 160,
    start: { x: 62, y: 0 },
    goal: { x: 422, y: 2020 },
    wind: null,
    windZones: [
      { yMin: 560, period: 5.4, duration: 1.8, first: 2.0, strength: 105, max: 30, warn: 0.8, label: '열대 돌풍', color: '#9fffe8' },
      { yMin: 1180, period: 4.6, duration: 2.0, first: 1.0, strength: 140, max: 38, warn: 0.8, label: '상층 돌풍' },
      { yMin: 1700, period: 4.0, duration: 1.9, first: 0.6, strength: 160, max: 42, warn: 0.8, label: '첨탑 돌풍' }
    ],
    bolts: [],
    tips: [
      { y: 60, text: '다이아몬드처럼 반짝이는 메르데카 118! 부르즈 할리파 직전 마지막 관문이에요' },
      { y: 560, text: '열대의 돌풍이 불어와요! 반대 키로 버티거나 대시로 뚫으세요' },
      { y: 700, text: '노란 스프링을 밟으면 첨탑 중턱까지 단숨에 튀어 올라요!' },
      { y: 1200, text: '상층 돌풍이 더 강해졌어요. 미끄러운 유리 위에서 중심을 잡으세요' },
      { y: 1720, text: '세계 2위 첨탑이 눈앞! 첨탑 돌풍을 뚫고 정상 깃발을 잡으세요' }
    ],
    platforms: [
      P(54, 38, 58, 'diamond'),
      P(150, 72, 54, 'diamond', { slippery: true }),
      P(244, 106, 52, 'diamond'),
      P(338, 140, 50, 'diamond', { slippery: true }),
      M(246, 174, 48, 'elevator', 246, 294, 34, 0),            // 고속 리프트 1 (120px · 34px/s)
      P(162, 310, 50, 'diamond'),
      P(72, 344, 56, 'diamond', { cp: '메르데카 광장 전망대' }),
      P(156, 378, 48, 'diamond', { slippery: true }),
      P(242, 412, 48, 'diamond'),
      P(328, 446, 50, 'diamond'),
      M(236, 480, 48, 'elevator', 236, 600, 36, 0.2),          // 고속 리프트 2 (120px · 36px/s)
      P(150, 616, 50, 'diamond'),
      P(60, 650, 54, 'glass', { slippery: true }),
      P(146, 684, 48, 'spring'),                               // 스프링 → 135px (786px 대로)
      P(230, 786, 50, 'diamond'),
      P(316, 820, 50, 'diamond', { cp: '다이아몬드 파사드 데크' }),
      P(402, 854, 48, 'diamond'),
      P(310, 888, 50, 'diamond'),
      M(204, 922, 58, 'elevator', 318, 922, 22, 0.2),          // 가로 고속 리프트 (114px · 22px/s)
      P(396, 956, 48, 'diamond', { slippery: true }),
      P(304, 990, 50, 'diamond'),
      P(212, 1024, 48, 'glass', { slippery: true }),
      P(122, 1058, 52, 'diamond', { cp: '미드타운 전망대' }),
      P(36, 1092, 54, 'diamond', { slippery: true }),
      P(124, 1126, 50, 'diamond'),
      P(212, 1160, 48, 'diamond', { slippery: true }),
      P(300, 1194, 50, 'diamond'),
      M(388, 1194, 48, 'elevator', 388, 1324, 38, 0.1),        // 고속 리프트 3 (130px · 38px/s)
      P(302, 1340, 52, 'diamond', { cp: '첨탑 전망대' }),
      P(212, 1374, 48, 'glass', { slippery: true }),
      P(122, 1408, 48, 'diamond'),
      P(36, 1442, 54, 'diamond', { slippery: true }),
      P(124, 1476, 48, 'diamond'),
      P(212, 1510, 48, 'diamond', { slippery: true }),
      P(300, 1544, 50, 'spring'),                              // 스프링 → 1648px 대로
      P(386, 1648, 46, 'diamond', { slippery: true }),
      P(298, 1682, 48, 'diamond'),
      P(210, 1716, 48, 'diamond', { cp: '첨탑 중턱 전망대' }),
      P(122, 1750, 48, 'glass', { slippery: true }),
      P(36, 1784, 54, 'diamond'),
      M(126, 1818, 50, 'elevator', 126, 1948, 40, 0.15),       // 고속 리프트 4 (130px · 40px/s)
      P(218, 1964, 48, 'diamond', { slippery: true }),
      P(310, 1998, 48, 'diamond'),
      P(384, 2020, 76, 'summit')
    ],
    coins: [
      C(83, 54), C(177, 88), C(270, 122), C(363, 156), C(270, 190), C(187, 326),
      C(100, 360), C(180, 394), C(266, 428), C(353, 462), C(260, 496), C(175, 632),
      C(87, 666), C(170, 700), C(255, 802), C(341, 836), C(426, 870), C(335, 904),
      C(233, 938), C(420, 972), C(329, 1006), C(236, 1040), C(148, 1074), C(63, 1108),
      C(149, 1142), C(236, 1176), C(325, 1210), C(412, 1210), C(328, 1356), C(236, 1390),
      C(146, 1424), C(63, 1458), C(148, 1492), C(236, 1526), C(325, 1560), C(409, 1664),
      C(322, 1698), C(234, 1732), C(146, 1766), C(63, 1800), C(151, 1834), C(242, 1980),
      C(334, 2014), C(422, 2036), C(248, 446), C(236, 820), C(128, 1442), C(316, 2032)
    ]
  };

  /* =========================================================
     STAGE 12 — 부르즈 할리파 (828m · 두바이)
     ========================================================= */
  var burj = {
    id: 'burj', no: 8, name: '부르즈 할리파', en: 'BURJ KHALIFA', city: '두바이',
    heightM: 828, heightPx: 2480,
    tagline: '두바이 스카이라인에서 구름을 뚫고 성층권 별빛 하늘로 — 세계 최고층 최종 스테이지',
    gimmicks: ['구름 위 체크포인트', '초고속 스카이 리프트', '성층권 제트기류'],
    parTime: 220, star3Time: 176,
    start: { x: 62, y: 0 },
    goal: { x: 416, y: 2480 },
    wind: null,
    windZones: [
      { yMin: 640, period: 5.2, duration: 1.8, first: 2.0, strength: 110, max: 30, warn: 0.8, label: '사막 돌풍' },
      { yMin: 1320, period: 4.4, duration: 2.0, first: 0.8, strength: 155, max: 42, warn: 0.8, label: '상층 강풍' },
      { yMin: 2040, period: 3.8, duration: 2.0, first: 0.4, strength: 175, max: 46, warn: 0.8, label: '제트기류' }
    ],
    bolts: [],
    tips: [
      { y: 60, text: '드디어 최종 스테이지! 스카이 리프트를 타고 구름 위로 올라가자' },
      { y: 660, text: '사막 돌풍이 불기 시작해요. 반대 키로 버티거나 대시로 뚫으세요' },
      { y: 1060, text: '구름층에 들어섰어요! 구름 위 전망대가 곧 나타납니다' },
      { y: 1340, text: '구름 위 성층권! 상층 강풍을 뚫고 별빛 첨탑으로!' },
      { y: 2060, text: '마지막 제트기류 구간! 최고층 전망대와 정상 깃발이 눈앞이에요' }
    ],
    platforms: [
      P(54, 38, 58, 'glass'),
      P(150, 72, 54, 'glass'),
      P(244, 106, 52, 'glass'),
      P(338, 140, 50, 'glass'),
      M(246, 174, 48, 'elevator', 246, 294, 26, 0),             // 스카이 리프트 1
      P(162, 310, 50, 'glass'),
      P(72, 344, 56, 'glass', { cp: '두바이 광장 전망대' }),
      P(156, 378, 48, 'glass', { slippery: true }),
      P(242, 412, 48, 'glass'),
      P(328, 446, 50, 'glass'),
      M(236, 480, 48, 'elevator', 236, 600, 28, 0.2),           // 스카이 리프트 2
      P(150, 616, 50, 'glass'),
      P(60, 650, 54, 'glass', { slippery: true }),
      P(146, 684, 48, 'glass'),
      P(232, 718, 48, 'glass'),
      P(318, 752, 50, 'glass'),
      P(404, 786, 46, 'glass', { slippery: true }),
      P(312, 820, 48, 'glass'),
      M(206, 854, 52, 'elevator', 312, 854, 20, 0.25),          // 가로 스카이 리프트
      P(396, 888, 48, 'glass'),
      P(304, 922, 50, 'glass', { slippery: true }),
      P(212, 956, 48, 'glass'),
      P(122, 990, 52, 'glass'),
      P(36, 1024, 54, 'glass', { cp: '클라우드 베이스' }),
      P(124, 1058, 50, 'cloud'),
      P(212, 1092, 48, 'cloud'),
      P(300, 1126, 50, 'cloud'),
      M(388, 1126, 48, 'elevator', 388, 1256, 28, 0.1),         // 구름 뚫는 스카이 리프트
      P(302, 1272, 52, 'cloud', { cp: '구름 위 전망대' }),
      P(212, 1306, 48, 'glass', { slippery: true }),
      P(122, 1340, 48, 'glass'),
      P(36, 1374, 54, 'glass'),
      P(124, 1408, 48, 'glass', { slippery: true }),
      P(212, 1442, 48, 'glass'),
      P(300, 1476, 50, 'glass'),
      M(388, 1476, 48, 'elevator', 388, 1606, 30, 0.2),         // 성층권 스카이 리프트
      P(300, 1622, 50, 'glass', { slippery: true }),
      P(210, 1656, 48, 'glass'),
      P(122, 1690, 48, 'glass'),
      P(36, 1724, 54, 'glass', { cp: '성층권 전망대' }),
      P(124, 1758, 48, 'glass', { slippery: true }),
      P(212, 1792, 48, 'glass'),
      P(300, 1826, 50, 'glass'),
      M(388, 1826, 48, 'elevator', 388, 1956, 30, 0.1),         // 스카이 리프트 6
      P(300, 1972, 50, 'glass', { slippery: true }),
      P(210, 2006, 48, 'glass'),
      P(122, 2040, 48, 'glass'),
      P(208, 2074, 48, 'glass', { slippery: true }),
      P(296, 2108, 48, 'glass'),
      P(384, 2142, 48, 'glass'),
      P(296, 2176, 50, 'glass', { slippery: true }),
      M(188, 2210, 48, 'elevator', 188, 2330, 26, 0.25),        // 최고층 스카이 리프트
      P(280, 2346, 50, 'glass', { cp: '최고층 전망대' }),
      P(370, 2380, 48, 'glass', { slippery: true }),
      P(282, 2414, 48, 'glass'),
      P(370, 2448, 48, 'glass'),
      P(378, 2480, 76, 'summit')
    ],
    coins: [
      C(83, 54), C(177, 88), C(270, 122), C(363, 156), C(270, 190),
      C(187, 326), C(100, 360), C(180, 394), C(266, 428), C(353, 462),
      C(260, 496), C(175, 632), C(87, 666), C(170, 700), C(256, 734),
      C(343, 768), C(427, 802), C(336, 836), C(432, 904), C(329, 938),
      C(236, 972), C(148, 1006), C(63, 1040), C(149, 1074), C(236, 1108),
      C(325, 1142), C(412, 1142), C(328, 1288), C(236, 1322), C(146, 1356),
      C(63, 1390), C(148, 1424), C(236, 1458), C(325, 1492), C(412, 1492),
      C(325, 1638), C(234, 1672), C(146, 1706), C(63, 1740), C(148, 1774),
      C(236, 1808), C(325, 1842), C(412, 1842), C(325, 1988), C(234, 2022),
      C(146, 2056), C(232, 2090), C(320, 2124), C(408, 2158), C(321, 2192),
      C(212, 2226), C(305, 2362), C(394, 2396), C(306, 2430), C(394, 2464),
      C(416, 2496)
    ]
  };

  /* =========================================================
     GAME MODES (게임모드 레지스트리 — 확장 가능)
     =========================================================
     Each entry is one toggleable mode. Players can switch on up to
     GAME_MODE_MAX modes at once; the sorted id combination becomes the
     progress key (no modes = 'normal', ['hard','thief'] = 'hard+thief').
     Progress is stored per key in save.modeProgress (normal keeps using
     the original top-level save.unlocked / save.best untouched).
     To add a new mode: push an entry here and handle its rules in game.js
     (its [id] gets a badge, an independent progress bucket and a card in
     the 🎮 게임모드 tab automatically). */
  var GAME_MODE_MAX = 2;
  /* 하드모드 낙사 판정 기준(px): 공중 최고점(airPeakY)에서 이만큼 이상 떨어져 착지하면 즉시 낙사.
     · 최대 점프 높이(기본 2단 점프 83.6px, 최강 점프 스킨 Lv.5 2단 점프 113.5px)보다 높아서
       제자리 점프가 빗나가 같은 발판에 다시 내려앉는 것은 안전.
     · 스프링 최대 높이(기본 130.9px)보다 낮아서 스프링을 놓치고 떨어지면 바로 낙사.
     · 12개 스테이지 정상 등반 경로의 최대 하강(기본 스킨 29.5px · 최강 점프 스킨 39.7px)보다 충분히 큼. */
  var HARD_FALL_LETHAL_PX = 120;
  var GAME_MODES = [
    { id: 'hard', name: '하드모드', en: 'HARD MODE', badge: '하드', icon: '♥', color: '#ff6a5a',
      desc: '목숨은 단 1개! 스킨의 하트 보너스도 무시되고, 체크포인트가 잠겨 부활 없이 한 번의 실수로 바로 실패합니다. 높은 곳에서 떨어지면 낙사합니다. 부르즈 할리파를 완주하면 별 머리 스킨을 영구 선물로 받습니다.',
      rules: ['목숨 1개 강제 (스킨 하트 보너스 무시)', '체크포인트 비활성 · 부활 없음', '1회 피격 · 낙하 시 즉시 실패', '높은 곳에서 추락 시 즉시 낙사 (' + HARD_FALL_LETHAL_PX + 'px 이상 · 발판 3~4칸 높이)', '부르즈 할리파 완주 시 별 머리 스킨 영구 지급'],
      maxHearts: 1, noCheckpoints: true, fallLethalPx: HARD_FALL_LETHAL_PX, rewardSkin: 'star' },
    { id: 'thief', name: '도둑모드', en: 'THIEF MODE', badge: '도둑', icon: '🎒', color: '#ffd23e',
      desc: '장착 스킨과 상관없이 도둑 스킨으로 플레이! 모든 스테이지에 순찰 경찰이 배치되며, 부르즈 할리파를 완주하면 도둑 스킨을 영구 선물로 받습니다.',
      rules: ['전용 도둑 스킨으로 플레이 (장착 스킨은 그대로 유지)', '순찰 경찰 — 접촉 시 피격 · 넉백 · 무적', '부르즈 할리파 완주 시 도둑 스킨 영구 지급'],
      forcedSkin: 'thief', police: true, rewardSkin: 'thief' },
    { id: 'tsunami', name: '쓰나미 모드', en: 'TSUNAMI MODE', badge: '쓰나미', icon: '🌊', color: '#3aa8ff',
      desc: '아래에서부터 거대한 쓰나미가 서서히 차올라요! 물이 발에 닿으면 익사해 하트를 잃고 직전 체크포인트로 돌아가며, 파도도 그 아래로 잠시 물러났다가 다시 밀려옵니다. 하드모드와 함께 켜면 물에 닿는 순간 바로 실패! 부르즈 할리파를 완주하면 물 등반가 스킨을 영구 선물로 받습니다.',
      rules: ['시작 후 잠시 유예 뒤 아래에서부터 물이 차오름', '물이 발에 닿으면 하트 1 감소 · 체크포인트로 복귀 (파도가 그 아래로 물러남)', '하드모드와 함께 켜면 익사 즉시 실패', '부르즈 할리파 완주 시 물 등반가 스킨 영구 지급'],
      tsunami: true, rewardSkin: 'water' },
    { id: 'invisible', name: '투명 모드', en: 'INVISIBLE MODE', badge: '투명', icon: '👻', color: '#c8d8ff',
      desc: '간혹 가다 보이는 불투명한 기준 블록을 제외한 모든 발판이 눈에 보이지 않아요! 불투명한 기준 블록 위에 서 있을 때만 나머지 발판이 반투명 실루엣으로 드러나니, 길을 확인하고 외운 뒤 점프해 올라가세요. 부르즈 할리파를 완주하면 반투명 유령 등반가 스킨(둥둥 활공 능력)을 영구 선물로 받습니다.',
      rules: ['불투명한 기준 블록을 제외한 모든 발판이 투명', '불투명한 기준 블록 위에 서 있을 때만 나머지 발판 실루엣이 보임', '공중이거나 투명 발판 위에 있을 때는 다시 보이지 않음 (충돌·물리 판정은 동일)', '부르즈 할리파 완주 시 유령 등반가 스킨 영구 지급 (반투명 · 활공 능력)'],
      invisible: true, rewardSkin: 'phantom' }
  ];
  /* =========================================================
     v1.3.0 신규 모드 상수
     =========================================================
     — 쓰나미 모드: heightPx / (parTime × floodParFactor) px/s 로 차오른다.
       시작 유예 graceSec 초 동안은 물이 가장 아래(altitude = minWaterY)에 머무른다.
       물이 발에 닿아 하트를 잃으면 직전 체크포인트보다 respawnResetBelow px 아래로
       파도가 물러났다가 다시 차오른다 (연속 익사 방지).
     — 투명 모드: 발판을 아래에서 위로 훑으며 '기준 블록에서 anchorBandPx 이상 높이'가
       되는 첫 발판(그리고 체크포인트 · 정상 발판)을 불투명한 기준 블록(anchor)으로 고른다.
       인덱스/좌표만으로 결정론적으로 정해져서 플레이할 때마다 바뀌지 않는다.
       Hidden(투명) 발판은 항상 기준 블록보다 anchorBandPx 보다 조금 낮게 있어서
       기준 블록 위에서 보이는 화면(±160px) 안에 들어온다. */
  var TSUNAMI_CONFIG = { graceSec: 4, floodParFactor: 1.35, respawnResetBelow: 100, minWaterY: -40, hurtMarginPx: 3 };
  var INVISIBLE_CONFIG = { anchorBandPx: 120 };
  function tsunamiSpeedForStage(stage) {
    if (!stage || !(stage.heightPx > 0) || !(stage.parTime > 0)) return 0;
    return stage.heightPx / (stage.parTime * TSUNAMI_CONFIG.floodParFactor);
  }
  function invisibleAnchors(stage) {
    var out = [];
    var lastY = 0;
    var list = (stage && stage.platforms) ? stage.platforms : [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      var isAnchor = !!(p && p.cp) || (p && p.kind === 'summit') || (p.y - lastY >= INVISIBLE_CONFIG.anchorBandPx);
      if (isAnchor) { out.push(i + 1); lastY = p.y; }
    }
    return out;
  }
  function getGameMode(id) {
    for (var i = 0; i < GAME_MODES.length; i++) if (GAME_MODES[i].id === id) return GAME_MODES[i];
    return null;
  }
  /* sorted, de-duplicated mode id combination → progress key ('normal' for none) */
  function modeKey(ids) {
    var list = [];
    (Array.isArray(ids) ? ids : []).forEach(function (id) {
      if (getGameMode(id) && list.indexOf(id) === -1) list.push(id);
    });
    if (!list.length) return 'normal';
    list.sort();
    return list.join('+');
  }

  /* =========================================================
     THIEF MODE — patrol police layout (deterministic, per stage)
     =========================================================
     Cops only pace on top of solid static platforms. They never stand
     on a checkpoint platform, directly above a checkpoint, on the intro
     rows right above the start, on springs/crumble beams or on the
     summit flag. That guarantees every tower stays climbable and no
     respawn/start point is ever camped. */
  var POLICE_H = 14;   /* collision height of a cop above the platform top */
  function buildPolice(stage) {
    var cps = stage.platforms.filter(function (p) { return !!p.cp; });
    var eligible = [];
    stage.platforms.forEach(function (p, i) {
      if (p.move) return;
      if (p.kind === 'summit' || p.kind === 'spring' || p.kind === 'crumble' || p.kind === 'megacrumble') return;
      if (p.w < 46) return;
      if (p.cp) return;
      if (p.y < 110) return;                /* calm intro rows above the start */
      if (p.y < 220 && p.x < stage.start.x + 90 && p.x + p.w > stage.start.x - 90) return;
      /* never directly above a checkpoint (same columns, within 110px higher) */
      for (var j = 0; j < cps.length; j++) {
        var c = cps[j];
        if (p.y > c.y && p.y - c.y <= 110 && p.x < c.x + c.w && p.x + p.w > c.x) return;
      }
      /* keep the summit flag area clear */
      if (p.y > stage.goal.y - 80 && p.x < stage.goal.x + 56 && p.x + p.w > stage.goal.x - 56) return;
      eligible.push({ p: p, index: i });
    });
    var count = Math.max(2, Math.min(6, Math.round(stage.heightPx / 420)));
    var chosen = [];
    for (var k = 0; k < count; k++) {
      var target = stage.heightPx * (k + 0.5) / count;
      var best = null, bestD = Infinity;
      for (var e = 0; e < eligible.length; e++) {
        var el = eligible[e];
        if (chosen.indexOf(el) !== -1) continue;
        var d = Math.abs(el.p.y - target) + (el.p.w < 50 ? 30 : 0);
        if (d < bestD) { bestD = d; best = el; }
      }
      if (best) chosen.push(best);
    }
    chosen.sort(function (a, b) { return a.p.y - b.p.y; });
    var out = [];
    chosen.forEach(function (el, idx) {
      var p = el.p;
      var margin = 6;
      var x1 = p.x + margin, x2 = p.x + p.w - margin;
      if (x2 - x1 < 12) return;
      out.push({
        x1: x1, x2: x2, y: p.y, platId: el.index + 1, h: POLICE_H,
        speed: 22 + (idx % 3) * 4 + (stage.no % 3) * 2,   /* 22..34 px/s — well below the 112 px/s climber */
        phase: +(((idx * 0.37) + (stage.no * 0.13)) % 1).toFixed(3)
      });
    });
    return out;
  }

  /* Height order (real-world metres):
     236 → 330 → 333 → 508 → 530 → 541 → 555 → 599 → 601 → 632 → 679 → 828 */
  var STAGES = [namsan, eiffel, tokyo, taipei, guangzhou, onewtc, lotte, pingan, makkah, shanghai, merdeka, burj];

  /* Numbering always follows the STAGES order so a single array change
     keeps stage numbers, unlock order, verifier and UI in sync. */
  STAGES.forEach(function (st, i) {
    st.no = i + 1;
    st.platforms.forEach(function (p) {
      if (p.kind === 'spring') p.spring = true;
      if (p.kind === 'crumble' || p.kind === 'megacrumble') p.crumble = true;
      if (p.kind === 'summit') p.summit = true;
    });
    st.police = buildPolice(st);
  });
  function policeForStage(stage) {
    if (!stage) return [];
    if (!stage.police) stage.police = buildPolice(stage);
    return stage.police;
  }

  /* =========================================================
     SHOP — coin wallet, skins (+ classic) & donation config
     =========================================================
     Coin rules (wallet is saved in localStorage under `wallet`):
       · every ★ picked up inside a stage goes straight into the wallet
         (coins already picked in a run stay in the wallet even if the run fails)
       · clearing a tower gives a bonus: first clear +40 ★, repeat clears +10 ★
     Older saves without `wallet` receive the sum of their best-run coins once. */
  var COIN_RULES = {
    perCoin: 1,
    firstClearBonus: 40,
    repeatClearBonus: 10
  };

  /* =========================================================
     SKIN ABILITIES & FUSION (합성)
     =========================================================
     Each shop skin carries a passive `ability` (classic = none, i.e. the
     EXACT original physics so verify/reachability.js stays 12/12 PASS).
     The pricier the skin, the stronger the passive. Owning duplicate copies
     lets you fuse (합성) them in the inventory: 1 extra copy → +1 level
     (max Lv.5) and every level adds a bit more:
       speedMul +0.01 · jumpMul +0.01 · windResist +0.05 · invulnMul +0.10
       iceGrip +0.08 · +1 bonus heart / +1 coin bonus every 2 levels. */
  var FUSION = {
    maxLevel: 5,
    maxCopies: 9,
    perLevel: { speedMul: 0.01, jumpMul: 0.01, windResist: 0.05, invulnMul: 0.10, iceGrip: 0.08, heartEvery: 2, coinEvery: 2 },
    caps: { windResist: 0.75, iceGrip: 0.90, invulnMul: 2.5, bonusHearts: 3, coinBonus: 3 }
  };

  var SKINS = [
    { id: 'classic', name: '기본 등반가', en: 'CLASSIC CLIMBER', price: 0, default: true,
      desc: '노란 모자와 청록 재킷, 빨간 목도리의 오리지널 등반가', colors: ['#ffd23e', '#3cc8e8', '#ee4a3c'] },
    /* ---- 코인 스킨 7종 (게임 코인 ★ 으로 구매 · 사본은 같은 가격) ---- */
    { id: 'knight', name: '황금 기사', en: 'GOLDEN KNIGHT', price: 60,
      desc: '금빛 판금 갑옷과 붉은 망토·깃털 투구, 등에 멘 황금 방패', colors: ['#ffd23e', '#e8483c', '#ffe9a6'],
      ability: { speedMul: 1.03, jumpMul: 1.03 } },
    { id: 'parka', name: '겨울 파카 등반가', en: 'WINTER PARKA', price: 90,
      desc: '복슬복슬 털 후드 파카와 청록 목도리, 방한 부츠', colors: ['#e8683a', '#fff2d8', '#38c8c0'],
      ability: { jumpMul: 1.04, iceGrip: 0.5 } },
    { id: 'ninja', name: '그림자 닌자', en: 'SHADOW NINJA', price: 120,
      desc: '밤빛 닌자복과 붉은 머리띠·복면, 살금살금 등반', colors: ['#2a3060', '#e8384a', '#f0c8a0'],
      ability: { speedMul: 1.06, invulnMul: 1.3 } },
    { id: 'astro', name: '우주비행사', en: 'ASTRONAUT', price: 150,
      desc: '반짝이는 버블 헬멧과 산소 탱크, 무중력 같은 등반', colors: ['#f4f6ff', '#7fd8ff', '#ff8a2a'],
      ability: { jumpMul: 1.07, windResist: 0.3 } },
    { id: 'cyber', name: '네온 사이버 등반가', en: 'NEON CYBER', price: 200,
      desc: '네온 모히칸과 발광 바이저, 사이버펑크 재킷', colors: ['#ff2fa8', '#00f0ff', '#8affa0'],
      ability: { speedMul: 1.08, coinBonus: 1, iceGrip: 0.5 } },
    { id: 'wizard', name: '별빛 마법사', en: 'STAR WIZARD', price: 260,
      desc: '보랏빛 별 무늬 뾰족 모자와 수염, 반짝이는 별 지팡이', colors: ['#6a3cc8', '#ffe14a', '#f4f0ff'],
      ability: { jumpMul: 1.09, windResist: 0.45, invulnMul: 1.4 } },
    { id: 'pirate', name: '해적 선장', en: 'PIRATE CAPTAIN', price: 320,
      desc: '삼각 해적 모자와 안대, 금단추 붉은 코트의 바다 사나이', colors: ['#b83030', '#1c2440', '#ffd23e'],
      ability: { speedMul: 1.10, coinBonus: 1, bonusHearts: 1 } },
    /* ---- 코인 스킨 +3종 (기존 최고가 해적 선장 ★320 위 티어 — 비쌀수록 더 좋은 능력치) ---- */
    { id: 'phoenix', name: '피닉스', en: 'SUN PHOENIX', price: 360,
      desc: '재처럼 살아나는 태양 깃털과 불꽃 날개, 황금 볏의 불사조 등반가', colors: ['#ff7a1a', '#ffd23e', '#e8382a'],
      ability: { speedMul: 1.10, jumpMul: 1.09, coinBonus: 1 } },
    { id: 'cosmic', name: '성운 탐험가', en: 'COSMIC VOYAGER', price: 420,
      desc: '별가루가 흐르는 성운 투구와 별자리 망토, 은하 나침반을 든 우주 탐험가', colors: ['#3a2a8a', '#8a5aff', '#4ad8ff'],
      ability: { jumpMul: 1.11, windResist: 0.45, coinBonus: 1 } },
    { id: 'emperor', name: '크로노 엠퍼러', en: 'CHRONO EMPEROR', price: 480,
      desc: '시간의 톱니 왕관과 황금 시계태엽 갑옷, 빛나는 모래시계를 든 시간의 황제', colors: ['#ffd23e', '#7a4ad8', '#fff2b8'],
      ability: { speedMul: 1.11, jumpMul: 1.10, coinBonus: 1 } },
    /* ---- 프리미엄(유료) 스킨 6종 — 각 ₩500, 해금 코드로 영구 해금 · 사본은 ★500 ---- */
    { id: 'royal', name: '왕실 황금 기사', en: 'ROYAL GOLDEN KNIGHT', price: 500, dupPrice: 500, premium: true,
      desc: '왕관과 로열 블루 망토, 빛나는 황금 대검을 든 왕실 근위대', colors: ['#ffd23e', '#2a5ad8', '#fff2b8'],
      ability: { speedMul: 1.12, jumpMul: 1.10, coinBonus: 1 } },
    { id: 'celestial', name: '천상의 날개 등반가', en: 'CELESTIAL WINGED', price: 500, dupPrice: 500, premium: true,
      desc: '반짝 후광과 은빛 깃털 날개, 별가루가 흩날리는 천상의 등반가', colors: ['#eaf2ff', '#ffe14a', '#a8c0f0'],
      ability: { jumpMul: 1.12, windResist: 0.5, bonusHearts: 1, invulnMul: 1.5 } },
    { id: 'dragon', name: '불꽃 드래곤 등반가', en: 'FLAME DRAGON', price: 500, dupPrice: 500, premium: true,
      desc: '뿔 달린 드래곤 후드와 불꽃 날개·꼬리, 황금 눈의 전설의 등반가', colors: ['#e8382a', '#ff9a2a', '#ffe14a'],
      ability: { speedMul: 1.14, jumpMul: 1.12, coinBonus: 1, bonusHearts: 1, windResist: 0.4 } },
    /* ---- 프리미엄(유료) 스킨 +3종 — 각 ₩500, 서버 1회용 해금 코드로 영구 해금 · 사본은 ★500 ---- */
    { id: 'eclipse', name: '월식 암흑 기사', en: 'ECLIPSE DARK KNIGHT', price: 500, dupPrice: 500, premium: true,
      desc: '검은 해 일식 후광이 떠오른 월식 투구와 흑요석 판금 갑옷, 보랏빛 달 조각 검을 든 기사', colors: ['#241a3a', '#8a4aff', '#ffd23e'],
      ability: { speedMul: 1.15, jumpMul: 1.12, coinBonus: 1, bonusHearts: 1, windResist: 0.45 } },
    { id: 'valkyrie', name: '천공의 발키리', en: 'SKY VALKYRIE', price: 500, dupPrice: 500, premium: true,
      desc: '날개 달린 은빛 투구와 백금 갑옷, 하늘을 가르는 청금빛 창을 든 전장의 발키리', colors: ['#eaf2ff', '#3cc8e8', '#ffd23e'],
      ability: { speedMul: 1.15, jumpMul: 1.12, bonusHearts: 1, coinBonus: 1, invulnMul: 1.6, iceGrip: 0.5 } },
    { id: 'seraph', name: '세라핌 대천사', en: 'SERAPH ARCHANGEL', price: 500, dupPrice: 500, premium: true,
      desc: '여섯 날개와 황금 후광, 성화가 타오르는 성스러운 갑옷을 두른 대천사', colors: ['#fff6cf', '#ffb23e', '#7fd8ff'],
      ability: { speedMul: 1.16, jumpMul: 1.12, windResist: 0.55, bonusHearts: 1, coinBonus: 1, invulnMul: 1.6, iceGrip: 0.5 } },
    /* ---- 보상 전용 스킨 — 상점에서 판매하지 않으며, 도둑모드로 부르즈 할리파를 완주하면 영구 지급 ---- */
    { id: 'thief', name: '그림자 도둑', en: 'SHADOW THIEF', price: 0, reward: true, rewardMode: 'thief',
      desc: '검은 비니와 복면, 줄무늬 도둑 상의, 등에 멘 작은 보따리 — 도둑모드 완주 선물 (상점 미판매)', colors: ['#181a26', '#e8e8f0', '#b08040'] },
    /* ---- 보상 전용 스킨 — 상점에서 판매하지 않으며, 하드모드로 부르즈 할리파를 완주하면 영구 지급 ---- */
    { id: 'star', name: '별 머리 등반가', en: 'STARHEAD CLIMBER', price: 0, reward: true, rewardMode: 'hard', giftName: '별 머리 스킨',
      desc: '반짝이는 황금빛 별 머리와 밤하늘빛 재킷, 혜성 목도리 — 하드모드 완주 선물 (상점 미판매)', colors: ['#ffd93e', '#5a48c8', '#4ad8ff'] },
    /* ---- 보상 전용 스킨 — 상점에서 판매하지 않으며, 쓰나미모드로 부르즈 할리파를 완주하면 영구 지급 ---- */
    { id: 'water', name: '물 등반가', en: 'WATER CLIMBER', price: 0, reward: true, rewardMode: 'tsunami', giftName: '물 등반가 스킨',
      desc: '파도 왕관과 물방울 머리의 반짝이는 물 등반가, 물결 망토와 거품 목걸이 — 쓰나미모드 완주 선물 (상점 미판매)', colors: ['#4ad8ff', '#1c6ad8', '#eafcff'] },
    /* ---- 보상 전용 스킨 — 상점에서 판매하지 않으며, 투명모드로 부르즈 할리파를 완주하면 영구 지급 ----
       특수 능력: glide (낙하 중력 45% 감소 · 최대 낙하 속도 완화) — 둥둥 떠내려오는 활공 */
    { id: 'phantom', name: '유령 등반가', en: 'PHANTOM CLIMBER', price: 0, reward: true, rewardMode: 'invisible', giftName: '유령 등반가 스킨',
      desc: '반투명한 푸른 유령 몸과 도깨비불, 낙하할 때 천천히 둥둥 떠내려오는 활공 능력(낙하 중력 45% 감소 · 최대 낙하 속도 완화) — 투명모드 완주 선물 (상점 미판매)',
      colors: ['#c8e8ff', '#7a5aff', '#8affea'], ability: { glide: 0.55 } }
  ];

  var SKIN_BY_ID_INTERNAL = {};
  SKINS.forEach(function (s) { SKIN_BY_ID_INTERNAL[s.id] = s; });

  /* Resolved passive ability for a skin at a fusion level (1..FUSION.maxLevel). */
  function resolveAbility(skinId, level) {
    var skin = SKIN_BY_ID_INTERNAL[skinId] || SKIN_BY_ID_INTERNAL.classic;
    var lv = Math.max(1, Math.min(FUSION.maxLevel, Math.floor(Number(level) || 1)));
    var base = (skin && skin.ability) || {};
    var pl = FUSION.perLevel, caps = FUSION.caps;
    var d = lv - 1;
    var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
    return {
      id: skin ? skin.id : 'classic',
      name: skin ? skin.name : '기본 등반가',
      level: lv,
      speedMul: 1 + Math.max(0, ((base.speedMul || 1) - 1) + pl.speedMul * d),
      jumpMul: 1 + Math.max(0, ((base.jumpMul || 1) - 1) + pl.jumpMul * d),
      windResist: clamp((base.windResist || 0) + pl.windResist * d, 0, caps.windResist),
      invulnMul: clamp((base.invulnMul || 1) + pl.invulnMul * d, 1, caps.invulnMul),
      iceGrip: clamp((base.iceGrip || 0) + pl.iceGrip * d, 0, caps.iceGrip),
      bonusHearts: clamp((base.bonusHearts || 0) + Math.floor(d / pl.heartEvery), 0, caps.bonusHearts),
      coinBonus: clamp((base.coinBonus || 0) + Math.floor(d / pl.coinEvery), 0, caps.coinBonus),
      /* v1.3.0 — 활공(glide): 낙하(vy<0) 중 중력 배율. 1 = 일반, 0.55 = 낙하 중력 45% 감소.
         기본 스킨은 모두 1(일반 물리)이라 도달성 검증에 영향이 없다. */
      glide: clamp((base.glide !== undefined && base.glide !== null) ? Number(base.glide) || 1 : 1, 0.3, 1)
    };
  }

  /* Premium (유료) skins — ₩500 each.
       1. ”구매 ₩500”을 누르면 paymentUrl(비워 두면 DONATION_CONFIG.url)을 새 탭으로 열어 금액(500)을 함께 전달합니다.
       2. 입금 확인 후 받은 ”해금 코드”를 카드의 입력창에 넣으면 그 스킨이 영구 해금됩니다.
     해금 코드 검증 방식은 두 가지입니다:
       [A] 서버 검증 모드 — redeemApiUrl 에 Cloudflare Worker 주소가 들어 있을 때 (실제 판매용)
           코드를 <redeemApiUrl>/redeem 으로 POST { code, skinId } 하여 서버가 1회용 여부를 확인합니다.
           사용된 코드는 서버가 409로 거절하므로 코드 한 개를 한 사람만 쓸 수 있습니다.
           (서버 코드·설정법은 tower-climb-cloudflare-worker/ 폴더의 README_서버_설정법.md 참고)
       [B] 로컬 검증 모드 — redeemApiUrl 이 비어 있을 때 (오프라인 · 테스트용 폴백)
           앞뒤 공백 제거 + 대문자 정규화 후 SHA-256 해시 비교:
       · codes / skinCodes        : (하위 호환용) 평문 코드 목록 — 기본값은 비워 둡니다(평문 노출 0).
       · codeHashes               : 모든 프리미엄 스킨에 통용되는 공용 코드의 SHA-256 해시 목록
       · skinCodeHashes           : 스킨별 전용 코드의 SHA-256 해시 목록 (스킨 id 별 배열)
       · 해시는 브라우저 콘솔에서 TOWER_HASH('내비밀코드') 로 뽑아 붙여 넣습니다 (소문자 64자리).
       · 다른 결제 링크를 쓰려면 paymentUrl 에 카카오페이/토스/Ko-fi 주소를 넣으세요(비우면 DONATION_CONFIG.url 사용). */
  var PREMIUM_CONFIG = {
    priceKRW: 500,
    paymentUrl: 'https://is.gd/buyskin',
    /* 1회용 코드 검증 서버(Cloudflare Workers) 주소 — 오이언님의 실제 운영 Worker.
       예: 'https://tower-climb-redeem.내닉네임.workers.dev' (끝의 / 는 자동 정리)
       이 주소로 <주소>/redeem · <주소>/leaderboard · <주소>/auth/* · <주소>/save 가 연결됩니다.
       비워 두면 위 codeHashes / skinCodeHashes 기반 로컬 검증(테스트·오프라인)으로 폴백합니다. */
    redeemApiUrl: 'https://tower-api.netso.win',
    codes: [],
    skinCodes: { royal: [], celestial: [], dragon: [], eclipse: [], valkyrie: [], seraph: [] },
    /* 기본 코드 해시는 비워 둡니다. (예전 테스트 코드 TOWER500 해시는 제거 — 이제 서버에서 발급한 1회용 코드만 해금됩니다.)
       로컬 해시 폴백을 직접 쓰려면 TOWER_HASH('내코드') 로 뽑은 값을 여기에 넣으세요. */
    codeHashes: [],
    skinCodeHashes: { royal: [], celestial: [], dragon: [], eclipse: [], valkyrie: [], seraph: [] },
    memo: '세계 타워 오르기 프리미엄 스킨'
  };

  /* Donation (후원하기) configuration — edit this one object to hook up a real link.
     · url: leave '' to show the "not configured yet" notice.
            e.g. 'https://qr.kakaopay.com/...' (카카오페이), 'https://toss.me/...' (토스),
                 'https://ko-fi.com/...' (Ko-fi), 'https://paypal.me/...'
     · {amount} placeholder is replaced with the chosen amount; without a placeholder
       the amount is appended as ?<amountParam>=<amount> (e.g. ?amount=3000).
     · amountParam: set to false/null to send the bare url without any amount parameter. */
  var DONATION_CONFIG = {
    url: '',
    provider: '카카오페이 · 토스 · Ko-fi',
    presets: [1000, 3000, 5000, 10000],
    defaultAmount: 3000,
    amountParam: 'amount',
    recipient: '',
    memo: '세계 타워 오르기 후원'
  };

  /* =========================================================
     물감 (PAINTS) · 장착 아이템 (ITEMS) · 부가 기능 (ADDONS)
     =========================================================
     ── 물감(Paint) ──
       코인(★)으로 색을 하나씩 구매해 인벤토리에서 내 스킨의 부위별 색을 바꿉니다.
       · cap    : 모자·머리 포인트 (스프라이트 c / C 글자)
       · jacket : 재킷·의상        (스프라이트 j / J 글자)
       · scarf  : 목도리·포인트    (스프라이트 r / R 글자)
       paintColors 는 { cap: paintId|null, jacket: paintId|null, scarf: paintId|null } —
       null 이면 그 스킨 본연의 기본 색입니다. (기본 색으로 되돌리기 = 모두 null)
     ── 장착 아이템(ITEMS) ──
       꾸미기 전용 액세서리. 능력치·도달성에 영향을 주지 않습니다.
       slot: 'hat'(머리, 1개) · 'back'(등/망토, 1개) — 한 슬롯에 1개만 착용 (equippedItems).
     ── 부가 기능(ADDONS) ──
       상점에서 코인으로 영구 설치(installedAddons)하는 기능 레지스트리.
       새 부가 기능은 이 배열에 항목을 추가하고 ui.js 의 renderAddons / 동작을 연결하면 됩니다. */
  var PAINT_PARTS = [
    { id: 'cap', name: '모자 · 머리 포인트', short: '모자', desc: '모자·투구·머리 장식의 색을 바꿔요' },
    { id: 'jacket', name: '재킷 · 의상', short: '재킷', desc: '재킷·상의의 주 색을 바꿔요' },
    { id: 'scarf', name: '목도리 · 포인트', short: '목도리', desc: '목도리·장식 띠의 색을 바꿔요' }
  ];
  var PAINTS = [
    { id: 'ruby', name: '루비 레드', en: 'RUBY RED', price: 40, color: '#e8283c', shade: '#a01424', light: '#ff6a78' },
    { id: 'ocean', name: '오션 블루', en: 'OCEAN BLUE', price: 40, color: '#2478e8', shade: '#1248a0', light: '#6ab0ff' },
    { id: 'emerald', name: '에메랄드', en: 'EMERALD', price: 40, color: '#1fb86a', shade: '#0e7840', light: '#6ae8a0' },
    { id: 'violet', name: '바이올렛', en: 'VIOLET', price: 50, color: '#8848e8', shade: '#5224a8', light: '#b88aff' },
    { id: 'sunset', name: '선셋 오렌지', en: 'SUNSET ORANGE', price: 50, color: '#ff7a28', shade: '#c0480c', light: '#ffb060' },
    { id: 'sakura', name: '벚꽃 핑크', en: 'SAKURA PINK', price: 50, color: '#ff8ab8', shade: '#c85080', light: '#ffc0d8' },
    { id: 'mint', name: '민트', en: 'MINT', price: 50, color: '#4ae8c8', shade: '#1a9c88', light: '#9affea' },
    { id: 'ivory', name: '아이보리 화이트', en: 'IVORY WHITE', price: 60, color: '#f4f0e0', shade: '#b8b09a', light: '#ffffff' },
    { id: 'gold', name: '골드', en: 'GOLD', price: 70, color: '#ffd23e', shade: '#c08a14', light: '#fff2a0' },
    { id: 'obsidian', name: '옵시디언 블랙', en: 'OBSIDIAN BLACK', price: 70, color: '#2a2c3a', shade: '#10111c', light: '#555a78' }
  ];
  var ITEM_SLOTS = [
    { id: 'hat', name: '머리', en: 'HAT', icon: '🎩' },
    { id: 'back', name: '등 · 망토', en: 'BACK', icon: '🧣' }
  ];
  var ITEMS = [
    { id: 'cap', slot: 'hat', name: '캡 모자', en: 'BASEBALL CAP', price: 80,
      desc: '빨간 챙과 흰 앞면 패치가 달린 클래식 캡 모자', colors: ['#e8384a', '#ffffff', '#1c2440'] },
    { id: 'beret', slot: 'hat', name: '베레모', en: 'ARTIST BERET', price: 110,
      desc: '톡 쏟아지는 자줏빛 베레모와 작은 꼭지', colors: ['#8a3ad0', '#c88aff', '#3a1a6a'] },
    { id: 'headphones', slot: 'hat', name: '헤드폰', en: 'HEADPHONES', price: 130,
      desc: '머리를 감싸는 네온 헤드폰 — 리듬에 맞춰 반짝여요', colors: ['#00f0ff', '#ff2fa8', '#1c2440'] },
    { id: 'explorer', slot: 'hat', name: '탐험가 헬멧', en: 'EXPLORER HELMET', price: 150,
      desc: '사파리 탐험가의 카키색 헬멧과 고글', colors: ['#c8a860', '#8a6a2a', '#3a2a12'] },
    { id: 'crown', slot: 'hat', name: '왕관', en: 'ROYAL CROWN', price: 200,
      desc: '보석이 박힌 황금 왕관 — 어디서나 주인공처럼', colors: ['#ffd23e', '#ff4a5a', '#4a9aff'] },
    { id: 'red_cape', slot: 'back', name: '빨간 망토', en: 'RED CAPE', price: 120,
      desc: '바람에 펄럭이는 영웅의 빨간 망토', colors: ['#e8382a', '#a01818', '#ff7a6a'] },
    { id: 'star_cape', slot: 'back', name: '별빛 망토', en: 'STARLIGHT CAPE', price: 180,
      desc: '별이 반짝이는 밤하늘빛 망토', colors: ['#2a3a9a', '#4ad8ff', '#ffe14a'] },
    { id: 'wings', slot: 'back', name: '작은 날개', en: 'TINY WINGS', price: 220,
      desc: '하늘하늘 퍼덕이는 깃털 천사 날개', colors: ['#ffffff', '#c8d8ff', '#ffd23e'] },
    { id: 'jetpack', slot: 'back', name: '제트팩', en: 'JETPACK', price: 260,
      desc: '등에 멘 금속 제트팩 — 불꽃이 솟구쳐요!', colors: ['#9aa8c8', '#ff8a2a', '#ffd23e'] }
  ];
  var ADDONS = [
    { id: 'speed_ranking', name: '스피드 랭킹', en: 'SPEED RANKING', icon: '🏆', price: 100,
      desc: '타워 선택 화면의 모든 게임모드 × 타워 카드에 🏆 스피드 랭킹 아이콘을 설치합니다. 아이콘을 누르면 그 모드 · 타워의 최단 클리어 기록 순위표가 열려요.',
      features: [
        '모드 × 타워 카드마다 🏆 스피드 랭킹 아이콘 표시',
        '순위 · 닉네임 · 기록 · 별 · 날짜가 담긴 최단 클리어 순위표',
        '기기 내 상위 10개 기록 자동 저장 (오프라인에서도 즉시 동작)',
        '서버 연결 시 전체 유저 상위 20명 랭킹 + 내 기록 자동 등록'
      ],
      localLimit: 10, serverLimit: 20 },
    { id: 'custom_stage', name: '나만의 스테이지 만들기', en: 'CUSTOM STAGE BUILDER', icon: '🛠️', price: 200,
      requiresAccount: true, toggleable: true, maxSlots: 3,
      desc: '내가 직접 블록을 놓아 나만의 스테이지를 만들고 공유 링크로 친구에게 보여 줄 수 있습니다. 계정 연동 후 설치할 수 있으며, 켜고 끄기(ON/OFF)로 보관소를 보이게 하거나 숨길 수 있어요.',
      features: [
        '계정 연동 필요 · 200 코인으로 영구 설치 후 ON/OFF 토글',
        '켜면 12번 부르즈 할리파 바로 다음에 「나만의 스테이지 보관소」 카드 표시',
        '보관소에 내 스테이지 최대 3개 저장 (계정 서버와 자동 연동)',
        '8종 블록(일반 · 이동 · 수직 이동 · 스프링 · 부서지는 발판 · 가시 · 체크포인트 · 정상) + 에디터',
        '타워 이름 · 타워 디자인 8종 · 배경 6종 설정, 우측 상단 공유 버튼으로 링크 복사'
      ] }
  ];

  /* =========================================================
     CUSTOM STAGE (나만의 스테이지 만들기) — 그리드 · 테마 · 빌더
     =========================================================
     서버(tower-climb-selfhosted-server/server.py)의 CUSTOM_STAGE_* 상수와 같은 값입니다.
     블록 좌표는 그리드 칸 단위: x = 0..cols-1 (왼쪽), y = 1..maxRows (지면 위로 쌓이는 높이),
     w = 가로 칸 수(1..maxWidth), span = 이동 발판의 왕복 거리(칸). */
  var CUSTOM_STAGE_CONFIG = {
    grid: 20, cols: 24, maxRows: 50, maxBlocks: 200, maxTitle: 24,
    maxWidth: 4, maxSpan: 12, defaultSpan: 4, defaultWidth: 2,
    moverSpeed: 24, moverDwell: 0.6,
    startX: 60,
    blockTypes: [
      { id: 'solid', name: '일반 발판', short: '일반', icon: '🧱', wide: true, desc: '밟고 올라가는 기본 발판' },
      { id: 'moving', name: '이동 발판', short: '이동', icon: '↔', wide: true, desc: '좌우로 왕복하는 발판' },
      { id: 'elevator', name: '수직 이동 발판', short: '승강기', icon: '↕', wide: true, desc: '위아래로 왕복하는 리프트' },
      { id: 'spring', name: '스프링 발판', short: '스프링', icon: '🟨', wide: true, desc: '밟으면 높이 튀어 오르는 발판' },
      { id: 'crumble', name: '부서지는 발판', short: '부서짐', icon: '🪵', wide: true, desc: '밟으면 잠시 뒤 부서졌다 다시 생겨요' },
      { id: 'spike', name: '가시 블록', short: '가시', icon: '⚠', wide: true, desc: '닿으면 하트를 잃는 위험 블록' },
      { id: 'checkpoint', name: '체크포인트 깃발', short: '체크포인트', icon: '🚩', wide: true, desc: '여기서부터 다시 시작 (하드모드에서는 잠김)' },
      { id: 'goal', name: '정상 깃발', short: '정상', icon: '🏁', wide: true, desc: '스테이지 클리어 지점 (한 스테이지에 1개)' }
    ],
    designs: [
      { id: 'namsan_brick', name: '남산 벽돌', en: 'NAMSAN BRICK', pattern: 'brick',
        colors: { top: '#ffe9d2', body: '#b8553a', dark: '#6e2c1c', accent: '#ffd6a8', hi: '#fff4e6' } },
      { id: 'eiffel_iron', name: '에펠 철골', en: 'EIFFEL IRON', pattern: 'truss',
        colors: { top: '#ffe6a0', body: '#b8782a', dark: '#6a3e10', accent: '#ffd66a', hi: '#fff2c8' } },
      { id: 'tokyo_orange', name: '도쿄 주황', en: 'TOKYO ORANGE', pattern: 'stripe',
        colors: { top: '#fff4ea', body: '#f0642c', dark: '#9a2c10', accent: '#ffe0c8', hi: '#ffffff' } },
      { id: 'taipei_jade', name: '타이베이 청옥', en: 'TAIPEI JADE', pattern: 'jade',
        colors: { top: '#d8ffe4', body: '#2c8c60', dark: '#124a32', accent: '#ffd66a', hi: '#b8f8cc' } },
      { id: 'lotte_glass', name: '롯데 유리', en: 'LOTTE GLASS', pattern: 'glass',
        colors: { top: '#eafcff', body: '#3a78c8', dark: '#16306a', accent: '#9fe6ff', hi: '#ffffff' } },
      { id: 'makkah_gold', name: '메카 황금', en: 'MAKKAH GOLD', pattern: 'gold',
        colors: { top: '#fff2cc', body: '#c8902c', dark: '#6e4a12', accent: '#ffe07a', hi: '#fff8dc' } },
      { id: 'shanghai_spiral', name: '상하이 나선', en: 'SHANGHAI SPIRAL', pattern: 'spiral',
        colors: { top: '#e0f2ff', body: '#4a5cc8', dark: '#1c2470', accent: '#8fb8ff', hi: '#ffffff' } },
      { id: 'burj_silver', name: '부르즈 은빛', en: 'BURJ SILVER', pattern: 'silver',
        colors: { top: '#ffffff', body: '#a8b8d8', dark: '#4a5c84', accent: '#dfeaff', hi: '#f4f8ff' } }
    ],
    backgrounds: [
      { id: 'seoul_sunset', name: '서울 노을', en: 'SEOUL SUNSET',
        sky: ['#221a5c', '#4a2478', '#8a3474', '#d05a6a', '#ff9a5a', '#ffd28a'], starSeed: 11, starCount: 30, starMax: 120,
        sun: { x: 388, y: 76, r: 17, col: '#ffe1a0', glow: '#ffb46a' }, cloud: ['#c86a7a', '#8a3a68'],
        skyline: { seed: 301, n: 22, minH: 22, maxH: 78, col: '#1c1648', roof: '#2c2260', warm: '#ffd98a', cool: '#8fd0ff', lit: 0.42, neon: false } },
      { id: 'paris_night', name: '파리 밤하늘', en: 'PARIS NIGHT',
        sky: ['#04061c', '#080e30', '#0f1a48', '#18266a', '#22347c'], starSeed: 22, starCount: 80, starMax: 220,
        moon: { x: 104, y: 52, r: 14, col: '#fff4cc', shade: '#18266a' }, cloud: ['#2a3a70', '#1a2650'],
        skyline: { seed: 302, n: 24, minH: 18, maxH: 62, col: '#0c1438', roof: '#1a2456', warm: '#ffd98a', cool: '#9fd8ff', lit: 0.34, neon: false } },
      { id: 'desert_dusk', name: '사막 해질녘', en: 'DESERT DUSK',
        sky: ['#241238', '#4a1c48', '#8a2c4c', '#d0544a', '#f08a4a', '#ffd48a'], starSeed: 33, starCount: 24, starMax: 90,
        sun: { x: 132, y: 86, r: 21, col: '#ffe6a0', glow: '#ff9a4a' }, cloud: ['#b85a5a', '#7a2c48'],
        skyline: { seed: 303, n: 20, minH: 12, maxH: 40, col: '#4a2a3a', roof: '#6a3c44', warm: '#ffd98a', cool: '#ffb87a', lit: 0.25, neon: false } },
      { id: 'stratosphere', name: '성층권 별빛', en: 'STRATOSPHERE STARS',
        sky: ['#01020c', '#050a28', '#0c1450', '#182270', '#2a3a94'], starSeed: 44, starCount: 140, starMax: 270,
        moon: { x: 398, y: 46, r: 16, col: '#f4f6ff', shade: '#0c1450' }, cloud: ['#2a3a78', '#16224f'],
        skyline: null },
      { id: 'cloud_dawn', name: '구름 위 새벽', en: 'ABOVE THE CLOUDS',
        sky: ['#141e60', '#2a4a98', '#5a7ad0', '#c89ab8', '#ffc8a8', '#ffe6c8'], starSeed: 55, starCount: 36, starMax: 100,
        sun: { x: 356, y: 104, r: 19, col: '#fff2c8', glow: '#ffb87a' }, cloud: ['#fff0e8', '#c8b8e0'], cloudDense: true,
        skyline: null },
      { id: 'neon_city', name: '네온 야경', en: 'NEON CITY',
        sky: ['#05051c', '#100836', '#1e1054', '#341a78', '#4a248c'], starSeed: 66, starCount: 60, starMax: 160,
        moon: { x: 92, y: 48, r: 13, col: '#f0d8ff', shade: '#1e1054' }, cloud: ['#3a2470', '#22144a'],
        skyline: { seed: 304, n: 28, minH: 30, maxH: 110, col: '#0c0c2c', roof: '#1c1c50', warm: '#ffe14a', cool: '#5ae0ff', lit: 0.36, neon: true } }
    ]
  };
  var CUSTOM_STAGE_BLOCK_IDS = CUSTOM_STAGE_CONFIG.blockTypes.map(function (b) { return b.id; });
  var CUSTOM_STAGE_DESIGN_IDS = CUSTOM_STAGE_CONFIG.designs.map(function (d) { return d.id; });
  var CUSTOM_STAGE_BG_IDS = CUSTOM_STAGE_CONFIG.backgrounds.map(function (b) { return b.id; });

  function customDesignMeta(id) {
    for (var i = 0; i < CUSTOM_STAGE_CONFIG.designs.length; i++) if (CUSTOM_STAGE_CONFIG.designs[i].id === id) return CUSTOM_STAGE_CONFIG.designs[i];
    return CUSTOM_STAGE_CONFIG.designs[0];
  }
  function customBgMeta(id) {
    for (var i = 0; i < CUSTOM_STAGE_CONFIG.backgrounds.length; i++) if (CUSTOM_STAGE_CONFIG.backgrounds[i].id === id) return CUSTOM_STAGE_CONFIG.backgrounds[i];
    return CUSTOM_STAGE_CONFIG.backgrounds[0];
  }
  function customBlockMeta(type) {
    for (var i = 0; i < CUSTOM_STAGE_CONFIG.blockTypes.length; i++) if (CUSTOM_STAGE_CONFIG.blockTypes[i].id === type) return CUSTOM_STAGE_CONFIG.blockTypes[i];
    return null;
  }
  /* 클라이언트 쪽 블록 정리 (서버 validate_custom_stage 와 같은 규칙) */
  function normalizeCustomBlock(raw) {
    var cfg = CUSTOM_STAGE_CONFIG;
    if (!raw || typeof raw !== 'object') return null;
    var type = String(raw.type || '').toLowerCase();
    var meta = customBlockMeta(type);
    if (!meta) return null;
    var x = Math.floor(Number(raw.x));
    var y = Math.floor(Number(raw.y));
    var w = (raw.w === undefined || raw.w === null || raw.w === '') ? (meta.wide ? cfg.defaultWidth : 1) : Math.floor(Number(raw.w));
    if (!isFinite(x) || !isFinite(y) || !isFinite(w)) return null;
    w = Math.max(1, Math.min(cfg.maxWidth, w));
    if (x < 0 || y < 1 || y > cfg.maxRows) return null;
    if (x + w > cfg.cols) { w = cfg.cols - x; if (w < 1) return null; }
    /* 이동 발판은 왕복 거리(≥1칸)까지 범위 안에 들어야 서버 검증을 통과 */
    if (type === 'moving') {
      var room = cfg.cols - x;
      if (room < 2) return null;
      if (w > room - 1) w = room - 1;
    } else if (type === 'elevator') {
      if (y >= cfg.maxRows) return null;
    }
    var out = { type: type, x: x, y: y, w: w };
    if (type === 'moving' || type === 'elevator') {
      var span = (raw.span === undefined || raw.span === null || raw.span === '') ? cfg.defaultSpan : Math.floor(Number(raw.span));
      if (!isFinite(span)) span = cfg.defaultSpan;
      var maxSpan = (type === 'moving') ? (cfg.cols - x - w) : (cfg.maxRows - y);
      span = Math.max(1, Math.min(cfg.maxSpan, maxSpan, span));
      out.span = span;
    }
    return out;
  }

  /* 서버 스테이지 JSON → 기존 game.js 엔진이 그대로 플레이할 수 있는 stage 객체 */
  function buildCustomStageData(raw) {
    raw = (raw && typeof raw === 'object') ? raw : {};
    var cfg = CUSTOM_STAGE_CONFIG, g = cfg.grid;
    var meta = (raw.customMeta && typeof raw.customMeta === 'object') ? raw.customMeta : {};
    var designId = CUSTOM_STAGE_DESIGN_IDS.indexOf(raw.design) !== -1 ? raw.design : cfg.designs[0].id;
    var bgId = CUSTOM_STAGE_BG_IDS.indexOf(raw.bg) !== -1 ? raw.bg : cfg.backgrounds[0].id;
    var designMeta = customDesignMeta(designId), bgMeta = customBgMeta(bgId);
    var author = String(raw.author || raw.displayName || meta.author || '').trim();
    var username = String(raw.username || meta.username || '').trim().toLowerCase();
    var slot = Math.max(0, Math.floor(Number(raw.slot || meta.slot) || 0));
    var title = String(raw.title === undefined || raw.title === null ? '' : raw.title).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, cfg.maxTitle) || '나의 스테이지';

    var blocks = [];
    (Array.isArray(raw.blocks) ? raw.blocks : []).forEach(function (b) {
      if (blocks.length >= cfg.maxBlocks) return;
      var n = normalizeCustomBlock(b);
      if (n) blocks.push(n);
    });

    var platforms = [], hazards = [], goal = null, cpCount = 0, maxPlatY = 0;
    blocks.forEach(function (b) {
      var px = b.x * g, py = b.y * g, pw = b.w * g;
      if (b.type === 'spike') {
        hazards.push({ x: px + 2, y: py, w: Math.max(4, pw - 4), h: 11 });
        return;
      }
      var plat = null;
      if (b.type === 'solid') {
        plat = P(px, py, pw, 'custom', { design: designId });
      } else if (b.type === 'moving') {
        plat = M(px, py, pw, 'custom', (b.x + b.span) * g, py, cfg.moverSpeed, 0, { design: designId, moving: true });
        plat.move.dwell = cfg.moverDwell;
      } else if (b.type === 'elevator') {
        plat = M(px, py, pw, 'custom', px, (b.y + b.span) * g, cfg.moverSpeed, 0, { design: designId, moving: true });
        plat.move.dwell = cfg.moverDwell;
      } else if (b.type === 'spring') {
        plat = P(px, py, pw, 'spring', { design: designId, spring: true });
      } else if (b.type === 'crumble') {
        plat = P(px, py, pw, 'crumble', { design: designId, crumble: true });
      } else if (b.type === 'checkpoint') {
        cpCount++;
        plat = P(px, py, pw, 'custom', { design: designId, cp: '체크포인트 ' + cpCount });
      } else if (b.type === 'goal') {
        plat = P(px, py, pw, 'summit', { design: designId, summit: true });
        if (!goal) goal = { x: Math.round(px + pw / 2), y: py };
      }
      if (plat) {
        if (b.type !== 'moving' && b.type !== 'elevator') plat.move = null;
        platforms.push(plat);
        if (py > maxPlatY) maxPlatY = py;
      }
    });

    if (!platforms.length) {
      platforms.push(P(400, 20, 64, 'summit', { design: designId, summit: true }));
      maxPlatY = 20;
    }
    if (!goal) {
      var top = platforms[0];
      platforms.forEach(function (p) { if (p.y > top.y) top = p; });
      goal = { x: Math.round(top.x + top.w / 2), y: top.y };
    }
    var heightPx = Math.max(120, maxPlatY, goal.y);
    var rawHeightM = Math.floor(Number(raw.heightM) || 0);
    var heightM = rawHeightM > 0 ? rawHeightM : Math.max(10, Math.round(heightPx / 2));
    var parTime = Math.max(30, Math.round(30 + heightPx / 10));
    var stage = {
      id: 'custom' + (username ? '_' + username : '') + '_' + slot,
      no: 0, custom: true,
      name: title, en: 'CUSTOM STAGE', city: author ? (author + '의 스테이지') : '나만의 스테이지',
      author: author || '', username: username, slot: slot,
      heightM: heightM, heightPx: heightPx,
      tagline: '내가 직접 만든 스테이지 — 정상 깃발을 향해 올라가세요!',
      gimmicks: [designMeta.name, bgMeta.name],
      parTime: parTime, star3Time: Math.round(parTime * 0.8),
      start: { x: cfg.startX, y: 0 },
      goal: goal,
      wind: null, windZones: [], bolts: [], tips: [], coins: [],
      platforms: platforms, hazards: hazards,
      customDesign: designId, customBg: bgId,
      customMeta: { username: username, slot: slot, author: author, design: designId, bg: bgId, blockCount: blocks.length }
    };
    return stage;
  }

  /* Account link (계정 연동 · 클라우드 저장 동기화) configuration.
     · apiUrl: Cloudflare Worker 주소. 예) 'https://tower-climb-redeem.내닉네임.workers.dev'
              (끝의 / 는 자동으로 정리됩니다.)
     · 이 값을 비워 두면 게임은 PREMIUM_CONFIG.redeemApiUrl 을 대신 씁니다.
       같은 Cloudflare Worker 하나를 1회용 코드와 계정 연동에 함께 쓰므로,
       둘 중 한 곳에만 주소를 넣어도 두 기능이 모두 동작합니다.
     · 둘 다 비어 있으면 계정 만들기/연결하기를 눌렀을 때 친절한 설정 안내만 보여 주고,
       절대 가짜 성공을 내지 않습니다. (진행 데이터는 localStorage 에 그대로 유지) */
  /* =========================================================
     알림통 (쪽지함 · 업데이트 공지 · 미니 스테이지 피드)
     =========================================================
     · UPDATE_NOTICES: 게임에 기본으로 들어 있는 업데이트 공지 목록(최신순).
       서버(GET /notices · announcements 테이블)의 공지와 version 기준으로 중복을 제거해
       쪽지함의 「📢 업데이트 공지」에 함께 보여 줍니다.
       (서버에 닿지 않아도 공지를 볼 수 있고, 새 버전을 받으면 종 아이콘이 울려요!)
     · INBOX_CONFIG: 서버 server.py 의 MESSAGE_* 상수와 같은 값 */
  var UPDATE_NOTICES = [
    {
      version: '1.3.0', date: '2026-12-28',
      title: '🚀 v1.3.0 · 대형 업데이트 — 쪽지 코인 선물 · 맞춤설정 · 쓰나미/투명 모드!',
      body: '📨 쪽지로 코인 선물 — 쪽지 쓰기 화면에서 선물할 코인(0~99999)을 넣어 함께 보낼 수 있어요! (보내는 쪽: 발송 수수료 ★5 + 선물 코인 차감 · 받는 쪽: 쪽지함의 「코인 받기」 버튼으로 1회 수령)\n'
        + '⚙ 맞춤설정 — 계정 연동 후 「연결 해제」 아래에 생겼어요. · 버튼 크기 설정 (모바일용, -5~+5 · 기본 크기로 되돌리기 · 실시간 미리보기) · 비밀번호 재설정 (현재 비밀번호 확인 후 새 비밀번호 2번 입력)\n'
        + '🌊 쓰나미 모드 — 아래에서부터 물이 차오르는 모드! 물에 닿으면 하트를 잃고 직전 체크포인트로 돌아가요. 부르즈 할리파를 완주하면 「물 등반가」 스킨을 영구 선물로 받아요!\n'
        + '👻 투명 모드 — 간혹 보이는 불투명한 기준 블록을 제외한 모든 발판이 투명해져요. 불투명한 기준 블록 위에 서 있을 때만 나머지 발판의 실루엣이 보여요! 부르즈 할리파를 완주하면 반투명하고 둥둥 활공하는 「유령 등반가」 스킨을 받아요!'
    },
    {
      version: '1.2.0', date: '2026-12-27',
      title: '🔔 v1.2.0 · 알림통(쪽지함 & 미니 스테이지) 오픈!',
      body: '타이틀과 타워 선택 화면 우측 상단에 종 모양 「알림통」이 생겼어요!\n'
        + '· 💌 쪽지함 — 계정을 연동하면 다른 등반가에게 쪽지를 보낼 수 있어요. (1통 ★5 코인)\n'
        + '· 📢 업데이트 공지 — 이제부터 모든 업데이트 소식은 이 쪽지함에서 확인할 수 있어요.\n'
        + '· 🗼 미니 스테이지 — 「나만의 스테이지」를 공유하면 관리자 승인 후 피드에 올라가고, 누구나 로그인 없이 바로 플레이할 수 있어요.\n'
        + '새 쪽지나 새 소식이 도착하면 종 아이콘이 울리고, 화면 위에 잠깐 알려 드려요!'
    },
    {
      version: '1.1.0', date: '2026-12-26',
      title: '🛠️ v1.1.0 · 나만의 스테이지 만들기 + R 키 즉시 재시작',
      body: '상점 부가 기능에 「나만의 스테이지 만들기」(★200)가 추가되었어요.\n'
        + '· 8종 블록 · 타워 디자인 8종 · 배경 6종으로 직접 스테이지를 만들고 최대 3개까지 보관\n'
        + '· 우측 상단 📤 공유 링크(#/아이디/슬롯)로 친구에게 바로 보여 주기\n'
        + '· 어떤 스테이지에서든 R 키로 즉시 처음부터 다시 도전!'
    },
    {
      version: '1.0.2', date: '2026-12-23',
      title: '🛍️ v1.0.2 · 상점 대규모 업그레이드',
      body: '상점에 물감 10색 · 장착 아이템 9종 · 부가 기능(스피드 랭킹 · 나만의 스테이지)과 새 코인 스킨 3종(피닉스 · 코스믹 · 엠페러)이 추가되었어요.\n'
        + '인벤토리에서 스킨 부위별 물감 칠하기와 모자 · 망토 착용을 해 보세요!'
    },
    {
      version: '1.0.1', date: '2026-12-22',
      title: '🔐 v1.0.1 · 계정 연동 & 게임모드(하드 · 도둑)',
      body: '계정을 연동하면 다른 기기에서도 코인 · 별 · 최고기록 · 스킨을 이어서 즐길 수 있어요.\n'
        + '게임모드(하드 · 도둑 · 하드+도둑)가 추가되었고, 부르즈 할리파를 완주하면 보상 전용 스킨(별 머리 · 그림자 도둑)을 받아요!'
    },
    {
      version: '1.0.0', date: '2026-12-21',
      title: '🗼 v1.0.0 · 세계 타워 오르기 정식 출시!',
      body: '남산서울타워(236m)부터 부르즈 할리파(828m)까지 세계의 12개 타워를 높이 순서대로 오르는 8비트 등반 게임이에요.\n'
        + '코인 지갑 ★ · 스킨 16종 · 합성(Lv.1~5)과 프리미엄 해금 코드까지 모두 즐겨 보세요!'
    }
  ];

  var INBOX_CONFIG = {
    messageCost: 5,            /* 쪽지 1통 전송 비용 (코인) */
    messageMaxLength: 300,     /* 쪽지 본문 최대 길이 */
    pollIntervalMs: 12000,     /* 새 쪽지 · 공지 · 미니 스테이지 자동 확인 주기 (12초) */
    toastMs: 1500,             /* 화면 위 새 쪽지 알림 박스 표시 시간 (정확히 1.5초) */
    toastBodyMax: 48,          /* 알림 박스에 보여 줄 내용 최대 글자 수 (나머지는 …) */
    receivedLimit: 100,
    sentLimit: 50
  };

  var ACCOUNT_CONFIG = {
    /* 계정 연동 · 클라우드 저장 · 스피드 랭킹 전체 유저 순위의 기본 Worker 주소 (끝의 / 없이) */
    apiUrl: 'https://tower-api.netso.win'
  };

  return {
    WORLD_W: WORLD_W, VIEW_W: VIEW_W, VIEW_H: VIEW_H,
    STAGES: STAGES,
    COIN_RULES: COIN_RULES, SKINS: SKINS, FUSION: FUSION, resolveAbility: resolveAbility,
    PAINTS: PAINTS, PAINT_PARTS: PAINT_PARTS, ITEMS: ITEMS, ITEM_SLOTS: ITEM_SLOTS, ADDONS: ADDONS,
    GAME_MODES: GAME_MODES, GAME_MODE_MAX: GAME_MODE_MAX, getGameMode: getGameMode, modeKey: modeKey,
    HARD_FALL_LETHAL_PX: HARD_FALL_LETHAL_PX,
    TSUNAMI_CONFIG: TSUNAMI_CONFIG, INVISIBLE_CONFIG: INVISIBLE_CONFIG,
    tsunamiSpeedForStage: tsunamiSpeedForStage, invisibleAnchors: invisibleAnchors,
    policeForStage: policeForStage, POLICE_H: POLICE_H,
    addon: ADDONS,
    CUSTOM_STAGE_CONFIG: CUSTOM_STAGE_CONFIG,
    CUSTOM_STAGE_BLOCK_IDS: CUSTOM_STAGE_BLOCK_IDS,
    CUSTOM_STAGE_DESIGN_IDS: CUSTOM_STAGE_DESIGN_IDS,
    CUSTOM_STAGE_BG_IDS: CUSTOM_STAGE_BG_IDS,
    customDesignMeta: customDesignMeta, customBgMeta: customBgMeta, customBlockMeta: customBlockMeta,
    normalizeCustomBlock: normalizeCustomBlock, buildCustomStageData: buildCustomStageData,
    DONATION_CONFIG: DONATION_CONFIG, PREMIUM_CONFIG: PREMIUM_CONFIG, ACCOUNT_CONFIG: ACCOUNT_CONFIG,
    UPDATE_NOTICES: UPDATE_NOTICES, INBOX_CONFIG: INBOX_CONFIG,
    sha256Hex: sha256Hex, hashCode: hashCode,
    MOVER_DWELL: MOVER_DWELL,
    moverDwell: moverDwell,
    moverLength: moverLength,
    moverCycleTime: moverCycleTime,
    moverAt: moverAt,
    moverK: moverK
  };
});
