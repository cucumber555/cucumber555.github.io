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

  function drawClimber(ctx, cx, feetScreenY, facing, state, animT, opts) {
    opts = opts || {};
    const frame = getFrame(state, animT);
    if (!frame) return;
    if (opts.blink && Math.floor((opts.blinkT || 0) * 18) % 2 === 0) return;
    const x0 = Math.round(cx - 6);
    const y0 = Math.round(feetScreenY) - 16;
    ctx.save();
    if (facing < 0) {
      ctx.translate(x0 + 12, 0);
      ctx.scale(-1, 1);
      ctx.translate(-x0, 0);
    }
    for (let r = 0; r < 16; r++) {
      const row = frame[r];
      for (let c = 0; c < 12; c++) {
        const ch = row[c];
        if (ch === '.' || ch === ' ') continue;
        const col = PAL[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x0 + c, y0 + r, 1, 1);
      }
    }
    ctx.restore();
  }

  /* =========================================================
     PLATFORMS / ITEMS
     p = { x, y, w, kind, move, spring, crumble, slippery, state, bounceAnim, shakeT }
     sxp = screen x of left edge, syp = screen y of the top surface
     ========================================================= */
  function drawPlatform(ctx, p, sxp, syp, t) {
    const x = Math.round(sxp), y = Math.round(syp), w = Math.round(p.w);
    let ox = 0, oy = 0;
    if (p.shakeT > 0) {
      ox = Math.round(Math.sin(t * 70 + p.id) * 2);
      oy = Math.round(Math.cos(t * 55 + p.id) * 1);
    }
    const bx = x + ox, by = y + oy;
    const kind = p.kind;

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
    } else {
      // fallback (unknown kind): plain plank
      rect(ctx, bx, by, w, 3, '#f4f0e4');
      rect(ctx, bx, by + 3, w, 7, '#8a8aa8');
      rect(ctx, bx, by + 10, w, 2, '#3a3a5a');
    }
  }

  /* checkpoint flag */
  function drawCheckpoint(ctx, cx, topY, active, t) {
    const x = Math.round(cx), y = Math.round(topY);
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
    lotte: makeStars(44, 90, 0, 200)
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
    lotte: buildSkyline(404, 26, { minH: 26, maxH: 96 })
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

  function drawBackdrop(ctx, stage, camBottom, t) {
    const prog = stage.heightPx ? Math.max(0, Math.min(1, camBottom / stage.heightPx)) : 0;
    const dim = Math.max(0, (prog - 0.22) / 0.78);
    if (stage.id === 'namsan') backdropNamsan(ctx, camBottom, t, dim);
    else if (stage.id === 'eiffel') backdropEiffel(ctx, camBottom, t, dim);
    else if (stage.id === 'tokyo') backdropTokyo(ctx, camBottom, t, dim);
    else if (stage.id === 'lotte') backdropLotte(ctx, camBottom, t, dim);
    else bandedSky(ctx, ['#0b1030', '#14205a', '#1e3480', '#2a4aa0'], dim);
  }

  /* =========================================================
     TITLE SCENE (480x270 animated)
     ========================================================= */
  function drawTitleScene(ctx, t) {
    bandedSky(ctx, ['#060a24', '#0a1238', '#0f1c50', '#16286a', '#1f3884', '#2c4a98', '#3c5ca8']);
    const stars = STARS.lotte;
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
    // four towers silhouette showcase
    drawMiniTower(ctx, 'namsan', 122, gy, 120, t);
    drawMiniTower(ctx, 'eiffel', 196, gy, 158, t);
    drawMiniTower(ctx, 'tokyo', 270, gy, 166, t);
    drawMiniTower(ctx, 'lotte', 360, gy, 228, t);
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
      lotte: ['#081030', '#122454', '#20407a', '#365c98']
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
    PAL: PAL, FRAMES: FRAMES,
    rect: rect, px: px, disc: disc, hash2: hash2, mulberry32: mulberry32,
    getFrame: getFrame, drawClimber: drawClimber,
    drawPlatform: drawPlatform, drawCheckpoint: drawCheckpoint, drawGoal: drawGoal,
    drawCoin: drawCoin, drawBolt: drawBolt, drawBackdrop: drawBackdrop,
    drawTitleScene: drawTitleScene, drawMiniTower: drawMiniTower, drawStageThumb: drawStageThumb
  };
})();
