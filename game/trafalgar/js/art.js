/* =========================================================
   TRAFALGAR 1805 — 8-bit pixel art foundations
   Sprites are painted pixel by pixel onto tiny offscreen
   canvases at 1x, then blitted with smoothing disabled.
   ========================================================= */
(function () {
  'use strict';
  const TG = window.TG = window.TG || {};

  TG.VIEW_W = 480;
  TG.VIEW_H = 270;

  TG.PAL = {
    ink: '#07102a',
    seaDeep: '#0a1c52', seaMid: '#12348f', seaLight: '#2458c8', seaHi: '#58a0f0', foam: '#d8f0ff',
    hullDark: '#2e1a0c', hull: '#6b3d18', hullLight: '#9a5f2a', deck: '#c8945a', deckDark: '#9c6a3c',
    sail: '#f6f1dc', sailShade: '#c9c3a8', sailBlue: '#8e9bb8',
    gold: '#f4c54a', goldDark: '#a67a20', red: '#d04038', redDark: '#8c231e', blue: '#2f52b8', blueDark: '#1b2f78',
    white: '#ffffff', smoke: '#c8ccd8', smokeDark: '#7a8094', fire: '#ff9a2e', fireHot: '#ffe25a', fireRed: '#d8401e',
    stone: '#b6b2a4', stoneDark: '#7c786c', stoneDeep: '#4c4a42', grass: '#3f8f4a', grassDark: '#2a6a36',
    sand: '#e2c878', sandDark: '#b89850', wood: '#8a5a2c', woodDark: '#5a3a1a', steel: '#3a3f52', black: '#0c0c14'
  };

  /* ---------------- small math / helper utils ---------------- */
  TG.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  TG.lerp = function (a, b, t) { return a + (b - a) * t; };
  TG.normAngle = function (a) {
    a = a % (Math.PI * 2);
    if (a > Math.PI) a -= Math.PI * 2;
    if (a < -Math.PI) a += Math.PI * 2;
    return a;
  };
  // angle convention: 0 = north (up), clockwise positive.
  // heading vector = (sin(a), -cos(a))
  TG.angleTo = function (dx, dy) { return Math.atan2(dx, -dy); };
  TG.rnd = function (a, b) { return b === undefined ? Math.random() * a : a + Math.random() * (b - a); };
  TG.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };

  function hash2(x, y) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return ((h >>> 0) % 100000) / 100000;
  }
  TG.hash2 = hash2;

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return [c, g];
  }
  TG.makeCanvas = makeCanvas;

  /* =========================================================
     Procedural top-down ship sprites
     Bow points UP (north). Sprite is rotated at draw time.
     ========================================================= */
  function buildShipSprite(cfg) {
    const P = TG.PAL;
    const beam = cfg.beam;             // hull beam in px (odd)
    const len = cfg.length;            // hull length (bow to stern)
    const masts = cfg.masts;           // [{y, h, w}]
    const w = beam + 2;                // 1px margin each side
    const H = len + 5;                 // 3 rows bowsprit above hull
    const c = makeCanvas(w, H)[0];
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const cx = (w - 1) / 2;
    const maxHalf = (beam - 1) / 2;
    const bowLen = Math.max(4, Math.round(len * 0.30));
    const sternLen = Math.max(3, Math.round(len * 0.14));
    const y0 = 3;
    const hullH = len;

    const railDark = cfg.railDark || P.hullDark;
    const rail = cfg.railColor || P.hull;
    const railTop = cfg.railTop || P.hullLight;
    const deckA = cfg.deckA || P.deck;
    const deckB = cfg.deckB || P.deckDark;
    const sailA = cfg.sailA || P.sail;
    const sailB = cfg.sailB || P.sailShade;
    const sailC = cfg.sailC || P.sailBlue;
    const mastCol = cfg.mastCol || P.hullLight;

    // ---- hull rows
    for (let r = 0; r < hullH; r++) {
      const y = y0 + r;
      let half;
      if (r < bowLen) {
        const t = (r + 0.5) / bowLen;
        half = Math.max(0.5, maxHalf * Math.pow(t, 0.62));
      } else if (r >= hullH - sternLen) {
        const t = (r - (hullH - sternLen) + 0.5) / sternLen;
        half = maxHalf * (1 - 0.30 * Math.pow(t, 1.6));
      } else {
        half = maxHalf;
      }
      const hw = Math.round(half);
      for (let dx = -hw; dx <= hw; dx++) {
        const ad = Math.abs(dx);
        let col;
        if (ad === hw) col = railDark;
        else if (ad === hw - 1 && hw > 1) col = (r < bowLen * 0.9) ? railTop : rail;
        else col = (r % 3 === 0) ? deckB : deckA;
        g.fillStyle = col;
        g.fillRect(cx + dx, y, 1, 1);
      }
    }

    // ---- gold trim along the rail
    if (cfg.trim) {
      for (let r = bowLen + 1; r < hullH - sternLen; r++) {
        const y = y0 + r;
        if (r % 2 === 0) {
          g.fillStyle = cfg.trim;
          g.fillRect(cx - maxHalf, y, 1, 1);
          g.fillRect(cx + maxHalf, y, 1, 1);
        }
      }
    }

    // ---- bowsprit
    g.fillStyle = rail; g.fillRect(cx, 0, 1, 3);
    g.fillStyle = railDark; g.fillRect(cx, 0, 1, 1);

    // ---- gunports along the rail
    if (cfg.gunports) {
      const startR = bowLen + 2, endR = hullH - sternLen - 2;
      const step = cfg.gunStep || 6;
      for (let r = startR; r <= endR; r += step) {
        const y = y0 + r;
        g.fillStyle = '#140c06';
        g.fillRect(cx - maxHalf, y, 2, 2);
        g.fillRect(cx + maxHalf - 1, y, 2, 2);
        g.fillStyle = cfg.gunCol || '#5b6478';
        g.fillRect(cx - maxHalf + 1, y, 1, 1);
        g.fillRect(cx + maxHalf - 1, y, 1, 1);
      }
    }

    // ---- stern castle / cabin
    if (cfg.cabin) {
      const cw = Math.max(2, Math.floor(maxHalf * 0.52));
      const cy = y0 + hullH - sternLen - 1;
      g.fillStyle = railDark; g.fillRect(cx - cw - 1, cy - 1, cw * 2 + 3, 5);
      g.fillStyle = cfg.cabin; g.fillRect(cx - cw, cy, cw * 2 + 1, 3);
      g.fillStyle = railTop; g.fillRect(cx - 1, cy + 1, 3, 1);
    }

    // ---- cargo crates for supply ships
    if (cfg.crates) {
      const cy = y0 + Math.round(hullH * 0.55);
      g.fillStyle = railDark;
      g.fillRect(cx - 3, cy, 3, 4); g.fillRect(cx + 1, cy + 2, 3, 3);
      g.fillStyle = '#d8a860';
      g.fillRect(cx - 2, cy + 1, 2, 2); g.fillRect(cx + 2, cy + 3, 2, 2);
    }

    // ---- bow hatch
    g.fillStyle = deckB; g.fillRect(cx - 1, y0 + Math.round(hullH * 0.89), 3, 2);
    g.fillStyle = deckB; g.fillRect(cx - 1, y0 + Math.round(hullH * 0.17), 3, 2);

    // ---- jib (triangular headsail) from bow to first mast
    const firstMast = masts[0];
    if (cfg.jib && firstMast) {
      const jy0 = y0 + 2;
      const jy1 = y0 + firstMast.y - Math.floor(firstMast.h / 2) - 2;
      const jh = Math.max(0, jy1 - jy0);
      for (let i = 0; i < jh; i++) {
        const t = (i + 1) / Math.max(1, jh);
        const hwj = Math.round((maxHalf * 0.72) * t);
        for (let dx = -hwj; dx <= hwj; dx++) {
          let col = sailA;
          if (dx === 0) col = sailB;
          else if (dx < 0 && (i + dx) % 3 === 0) col = sailB;
          else if (dx > 0 && (i - dx) % 4 === 0) col = sailC;
          if (Math.abs(dx) === hwj) col = sailB;
          g.fillStyle = col; g.fillRect(cx + dx, jy0 + i, 1, 1);
        }
      }
    }

    // ---- square sails and masts
    for (let mi = 0; mi < masts.length; mi++) {
      const m = masts[mi];
      const sh = m.h;
      const sw = Math.min(w, m.w || (beam - 1));
      const halfW = (sw - 1) / 2;
      const yc = y0 + m.y;
      const sy0 = Math.round(yc - sh / 2);
      for (let i = 0; i < sh; i++) {
        const t = (i + 0.5) / sh;
        const bulge = 0.80 + 0.20 * Math.sin(Math.PI * t);
        const hws = Math.round(halfW * bulge);
        for (let dx = -hws; dx <= hws; dx++) {
          let col = sailA;
          const f = ((dx + 100) % 4);
          if (f === 0) col = sailB; else if (f === 3) col = sailC;
          if (i === 0) col = '#ffffff';
          if (i === sh - 1 || i === sh - 2) col = sailB;
          if (Math.abs(dx) === hws) col = sailB;
          g.fillStyle = col; g.fillRect(cx + dx, sy0 + i, 1, 1);
        }
      }
      // mast cap over the sail centre
      const mw = m.mastW || 3;
      const mo = Math.floor(mw / 2);
      const my = Math.round(yc);
      g.fillStyle = railDark; g.fillRect(cx - mo - 1, my - mo - 1, mw + 2, mw + 2);
      g.fillStyle = mastCol; g.fillRect(cx - mo, my - mo, mw, mw);
      g.fillStyle = '#f0d090'; g.fillRect(cx - 1, my - 1, 1, 1);
    }

    // ---- battle damage canvas variant is generated on the fly in engine (flag / alpha).
    const spr = {
      canvas: c, w: w, h: H, length: len, beam: beam,
      hitR: Math.max(6, len * 0.24)
    };
    return spr;
  }

  function buildFortSprite() {
    const P = TG.PAL;
    const w = 35, h = 35;
    const c = makeCanvas(w, h)[0];
    const g = c.getContext('2d');
    const cx = 17, cy = 17, R = 15;
    function inside(x, y) {
      const dx = x - cx, dy = y - cy;
      return Math.max(Math.abs(dx), Math.abs(dy)) <= R && (Math.abs(dx) + Math.abs(dy)) <= R + 8;
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!inside(x, y)) continue;
        const dx = x - cx, dy = y - cy;
        const edge = !(inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1));
        const man = Math.abs(dx) + Math.abs(dy);
        let col;
        if (edge) col = P.stoneDeep;
        else if (man >= 11) {
          // crenellated outer wall
          col = ((dx + dy + 64) % 4 < 2) ? P.stone : P.stoneDark;
          if (((x + 200) % 3 === 0) && ((y + 200) % 3 === 0)) col = P.stoneDeep;
        } else if (man >= 9) {
          col = P.stoneDeep;
        } else {
          // courtyard: wooden gun platform
          col = (y % 3 === 0) ? P.deckDark : P.wood;
          if (Math.abs(dx) <= 2 && Math.abs(dy) <= 2) col = P.deck;
        }
        g.fillStyle = col; g.fillRect(x, y, 1, 1);
      }
    }
    // cannons jutting out east and west + south
    g.fillStyle = P.steel;
    g.fillRect(cx - 17, cy - 1, 4, 2); g.fillRect(cx + 14, cy - 1, 4, 2);
    g.fillRect(cx - 1, cy + 14, 2, 4);
    // gun barrels on the walls
    g.fillStyle = P.black;
    g.fillRect(cx - 11, cy - 6, 2, 2); g.fillRect(cx + 10, cy - 6, 2, 2);
    g.fillRect(cx - 11, cy + 4, 2, 2); g.fillRect(cx + 10, cy + 4, 2, 2);
    // flag mast in the middle (red/yellow Spanish colours)
    g.fillStyle = P.goldDark; g.fillRect(cx, cy - 1, 1, 6);
    g.fillStyle = P.red; g.fillRect(cx + 1, cy - 1, 5, 2);
    g.fillStyle = P.gold; g.fillRect(cx + 1, cy + 1, 5, 1);
    g.fillStyle = P.red; g.fillRect(cx + 1, cy + 2, 5, 2);
    return { canvas: c, w: w, h: h, length: 36, beam: 32, hitR: 16 };
  }

  /* =========================================================
     Tiny flag sprites (9 x 6) : hoist at left, fly to right
     ========================================================= */
  function buildFlags() {
    const P = TG.PAL;
    function mk(draw) {
      const c = makeCanvas(9, 6)[0];
      const g = c.getContext('2d');
      draw(g);
      return c;
    }
    return {
      uk: mk(function (g) {
        g.fillStyle = '#f2efe2'; g.fillRect(0, 0, 9, 6);
        g.fillStyle = '#c8332b'; g.fillRect(0, 2, 9, 2); g.fillRect(4, 0, 1, 6);
        g.fillStyle = '#1f3a8a'; g.fillRect(0, 0, 4, 3);
        g.fillStyle = '#f2efe2'; g.fillRect(1, 1, 1, 1); g.fillRect(2, 0, 1, 1); g.fillRect(2, 2, 1, 1);
      }),
      fr: mk(function (g) {
        g.fillStyle = '#2f52b8'; g.fillRect(0, 0, 3, 6);
        g.fillStyle = '#f4f0e2'; g.fillRect(3, 0, 3, 6);
        g.fillStyle = '#d04038'; g.fillRect(6, 0, 3, 6);
      }),
      es: mk(function (g) {
        g.fillStyle = '#c8332b'; g.fillRect(0, 0, 9, 2); g.fillRect(0, 4, 9, 2);
        g.fillStyle = '#f4c54a'; g.fillRect(0, 2, 9, 2);
        g.fillStyle = '#a67a20'; g.fillRect(3, 2, 2, 1);
      }),
      neutral: mk(function (g) {
        g.fillStyle = '#f4c54a'; g.fillRect(0, 0, 9, 2); g.fillRect(0, 4, 9, 2);
        g.fillStyle = '#22202c'; g.fillRect(0, 2, 9, 2);
      }),
      white: mk(function (g) {
        g.fillStyle = '#f6f3e8'; g.fillRect(0, 0, 9, 6);
        g.fillStyle = '#d8c070'; g.fillRect(3, 2, 3, 2);
        g.fillStyle = '#a8862c'; g.fillRect(4, 2, 1, 2);
      })
    };
  }

  /* =========================================================
     Sprite registry
     ========================================================= */
  TG.SHIP_SPRITES = {
    player: {
      beam: 21, length: 44, masts: [{ y: 16, h: 9, w: 19 }, { y: 31, h: 9, w: 19 }],
      jib: true, cabin: '#2b4c9e', railColor: '#a8763a', railTop: '#d09a52', railDark: '#3a2410',
      trim: TG.PAL.gold, gunports: true, gunStep: 6
    },
    ally: {
      beam: 19, length: 40, masts: [{ y: 14, h: 8, w: 17 }, { y: 28, h: 8, w: 17 }],
      jib: true, cabin: '#2b4c9e', railColor: '#96683a', railDark: '#33200e', trim: '#e0b040',
      gunports: true, gunStep: 7
    },
    sloop: {
      beam: 15, length: 28, masts: [{ y: 13, h: 8, w: 13 }],
      jib: true, cabin: '#3d3a6e', railColor: '#5a4a7a', railTop: '#8a7aa8', railDark: '#241c38',
      deckA: '#b8a078', deckB: '#8f7a56', sailA: '#eae5cf', sailB: '#bdbaa8', sailC: '#8590aa',
      gunports: true, gunStep: 7
    },
    frigate: {
      beam: 19, length: 42, masts: [{ y: 15, h: 9, w: 17 }, { y: 29, h: 9, w: 17 }],
      jib: true, cabin: '#2b3f8a', railColor: '#6a5030', railTop: '#9a7a48', railDark: '#2c2010',
      deckA: '#c0a878', deckB: '#947c54', sailA: '#f0ecdc', sailB: '#c4c0ae', sailC: '#8995ae',
      gunports: true, gunStep: 6
    },
    manowar: {
      beam: 25, length: 52,
      masts: [{ y: 16, h: 9, w: 21 }, { y: 28, h: 10, w: 23 }, { y: 41, h: 8, w: 21 }],
      jib: true, cabin: '#7a2a22', railColor: '#7a3a24', railTop: '#b06438', railDark: '#32120a',
      deckA: '#c69458', deckB: '#9c6c3c', trim: '#d8a640', gunports: true, gunStep: 7
    },
    supply: {
      beam: 17, length: 36, masts: [{ y: 12, h: 8, w: 15 }, { y: 25, h: 8, w: 15 }],
      jib: true, cabin: '#6a4c24', crates: true, railColor: '#7a5a2c', railTop: '#a8804a', railDark: '#3a2a12',
      deckA: '#c8a068', deckB: '#a27e50', sailA: '#efe0bc', sailB: '#c8b48c', sailC: '#a89068',
      gunports: false
    },
    fireship: {
      beam: 13, length: 24, masts: [{ y: 11, h: 7, w: 11 }],
      jib: false, cabin: '#3a2418', railColor: '#4a3020', railTop: '#6a4830', railDark: '#1c1008',
      deckA: '#6a4a34', deckB: '#4e3424', sailA: '#a85838', sailB: '#7c3a24', sailC: '#4a2418',
      gunports: false
    },
    bucentaure: {
      beam: 27, length: 56,
      masts: [{ y: 17, h: 10, w: 23 }, { y: 30, h: 11, w: 25 }, { y: 44, h: 8, w: 22 }],
      jib: true, cabin: '#7a5a1c', railColor: '#584a78', railTop: '#8878b0', railDark: '#1e1a34',
      deckA: '#c2ac80', deckB: '#947e56', trim: TG.PAL.gold, gunports: true, gunStep: 7
    },
    trinidad: {
      beam: 31, length: 66,
      masts: [{ y: 19, h: 10, w: 27 }, { y: 33, h: 12, w: 29 }, { y: 48, h: 10, w: 27 }, { y: 58, h: 6, w: 21 }],
      jib: true, cabin: '#8a2a20', railColor: '#7a2a20', railTop: '#c04a34', railDark: '#300c08',
      deckA: '#c89858', deckB: '#9a6e3a', trim: TG.PAL.gold, gunports: true, gunStep: 6, mastW: 4
    }
  };

  TG.sprites = {};
  TG.flags = {};

  TG.initArt = function () {
    for (const key in TG.SHIP_SPRITES) {
      const sp = buildShipSprite(TG.SHIP_SPRITES[key]);
      sp.key = key;
      TG.sprites[key] = sp;
    }
    TG.sprites.fort = buildFortSprite();
    TG.flags = buildFlags();
  };

  /* =========================================================
     Sea: pre-rendered detail tile + animated wave dashes
     ========================================================= */
  TG.makeSeaTile = function (theme) {
    const c = makeCanvas(64, 64)[0];
    const g = c.getContext('2d');
    for (let i = 0; i < 30; i++) {
      const x = Math.floor(hash2(i, 7) * 58);
      const y = Math.floor(hash2(i, 13) * 64);
      const w = 2 + Math.floor(hash2(i, 19) * 4);
      const dark = i % 2 === 0;
      g.globalAlpha = dark ? 0.55 : 0.4;
      g.fillStyle = dark ? theme.deep : theme.light;
      g.fillRect(x, y, w, 1);
      if (hash2(i, 23) > 0.45) g.fillRect(x + 1, y + 1, Math.max(1, w - 1), 1);
    }
    g.globalAlpha = 1;
    return c;
  };

  const patternCache = new WeakMap();
  function getPattern(g, theme) {
    let map = patternCache.get(g);
    if (!map) { map = new Map(); patternCache.set(g, map); }
    let pat = map.get(theme);
    if (!pat) {
      if (!theme._tile) theme._tile = TG.makeSeaTile(theme);
      pat = g.createPattern(theme._tile, 'repeat');
      map.set(theme, pat);
    }
    return pat;
  }

  TG.drawSea = function (g, theme, camX, camY, t, windAngle) {
    const W = TG.VIEW_W, H = TG.VIEW_H;
    g.fillStyle = theme.base;
    g.fillRect(0, 0, W, H);
    // static detail pattern, scrolled with the camera
    const ox = -(((camX % 64) + 64) % 64);
    const oy = -(((camY % 64) + 64) % 64);
    g.save();
    g.translate(Math.floor(ox), Math.floor(oy));
    g.fillStyle = getPattern(g, theme);
    g.fillRect(0, 0, W + 64, H + 64);
    g.restore();

    // animated wave dashes on a world-aligned 24px lattice
    const wx = Math.sin(windAngle) * 2;
    const wy = -Math.cos(windAngle) * 2;
    const c0x = Math.floor(camX / 24) - 1;
    const c1x = Math.floor((camX + W) / 24) + 1;
    const c0y = Math.floor(camY / 24) - 1;
    const c1y = Math.floor((camY + H) / 24) + 1;
    for (let cy = c0y; cy <= c1y; cy++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        const h = hash2(cx, cy) * 0.91 + hash2(cy + 31, cx - 17) * 0.09;
        const ph = Math.sin(t * 1.7 + h * Math.PI * 2);
        if (ph > 0.30) {
          const drift = (t * 3 + h * 24) % 24;
          const px = Math.round(cx * 24 + Math.floor(h * 13) + wx - camX + (drift % 24) * Math.sin(windAngle));
          const py = Math.round(cy * 24 + Math.floor(h * 947 % 17) + wy - camY + (drift % 24) * -Math.cos(windAngle));
          const len = 2 + Math.floor(h * 3);
          g.globalAlpha = 0.30 + 0.45 * Math.min(1, (ph - 0.30) * 2);
          g.fillStyle = theme.wave;
          g.fillRect(px, py, len, 1);
          if (len > 3 && ph > 0.7) g.fillRect(px + 1, py - 1, len - 2, 1);
          g.globalAlpha = 1;
        }
      }
    }
  };

  /* =========================================================
     3x5 pixel font for floating in-world text
     ========================================================= */
  const FONT = {
    '0': ['###', '# #', '# #', '# #', '###'],
    '1': [' # ', '## ', ' # ', ' # ', '###'],
    '2': ['###', '  #', '###', '#  ', '###'],
    '3': ['###', '  #', '###', '  #', '###'],
    '4': ['# #', '# #', '###', '  #', '  #'],
    '5': ['###', '#  ', '###', '  #', '###'],
    '6': ['###', '#  ', '###', '# #', '###'],
    '7': ['###', '  #', '  #', '  #', '  #'],
    '8': ['###', '# #', '###', '# #', '###'],
    '9': ['###', '# #', '###', '  #', '###'],
    'A': ['###', '# #', '###', '# #', '# #'],
    'B': ['## ', '# #', '## ', '# #', '## '],
    'C': ['###', '#  ', '#  ', '#  ', '###'],
    'D': ['## ', '# #', '# #', '# #', '## '],
    'E': ['###', '#  ', '## ', '#  ', '###'],
    'F': ['###', '#  ', '## ', '#  ', '#  '],
    'G': ['###', '#  ', '# #', '# #', '###'],
    'H': ['# #', '# #', '###', '# #', '# #'],
    'I': ['###', ' # ', ' # ', ' # ', '###'],
    'J': ['  #', '  #', '  #', '# #', '###'],
    'K': ['# #', '# #', '## ', '# #', '# #'],
    'L': ['#  ', '#  ', '#  ', '#  ', '###'],
    'M': ['# #', '###', '###', '# #', '# #'],
    'N': ['# #', '###', '###', '###', '# #'],
    'O': ['###', '# #', '# #', '# #', '###'],
    'P': ['## ', '# #', '## ', '#  ', '#  '],
    'Q': ['###', '# #', '# #', '###', '  #'],
    'R': ['## ', '# #', '## ', '# #', '# #'],
    'S': ['###', '#  ', '###', '  #', '###'],
    'T': ['###', ' # ', ' # ', ' # ', ' # '],
    'U': ['# #', '# #', '# #', '# #', '###'],
    'V': ['# #', '# #', '# #', '# #', ' # '],
    'W': ['# #', '# #', '###', '###', '# #'],
    'X': ['# #', '# #', ' # ', '# #', '# #'],
    'Y': ['# #', '# #', ' # ', ' # ', ' # '],
    'Z': ['###', '  #', ' # ', '#  ', '###'],
    '+': ['   ', ' # ', '###', ' # ', '   '],
    '-': ['   ', '   ', '###', '   ', '   '],
    '!': [' # ', ' # ', ' # ', '   ', ' # '],
    '.': ['   ', '   ', '   ', '   ', ' # '],
    ':': ['   ', ' # ', '   ', ' # ', '   '],
    'x': ['   ', '# #', ' # ', '# #', '   '],
    '/': ['  #', '  #', ' # ', '#  ', '#  '],
    '%': ['# #', '  #', ' # ', '#  ', '# #'],
    ' ': ['   ', '   ', '   ', '   ', '   ']
  };

  TG.pixelTextWidth = function (text, scale) {
    scale = scale || 1;
    return text.length * 4 * scale - scale;
  };

  TG.drawPixelText = function (g, text, x, y, color, scale, align, outline) {
    scale = scale || 1;
    text = String(text).toUpperCase();
    const w = TG.pixelTextWidth(text, scale);
    let sx = x;
    if (align === 'center') sx = x - w / 2;
    else if (align === 'right') sx = x - w;
    sx = Math.round(sx); y = Math.round(y);
    function paint(col, ox, oy) {
      g.fillStyle = col;
      for (let i = 0; i < text.length; i++) {
        const gl = FONT[text[i]] || FONT[text[i].toLowerCase()] || FONT[' '];
        const gx = sx + i * 4 * scale + ox;
        for (let r = 0; r < 5; r++) {
          const row = gl[r];
          for (let c = 0; c < 3; c++) {
            if (row[c] === '#') g.fillRect(gx + c * scale, y + r * scale + oy, scale, scale);
          }
        }
      }
    }
    if (outline) {
      paint(outline, -scale, 0); paint(outline, scale, 0); paint(outline, 0, -scale); paint(outline, 0, scale);
    }
    paint(color, 0, 0);
  };

})();
