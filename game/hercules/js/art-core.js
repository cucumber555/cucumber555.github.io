/* =========================================================
   HERCULES · 12 LABORS — 8-bit art core
   Pure pixel-grid data (no canvas needed) so the same art can
   be rendered in game or dumped as PNG for preview.
   ========================================================= */
(function () {
  'use strict';
  const ROOT = typeof globalThis !== 'undefined' ? globalThis : this;
  const HC = (ROOT.HC = ROOT.HC || {});
  const Art = (HC.Art = HC.Art || {});

  /* ---------- palette helper ---------- */
  function pal(o) {
    const arr = [null];
    const map = {};
    for (const k in o) {
      if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
      map[k] = arr.length;
      arr.push(o[k]);
    }
    map.arr = arr;
    return map;
  }
  Art.pal = pal;

  /* ---------- pixel grid ---------- */
  class Grid {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.d = new Uint8Array(w * h);
    }
    set(x, y, c) {
      if (!c) return;
      x = x | 0;
      y = y | 0;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      this.d[y * this.w + x] = c;
    }
    get(x, y) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
      return this.d[y * this.w + x];
    }
    rect(x, y, w, h, c) {
      x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c);
    }
    circle(cx, cy, r, c) {
      const r2 = r * r + r * 0.6;
      const R = Math.ceil(r);
      for (let j = -R; j <= R; j++)
        for (let i = -R; i <= R; i++) if (i * i + j * j <= r2) this.set(Math.round(cx) + i, Math.round(cy) + j, c);
    }
    ellipse(cx, cy, rx, ry, c) {
      const RX = Math.ceil(rx), RY = Math.ceil(ry);
      for (let j = -RY; j <= RY; j++)
        for (let i = -RX; i <= RX; i++) {
          const u = i / (rx || 1), v = j / (ry || 1);
          if (u * u + v * v <= 1.05) this.set(Math.round(cx) + i, Math.round(cy) + j, c);
        }
    }
    line(x0, y0, x1, y1, c) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
      let sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx - dy;
      for (let guard = 0; guard < 999; guard++) {
        this.set(x0, y0, c);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; x0 += sx; }
        if (e2 < dx) { err += dx; y0 += sy; }
      }
    }
    capsule(x0, y0, x1, y1, r, c) {
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) * 2));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        this.circle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, c);
      }
    }
    poly(pts, c) {
      let minY = Infinity, maxY = -Infinity;
      for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
      for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
        const xs = [];
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
            xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
          }
        }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2)
          for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.set(x, y, c);
      }
    }
    /* 1px dark outline around every drawn pixel */
    outline(c) {
      const src = this.d.slice();
      const w = this.w, h = this.h;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (src[y * w + x]) continue;
          if (
            (x > 0 && src[y * w + x - 1]) ||
            (x < w - 1 && src[y * w + x + 1]) ||
            (y > 0 && src[(y - 1) * w + x]) ||
            (y < h - 1 && src[(y + 1) * w + x])
          )
            this.d[y * w + x] = c;
        }
      }
    }
    stamp(o, ox, oy) {
      for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
        const v = o.get ? o.get(x, y) : o.d[y * o.w + x];
        if (v) this.set(ox + x, oy + y, v);
      }
    }
    mirror() {
      const g = new Grid(this.w, this.h);
      for (let y = 0; y < this.h; y++)
        for (let x = 0; x < this.w; x++) g.d[y * this.w + (this.w - 1 - x)] = this.d[y * this.w + x];
      return g;
    }
  }
  Art.Grid = Grid;

  /* packed sprite: pixel indices + palette array + anchor */
  function pack(g, P, ax, ay, name) {
    return {
      w: g.w,
      h: g.h,
      d: g.d,
      pal: P.arr || P,
      ax: ax == null ? Math.floor(g.w / 2) : ax,
      ay: ay == null ? g.h - 2 : ay,
      name: name || ''
    };
  }
  Art.pack = pack;

  /* =========================================================
     PALETTES
     ========================================================= */
  const PH = pal({
    out: '#170f1d',
    skin: '#f0b184',
    skinL: '#ffd2a8',
    skinD: '#bd7745',
    hair: '#4e2b15',
    hairL: '#8b5326',
    beard: '#3a2210',
    hairD: '#33200f',
    bronze: '#c79a3f',
    bronzeL: '#f2d67c',
    leather: '#8a5a2b',
    leatherD: '#5e3a1a',
    wood: '#9a6a34',
    woodD: '#5f3d18',
    metal: '#cdd4e2',
    metalD: '#878fa4',
    white: '#fdf8ea',
    lion: '#e8c06a',
    lionD: '#b1893a',
    lionL: '#f8df99',
    red: '#c8452f',
    redD: '#8e2a1c',
    eye: '#2a1a24'
  });

  Art.P = { hero: PH };

  /* =========================================================
     HERO — 36x36 grid, feet on row 34, centre column 18
     ========================================================= */
  const POSES = {
    idle0: {
      bob: 0,
      legs: { back: [14, 30, 13, 34], front: [20, 30, 21, 34] },
      arms: { back: [10, 23, 9, 27], front: [25, 23, 25, 27] },
      club: [25, 27, 30, 17]
    },
    idle1: {
      bob: 1,
      legs: { back: [14, 30, 13, 34], front: [20, 30, 21, 34] },
      arms: { back: [10, 24, 9, 28], front: [25, 24, 25, 28] },
      club: [25, 28, 30, 18]
    },
    run0: {
      bob: -1,
      legs: { back: [12, 29, 9, 33], front: [21, 29, 25, 33] },
      arms: { back: [9, 22, 6, 24], front: [26, 21, 28, 24] },
      club: [28, 24, 33, 14]
    },
    run1: {
      bob: 0,
      legs: { back: [16, 31, 15, 34], front: [19, 28, 20, 31] },
      arms: { back: [10, 23, 9, 27], front: [25, 23, 26, 27] },
      club: [26, 27, 31, 17]
    },
    run2: {
      bob: -1,
      legs: { back: [22, 29, 26, 33], front: [15, 29, 11, 33] },
      arms: { back: [10, 22, 7, 24], front: [24, 22, 22, 26] },
      club: [22, 26, 27, 16]
    },
    run3: {
      bob: 0,
      legs: { back: [17, 28, 16, 31], front: [20, 31, 21, 34] },
      arms: { back: [10, 23, 8, 27], front: [25, 23, 27, 26] },
      club: [27, 26, 32, 16]
    },
    jump: {
      bob: -2,
      legs: { back: [13, 28, 10, 30], front: [21, 27, 24, 29] },
      arms: { back: [8, 19, 6, 15], front: [26, 19, 28, 15] },
      club: [28, 15, 33, 8]
    },
    fall: {
      bob: 0,
      legs: { back: [12, 29, 8, 33], front: [22, 29, 26, 33] },
      arms: { back: [7, 21, 4, 20], front: [28, 21, 31, 20] },
      club: [31, 20, 34, 12]
    },
    atk0: {
      bob: 0,
      legs: { back: [13, 30, 12, 34], front: [21, 30, 22, 34] },
      arms: { back: [13, 22, 15, 26], front: [25, 18, 22, 12] },
      club: [22, 12, 15, 5]
    },
    atk1: {
      bob: 0,
      legs: { back: [13, 30, 11, 34], front: [21, 30, 23, 34] },
      arms: { back: [12, 21, 13, 25], front: [27, 21, 31, 21] },
      club: [31, 21, 35, 19]
    },
    atk2: {
      bob: 1,
      legs: { back: [13, 31, 11, 34], front: [21, 31, 23, 34] },
      arms: { back: [12, 22, 14, 26], front: [27, 18, 30, 24] },
      club: [30, 24, 32, 33]
    },
    hurt: {
      bob: 1,
      legs: { back: [12, 30, 9, 34], front: [22, 30, 25, 34] },
      arms: { back: [9, 20, 6, 17], front: [26, 20, 29, 17] },
      club: [29, 17, 33, 10]
    },
    cheer: {
      bob: -1,
      legs: { back: [14, 30, 13, 34], front: [20, 30, 21, 34] },
      arms: { back: [9, 19, 7, 12], front: [26, 19, 28, 12] },
      club: [28, 12, 31, 4]
    }
  };
  Art.HERO_POSES = POSES;

  function heroLeg(g, P, hipX, hipY, k, col) {
    g.capsule(hipX, hipY, k[0], k[1], 2.1, col);
    g.capsule(k[0], k[1], k[2], k[3] - 1, 1.7, col);
    /* sandal */
    g.rect(k[2] - 2, k[3] - 1, 5, 2, P.leatherD);
    g.rect(k[2] - 2, k[3] - 1, 5, 1, P.leather);
  }
  function heroArm(g, P, shX, shY, a, col) {
    g.circle(shX, shY, 2.8, col);
    g.capsule(shX, shY, a[0], a[1], 1.9, col);
    g.capsule(a[0], a[1], a[2], a[3], 1.5, col);
    g.circle(a[2], a[3], 1.9, col);
  }
  function heroTorso(g, P, shY, hipY) {
    g.poly(
      [
        [12, shY],
        [24, shY],
        [22.5, hipY + 1],
        [13.5, hipY + 1]
      ],
      P.skin
    );
    /* pecs + abs shading */
    g.ellipse(15.5, shY + 3.6, 3.2, 2.4, P.skinL);
    g.ellipse(21, shY + 3.6, 3.2, 2.4, P.skinL);
    g.line(18, shY + 3, 18, shY + 8, P.skinD);
    g.line(15, shY + 6, 15, shY + 8, P.skinD);
    g.line(21, shY + 6, 21, shY + 8, P.skinD);
    g.line(15, shY + 8, 21, shY + 8, P.skinD);
    /* belt */
    g.rect(13, hipY - 1, 10, 3, P.bronze);
    g.rect(13, hipY - 1, 10, 1, P.bronzeL);
    g.rect(17, hipY, 3, 2, P.bronzeL);
    /* short kilt */
    g.poly(
      [
        [13.5, hipY + 1],
        [23, hipY + 1],
        [24, hipY + 4],
        [12.5, hipY + 4]
      ],
      P.leather
    );
    g.rect(13, hipY + 4, 11, 1, P.leatherD);
  }
  function heroHead(g, P, cx, cy) {
    /* hair mass behind the skull */
    g.ellipse(cx, cy - 1.5, 5.9, 4.9, P.hair);
    /* face */
    g.ellipse(cx, cy + 1, 4.8, 4.5, P.skin);
    /* ears */
    g.set(cx - 6, cy + 1, P.skinD);
    g.set(cx + 6, cy + 1, P.skinD);
    /* fringe + curls */
    g.rect(cx - 4, cy - 3, 8, 1, P.hair);
    g.set(cx - 3, cy - 2, P.hair);
    g.set(cx + 2, cy - 2, P.hair);
    g.set(cx - 4, cy - 4, P.hairL);
    g.set(cx + 3, cy - 4, P.hairL);
    /* sideburns */
    g.rect(cx - 5, cy - 1, 1, 4, P.hair);
    g.rect(cx + 5, cy - 1, 1, 4, P.hair);
    /* brows */
    g.rect(cx - 3, cy, 2, 1, P.hairD);
    g.rect(cx + 2, cy, 2, 1, P.hairD);
    /* eyes */
    g.set(cx - 3, cy + 1, P.white);
    g.set(cx - 2, cy + 1, P.eye);
    g.set(cx + 2, cy + 1, P.eye);
    g.set(cx + 3, cy + 1, P.white);
    /* nose */
    g.set(cx, cy + 2, P.skinD);
    g.set(cx + 1, cy + 2, P.skinD);
    /* short beard along the jaw */
    g.ellipse(cx, cy + 4.5, 3.3, 1.7, P.beard);
    g.rect(cx - 4, cy + 3, 1, 2, P.beard);
    g.rect(cx + 4, cy + 3, 1, 2, P.beard);
    /* neck */
    g.rect(cx - 2, cy + 5, 4, 3, P.skinD);
  }
  function lionCloak(g, P, shY, hipY, cx, cy) {
    /* cape flowing behind */
    g.poly(
      [
        [14, shY - 1],
        [9, shY + 4],
        [7, shY + 12],
        [10, hipY + 3],
        [14, hipY - 1]
      ],
      P.lionD
    );
    g.poly(
      [
        [13, shY],
        [10, shY + 6],
        [9, shY + 11],
        [12, hipY]
      ],
      P.lion
    );
    /* hood ring around the face */
    g.ellipse(cx, cy - 1, 7.4, 6.6, P.lionD);
    g.ellipse(cx, cy - 2, 6.6, 5.8, P.lion);
    /* lion ears */
    g.poly([[cx - 8, cy - 6], [cx - 4, cy - 9], [cx - 3, cy - 5]], P.lionD);
    g.poly([[cx + 8, cy - 6], [cx + 4, cy - 9], [cx + 3, cy - 5]], P.lionD);
    /* lion muzzle over the brow */
    g.ellipse(cx, cy - 7, 4.6, 2.6, P.lionL);
    g.set(cx - 2, cy - 8, P.eye);
    g.set(cx + 2, cy - 8, P.eye);
    g.set(cx, cy - 6, P.lionD);
    /* paws knotted on the chest */
    g.rect(cx - 7, shY + 1, 15, 2, P.lionD);
    g.circle(cx - 6, shY + 2, 1.6, P.lionL);
    g.circle(cx + 6, shY + 2, 1.6, P.lionL);
  }
  function heroClub(g, P, c) {
    const [hx, hy, tx, ty] = c;
    const mx = hx + (tx - hx) * 0.62, my = hy + (ty - hy) * 0.62;
    g.capsule(hx, hy, mx, my, 1.5, P.woodD);
    g.capsule(mx, my, tx, ty, 2.2, P.woodD);
    g.circle(tx, ty, 3.4, P.woodD);
    g.circle(tx, ty, 2.4, P.wood);
    g.set(tx - 1, ty - 1, P.woodD);
    g.set(tx + 1, ty + 1, P.woodD);
    g.set(tx - 1, ty + 1, P.wood);
    /* leather grip band */
    g.capsule(hx, hy, hx + (tx - hx) * 0.2, hy + (ty - hy) * 0.2, 1.8, P.leather);
  }

  function heroGrid(poseName, lion) {
    const P = PH;
    const o = POSES[poseName] || POSES.idle0;
    const g = new Grid(38, 38);
    if (poseName === 'roll') {
      g.circle(19, 30, 7.4, P.leather);
      g.circle(19, 30, 6, P.skin);
      g.ellipse(16, 28, 4, 3, P.hair);
      g.circle(22, 32, 2.4, P.skinD);
      g.rect(15, 35, 4, 2, P.leatherD);
      g.outline(P.out);
      return pack(g, P, 19, 38, 'hero_roll' + (lion ? '_lion' : ''));
    }
    const bob = o.bob || 0;
    const shY = 18 + bob;
    const hipY = 27 + bob;
    const cy = 10 + bob;
    const cx = 19;

    if (lion) lionCloak(g, P, shY, hipY, cx, cy);
    heroLeg(g, P, 16, hipY, o.legs.back, P.skinD);
    heroArm(g, P, 13, shY - 1, o.arms.back, P.skinD);
    heroLeg(g, P, 21, hipY, o.legs.front, P.skin);
    heroTorso(g, P, shY, hipY);
    heroHead(g, P, cx, cy);
    heroArm(g, P, 24, shY - 1, o.arms.front, P.skin);
    heroClub(g, P, o.club);

    g.outline(P.out);
    return pack(g, P, 19, 35, 'hero_' + poseName + (lion ? '_lion' : ''));
  }

  Art.hero = function (pose, lion) {
    return heroGrid(pose || 'idle0', !!lion);
  };

  Art.preview = function () {
    const out = [];
    for (const p in POSES) out.push([p, heroGrid(p, false)]);
    out.push(['idle_lion', heroGrid('idle0', true)]);
    out.push(['run_lion', heroGrid('run0', true)]);
    out.push(['atk_lion', heroGrid('atk1', true)]);
    return out;
  };

  /* ---------------------------------------------------------
     tiny helper sprites used by the UI / items (all palettes
     resolved by the world file, this one is generic)
     --------------------------------------------------------- */
  Art.solidSprite = function (w, h, color) {
    const g = new Grid(w, h);
    g.rect(0, 0, w, h, 1);
    return pack(g, [null, color], w >> 1, h);
  };
})();
