/* =========================================================
   WORLD TOWER CLIMB — 8-bit pixel art (Canvas 2D, procedural)
   No external images: every sprite & backdrop is drawn with
   fillRect calls on a 480x270 logical canvas.
   ========================================================= */
(function () {
  'use strict';
  const TOWER = window.TOWER = window.TOWER || {};
  const VW = 480, VH = 270;

  /* ---------------- tiny helpers ---------------- */
  function rect(ctx, x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  }
  function px(ctx, x, y, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hash2(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function disc(ctx, cx, cy, r, c) {
    ctx.fillStyle = c;
    const rr = r * r;
    for (let dy = -r; dy <= r; dy++) {
      const dx = Math.floor(Math.sqrt(Math.max(0, rr - dy * dy)));
      ctx.fillRect(Math.round(cx - dx), Math.round(cy + dy), dx * 2 + 1, 1);
    }
  }

  /* =========================================================
     CLIMBER SPRITE — 12x16 pixel maps
     Palette keys: k outline · c/C cap · s/S skin · e eye ·
     w white · j/J jacket · p/P trousers · b backpack ·
     r/R scarf · o boots
     ========================================================= */
  const PAL = {
    k: '#1b1030', c: '#ffd23e', C: '#d99a1e', s: '#ffd9b0', S: '#e2a878',
    e: '#241432', w: '#ffffff', j: '#3cc8e8', J: '#1e8fb5', p: '#6a48a0',
    P: '#452c74', b: '#c87830', B: '#8a4c1a', r: '#ee4a3c', R: '#b02c26', o: '#3a2a4a'
  };
  /* Shop skins reuse the same 12x16 pixel maps with their own palette +
     hand-placed accessory pixels (drawn by drawSkinOverlay below). */
  const SKIN_PAL = {
    classic: PAL,
    knight: { k: '#2a1608', c: '#ffd23e', C: '#b8791a', s: '#ffd9b0', S: '#e2a878', e: '#241432', w: '#ffffff', j: '#ffd66a', J: '#c8891a', p: '#9aa8c8', P: '#5a6588', b: '#b03030', B: '#701818', r: '#e8483c', R: '#a02020', o: '#5a4a2a' },
    parka: { k: '#2a1410', c: '#fff2d8', C: '#d8b890', s: '#ffd9b0', S: '#e2a878', e: '#241432', w: '#ffffff', j: '#e8683a', J: '#a84020', p: '#2c3a6a', P: '#1a2448', b: '#c87830', B: '#8a4c1a', r: '#38c8c0', R: '#1a8a88', o: '#5a3a22' },
    ninja: { k: '#0c0c20', c: '#2a2e5c', C: '#181a38', s: '#f0c8a0', S: '#c89870', e: '#101020', w: '#ffffff', j: '#2a3060', J: '#1a1e44', p: '#1e2044', P: '#121430', b: '#3a3a66', B: '#20203c', r: '#e8384a', R: '#a02030', o: '#14142a' },
    astro: { k: '#1a2040', c: '#f4f6ff', C: '#b8c4e0', s: '#9fe6ff', S: '#5fb8e0', e: '#102848', w: '#ffffff', j: '#f4f6ff', J: '#b8c4e0', p: '#dfe6f8', P: '#9aa8cc', b: '#ff8a2a', B: '#b85a10', r: '#38a8e8', R: '#1c6aa8', o: '#7a86a8' },
    cyber: { k: '#0a0620', c: '#00f0ff', C: '#00a8c0', s: '#c8b8e8', S: '#9080c0', e: '#ff2fa8', w: '#ffffff', j: '#ff2fa8', J: '#a01870', p: '#241a4a', P: '#140e30', b: '#00f0ff', B: '#0080a0', r: '#8affa0', R: '#38b860', o: '#00c8e0' },
    wizard: { k: '#1a1030', c: '#4a2a9a', C: '#2a1666', s: '#ffd9b0', S: '#e2a878', e: '#241432', w: '#ffffff', j: '#6a3cc8', J: '#3e2080', p: '#3a2a6a', P: '#241848', b: '#c8891a', B: '#8a5a14', r: '#ffe14a', R: '#c89a1a', o: '#241a3c' },
    pirate: { k: '#120c1c', c: '#1c2440', C: '#0c1228', s: '#f0c090', S: '#c89058', e: '#141020', w: '#ffffff', j: '#b83030', J: '#7a1c1c', p: '#3a3248', P: '#241e34', b: '#8a5a2a', B: '#5a3818', r: '#ffd23e', R: '#c89a1a', o: '#2a2020' },
    royal: { k: '#1a1024', c: '#ffd23e', C: '#c8891a', s: '#ffd9b0', S: '#e2a878', e: '#241432', w: '#ffffff', j: '#ffe07a', J: '#d0901a', p: '#9aa8c8', P: '#5a6588', b: '#2a5ad8', B: '#16348a', r: '#2a5ad8', R: '#16348a', o: '#5a4a2a' },
    celestial: { k: '#1a2044', c: '#ffe14a', C: '#c8a81a', s: '#eaf2ff', S: '#a8c0f0', e: '#2a3a7a', w: '#ffe14a', j: '#eaf2ff', J: '#a8c0f0', p: '#c8d8ff', P: '#8098d0', b: '#ffe14a', B: '#c8a81a', r: '#ffe9a6', R: '#c8a84a', o: '#ffe14a' },
    dragon: { k: '#2a0a0a', c: '#fff2d8', C: '#d8b890', s: '#ffb070', S: '#d88448', e: '#ffe14a', w: '#ffffff', j: '#e8382a', J: '#9a1c14', p: '#8a2c1c', P: '#5a1a10', b: '#ff9a2a', B: '#c85a10', r: '#ffb03a', R: '#c86a1a', o: '#4a1810' },
    /* ---- 새 코인 스킨 3종 (피닉스 · 성운 탐험가 · 크로노 엠퍼러) ---- */
    phoenix: { k: '#3a1008', c: '#ffd23e', C: '#d88a14', s: '#ffe0c0', S: '#e8a878', e: '#3a1808', w: '#fff6a8', j: '#ff7a1a', J: '#c8440c', p: '#8a2c1c', P: '#5a1a10', b: '#ffd23e', B: '#c08a14', r: '#ffe14a', R: '#c89a1a', o: '#4a1c10' },
    cosmic: { k: '#0a0a22', c: '#8a5aff', C: '#4a2ab0', s: '#e8d8ff', S: '#b8a0e8', e: '#4ad8ff', w: '#ffffff', j: '#3a2a8a', J: '#221858', p: '#1c1a44', P: '#100e2c', b: '#4ad8ff', B: '#1c88c0', r: '#8affea', R: '#3ab8c0', o: '#18163a' },
    emperor: { k: '#241030', c: '#ffd23e', C: '#c08a14', s: '#ffe9c0', S: '#e0b080', e: '#7a4ad8', w: '#ffffff', j: '#7a4ad8', J: '#4a2a90', p: '#3a2a5a', P: '#221840', b: '#ffd23e', B: '#c08a14', r: '#fff2b8', R: '#c8a040', o: '#2a1c3a' },
    /* ---- 새 프리미엄(₩500) 스킨 3종 (월식 암흑 기사 · 천공의 발키리 · 세라핌 대천사) ---- */
    eclipse: { k: '#07060f', c: '#241a3a', C: '#140e26', s: '#d8c8f0', S: '#a890c8', e: '#b88aff', w: '#ffffff', j: '#2a2048', J: '#171030', p: '#1c1630', P: '#0e0a1c', b: '#8a4aff', B: '#5a2ab0', r: '#8a4aff', R: '#5a2ab0', o: '#120e20' },
    valkyrie: { k: '#1a2440', c: '#eaf2ff', C: '#a8bce0', s: '#ffe0c0', S: '#e0b088', e: '#3cc8e8', w: '#ffffff', j: '#eaf2ff', J: '#8aa8d8', p: '#2a4a8a', P: '#162a58', b: '#3cc8e8', B: '#1c88a8', r: '#3cc8e8', R: '#1c88a8', o: '#c8a84a' },
    seraph: { k: '#3a2408', c: '#fff6cf', C: '#d8b060', s: '#ffe9c8', S: '#e0b888', e: '#ff7a2a', w: '#ffffff', j: '#fff6cf', J: '#d8b060', p: '#ffb23e', P: '#c07a14', b: '#ffb23e', B: '#c07a14', r: '#7fd8ff', R: '#3a90c0', o: '#c88a2a' },
    /* 도둑모드 전용 보상 스킨 — 검은 비니·복면, 줄무늬 상의, 작은 보따리 */
    thief: { k: '#07080f', c: '#1c1f2e', C: '#30344a', s: '#f2c9a0', S: '#c89468', e: '#ffffff', w: '#ffffff', j: '#eef0f8', J: '#2a2e44', p: '#22243a', P: '#10111c', b: '#6a4a24', B: '#4a3018', r: '#14161f', R: '#0a0c14', o: '#101018' },
    /* 하드모드 완주 보상 스킨 — 반짝이는 황금 별 머리, 밤하늘빛 재킷, 혜성 목도리 */
    star: { k: '#2a1608', c: '#ffd93e', C: '#e0a018', s: '#ffe9a6', S: '#e8b860', e: '#3a2208', w: '#fff6a8', j: '#5a48c8', J: '#3a2c90', p: '#2a2a5a', P: '#1a1840', b: '#ffd93e', B: '#c8891a', r: '#4ad8ff', R: '#1c88c0', o: '#241a3c' },
    /* 쓰나미모드 완주 보상 스킨 — 물방울 왕관 · 파도 물결 · 거품 목걸이의 물 등반가 */
    water: { k: '#08306a', c: '#4ad8ff', C: '#1c8ad8', s: '#eafcff', S: '#a8e0ff', e: '#06306a', w: '#ffffff', j: '#1c6ad8', J: '#0c3a94', p: '#0e4aa8', P: '#082a6a', b: '#8ae8ff', B: '#3aa8e0', r: '#bff4ff', R: '#58c0e8', o: '#0a245c' },
    /* 투명모드 완주 보상 스킨 — 반투명한 푸른 유령 + 도깨비불 (drawClimber 가 알파를 낮춰 그림) */
    phantom: { k: '#1a1a4a', c: '#c8e8ff', C: '#8a9aff', s: '#d8f4ff', S: '#9ac8f0', e: '#8affea', w: '#ffffff', j: '#7a5aff', J: '#4a2ab0', p: '#4a3a9a', P: '#2a1a66', b: '#8affea', B: '#3ab8c0', r: '#c8e8ff', R: '#8a9aff', o: '#2a1a66' }
  };
  const BASE = [
    '....kkkk....',
    '...kcccck...',
    '..kcccccck..',
    '..kCccccCk..',
    '..ksswesk...',
    '..ksssesk...',
    '...ksssSk...',
    '..krrrrrrk..',
    '.kbjjjjjjjk.',
    '.kbJjjjjjjk.',
    '.kbJjjjjjJk.',
    '..kppppppk..',
    '..kPppppPk..',
    '..kppkkppk..',
    '..koo..ook..',
    '..kkk..kkk..'
  ];
  const W_STRIDE = [
    '.kppk..kppk.',
    '.kook...kook',
    '.kkk....kkk.'
  ];
  const W_TUCK = [
    '..kppppppk..',
    '..koookook..',
    '...kkkkkk...'
  ];
  function variant(patches) {
    return BASE.map(function (row, i) { return (patches && patches[i] !== undefined) ? patches[i] : row; });
  }
  function withLegs(patches, legs) {
    const p = Object.assign({ 13: legs[0], 14: legs[1], 15: legs[2] }, patches || {});
    return variant(p);
  }
  function normalizeFrame(frame) {
    const out = [];
    for (let i = 0; i < 16; i++) {
      let row = frame[i] !== undefined ? frame[i] : '............';
      if (row.length < 12) row = row + '............'.slice(0, 12 - row.length);
      out.push(row.slice(0, 12));
    }
    return out;
  }

  const FRAMES = {
    idle: [
      variant(),
      variant({ 7: '..krrrrrrkk.', 10: '.kbJjjjjjJk.' })
    ],
    run: [
      withLegs({ 9: '.kbJjjjjjJk.', 10: '.kbJjjjjjjk.' }, W_STRIDE),
      withLegs({}, W_TUCK),
      withLegs({ 9: '.kbJjjjjjJk.', 10: '.kbJjjjjjjk.' }, W_STRIDE),
      withLegs({}, ['..kppppppk..', '..kookook...', '..kkk.kkk...'])
    ],
    jump: [
      variant({
        5: '..ksssesk.k.', 6: '...ksssSk.ks', 7: '..krrrrrrkss',
        13: '..kppppppk..', 14: '..koookook..', 15: '...kkkkkk...'
      })
    ],
    doublejump: [
      variant({
        5: '..ksssesk.k.', 6: '...ksssSk.ks', 7: '..krrrrrrkss',
        12: '.kPppppppPk.', 13: '.kppk..kppk.', 14: '.kook..kook.', 15: '.kkkk..kkkk.'
      }),
      variant({
        7: '..krrrrrrk..', 8: 'skbjjjjjjjks', 9: 'skbJjjjjjjks',
        13: '..kppkkppk..', 14: '..koo..ook..', 15: '..kkk..kkk..'
      })
    ],
    fall: [
      variant({
        12: '.kPppppppPk.', 13: '.kppk..kppk.', 14: '.kook..kook.', 15: '.kkkk..kkkk.'
      })
    ],
    dash: [
      variant({
        8: '.kbjjjjjjjjb', 9: '.kbJjjjjjjk.', 10: '.kbJjjjjjJk.',
        13: '.kppppk.kppk', 14: 'kook....kook', 15: 'kkk.....kkk.'
      })
    ],
    cheer: [
      variant({
        5: 's.ksssesk..s', 6: 's..ksssSk..s', 7: 's.krrrrrrk.s', 8: 'skbjjjjjjjks',
        13: '..kppppppk..', 14: '..koookook..', 15: '...kkkkkk...'
      }),
      variant({
        4: 's.ksswesk..s', 5: 's.ksssesk..s', 6: 's..ksssSk..s', 7: 's.krrrrrrk.s', 8: 'skbjjjjjjjks',
        9: '.kbJjjjjjjk.', 10: '.kbJjjjjjJk.',
        13: '.kppk..kppk.', 14: '.kook..kook.', 15: '.kkkk..kkkk.'
      })
    ],
    hurt: [
      variant({
        4: '..ksseesk...', 5: '..kseesek...', 13: '.kppk..kppk.', 14: '.kook..kook.', 15: '.kkkk..kkkk.'
      })
    ]
  };
  /* normalize every frame once */
  Object.keys(FRAMES).forEach(function (state) {
    FRAMES[state] = FRAMES[state].map(normalizeFrame);
  });
  const STATE_FPS = { idle: 2.2, run: 11, jump: 1, doublejump: 12, fall: 1, dash: 1, cheer: 7, hurt: 1 };

  /* Always safe: unknown state / missing frame falls back to idle. */
  function getFrame(state, t) {
    const set = FRAMES[state] || FRAMES.idle;
    if (!set || !set.length) return null;
    const fps = STATE_FPS[state] || 6;
    let idx = Math.floor((t || 0) * fps) % set.length;
    if (idx < 0) idx = 0;
    const frame = set[idx] || set[0] || (FRAMES.idle && FRAMES.idle[0]);
    return frame || null;
  }

  /* Skin-specific accessories drawn on top of the 12x16 frame.
     Coordinates are in sprite pixels (0..11 cols, 0..15 rows; a little
     outside is fine for plumes, hood fur, antennae and scarf tails). */
  function drawSkinOverlay(ctx, skinId, x0, y0, s, state, t) {
    if (!skinId || skinId === 'classic') return;
    function p(cx, cy, c) { ctx.fillStyle = c; ctx.fillRect(x0 + cx * s, y0 + cy * s, s, s); }
    function box(cx, cy, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x0 + cx * s, y0 + cy * s, w * s, h * s); }
    const tt = t || 0;
    if (skinId === 'knight') {
      // red plume crest on the helmet
      p(6, -1, '#ff7a6a'); p(7, -1, '#e8483c'); p(7, 0, '#ff7a6a'); p(8, 0, '#e8483c'); p(9, 1, '#a02020');
      // golden brow & visor slit
      box(3, 4, 5, 1, '#ffe9a6'); p(5, 5, '#3a2410'); p(8, 5, '#3a2410');
      // pauldrons
      p(1, 8, '#ffe9a6'); p(1, 9, '#c8891a'); p(10, 8, '#ffe9a6'); p(10, 9, '#c8891a');
      // golden shield on the back
      box(-1, 9, 2, 3, '#ffd23e'); p(-1, 9, '#fff2b8'); p(0, 10, '#b8791a'); p(-1, 11, '#c8891a'); p(-2, 10, '#ffd23e');
    } else if (skinId === 'parka') {
      // fluffy fur hood ring around the face
      box(2, 1, 7, 1, '#fff2d8');
      p(1, 2, '#fff2d8'); p(9, 2, '#fff2d8'); p(1, 3, '#e8d0a8'); p(10, 3, '#fff2d8');
      p(0, 4, '#fff2d8'); p(1, 4, '#fff2d8'); p(10, 4, '#fff2d8'); p(11, 4, '#e8d0a8');
      p(0, 5, '#e8d0a8'); p(1, 5, '#fff2d8'); p(10, 5, '#fff2d8'); p(11, 5, '#fff2d8');
      p(1, 6, '#fff2d8'); p(10, 6, '#e8d0a8');
      p(2, 7, '#fff2d8'); p(9, 7, '#fff2d8');
      // pom-pom on top
      box(4, -2, 3, 2, '#fff2d8'); p(5, -2, '#ffffff'); p(4, -1, '#e8d0a8');
      // scarf tail fluttering behind
      const wv = Math.round(Math.sin(tt * 7));
      p(0, 7, '#38c8c0'); p(-1, 7, '#1a8a88'); p(-1, 8 + (wv > 0 ? 1 : 0), '#38c8c0'); p(-2, 8 + (wv > 0 ? 1 : 0), '#1a8a88');
      // fur cuffs
      p(1, 10, '#fff2d8'); p(10, 10, '#fff2d8');
    } else if (skinId === 'ninja') {
      // red headband with flowing tails
      box(2, 3, 8, 1, '#e8384a'); p(4, 3, '#ff8a94'); p(5, 3, '#ff8a94');
      const wv = Math.round(Math.sin(tt * 9));
      p(1, 3, '#e8384a'); p(0, 4, '#e8384a'); p(-1, 4, '#a02030');
      p(-1, 5 + (wv > 0 ? 1 : 0), '#e8384a'); p(-2, 5 + (wv > 0 ? 1 : 0), '#a02030'); p(-2, 6 + (wv > 0 ? 1 : 0), '#701820');
      // cloth mask over the lower face
      box(2, 5, 7, 1, '#1a1e44'); p(2, 5, '#2a3060'); p(8, 5, '#2a3060');
      box(3, 6, 5, 1, '#1a1e44'); p(3, 6, '#121430');
      // wrapped forearm bands
      p(1, 10, '#e8384a'); p(10, 10, '#e8384a');
    } else if (skinId === 'astro') {
      // round bubble helmet
      box(4, -1, 4, 1, '#f4f6ff');
      box(2, 0, 8, 1, '#f4f6ff'); box(1, 1, 10, 1, '#e6ecfa'); box(0, 2, 12, 5, '#f4f6ff');
      box(1, 7, 10, 1, '#b8c4e0');
      // cyan visor
      box(2, 3, 8, 4, '#7fd8ff'); box(2, 6, 8, 1, '#3a90c0'); box(3, 3, 2, 1, '#ffffff'); p(8, 4, '#e6fbff');
      // ear-pieces & blinking antenna
      p(0, 4, '#ff8a2a'); p(11, 4, '#ff8a2a'); p(9, 0, '#ff8a2a'); p(9, -2, Math.floor(tt * 3) % 2 ? '#ffe14a' : '#ff8a2a');
      // life-support backpack
      box(-1, 8, 2, 4, '#b8c4e0'); p(-1, 8, '#e6ecfa'); p(0, 10, '#ff8a2a'); p(-1, 12, '#7a86a8');
      // chest control panel
      box(4, 9, 4, 2, '#9aa8cc'); p(4, 9, '#ff8a2a'); p(6, 10, Math.floor(tt * 4) % 2 ? '#38d888' : '#1a8a58');
    } else if (skinId === 'cyber') {
      // neon mohawk
      p(4, -1, '#8affa0'); p(5, -2, '#8affa0'); p(6, -2, '#b8ffc8'); p(7, -1, '#38d888'); p(6, -1, '#8affa0');
      // glowing visor band
      box(2, 4, 8, 1, '#00f0ff'); p(4, 4, '#e0ffff'); p(5, 4, '#ffffff');
      p(4, 5, '#00c8e0'); p(5, 5, '#00c8e0'); p(6, 5, '#00c8e0'); p(7, 5, Math.floor(tt * 5) % 2 ? '#ff2fa8' : '#00f0ff');
      // glowing jacket trim
      p(1, 8, '#00f0ff'); p(10, 8, '#00f0ff'); p(1, 11, '#ff2fa8'); p(10, 11, '#ff2fa8');
      box(4, 9, 4, 1, '#00f0ff'); p(5, 10, '#8affa0');
      // neon sole line on the boots
      p(2, 15, '#00f0ff'); p(3, 15, '#00f0ff'); p(8, 15, '#00f0ff'); p(9, 15, '#00f0ff');
    } else if (skinId === 'wizard') {
      // tall pointed hat with a gold star
      p(5, -2, '#6a3cc8'); p(6, -2, '#4a2a9a'); p(4, -1, '#4a2a9a'); p(5, -1, '#6a3cc8'); p(6, -1, '#2a1666'); p(7, 0, '#4a2a9a');
      p(4, 0, '#ffe14a'); p(8, 1, '#ffe14a'); p(3, 2, '#ffd23e'); p(9, 3, '#ffd23e');
      // gold hat band
      box(2, 3, 8, 1, '#c89a1a'); p(4, 3, '#ffe14a'); p(7, 3, '#ffe14a');
      // white beard & moustache
      p(3, 5, '#f4f0ff'); p(4, 5, '#f4f0ff'); p(7, 5, '#f4f0ff');
      box(3, 6, 5, 1, '#f4f0ff'); box(4, 7, 4, 1, '#d8d0f0');
      // glowing star staff
      box(12, 6, 1, 8, '#8a5a2a'); p(12, 5, '#c8891a');
      const gl = Math.floor(tt * 3) % 2 === 0;
      box(11, 3, 3, 1, gl ? '#ffe14a' : '#fff2b8'); box(12, 2, 1, 3, gl ? '#ffe14a' : '#fff2b8');
      p(10, 2, gl ? '#fff2b8' : '#c89a1a'); p(14, 4, gl ? '#fff2b8' : '#c89a1a');
    } else if (skinId === 'pirate') {
      // tricorn hat with gold trim & skull
      box(3, 0, 6, 1, '#26305a'); p(1, 0, '#1c2440'); p(10, 0, '#1c2440');
      box(1, 1, 10, 1, '#1c2440'); box(2, 2, 8, 1, '#ffd23e'); p(4, 2, '#fff2b8'); p(7, 2, '#fff2b8');
      p(5, 0, '#fff2e0'); p(6, 0, '#fff2e0');
      // red bandana tail behind
      const wv = Math.round(Math.sin(tt * 8));
      p(0, 3, '#c8302a'); p(-1, 4, '#c8302a'); p(-2, 4 + (wv > 0 ? 1 : 0), '#8a1c18'); p(-1, 5 + (wv > 0 ? 1 : 0), '#c8302a');
      // eyepatch + strap
      p(3, 4, '#120c1c'); p(5, 4, '#120c1c'); p(6, 4, '#120c1c'); p(8, 4, '#120c1c'); p(6, 4, '#3a2a20');
      // bushy dark beard
      box(3, 5, 5, 1, '#4a3424'); box(3, 6, 5, 1, '#3a2818'); p(4, 7, '#4a3424'); p(6, 7, '#4a3424');
      // epaulettes & gold buttons
      p(1, 8, '#ffd23e'); p(10, 8, '#ffd23e'); p(4, 9, '#ffd23e'); p(4, 10, '#ffd23e'); p(8, 9, '#ffd23e'); p(8, 10, '#ffd23e');
      // cutlass on the back
      box(12, 8, 1, 6, '#e8f0ff'); p(11, 8, '#ffd23e'); p(12, 14, '#8a5a2a'); p(13, 8, '#c8d8f0');
    } else if (skinId === 'royal') {
      // golden crown with jewels
      box(3, -1, 6, 2, '#ffd23e'); p(3, -2, '#ffd23e'); p(5, -2, '#ffe07a'); p(7, -2, '#ffd23e'); p(8, -2, '#c8891a'); p(5, -1, '#fff2b8'); p(3, -1, '#c8891a'); p(8, -1, '#c8891a');
      box(3, 0, 6, 1, '#ffd23e'); p(4, 0, '#ff4a5a'); p(6, 0, '#4a9aff'); p(8, 0, '#38d888');
      // royal blue cape fluttering behind
      const wv = Math.round(Math.sin(tt * 6));
      box(-2, 8, 2, 5, '#2a5ad8'); p(-1, 8, '#4a7aff'); p(-1, 12, '#16348a'); p(-3, 9 + (wv > 0 ? 1 : 0), '#16348a'); p(-3, 10 + (wv > 0 ? 1 : 0), '#2a5ad8'); p(-2, 12, '#16348a');
      // bright pauldrons
      p(0, 8, '#fff2b8'); p(1, 8, '#ffe9a6'); p(0, 9, '#c8891a'); p(10, 8, '#ffe9a6'); p(11, 8, '#fff2b8'); p(11, 9, '#c8891a');
      // royal greatsword
      box(12, 3, 1, 10, '#e8f0ff'); p(13, 4, '#ffffff'); p(13, 5, '#c8d8f0'); p(13, 6, '#e8f0ff'); p(13, 7, '#c8d8f0'); p(13, 8, '#e8f0ff'); p(13, 9, '#c8d8f0'); p(13, 10, '#e8f0ff');
      box(11, 3, 3, 1, '#ffd23e'); box(12, 13, 1, 2, '#8a5a2a');
      p(13, 2, Math.floor(tt * 4) % 2 === 0 ? '#ffffff' : '#ffe9a6'); p(4, 10, '#fff2b8');
    } else if (skinId === 'celestial') {
      // halo ring above the head
      box(4, -2, 4, 1, '#ffe14a'); p(3, -1, '#fff2b8'); p(8, -1, '#fff2b8'); p(4, -1, '#ffe14a'); p(7, -1, '#ffe14a'); p(5, -2, '#ffffff');
      // silver feather wings (both sides, gently flapping)
      const dy = Math.round(Math.sin(tt * 5));
      p(-1, 5 + dy, '#ffffff'); p(-2, 6 + dy, '#ffffff'); p(-3, 7 + dy, '#ffffff'); p(-3, 8, '#e6f0ff'); p(-3, 9, '#ffffff'); p(-2, 10, '#c8d8ff'); p(-1, 11, '#e6f0ff'); p(-2, 8, '#ffffff'); p(-2, 9, '#ffffff'); p(-1, 8, '#ffffff');
      p(12, 5 + dy, '#ffffff'); p(13, 6 + dy, '#ffffff'); p(14, 7 + dy, '#ffffff'); p(14, 8, '#e6f0ff'); p(14, 9, '#ffffff'); p(13, 10, '#c8d8ff'); p(12, 11, '#e6f0ff'); p(13, 8, '#ffffff'); p(13, 9, '#ffffff'); p(12, 8, '#ffffff');
      // twinkling stardust + chest star
      const tw = Math.floor(tt * 4) % 2 === 0;
      p(-2, 3, tw ? '#ffffff' : '#ffe14a'); p(14, 3, tw ? '#ffe14a' : '#ffffff'); p(10, 1 + dy, tw ? '#ffe14a' : '#fff2b8'); p(0, 1, tw ? '#fff2b8' : '#ffe14a');
      p(5, 9, '#ffe14a'); p(6, 10, '#fff2b8'); p(1, 10, '#ffe9a6'); p(10, 10, '#ffe9a6');
    } else if (skinId === 'dragon') {
      // cream horns
      p(2, -1, '#fff2d8'); p(3, -1, '#fff2d8'); p(1, -2, '#d8b890'); p(8, -1, '#fff2d8'); p(9, -1, '#fff2d8'); p(10, -2, '#d8b890');
      // glowing eyes & fangs
      p(5, 4, '#ffe14a'); p(6, 4, '#ffe14a'); p(4, 4, '#fff2b8'); p(7, 4, '#fff2b8'); p(4, 6, '#ffffff'); p(7, 6, '#ffffff'); p(5, 5, '#c81c14');
      // scarlet flame wings
      const dy = Math.round(Math.sin(tt * 6));
      p(-1, 5 + dy, '#e8382a'); p(-2, 4 + dy, '#ff9a2a'); p(-2, 5 + dy, '#e8382a'); p(-3, 5 + dy, '#ff9a2a'); p(-2, 6, '#c81c14'); p(-3, 7, '#e8382a'); p(-1, 6, '#ff9a2a'); p(-1, 7, '#c81c14');
      p(12, 5 + dy, '#e8382a'); p(13, 4 + dy, '#ff9a2a'); p(13, 5 + dy, '#e8382a'); p(14, 5 + dy, '#ff9a2a'); p(13, 6, '#c81c14'); p(14, 7, '#e8382a'); p(12, 6, '#ff9a2a'); p(12, 7, '#c81c14');
      // orange belly scales
      p(3, 9, '#ff9a2a'); p(6, 9, '#ff9a2a'); p(4, 10, '#ffb03a'); p(7, 10, '#ff9a2a');
      // flaming tail behind
      const fl = Math.floor(tt * 8) % 3;
      p(-1, 11, '#e8382a'); p(-2, 12, '#e8382a'); p(-3, 12, '#c81c14');
      p(-3, 13, fl === 0 ? '#ffe14a' : '#ff8a2a'); p(-2, 13, fl === 1 ? '#ffe14a' : '#ff8a2a'); p(-2, 14, fl === 2 ? '#ffe14a' : '#ff5a2a');
      // ember sparks by the snout
      p(10, 5 - (fl === 1 ? 1 : 0), fl === 0 ? '#ffe14a' : '#ff8a2a');
    } else if (skinId === 'phoenix') {
      /* 피닉스 — 타오르는 불꽃 볏, 주황·금빛 날개, 불꽃 꼬리 */
      p(4, -1, '#ff7a1a'); p(5, -1, '#ffd23e'); p(6, -1, '#ffe14a'); p(7, -1, '#ff9a2a'); p(8, -1, '#e8382a');
      p(5, -2, '#ffd23e'); p(6, -2, '#fff2a0'); p(7, -2, '#ff9a2a'); p(3, 0, '#ff9a2a'); p(9, 0, '#ff9a2a');
      const dy = Math.round(Math.sin(tt * 6));
      p(-1, 5 + dy, '#ff7a1a'); p(-2, 4 + dy, '#ffd23e'); p(-2, 5 + dy, '#ff7a1a'); p(-3, 5 + dy, '#ffd23e');
      p(-3, 6, '#ff9a2a'); p(-2, 6, '#e8382a'); p(-3, 7, '#ff7a1a'); p(-2, 7, '#ffd23e'); p(-1, 6, '#ffd23e'); p(-1, 7, '#e8382a');
      p(12, 5 + dy, '#ff7a1a'); p(13, 4 + dy, '#ffd23e'); p(13, 5 + dy, '#ff7a1a'); p(14, 5 + dy, '#ffd23e');
      p(14, 6, '#ff9a2a'); p(13, 6, '#e8382a'); p(14, 7, '#ff7a1a'); p(13, 7, '#ffd23e'); p(12, 6, '#ffd23e'); p(12, 7, '#e8382a');
      const fl = Math.floor(tt * 8) % 3;
      p(-1, 11, '#ff7a1a'); p(-2, 12, '#e8382a'); p(-3, 12, '#c82c1a');
      p(-3, 13, fl === 0 ? '#ffe14a' : '#ff9a2a'); p(-2, 13, fl === 1 ? '#ffe14a' : '#ff9a2a'); p(-2, 14, fl === 2 ? '#ffe14a' : '#ff7a1a');
      p(4, 9, '#ffd23e'); p(5, 9, '#ffe14a'); p(6, 10, '#ff9a2a'); p(7, 9, '#ffd23e');
      p(8, 6, '#ffb03a'); p(9, 6, '#ff7a1a');
    } else if (skinId === 'cosmic') {
      /* 성운 탐험가 — 별가루 투구, 별자리 망토, 은하 나침반 */
      box(2, 0, 8, 2, '#3a2a8a'); p(2, 0, '#8a5aff'); p(3, 0, '#8a5aff'); p(4, 0, '#ffffff'); p(6, 0, '#ff8ad8'); p(7, 0, '#4ad8ff'); p(8, 0, '#4ad8ff');
      box(1, 1, 10, 1, '#4a2ab0'); p(1, 1, '#8a5aff'); p(10, 1, '#2a1c70');
      box(3, 4, 6, 1, '#4ad8ff'); p(4, 4, '#ffffff'); p(5, 4, '#ffffff'); p(6, 4, '#b8f6ff');
      const tw = Math.floor(tt * 4) % 2 === 0;
      p(7, 4, tw ? '#ffffff' : '#4ad8ff');
      p(-1, 6, tw ? '#ffe14a' : '#8affea'); p(-2, 7, '#4ad8ff'); p(12, 6, tw ? '#8affea' : '#ffe14a'); p(13, 7, '#8a5aff');
      p(12, 9, tw ? '#ffffff' : '#ffe14a'); p(13, 10, '#4ad8ff'); p(13, 11, tw ? '#ffe14a' : '#ffffff'); p(12, 12, '#8a5aff'); p(11, 11, '#4ad8ff');
      p(-1, 9, '#8a5aff'); p(-2, 9, tw ? '#ffe14a' : '#8a5aff'); p(-2, 10, '#4ad8ff'); p(-3, 10, '#8a5aff'); p(-3, 11, tw ? '#4ad8ff' : '#ffe14a'); p(-2, 11, '#8a5aff'); p(-1, 11, '#ffe14a');
      p(5, 9, '#4ad8ff'); p(6, 9, '#ffffff'); p(6, 10, '#ffe14a'); p(5, 10, '#8affea');
    } else if (skinId === 'emperor') {
      /* 크로노 엠퍼러 — 시간의 톱니 왕관, 모래시계 지팡이, 시계태엽 견갑 */
      box(3, 0, 6, 1, '#ffd23e'); p(3, 0, '#c08a14'); p(8, 0, '#c08a14'); p(4, 0, '#fff2b8'); p(5, 0, '#ff4a5a'); p(6, 0, '#fff2b8'); p(7, 0, '#4a9aff');
      p(3, -1, '#ffd23e'); p(4, -2, '#ffd23e'); p(5, -1, '#c08a14'); p(6, -2, '#fff2b8'); p(7, -2, '#ffd23e'); p(6, -1, '#ffd23e'); p(8, -1, '#ffd23e');
      box(12, 4, 1, 9, '#8a5a2a'); p(11, 3, '#ffd23e'); p(13, 3, '#ffd23e'); p(12, 2, '#fff2b8');
      const gl = Math.floor(tt * 3) % 2 === 0;
      p(11, 4, '#c08a14'); p(13, 4, '#c08a14');
      box(11, 5, 3, 1, gl ? '#4ad8ff' : '#8affea'); box(11, 6, 3, 1, '#ffd23e'); box(11, 7, 3, 1, gl ? '#ffd23e' : '#4ad8ff'); p(12, 6, '#ffffff');
      p(0, 8, '#ffd23e'); p(1, 8, '#fff2b8'); p(0, 9, '#7a4ad8'); p(1, 10, '#c08a14');
      p(11, 8, '#fff2b8'); p(10, 8, '#ffd23e'); p(11, 9, '#7a4ad8'); p(10, 10, '#c08a14');
      p(4, 9, '#fff2b8'); p(7, 9, '#fff2b8'); p(5, 9, '#ffd23e'); p(6, 9, '#ffd23e'); p(5, 10, '#7a4ad8'); p(6, 10, '#7a4ad8');
    } else if (skinId === 'eclipse') {
      /* 월식 암흑 기사 — 검은 월식 후광, 흑요석 판금, 보랏빛 달 조각 검 */
      const gl = Math.floor(tt * 3) % 2 === 0;
      p(4, -3, '#8a4aff'); p(5, -3, '#b88aff'); p(6, -3, '#b88aff'); p(7, -3, '#8a4aff'); p(3, -2, '#8a4aff'); p(8, -2, '#8a4aff');
      p(2, -1, '#5a2ab0'); p(9, -1, '#5a2ab0'); p(5, -2, '#0a0614'); p(6, -2, '#0a0614'); p(4, -2, '#140e26'); p(7, -2, '#140e26');
      p(5, -4, gl ? '#ffd23e' : '#8a4aff'); p(6, -4, gl ? '#8a4aff' : '#ffd23e');
      box(3, 0, 6, 1, '#241a3a'); p(3, 0, '#8a4aff'); p(8, 0, '#8a4aff'); p(2, -1, '#241a3a'); p(9, -1, '#241a3a');
      box(3, 4, 6, 1, '#140e26'); p(4, 4, '#b88aff'); p(5, 4, gl ? '#ffffff' : '#b88aff'); p(6, 4, '#8a4aff'); p(7, 4, gl ? '#8a4aff' : '#ffffff');
      p(0, 7, '#8a4aff'); p(0, 8, '#3a2a5a'); p(1, 8, '#241a3a'); p(11, 7, '#241a3a'); p(11, 8, '#8a4aff'); p(10, 9, '#3a2a5a');
      box(12, 4, 1, 9, '#b88aff'); p(13, 5, '#e8d8ff'); p(13, 6, '#8a4aff'); p(13, 7, '#e8d8ff'); p(13, 8, '#8a4aff'); p(13, 9, '#e8d8ff'); p(13, 10, '#b88aff'); p(11, 4, '#8a4aff'); p(11, 3, '#e8d8ff'); p(12, 2, '#8a4aff');
      box(12, 13, 1, 2, '#140e26');
      const wv = Math.round(Math.sin(tt * 6));
      box(-2, 8, 2, 5, '#1c1630'); p(-1, 8, '#3a2a5a'); p(-2, 11, '#8a4aff'); p(-3, 10 + (wv > 0 ? 1 : 0), '#241a3a'); p(-2, 12, '#140e26'); p(-3, 12 + (wv > 0 ? 1 : 0), '#8a4aff');
    } else if (skinId === 'valkyrie') {
      /* 천공의 발키리 — 날개 달린 은빛 투구, 황금 띠, 청금빛 창 */
      const dy = Math.round(Math.sin(tt * 6));
      p(1, 0 + dy, '#ffffff'); p(0, 1 + dy, '#ffffff'); p(-1, 2 + dy, '#c8d8ff'); p(0, 2 + dy, '#ffffff'); p(0, 3, '#8aa8d8'); p(1, 1, '#eaf2ff');
      p(10, 0 + dy, '#ffffff'); p(11, 1 + dy, '#ffffff'); p(12, 2 + dy, '#c8d8ff'); p(11, 2 + dy, '#ffffff'); p(11, 3, '#8aa8d8'); p(10, 1, '#eaf2ff');
      box(2, 0, 8, 1, '#eaf2ff'); p(3, 0, '#ffffff'); p(4, 0, '#a8bce0'); p(5, 0, '#ffffff'); p(7, 0, '#a8bce0'); p(8, 0, '#ffffff');
      box(2, 1, 8, 1, '#a8bce0'); p(2, 1, '#eaf2ff'); p(9, 1, '#8aa8d8');
      box(2, 2, 8, 1, '#ffd23e'); p(4, 2, '#fff2b8'); p(6, 2, '#3cc8e8'); p(8, 2, '#fff2b8');
      p(4, 4, '#ffffff'); p(7, 4, '#ffffff');
      p(0, 8, '#ffd23e'); p(1, 8, '#fff2b8'); p(0, 9, '#3cc8e8'); p(10, 8, '#ffd23e'); p(11, 8, '#fff2b8'); p(11, 9, '#3cc8e8');
      const wv = Math.round(Math.sin(tt * 6));
      box(-2, 8, 2, 4, '#2a4a8a'); p(-1, 8, '#3cc8e8'); p(-2, 10, '#162a58'); p(-3, 9 + (wv > 0 ? 1 : 0), '#3cc8e8'); p(-3, 10 + (wv > 0 ? 1 : 0), '#162a58');
      box(12, 2, 1, 11, '#ffd23e'); p(11, 2, '#fff2b8'); p(13, 2, '#fff2b8'); p(12, 0, '#ffffff'); p(12, 1, '#eaf2ff'); p(12, 12, '#8a5a2a');
      p(13, 4, Math.floor(tt * 4) % 2 ? '#3cc8e8' : '#ffffff');
    } else if (skinId === 'seraph') {
      /* 세라핌 대천사 — 여섯 날개, 황금 후광, 성화 갑옷 */
      const dy = Math.round(Math.sin(tt * 5));
      const ray = Math.floor(tt * 4) % 2 === 0;
      p(-1, 4 + dy, '#fff6cf'); p(-2, 4 + dy, '#ffffff'); p(-3, 4 + dy, '#ffe9a0'); p(-4, 5 + dy, '#ffffff'); p(-4, 6, '#ffb23e');
      p(12, 4 + dy, '#fff6cf'); p(13, 4 + dy, '#ffffff'); p(14, 4 + dy, '#ffe9a0'); p(15, 5 + dy, '#ffffff'); p(15, 6, '#ffb23e');
      p(-1, 7 + dy, '#ffffff'); p(-2, 7 + dy, '#fff6cf'); p(-3, 7 + dy, '#ffe9a0'); p(-4, 8 + dy, '#ffffff'); p(-4, 9, '#ffb23e');
      p(12, 7 + dy, '#ffffff'); p(13, 7 + dy, '#fff6cf'); p(14, 7 + dy, '#ffe9a0'); p(15, 8 + dy, '#ffffff'); p(15, 9, '#ffb23e');
      p(-1, 10, '#fff6cf'); p(-2, 10, '#ffe9a0'); p(-3, 11, '#ffffff'); p(-2, 11, '#ffb23e');
      p(12, 10, '#fff6cf'); p(13, 10, '#ffe9a0'); p(14, 11, '#ffffff'); p(13, 11, '#ffb23e');
      box(4, -2, 4, 1, '#ffe14a'); p(3, -1, '#fff6cf'); p(8, -1, '#fff6cf'); p(5, -2, '#ffffff'); p(6, -2, '#ffffff');
      p(5, -3, ray ? '#ffffff' : '#ffd23e'); p(6, -3, ray ? '#ffd23e' : '#ffffff'); p(2, -2, ray ? '#ffd23e' : '#ffffff'); p(9, -2, ray ? '#ffffff' : '#ffd23e');
      p(5, 0, '#ffb23e'); p(6, 0, '#ffd23e'); p(5, 1, '#ffe14a'); p(6, 1, '#ffb23e');
      p(4, 4, ray ? '#ffffff' : '#ff7a2a'); p(7, 4, ray ? '#ff7a2a' : '#ffffff');
      p(5, 9, '#ffd23e'); p(6, 9, '#fff6cf'); p(5, 10, '#7fd8ff'); p(6, 10, '#ffd23e');
      p(10, 1 + dy, ray ? '#ffe14a' : '#fff6cf'); p(-2, 2, ray ? '#fff6cf' : '#ffe14a');
    } else if (skinId === 'thief') {
      // black beanie: folded cuff + a tiny gold thread
      box(2, 2, 8, 1, '#262a3e'); box(1, 3, 10, 1, '#3a3f58'); p(4, 3, '#5a6080'); p(7, 3, '#5a6080'); p(6, 1, '#ffd23e');
      // black mask over nose & mouth, knot tails fluttering behind
      box(2, 5, 8, 1, '#14161f'); box(3, 6, 6, 1, '#14161f');
      const wv = Math.round(Math.sin(tt * 8));
      p(0, 5, '#14161f'); p(-1, 6 + (wv > 0 ? 1 : 0), '#14161f'); p(-2, 6 + (wv > 0 ? 1 : 0), '#0a0c14');
      // striped burglar shirt (white / dark horizontal bands)
      box(2, 9, 8, 1, '#2a2e44'); box(2, 10, 8, 1, '#eef0f8'); box(1, 9, 1, 1, '#2a2e44'); box(10, 9, 1, 1, '#2a2e44');
      // belt with gold buckle
      box(3, 11, 6, 1, '#14161f'); p(5, 11, '#ffd23e');
      // small loot sack slung on the back
      box(-2, 8, 3, 5, '#a67a3e'); p(-2, 8, '#d0a45e'); p(0, 9, '#7a5424'); p(-3, 10, '#8a6230'); p(-4, 11, '#6a4a1c'); p(-3, 12, '#6a4a1c');
      p(-1, 7, '#5a3c18'); p(0, 7, '#5a3c18'); p(-1, 10, '#ffd23e');
    } else if (skinId === 'star') {
      /* 별 머리: 등반가 머리를 덮는 반짝이는 황금 5각 별 (귀여운 얼굴 포함) */
      const STAR_MAP = [
        '.....YY.....',
        '....YWWY....',
        '....YWWY....',
        'YYYYYWWYYYYY',
        '.YYYYYYYYYD.',
        '..YYYYYYDD..',
        '..YYYYYYDD..',
        '.YYYY..YDDD.',
        '.YYY....DDD.'
      ];
      const STAR_COL = { Y: '#ffd93e', W: '#fff6a8', D: '#e0a018' };
      const OUT = '#3a2008';
      const cells = {};
      for (let r = 0; r < STAR_MAP.length; r++) {
        for (let c = 0; c < 12; c++) {
          const ch = STAR_MAP[r][c];
          if (ch !== '.' && ch !== ' ') cells[c + ',' + r] = STAR_COL[ch];
        }
      }
      const sy = -1;
      function hasStar(c, r) { return cells[c + ',' + r] !== undefined; }
      /* 1px dark outline around the star for crisp contrast on any sky */
      for (let r = -1; r <= 9; r++) {
        for (let c = -1; c <= 12; c++) {
          if (hasStar(c, r)) continue;
          if (hasStar(c - 1, r) || hasStar(c + 1, r) || hasStar(c, r - 1) || hasStar(c, r + 1)) p(c, sy + r, OUT);
        }
      }
      /* fill the V notch between the two bottom points so no base scarf peeks through */
      p(5, sy + 8, OUT); p(6, sy + 8, OUT);
      /* golden star body */
      for (let r = 0; r < STAR_MAP.length; r++) {
        for (let c = 0; c < 12; c++) {
          const col = cells[c + ',' + r];
          if (col) p(c, sy + r, col);
        }
      }
      /* twinkling star glints around the head */
      const tw = Math.floor(tt * 5) % 2 === 0;
      const tw2 = Math.floor(tt * 3.5 + 1) % 2 === 0;
      p(5, sy + 1, tw ? '#ffffff' : '#fff6a8'); p(5, sy + 2, tw ? '#ffffff' : '#fff6a8');
      if (tw) {
        p(10, -2, '#ffffff'); p(9, -1, '#fff6a8'); p(10, -1, '#ffffff'); p(11, -1, '#fff6a8'); p(10, 0, '#fff6a8');
      } else {
        p(10, -1, '#fff6a8');
      }
      if (tw2) {
        p(-2, 3, '#ffffff'); p(-1, 4, '#fff6a8'); p(-2, 5, '#fff6a8');
        p(13, 6, '#fff6a8'); p(12, 7, '#ffffff');
      } else {
        p(-1, 4, '#fff6a8');
      }
      /* cute face on the star: glossy eyes, rosy cheeks, tiny smile */
      if (state === 'hurt') {
        p(4, sy + 4, OUT); p(3, sy + 5, OUT); p(4, sy + 5, OUT);
        p(7, sy + 4, OUT); p(7, sy + 5, OUT); p(8, sy + 5, OUT);
      } else {
        p(4, sy + 4, '#3a2208'); p(4, sy + 5, '#3a2208');
        p(7, sy + 4, '#3a2208'); p(7, sy + 5, '#3a2208');
        if (tw2) { p(4, sy + 4, '#ffffff'); p(7, sy + 4, '#ffffff'); }
      }
      p(3, sy + 5, '#ff9c6a'); p(8, sy + 5, '#ff9c6a');
      p(5, sy + 6, '#c8681a'); p(6, sy + 6, '#c8681a');
      /* chest star emblem */
      const em = Math.floor(tt * 3) % 2 === 0 ? '#fff6a8' : '#ffd93e';
      p(5, 9, '#fff6a8'); p(4, 10, em); p(5, 10, '#ffffff'); p(6, 10, em); p(5, 11, '#ffd93e');
      /* comet-trail sparkles while airborne or dashing */
      if (state === 'jump' || state === 'doublejump' || state === 'dash') {
        const dy = state === 'dash' ? 2 : 0;
        p(-2, 6 + dy, '#ffe98a'); p(-3, 8 + dy, '#ffd93e'); p(-1, 11 + dy, '#4ad8ff'); p(-2, 13 + dy, '#4ad8ff');
      }
    } else if (skinId === 'water') {
      /* 물 등반가: 물결 망토 + 파도 머리 + 물방울 왕관 + 거품 목걸이 */
      const bob = Math.round(Math.sin(tt * 4) * 1);
      /* back: wave cape */
      box(-3, 7, 3, 6, '#1c8ad8'); p(-2, 7, '#4ad8ff'); p(-1, 7, '#8ae8ff'); p(-3, 8, '#0c5ab8');
      p(-4, 9 + bob, '#4ad8ff'); p(-4, 10 + bob, '#1c8ad8'); p(-3, 11, '#0c5ab8'); p(-2, 12, '#1c8ad8');
      /* wave crest hair (cap rows) */
      box(1, 1, 10, 1, '#4ad8ff'); p(2, 1, '#bff4ff'); p(4, 1, '#eafcff'); p(7, 1, '#bff4ff'); p(9, 1, '#4ad8ff');
      box(2, 2, 8, 1, '#1c8ad8'); p(3, 2, '#8ae8ff'); p(6, 2, '#8ae8ff'); p(8, 2, '#1c8ad8');
      /* droplet crown */
      p(5, -3, '#bff4ff'); p(5, -2, '#4ad8ff'); p(4, -1, '#4ad8ff'); p(5, -1, '#eafcff'); p(6, -1, '#4ad8ff');
      p(4, 0, '#1c8ad8'); p(5, 0, '#8ae8ff'); p(6, 0, '#1c8ad8');
      p(2, -1, '#8ae8ff'); p(9, -1, '#8ae8ff'); p(1, 0, '#4ad8ff'); p(10, 0, '#4ad8ff');
      /* bubble necklace & foam sparkles */
      const bub = Math.floor(tt * 5) % 2 === 0;
      p(2, 8, bub ? '#ffffff' : '#bff4ff'); p(9, 8, bub ? '#bff4ff' : '#ffffff'); p(4, 12, '#8ae8ff'); p(7, 12, '#bff4ff');
      /* splashing droplets while airborne or dashing */
      if (state === 'jump' || state === 'doublejump' || state === 'dash' || state === 'fall') {
        const dy = Math.round(Math.sin(tt * 6) * 1.2);
        p(-2, 4 + dy, '#8ae8ff'); p(13, 6 - dy, '#bff4ff'); p(-1, 11 + dy, '#4ad8ff'); p(12, 12 - dy, '#eafcff');
      }
    } else if (skinId === 'phantom') {
      /* 유령 등반가: 도깨비불 머리 + 반짝이는 유령 눈 + 안개 꼬리 + 떠도는 불빛 */
      const gl = Math.round(Math.sin(tt * 3.2) * 1.2);
      /* wispy ghost tail under the legs */
      box(3, 14, 6, 1, '#8affea'); p(2, 15, '#c8e8ff'); p(4, 15, '#7a5aff'); p(6, 15, '#8affea'); p(8, 15, '#c8e8ff'); p(9, 14, '#7a5aff');
      p(1, 13, '#c8e8ff'); p(10, 13, '#8affea');
      /* ghost flame crown */
      p(4, -2, '#8affea'); p(5, -3, '#c8e8ff'); p(6, -3, '#8affea'); p(7, -2, '#7a5aff'); p(3, -1, '#c8e8ff'); p(8, -1, '#8affea');
      /* glowing ghost eyes */
      p(4, 4, '#8affea'); p(4, 5, '#ffffff'); p(7, 4, '#8affea'); p(7, 5, '#ffffff');
      /* floating will-o-wisp sparkles */
      const tw = Math.floor(tt * 4) % 2 === 0;
      p(-2, 5 + gl, tw ? '#c8e8ff' : '#8affea'); p(13, 7 - gl, tw ? '#8affea' : '#c8e8ff');
      p(-1, 10 - gl, '#7a5aff'); p(12, 11 + gl, '#c8e8ff'); p(5, 12, tw ? '#ffffff' : '#8affea');
    }
  }

  /* ---------------------------------------------------------
     물감 (PAINT) — 스킨 팔레트에 부위별 색 덮어쓰기
     paint = { cap?: {color, shade, light}, jacket?: {...}, scarf?: {...} } | null
       · cap    → 스프라이트 c / C (모자·머리 포인트)
       · jacket → 스프라이트 j / J (재킷·의상)
       · scarf  → 스프라이트 r / R (목도리·포인트)
     --------------------------------------------------------- */
  function resolvePalette(skinId, paint) {
    const base = SKIN_PAL[skinId] || PAL;
    if (!paint) return base;
    let out = null;
    function ensure() { if (!out) { out = {}; for (const k in base) out[k] = base[k]; } return out; }
    if (paint.cap) { ensure(); out.c = paint.cap.color; out.C = paint.cap.shade; }
    if (paint.jacket) { ensure(); out.j = paint.jacket.color; out.J = paint.jacket.shade; }
    if (paint.scarf) { ensure(); out.r = paint.scarf.color; out.R = paint.scarf.shade; }
    return out || base;
  }

  /* ---------------------------------------------------------
     장착 아이템 (ACCESSORIES) — 꾸미기 전용 8비트 도트
     hat  : 머리 위에 (스킨 오버레이 다음에 그림)
     back : 몸 뒤에 (기본 스프라이트보다 먼저 그림 — 망토·날개·제트팩)
     --------------------------------------------------------- */
  const ITEM_SLOT = { cap: 'hat', beret: 'hat', headphones: 'hat', explorer: 'hat', crown: 'hat', red_cape: 'back', star_cape: 'back', wings: 'back', jetpack: 'back' };
  function drawItemOverlay(ctx, itemId, x0, y0, s, state, t) {
    if (!itemId || !ITEM_SLOT[itemId]) return;
    function p(cx, cy, c) { ctx.fillStyle = c; ctx.fillRect(x0 + cx * s, y0 + cy * s, s, s); }
    function box(cx, cy, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x0 + cx * s, y0 + cy * s, w * s, h * s); }
    const tt = t || 0;
    if (itemId === 'cap') {
      /* 캡 모자 — 빨간 왕관 + 흰 앞면 패치 + 앞으로 삐죽한 챙 */
      box(2, -1, 8, 2, '#e8384a'); p(2, -1, '#ff8a94'); p(3, -1, '#ff8a94'); p(5, -2, '#e8384a'); p(6, -2, '#ff8a94'); p(8, 0, '#c8202a');
      box(1, 1, 10, 1, '#c8202a'); p(1, 1, '#e8384a');
      p(5, 0, '#ffffff'); p(6, 0, '#ffffff'); p(5, -1, '#fff2e0'); p(6, -1, '#fff2e0');
      box(10, 2, 4, 1, '#c8202a'); p(13, 2, '#a01820'); p(11, 2, '#e8384a');
    } else if (itemId === 'beret') {
      /* 베레모 — 비스듬히 기울어진 자줏빛 베레모 + 꼭지 */
      box(1, 0, 10, 2, '#8a3ad0'); p(1, 0, '#c88aff'); p(2, 0, '#c88aff'); p(3, -1, '#8a3ad0'); p(4, -1, '#c88aff'); p(5, -2, '#8a3ad0'); p(6, -2, '#c88aff'); p(7, -2, '#8a3ad0');
      p(8, 0, '#a85af0'); p(9, 1, '#5a2a9a'); p(10, 2, '#8a3ad0'); p(0, 1, '#5a2a9a'); p(6, -3, '#c88aff'); p(6, -4, '#8a3ad0');
      box(2, 2, 8, 1, '#5a2a9a');
    } else if (itemId === 'headphones') {
      /* 헤드폰 — 머리를 감싸는 밴드 + 양쪽 이어컵 (리듬에 맞춰 발광) */
      const bl = Math.floor(tt * 4) % 2 === 0;
      box(2, -1, 8, 1, '#00f0ff'); p(1, 0, '#00f0ff'); p(10, 0, '#00f0ff'); p(0, 1, '#00c8e0'); p(11, 1, '#00c8e0');
      box(3, 0, 6, 1, '#1c2440'); p(4, -1, '#00f0ff'); p(7, -1, '#00f0ff');
      box(0, 2, 2, 4, '#1c2440'); box(10, 2, 2, 4, '#1c2440');
      p(0, 3, bl ? '#00f0ff' : '#00c8e0'); p(1, 3, '#1c2440'); p(10, 3, bl ? '#00f0ff' : '#00c8e0'); p(11, 3, '#1c2440');
      p(0, 5, '#ff2fa8'); p(11, 5, '#ff2fa8'); p(1, 2, '#00f0ff'); p(10, 2, '#00f0ff');
    } else if (itemId === 'explorer') {
      /* 탐험가 헬멧 — 카키색 사파리 헬멧 + 고글 */
      box(3, -1, 6, 1, '#c8a860'); p(4, -1, '#e8d090'); p(5, -2, '#c8a860'); p(6, -2, '#e8d090'); p(7, -1, '#e8d090');
      box(2, 0, 8, 1, '#c8a860'); p(2, 0, '#e8d090'); p(8, 0, '#a8884a');
      box(1, 1, 10, 1, '#b8944a'); p(1, 1, '#d8b870'); p(9, 1, '#8a6a2a');
      box(0, 2, 12, 1, '#8a6a2a'); p(0, 2, '#a8884a'); p(11, 2, '#6a4e1a');
      box(3, 3, 3, 1, '#4ad8ff'); box(6, 3, 3, 1, '#4ad8ff'); p(4, 3, '#ffffff'); p(7, 3, '#ffffff'); p(3, 3, '#1c88c0'); p(8, 3, '#1c88c0');
      p(2, 3, '#c8a860'); p(9, 3, '#c8a860');
    } else if (itemId === 'crown') {
      /* 왕관 — 보석 박힌 황금 왕관 */
      box(3, 0, 6, 1, '#ffd23e'); p(4, 0, '#ff4a5a'); p(6, 0, '#4a9aff'); p(8, 0, '#38d888'); p(3, 0, '#c8891a'); p(8, 0, '#c8891a');
      box(3, -1, 6, 1, '#ffd23e'); p(3, -1, '#c8891a'); p(5, -1, '#fff2b8'); p(8, -1, '#c8891a');
      p(3, -2, '#ffd23e'); p(4, -2, '#ffe07a'); p(5, -3, '#ffd23e'); p(6, -2, '#ffd23e'); p(7, -2, '#fff2b8'); p(8, -2, '#ffd23e'); p(6, -3, '#fff2b8');
    } else if (itemId === 'red_cape') {
      /* 빨간 망토 — 어깨에서 바람에 펄럭이며 흐르는 영웅 망토 */
      const wv = Math.round(Math.sin(tt * 6));
      box(-3, 7, 3, 7, '#d8302a'); p(-2, 7, '#ff7a6a'); p(-1, 7, '#e8382a'); p(-3, 8, '#a01818');
      p(-4, 9 + (wv > 0 ? 1 : 0), '#e8382a'); p(-4, 10 + (wv > 0 ? 1 : 0), '#a01818'); p(-3, 13, '#a01818'); p(-2, 13 + (wv > 0 ? 1 : 0), '#e8382a');
      p(0, 8, '#e8382a'); p(0, 9, '#a01818'); p(-1, 12, '#ff7a6a');
    } else if (itemId === 'star_cape') {
      /* 별빛 망토 — 밤하늘빛 망토에 반짝이는 별 */
      const wv = Math.round(Math.sin(tt * 6));
      const tw = Math.floor(tt * 4) % 2 === 0;
      box(-3, 7, 3, 7, '#1c2a6a'); p(-2, 7, '#2a3a9a'); p(-1, 7, '#4a5ac8'); p(-3, 8, '#111a44');
      p(-4, 9 + (wv > 0 ? 1 : 0), '#2a3a9a'); p(-4, 10 + (wv > 0 ? 1 : 0), '#111a44');
      p(-2, 9, tw ? '#ffe14a' : '#ffffff'); p(-3, 11, '#4ad8ff'); p(-2, 12, tw ? '#ffffff' : '#ffe14a'); p(-1, 13, '#4ad8ff'); p(0, 8, '#4ad8ff');
    } else if (itemId === 'wings') {
      /* 작은 날개 — 하늘하늘 퍼덕이는 깃털 날개 */
      const dy = Math.round(Math.sin(tt * 5));
      p(-1, 6 + dy, '#ffffff'); p(-2, 6 + dy, '#ffffff'); p(-3, 7 + dy, '#e6f0ff'); p(-4, 7 + dy, '#ffffff'); p(-4, 8, '#c8d8ff'); p(-3, 8, '#ffffff'); p(-3, 9, '#e6f0ff'); p(-2, 9, '#c8d8ff'); p(-2, 10, '#e6f0ff');
      p(12, 6 + dy, '#ffffff'); p(13, 6 + dy, '#ffffff'); p(14, 7 + dy, '#e6f0ff'); p(15, 7 + dy, '#ffffff'); p(15, 8, '#c8d8ff'); p(14, 8, '#ffffff'); p(14, 9, '#e6f0ff'); p(13, 9, '#c8d8ff'); p(13, 10, '#e6f0ff');
      p(-1, 8, '#ffd23e'); p(12, 8, '#ffd23e');
    } else if (itemId === 'jetpack') {
      /* 제트팩 — 등에 멘 금속 탱크 두 개 + 솟구치는 불꽃 */
      const fl = Math.floor(tt * 12) % 3;
      box(-3, 7, 3, 5, '#8a98b8'); p(-3, 7, '#c8d4f0'); p(-2, 7, '#c8d4f0'); p(-1, 8, '#5a6888'); p(-3, 11, '#5a6888'); p(-1, 11, '#5a6888');
      p(-2, 9, '#00f0ff'); p(-2, 8, '#ffd23e'); p(-3, 9, '#3cc8e8'); p(-1, 9, '#3cc8e8'); p(0, 8, '#ff8a2a');
      p(-2, 12, fl === 0 ? '#fff2a0' : '#ffd23e'); p(-2, 13, fl === 1 ? '#ffd23e' : '#ff8a2a'); p(-1, 12, '#ff8a2a'); p(-1, 13, fl === 2 ? '#ffd23e' : '#ff5a1a'); p(-3, 12, '#ff8a2a'); p(-2, 14, fl === 0 ? '#ff8a2a' : '#fff2a0');
    }
  }

  function drawClimber(ctx, cx, feetScreenY, facing, state, animT, opts) {
    opts = opts || {};
    const frame = getFrame(state, animT);
    if (!frame) return;
    if (opts.blink && Math.floor((opts.blinkT || 0) * 18) % 2 === 0) return;
    const s = Math.max(1, Math.round(opts.scale || 1));
    const pal = resolvePalette(opts.skin, opts.paint);
    const items = opts.items || null;
    const x0 = Math.round(cx - 6 * s);
    const y0 = Math.round(feetScreenY) - 16 * s;
    ctx.save();
    /* 유령 등반가(반투명 스킨): 몸과 장식을 반투명하게 그려 물리 판정과 별개로 유령처럼 보이게 한다 */
    if (opts.skin === 'phantom') {
      ctx.globalAlpha = 0.6 + 0.08 * Math.sin((animT || 0) * 4.5);
    }
    if (facing < 0) {
      ctx.translate(x0 + 12 * s, 0);
      ctx.scale(-1, 1);
      ctx.translate(-x0, 0);
    }
    /* back accessories (망토 · 날개 · 제트팩) sit behind the climber */
    if (items && items.back) drawItemOverlay(ctx, items.back, x0, y0, s, state, animT);
    for (let r = 0; r < 16; r++) {
      const row = frame[r];
      for (let c = 0; c < 12; c++) {
        const ch = row[c];
        if (ch === '.' || ch === ' ') continue;
        const col = pal[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x0 + c * s, y0 + r * s, s, s);
      }
    }
    drawSkinOverlay(ctx, opts.skin, x0, y0, s, state, animT);
    /* hat / head accessories sit on top of the skin overlay */
    if (items && items.hat) drawItemOverlay(ctx, items.hat, x0, y0, s, state, animT);
    ctx.restore();
  }

  /* Fusion (합성) aura: orbiting pixel sparkles that grow with the fusion
     level (Lv.2: 2 sparkles … Lv.5: 8 sparkles + gold/pink/cyan star bursts).
     scale=1 in the 480x270 game canvas; larger for shop/inventory previews. */
  function drawFusionAura(ctx, cx, feetY, level, t, scale) {
    level = Math.floor(level || 1);
    if (!(level >= 2)) return;
    const sc = scale || 1;
    const tt = t || 0;
    const X = cx, Y = feetY - 8 * sc;
    const n = Math.min(8, (level - 1) * 2);
    const cols = level >= 5 ? ['#ffe14a', '#ff8ad8', '#8affff', '#ffffff', '#8affa0']
      : (level >= 4 ? ['#ffe14a', '#fff2b8', '#ffb84a'] : (level >= 3 ? ['#8fe8ff', '#ffffff', '#ffe14a'] : ['#ffffff', '#ffe9a6']));
    const px = Math.max(1, Math.round(sc));
    ctx.save();
    if (level >= 4) {
      ctx.globalAlpha = 0.32 + 0.18 * Math.sin(tt * 4);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + tt * (level >= 5 ? 1.8 : 0.9);
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(Math.round(cx + Math.cos(a) * 12 * sc - px / 2), Math.round(feetY + Math.sin(a) * 3.5 * sc), px, px);
      }
    }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + tt * (1.1 + level * 0.22);
      const rad = (8 + ((i * 5) % 3)) * sc;
      const sx = Math.round(X + Math.cos(a) * rad);
      const sy = Math.round(Y + Math.sin(a) * rad * 0.9);
      const tw = 0.55 + 0.45 * Math.sin(tt * 6 + i * 1.7);
      ctx.globalAlpha = Math.max(0.2, tw);
      ctx.fillStyle = cols[i % cols.length];
      if (level >= 5 && i % 2 === 0) {
        ctx.fillRect(sx - px, sy, px * 3, px); ctx.fillRect(sx, sy - px, px, px * 3);
      } else {
        ctx.fillRect(sx, sy, px, px);
        if (level >= 4) { ctx.fillRect(sx - px, sy - px, px, px); ctx.fillRect(sx + px, sy + px, px, px); }
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /* Draw an animated climber preview into a small shop/inventory canvas.
     opts = { paint: {...}, items: { hat, back } } are optional (물감 · 장착 아이템). */
  function drawClimberPreview(canvas, skinId, state, t, level, opts) {
    if (!canvas) return;
    opts = opts || {};
    const c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    const W = canvas.width, H = canvas.height;
    c.clearRect(0, 0, W, H);
    /* rows -4..15 (20 rows) leave headroom for tall hats, halos & wings */
    const s = Math.max(1, Math.floor(Math.min(W / 18, H / 22)));
    const feetY = Math.round((H + 20 * s) / 2) - Math.round(s * 0.5);
    // little pixel pedestal shadow under the feet
    c.fillStyle = 'rgba(4, 8, 28, 0.55)';
    const rx = 5 * s, ry = Math.max(2, Math.round(s * 0.75));
    for (let dy = -ry; dy <= ry; dy++) {
      const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
      c.fillRect(Math.round(W / 2 - half), Math.round(feetY + 1 + dy), half * 2 + 1, 1);
    }
    drawClimber(c, W / 2, feetY, 1, state || 'idle', t || 0, {
      skin: skinId || 'classic', scale: s, paint: opts.paint || null, items: opts.items || null
    });
    drawFusionAura(c, W / 2, feetY, level || 1, t || 0, s);
  }

  /* Draw an accessory preview (classic climber wearing the item) for the shop/inventory item cards. */
  function drawItemPreview(canvas, itemId, t) {
    if (!canvas) return;
    const slot = ITEM_SLOT[itemId] || 'hat';
    const items = { hat: null, back: null };
    items[slot] = itemId;
    const tt = t || 0;
    const state = (Math.floor(tt / 2.2) % 2 === 0) ? 'run' : 'idle';
    drawClimberPreview(canvas, 'classic', state, tt, 1, { items: items });
  }

  /* =========================================================
     v1.3.0 신규 모드 연출 — 투명 모드(반투명 실루엣 · 기준 블록 표시) · 쓰나미 모드(차오르는 파도)
     ========================================================= */
  /* 투명 모드: 기준 블록 위에 서 있을 때 드러나는 투명 발판의 반투명 실루엣 + 점선 테두리 */
  function drawGhostPlatform(ctx, p, sxp, syp, t) {
    const x = Math.round(sxp), y = Math.round(syp), w = Math.round(p.w);
    ctx.save();
    ctx.globalAlpha = 0.34;
    drawPlatform(ctx, p, sxp, syp, t);
    ctx.restore();
    const col = (Math.floor((t || 0) * 3) % 2 === 0) ? '#bff4ff' : '#7fd8ff';
    ctx.fillStyle = col;
    for (let i = 0; i < w; i += 4) {
      ctx.fillRect(x + i, y, Math.min(2, w - i), 1);
      ctx.fillRect(x + i, y + 12, Math.min(2, w - i), 1);
    }
    for (let j = 0; j < 12; j += 4) {
      ctx.fillRect(x, y + j, 1, Math.min(2, 12 - j));
      ctx.fillRect(x + w - 1, y + j, 1, Math.min(2, 12 - j));
    }
    /* tiny sparkle so the hidden block reads as a discoverable silhouette */
    ctx.fillStyle = '#eafcff';
    ctx.fillRect(x + Math.floor(w / 2), y - 3, 1, 1);
    ctx.fillRect(x + Math.floor(w / 2) - 3, y - 1, 1, 1);
    ctx.fillRect(x + Math.floor(w / 2) + 3, y - 1, 1, 1);
  }

  /* 투명 모드: 불투명한 기준 블록 상단의 은은한 금빛 표시 (다른 발판과 확실히 구분) */
  function drawAnchorMark(ctx, sxp, syp, w, t, id) {
    const x = Math.round(sxp), y = Math.round(syp), ww = Math.round(w);
    const pulse = 0.55 + 0.35 * Math.sin((t || 0) * 4 + (id || 0));
    ctx.save();
    ctx.globalAlpha = Math.max(0.25, Math.min(0.95, pulse));
    ctx.fillStyle = '#ffe98a';
    ctx.fillRect(x, y - 2, ww, 1);
    ctx.fillRect(x, y - 2, 1, 3);
    ctx.fillRect(x + ww - 1, y - 2, 1, 3);
    ctx.fillRect(x + (ww >> 1) - 1, y - 4, 3, 1);
    ctx.restore();
  }

  /* 쓰나미 모드: 아래에서부터 차오르는 픽셀 아트 파도 (surfaceY = 물 표면의 화면 y)
     반투명 물이라 잠긴 발판·플레이어가 비쳐 보인다. 파도의 마루와 거품은 t 에 따라 일렁인다. */
  function drawTsunami(ctx, surfaceY, t, vw, vh) {
    const W = vw || VW, H = vh || VH;
    const surf = Math.round(surfaceY);
    if (surf >= H) return;                      /* 화면 아래에 있으면 그리지 않는다 */
    const top = Math.max(-24, surf);
    ctx.save();
    /* 물 몸통: 반투명 레이어 (깊을수록 진한 남색) */
    ctx.fillStyle = 'rgba(26, 98, 214, 0.60)';
    ctx.fillRect(0, Math.max(0, top), W, H - Math.max(0, top));
    ctx.fillStyle = 'rgba(12, 58, 164, 0.38)';
    ctx.fillRect(0, Math.max(0, Math.min(H, top + 28)), W, H - Math.max(0, Math.min(H, top + 28)));
    ctx.fillStyle = 'rgba(6, 30, 104, 0.40)';
    ctx.fillRect(0, Math.max(0, Math.min(H, top + 64)), W, H - Math.max(0, Math.min(H, top + 64)));
    /* 일렁이는 물살 줄무늬 */
    ctx.fillStyle = 'rgba(180, 236, 255, 0.26)';
    for (let i = 0; i < 10; i++) {
      const span = W + 80;
      const bx = (((i * 71 + (t * 34 * (i % 2 ? 1 : -1))) % span) + span) % span - 30;
      const by = top + 16 + i * 15 + Math.round(Math.sin(t * 3 + i * 1.3) * 2);
      if (by > top + 4 && by < H - 2) ctx.fillRect(Math.round(bx), by, 12 + (i % 3) * 7, 2);
    }
    /* 픽셀 파도 마루 + 흰 거품 (계단식 사인 곡선) */
    for (let x = 0; x < W; x += 2) {
      const wv = Math.sin(x * 0.075 + t * 5.2) * 2.4 + Math.sin(x * 0.031 - t * 2.7) * 1.6;
      const y = top + Math.round(wv);
      if (y >= H) continue;
      const yy = Math.max(0, y);
      ctx.fillStyle = '#3a9cff';
      ctx.fillRect(x, yy, 2, 3);
      const foam = Math.sin(x * 0.19 + t * 7.0) > 0.3;
      ctx.fillStyle = foam ? '#eafcff' : '#9be4ff';
      ctx.fillRect(x, yy - 1, 2, 2);
      if (foam && ((x >> 1) % 5) === 0 && yy >= 3) ctx.fillRect(x, yy - 3, 2, 2);
    }
    ctx.restore();
  }

  /* =========================================================
     PLATFORMS / ITEMS
     p = { x, y, w, kind, move, spring, crumble, slippery, state, bounceAnim, shakeT }
     sxp = screen x of left edge, syp = screen y of the top surface
     ========================================================= */
  /* =========================================================
     CUSTOM STAGE — 테마 발판 · 가시 블록 · 배경 · 썸네일
     ========================================================= */
  const CUSTOM_STARS = {}, CUSTOM_SKYLINES = {};
  const CUSTOM_FALLBACK_DESIGN = { id: 'namsan_brick', pattern: 'brick', colors: { top: '#ffe9d2', body: '#b8553a', dark: '#6e2c1c', accent: '#ffd6a8', hi: '#fff4e6' } };
  const CUSTOM_FALLBACK_BG = { id: 'seoul_sunset', sky: ['#221a5c', '#4a2478', '#8a3474', '#d05a6a', '#ff9a5a', '#ffd28a'], starSeed: 11, starCount: 30, starMax: 120, cloud: ['#c86a7a', '#8a3a68'], skyline: null };

  function customDesignOf(id) {
    const D = TOWER.Data;
    if (D && D.customDesignMeta) return D.customDesignMeta(id);
    return CUSTOM_FALLBACK_DESIGN;
  }
  function customBgOf(id) {
    const D = TOWER.Data;
    if (D && D.customBgMeta) return D.customBgMeta(id);
    return CUSTOM_FALLBACK_BG;
  }
  function customStarsFor(bg) {
    const key = 's' + bg.starSeed;
    if (!CUSTOM_STARS[key]) CUSTOM_STARS[key] = makeStars(bg.starSeed, bg.starCount || 40, 0, bg.starMax || 180);
    return CUSTOM_STARS[key];
  }
  function customSkylineFor(cfg) {
    const key = 'k' + cfg.seed;
    if (!CUSTOM_SKYLINES[key]) CUSTOM_SKYLINES[key] = buildSkyline(cfg.seed, cfg.n, { minH: cfg.minH, maxH: cfg.maxH });
    return CUSTOM_SKYLINES[key];
  }

  function drawCustomPlatform(ctx, bx, by, w, t, p) {
    const meta = customDesignOf(p.design);
    const c = meta.colors;
    const pat = meta.pattern;
    /* 공통 3단 레이어: 밟는 윗면(top) · 몸체(body) · 아래 그늘(dark) */
    if (pat === 'glass') {
      ctx.fillStyle = 'rgba(58, 120, 200, 0.92)';
      ctx.fillRect(bx, by + 3, w, 7);
    } else {
      rect(ctx, bx, by + 3, w, 6, c.body);
    }
    rect(ctx, bx, by, w, 3, c.top);
    rect(ctx, bx, by + 9, w, 2, c.dark);
    if (pat === 'brick') {
      for (let i = 8; i < w - 4; i += 14) rect(ctx, bx + i, by + 3, 1, 6, c.dark);
      rect(ctx, bx + 2, by + 5, Math.max(2, w - 4), 1, c.accent);
      for (let i = 4; i < w - 6; i += 14) rect(ctx, bx + i, by + 7, 6, 1, c.dark);
    } else if (pat === 'truss') {
      for (let i = 2; i < w - 6; i += 10) {
        rect(ctx, bx + i, by + 4, 2, 1, c.dark);
        rect(ctx, bx + i + 3, by + 5, 2, 1, c.dark);
        rect(ctx, bx + i + 6, by + 6, 2, 1, c.dark);
        rect(ctx, bx + i + 6, by + 4, 2, 1, c.dark);
        rect(ctx, bx + i + 3, by + 5, 2, 1, c.dark);
        rect(ctx, bx + i, by + 6, 2, 1, c.dark);
      }
      for (let i = 3; i < w - 2; i += 8) rect(ctx, bx + i, by + 1, 1, 1, c.hi);
    } else if (pat === 'stripe') {
      for (let i = 6; i < w - 4; i += 16) {
        rect(ctx, bx + i, by + 3, 5, 6, c.accent);
        rect(ctx, bx + i + 2, by + 5, 1, 2, c.body);
      }
      rect(ctx, bx + 3, by + 1, 4, 1, c.hi);
    } else if (pat === 'jade') {
      for (let i = 6; i < w - 4; i += 15) {
        rect(ctx, bx + i, by + 1, 2, 9, c.accent);
        rect(ctx, bx + i, by, 2, 1, c.top);
      }
      rect(ctx, bx + 2, by + 4, 3, 1, c.hi);
      rect(ctx, bx + w - 7, by + 5, 4, 1, c.dark);
    } else if (pat === 'glass') {
      rect(ctx, bx + 4, by + 4, Math.min(8, Math.max(2, w - 8)), 1, c.hi);
      rect(ctx, bx + Math.max(6, w - 16), by + 6, 5, 1, c.accent);
      for (let i = 14; i < w - 6; i += 22) rect(ctx, bx + i, by + 3, 1, 6, c.dark);
      rect(ctx, bx + 2, by + 1, 4, 1, c.hi);
    } else if (pat === 'gold') {
      rect(ctx, bx + 2, by + 5, Math.max(2, w - 4), 1, c.hi);
      for (let i = 9; i < w - 5; i += 16) {
        rect(ctx, bx + i, by + 3, 4, 4, c.dark);
        rect(ctx, bx + i + 1, by + 3, 2, 4, c.accent);
      }
    } else if (pat === 'spiral') {
      for (let i = 0; i < w - 2; i += 6) {
        const off = (i % 12 === 0) ? 0 : 2;
        rect(ctx, bx + i, by + 3 + off, 3, 3, c.accent);
        rect(ctx, bx + i + 3, by + 3 + (2 - off), 3, 3, c.dark);
      }
      rect(ctx, bx + 2, by + 1, 5, 1, c.hi);
    } else { /* silver */
      for (let i = 4; i < w - 3; i += 9) rect(ctx, bx + i, by + 3, 1, 7, c.hi);
      rect(ctx, bx + 2, by + 5, Math.max(2, w - 4), 1, c.accent);
      rect(ctx, bx + w - 6, by + 3, 3, 3, c.accent);
    }
    if (p.move) {
      const restX = p.baseX !== undefined ? p.baseX : p.x;
      const restY = p.baseY !== undefined ? p.baseY : p.y;
      const vertical = Math.abs(p.move.toX - restX) < 0.01 && Math.abs(p.move.toY - restY) > 0.01;
      const cx = bx + Math.floor(w / 2);
      if (vertical) {
        rect(ctx, cx - 1, by - 10, 2, 10, c.dark);
        rect(ctx, cx - 5, by - 12, 10, 2, c.accent);
        const up = Math.floor((t || 0) * 3 + (p.id || 0)) % 2 === 0;
        rect(ctx, cx - 3, by + 4 + (up ? 2 : 0), 2, 1, c.hi);
        rect(ctx, cx - 2, by + 3 + (up ? 2 : 0), 1, 3 - (up ? 2 : 0), c.hi);
        rect(ctx, cx + 1, by + 4 + (up ? 0 : 2), 2, 1, c.hi);
        rect(ctx, cx + 2, by + 3 + (up ? 0 : 2), 1, 3 - (up ? 0 : 2), c.hi);
      } else {
        rect(ctx, cx - 1, by - 6, 2, 6, c.dark);
        rect(ctx, cx - 5, by - 8, 10, 2, c.accent);
        const dir = Math.floor((t || 0) * 2 + (p.id || 0)) % 2 === 0 ? 1 : -1;
        rect(ctx, cx - 4, by + 5, 8, 1, c.hi);
        rect(ctx, cx - 4 + (dir > 0 ? 0 : 7), by + 4, 1, 3, c.hi);
      }
    }
  }

  /* 가시 블록: 밟을 수 없는 위험 블록 (game.js 가 충돌 시 하트 1개 차감) */
  function drawSpike(ctx, x, sy, w, t, id) {
    const bx = Math.round(x), by = Math.round(sy);
    rect(ctx, bx, by + 8, w, 3, '#5a6488');
    rect(ctx, bx, by + 8, w, 1, '#9aa4c0');
    for (let i = 0; i + 8 <= w + 1; i += 8) {
      rect(ctx, bx + i + 1, by + 6, 6, 2, '#c8d4f0');
      rect(ctx, bx + i + 2, by + 4, 4, 2, '#e8f0ff');
      rect(ctx, bx + i + 3, by + 2, 2, 2, '#f8fbff');
      rect(ctx, bx + i + 3, by, 2, 1, '#ff5a4a');
    }
    const glow = (Math.sin((t || 0) * 5 + (id || 0)) + 1) / 2;
    if (glow > 0.72) px(ctx, bx + Math.floor(w / 2), by - 2, '#ffb0a0');
  }

  function backdropCustomStage(ctx, stage, cam, t, dim) {
    const bg = customBgOf(stage && stage.customBg);
    bandedSky(ctx, bg.sky, dim * 0.9);
    if (bg.starCount) drawStars(ctx, customStarsFor(bg), t, bg.starMax);
    if (bg.sun) {
      ctx.globalAlpha = 0.22;
      disc(ctx, bg.sun.x, bg.sun.y, bg.sun.r + 12, bg.sun.glow || bg.sun.col);
      ctx.globalAlpha = 0.4;
      disc(ctx, bg.sun.x, bg.sun.y, bg.sun.r + 6, bg.sun.glow || bg.sun.col);
      ctx.globalAlpha = 1;
      disc(ctx, bg.sun.x, bg.sun.y, bg.sun.r, bg.sun.col);
      disc(ctx, bg.sun.x - 3, bg.sun.y - 3, Math.max(3, bg.sun.r - 5), '#fff6dc');
    }
    if (bg.moon) drawMoon(ctx, bg.moon.x, bg.moon.y, bg.moon.r, bg.moon.col, bg.moon.shade || '#101a48', false);
    if (bg.skyline) {
      drawSkyline(ctx, customSkylineFor(bg.skyline), cam, {
        p: 0.3, col: bg.skyline.col, roofCol: bg.skyline.roof, litChance: bg.skyline.lit,
        winWarm: bg.skyline.warm, winCool: bg.skyline.cool, neon: !!bg.skyline.neon, t: t
      });
    }
    const clouds = bg.cloud || ['#2a3a70', '#1a2650'];
    const nClouds = bg.cloudDense ? 7 : 5;
    for (let i = 0; i < nClouds; i++) {
      const sp = 4 + (i % 3) * 2;
      const alt = 40 + i * 37;
      const y = (((alt + cam * 0.45) % (VH + 70)) + (VH + 70)) % (VH + 70) - 40;
      const x = (((i * 113 + t * sp) % (VW + 170)) + (VW + 170)) % (VW + 170) - 85;
      drawCloud(ctx, x, VH - y, 2 + (i % 3), clouds[0], clouds[1]);
    }
  }

  /* 보관소 · 슬롯 카드용 미니 썸네일 (160x100 캔버스) */
  function drawCustomThumb(canvas, rawStage, t) {
    const c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    const W = canvas.width, H = canvas.height;
    const raw = rawStage || {};
    const bg = customBgOf(raw.bg);
    const design = customDesignOf(raw.design);
    const sky = bg.sky || CUSTOM_FALLBACK_BG.sky;
    for (let i = 0; i < sky.length; i++) rect(c, 0, Math.round(i * H / sky.length), W, Math.ceil(H / sky.length) + 1, sky[i]);
    if (bg.starCount) {
      const list = customStarsFor(bg);
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        const b = 0.5 + 0.5 * Math.sin((t || 0) * s.sp + s.ph);
        if (b > 0.4) rect(c, Math.floor(s.x / VW * W), Math.floor((s.y / (bg.starMax || 180)) * H * 0.7), 1, 1, s.col);
      }
    }
    if (bg.sun) disc(c, Math.round(bg.sun.x / VW * W), Math.round(bg.sun.y / VH * H), Math.max(3, Math.round(bg.sun.r * 0.5)), bg.sun.col);
    if (bg.moon) disc(c, Math.round(bg.moon.x / VW * W), Math.round(bg.moon.y / VH * H), Math.max(3, Math.round(bg.moon.r * 0.5)), bg.moon.col);
    const D = TOWER.Data;
    const cfg = (D && D.CUSTOM_STAGE_CONFIG) || { grid: 20, cols: 24, maxRows: 50 };
    const blocks = Array.isArray(raw.blocks) ? raw.blocks : [];
    let maxRow = 4;
    blocks.forEach(function (b) { if (b && b.y + 1 > maxRow) maxRow = b.y + 1; });
    const groundY = H - 12;
    const worldH = Math.max(6, maxRow + 1) * cfg.grid;
    const sc = Math.min(W / (cfg.cols * cfg.grid), (H - 14) / worldH);
    const offX = Math.round((W - cfg.cols * cfg.grid * sc) / 2);
    const col = design.colors;
    blocks.forEach(function (b) {
      if (!b || typeof b !== 'object') return;
      const bw = Math.max(1, (b.w || 2)) * cfg.grid * sc;
      const bx = offX + b.x * cfg.grid * sc;
      const byy = groundY - b.y * cfg.grid * sc;
      if (b.type === 'spike') { rect(c, Math.round(bx), Math.round(byy), Math.max(2, Math.round(bw)), 3, '#ff5a4a'); return; }
      if (b.type === 'goal') { rect(c, Math.round(bx), Math.round(byy), Math.max(2, Math.round(bw)), 3, '#ffd23e'); rect(c, Math.round(bx + bw / 2), Math.round(byy - 6), 1, 6, '#ffe9a6'); return; }
      if (b.type === 'checkpoint') { rect(c, Math.round(bx), Math.round(byy), Math.max(2, Math.round(bw)), 3, '#28c878'); return; }
      if (b.type === 'spring') { rect(c, Math.round(bx), Math.round(byy), Math.max(2, Math.round(bw)), 3, '#ffe14a'); return; }
      if (b.type === 'crumble') { rect(c, Math.round(bx), Math.round(byy), Math.max(2, Math.round(bw)), 3, '#d8a878'); return; }
      rect(c, Math.round(bx), Math.round(byy), Math.max(2, Math.round(bw)), 3, col.body);
      rect(c, Math.round(bx), Math.round(byy), Math.max(2, Math.round(bw)), 1, col.top);
      if (b.type === 'moving' || b.type === 'elevator') rect(c, Math.round(bx + bw / 2), Math.round(byy - 3), 1, 3, col.accent);
    });
    rect(c, 0, groundY, W, H - groundY, col.dark);
    rect(c, 0, groundY, W, 2, col.top);
    rect(c, Math.round(offX + cfg.startX / cfg.cols * W), groundY - 4, 2, 4, '#ffd23e');
  }

  function drawPlatform(ctx, p, sxp, syp, t) {
    const x = Math.round(sxp), y = Math.round(syp), w = Math.round(p.w);
    let ox = 0, oy = 0;
    if (p.shakeT > 0) {
      ox = Math.round(Math.sin(t * 70 + p.id) * 2);
      oy = Math.round(Math.cos(t * 55 + p.id) * 1);
    }
    const bx = x + ox, by = y + oy;
    const kind = p.kind;

    if (kind === 'custom') {
      drawCustomPlatform(ctx, bx, by, w, t, p);
      return;
    }

    if (kind === 'wood') {
      rect(ctx, bx, by, w, 3, '#e6b46e');
      rect(ctx, bx, by + 3, w, 5, '#9a6234');
      rect(ctx, bx, by + 8, w, 2, '#5a3719');
      for (let i = 6; i < w - 3; i += 14) rect(ctx, bx + i, by + 4, 1, 5, '#6e4422');
      rect(ctx, bx + 3, by + 10, 3, 3, '#5a3719');
      rect(ctx, bx + w - 6, by + 10, 3, 3, '#5a3719');
      if (p.move) {
        rect(ctx, bx + Math.floor(w / 2) - 1, by - 5, 2, 5, '#3a2a4a');
        rect(ctx, bx + Math.floor(w / 2) - 4, by - 7, 8, 2, '#8a8aa8');
      }
    } else if (kind === 'stone') {
      rect(ctx, bx, by, w, 3, '#f4f0e4');
      rect(ctx, bx, by + 3, w, 7, '#b6b0a4');
      rect(ctx, bx, by + 10, w, 2, '#6a665e');
      for (let i = 10; i < w - 4; i += 18) rect(ctx, bx + i, by + 4, 1, 6, '#8e897e');
      rect(ctx, bx + 2, by + 6, w - 4, 1, '#d2ccc0');
      if (p.move) {
        rect(ctx, bx + Math.floor(w / 2) - 1, by - 6, 2, 6, '#3a3a5a');
        rect(ctx, bx + Math.floor(w / 2) - 5, by - 8, 10, 2, '#c8c8e0');
      }
    } else if (kind === 'cablecar') {
      // cable-car cabin hanging from its arm
      rect(ctx, bx + Math.floor(w / 2) - 1, by - 8, 2, 8, '#3a2a4a');
      rect(ctx, bx + 4, by, w - 8, 3, '#f4f0e4');
      rect(ctx, bx, by + 3, w, 10, '#e04838');
      rect(ctx, bx, by + 10, w, 3, '#9a2820');
      rect(ctx, bx + 4, by + 5, w - 8, 5, '#ffe9a6');
      rect(ctx, bx + Math.floor(w / 2) - 1, by + 5, 2, 5, '#e04838');
      rect(ctx, bx + 2, by + 13, 4, 2, '#3a2a4a');
      rect(ctx, bx + w - 6, by + 13, 4, 2, '#3a2a4a');
      rect(ctx, bx + 2, by + 1, 4, 2, '#ffe14a');  // headlight
    } else if (kind === 'iron' || kind === 'lift') {
      rect(ctx, bx, by, w, 3, '#ffd66a');
      rect(ctx, bx, by + 3, w, 6, '#c98a2a');
      rect(ctx, bx, by + 9, w, 2, '#7a4a14');
      // truss X pattern
      for (let i = 2; i < w - 6; i += 10) {
        rect(ctx, bx + i, by + 4, 2, 1, '#7a4a14');
        rect(ctx, bx + i + 3, by + 5, 2, 1, '#7a4a14');
        rect(ctx, bx + i + 6, by + 6, 2, 1, '#7a4a14');
        rect(ctx, bx + i + 6, by + 4, 2, 1, '#7a4a14');
        rect(ctx, bx + i + 3, by + 5, 2, 1, '#7a4a14');
        rect(ctx, bx + i, by + 6, 2, 1, '#7a4a14');
      }
      for (let i = 3; i < w - 2; i += 8) rect(ctx, bx + i, by + 1, 1, 1, '#fff2b8');
      if (kind === 'lift') {
        rect(ctx, bx, by - 3, 3, 3, '#7a4a14');
        rect(ctx, bx + w - 3, by - 3, 3, 3, '#7a4a14');
        rect(ctx, bx, by - 5, w, 2, '#b8782a');
      }
    } else if (kind === 'steel') {
      rect(ctx, bx, by, w, 3, '#fff6ee');
      rect(ctx, bx, by + 3, w, 6, '#ff5a2a');
      rect(ctx, bx, by + 9, w, 2, '#a02c10');
      for (let i = 6; i < w - 4; i += 16) {
        rect(ctx, bx + i, by + 3, 5, 6, '#fff6ee');
        rect(ctx, bx + i + 2, by + 5, 1, 2, '#ff5a2a');
      }
      rect(ctx, bx + 3, by + 1, 4, 1, '#ffffff');
    } else if (kind === 'crumble') {
      // rusted beam: cracks widen as it shakes
      const cracked = p.shakeT > 0;
      rect(ctx, bx, by, w, 3, cracked ? '#ffd9a8' : '#d8a878');
      rect(ctx, bx, by + 3, w, 6, '#9a5a2a');
      rect(ctx, bx, by + 9, w, 2, '#5e3418');
      for (let i = 8; i < w - 4; i += 12) {
        rect(ctx, bx + i, by + 3, 1, 3, '#5e3418');
        rect(ctx, bx + i + 1, by + 6, 1, 3, '#5e3418');
        rect(ctx, bx + i + 2, by + 3, 1, 2, '#5e3418');
        px(ctx, bx + i + 3, by + 7, '#3e2210');
      }
      rect(ctx, bx + 3, by + 4, 2, 2, '#6a7a8a'); // bolts
      rect(ctx, bx + w - 5, by + 4, 2, 2, '#6a7a8a');
      if (cracked) {
        rect(ctx, bx + 2, by - 2, 2, 2, '#ffe9a6');
        rect(ctx, bx + w - 6, by - 3, 2, 2, '#ffe9a6');
      }
    } else if (kind === 'spring') {
      // coil + yellow bouncing plate
      const squash = p.bounceAnim > 0 ? Math.sin((p.bounceAnim / 0.26) * Math.PI) : 0;
      const off = Math.round(squash * 4);
      rect(ctx, bx + 4, by + 8, w - 8, 6, '#6a728a');
      rect(ctx, bx + 4, by + 8, w - 8, 2, '#9aa4c0');
      for (let i = 0; i < 3; i++) {
        rect(ctx, bx + 7, by + 10 - off + i * 2, w - 14, 1, '#d8deee');
      }
      rect(ctx, bx, by - off, w, 3, '#fff27a');
      rect(ctx, bx, by + 3 - off, w, 3, '#e8a81a');
      rect(ctx, bx + 3, by - off, 5, 1, '#ffffff');
      rect(ctx, bx + w - 8, by + 1 - off, 4, 1, '#ff8a2a');
    } else if (kind === 'glass') {
      const slip = !!p.slippery;
      // translucent glass slab
      ctx.fillStyle = slip ? 'rgba(190, 244, 255, 0.92)' : 'rgba(120, 210, 246, 0.92)';
      ctx.fillRect(bx, by, w, 8);
      rect(ctx, bx, by, w, 2, '#f2fdff');
      rect(ctx, bx, by + 6, w, 2, slip ? '#5fb6e0' : '#2a7ab0');
      rect(ctx, bx, by + 8, w, 1, '#16406a');
      // glints
      rect(ctx, bx + 4, by + 2, 8, 1, '#ffffff');
      rect(ctx, bx + Math.max(6, w - 16), by + 3, 5, 1, '#e6fbff');
      // mullion notches
      for (let i = 14; i < w - 6; i += 22) rect(ctx, bx + i, by, 1, 6, '#3a8cc4');
      if (slip) {
        // ice sparkle marks
        const tw = (Math.sin(t * 4 + p.id) > 0.2);
        rect(ctx, bx + 6, by - 3, 1, 1, '#ffffff');
        rect(ctx, bx + w - 8, by - 2, 1, 1, tw ? '#ffffff' : '#9fe6ff');
        rect(ctx, bx + Math.floor(w / 2), by - 4, 1, 1, tw ? '#9fe6ff' : '#ffffff');
      }
    } else if (kind === 'gondola') {
      // hanging glass gondola
      rect(ctx, bx + Math.floor(w / 2) - 1, by - 10, 2, 10, '#2a3a6a');
      rect(ctx, bx + Math.floor(w / 2) - 5, by - 12, 10, 2, '#8aa4d8');
      rect(ctx, bx, by, w, 3, '#ffd66a');
      ctx.fillStyle = 'rgba(40, 80, 150, 0.95)';
      ctx.fillRect(bx, by + 3, w, 11);
      rect(ctx, bx, by + 13, w, 2, '#ffd66a');
      rect(ctx, bx + 4, by + 5, w - 8, 6, '#ffe9a6');
      rect(ctx, bx + Math.floor(w / 2) - 3, by + 5, 2, 6, '#ffd66a');
      rect(ctx, bx + Math.floor(w / 2) + 3, by + 5, 2, 6, '#ffd66a');
      rect(ctx, bx + 2, by + 1, 5, 1, '#fff6cf');
      rect(ctx, bx + w - 8, by + 1, 4, 1, '#fff6cf');
    } else if (kind === 'summit') {
      rect(ctx, bx, by, w, 4, '#fff2b8');
      rect(ctx, bx, by + 4, w, 6, '#e8a81a');
      rect(ctx, bx, by + 10, w, 2, '#8a5a10');
      for (let i = 4; i < w - 4; i += 10) rect(ctx, bx + i, by + 5, 6, 1, '#fff2b8');
    } else if (kind === 'bamboo') {
      // Taipei 101 jade bamboo-node ledge
      rect(ctx, bx, by, w, 3, '#c8ffd0');
      rect(ctx, bx, by + 3, w, 6, '#2e8a5e');
      rect(ctx, bx, by + 9, w, 2, '#164832');
      for (let i = 6; i < w - 4; i += 15) {
        rect(ctx, bx + i, by + 1, 2, 9, '#ffd66a');
        rect(ctx, bx + i, by, 2, 1, '#fff2b8');
      }
      rect(ctx, bx + 2, by + 4, 3, 1, '#7ee0a6');
      rect(ctx, bx + w - 7, by + 5, 4, 1, '#1e6a48');
    } else if (kind === 'damper') {
      // gold tuned-mass-damper pendulum carriage
      rect(ctx, bx + Math.floor(w / 2) - 1, by - 13, 2, 13, '#9a6a18');
      rect(ctx, bx + Math.floor(w / 2) - 4, by - 14, 8, 2, '#ffd66a');
      rect(ctx, bx, by, w, 3, '#fff2b0');
      rect(ctx, bx, by + 3, w, 7, '#e0a020');
      rect(ctx, bx, by + 10, w, 2, '#8a5a10');
      rect(ctx, bx + 3, by + 4, w - 6, 1, '#ffdf70');
      const gl = Math.floor((t || 0) * 2 + p.id) % 2 === 0;
      disc(ctx, bx + w / 2, by + 6, 3, gl ? '#fff6cf' : '#ffcf4a');
      rect(ctx, bx + 4, by + 6, 2, 2, '#fff2b0');
      rect(ctx, bx + w - 6, by + 6, 2, 2, '#fff2b0');
    } else if (kind === 'sandstone') {
      // Makkah warm carved sandstone ledge
      rect(ctx, bx, by, w, 3, '#ffedc4');
      rect(ctx, bx, by + 3, w, 7, '#c89454');
      rect(ctx, bx, by + 10, w, 2, '#7a5228');
      rect(ctx, bx + 2, by + 5, w - 4, 1, '#e8bd7e');
      for (let i = 9; i < w - 5; i += 16) {
        rect(ctx, bx + i, by + 4, 4, 4, '#a6743c');
        rect(ctx, bx + i + 1, by + 3, 2, 5, '#ffd66a');
      }
      rect(ctx, bx + 2, by + 1, 4, 1, '#fff8e0');
    } else if (kind === 'gear') {
      // bronze clockwork cog slab
      rect(ctx, bx, by, w, 3, '#fff0b8');
      rect(ctx, bx, by + 3, w, 7, '#a8641e');
      rect(ctx, bx, by + 10, w, 2, '#5e3410');
      for (let i = 2; i < w - 4; i += 8) rect(ctx, bx + i, by + 10, 4, 2, '#d09038');
      for (let i = 7; i < w - 3; i += 14) {
        const rr = Math.floor((t || 0) * 1.5 + p.id + i) % 4;
        rect(ctx, bx + i, by + 4, 5, 1, '#ffd66a');
        rect(ctx, bx + i + 2, by + 2, 1, 5, '#ffd66a');
        rect(ctx, bx + i - 1 + rr * 0.0, by + 5, 1, 3, '#ffe9a6');
      }
      rect(ctx, bx + w - 6, by + 4, 3, 3, '#ffd66a');
    } else if (kind === 'pendulum') {
      // emerald & gold pendulum platform
      rect(ctx, bx + Math.floor(w / 2) - 1, by - 12, 2, 12, '#b8862a');
      rect(ctx, bx + 4, by - 14, w - 8, 2, '#ffd66a');
      rect(ctx, bx, by, w, 3, '#fff2b0');
      rect(ctx, bx, by + 3, w, 7, '#167a5c');
      rect(ctx, bx, by + 10, w, 2, '#0a4a38');
      rect(ctx, bx + 4, by + 4, w - 8, 1, '#3fc894');
      rect(ctx, bx + 3, by + 3, 2, 7, '#ffd66a');
      rect(ctx, bx + w - 5, by + 3, 2, 7, '#ffd66a');
      const sw = Math.round(Math.sin((t || 0) * 3 + p.id) * 2);
      rect(ctx, bx + Math.floor(w / 2) - 2 + sw, by + 12, 5, 4, '#ffd66a');
      rect(ctx, bx + Math.floor(w / 2) - 1 + sw, by + 12, 2, 2, '#fff6cf');
    } else if (kind === 'elevator') {
      // high-speed glass sky elevator cabin
      rect(ctx, bx + Math.floor(w / 2) - 1, by - 13, 2, 13, '#a8d8ff');
      rect(ctx, bx + 4, by - 14, w - 8, 2, '#e8f8ff');
      rect(ctx, bx, by, w, 3, '#e8fbff');
      rect(ctx, bx, by + 3, w, 11, '#173a7a');
      rect(ctx, bx, by + 12, w, 2, '#ffd66a');
      rect(ctx, bx + 3, by + 5, Math.max(4, w - 16), 6, '#bff2ff');
      rect(ctx, bx + w - 10, by + 5, 6, 6, '#6fd8ff');
      rect(ctx, bx + Math.floor(w / 2) - 1, by + 5, 2, 6, '#173a7a');
      rect(ctx, bx + 2, by + 1, 4, 1, '#ffffff');
      rect(ctx, bx + w - 8, by + 1, 4, 1, '#ffffff');
      const up = Math.floor((t || 0) * 5 + p.id) % 2 === 0;
      rect(ctx, bx + w / 2 - 1, by + 7, 2, 1, up ? '#ff5a6a' : '#38d888');
    } else if (kind === 'cloud') {
      // summit cloud ledge above the cloud sea
      rect(ctx, bx, by, w, 4, '#ffffff');
      rect(ctx, bx + 1, by + 4, w - 2, 6, '#d8e8ff');
      for (let i = 2; i < w - 6; i += 11) {
        const rr = 4 + ((i * 7 + p.id) % 4);
        rect(ctx, bx + i - 2, by + 8, rr * 2 + 2, 4, '#bcd4fa');
        rect(ctx, bx + i, by + 11, rr * 2 - 4, 3, '#8fb0ea');
      }
      rect(ctx, bx + 3, by + 1, 7, 1, '#ffffff');
      rect(ctx, bx + w - 12, by + 4, 4, 1, '#ffffff');
    } else if (kind === 'terracotta') {
      // Guangzhou CTF: warm terracotta setback ledge with jade glass inlay
      rect(ctx, bx, by, w, 3, '#ffe2ba');
      rect(ctx, bx, by + 3, w, 6, '#c86a3a');
      rect(ctx, bx, by + 9, w, 2, '#7a3418');
      for (let i = 5; i < w - 4; i += 13) rect(ctx, bx + i, by + 3, 2, 6, '#9a4a24');
      rect(ctx, bx + 2, by + 5, 5, 2, '#8fe8d8');
      rect(ctx, bx + w - 9, by + 5, 5, 2, '#8fe8d8');
      rect(ctx, bx + 2, by + 1, 4, 1, '#fff4e0');
    } else if (kind === 'decker') {
      // Guangzhou CTF: high-speed double-deck elevator (upper deck + lower cabin)
      rect(ctx, bx + Math.floor(w / 2) - 1, by - 12, 2, 12, '#ffd66a');
      rect(ctx, bx + 4, by - 13, w - 8, 2, '#fff2b0');
      rect(ctx, bx, by, w, 3, '#fff3cf');
      rect(ctx, bx, by + 3, w, 8, '#c8562e');
      rect(ctx, bx + 4, by + 4, w - 8, 5, '#ffe9b0');
      rect(ctx, bx + Math.floor(w / 2) - 1, by + 4, 2, 5, '#c8562e');
      rect(ctx, bx + 2, by + 11, w - 4, 3, '#8a3418');
      rect(ctx, bx + 4, by + 14, w - 8, 5, '#d86a3a');
      rect(ctx, bx + 6, by + 15, w - 12, 2, '#ffe9b0');
      rect(ctx, bx + 2, by + 1, 4, 1, '#ffffff');
      rect(ctx, bx + w - 7, by + 1, 4, 1, '#ffffff');
      const up = Math.floor((t || 0) * 5 + p.id) % 2 === 0;
      rect(ctx, bx + Math.floor(w / 2) - 1, by + 6, 2, 1, up ? '#ff5a6a' : '#38d888');
    } else if (kind === 'octa') {
      // One WTC: octagonal chamfered glass prism ledge
      const slip = !!p.slippery;
      ctx.fillStyle = slip ? 'rgba(214, 238, 255, 0.95)' : 'rgba(150, 200, 246, 0.94)';
      ctx.fillRect(bx, by, w, 8);
      rect(ctx, bx, by, w, 2, '#f6fbff');
      rect(ctx, bx, by + 6, w, 2, slip ? '#8fb8e8' : '#3a6ab0');
      rect(ctx, bx, by + 8, w, 1, '#162a56');
      rect(ctx, bx, by + 1, 3, 5, '#c8dcf8');
      rect(ctx, bx + w - 3, by + 1, 3, 5, '#7fa4d8');
      for (let i = 8; i < w - 5; i += 12) {
        rect(ctx, bx + i, by + 2, 1, 5, '#5f8ac8');
        rect(ctx, bx + i + 4, by + 2, 5, 5, 'rgba(255,255,255,0.35)');
      }
      rect(ctx, bx + 4, by + 2, 7, 1, '#ffffff');
      if (slip) {
        const tw = (Math.sin(t * 4 + p.id) > 0.2);
        rect(ctx, bx + 6, by - 3, 1, 1, '#ffffff');
        rect(ctx, bx + w - 8, by - 2, 1, 1, tw ? '#ffffff' : '#cfe8ff');
      }
      if (p.move) rect(ctx, bx + Math.floor(w / 2) - 1, by - 8, 2, 8, '#8fb8e8');
    } else if (kind === 'mega' || kind === 'megacrumble') {
      // Ping An IFC: brushed stainless mega-column ledge (megacrumble = collapsing)
      const cracked = kind === 'megacrumble';
      rect(ctx, bx, by, w, 3, cracked ? '#f4f8ff' : '#ffffff');
      rect(ctx, bx, by + 3, w, 7, cracked ? '#a8b4c8' : '#c8d2e4');
      rect(ctx, bx, by + 10, w, 2, '#5a6884');
      for (let i = 4; i < w - 3; i += 9) rect(ctx, bx + i, by + 3, 1, 7, '#e8eef8');
      rect(ctx, bx + 2, by + 5, w - 4, 1, '#eef4ff');
      if (cracked) {
        const c = p.shakeT > 0;
        for (let i = 7; i < w - 4; i += 11) {
          rect(ctx, bx + i, by + 3, 1, 4, '#3e4c68');
          rect(ctx, bx + i + 1, by + 6, 1, 3, '#3e4c68');
          rect(ctx, bx + i + 2, by + 4, 1, 2, '#3e4c68');
        }
        rect(ctx, bx + 3, by + 7, 2, 2, '#ff9a4a');
        rect(ctx, bx + w - 5, by + 7, 2, 2, '#ff9a4a');
        if (c) {
          rect(ctx, bx + 2, by - 2, 2, 2, '#ffe9a6');
          rect(ctx, bx + w - 6, by - 3, 2, 2, '#ffe9a6');
        }
      } else {
        const lit = Math.floor((t || 0) * 2 + p.id) % 3 === 0;
        rect(ctx, bx + 4, by + 9, 2, 2, lit ? '#8fd8ff' : '#4a7aa8');
        rect(ctx, bx + w - 6, by + 9, 2, 2, '#ffd66a');
      }
    } else if (kind === 'diamond') {
      // Merdeka 118: asymmetric diamond-facet crystal ledge
      const slip = !!p.slippery;
      rect(ctx, bx, by, w, 3, slip ? '#e8fbff' : '#d8eef8');
      rect(ctx, bx, by + 3, w, 7, slip ? '#4a9ab8' : '#1e6a8a');
      rect(ctx, bx, by + 10, w, 2, '#0e3a52');
      for (let i = 0; i < w; i += 10) {
        rect(ctx, bx + i, by + 4, 5, 5, '#7fe0e8');
        rect(ctx, bx + i + 5, by + 4, 5, 5, '#1a5878');
        px(ctx, bx + i + 2, by + 5, '#ffffff');
      }
      rect(ctx, bx + 2, by + 1, 5, 1, '#ffffff');
      rect(ctx, bx + w - 10, by + 2, 6, 1, '#9ff0f8');
      if (slip) {
        const tw = (Math.sin(t * 4 + p.id) > 0.2);
        rect(ctx, bx + 6, by - 3, 1, 1, '#ffffff');
        rect(ctx, bx + w - 8, by - 2, 1, 1, tw ? '#ffffff' : '#9ff0f8');
      }
    } else {
      // fallback (unknown kind): plain plank
      rect(ctx, bx, by, w, 3, '#f4f0e4');
      rect(ctx, bx, by + 3, w, 7, '#8a8aa8');
      rect(ctx, bx, by + 10, w, 2, '#3a3a5a');
    }
  }

  /* =========================================================
     THIEF MODE — patrol police NPC (12x16 pixel sprite)
     Navy cap with gold badge · blue uniform · flashlight with beam.
     feetScreenY is the platform top; facing: 1 right / -1 left.
     alert=true shows a blinking "!" above the cap. */
  function drawPolice(ctx, cx, feetScreenY, facing, t, alert) {
    const x0 = Math.round(cx) - 6;
    const y0 = Math.round(feetScreenY) - 16;
    const f = facing < 0 ? -1 : 1;
    const tt = t || 0;
    function pp(cx2, cy, c) {
      const px2 = f > 0 ? x0 + cx2 : x0 + (11 - cx2);
      ctx.fillStyle = c; ctx.fillRect(px2, y0 + cy, 1, 1);
    }
    function box(cx2, cy, w, h, c) {
      const px2 = f > 0 ? x0 + cx2 : x0 + (12 - cx2 - w);
      ctx.fillStyle = c; ctx.fillRect(px2, y0 + cy, w, h);
    }
    const step = Math.floor(tt * 5) % 2;
    /* ground shadow */
    ctx.fillStyle = 'rgba(4,8,28,0.42)';
    ctx.fillRect(x0 + 1, y0 + 15, 10, 1);
    /* boots & legs (shuffling patrol step) */
    box(3, 13, 2, 2, '#151c3a'); box(7, 13, 2, 2, '#151c3a');
    box(2, 15, 3, 1, '#0a0e20'); box(7, 15, 3, 1, '#0a0e20');
    if (step) { pp(2, 15, '#1c2444'); pp(9, 15, '#1c2444'); }
    /* uniform torso + belt + gold badge */
    box(2, 9, 8, 4, '#2a56b8'); box(2, 9, 8, 1, '#3f74e0');
    box(5, 9, 2, 4, '#1c3a88');
    box(2, 12, 8, 1, '#12172c'); pp(5, 12, '#ffd23e'); pp(3, 10, '#ffd23e');
    /* arms */
    box(1, 9, 1, 3, '#234aa0'); box(10, 9, 1, 3, '#234aa0');
    /* head + eyes */
    box(3, 4, 6, 5, '#f0c8a0'); box(3, 4, 6, 1, '#d8a878');
    pp(4, 6, '#14161f'); pp(7, 6, '#14161f');
    /* police cap: crown, gold badge, dark brim */
    box(2, 1, 8, 3, '#16224e'); box(2, 1, 8, 1, '#22336e'); box(3, 0, 6, 1, '#16224e');
    box(1, 4, 10, 1, '#0c1330'); pp(5, 2, '#ffd23e'); pp(6, 2, '#ffe98a');
    /* flashlight in the forward hand + pale yellow beam */
    box(10, 9, 2, 2, '#c8d0e0'); pp(12, 9, '#ffe14a');
    const lit = alert || (Math.floor(tt * 6) % 2 === 0);
    if (lit) {
      ctx.fillStyle = 'rgba(255,238,140,0.24)';
      for (let k = 0; k < 3; k++) {
        const bx2 = f > 0 ? x0 + 12 + k * 3 : x0 - 2 - k * 3;
        ctx.fillRect(bx2, y0 + 8 + (k === 0 ? 1 : 0), 2, 2);
      }
    }
    /* alert "!" (flashes while the climber is right beside the cop) */
    if (alert) {
      const yy = y0 - 7 + (Math.floor(tt * 8) % 2);
      ctx.fillStyle = '#1b1030'; ctx.fillRect(Math.round(cx) - 2, yy - 1, 4, 7);
      ctx.fillStyle = '#ff5a4a'; ctx.fillRect(Math.round(cx) - 1, yy, 2, 4);
      ctx.fillStyle = '#ffe14a'; ctx.fillRect(Math.round(cx) - 1, yy + 5, 2, 1);
    }
  }

  /* checkpoint flag */
  function drawCheckpoint(ctx, cx, topY, active, t, locked) {
    const x = Math.round(cx), y = Math.round(topY);
    if (locked) {
      /* hard mode: checkpoints are disabled — grey flag + red padlock */
      rect(ctx, x - 1, y - 26, 2, 26, '#5a6488');
      rect(ctx, x - 3, y - 28, 6, 3, '#6a7490');
      rect(ctx, x + 1, y - 25, 12, 9, '#3a4268');
      rect(ctx, x + 1, y - 25, 12, 2, '#5a6488');
      rect(ctx, x + 4, y - 21, 6, 5, '#ff5a4a');
      px(ctx, x + 5, y - 23, '#ffb0a0'); px(ctx, x + 8, y - 23, '#ffb0a0'); px(ctx, x + 5, y - 22, '#ffb0a0'); px(ctx, x + 8, y - 22, '#ffb0a0');
      px(ctx, x + 6, y - 19, '#ffe14a'); px(ctx, x + 7, y - 19, '#ffe14a');
      return;
    }
    rect(ctx, x - 1, y - 26, 2, 26, active ? '#fff2b8' : '#9aa4c0');
    rect(ctx, x - 3, y - 28, 6, 3, active ? '#ffd23e' : '#6a7490');
    if (active) {
      const wave = Math.round(Math.sin(t * 7) * 1.2);
      rect(ctx, x + 1, y - 25, 13, 9, '#28c878');
      rect(ctx, x + 1, y - 25, 13, 2, '#8affc0');
      rect(ctx, x + 1 + wave, y - 21, 11, 3, '#18a860');
      if (Math.floor(t * 3) % 2 === 0) {
        px(ctx, x - 5, y - 32, '#fff2b8');
        px(ctx, x + 8, y - 35, '#8affc0');
      }
    } else {
      rect(ctx, x + 1, y - 25, 12, 8, '#5a6488');
      rect(ctx, x + 1, y - 25, 12, 2, '#7a86b0');
    }
  }

  /* goal flag (summit) */
  function drawGoal(ctx, cx, topY, cleared, t) {
    const x = Math.round(cx), y = Math.round(topY);
    rect(ctx, x - 1, y - 40, 3, 40, '#ffe9a6');
    rect(ctx, x - 4, y - 44, 9, 5, '#ffd23e');
    rect(ctx, x - 2, y - 46, 5, 2, '#fff6cf');
    const wave = Math.round(Math.sin(t * 6) * 2);
    for (let r = 0; r < 14; r++) {
      for (let c = 0; c < 22; c++) {
        const chk = ((r >> 1) + (c >> 1)) % 2 === 0;
        const yy = y - 38 + r;
        const xx = x + 2 + c + Math.round(Math.sin(t * 6 + c * 0.4) * (c / 22) * 2);
        ctx.fillStyle = chk ? (cleared ? '#ffe14a' : '#ff5a4a') : (cleared ? '#ff8a2a' : '#fff6e6');
        ctx.fillRect(xx, yy, 1, 1);
      }
    }
    if (cleared) {
      const s = (Math.sin(t * 8) + 1) / 2;
      disc(ctx, x, y - 44, 2 + Math.round(s * 3), s > 0.5 ? '#fff2b8' : '#ffd23e');
    }
  }

  /* coin = pixel star-coin (spins but never thinner than 3px) */
  function drawCoin(ctx, cx, cy, t, idx) {
    const x = Math.round(cx), y = Math.round(cy);
    const spin = Math.abs(Math.cos(t * 3.2 + idx * 0.9));
    const w = 3 + Math.round(6 * spin);
    const bob = Math.round(Math.sin(t * 2.6 + idx) * 1.5);
    const bx = x - (w >> 1), by = y - 5 + bob;
    rect(ctx, bx + 1, by, Math.max(1, w - 2), 10, '#b06a08');
    rect(ctx, bx, by + 1, w, 8, '#ffb81a');
    rect(ctx, bx + 1, by + 1, Math.max(1, w - 2), 3, '#ffe14a');
    if (w >= 6) {
      rect(ctx, bx + 2, by + 3, w - 4, 4, '#fff27a');
      rect(ctx, x - 1, by + 1, 2, 8, '#fffbe0');
      rect(ctx, x - 3, by + 4, 6, 2, '#fffbe0');
    } else {
      rect(ctx, bx + 1, by + 2, Math.max(1, w - 2), 5, '#fff27a');
    }
    if (spin > 0.8) { px(ctx, x + 6, by - 2, '#ffffff'); px(ctx, x + 7, by - 1, '#ffffff'); }
  }

  /* falling bolt (Tokyo) */
  function drawBolt(ctx, cx, cy, warn, t) {
    const x = Math.round(cx), y = Math.round(cy);
    if (warn) {
      const blink = Math.floor(t * 14) % 2 === 0;
      const col = blink ? '#ffe14a' : '#ff5a2a';
      rect(ctx, x - 1, y - 10, 3, 3, col);
      rect(ctx, x - 1, y - 5, 3, 5, col);
      rect(ctx, x - 5, y - 12, 1, 10, col);
      rect(ctx, x + 5, y - 12, 1, 10, col);
      return;
    }
    rect(ctx, x - 3, y - 7, 7, 12, '#8a94b0');
    rect(ctx, x - 3, y - 7, 7, 3, '#d8e0f8');
    rect(ctx, x - 1, y + 5, 4, 4, '#5a6488');
    rect(ctx, x - 5, y - 4, 2, 4, '#d8e0f8');
    rect(ctx, x + 4, y - 5, 2, 6, '#d8e0f8');
    rect(ctx, x - 1, y - 5, 2, 2, '#ffffff');
  }

  /* =========================================================
     BACKDROPS
     ========================================================= */
  function bandedSky(ctx, colors, dim) {
    const n = colors.length, bh = VH / n;
    for (let i = 0; i < n; i++) {
      const y0 = Math.round(i * bh), y1 = Math.round((i + 1) * bh);
      rect(ctx, 0, y0, VW, y1 - y0, colors[i]);
      if (i < n - 1) {
        // checker dither into next band
        ctx.fillStyle = colors[i + 1];
        for (let x = (i % 2) * 2; x < VW; x += 4) {
          ctx.fillRect(x, y1 - 3, 2, 1);
          ctx.fillRect(x + 2, y1 - 2, 2, 1);
          ctx.fillRect(x, y1 - 1, 2, 1);
        }
      }
    }
    /* the higher you climb, the deeper the night */
    if (dim > 0) {
      ctx.fillStyle = 'rgba(5, 9, 34, ' + (Math.min(1, dim) * 0.62).toFixed(3) + ')';
      ctx.fillRect(0, 0, VW, VH);
    }
  }

  function makeStars(seed, n, yMaxMin, yMaxMax) {
    const rnd = mulberry32(seed), out = [];
    for (let i = 0; i < n; i++) {
      out.push({
        x: Math.floor(rnd() * VW),
        y: Math.floor(yMaxMin + rnd() * (yMaxMax - yMaxMin)),
        ph: rnd() * 6.28, sp: 1.2 + rnd() * 2.4,
        big: rnd() > 0.86,
        col: rnd() > 0.7 ? '#ffe9a6' : (rnd() > 0.5 ? '#cfe8ff' : '#ffffff')
      });
    }
    return out;
  }
  const STARS = {
    namsan: makeStars(11, 42, 0, 150),
    eiffel: makeStars(22, 26, 0, 80),
    tokyo: makeStars(33, 70, 0, 190),
    lotte: makeStars(44, 90, 0, 200),
    taipei: makeStars(55, 84, 0, 190),
    makkah: makeStars(66, 80, 0, 180),
    shanghai: makeStars(77, 78, 0, 190),
    burj: makeStars(88, 190, 0, 270),
    guangzhou: makeStars(99, 84, 0, 190),
    onewtc: makeStars(110, 82, 0, 200),
    pingan: makeStars(121, 84, 0, 200),
    merdeka: makeStars(132, 92, 0, 200)
  };
  function drawStars(ctx, list, t, maxY) {
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (maxY && s.y > maxY) continue;
      const b = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
      if (b < 0.25) continue;
      ctx.fillStyle = s.col;
      ctx.globalAlpha = 0.35 + b * 0.65;
      ctx.fillRect(s.x, s.y, 1, 1);
      if (s.big && b > 0.6) {
        ctx.fillRect(s.x - 1, s.y, 3, 1);
        ctx.fillRect(s.x, s.y - 1, 1, 3);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawMoon(ctx, cx, cy, r, col, shadeCol, cut) {
    if (cut) {
      disc(ctx, cx, cy, r, shadeCol);
      disc(ctx, cx - Math.round(r * 0.45), cy - Math.round(r * 0.25), r, col);
    } else {
      disc(ctx, cx, cy, r, col);
      disc(ctx, cx - 2, cy - 2, Math.max(2, r - 3), '#ffffff');
      // craters
      rect(ctx, cx + Math.round(r * 0.25), cy - Math.round(r * 0.35), 4, 3, '#e6dfc2');
      rect(ctx, cx - Math.round(r * 0.4), cy + Math.round(r * 0.3), 3, 3, '#e6dfc2');
      rect(ctx, cx + Math.round(r * 0.1), cy + Math.round(r * 0.45), 2, 2, '#e6dfc2');
    }
  }

  function drawCloud(ctx, x, y, sc, top, shade) {
    const s = Math.max(1, Math.round(sc));
    const puffs = [[0, 0, 22, 8], [10, -6, 18, 9], [24, -3, 20, 8], [40, 1, 16, 7], [-8, 3, 12, 5], [52, 3, 10, 5]];
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      rect(ctx, x + p[0] * s, y + p[1] * s, p[2] * s, p[3] * s, top);
    }
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      rect(ctx, x + p[0] * s, y + (p[1] + p[3] - 2) * s, p[2] * s, 2 * s, shade);
    }
  }

  /* parallax city skyline */
  function buildSkyline(seed, n, opts) {
    const rnd = mulberry32(seed), out = [];
    let x = -20;
    for (let i = 0; i < n; i++) {
      const w = 18 + Math.floor(rnd() * 34);
      const h = opts.minH + Math.floor(rnd() * (opts.maxH - opts.minH));
      out.push({
        x: x, w: w, h: h, seed: Math.floor(rnd() * 9999),
        roof: rnd(), spire: rnd() > 0.72, neon: rnd()
      });
      x += w + 2 + Math.floor(rnd() * 10);
    }
    return out;
  }
  const SKYLINES = {
    namsan: buildSkyline(101, 22, { minH: 26, maxH: 86 }),
    eiffel: buildSkyline(202, 24, { minH: 20, maxH: 60 }),
    tokyo: buildSkyline(303, 30, { minH: 30, maxH: 110 }),
    lotte: buildSkyline(404, 26, { minH: 26, maxH: 96 }),
    taipei: buildSkyline(505, 26, { minH: 24, maxH: 98 }),
    makkah: buildSkyline(606, 22, { minH: 16, maxH: 52 }),
    shanghai: buildSkyline(707, 28, { minH: 28, maxH: 120 }),
    burj: buildSkyline(808, 30, { minH: 28, maxH: 112 }),
    guangzhou: buildSkyline(919, 28, { minH: 26, maxH: 108 }),
    onewtc: buildSkyline(1020, 30, { minH: 28, maxH: 118 }),
    pingan: buildSkyline(1121, 30, { minH: 28, maxH: 116 }),
    merdeka: buildSkyline(1222, 28, { minH: 24, maxH: 106 })
  };

  function drawSkyline(ctx, list, cam, cfg) {
    const baseY = VH + cam * cfg.p;              // screen y of altitude 0 on this layer
    if (baseY < 0) return;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      const topY = baseY - b.h;
      if (topY > VH) continue;
      rect(ctx, b.x, topY, b.w, b.h + 2, cfg.col);
      rect(ctx, b.x, topY, b.w, 2, cfg.roofCol);
      if (b.spire) {
        rect(ctx, b.x + Math.floor(b.w / 2) - 1, topY - 8, 2, 8, cfg.col);
        if (cfg.beacon && Math.floor((cfg.t || 0) * 1.6 + i) % 2 === 0) rect(ctx, b.x + Math.floor(b.w / 2) - 1, topY - 10, 2, 2, '#ff4a4a');
      }
      // windows
      const cols = Math.floor((b.w - 4) / 5), rows = Math.floor((b.h - 6) / 6);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const v = hash2(b.seed + r * 17, c * 31 + b.seed);
          if (v > cfg.litChance) continue;
          const warm = hash2(b.seed + c, r * 7) > 0.35;
          ctx.fillStyle = warm ? cfg.winWarm : cfg.winCool;
          ctx.fillRect(b.x + 3 + c * 5, topY + 5 + r * 6, 2, 2);
        }
      }
      if (cfg.neon && b.neon > 0.7) {
        const cols2 = ['#ff5ab8', '#5ae0ff', '#ffe14a', '#8affa0'];
        const c = cols2[Math.floor(b.neon * 10) % cols2.length];
        const on = Math.floor((cfg.t || 0) * 2 + b.seed) % 3 !== 0;
        if (on) rect(ctx, b.x + 3, topY + 8, 3, b.h - 14, c);
      }
    }
  }

  /* ---------- stage backdrops ---------- */
  function backdropNamsan(ctx, cam, t, dim) {
    bandedSky(ctx, ['#0d1440', '#121b50', '#182460', '#222c70', '#34307c', '#563478', '#7e3a6c', '#b04a5a', '#e07a4a'], dim);
    drawStars(ctx, STARS.namsan, t, 150);
    drawMoon(ctx, 408, 38, 13, '#fff2c0', '#182460', true);

    // parallax city skyline (Seoul) low on the horizon
    drawSkyline(ctx, SKYLINES.namsan, cam, {
      p: 0.3, col: '#1c2458', roofCol: '#2c3470', litChance: 0.42,
      winWarm: '#ffd98a', winCool: '#8fd0ff', t: t
    });

    // Namsan mountain ridge (parallax 0.42)
    const p = 0.42;
    const baseY = VH + cam * p;
    if (baseY > -40) {
      for (let x = 0; x < VW; x += 4) {
        const h = 74 + Math.sin(x * 0.013 + 0.6) * 26 + Math.sin(x * 0.031) * 12;
        const topY = Math.round(baseY - h);
        rect(ctx, x, topY, 4, baseY - topY + 4, '#15332c');
        rect(ctx, x, topY, 4, 3, '#1d463a');
      }
    }

    // clouds drifting
    const clouds = [[40, 168, 4, 1.6], [250, 208, 2.6, 1.2], [400, 132, 5, 1.1], [150, 250, 3, 1.4]];
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const sx = ((c[0] + t * c[2]) % (VW + 140)) - 70;
      drawCloud(ctx, sx, VH - (c[1] - cam * 0.5), c[3], '#5a3a72', '#3a2a5c');
    }

    const SY = function (alt) { return VH - (alt - cam); };
    const cx = 240;
    const vis = function (y0, y1) { return !(y1 < cam - 24 || y0 > cam + VH + 24); };

    // cable-car line (world attached, diagonal)
    if (vis(0, 320)) {
      for (let u = 0; u <= 1; u += 0.02) {
        const lx = u * 214, ly = 20 + u * 300;
        px(ctx, lx, SY(ly), '#3e3a5c');
      }
      const u1 = 0.30 + 0.16 * Math.sin(t * 0.28), u2 = 0.62 + 0.14 * Math.sin(t * 0.22 + 2.1);
      [u1, u2].forEach(function (u) {
        const bx = u * 214, by = SY(20 + u * 300);
        rect(ctx, bx - 1, by - 2, 2, 5, '#3a2a4a');
        rect(ctx, bx - 7, by + 3, 14, 9, '#e04838');
        rect(ctx, bx - 7, by + 3, 14, 2, '#f4f0e4');
        rect(ctx, bx - 4, by + 6, 8, 3, '#ffe9a6');
      });
    }

    // Korean pavilion (팔각정) at ground left
    if (vis(0, 50)) {
      const gx = 26, gy = SY(0);
      rect(ctx, gx, gy - 6, 46, 6, '#c8c2b4');
      rect(ctx, gx + 4, gy - 20, 4, 14, '#b03a34');
      rect(ctx, gx + 38, gy - 20, 4, 14, '#b03a34');
      rect(ctx, gx + 18, gy - 22, 10, 16, '#7a2a28');
      rect(ctx, gx + 21, gy - 16, 4, 10, '#ffd98a');
      for (let i = 0; i < 4; i++) rect(ctx, gx - 2 - i * 2, gy - 22 - i * 3, 50 + i * 4, 3, i % 2 ? '#1f5a56' : '#164442');
      rect(ctx, gx + 20, gy - 38, 6, 5, '#e8b23a');
      rect(ctx, gx + 22, gy - 41, 2, 4, '#ffe14a');
    }

    // pine trees
    if (vis(0, 40)) {
      const g = SY(0);
      const trees = [110, 150, 330, 372, 418, 462];
      for (let i = 0; i < trees.length; i++) {
        const tx = trees[i], th = 22 + (i % 3) * 7;
        rect(ctx, tx - 1, g - 6, 3, 6, '#3a2618');
        for (let k = 0; k < 3; k++) {
          const w = 20 - k * 5, yy = g - 8 - k * 7;
          rect(ctx, tx - w / 2, yy - 7, w, 8, k % 2 ? '#1c5240' : '#164236');
        }
      }
    }

    // ---------- the tower ----------
    if (vis(40, 770)) {
      // base building 50..92
      if (vis(50, 92)) {
        for (let a = 50; a <= 92; a += 2) {
          const w = 84 + (92 - a) * 0.5;
          rect(ctx, cx - w / 2, SY(a), w, 2, '#d9d4c8');
          rect(ctx, cx + w / 6, SY(a), w / 3, 2, '#b3aea2');
        }
        rect(ctx, cx - 46, SY(92) - 2, 92, 2, '#8a857a');
        for (let i = -3; i <= 3; i++) {
          if (i === 0) { rect(ctx, cx - 6, SY(68), 12, 16, '#5a4630'); rect(ctx, cx - 4, SY(62), 8, 6, '#ffd98a'); }
          else rect(ctx, cx + i * 11 - 3, SY(76), 6, 6, '#ffd98a');
        }
      }
      // shaft 92..560
      if (vis(92, 560)) {
        const a0 = Math.max(92, cam - 20), a1 = Math.min(560, cam + VH + 20);
        for (let a = a0; a <= a1; a += 2) {
          const w = 52 - (a - 92) / 468 * 16;
          rect(ctx, cx - w / 2, SY(a), w, 2, '#e8e4da');
          rect(ctx, cx + w / 6, SY(a), w / 3, 2, '#beb9ae');
          if (Math.floor(a) % 28 === 0) rect(ctx, cx - 3, SY(a), 6, 6, '#5a6a8a');
        }
      }
      // observation deck 560..614
      if (vis(560, 614)) {
        for (let a = 560; a < 614; a += 2) {
          let w = 88;
          if (a >= 572 && a < 604) w = 104;
          rect(ctx, cx - w / 2, SY(a), w, 2, '#ece8de');
          rect(ctx, cx + w / 6, SY(a), w / 3, 2, '#c2bdb2');
          if (a >= 578 && a < 596) {
            rect(ctx, cx - w / 2 + 3, SY(a), w - 6, 2, (Math.floor(a / 2) % 3 === 0) ? '#ffe9a6' : '#6fd0f0');
          }
        }
        rect(ctx, cx - 44, SY(572), 88, 2, '#8a857a');
        rect(ctx, cx - 52, SY(604), 104, 2, '#8a857a');
      }
      // mast 614..760
      if (vis(614, 760)) {
        for (let a = 614; a <= 748; a += 2) {
          const w = 14 - (a - 614) / 134 * 9;
          const band = Math.floor((a - 614) / 11) % 2 === 0;
          rect(ctx, cx - w / 2, SY(a), w, 2, band ? '#e8e4dc' : '#e04838');
        }
      }
      // red beacon
      const bl = 0.5 + 0.5 * Math.sin(t * 3.4);
      if (vis(740, 770)) {
        disc(ctx, cx, SY(752), Math.round(2 + bl * 3), bl > 0.4 ? '#ff5a4a' : '#a02a22');
        rect(ctx, cx - 1, SY(748), 2, 6, '#c8c4ba');
      }
    }
  }

  function backdropEiffel(ctx, cam, t, dim) {
    bandedSky(ctx, ['#1a1450', '#2a1c66', '#42247a', '#622e84', '#8a3a82', '#b84a72', '#dc6460', '#f28a4e', '#fdb45e'], dim);
    drawStars(ctx, STARS.eiffel, t, 70);
    // low sun
    disc(ctx, 132, 206, 22, '#ffd27a');
    disc(ctx, 132, 206, 15, '#fff0b0');
    // pink clouds
    const clouds = [[30, 196, 3, 1.5], [300, 176, 4, 1.3], [190, 232, 2.4, 1.1], [410, 214, 3.4, 1.2]];
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const sx = ((c[0] + t * c[2]) % (VW + 140)) - 70;
      drawCloud(ctx, sx, VH - (c[1] - cam * 0.45), c[3], '#e8807a', '#a8527a');
    }
    // Paris rooftops
    drawSkyline(ctx, SKYLINES.eiffel, cam, {
      p: 0.3, col: '#3a2450', roofCol: '#5a3a6a', litChance: 0.36,
      winWarm: '#ffd98a', winCool: '#ffb86a', t: t
    });
    // Seine river strip
    const ry = VH + cam * 0.3;
    if (ry < VH + 30) {
      rect(ctx, 0, ry - 18, VW, 40, '#2a2460');
      for (let i = 0; i < 26; i++) {
        const yy = ry - 16 + (i % 5) * 4;
        const xx = ((i * 53 + t * 14) % (VW + 30)) - 15;
        rect(ctx, xx, yy, 14, 1, i % 2 ? '#f2a25e' : '#6a5ab0');
      }
    }

    const SY = function (alt) { return VH - (alt - cam); };
    const cx = 240;
    const vis = function (y0, y1) { return !(y1 < cam - 24 || y0 > cam + VH + 24); };
    const half = function (alt) {
      const u = Math.max(0, 1 - alt / 980);
      return 16 + 128 * Math.pow(u, 1.8);
    };

    if (vis(0, 1100)) {
      // inner shadow silhouette (kept translucent so the golden ironwork reads)
      const a0 = Math.max(0, Math.floor((cam - 20) / 2) * 2), a1 = Math.min(980, cam + VH + 20);
      for (let a = a0; a <= a1; a += 2) {
        const w = half(a);
        const gap = a < 122 ? (122 - a) / 122 * (w - 24) : 0;
        rect(ctx, cx - w, SY(a), w - gap + 1, 2, 'rgba(74, 42, 20, 0.55)');
        rect(ctx, cx + gap, SY(a), w - gap + 1, 2, 'rgba(74, 42, 20, 0.55)');
      }
      // rails
      for (let a = a0; a <= a1; a += 2) {
        const w = half(a);
        const gap = a < 122 ? (122 - a) / 122 * (w - 24) : 0;
        rect(ctx, cx - w, SY(a), 2, 2, '#ffd66a');
        rect(ctx, cx - gap - 2, SY(a), 2, 2, '#e0a63a');
        rect(ctx, cx + gap, SY(a), 2, 2, '#e0a63a');
        rect(ctx, cx + w - 2, SY(a), 2, 2, '#ffd66a');
      }
      // X braces + chords per 16px band
      const bandStart = Math.max(0, Math.floor((cam - 20) / 16) * 16);
      for (let a = bandStart; a <= Math.min(980 - 16, cam + VH + 16); a += 16) {
        const w0 = half(a), w1 = half(a + 16);
        const g0 = a < 122 ? (122 - a) / 122 * (w0 - 24) : 0;
        const g1 = (a + 16) < 122 ? (122 - (a + 16)) / 122 * (w1 - 24) : 0;
        for (let s = 0; s < 8; s++) {
          const u = s / 8;
          const ya = SY(a + u * 16);
          // left leg X pair
          rect(ctx, (cx - w0) + ((cx - g1) - (cx - w0)) * u, ya, 1, 2, '#ffc45a');
          rect(ctx, (cx - g0) + ((cx - w1) - (cx - g0)) * u, ya, 1, 2, '#ffc45a');
          // right leg X pair (mirror)
          rect(ctx, (cx + g0) + ((cx + w1) - (cx + g0)) * u, ya, 1, 2, '#ffc45a');
          rect(ctx, (cx + w0) + ((cx + g1) - (cx + w0)) * u, ya, 1, 2, '#ffc45a');
        }
        // horizontal chord
        if (a + 16 >= 122) {
          rect(ctx, cx - w1, SY(a + 16), w1 * 2, 1, '#c8872c');
        } else {
          rect(ctx, cx - w1, SY(a + 16), w1 - g1, 1, '#c8872c');
          rect(ctx, cx + g1, SY(a + 16), w1 - g1, 1, '#c8872c');
        }
      }
      // 1st floor deck (164..174)
      if (vis(160, 180)) {
        rect(ctx, cx - 118, SY(174), 236, 3, '#ffe08a');
        rect(ctx, cx - 118, SY(171), 236, 3, '#8a5620');
        rect(ctx, cx - 112, SY(168), 224, 3, '#5e3a14');
        for (let i = -112; i <= 106; i += 9) rect(ctx, cx + i, SY(167), 2, 4, '#ffe9a6');
        rect(ctx, cx - 118, SY(165), 4, 9, '#ffd66a');
        rect(ctx, cx + 114, SY(165), 4, 9, '#ffd66a');
      }
      // 2nd floor deck (336..346)
      if (vis(332, 352)) {
        rect(ctx, cx - 88, SY(346), 176, 3, '#ffe08a');
        rect(ctx, cx - 88, SY(343), 176, 3, '#8a5620');
        rect(ctx, cx - 82, SY(340), 164, 3, '#5e3a14');
        for (let i = -82; i <= 76; i += 9) rect(ctx, cx + i, SY(339), 2, 4, '#ffe9a6');
        rect(ctx, cx - 88, SY(337), 4, 9, '#ffd66a');
        rect(ctx, cx + 84, SY(337), 4, 9, '#ffd66a');
      }
      // summit cabin 952..984 + spire
      if (vis(950, 1100)) {
        rect(ctx, cx - 26, SY(984), 52, 26, '#6b4318');
        rect(ctx, cx - 22, SY(980), 44, 14, '#ffe08a');
        rect(ctx, cx - 14, SY(980), 2, 14, '#8a5620');
        rect(ctx, cx + 6, SY(980), 2, 14, '#8a5620');
        rect(ctx, cx - 30, SY(986), 60, 3, '#ffd66a');
        for (let a = 984; a <= 1080; a += 2) {
          const w = 6 - (a - 984) / 96 * 4;
          rect(ctx, cx - w / 2, SY(a), Math.max(1, w), 2, '#e8c060');
        }
        const bl = 0.5 + 0.5 * Math.sin(t * 3.2);
        disc(ctx, cx, SY(1086), Math.round(2 + bl * 3), bl > 0.4 ? '#fff2b8' : '#c89a3a');
      }
    }
  }

  function backdropTokyo(ctx, cam, t, dim) {
    bandedSky(ctx, ['#080c28', '#0c1236', '#111a48', '#18225a', '#1f2a6a', '#2c2a76', '#3e2c7a', '#57307a'], dim);
    drawStars(ctx, STARS.tokyo, t, 190);
    drawMoon(ctx, 396, 44, 17, '#fff4cc', '#111a48', false);

    drawSkyline(ctx, SKYLINES.tokyo, cam, {
      p: 0.3, col: '#121a44', roofCol: '#1d2860', litChance: 0.4,
      winWarm: '#ffd98a', winCool: '#7fe0ff', t: t, neon: true
    });

    const clouds = [[20, 236, 3, 1.2], [330, 196, 4.4, 1.1]];
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const sx = ((c[0] + t * c[2]) % (VW + 140)) - 70;
      drawCloud(ctx, sx, VH - (c[1] - cam * 0.5), c[3], '#2a3370', '#1a2158');
    }

    const SY = function (alt) { return VH - (alt - cam); };
    const cx = 240;
    const vis = function (y0, y1) { return !(y1 < cam - 24 || y0 > cam + VH + 24); };
    const half = function (alt) {
      const u = Math.max(0, 1 - alt / 985);
      return 12 + 136 * Math.pow(u, 1.55);
    };

    // base building
    if (vis(0, 46)) {
      for (let a = 0; a <= 44; a += 2) {
        const w = 120 + (44 - a) * 0.4;
        rect(ctx, cx - w / 2, SY(a), w, 2, '#d8d0c0');
        rect(ctx, cx + w / 6, SY(a), w / 3, 2, '#a8a094');
      }
      for (let i = -5; i <= 5; i++) rect(ctx, cx + i * 10 - 3, SY(24), 6, 7, i % 2 ? '#ffe9a6' : '#6fd0f0');
      rect(ctx, cx - 12, SY(38), 24, 5, '#e04838');
      rect(ctx, cx - 9, SY(37), 18, 3, '#ffe9a6');
    }

    if (vis(20, 1110)) {
      const a0 = Math.max(20, Math.floor((cam - 20) / 2) * 2), a1 = Math.min(985, cam + VH + 20);
      // bands first (orange / white)
      for (let a = a0; a <= a1; a += 2) {
        const w = half(a);
        const gap = a < 100 ? (100 - a) / 100 * (w - 22) : 0;
        const band = Math.floor((a - 20) / 62) % 2 === 0;
        const body = band ? '#de4a20' : '#d6d0c4';
        const shade = band ? '#a8300e' : '#a49c8e';
        if (a < 100) {
          rect(ctx, cx - w, SY(a), w - gap + 1, 2, body);
          rect(ctx, cx + gap, SY(a), w - gap + 1, 2, body);
        } else {
          rect(ctx, cx - w, SY(a), w * 2, 2, body);
          rect(ctx, cx + w * 0.45, SY(a), w * 0.55, 2, shade);
        }
      }
      // lattice braces (darker) every 14px
      const bs = Math.max(0, Math.floor((cam - 20) / 14) * 14);
      for (let a = bs; a <= Math.min(985 - 14, cam + VH + 14); a += 14) {
        if (a < 100) continue;
        const w0 = half(a), w1 = half(a + 14);
        for (let s = 0; s < 7; s++) {
          const u = s / 7;
          px(ctx, (cx - w0) + (w0 * 2) * u + 2, SY(a + u * 14), '#7a2010');
          px(ctx, (cx + w0) - (w0 * 2) * u - 2, SY(a + u * 14), '#7a2010');
        }
        rect(ctx, cx - w1, SY(a + 14), w1 * 2, 1, '#6a1c0c');
      }
      // left/right edge outlines
      for (let a = a0; a <= a1; a += 2) {
        const w = half(a);
        const gap = a < 100 ? (100 - a) / 100 * (w - 22) : 0;
        rect(ctx, cx - w, SY(a), 1, 2, '#7a2410');
        rect(ctx, cx + w - 1, SY(a), 1, 2, '#7a2410');
        if (a < 100) { rect(ctx, cx - gap - 1, SY(a), 1, 2, '#7a2410'); rect(ctx, cx + gap, SY(a), 1, 2, '#7a2410'); }
      }
      // Main Deck 434..458
      if (vis(430, 464)) {
        rect(ctx, cx - 60, SY(458), 120, 4, '#2a3a7a');
        rect(ctx, cx - 60, SY(454), 120, 4, '#ffd66a');
        rect(ctx, cx - 54, SY(450), 108, 5, '#ffe9a6');
        for (let i = -54; i <= 48; i += 8) rect(ctx, cx + i, SY(450), 2, 5, '#2a3a7a');
        rect(ctx, cx - 60, SY(446), 120, 4, '#3a4a8a');
        rect(ctx, cx - 12, SY(444), 24, 3, '#ff5a2a');
      }
      // Top Deck 728..752
      if (vis(724, 758)) {
        rect(ctx, cx - 32, SY(752), 64, 4, '#2a3a7a');
        rect(ctx, cx - 32, SY(748), 64, 4, '#ffd66a');
        rect(ctx, cx - 27, SY(744), 54, 5, '#ffe9a6');
        for (let i = -27; i <= 23; i += 8) rect(ctx, cx + i, SY(744), 2, 5, '#2a3a7a');
        rect(ctx, cx - 32, SY(740), 64, 4, '#3a4a8a');
      }
      // antenna 985..1100
      if (vis(982, 1110)) {
        for (let a = 985; a <= 1090; a += 2) {
          const w = 8 - (a - 985) / 105 * 5;
          const band = Math.floor((a - 985) / 10) % 2 === 0;
          rect(ctx, cx - w / 2, SY(a), Math.max(1, w), 2, band ? '#f2ede2' : '#ff5a2a');
        }
        const bl = 0.5 + 0.5 * Math.sin(t * 3.6);
        disc(ctx, cx, SY(1096), Math.round(2 + bl * 3), bl > 0.4 ? '#ff5a4a' : '#a02a22');
      }
    }
  }

  function backdropLotte(ctx, cam, t, dim) {
    bandedSky(ctx, ['#050a20', '#081030', '#0c1840', '#122454', '#183066', '#20407a', '#2a4e8c', '#365c98'], dim);
    drawStars(ctx, STARS.lotte, t, 200);
    drawMoon(ctx, 392, 104, 14, '#fff4cc', '#0c1840', true);

    // far Seoul skyline with river
    drawSkyline(ctx, SKYLINES.lotte, cam, {
      p: 0.3, col: '#14204e', roofCol: '#1e2e68', litChance: 0.44,
      winWarm: '#ffd98a', winCool: '#8fd8ff', t: t, neon: true
    });
    const ry = VH + cam * 0.3;
    if (ry < VH + 30) {
      rect(ctx, 0, ry - 20, VW, 40, '#0e2456');
      for (let i = 0; i < 26; i++) {
        const yy = ry - 18 + (i % 5) * 4;
        const xx = ((i * 53 + t * 10) % (VW + 30)) - 15;
        rect(ctx, xx, yy, 16, 1, i % 2 ? '#4a8ad8' : '#ffd98a');
      }
    }
    // low cloud sea lit by the city (parallax 0.45)
    const sea = [[0, 92, 3, 2], [130, 120, 2.2, 1.6], [280, 88, 3.6, 1.8], [420, 132, 2.8, 1.5], [60, 170, 2, 1.4], [350, 190, 2.4, 1.3]];
    for (let i = 0; i < sea.length; i++) {
      const c = sea[i];
      const sx = ((c[0] + t * c[2]) % (VW + 180)) - 90;
      drawCloud(ctx, sx, VH - (c[1] - cam * 0.45), c[3], '#2c4a8a', '#16264e');
    }

    const SY = function (alt) { return VH - (alt - cam); };
    const cx = 240;
    const vis = function (y0, y1) { return !(y1 < cam - 24 || y0 > cam + VH + 24); };
    const half = function (alt) {
      const u = Math.max(0, 1 - alt / 1820);
      return 24 + 128 * Math.pow(u, 1.35);
    };

    if (vis(0, 2020)) {
      const a0 = Math.max(0, Math.floor((cam - 20) / 2) * 2), a1 = Math.min(1820, cam + VH + 20);
      // glass body
      for (let a = a0; a <= a1; a += 2) {
        const w = half(a);
        rect(ctx, cx - w, SY(a), w * 2, 2, '#13295a');
        rect(ctx, cx + w * 0.35, SY(a), w * 0.65, 2, '#0e2048');
        rect(ctx, cx - w, SY(a), 2, 2, '#3f78c0');
        rect(ctx, cx + w - 2, SY(a), 2, 2, '#3f78c0');
      }
      // lit window cells per floor (14.8 px per floor)
      const fH = 14.8;
      const f0 = Math.max(1, Math.floor((cam - 20) / fH)), f1 = Math.min(123, Math.ceil((cam + VH + 20) / fH));
      for (let f = f0; f <= f1; f++) {
        const aTop = f * fH, aBot = aTop + fH;
        const wTop = half(aTop), wBot = half(aBot);
        const nCol = 10;
        for (let c = 0; c < nCol; c++) {
          const u0 = c / nCol, u1 = (c + 1) / nCol;
          const xTop0 = cx - wTop + wTop * 2 * u0, xTop1 = cx - wTop + wTop * 2 * u1;
          const xBot0 = cx - wBot + wBot * 2 * u0, xBot1 = cx - wBot + wBot * 2 * u1;
          const v = hash2(f * 31 + 7, c * 17 + 3);
          let col = null;
          if (v < 0.16) col = '#ffd98a';
          else if (v < 0.26) col = '#8fd8ff';
          else if (v < 0.5) col = '#1c3e7e';
          if (!col) continue;
          const m = 2;
          // trapezoid cell approximated by 2 rects
          rect(ctx, xTop0 + m, SY(aBot), Math.max(1, (xTop1 - xTop0) - m * 2), 4, col);
          rect(ctx, xBot0 + m, SY(aTop) - 2, Math.max(1, (xBot1 - xBot0) - m * 2), 4, col);
          if (col === '#ffd98a' || col === '#8fd8ff') {
            rect(ctx, xTop0 + m, SY(aBot), Math.max(1, (xTop1 - xTop0) - m * 2), 1, '#ffffff');
          }
        }
      }
      // vertical mullions following the taper
      for (let j = 1; j < 10; j++) {
        const u = j / 10;
        for (let a = a0; a <= a1; a += 4) {
          const w = half(a);
          px(ctx, cx - w + w * 2 * u, SY(a), '#3f78c0');
          px(ctx, cx - w + w * 2 * u, SY(a) - 1, '#3f78c0');
        }
      }
      // floor lines
      for (let f = Math.max(1, Math.floor((cam - 20) / fH)); f <= Math.min(123, Math.ceil((cam + VH + 20) / fH)); f++) {
        const a = f * fH, w = half(a);
        rect(ctx, cx - w, SY(a), w * 2, 1, f % 10 === 0 ? '#6fb0ff' : '#2a58a0');
      }
      // moving glass sheen
      const sheenY = ((t * 26) % 700) - 100;
      for (let k = 0; k < 3; k++) {
        const sa = sheenY - k * 12;
        if (sa < a0 - 20 || sa > a1 + 20) continue;
        const w = half(sa) * 0.5;
        ctx.fillStyle = 'rgba(190, 230, 255, 0.22)';
        ctx.fillRect(cx - w, SY(sa), w, 4);
      }
      // crown + spire
      if (vis(1800, 2000)) {
        rect(ctx, cx - 34, SY(1836), 68, 6, '#ffe6a0');
        rect(ctx, cx - 28, SY(1832), 56, 5, '#8fd8ff');
        rect(ctx, cx - 22, SY(1828), 44, 4, '#ffffff');
        for (let i = -20; i <= 12; i += 8) rect(ctx, cx + i, SY(1824), 6, 3, (Math.floor(t * 2 + i) % 3 === 0) ? '#ff5a8a' : '#ffd23e');
        for (let a = 1838; a <= 1960; a += 2) {
          const w = 6 - (a - 1838) / 122 * 4;
          rect(ctx, cx - w / 2, SY(a), Math.max(1, w), 2, a % 16 < 8 ? '#ffd66a' : '#e8e4dc');
        }
        if (vis(1950, 1990)) {
          const bl = 0.5 + 0.5 * Math.sin(t * 3.0);
          disc(ctx, cx, SY(1968), Math.round(2 + bl * 3), bl > 0.4 ? '#ff5a4a' : '#a02a22');
        }
      }
    }

    // upper cloud wisps in front of the facade (구름 위!)
    const wisps = [[30, 820, 4, 1.5], [300, 900, 3, 1.3], [160, 1010, 5, 1.2], [370, 1180, 3.4, 1.4], [80, 1350, 4.2, 1.3], [280, 1480, 3, 1.5], [40, 1680, 4, 1.2]];
    for (let i = 0; i < wisps.length; i++) {
      const c = wisps[i];
      const alt = c[1] - cam;
      if (alt < -30 || alt > VH + 30) continue;
      const sx = ((c[0] + t * c[2]) % (VW + 180)) - 90;
      ctx.globalAlpha = 0.55;
      drawCloud(ctx, sx, VH - (c[1] - cam), c[3], '#3a5a9a', '#22386c');
      ctx.globalAlpha = 1;
    }
  }

  /* blend two #rrggbb colours (used for the Burj Khalifa altitude sky) */
  function mixCol(a, b, t) {
    const ar = parseInt(a.slice(1, 3), 16), ag = parseInt(a.slice(3, 5), 16), ab = parseInt(a.slice(5, 7), 16);
    const br = parseInt(b.slice(1, 3), 16), bg = parseInt(b.slice(3, 5), 16), bb = parseInt(b.slice(5, 7), 16);
    const u = Math.max(0, Math.min(1, t));
    const h = function (v) { const s = Math.round(v).toString(16); return s.length < 2 ? '0' + s : s; };
    return '#' + h(ar + (br - ar) * u) + h(ag + (bg - ag) * u) + h(ab + (bb - ab) * u);
  }

  /* ---------- STAGE 4 — Taipei 101 ---------- */
  function backdropTaipei(ctx, cam, t, dim) {
    bandedSky(ctx, ['#071226', '#0a1c3c', '#0f2852', '#153468', '#1d4078', '#2a447e', '#3a3c78', '#533670'], dim);
    drawStars(ctx, STARS.taipei, t, 190);
    drawMoon(ctx, 408, 42, 12, '#fff2c0', '#0f2852', true);
    drawSkyline(ctx, SKYLINES.taipei, cam, {
      p: 0.3, col: '#0e1c40', roofCol: '#182c5c', litChance: 0.44,
      winWarm: '#ffd98a', winCool: '#6fe0ff', t: t, neon: true
    });
    // low Taipei basin hills
    const hb = VH + cam * 0.42;
    if (hb > -40) {
      for (let x = 0; x < VW; x += 4) {
        const h = 34 + Math.sin(x * 0.017 + 2.1) * 16 + Math.sin(x * 0.041) * 7;
        const ty = Math.round(hb - h);
        rect(ctx, x, ty, 4, hb - ty + 4, '#102b36');
        rect(ctx, x, ty, 4, 2, '#1a4048');
      }
    }
    const clouds = [[36, 190, 4, 1.3], [300, 154, 2.6, 1.1], [414, 232, 3.4, 1.2]];
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const sx = ((c[0] + t * c[2]) % (VW + 160)) - 80;
      drawCloud(ctx, sx, VH - (c[1] - cam * 0.5), c[3], '#1e3c66', '#122648');
    }

    const SY = function (alt) { return VH - (alt - cam); };
    const cx = 240;
    const vis = function (y0, y1) { return !(y1 < cam - 26 || y0 > cam + VH + 26); };

    if (vis(0, 1580)) {
      // mall podium 0..92
      if (vis(0, 96)) {
        for (let a = 0; a <= 92; a += 2) {
          const w = 142 + (92 - a) * 0.35;
          rect(ctx, cx - w / 2, SY(a), w, 2, '#1d4456');
          rect(ctx, cx + w / 6, SY(a), w / 3, 2, '#123044');
        }
        for (let i = -5; i <= 5; i++) {
          rect(ctx, cx + i * 11 - 3, SY(22), 6, 8, i % 2 ? '#ffe9a6' : '#7fe6ff');
          rect(ctx, cx + i * 11 - 3, SY(52), 6, 6, i % 3 ? '#ffd98a' : '#8affc0');
        }
        rect(ctx, cx - 70, SY(92), 140, 3, '#ffd66a');
        rect(ctx, cx - 15, SY(36), 30, 14, '#ffe9a6');
        rect(ctx, cx - 4, SY(36), 8, 14, '#123044');
      }

      // 8 flared bamboo segments 92..1340
      if (vis(80, 1380)) {
        const a0 = Math.max(92, Math.floor((cam - 24) / 2) * 2);
        const a1 = Math.min(1340, cam + VH + 24);
        const segH = 156;
        for (let a = a0; a <= a1; a += 2) {
          const si = Math.min(7, Math.floor((a - 92) / segH));
          const u = Math.max(0, Math.min(1, ((a - 92) - si * segH) / segH));
          const maxHalf = 76 - (a / 1340) * 15;
          const hw = maxHalf * (0.64 + 0.36 * u);
          rect(ctx, cx - hw, SY(a), hw * 2, 2, '#1a5266');
          rect(ctx, cx + hw * 0.25, SY(a), hw * 0.75, 2, '#0e3448');
          rect(ctx, cx - hw, SY(a), 2, 2, '#ffd66a');
          rect(ctx, cx + hw - 2, SY(a), 2, 2, '#ffd66a');
          // glass window slots (emerald / gold lights)
          const row = Math.floor(a / 4);
          for (let c = 0; c < 6; c++) {
            const v = hash2(row * 13 + si * 7, c * 19 + 3);
            if (v < 0.23) {
              const wx = cx - hw + 3 + (hw * 2 - 6) * (c / 6);
              rect(ctx, wx, SY(a), Math.max(1, (hw * 2 - 6) / 6 - 1), 2, v < 0.1 ? '#ffe9a6' : '#5ad8c0');
            }
          }
          // vertical ribs
          for (let j = 1; j < 5; j++) px(ctx, cx - hw + (hw * 2) * (j / 5), SY(a), '#2d7e8e');
        }
        // projecting gold-trimmed bamboo node rims
        for (let si = 1; si <= 7; si++) {
          const ra = 92 + si * segH;
          if (!vis(ra - 8, ra + 8)) continue;
          const rh = (76 - (ra / 1340) * 15) + 8;
          rect(ctx, cx - rh, SY(ra), rh * 2, 4, '#ffd66a');
          rect(ctx, cx - rh, SY(ra) + 4, rh * 2, 3, '#16786c');
          rect(ctx, cx - rh + 4, SY(ra), rh * 2 - 8, 1, '#fff6cf');
          rect(ctx, cx - rh + 6, SY(ra) + 7, rh * 2 - 12, 2, '#0c4a44');
        }
      }

      // crown + spire 1340..1532
      if (vis(1336, 1545)) {
        rect(ctx, cx - 48, SY(1356), 96, 5, '#ffd66a');
        rect(ctx, cx - 40, SY(1351), 80, 5, '#1e8a74');
        for (let a = 1360; a <= 1452; a += 2) {
          const hw = 30 - (a - 1360) / 92 * 22;
          rect(ctx, cx - hw, SY(a), hw * 2, 2, '#175666');
          rect(ctx, cx + hw * 0.3, SY(a), hw * 0.7, 2, '#0d3648');
          rect(ctx, cx - hw, SY(a), 1, 2, '#ffd66a');
          rect(ctx, cx + hw - 1, SY(a), 1, 2, '#ffd66a');
        }
        for (let a = 1452; a <= 1532; a += 2) {
          const w = 10 - (a - 1452) / 80 * 7;
          rect(ctx, cx - w / 2, SY(a), Math.max(1, w), 2, a % 20 < 10 ? '#ffd66a' : '#e8f2e8');
        }
        const bl = 0.5 + 0.5 * Math.sin(t * 3.4);
        disc(ctx, cx, SY(1538), Math.round(2 + bl * 3), bl > 0.4 ? '#ff5a4a' : '#8a2a22');
      }

      // giant tuned mass damper chamber 800..1100
      if (vis(780, 1120)) {
        // glass chamber / support frame
        ctx.fillStyle = 'rgba(120, 220, 235, 0.12)';
        ctx.fillRect(cx - 76, SY(1090), 152, 280);
        for (let a = 804; a <= 1088; a += 4) {
          px(ctx, cx - 78, SY(a), '#78d8e0');
          px(ctx, cx + 78, SY(a), '#78d8e0');
        }
        rect(ctx, cx - 80, SY(1092), 160, 4, '#ffd66a');
        rect(ctx, cx - 80, SY(806), 160, 4, '#ffd66a');
        rect(ctx, cx - 76, SY(1088), 4, 282, '#c89a3a');
        rect(ctx, cx + 72, SY(1088), 4, 282, '#c89a3a');
        // pendulum cables + giant golden sphere
        const sw = Math.sin(t * 0.8) * 17;
        const ballX = cx + sw, ballAlt = 951;
        for (let a = 1090; a >= ballAlt + 36; a -= 2) {
          const u = (1090 - a) / (1090 - ballAlt - 36);
          px(ctx, cx - 24 + (ballX - 24 - cx) * u, SY(a), '#b8862a');
          px(ctx, cx + 24 + (ballX + 24 - cx) * u, SY(a), '#b8862a');
        }
        const r = 40;
        disc(ctx, ballX, SY(ballAlt), r + 3, '#7a5210');
        disc(ctx, ballX, SY(ballAlt), r, '#e8a81a');
        disc(ctx, ballX - 4, SY(ballAlt) + 3, r - 6, '#ffd23e');
        disc(ctx, ballX - 11, SY(ballAlt) - 6, 10, '#fff2b0');
        // meridian bands around the sphere
        rect(ctx, ballX - r + 4, SY(ballAlt), r * 2 - 8, 2, '#b87818');
        rect(ctx, ballX - r + 8, SY(ballAlt) + 13, r * 2 - 16, 2, '#ffe9a6');
        rect(ctx, ballX - r + 8, SY(ballAlt) - 13, r * 2 - 16, 2, '#ffe9a6');
        rect(ctx, ballX - 2, SY(ballAlt + r), 4, r * 2, '#c88a1e');
        rect(ctx, ballX - 1, SY(ballAlt + r), 1, r * 2, '#fff2b0');
        // twinkle
        const tw = Math.floor(t * 2) % 2 === 0;
        if (tw) { rect(ctx, ballX + 18, SY(ballAlt) - 20, 3, 1, '#ffffff'); rect(ctx, ballX + 19, SY(ballAlt) - 21, 1, 3, '#ffffff'); }
      }
    }

    // drifting cloud wisps around the tower
    const wisps = [[24, 620, 3, 1.3], [330, 760, 4, 1.2], [60, 1120, 3.4, 1.3], [290, 1280, 3, 1.2]];
    for (let i = 0; i < wisps.length; i++) {
      const c = wisps[i];
      if (c[1] < cam - 30 || c[1] > cam + VH + 30) continue;
      const sx = ((c[0] + t * c[2]) % (VW + 180)) - 90;
      ctx.globalAlpha = 0.55;
      drawCloud(ctx, sx, VH - (c[1] - cam), c[3], '#356a8a', '#1c3e5c');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- STAGE 6 — Makkah Clock Royal Tower ---------- */
  function backdropMakkah(ctx, cam, t, dim) {
    bandedSky(ctx, ['#150a28', '#22103a', '#341848', '#4e2250', '#6e3050', '#94424c', '#ba5c48', '#d87a4c'], dim);
    drawStars(ctx, STARS.makkah, t, 180);
    // glowing golden crescent moon
    disc(ctx, 398, 42, 16, '#ffe6a0');
    disc(ctx, 406, 36, 15, '#2a143c');
    const tw = 0.5 + 0.5 * Math.sin(t * 2.2);
    disc(ctx, 414, 35, 1 + Math.round(tw), '#fff6cf');

    // desert dunes on the horizon (parallax)
    const db = VH + cam * 0.34;
    if (db > -30) {
      for (let x = 0; x < VW; x += 4) {
        const h = 42 + Math.sin(x * 0.016 + 1.2) * 20 + Math.sin(x * 0.037) * 8;
        const ty = Math.round(db - h);
        rect(ctx, x, ty, 4, db - ty + 4, '#4a2438');
        rect(ctx, x, ty, 4, 2, '#6a3448');
      }
    }
    // low mosque courtyard arcade + minarets near ground
    const mb = VH + cam * 0.34;
    if (mb > -30 && mb < VH + 120) {
      const ax = 24;
      rect(ctx, ax, mb - 26, 128, 8, '#3a1e34');
      for (let i = 0; i < 7; i++) {
        rect(ctx, ax + 6 + i * 17, mb - 22, 8, 14, '#2a142a');
        rect(ctx, ax + 9 + i * 17, mb - 20, 2, 10, '#ffd98a');
      }
      for (let i = 0; i < 3; i++) {
        const mx = 40 + i * 44;
        rect(ctx, mx, mb - 46, 4, 28, '#4a2840');
        rect(ctx, mx - 2, mb - 51, 8, 5, '#5c3450');
        rect(ctx, mx + 1, mb - 57, 2, 6, '#ffd66a');
      }
      rect(ctx, 330, mb - 32, 122, 8, '#3a1e34');
      for (let i = 0; i < 6; i++) rect(ctx, 337 + i * 18, mb - 28, 8, 14, '#2a142a');
    }
    drawSkyline(ctx, SKYLINES.makkah, cam, {
      p: 0.3, col: '#2a1638', roofCol: '#44244a', litChance: 0.36,
      winWarm: '#ffd27a', winCool: '#ffab5a', t: t
    });

    const SY = function (alt) { return VH - (alt - cam); };
    const cx = 240;
    const vis = function (y0, y1) { return !(y1 < cam - 26 || y0 > cam + VH + 26); };

    // drifting sand dust in the night air
    for (let i = 0; i < 26; i++) {
      const sy = VH - ((hash2(i, 5) * (VH + 80)) - 40);
      const sx = ((i * 53 + t * (16 + (i % 5) * 4)) % (VW + 40)) - 20;
      ctx.globalAlpha = 0.22 + (i % 3) * 0.07;
      rect(ctx, sx, sy, 2 + (i % 3), 1, '#ffd27a');
    }
    ctx.globalAlpha = 1;

    if (vis(0, 1790)) {
      // grand base complex 0..132
      if (vis(0, 136)) {
        for (let a = 0; a <= 130; a += 2) {
          const w = 186 + (130 - a) * 0.22;
          rect(ctx, cx - w / 2, SY(a), w, 2, '#c8ac84');
          rect(ctx, cx + w / 6, SY(a), w / 3, 2, '#9c8060');
        }
        for (let i = -6; i <= 6; i++) {
          rect(ctx, cx + i * 13 - 4, SY(28), 8, 14, '#6a5038');
          rect(ctx, cx + i * 13 - 2, SY(28), 4, 11, '#ffd98a');
        }
        rect(ctx, cx - 94, SY(130), 188, 5, '#ffd66a');
        rect(ctx, cx - 86, SY(136), 172, 4, '#167a5c');
      }

      // limestone shaft 132..1350
      if (vis(120, 1390)) {
        const a0 = Math.max(132, Math.floor((cam - 24) / 2) * 2);
        const a1 = Math.min(1350, cam + VH + 22);
        for (let a = a0; a <= a1; a += 2) {
          const hw = 62 - (a - 132) / 1218 * 15;
          rect(ctx, cx - hw, SY(a), hw * 2, 2, '#d8c4a0');
          rect(ctx, cx + hw * 0.28, SY(a), hw * 0.72, 2, '#b09470');
          rect(ctx, cx - hw, SY(a), 2, 2, '#ffe9ba');
          rect(ctx, cx + hw - 2, SY(a), 2, 2, '#8a6e50');
          // emerald belt bands
          if ((a - 132) % 130 === 0) {
            rect(ctx, cx - hw, SY(a), hw * 2, 4, '#16806a');
            rect(ctx, cx - hw, SY(a), hw * 2, 1, '#ffd66a');
            rect(ctx, cx - hw, SY(a) + 3, hw * 2, 1, '#0c5648');
          }
          // tall lit arched windows
          const row = Math.floor(a / 10);
          for (let c = -2; c <= 2; c++) {
            const v = hash2(row * 11 + 3, c * 17 + 9);
            if (v < 0.33) {
              const wx = cx + c * hw * 0.34 - 2;
              rect(ctx, wx, SY(a), 4, 5, v < 0.13 ? '#ffe9a6' : '#ffc86a');
            }
          }
        }
        // corner gold finials
        for (let a = 140; a <= 1330; a += 120) {
          if (!vis(a - 6, a + 6)) continue;
          const hw = (62 - (a - 132) / 1218 * 15) + 4;
          rect(ctx, cx - hw, SY(a), hw * 2, 3, '#ffd66a');
          rect(ctx, cx - hw, SY(a) + 3, 3, 3, '#1a8a70');
          rect(ctx, cx + hw - 3, SY(a) + 3, 3, 3, '#1a8a70');
        }
      }

      // giant clock block 1350..1670
      if (vis(1340, 1685)) {
        for (let a = 1350; a <= 1670; a += 2) {
          let hw = 80;
          if (a >= 1390 && a <= 1630) hw = 86;
          rect(ctx, cx - hw, SY(a), hw * 2, 2, '#e2d0b0');
          rect(ctx, cx + hw * 0.3, SY(a), hw * 0.7, 2, '#b89c78');
          rect(ctx, cx - hw, SY(a), 2, 2, '#ffd66a');
          rect(ctx, cx + hw - 2, SY(a), 2, 2, '#ffd66a');
        }
        // emerald corner panels
        rect(ctx, cx - 86, SY(1630), 14, 62, '#167a5c');
        rect(ctx, cx + 72, SY(1630), 14, 62, '#167a5c');
        rect(ctx, cx - 86, SY(1630), 14, 5, '#ffd66a');
        rect(ctx, cx + 72, SY(1630), 14, 5, '#ffd66a');
        // clock face centred at alt 1508, radius 67
        const cyAlt = 1508, r = 67;
        disc(ctx, cx, SY(cyAlt), r + 5, '#7a5a1e');
        disc(ctx, cx, SY(cyAlt), r + 2, '#ffd66a');
        disc(ctx, cx, SY(cyAlt), r - 4, '#16806a');
        disc(ctx, cx, SY(cyAlt), r - 10, '#f6e8c2');
        disc(ctx, cx, SY(cyAlt), r - 20, '#fff6dc');
        // 12 hour ticks
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2;
          const rr = r - 16, big = i % 3 === 0;
          const tx = cx + Math.sin(ang) * rr, ty = SY(cyAlt) - Math.cos(ang) * rr;
          rect(ctx, tx - (big ? 2 : 1), ty - 2, big ? 4 : 2, big ? 4 : 3, big ? '#8a4a10' : '#b07828');
        }
        // clock hands (real-time-ish, minute hand sweeps visibly)
        const hourAng = ((t * 0.006) + 0.8) * Math.PI * 2;
        const minAng = ((t * 0.07) + 0.2) * Math.PI * 2;
        for (let k = 0; k < 18; k++) {
          px(ctx, cx + Math.sin(hourAng) * k, SY(cyAlt) - Math.cos(hourAng) * k, '#3a2410');
          if (k < 2) rect(ctx, cx + Math.sin(hourAng) * k - 1, SY(cyAlt) - Math.cos(hourAng) * k - 1, 3, 3, '#3a2410');
        }
        for (let k = 0; k < 30; k++) {
          px(ctx, cx + Math.sin(minAng) * k, SY(cyAlt) - Math.cos(minAng) * k, '#1a1208');
        }
        disc(ctx, cx, SY(cyAlt), 4, '#ffd66a');
        disc(ctx, cx, SY(cyAlt), 2, '#8a4a10');
        // golden glow corners
        const gl = 0.5 + 0.5 * Math.sin(t * 2.6);
        disc(ctx, cx, SY(cyAlt), 2 + Math.round(gl * 2), 'rgba(255, 246, 207, 0.7)');
      }

      // crescent spire 1670..1778
      if (vis(1664, 1810)) {
        rect(ctx, cx - 34, SY(1680), 68, 5, '#ffd66a');
        rect(ctx, cx - 26, SY(1687), 52, 4, '#167a5c');
        for (let a = 1690; a <= 1762; a += 2) {
          const w = 14 - (a - 1690) / 72 * 10;
          rect(ctx, cx - w / 2, SY(a), Math.max(1, w), 2, a % 16 < 8 ? '#ffd66a' : '#f2e6c8');
        }
        // crescent finial at 1778
        const cy = SY(1778);
        disc(ctx, cx, cy, 12, '#ffd66a');
        disc(ctx, cx + 5, cy - 4, 10, cam > 1550 ? '#141838' : '#3a1848');
        disc(ctx, cx, cy + 2, 2, '#fff6cf');
        const bl = 0.5 + 0.5 * Math.sin(t * 3.1);
        if (bl > 0.5) { rect(ctx, cx + 13, cy - 12, 2, 2, '#ffffff'); rect(ctx, cx + 15, cy - 14, 1, 1, '#fff6cf'); }
      }

      // giant decorative clockwork gears behind the mid tower
      if (vis(690, 1040)) {
        const gearAt = function (gx, galt, gr, teeth, col, dark, sp) {
          const gy = SY(galt);
          disc(ctx, gx, gy, gr, dark);
          disc(ctx, gx, gy, gr - 3, col);
          disc(ctx, gx, gy, gr - 10, dark);
          disc(ctx, gx, gy, gr - 14, col);
          for (let i = 0; i < teeth; i++) {
            const ang = (i / teeth) * Math.PI * 2 + t * sp;
            rect(ctx, gx + Math.cos(ang) * (gr + 2) - 2, gy + Math.sin(ang) * (gr + 2) - 2, 4, 4, col);
          }
          for (let i = 0; i < 4; i++) {
            const ang = (i / 4) * Math.PI * 2 + t * sp;
            for (let k = 3; k < gr - 10; k += 2) px(ctx, gx + Math.cos(ang) * k, gy + Math.sin(ang) * k, dark);
          }
          disc(ctx, gx, gy, 5, '#ffd66a');
        };
        gearAt(cx - 84, 884, 34, 16, '#b88432', '#5a3a12', 0.5);
        gearAt(cx + 80, 934, 26, 12, '#d09a42', '#6a4418', -0.7);
        gearAt(cx + 58, 842, 18, 10, '#a06e26', '#4a2e0c', 0.9);
      }
    }

    // warm sand haze wisps
    const wisps = [[20, 520, 4, 1.3], [320, 700, 3, 1.2], [80, 1020, 4, 1.3], [290, 1280, 3.2, 1.2]];
    for (let i = 0; i < wisps.length; i++) {
      const c = wisps[i];
      if (c[1] < cam - 30 || c[1] > cam + VH + 30) continue;
      const sx = ((c[0] + t * c[2]) % (VW + 180)) - 90;
      ctx.globalAlpha = 0.42;
      drawCloud(ctx, sx, VH - (c[1] - cam), c[3], '#7a4a48', '#4e2a3a');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- STAGE 7 — Shanghai Tower ---------- */
  function backdropShanghai(ctx, cam, t, dim) {
    bandedSky(ctx, ['#070a24', '#0b1038', '#101a50', '#162468', '#1e2c7e', '#2a2478', '#3c2472', '#52286e'], dim);
    drawStars(ctx, STARS.shanghai, t, 190);
    drawSkyline(ctx, SKYLINES.shanghai, cam, {
      p: 0.3, col: '#101a48', roofCol: '#1c2a64', litChance: 0.46,
      winWarm: '#ffd98a', winCool: '#5fe0ff', t: t, neon: true
    });
    // Huangpu river reflections
    const ry = VH + cam * 0.3;
    if (ry < VH + 40) {
      rect(ctx, 0, ry - 18, VW, 42, '#0a1c4a');
      for (let i = 0; i < 30; i++) {
        const yy = ry - 16 + (i % 6) * 4;
        const xx = ((i * 47 + t * 12) % (VW + 40)) - 20;
        rect(ctx, xx, yy, 12 + (i % 3) * 4, 1, i % 3 === 0 ? '#ff5ab8' : (i % 3 === 1 ? '#5fe0ff' : '#ffd98a'));
      }
    }
    // Pudong landmarks near ground: Oriental Pearl + SWFC bottle opener
    const lb = VH + cam * 0.36;
    if (lb > -210 && lb < VH + 40) {
      // Oriental Pearl Tower (left)
      const ox = 62;
      rect(ctx, ox - 2, lb - 96, 5, 96, '#6a3a86');
      rect(ctx, ox - 7, lb - 58, 15, 5, '#8a4aa8');
      disc(ctx, ox, lb - 64, 13, '#ff6ab8');
      disc(ctx, ox - 3, lb - 67, 6, '#ffc0e8');
      disc(ctx, ox, lb - 100, 9, '#ff6ab8');
      disc(ctx, ox - 2, lb - 102, 4, '#ffe0f4');
      rect(ctx, ox - 1, lb - 126, 3, 28, '#9a6ab8');
      rect(ctx, ox - 1, lb - 132, 2, 8, '#ffd66a');
      // SWFC (right)
      const sx = 414;
      rect(ctx, sx - 14, lb - 144, 30, 144, '#122a5e');
      rect(ctx, sx - 12, lb - 144, 10, 144, '#1e427e');
      rect(ctx, sx - 5, lb - 138, 12, 22, '#0a1838');
      rect(ctx, sx - 8, lb - 138, 18, 3, '#5fe0ff');
      for (let r = 0; r < 12; r++) {
        if (hash2(r, 5) > 0.35) rect(ctx, sx - 10 + (r % 3), lb - 112 + r * 8, 3, 3, r % 2 ? '#ffd98a' : '#5fe0ff');
      }
      rect(ctx, sx - 1, lb - 164, 2, 20, '#8a9ad8');
    }

    const SY = function (alt) { return VH - (alt - cam); };
    const cx = 240;
    const vis = function (y0, y1) { return !(y1 < cam - 26 || y0 > cam + VH + 26); };
    const half = function (alt) {
      const u = Math.max(0, 1 - alt / 1840);
      return 20 + 116 * Math.pow(u, 1.22);
    };

    if (vis(0, 1930)) {
      const a0 = Math.max(0, Math.floor((cam - 22) / 2) * 2), a1 = Math.min(1840, cam + VH + 22);
      // twisted glass body
      for (let a = a0; a <= a1; a += 2) {
        const w = half(a);
        rect(ctx, cx - w, SY(a), w * 2, 2, '#102858');
        rect(ctx, cx + w * 0.3, SY(a), w * 0.7, 2, '#0a1c40');
        rect(ctx, cx - w, SY(a), 2, 2, '#5fd8ff');
        rect(ctx, cx + w - 2, SY(a), 2, 2, '#3fa8e0');
        // spiral glass mullion wrapping around the cylinder
        const u1 = ((a * 0.0048 + 0.12) % 1);
        const u2 = ((u1 + 0.5) % 1);
        rect(ctx, cx - w + w * 2 * u1, SY(a), 2, 2, '#8fe8ff');
        rect(ctx, cx - w + w * 2 * u2, SY(a), 1, 2, '#3a9ad8');
      }
      // floor cells with lit windows
      const fH = 13;
      const f0 = Math.max(0, Math.floor((cam - 20) / fH)), f1 = Math.min(141, Math.ceil((cam + VH + 20) / fH));
      for (let f = f0; f <= f1; f++) {
        const aTop = f * fH, aBot = aTop + fH;
        const wTop = half(aTop), wBot = half(aBot);
        const nCol = 9;
        for (let c = 0; c < nCol; c++) {
          const v = hash2(f * 29 + 11, c * 23 + 7);
          if (v > 0.34) continue;
          const u0 = c / nCol, u1 = (c + 0.6) / nCol;
          const x0 = cx - wBot + wBot * 2 * u0, x1 = cx - wTop + wTop * 2 * u0;
          const ww = Math.max(1, (wTop * 2 / nCol) * 0.62);
          const col = v < 0.1 ? '#ffd98a' : (v < 0.22 ? '#8fe8ff' : '#2a5a9e');
          rect(ctx, x1 + 1, SY(aTop) + 2, ww, 4, col);
          if (col !== '#2a5a9e') rect(ctx, x1 + 1, SY(aTop) + 2, ww, 1, '#ffffff');
        }
        // floor line
        const w2 = half(aTop);
        rect(ctx, cx - w2, SY(aTop), w2 * 2, 1, f % 12 === 0 ? '#6fb8ff' : '#25508c');
      }
      // moving glass sheen climbing the spiral
      const sa = ((t * 42) % 620) + cam - 80;
      if (sa > 0 && sa < 1840) {
        const sw = half(sa);
        const sxl = cx - sw + sw * 2 * (((sa * 0.0048 + 0.12) % 1));
        ctx.fillStyle = 'rgba(200, 240, 255, 0.25)';
        ctx.fillRect(sxl - 8, SY(sa), 20, 5);
      }
      // crown 1800..1840 + spire
      if (vis(1790, 1940)) {
        rect(ctx, cx - 36, SY(1836), 72, 4, '#5fd8ff');
        rect(ctx, cx - 28, SY(1831), 56, 5, '#e8f8ff');
        for (let i = -20; i <= 14; i += 9) rect(ctx, cx + i, SY(1826), 6, 5, Math.floor(t * 2 + i) % 2 ? '#ff5ab8' : '#5fe0ff');
        rect(ctx, cx - 20, SY(1840), 40, 4, '#1e3c78');
        rect(ctx, cx - 9, SY(1880), 18, 6, '#8fe8ff');
        rect(ctx, cx - 1, SY(1912), 2, 34, '#ffd66a');
        const bl = 0.5 + 0.5 * Math.sin(t * 3.2);
        disc(ctx, cx, SY(1916), Math.round(2 + bl * 3), bl > 0.4 ? '#ff5ab8' : '#7a2a6a');
      }
    }

    const wisps = [[20, 640, 4, 1.3], [320, 860, 3, 1.2], [70, 1220, 4, 1.3], [300, 1540, 3, 1.2]];
    for (let i = 0; i < wisps.length; i++) {
      const c = wisps[i];
      if (c[1] < cam - 30 || c[1] > cam + VH + 30) continue;
      const sx = ((c[0] + t * c[2]) % (VW + 180)) - 90;
      ctx.globalAlpha = 0.5;
      drawCloud(ctx, sx, VH - (c[1] - cam), c[3], '#35508a', '#1e2e60');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- STAGE 8 — Burj Khalifa ---------- */
  function backdropBurj(ctx, cam, t, dim) {
    const u = Math.max(0, Math.min(1, (cam - 820) / 900));
    const night = ['#060a22', '#0a1238', '#101c50', '#18296a', '#203878', '#2a4a86', '#3a5c94'];
    const space = ['#01020c', '#03051a', '#060b2c', '#0a1240', '#101a58', '#18246e', '#222c80'];
    const cols = [];
    for (let i = 0; i < night.length; i++) cols.push(mixCol(night[i], space[i], u));
    bandedSky(ctx, cols, dim);
    drawStars(ctx, STARS.burj, t, 270);
    drawMoon(ctx, 404, 46 - u * 18, 15, '#f4f8ff', cols[2], false);
    // Milky Way / nebula glow high in the stratosphere
    if (u > 0.18) {
      ctx.globalAlpha = (u - 0.18) * 0.5;
      for (let i = 0; i < 130; i++) {
        const sx = (i * 37 + 11) % VW;
        const sy = ((i * 19) % 150) + 18 + Math.round(Math.sin(sx * 0.018) * 22);
        rect(ctx, sx, sy, i % 7 === 0 ? 2 : 1, 1, i % 5 === 0 ? '#cfe0ff' : '#9fb8ff');
      }
      for (let i = 0; i < 5; i++) {
        rect(ctx, 40 + i * 76, 64 + i * 10, 80, 3, 'rgba(90, 130, 240, 0.10)');
        rect(ctx, 130 + i * 52, 120 + i * 7, 100, 2, 'rgba(140, 100, 240, 0.08)');
      }
      ctx.globalAlpha = 1;
    }
    if (u > 0.35) {
      // faint aurora ribbons
      ctx.globalAlpha = (u - 0.35) * 0.38;
      for (let x = 0; x < VW; x += 4) {
        const yy = 38 + Math.sin(x * 0.021 + t * 0.25) * 20 + Math.sin(x * 0.052) * 8;
        rect(ctx, x, yy, 4, 16, '#4ae0c8');
        rect(ctx, x, yy + 2, 4, 4, '#80f0ff');
      }
      ctx.globalAlpha = 1;
    }
    // low Dubai skyline (scrolls away as you climb)
    drawSkyline(ctx, SKYLINES.burj, cam, {
      p: 0.3, col: '#0e173c', roofCol: '#1a2860', litChance: 0.46,
      winWarm: '#ffd98a', winCool: '#8fd8ff', t: t, neon: true, beacon: true
    });
    // city glow + desert horizon strip
    const gy = VH + cam * 0.3;
    if (gy < VH + 26) {
      rect(ctx, 0, gy - 6, VW, 26, '#1a2a5c');
      rect(ctx, 0, gy - 8, VW, 2, '#3a4e90');
      for (let i = 0; i < 20; i++) {
        const xx = ((i * 63 + t * 5) % (VW + 30)) - 15;
        rect(ctx, xx, gy - 14 + (i % 3) * 4, 10, 1, i % 2 ? '#ffd98a' : '#8fd8ff');
      }
    }

    const SY = function (alt) { return VH - (alt - cam); };
    const cx = 240;
    const vis = function (y0, y1) { return !(y1 < cam - 28 || y0 > cam + VH + 28); };

    // world-attached cloud sea (behind tower) around alt 900..1080
    if (vis(830, 1250)) {
      const cloudSea = [880, 935, 915, 990, 960, 1040, 1005, 1075];
      for (let i = 0; i < cloudSea.length; i++) {
        const c = cloudSea[i];
        const sx = ((i * 72 + t * (2 + (i % 3))) % (VW + 220)) - 110;
        ctx.globalAlpha = 0.78;
        drawCloud(ctx, sx, SY(c), 2.6 + (i % 3) * 0.45, '#a8c2e8', '#5876a8');
        ctx.globalAlpha = 1;
      }
    }

    // stepped glass tower with spire up to 2710
    if (vis(0, 2750)) {
      const tier = function (a) {
        if (a < 170) return 108;
        if (a < 430) return 90;
        if (a < 690) return 75;
        if (a < 940) return 62;
        if (a < 1180) return 51;
        if (a < 1400) return 42;
        if (a < 1600) return 34;
        if (a < 1785) return 27;
        if (a < 1950) return 21;
        if (a < 2110) return 16;
        if (a < 2250) return 11.5;
        if (a < 2380) return 7.5;
        return 4;
      };
      if (vis(0, 180)) {
        // base hotel podium
        for (let a = 0; a <= 168; a += 2) {
          const w = 224 + (168 - a) * 0.18;
          rect(ctx, cx - w / 2, SY(a), w, 2, '#1a3058');
          rect(ctx, cx + w / 6, SY(a), w / 3, 2, '#102040');
        }
        for (let i = -8; i <= 8; i++) {
          rect(ctx, cx + i * 11 - 3, SY(24), 6, 10, i % 2 ? '#ffe9a6' : '#8fe0ff');
          rect(ctx, cx + i * 11 - 3, SY(58), 6, 8, i % 3 ? '#ffd98a' : '#8fe0ff');
        }
        rect(ctx, cx - 112, SY(168), 224, 4, '#ffd66a');
        rect(ctx, cx - 14, SY(70), 28, 20, '#ffe9a6');
        rect(ctx, cx - 4, SY(70), 8, 20, '#102040');
      }

      if (vis(160, 2490)) {
        const a0 = Math.max(170, Math.floor((cam - 24) / 2) * 2), a1 = Math.min(2480, cam + VH + 24);
        for (let a = a0; a <= a1; a += 2) {
          const hw = tier(a);
          const shade = 0.22 + (a / 2480) * 0.18;
          rect(ctx, cx - hw, SY(a), hw * 2, 2, '#152c58');
          rect(ctx, cx + hw * shade, SY(a), hw * (1 - shade), 2, '#0d1e40');
          rect(ctx, cx - hw, SY(a), 2, 2, '#9fdcff');
          rect(ctx, cx + hw - 2, SY(a), 2, 2, '#7ab8e8');
          // vertical silver mullions
          for (let j = 1; j < 4; j++) px(ctx, cx - hw + (hw * 2) * (j / 4), SY(a), '#3a6aa8');
          // lit window cells
          const row = Math.floor(a / 5);
          for (let c = 0; c < 5; c++) {
            const v = hash2(row * 17 + 5, c * 31 + 2);
            if (v < 0.27) {
              const wx = cx - hw + 3 + (hw * 2 - 6) * (c / 5);
              rect(ctx, wx, SY(a), Math.max(1, (hw * 2 - 6) / 5 - 1), 2, v < 0.1 ? '#ffe9a6' : '#8fdcff');
            }
          }
        }
        // stepped tier ledges
        const ledges = [170, 430, 690, 940, 1180, 1400, 1600, 1785, 1950, 2110, 2250, 2380];
        for (let i = 0; i < ledges.length; i++) {
          const la = ledges[i];
          if (!vis(la - 6, la + 8)) continue;
          const lw = tier(la) + 5;
          rect(ctx, cx - lw, SY(la), lw * 2, 4, '#d8f2ff');
          rect(ctx, cx - lw + 3, SY(la) + 4, lw * 2 - 6, 2, '#4a86c8');
          rect(ctx, cx - lw, SY(la), lw * 2, 1, '#ffffff');
          rect(ctx, cx - lw - 3, SY(la) + 1, 3, 3, '#ffd66a');
          rect(ctx, cx + lw, SY(la) + 1, 3, 3, '#ffd66a');
        }
      }

      // spire 2480..2735 + beacon
      if (vis(2468, 2750)) {
        rect(ctx, cx - 16, SY(2492), 32, 4, '#ffd66a');
        for (let a = 2492; a <= 2728; a += 2) {
          const w = 6 - (a - 2492) / 236 * 4.2;
          rect(ctx, cx - w / 2, SY(a), Math.max(1, w), 2, a % 18 < 9 ? '#dfe8f6' : '#a8c8e8');
          px(ctx, cx - w / 2 - 1, SY(a), '#7fb8ff');
          px(ctx, cx + w / 2 + 1, SY(a), '#7fb8ff');
        }
        const bl = 0.5 + 0.5 * Math.sin(t * 3.0);
        disc(ctx, cx, SY(2732), Math.round(2 + bl * 3), bl > 0.4 ? '#ff5a5a' : '#8a2a2a');
        if (bl > 0.6) { rect(ctx, cx - 8, SY(2734), 2, 2, '#ffffff'); rect(ctx, cx + 8, SY(2730), 2, 2, '#ffffff'); }
      }
    }

    // high cloud wisps in front of the facia (above cloud checkpoint)
    const wisps = [[20, 1130, 3, 1.1], [310, 1210, 3.4, 1.2], [60, 1470, 4, 1.1], [280, 1870, 3, 1.0]];
    for (let i = 0; i < wisps.length; i++) {
      const c = wisps[i];
      if (c[1] < cam - 30 || c[1] > cam + VH + 30) continue;
      const sx = ((c[0] + t * c[2]) % (VW + 180)) - 90;
      ctx.globalAlpha = 0.42;
      drawCloud(ctx, sx, VH - (c[1] - cam), c[3], '#b8d2f6', '#6a88bc');
      ctx.globalAlpha = 1;
    }
    // shooting star in the thin upper air
    if (u > 0.45) {
      const ph = (t * 0.16 + 0.3) % 1;
      if (ph < 0.18) {
        const k = ph / 0.18;
        const sx = 90 + k * 180, sy = 26 + k * 54;
        ctx.globalAlpha = (u - 0.45) * 1.6;
        for (let j = 0; j < 12; j++) px(ctx, sx - j * 2, sy - j, j < 5 ? '#ffffff' : '#9fb8ff');
        ctx.globalAlpha = 1;
      }
    }
  }

  /* ---------- STAGE 5 — Guangzhou CTF Finance Centre ---------- */
  function backdropGuangzhou(ctx, cam, t, dim) {
    bandedSky(ctx, ['#080b28', '#0d123f', '#141b58', '#1c2872', '#263a8a', '#3a3a86', '#6a3a74', '#a24a66'], dim);
    drawStars(ctx, STARS.guangzhou, t, 190);
    drawMoon(ctx, 400, 40, 13, '#fff0c8', '#141b58', false);
    drawSkyline(ctx, SKYLINES.guangzhou, cam, {
      p: 0.3, col: '#131c4e', roofCol: '#22306a', litChance: 0.48,
      winWarm: '#ffd98a', winCool: '#7fe0ff', t: t, neon: true, beacon: true
    });
    // Pearl River (Zhujiang) reflection band
    const ry = VH + cam * 0.3;
    if (ry < VH + 40) {
      rect(ctx, 0, ry - 16, VW, 38, '#0a1a48');
      for (let i = 0; i < 28; i++) {
        const yy = ry - 14 + (i % 6) * 4;
        const xx = ((i * 53 + t * 10) % (VW + 40)) - 20;
        rect(ctx, xx, yy, 12 + (i % 3) * 5, 1, i % 3 === 0 ? '#ffb066' : (i % 3 === 1 ? '#7fe0ff' : '#ffd98a'));
      }
    }
    // Canton Tower ("small waist") + Zhujiang New Town landmark
    const lb = VH + cam * 0.34;
    if (lb > -230 && lb < VH + 40) {
      const ox = 70, th = 168;
      for (let i = 0; i < th; i += 2) {
        const u = i / th;
        const ww = 10 + Math.pow(Math.abs(u - 0.52) / 0.52, 0.9) * 12 - u * 2;
        const col = i % 8 < 4 ? '#c85a8a' : (i % 8 < 6 ? '#8a3a7a' : '#5a2a6a');
        rect(ctx, ox - ww, lb - i - 2, 4, 2, col);
        rect(ctx, ox + ww - 4, lb - i - 2, 4, 2, col);
        if (i % 6 === 0) rect(ctx, ox - ww, lb - i - 2, ww * 2, 1, 'rgba(255, 140, 190, 0.35)');
      }
      rect(ctx, ox - 1, lb - th - 26, 2, 26, '#9a5a9a');
      disc(ctx, ox, lb - th - 28, 2, Math.floor(t * 2) % 2 ? '#ff8ad0' : '#7a3a7a');
      const sx = 404;
      rect(ctx, sx - 12, lb - 150, 26, 150, '#12265a');
      rect(ctx, sx - 10, lb - 150, 8, 150, '#1c3c7a');
      rect(ctx, sx - 2, lb - 160, 6, 12, '#2a4a8a');
      for (let r = 0; r < 14; r++) {
        if (hash2(r, 7) > 0.34) rect(ctx, sx - 9 + ((r * 5) % 14), lb - 140 + r * 9, 3, 3, r % 2 ? '#ffd98a' : '#7fe0ff');
      }
      rect(ctx, sx - 1, lb - 176, 2, 18, '#8a9ad8');
    }

    const SY = function (alt) { return VH - (alt - cam); };
    const cx = 240;
    const vis = function (y0, y1) { return !(y1 < cam - 26 || y0 > cam + VH + 26); };
    // terraced setback tower: 5 stacked blocks with terracotta fins + jade glass
    const blocks = [[0, 400, 120], [400, 760, 98], [760, 1080, 78], [1080, 1360, 60], [1360, 1700, 42]];
    if (vis(0, 1830)) {
      const a0 = Math.max(0, Math.floor((cam - 22) / 2) * 2), a1 = Math.min(1700, cam + VH + 22);
      for (let a = a0; a <= a1; a += 2) {
        let hw = 10;
        for (let b = 0; b < blocks.length; b++) if (a >= blocks[b][0] && a < blocks[b][1]) { hw = blocks[b][2] / 2 + (blocks[b][1] - a) * 0.012; }
        rect(ctx, cx - hw, SY(a), hw * 2, 2, '#2a2a4a');
        rect(ctx, cx + hw * 0.25, SY(a), hw * 0.75, 2, '#1a1a36');
        for (let f = -2; f <= 2; f++) {
          const fx = cx + f * (hw * 0.36) - 1;
          rect(ctx, fx, SY(a), 2, 2, (Math.floor(a / 6) + f) % 3 === 0 ? '#d87a48' : '#a8502c');
        }
        rect(ctx, cx - hw, SY(a), 2, 2, '#ffe2ba');
        rect(ctx, cx + hw - 2, SY(a), 2, 2, '#8fe8d8');
        const row = Math.floor(a / 6);
        for (let c = 0; c < 4; c++) {
          const v = hash2(row * 13 + 3, c * 29 + 5);
          if (v < 0.3) {
            const wx = cx - hw + 4 + (hw * 2 - 8) * (c / 4);
            rect(ctx, wx, SY(a), Math.max(1, (hw * 2 - 8) / 4 - 1), 2, v < 0.12 ? '#ffe9a6' : '#8fe8d8');
          }
        }
      }
      const setYs = [400, 760, 1080, 1360];
      for (let i = 0; i < setYs.length; i++) {
        const la = setYs[i];
        if (!vis(la - 8, la + 10)) continue;
        let hw = 30;
        for (let b = 0; b < blocks.length; b++) if (la >= blocks[b][0] && la < blocks[b][1]) hw = blocks[b][2] / 2;
        rect(ctx, cx - hw, SY(la), hw * 2, 4, '#ffe2ba');
        rect(ctx, cx - hw + 3, SY(la) + 4, hw * 2 - 6, 2, '#c86a3a');
        rect(ctx, cx - hw - 6, SY(la) - 4, 6, 8, '#2e8a6a');
        rect(ctx, cx + hw, SY(la) - 4, 6, 8, '#2e8a6a');
        rect(ctx, cx - hw, SY(la), hw * 2, 1, '#fff6e6');
      }
      if (vis(1680, 1830)) {
        rect(ctx, cx - 20, SY(1700), 40, 4, '#ffd66a');
        rect(ctx, cx - 12, SY(1712), 24, 8, '#2a2a4a');
        rect(ctx, cx - 16, SY(1724), 32, 4, '#ffe2ba');
        rect(ctx, cx - 1, SY(1768), 2, 40, '#ffd66a');
        const bl = 0.5 + 0.5 * Math.sin(t * 3.1);
        disc(ctx, cx, SY(1772), Math.round(2 + bl * 3), bl > 0.4 ? '#ff5a5a' : '#8a2a2a');
      }
    }
    const wisps = [[30, 380, 3, 1.2], [300, 820, 4, 1.3], [60, 1300, 3, 1.2]];
    for (let i = 0; i < wisps.length; i++) {
      const c = wisps[i];
      if (c[1] < cam - 30 || c[1] > cam + VH + 30) continue;
      const sx = ((c[0] + t * c[2]) % (VW + 180)) - 90;
      ctx.globalAlpha = 0.35;
      drawCloud(ctx, sx, VH - (c[1] - cam), c[3], '#3a4a88', '#1e2a60');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- STAGE 6 — One World Trade Center ---------- */
  function backdropOneWtc(ctx, cam, t, dim) {
    bandedSky(ctx, ['#060a26', '#0b123e', '#111b58', '#192868', '#22377c', '#2e4a8c', '#48629c'], dim);
    drawStars(ctx, STARS.onewtc, t, 200);
    drawMoon(ctx, 82, 44, 14, '#f4f8ff', '#111b58', false);
    drawSkyline(ctx, SKYLINES.onewtc, cam, {
      p: 0.3, col: '#111a48', roofCol: '#1e2c6a', litChance: 0.5,
      winWarm: '#ffd98a', winCool: '#8fd8ff', t: t, beacon: true
    });
    // Hudson River shimmer
    const ry = VH + cam * 0.3;
    if (ry < VH + 40) {
      rect(ctx, 0, ry - 16, VW, 40, '#0a1a44');
      for (let i = 0; i < 34; i++) {
        const yy = ry - 14 + (i % 7) * 4;
        const xx = ((i * 41 + t * 9) % (VW + 50)) - 25;
        rect(ctx, xx, yy, 14 + (i % 4) * 4, 1, i % 3 === 0 ? '#ffd98a' : (i % 3 === 1 ? '#8fd8ff' : '#b8c8f0'));
      }
    }
    // Manhattan landmarks: bridge (left) + Empire State silhouette (right)
    const lb = VH + cam * 0.34;
    if (lb > -250 && lb < VH + 44) {
      rect(ctx, 8, lb - 34, 84, 3, '#2a3a72');
      for (let i = 0; i < 5; i++) rect(ctx, 16 + i * 16, lb - 32 + (i % 2) * 3, 2, 32, '#2a3a72');
      rect(ctx, 26, lb - 62, 4, 62, '#3a4c8a');
      rect(ctx, 68, lb - 62, 4, 62, '#3a4c8a');
      for (let i = 0; i < 4; i++) rect(ctx, 30 + i * 9, lb - 58, 2, 4, '#8fd8ff');
      const ex = 416;
      rect(ctx, ex - 14, lb - 92, 28, 92, '#16265a');
      rect(ctx, ex - 9, lb - 128, 18, 36, '#1c3068');
      rect(ctx, ex - 5, lb - 148, 10, 22, '#243a78');
      rect(ctx, ex - 1, lb - 172, 2, 26, '#a8b8e8');
      for (let r = 0; r < 10; r++) for (let c = 0; c < 4; c++) {
        if (hash2(r * 3 + c, 11) > 0.5) rect(ctx, ex - 11 + c * 6, lb - 86 + r * 8, 3, 3, c % 2 ? '#ffd98a' : '#8fd8ff');
      }
      rect(ctx, 40, lb - 26, 6, 26, '#1a4a5a');
      rect(ctx, 42, lb - 38, 3, 12, '#3aa890');
      disc(ctx, 43, lb - 40, 3, '#7fe8d0');
    }

    const SY = function (alt) { return VH - (alt - cam); };
    const cx = 240;
    const vis = function (y0, y1) { return !(y1 < cam - 26 || y0 > cam + VH + 26); };
    // octagonal tapered glass prism
    if (vis(0, 1900)) {
      const half = function (alt) {
        const u = Math.max(0, Math.min(1, alt / 1760));
        let hw = 104 * Math.pow(1 - u, 1.35) + 15;
        if (alt < 70) hw = 104 - (70 - alt) * 0.15;
        return hw;
      };
      const a0 = Math.max(0, Math.floor((cam - 22) / 2) * 2), a1 = Math.min(1760, cam + VH + 22);
      for (let a = a0; a <= a1; a += 2) {
        const hw = half(a);
        rect(ctx, cx - hw, SY(a), hw * 2, 2, '#16305e');
        rect(ctx, cx - hw, SY(a), hw * 0.52, 2, '#3a66a8');
        rect(ctx, cx + hw * 0.24, SY(a), hw * 0.76, 2, '#0d2148');
        rect(ctx, cx - hw, SY(a), Math.max(1, hw * 0.16), 2, '#9fd8ff');
        rect(ctx, cx + hw - Math.max(1, hw * 0.16), SY(a), Math.max(1, hw * 0.16), 2, '#5a8cc8');
        const row = Math.floor(a / 5);
        for (let c = 0; c < 5; c++) {
          const v = hash2(row * 19 + 7, c * 31 + 3);
          if (v < 0.26) {
            const wx = cx - hw * 0.72 + (hw * 1.44) * (c / 5);
            rect(ctx, wx, SY(a), Math.max(1, (hw * 1.44) / 5 - 1), 2, v < 0.1 ? '#ffe9a6' : '#9fdcff');
          }
        }
        if ((a >> 1) % 12 === 0) rect(ctx, cx - hw, SY(a), hw * 2, 1, '#4a7ab8');
      }
      if (vis(0, 120)) {
        for (let a = 0; a <= 70; a += 2) {
          const w = 176 - a * 0.55;
          rect(ctx, cx - w / 2, SY(a), w, 2, '#16264e');
          rect(ctx, cx + w * 0.2, SY(a), w * 0.3, 2, '#0e1a3a');
        }
        for (let i = -5; i <= 5; i++) rect(ctx, cx + i * 13 - 3, SY(26), 6, 10, i % 2 ? '#ffe9a6' : '#8fe0ff');
      }
      if (vis(1340, 1380)) {
        rect(ctx, cx - half(1362) - 6, SY(1362), (half(1362) + 6) * 2, 4, '#d8f2ff');
        rect(ctx, cx - half(1362) - 3, SY(1366), (half(1362) + 3) * 2, 2, '#3f78c0');
        rect(ctx, cx - half(1362) - 8, SY(1362), 4, 4, '#ffd66a');
        rect(ctx, cx + half(1362) + 4, SY(1362), 4, 4, '#ffd66a');
      }
      if (vis(1740, 1935)) {
        rect(ctx, cx - half(1760) - 3, SY(1764), (half(1760) + 3) * 2, 4, '#d8f2ff');
        rect(ctx, cx - 5, SY(1790), 10, 26, '#c8d8f0');
        for (let a = 1790; a <= 1906; a += 2) {
          const w = 4 - (a - 1790) / 116 * 2.6;
          rect(ctx, cx - w / 2, SY(a), Math.max(1, w), 2, a % 14 < 7 ? '#e8f0fc' : '#a8c8e8');
        }
        const bl = 0.5 + 0.5 * Math.sin(t * 3.0);
        disc(ctx, cx, SY(1912), Math.round(2 + bl * 3), bl > 0.4 ? '#ff5a5a' : '#8a2a2a');
      }
    }
    const wisps = [[20, 560, 8, 1.2], [310, 900, 9, 1.3], [70, 1420, 8, 1.2], [260, 1680, 9, 1.1]];
    for (let i = 0; i < wisps.length; i++) {
      const c = wisps[i];
      if (c[1] < cam - 30 || c[1] > cam + VH + 30) continue;
      const sx = ((c[0] + t * c[2]) % (VW + 180)) - 90;
      ctx.globalAlpha = 0.34;
      drawCloud(ctx, sx, VH - (c[1] - cam), c[3], '#8fb0e8', '#3a5890');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- STAGE 8 — Ping An Finance Centre ---------- */
  function backdropPingan(ctx, cam, t, dim) {
    bandedSky(ctx, ['#060a26', '#0a103c', '#101a54', '#172666', '#1f367c', '#2c4a8e', '#43629c'], dim);
    drawStars(ctx, STARS.pingan, t, 200);
    drawMoon(ctx, 392, 42, 14, '#f2f6ff', '#101a54', false);
    drawSkyline(ctx, SKYLINES.pingan, cam, {
      p: 0.3, col: '#0f1a4a', roofCol: '#1c2c68', litChance: 0.5,
      winWarm: '#ffd98a', winCool: '#7fe0ff', t: t, neon: true, beacon: true
    });
    const ry = VH + cam * 0.3;
    if (ry < VH + 40) {
      rect(ctx, 0, ry - 14, VW, 38, '#0a1a46');
      for (let i = 0; i < 26; i++) {
        const yy = ry - 12 + (i % 6) * 4;
        const xx = ((i * 49 + t * 9) % (VW + 40)) - 20;
        rect(ctx, xx, yy, 12 + (i % 3) * 5, 1, i % 3 === 0 ? '#7fe0ff' : (i % 3 === 1 ? '#ffd98a' : '#8affd0'));
      }
    }
    // Shenzhen landmarks (left Diwang-like spire, right KK100-like tower)
    const lb = VH + cam * 0.34;
    if (lb > -230 && lb < VH + 44) {
      const dx = 62;
      rect(ctx, dx - 11, lb - 118, 22, 118, '#12285c');
      rect(ctx, dx - 11, lb - 118, 8, 118, '#1c3a78');
      disc(ctx, dx, lb - 124, 8, '#2a4a8a');
      rect(ctx, dx - 1, lb - 162, 2, 34, '#8fa8e0');
      rect(ctx, dx - 5, lb - 44, 10, 3, '#ffd66a');
      const kx = 414;
      rect(ctx, kx - 13, lb - 140, 26, 140, '#132b60');
      rect(ctx, kx - 13, lb - 140, 9, 140, '#1e427e');
      rect(ctx, kx - 2, lb - 164, 4, 26, '#3a5a98');
      for (let r = 0; r < 14; r++) {
        for (let c = 0; c < 3; c++) if (hash2(r * 7 + c, 17) > 0.48) rect(ctx, kx - 10 + c * 8, lb - 132 + r * 9, 4, 3, c === 1 ? '#ffd98a' : '#7fe0ff');
      }
    }

    const SY = function (alt) { return VH - (alt - cam); };
    const cx = 240;
    const vis = function (y0, y1) { return !(y1 < cam - 26 || y0 > cam + VH + 26); };
    // 8 stainless mega columns running the full height + V-shaped pyramid crown
    if (vis(0, 2050)) {
      const half = function (alt) {
        const u = Math.max(0, Math.min(1, alt / 1800));
        return 88 - 24 * Math.pow(u, 1.15);
      };
      const a0 = Math.max(0, Math.floor((cam - 22) / 2) * 2), a1 = Math.min(1800, cam + VH + 22);
      for (let a = a0; a <= a1; a += 2) {
        const hw = half(a);
        rect(ctx, cx - hw, SY(a), hw * 2, 2, '#13284f');
        rect(ctx, cx + hw * 0.3, SY(a), hw * 0.7, 2, '#0c1c3c');
        for (let k = 0; k < 4; k++) {
          const fx = cx - hw + hw * 2 * (0.06 + 0.88 * (k / 3)) - 2;
          rect(ctx, fx, SY(a), 4, 2, (Math.floor(a / 8) + k) % 2 === 0 ? '#e8f0fc' : '#b8c8e4');
          rect(ctx, fx, SY(a), 1, 2, '#ffffff');
        }
        rect(ctx, cx - hw, SY(a), 2, 2, '#d8e4f8');
        rect(ctx, cx + hw - 2, SY(a), 2, 2, '#9fb4d8');
        const row = Math.floor(a / 5);
        for (let c = 0; c < 6; c++) {
          const v = hash2(row * 23 + 9, c * 17 + 1);
          if (v < 0.24) {
            const wx = cx - hw + 6 + (hw * 2 - 12) * (c / 6);
            rect(ctx, wx, SY(a), Math.max(1, (hw * 2 - 12) / 6 - 2), 2, v < 0.09 ? '#ffe9a6' : '#7fd0f8');
          }
        }
      }
      if (vis(1770, 1875)) {
        for (let i = 0; i < 40; i++) {
          const yy = 1800 + i * 1.2;
          const hw = 64 - i * 1.5;
          rect(ctx, cx - hw, SY(yy), hw * 2, 2, i % 4 < 2 ? '#c8d8f0' : '#9fb4d8');
          rect(ctx, cx - hw * 0.5, SY(yy), hw, 2, '#e8f0fc');
        }
        for (let i = 0; i < 24; i++) {
          const hw = i * 1.3;
          rect(ctx, cx - hw, SY(1802 + i * 1.1), hw * 2, 2, '#13284f');
        }
        rect(ctx, cx - 1, SY(1872), 2, 22, '#ffd66a');
        const bl = 0.5 + 0.5 * Math.sin(t * 3.2);
        disc(ctx, cx, SY(1876), Math.round(2 + bl * 3), bl > 0.4 ? '#ff5a5a' : '#8a2a2a');
      }
    }
    const wisps = [[20, 500, 5, 1.2], [310, 950, 6, 1.3], [60, 1450, 5, 1.2], [280, 1720, 6, 1.1]];
    for (let i = 0; i < wisps.length; i++) {
      const c = wisps[i];
      if (c[1] < cam - 30 || c[1] > cam + VH + 30) continue;
      const sx = ((c[0] + t * c[2]) % (VW + 180)) - 90;
      ctx.globalAlpha = 0.3;
      drawCloud(ctx, sx, VH - (c[1] - cam), c[3], '#7f9ed8', '#344c84');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- STAGE 11 — Merdeka 118 ---------- */
  function backdropMerdeka(ctx, cam, t, dim) {
    bandedSky(ctx, ['#0a0a2c', '#101040', '#181a58', '#20276e', '#293682', '#3a468e', '#5a5290'], dim);
    drawStars(ctx, STARS.merdeka, t, 200);
    drawMoon(ctx, 398, 40, 14, '#fff2cc', '#181a58', true);
    drawSkyline(ctx, SKYLINES.merdeka, cam, {
      p: 0.3, col: '#131a4c', roofCol: '#22306a', litChance: 0.47,
      winWarm: '#ffd98a', winCool: '#9fffe8', t: t, neon: true, beacon: true
    });
    const ry = VH + cam * 0.3;
    if (ry < VH + 40) {
      rect(ctx, 0, ry - 12, VW, 34, '#0e1a4a');
      for (let i = 0; i < 22; i++) {
        const yy = ry - 10 + (i % 5) * 4;
        const xx = ((i * 51 + t * 7) % (VW + 40)) - 20;
        rect(ctx, xx, yy, 12 + (i % 3) * 5, 1, i % 3 === 0 ? '#9fffe8' : (i % 3 === 1 ? '#ffd98a' : '#ff9ac8'));
      }
    }
    // Kuala Lumpur landmarks: Petronas twin towers (left) + KL Tower (right)
    const lb = VH + cam * 0.34;
    if (lb > -260 && lb < VH + 44) {
      for (let s = 0; s < 2; s++) {
        const tx = 48 + s * 30;
        rect(ctx, tx - 8, lb - 120, 16, 120, '#16305e');
        rect(ctx, tx - 8, lb - 120, 5, 120, '#254a82');
        for (let i = 0; i < 14; i += 2) {
          const w = Math.max(2, 8 - i * 0.5);
          rect(ctx, tx - w / 2, lb - 122 - i - 2, w, 2, '#d8e8ff');
        }
        rect(ctx, tx - 1, lb - 156, 2, 26, '#c8d8f0');
        if (s === 0) rect(ctx, tx + 8, lb - 58, 30, 3, '#8fb8e8');
        for (let r = 0; r < 12; r++) if (hash2(r + s * 5, 3) > 0.45) rect(ctx, tx - 5, lb - 112 + r * 9, 3, 3, r % 2 ? '#ffd98a' : '#9fffe8');
      }
      const kx = 428;
      rect(ctx, kx - 6, lb - 82, 12, 82, '#1c3a6a');
      rect(ctx, kx - 3, lb - 110, 6, 30, '#2a4e86');
      disc(ctx, kx, lb - 116, 12, '#ffd98a');
      disc(ctx, kx - 3, lb - 119, 6, '#fff2b8');
      rect(ctx, kx - 1, lb - 144, 2, 22, '#c8d8f0');
      disc(ctx, kx, lb - 146, 2, Math.floor(t * 2) % 2 ? '#ff5a6a' : '#8a2a3a');
    }

    const SY = function (alt) { return VH - (alt - cam); };
    const cx = 240;
    const vis = function (y0, y1) { return !(y1 < cam - 26 || y0 > cam + VH + 26); };
    // asymmetric diamond-faceted prism + super-tall pointed spire (up to ~2340)
    if (vis(0, 2370)) {
      const half = function (alt) {
        const u = Math.max(0, Math.min(1, alt / 2020));
        return 86 * Math.pow(1 - u, 1.28) + 10;
      };
      const a0 = Math.max(0, Math.floor((cam - 22) / 2) * 2), a1 = Math.min(2020, cam + VH + 22);
      for (let a = a0; a <= a1; a += 2) {
        const hw = half(a);
        rect(ctx, cx - hw, SY(a), hw * 2, 2, '#13294e');
        const sh = Math.floor(a / 5);
        for (let c = 0; c < 6; c++) {
          const x0 = cx - hw + (hw * 2) * (c / 6);
          const facetW = (hw * 2) / 6;
          const tone = ((c + sh) % 3 === 0) ? '#2a4e82' : (((c + sh) % 3 === 1) ? '#1a3666' : '#0e2148');
          const slant = ((a / 46 + c * 0.5) % 1) * facetW;
          rect(ctx, x0, SY(a), Math.max(1, facetW - 1), 2, tone);
          rect(ctx, x0 + slant, SY(a), 2, 2, '#7fe0e8');
        }
        rect(ctx, cx - hw, SY(a), Math.max(1, hw * 0.12), 2, '#c8f4f8');
        rect(ctx, cx + hw - Math.max(1, hw * 0.1), SY(a), Math.max(1, hw * 0.1), 2, '#3a7a9a');
        const row = Math.floor(a / 6);
        for (let c = 0; c < 5; c++) {
          const v = hash2(row * 17 + 11, c * 23 + 5);
          if (v < 0.25) {
            const wx = cx - hw * 0.7 + hw * 1.4 * (c / 5);
            rect(ctx, wx, SY(a), Math.max(1, hw * 1.4 / 5 - 1), 2, v < 0.1 ? '#fff2b8' : '#9fffe8');
          }
        }
        if ((a >> 1) % 14 === 0) rect(ctx, cx - hw, SY(a), hw * 2, 1, '#4a8aa8');
      }
      if (vis(0, 110)) {
        for (let a = 0; a <= 60; a += 2) {
          const w = 190 - a * 0.9;
          rect(ctx, cx - w / 2, SY(a), w, 2, '#152a50');
          rect(ctx, cx + w * 0.22, SY(a), w * 0.3, 2, '#0c1a3a');
        }
        for (let i = -6; i <= 6; i++) rect(ctx, cx + i * 13 - 3, SY(24), 6, 10, i % 2 ? '#9fffe8' : '#ffd98a');
      }
      if (vis(2000, 2370)) {
        rect(ctx, cx - 14, SY(2024), 28, 4, '#ffd66a');
        rect(ctx, cx - 9, SY(2036), 18, 12, '#1a3666');
        rect(ctx, cx - 6, SY(2048), 12, 6, '#c8f4f8');
        for (let a = 2048; a <= 2332; a += 2) {
          const w = 5.5 - (a - 2048) / 284 * 4.2;
          rect(ctx, cx - w / 2, SY(a), Math.max(1, w), 2, a % 16 < 8 ? '#e8f8ff' : '#9fc8e0');
          px(ctx, cx - w / 2 - 1, SY(a), '#7fe0e8');
          px(ctx, cx + w / 2 + 1, SY(a), '#7fe0e8');
        }
        const bl = 0.5 + 0.5 * Math.sin(t * 3.4);
        disc(ctx, cx, SY(2338), Math.round(2 + bl * 3), bl > 0.4 ? '#ff5a6a' : '#8a2a3a');
        if (bl > 0.6) { rect(ctx, cx - 8, SY(2338), 2, 2, '#ffffff'); rect(ctx, cx + 8, SY(2334), 2, 2, '#ffffff'); }
      }
    }
    const wisps = [[20, 520, 4, 1.2], [300, 1050, 5, 1.3], [70, 1500, 4, 1.2], [280, 1850, 5, 1.1]];
    for (let i = 0; i < wisps.length; i++) {
      const c = wisps[i];
      if (c[1] < cam - 30 || c[1] > cam + VH + 30) continue;
      const sx = ((c[0] + t * c[2]) % (VW + 180)) - 90;
      ctx.globalAlpha = 0.3;
      drawCloud(ctx, sx, VH - (c[1] - cam), c[3], '#6f5fa8', '#3a2f70');
      ctx.globalAlpha = 1;
    }
    for (let i = 0; i < 14; i++) {
      const fx = (i * 37 + 13) % VW;
      const fy = ((i * 71 + 30) % 260) + Math.round(Math.sin(t * 1.4 + i) * 4);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.2 + i * 1.7));
      ctx.globalAlpha = tw * 0.8;
      px(ctx, fx, fy, i % 2 ? '#9fffe8' : '#ffe9a6');
      ctx.globalAlpha = 1;
    }
  }

  function drawBackdrop(ctx, stage, camBottom, t) {
    const prog = stage.heightPx ? Math.max(0, Math.min(1, camBottom / stage.heightPx)) : 0;
    const dim = Math.max(0, (prog - 0.22) / 0.78);
    if (stage.id === 'namsan') backdropNamsan(ctx, camBottom, t, dim);
    else if (stage.id === 'eiffel') backdropEiffel(ctx, camBottom, t, dim);
    else if (stage.id === 'tokyo') backdropTokyo(ctx, camBottom, t, dim);
    else if (stage.id === 'guangzhou') backdropGuangzhou(ctx, camBottom, t, dim);
    else if (stage.id === 'onewtc') backdropOneWtc(ctx, camBottom, t, dim);
    else if (stage.id === 'lotte') backdropLotte(ctx, camBottom, t, dim);
    else if (stage.id === 'pingan') backdropPingan(ctx, camBottom, t, dim);
    else if (stage.id === 'taipei') backdropTaipei(ctx, camBottom, t, dim);
    else if (stage.id === 'makkah') backdropMakkah(ctx, camBottom, t, dim);
    else if (stage.id === 'shanghai') backdropShanghai(ctx, camBottom, t, dim);
    else if (stage.id === 'merdeka') backdropMerdeka(ctx, camBottom, t, dim);
    else if (stage.id === 'burj') backdropBurj(ctx, camBottom, t, dim);
    else if (stage.custom) backdropCustomStage(ctx, stage, camBottom, t, dim);
    else bandedSky(ctx, ['#0b1030', '#14205a', '#1e3480', '#2a4aa0'], dim);
  }

  /* =========================================================
     TITLE SCENE (480x270 animated)
     ========================================================= */
  function drawTitleScene(ctx, t) {
    bandedSky(ctx, ['#060a24', '#0a1238', '#0f1c50', '#16286a', '#1f3884', '#2c4a98', '#3c5ca8']);
    const stars = STARS.burj;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const b = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
      if (b < 0.3) continue;
      ctx.globalAlpha = 0.4 + b * 0.6;
      ctx.fillStyle = s.col;
      ctx.fillRect((s.x + 240) % VW, s.y, 1, 1);
      if (s.big) { ctx.fillRect((s.x + 240) % VW - 1, s.y, 3, 1); ctx.fillRect((s.x + 240) % VW, s.y - 1, 1, 3); }
    }
    ctx.globalAlpha = 1;
    drawMoon(ctx, 392, 44, 18, '#fff4cc', '#0f1c50', false);
    // drifting clouds
    for (let i = 0; i < 4; i++) {
      const c = [[0, 190, 5, 1.4], [180, 150, 3, 1.1], [300, 220, 4, 1.3], [60, 120, 2.4, 1.0]][i];
      const sx = ((c[0] + t * c[2]) % (VW + 160)) - 80;
      drawCloud(ctx, sx, c[1], c[3], '#27407e', '#162a5c');
    }
    const gy = 246;
    rect(ctx, 0, gy, VW, VH - gy, '#0a1434');
    for (let i = 0; i < 20; i++) {
      const bx = i * 26 - 4, bh = 10 + ((i * 37) % 22);
      rect(ctx, bx, gy - bh, 20, bh, '#101c48');
      for (let r = 0; r < Math.floor(bh / 6); r++) {
        for (let c = 0; c < 3; c++) {
          if (hash2(i * 7 + r, c * 5) > 0.55) rect(ctx, bx + 2 + c * 6, gy - bh + 3 + r * 6, 3, 3, (hash2(i + r, c) > 0.4) ? '#ffd98a' : '#7fd8ff');
        }
      }
    }
    // twelve towers silhouette showcase — in real height order
    const showcase = [
      ['namsan', 30, 66], ['eiffel', 68, 80], ['tokyo', 106, 86], ['taipei', 144, 100],
      ['guangzhou', 182, 108], ['onewtc', 220, 114], ['lotte', 258, 122], ['pingan', 296, 130],
      ['makkah', 334, 134], ['shanghai', 372, 144], ['merdeka', 410, 156], ['burj', 448, 180]
    ];
    for (let i = 0; i < showcase.length; i++) {
      drawMiniTower(ctx, showcase[i][0], showcase[i][1], gy, showcase[i][2], t);
    }
    // ground mist
    rect(ctx, 0, gy - 2, VW, 3, '#16285c');
    // shooting star
    const ph = (t * 0.12) % 1;
    if (ph < 0.25) {
      const u = ph / 0.25;
      const sx = 60 + u * 200, sy = 20 + u * 70;
      for (let k = 0; k < 14; k++) px(ctx, sx - k * 2, sy - k, k < 6 ? '#ffffff' : '#8fb8ff');
    }
  }

  /* mini stylised tower for title & stage cards. (x, baseY) = bottom centre */
  function drawMiniTower(ctx, id, x, baseY, h, t) {
    const cx = Math.round(x);
    if (id === 'namsan') {
      const w = Math.max(8, Math.round(h * 0.13));
      rect(ctx, cx - w * 1.6, baseY - h * 0.1, w * 3.2, h * 0.1, '#d9d4c8');
      for (let i = 0; i < h * 0.62; i += 2) {
        const ww = w * (1.5 - i / (h * 0.62) * 0.5);
        rect(ctx, cx - ww / 2, baseY - h * 0.1 - i, ww, 2, i % 14 === 0 ? '#a8a49a' : '#e8e4da');
      }
      const dy = baseY - h * 0.72;
      rect(ctx, cx - w * 2.2, dy, w * 4.4, h * 0.08, '#ece8de');
      rect(ctx, cx - w * 1.7, dy + 3, w * 3.4, 3, (Math.floor(t * 2) % 2) ? '#ffe9a6' : '#6fd0f0');
      rect(ctx, cx - 1, dy - h * 0.2, 3, h * 0.2, '#e04838');
      rect(ctx, cx - 1, dy - h * 0.14, 3, h * 0.05, '#e8e4dc');
      rect(ctx, cx - 1, dy - h * 0.27, 3, 4, ((Math.sin(t * 3) + 1) / 2 > 0.4) ? '#ff5a4a' : '#8a2a22');
    } else if (id === 'eiffel') {
      for (let i = 0; i < h * 0.9; i += 2) {
        const u = 1 - i / (h * 0.9);
        const ww = 2 + h * 0.135 * Math.pow(u, 1.8);
        const gap = (i < h * 0.14) ? (h * 0.14 - i) / (h * 0.14) * (ww - 3) : 0;
        const col = i % 10 < 2 ? '#ffd66a' : (i % 10 < 6 ? '#c98a2a' : '#8a5a1a');
        if (gap > 1) {
          rect(ctx, cx - ww, baseY - i - 2, ww - gap, 2, col);
          rect(ctx, cx + gap, baseY - i - 2, ww - gap, 2, col);
        } else rect(ctx, cx - ww, baseY - i - 2, ww * 2, 2, col);
      }
      rect(ctx, cx - h * 0.12, baseY - h * 0.2, h * 0.24, 3, '#ffe08a');
      rect(ctx, cx - h * 0.085, baseY - h * 0.38, h * 0.17, 3, '#ffe08a');
      rect(ctx, cx - 1, baseY - h * 1.02, 2, h * 0.14, '#e8c060');
      rect(ctx, cx - 1, baseY - h * 1.05, 2, 3, ((Math.sin(t * 3) + 1) / 2 > 0.4) ? '#fff2b8' : '#c89a3a');
    } else if (id === 'tokyo') {
      for (let i = 0; i < h * 0.88; i += 2) {
        const u = 1 - i / (h * 0.88);
        const ww = 2 + h * 0.14 * Math.pow(u, 1.55);
        const band = Math.floor(i / 18) % 2 === 0;
        const col = band ? '#ff5a2a' : '#f2ede2';
        const gap = (i < h * 0.1) ? (h * 0.1 - i) / (h * 0.1) * (ww - 3) : 0;
        if (gap > 1) {
          rect(ctx, cx - ww, baseY - i - 2, ww - gap, 2, col);
          rect(ctx, cx + gap, baseY - i - 2, ww - gap, 2, col);
        } else rect(ctx, cx - ww, baseY - i - 2, ww * 2, 2, col);
      }
      rect(ctx, cx - h * 0.1, baseY - h * 0.46, h * 0.2, 4, '#2a3a7a');
      rect(ctx, cx - h * 0.06, baseY - h * 0.47, h * 0.12, 2, '#ffe9a6');
      rect(ctx, cx - 1, baseY - h * 1.02, 2, h * 0.15, '#ff5a2a');
      rect(ctx, cx - 1, baseY - h * 1.05, 2, 3, ((Math.sin(t * 3.6) + 1) / 2 > 0.4) ? '#ff5a4a' : '#a02a22');
    } else if (id === 'lotte') {
      for (let i = 0; i < h * 0.86; i += 2) {
        const u = 1 - i / (h * 0.86);
        const ww = 3 + h * 0.13 * Math.pow(u, 1.35);
        rect(ctx, cx - ww, baseY - i - 2, ww * 2, 2, '#16305e');
        if (i % 6 === 0) {
          for (let c = 0; c < 4; c++) {
            const v = hash2(i * 3 + c, c * 11 + 5);
            if (v < 0.42) rect(ctx, cx - ww + 2 + c * (ww * 2 - 4) / 4, baseY - i - 2, Math.max(1, (ww * 2 - 4) / 4 - 1), 2, v < 0.2 ? '#ffd98a' : (v < 0.3 ? '#8fd8ff' : '#234a86'));
          }
        }
        px(ctx, cx - ww, baseY - i - 2, '#3f78c0');
        px(ctx, cx + ww - 1, baseY - i - 2, '#3f78c0');
      }
      rect(ctx, cx - 10, baseY - h * 0.88, 20, 4, '#ffe6a0');
      rect(ctx, cx - 1, baseY - h * 1.01, 2, h * 0.13, '#ffd66a');
      rect(ctx, cx - 1, baseY - h * 1.04, 2, 3, ((Math.sin(t * 3) + 1) / 2 > 0.4) ? '#ff5a4a' : '#a02a22');
    } else if (id === 'taipei') {
      // 8 flared jade bamboo segments + gold spire
      const bodyH = h * 0.8;
      rect(ctx, cx - h * 0.12, baseY - h * 0.07, h * 0.24, h * 0.07, '#1d4456');
      for (let i = 0; i < bodyH; i += 2) {
        const u = i / bodyH, seg = Math.min(7, Math.floor(u * 8)), su = u * 8 - seg;
        const ww = (3 + h * 0.072 * Math.pow(1 - u * 0.22, 1)) * (0.64 + 0.36 * su);
        rect(ctx, cx - ww, baseY - h * 0.07 - i - 2, ww * 2, 2, '#1a5266');
        rect(ctx, cx + ww * 0.2, baseY - h * 0.07 - i - 2, ww * 0.8, 2, '#0e3448');
        px(ctx, cx - ww, baseY - h * 0.07 - i - 2, '#ffd66a');
        px(ctx, cx + ww - 1, baseY - h * 0.07 - i - 2, '#ffd66a');
        if (i % 10 === 0 && hash2(i + 3, 7) > 0.35) rect(ctx, cx - ww * 0.3, baseY - h * 0.07 - i - 2, 3, 2, '#7fe6d0');
      }
      for (let si = 1; si <= 7; si++) {
        const yy = baseY - h * 0.07 - (si / 8) * bodyH;
        const rh = (3 + h * 0.072) + 2;
        rect(ctx, cx - rh, yy - 2, rh * 2, 3, '#ffd66a');
        rect(ctx, cx - rh, yy + 1, rh * 2, 1, '#16786c');
      }
      rect(ctx, cx - h * 0.07, baseY - h * 0.87, h * 0.14, 3, '#ffd66a');
      rect(ctx, cx - 1, baseY - h * 1.02, 2, h * 0.16, '#ffd66a');
      rect(ctx, cx - 1, baseY - h * 1.05, 2, 3, ((Math.sin(t * 3.4) + 1) / 2 > 0.4) ? '#ff5a4a' : '#8a2a22');
    } else if (id === 'makkah') {
      // limestone clock tower with giant face + golden crescent
      rect(ctx, cx - h * 0.12, baseY - h * 0.09, h * 0.24, h * 0.09, '#c8ac84');
      rect(ctx, cx - h * 0.08, baseY - h * 0.12, h * 0.16, 3, '#ffd66a');
      for (let i = 0; i < h * 0.6; i += 2) {
        const u = i / (h * 0.6);
        const ww = 3 + h * 0.065 * (1 - u * 0.22);
        rect(ctx, cx - ww, baseY - h * 0.12 - i - 2, ww * 2, 2, '#d8c4a0');
        rect(ctx, cx + ww * 0.3, baseY - h * 0.12 - i - 2, ww * 0.7, 2, '#b09470');
        if (i % 12 === 8) {
          rect(ctx, cx - ww, baseY - h * 0.12 - i - 2, ww * 2, 2, '#16806a');
          px(ctx, cx - ww, baseY - h * 0.12 - i - 2, '#ffd66a');
          px(ctx, cx + ww - 1, baseY - h * 0.12 - i - 2, '#ffd66a');
        }
        if (i % 10 === 4) rect(ctx, cx - 1, baseY - h * 0.12 - i - 2, 2, 3, '#ffe9a6');
      }
      const cy = baseY - h * 0.8;
      rect(ctx, cx - h * 0.085, cy - h * 0.085, h * 0.17, h * 0.17, '#e2d0b0');
      rect(ctx, cx - h * 0.085, cy - h * 0.085, h * 0.03, h * 0.17, '#ffd66a');
      rect(ctx, cx + h * 0.055, cy - h * 0.085, h * 0.03, h * 0.17, '#ffd66a');
      disc(ctx, cx, cy, Math.max(3, h * 0.068), '#ffd66a');
      disc(ctx, cx, cy, Math.max(2, h * 0.055), '#16806a');
      disc(ctx, cx, cy, Math.max(2, h * 0.044), '#fff6dc');
      rect(ctx, cx - 1, cy - Math.max(2, h * 0.038), 2, Math.max(3, h * 0.038), '#3a2410');
      rect(ctx, cx, cy - 1, Math.max(2, h * 0.032), 2, '#3a2410');
      rect(ctx, cx - 1, baseY - h * 0.95, 2, h * 0.1, '#ffd66a');
      disc(ctx, cx, baseY - h * 0.97, 3, '#ffd66a');
      disc(ctx, cx + 2, baseY - h * 0.975, 2, '#3a1848');
    } else if (id === 'shanghai') {
      // twisting blue-glass supertall with spiral cyan ribbon
      for (let i = 0; i < h * 0.89; i += 2) {
        const u = i / (h * 0.89);
        const ww = 2 + h * 0.1 * Math.pow(1 - u, 1.25);
        rect(ctx, cx - ww, baseY - i - 2, ww * 2, 2, '#12305e');
        rect(ctx, cx + ww * 0.25, baseY - i - 2, ww * 0.75, 2, '#0b1e44');
        px(ctx, cx - ww, baseY - i - 2, '#5fd8ff');
        px(ctx, cx + ww - 1, baseY - i - 2, '#3fa8e0');
        const tx = cx - ww + ww * 2 * ((i * 0.007 + 0.2) % 1);
        rect(ctx, tx, baseY - i - 2, 2, 2, '#8fe8ff');
        if (i % 8 === 0) {
          for (let c = 0; c < 3; c++) {
            const v = hash2(i + c, 9);
            if (v < 0.48) rect(ctx, cx - ww + 2 + c * (ww * 2 - 4) / 3, baseY - i - 2, Math.max(1, (ww * 2 - 4) / 3 - 1), 2, v < 0.22 ? '#ffd98a' : '#8fe8ff');
          }
        }
      }
      rect(ctx, cx - 9, baseY - h * 0.905, 18, 4, '#8fe8ff');
      rect(ctx, cx - 1, baseY - h * 1.02, 2, h * 0.12, '#ffd66a');
      rect(ctx, cx - 1, baseY - h * 1.04, 2, 3, ((Math.sin(t * 3.2) + 1) / 2 > 0.4) ? '#ff5ab8' : '#7a2a6a');
    } else if (id === 'burj') {
      // stepped glass spire reaching for the stars
      const tHalf = function (u) {
        if (u < 0.07) return 16;
        if (u < 0.18) return 13;
        if (u < 0.29) return 10.5;
        if (u < 0.40) return 8.5;
        if (u < 0.50) return 6.8;
        if (u < 0.60) return 5.4;
        if (u < 0.69) return 4.2;
        if (u < 0.77) return 3.3;
        if (u < 0.84) return 2.5;
        if (u < 0.90) return 1.8;
        return 1;
      };
      for (let i = 0; i < h * 0.93; i += 2) {
        const u = i / h;
        const ww = tHalf(u) * (h / 200) + 1.2;
        rect(ctx, cx - ww, baseY - i - 2, ww * 2, 2, '#18305a');
        rect(ctx, cx + ww * 0.25, baseY - i - 2, ww * 0.75, 2, '#0e2044');
        px(ctx, cx - ww, baseY - i - 2, '#9fdcff');
        px(ctx, cx + ww - 1, baseY - i - 2, '#7ab8e8');
        if (i % 8 === 0 && hash2(i, 4) > 0.42) rect(ctx, cx - ww * 0.4, baseY - i - 2, 2, 2, hash2(i, 9) > 0.5 ? '#ffe9a6' : '#8fdcff');
      }
      const led = [0.13, 0.25, 0.37, 0.49, 0.60, 0.70, 0.79, 0.87];
      for (let i = 0; i < led.length; i++) {
        const yy = baseY - h * led[i];
        const lw = (3 + h * 0.045 * (1 - led[i])) + 2;
        rect(ctx, cx - lw, yy - 2, lw * 2, 2, '#d8f2ff');
        px(ctx, cx - lw - 2, yy - 2, '#ffd66a');
        px(ctx, cx + lw + 1, yy - 2, '#ffd66a');
      }
      rect(ctx, cx - 1, baseY - h * 1.01, 2, h * 0.11, '#dfe8f6');
      rect(ctx, cx - 1, baseY - h * 1.04, 2, 3, ((Math.sin(t * 3) + 1) / 2 > 0.4) ? '#ff5a4a' : '#8a2a22');
    } else if (id === 'guangzhou') {
      // terraced setback supertall (terracotta fins + jade glass)
      const segs = [[0.0, 0.28, 1.0], [0.28, 0.5, 0.8], [0.5, 0.72, 0.62], [0.72, 0.92, 0.44]];
      for (let si = 0; si < segs.length; si++) {
        const y0 = segs[si][0] * h * 0.9, y1 = segs[si][1] * h * 0.9;
        const ww = Math.max(2, h * 0.075 * segs[si][2]);
        rect(ctx, cx - ww, baseY - y1, ww * 2, y1 - y0, '#b8582e');
        rect(ctx, cx - ww, baseY - y1, ww * 0.7, y1 - y0, '#e07a48');
        rect(ctx, cx + ww * 0.45, baseY - y1, ww * 0.55, y1 - y0, '#8a3a1e');
        for (let i = 4; i < y1 - y0; i += 8) {
          const v = hash2(Math.round(i + si * 31), 5);
          if (v < 0.5) rect(ctx, cx - ww * 0.55, baseY - y1 + i, ww * 1.1, 2, v < 0.22 ? '#ffd98a' : '#8fe8d8');
        }
        rect(ctx, cx - ww - 2, baseY - y1 - 2, ww * 2 + 4, 2, '#ffe2ba');
      }
      rect(ctx, cx - 1, baseY - h * 0.99, 2, h * 0.1, '#ffd66a');
      rect(ctx, cx - 1, baseY - h * 1.04, 2, 3, ((Math.sin(t * 3) + 1) / 2 > 0.4) ? '#ff5a5a' : '#8a2a22');
    } else if (id === 'onewtc') {
      // octagonal tapered glass prism + antenna spire
      for (let i = 0; i < h * 0.8; i += 2) {
        const u = i / (h * 0.8);
        const ww = 2.5 + h * 0.085 * Math.pow(1 - u, 1.35);
        rect(ctx, cx - ww, baseY - i - 2, ww * 2, 2, '#1a3560');
        rect(ctx, cx - ww, baseY - i - 2, ww * 0.9, 2, '#3f6eaa');
        rect(ctx, cx + ww * 0.3, baseY - i - 2, ww * 0.7, 2, '#0e2144');
        px(ctx, cx - ww, baseY - i - 2, '#bfe6ff');
        px(ctx, cx + ww - 1, baseY - i - 2, '#5f92cc');
        if (i % 8 === 0) rect(ctx, cx - 1, baseY - i - 2, 2, 2, '#9fdcff');
        if (i % 10 === 0 && hash2(i + 7, 3) > 0.45) rect(ctx, cx - ww * 0.3, baseY - i - 2, 3, 2, hash2(i, 9) > 0.5 ? '#ffd98a' : '#8fd8ff');
      }
      rect(ctx, cx - h * 0.1, baseY - h * 0.83, h * 0.2, 3, '#d8f2ff');
      rect(ctx, cx - 2, baseY - h * 0.95, 4, h * 0.12, '#c8d8f0');
      rect(ctx, cx - 1, baseY - h * 1.04, 2, h * 0.1, '#a8c8e8');
      rect(ctx, cx - 1, baseY - h * 1.06, 2, 3, ((Math.sin(t * 3) + 1) / 2 > 0.4) ? '#ff5a4a' : '#8a2a22');
    } else if (id === 'pingan') {
      // stainless mega-column shaft with V-shaped pyramid crown
      for (let i = 0; i < h * 0.78; i += 2) {
        const u = i / (h * 0.78);
        const ww = 3 + h * 0.065 * (1 - u * 0.3);
        rect(ctx, cx - ww, baseY - i - 2, ww * 2, 2, '#1c3358');
        rect(ctx, cx + ww * 0.3, baseY - i - 2, ww * 0.7, 2, '#0e2040');
        for (let k = 0; k < 3; k++) rect(ctx, cx - ww + ww * 2 * (0.12 + 0.38 * k), baseY - i - 2, 2, 2, '#e8f0fc');
        px(ctx, cx - ww, baseY - i - 2, '#ffffff');
        px(ctx, cx + ww - 1, baseY - i - 2, '#9fb4d8');
        if (i % 8 === 0 && hash2(i, 5) > 0.45) rect(ctx, cx - ww * 0.2, baseY - i - 2, 3, 2, hash2(i, 8) > 0.5 ? '#ffd98a' : '#7fd0f8');
      }
      const cy0 = baseY - h * 0.82;
      for (let i = 0; i < 22; i++) {
        const ww = Math.max(2, h * 0.06 - i * (h * 0.06 / 22));
        rect(ctx, cx - ww, cy0 - i, ww * 2, 2, i % 4 < 2 ? '#e8f0fc' : '#b8c8e4');
      }
      rect(ctx, cx - Math.max(2, h * 0.03), cy0, Math.max(3, h * 0.06), 2, '#13284f');
      rect(ctx, cx - 1, baseY - h * 1.0, 2, h * 0.1, '#ffd66a');
      rect(ctx, cx - 1, baseY - h * 1.04, 2, 3, ((Math.sin(t * 3.1) + 1) / 2 > 0.4) ? '#ff5a4a' : '#8a2a22');
    } else if (id === 'merdeka') {
      // asymmetric diamond-faceted shaft + super-tall pointed spire
      for (let i = 0; i < h * 0.8; i += 2) {
        const u = i / (h * 0.8);
        const ww = 3 + h * 0.07 * Math.pow(1 - u, 1.25);
        const sh = Math.floor(i / 10);
        rect(ctx, cx - ww, baseY - i - 2, ww * 2, 2, '#14304e');
        for (let c = 0; c < 3; c++) {
          const tone = ((c + sh) % 2 === 0) ? '#2a5a7a' : '#1a3a5e';
          rect(ctx, cx - ww + (ww * 2) * (c / 3), baseY - i - 2, Math.max(1, (ww * 2) / 3 - 1), 2, tone);
        }
        px(ctx, cx - ww, baseY - i - 2, '#c8f4f8');
        px(ctx, cx + ww - 1, baseY - i - 2, '#4a8aa8');
        const tx = cx - ww + (ww * 2) * (((i / 26) % 1));
        rect(ctx, tx, baseY - i - 2, 2, 2, '#9fffe8');
        if (i % 10 === 0 && hash2(i + 3, 4) > 0.4) rect(ctx, cx - ww * 0.25, baseY - i - 2, 3, 2, hash2(i, 7) > 0.5 ? '#fff2b8' : '#9fffe8');
      }
      const sp0 = baseY - h * 0.82;
      for (let i = 0; i < h * 0.24; i++) {
        const ww = Math.max(1, h * 0.022 - (i / (h * 0.24)) * (h * 0.022 - 1));
        rect(ctx, cx - ww, sp0 - i, ww * 2 + 1, 1, i % 12 < 6 ? '#e8f8ff' : '#9fc8e0');
      }
      rect(ctx, cx - 1, sp0 - h * 0.24 - 2, 2, 4, '#ffd66a');
      rect(ctx, cx - 1, sp0 - h * 0.25 - 1, 2, 3, ((Math.sin(t * 3.4) + 1) / 2 > 0.4) ? '#ff5a6a' : '#8a2a3a');
    }
  }

  /* draw a stage card thumbnail (160x100 landscape canvas) */
  function drawStageThumb(canvas, stage, t) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const W = canvas.width, H = canvas.height;
    const bgs = {
      namsan: ['#121b50', '#222c70', '#563478', '#b04a5a'],
      eiffel: ['#2a1c66', '#622e84', '#b84a72', '#ffb45e'],
      tokyo: ['#0c1236', '#18225a', '#2c2a76', '#3e2c7a'],
      taipei: ['#071226', '#102850', '#1d4078', '#3a3c78'],
      lotte: ['#081030', '#122454', '#20407a', '#365c98'],
      makkah: ['#150a28', '#341848', '#6e3050', '#d87a4c'],
      shanghai: ['#070a24', '#101a50', '#1e2c7e', '#52286e'],
      burj: ['#01020c', '#060b2c', '#101a58', '#222c80'],
      guangzhou: ['#0a0c2a', '#1a1e5a', '#4a2f6c', '#a2505a'],
      onewtc: ['#060a26', '#101a54', '#22377c', '#48629c'],
      pingan: ['#060a26', '#101a54', '#1f367c', '#43629c'],
      merdeka: ['#0a0a2c', '#181a58', '#293682', '#5a5290']
    };
    const cols = bgs[stage.id] || bgs.namsan;
    for (let i = 0; i < cols.length; i++) rect(ctx, 0, Math.round(i * H / cols.length), W, Math.ceil(H / cols.length) + 1, cols[i]);
    const rnd = mulberry32(stage.no * 97);
    for (let i = 0; i < 26; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H * 0.65), ph = rnd() * 6.28;
      const b = 0.5 + 0.5 * Math.sin(t * 2 + ph);
      if (b > 0.35) {
        rect(ctx, x, y, 1, 1, '#ffffff');
        if (b > 0.8 && i % 5 === 0) { rect(ctx, x - 1, y, 3, 1, '#ffffff'); rect(ctx, x, y - 1, 1, 3, '#ffffff'); }
      }
    }
    // tiny skyline + ground
    for (let i = 0; i < 12; i++) {
      const bx = i * 14 - 4, bh = 6 + ((i * 37 + stage.no * 11) % 12);
      rect(ctx, bx, H - 10 - bh, 11, bh, '#0e1840');
      if (hash2(i + stage.no, 3) > 0.55) rect(ctx, bx + 3, H - 10 - bh + 3, 2, 2, '#ffd98a');
    }
    rect(ctx, 0, H - 10, W, 10, '#081030');
    rect(ctx, 0, H - 10, W, 2, '#24386e');
    // the tower
    drawMiniTower(ctx, stage.id, W / 2, H - 9, H - 24, t);
    // little climber silhouette on the ground
    rect(ctx, W / 2 - 26, H - 15, 3, 3, '#ffd23e');
    rect(ctx, W / 2 - 26, H - 12, 3, 3, '#3cc8e8');
  }

  TOWER.Art = {
    VW: VW, VH: VH,
    PAL: PAL, SKIN_PAL: SKIN_PAL, FRAMES: FRAMES,
    rect: rect, px: px, disc: disc, hash2: hash2, mulberry32: mulberry32,
    getFrame: getFrame, drawClimber: drawClimber, drawClimberPreview: drawClimberPreview, drawItemPreview: drawItemPreview, drawItemOverlay: drawItemOverlay, drawFusionAura: drawFusionAura, resolvePalette: resolvePalette, ITEM_SLOT: ITEM_SLOT,
    drawPolice: drawPolice,
    drawPlatform: drawPlatform, drawCheckpoint: drawCheckpoint, drawGoal: drawGoal,
    drawGhostPlatform: drawGhostPlatform, drawAnchorMark: drawAnchorMark, drawTsunami: drawTsunami,
    drawCoin: drawCoin, drawBolt: drawBolt, drawBackdrop: drawBackdrop,
    drawSpike: drawSpike, drawCustomThumb: drawCustomThumb,
    drawTitleScene: drawTitleScene, drawMiniTower: drawMiniTower, drawStageThumb: drawStageThumb
  };
})();
