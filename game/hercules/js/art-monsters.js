/* =========================================================
   HERCULES · 12 LABORS — monsters & bosses (pixel art)
   Every creature is a pixel grid: no canvas, no smoothing.
   ========================================================= */
(function () {
  'use strict';
  const ROOT = typeof globalThis !== 'undefined' ? globalThis : this;
  const HC = (ROOT.HC = ROOT.HC || {});
  const Art = (HC.Art = HC.Art || {});
  const Grid = Art.Grid;
  const pal = Art.pal;

  const OUT = '#180f18';

  /* ---------- palettes ---------- */
  const LION = pal({
    out: OUT, fur: '#d9a441', furD: '#a97a28', furL: '#f0c86a', mane: '#8a5a1e', maneL: '#b9832f',
    nose: '#3a2410', eye: '#f7d24a', eyeD: '#2a1a08', claw: '#f2e6c8', mouth: '#7a2a20'
  });
  const HYD = pal({
    out: OUT, body: '#4f8f42', bodyD: '#2f6030', bodyL: '#7ab858', belly: '#cfd98a',
    eye: '#f7e14a', eyeD: '#26180c', mouth: '#8a2a2a', tooth: '#f4ecd0'
  });
  const HIND = pal({
    out: OUT, fur: '#d9b45a', furD: '#a6822f', furL: '#f4e0a0', hoof: '#3a2a18', eye: '#2a1a08',
    antler: '#f2e2b0'
  });
  const BOAR = pal({
    out: OUT, fur: '#8a5a3a', furD: '#5a3720', furL: '#ab7550', tusk: '#f6ecd2', eye: '#e8c34a',
    hoof: '#2f2014', snout: '#c98f6a'
  });
  const GOLEM = pal({
    out: OUT, body: '#7a5a2c', bodyD: '#4e3717', bodyL: '#9a7a44', eye: '#f2d24a', mouth: '#2a1a08'
  });
  const BIRD = pal({
    out: OUT, body: '#3a4a5a', bodyD: '#22303c', bodyL: '#8fa0b0', beak: '#e8a83a', eye: '#f2e24a', wing: '#6a7a8a'
  });
  const BULL = pal({
    out: OUT, body: '#e8e0d0', bodyD: '#b8ae98', bodyL: '#fbf6e8', horn: '#d8c8a0', hornD: '#a89870',
    eye: '#c8412a', nose: '#6a4a4a', hoof: '#3a3028'
  });
  const HORSE = pal({
    out: OUT, body: '#3a2a2a', bodyD: '#241818', bodyL: '#5a4444', mane: '#161010', eye: '#e24a2a',
    hoof: '#c8b898'
  });
  const AMAZ = pal({
    out: OUT, skin: '#e8b48a', skinD: '#b8805a', hair: '#2a1a14', hairL: '#5a3a24', bronze: '#c89a3f',
    bronzeL: '#f0d47c', cloth: '#b03a4a', clothD: '#7a2232', leather: '#7a5228', white: '#f8f0dc',
    eye: '#2a1a14', wood: '#8a5a2a'
  });
  const DOG = pal({
    out: OUT, fur: '#6a5a4a', furD: '#453a30', furL: '#8a7a66', eye: '#f2c04a', mouth: '#8a2a2a',
    tooth: '#f4ecd0'
  });
  const GIANT = pal({
    out: OUT, skin: '#c08a6a', skinD: '#8a5a42', skinL: '#e0aa84', hair: '#3a2a1a', cloth: '#7a4a2a',
    club: '#6a4a2a', rock: '#8a8a96', rockD: '#5a5a66', eye: '#f2e24a', white: '#f4ecd0'
  });
  const DRAGON = pal({
    out: OUT, body: '#3a7a4a', bodyD: '#1f4a2e', bodyL: '#6aa868', belly: '#d2c46a', eye: '#f2d24a',
    wing: '#2a5a3a', fire: '#f28a2a', tooth: '#f4ecd0'
  });
  const ATLAS = pal({
    out: OUT, skin: '#8fa0b8', skinD: '#5a6a84', skinL: '#c0cee0', hair: '#d8e0f0', cloth: '#4a5a74',
    sky: '#6ab0e0', skyD: '#3a7ab0', star: '#f8f4d0', eye: '#20283a'
  });
  const CERB = pal({
    out: OUT, fur: '#4a3a5a', furD: '#2a1f38', furL: '#6a5580', eye: '#f24a2a', mouth: '#7a2020',
    tooth: '#f4ecd0', fire: '#5ac8f0', fireL: '#a8ecff'
  });
  const SHADE = pal({
    out: OUT, bone: '#d8d0c0', boneD: '#9a9280', cloth: '#3a2a4a', clothD: '#241838', eye: '#6ac8f0',
    blade: '#a8b4c4'
  });

  Art.P.lion = LION; Art.P.hydra = HYD; Art.P.hind = HIND; Art.P.boar = BOAR;
  Art.P.golem = GOLEM; Art.P.bird = BIRD; Art.P.bull = BULL; Art.P.horse = HORSE;
  Art.P.amazon = AMAZ; Art.P.dog = DOG; Art.P.giant = GIANT; Art.P.dragon = DRAGON;
  Art.P.atlas = ATLAS; Art.P.cerb = CERB; Art.P.shade = SHADE;

  /* ---------- shared body parts ---------- */
  function leg(g, P, hx, hy, fx, fy, col, colD, th, bend) {
    const kx = (hx + fx) / 2 + (bend || 0);
    const ky = (hy + fy) / 2;
    g.capsule(hx, hy, kx, ky, th, col);
    g.capsule(kx, ky, fx, fy - 1, th * 0.78, colD);
    g.rect(fx - 2, fy - 1, 4, 2, colD);
    g.set(fx - 2, fy - 1, col);
  }
  function toes(g, P, fx, fy, col) {
    g.rect(fx - 2, fy - 1, 5, 2, col);
    g.set(fx + 2, fy, col);
  }
  function eyeShine(g, P, x, y, col) {
    g.set(x, y, col);
    g.set(x + 0, y - 1, P.out);
  }

  /* =========================================================
     NEMEAN LION  (52x40, ground row 38)
     ========================================================= */
  function lion(frame) {
    const P = LION, g = new Grid(54, 42);
    const gy = 39;
    const step = frame === 1 ? 2 : 0;
    const run = frame === 2;
    /* tail */
    g.capsule(38, 24, 46 + (run ? 2 : 0), 16, 1.6, P.furD);
    g.capsule(46, 16, 49, 12, 1.6, P.fur);
    g.circle(50, 11, 2.6, P.mane);
    /* hind legs */
    leg(g, P, 36, 28, 39 - step, gy, P.furD, P.furD, 3.2, 1);
    leg(g, P, 31, 28, 27 + step, gy, P.fur, P.furD, 3.2, -1);
    /* front legs */
    leg(g, P, 20, 28, 17 - step, gy, P.fur, P.furD, 3, -1);
    leg(g, P, 24, 28, 27 + step * 0.5, gy, P.furD, P.furD, 3, 1);
    /* body */
    g.ellipse(29, 24, 13, 7.4, P.fur);
    g.circle(37, 24, 7.4, P.fur);
    g.ellipse(30, 28, 11, 3, P.furD);
    g.ellipse(28, 21, 9, 2.4, P.furL);
    /* chest + neck */
    g.circle(19, 25, 7.6, P.fur);
    g.capsule(17, 24, 13, 19, 4.6, P.fur);
    /* mane (spiky) */
    const mx = 13, my = 18;
    g.ellipse(mx, my, 9.6, 9.2, P.mane);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const r1 = 8.6, r2 = 11.4 + (i % 2) * 1.4;
      g.poly(
        [
          [mx + Math.cos(a - 0.2) * r1, my + Math.sin(a - 0.2) * r1],
          [mx + Math.cos(a) * r2, my + Math.sin(a) * r2],
          [mx + Math.cos(a + 0.2) * r1, my + Math.sin(a + 0.2) * r1]
        ],
        P.maneL
      );
    }
    g.ellipse(mx, my, 6.6, 6.2, P.mane);
    /* head */
    g.ellipse(mx + 2, my + 1, 7.2, 6.4, P.fur);
    g.ellipse(mx + 7, my + 3, 4.2, 3.2, P.furL);
    g.set(mx + 10, my + 2, P.nose);
    g.set(mx + 10, my + 3, P.nose);
    /* ears */
    g.poly([[mx - 1, my - 8], [mx + 3, my - 11], [mx + 5, my - 7]], P.maneL);
    /* eyes + brows */
    g.rect(mx + 1, my - 2, 3, 1, P.eyeD);
    g.set(mx + 2, my - 1, P.eye);
    g.rect(mx + 5, my - 2, 2, 1, P.eyeD);
    g.set(mx + 6, my - 1, P.eye);
    /* muzzle + mouth */
    g.rect(mx + 5, my + 6, 6, 1, P.nose);
    if (frame === 3) {
      /* roaring */
      g.ellipse(mx + 8, my + 7, 3.4, 2.6, P.mouth);
      g.set(mx + 6, my + 6, P.claw);
      g.set(mx + 6, my + 8, P.claw);
      g.set(mx + 9, my + 6, P.claw);
    }
    /* paws claws */
    [[17, gy], [27, gy], [39 - step, gy], [27 + step, gy]].forEach(([fx, fy]) => {
      g.set(fx + 2, fy, P.claw);
      g.set(fx - 2, fy, P.claw);
    });
    g.outline(P.out);
    return Art.pack(g, P, 27, gy, 'lion' + frame);
  }

  /* =========================================================
     HYDRA (64x56, ground 54) — three necks
     ========================================================= */
  function hydra(frame) {
    const P = HYD, g = new Grid(66, 58);
    const gy = 55;
    /* body / coils */
    g.ellipse(42, 44, 17, 9, P.body);
    g.ellipse(42, 48, 15, 4, P.bodyD);
    g.ellipse(40, 41, 12, 2.6, P.bodyL);
    g.capsule(28, 47, 20, 50, 5, P.bodyD);
    g.capsule(20, 50, 26, 53, 4.4, P.body);
    /* belly plates */
    for (let i = 0; i < 5; i++) g.rect(36 + i * 3, 46 + (i % 2), 2, 1, P.belly);
    /* legs */
    leg(g, P, 30, 46, 26, gy, P.bodyD, P.bodyD, 2.6, -1);
    leg(g, P, 48, 46, 52, gy, P.body, P.bodyD, 2.6, 1);
    /* necks: [x,y of head] */
    const sway = frame === 1 ? 2 : frame === 2 ? -2 : 0;
    const heads = [
      [23, 13 + sway],
      [35, 7 - sway],
      [47, 15 + sway * 0.5]
    ];
    const baseY = 36;
    heads.forEach(([hx, hy], i) => {
      const bx = 32 + i * 8, by = baseY;
      const mx = (bx + hx) / 2 + (i === 0 ? -5 : i === 2 ? 5 : 0);
      const my = (by + hy) / 2 + 2;
      g.capsule(bx, by, mx, my, 4.2, P.body);
      g.capsule(mx, my, hx, hy + 2, 3.4, P.body);
      g.capsule(bx, by - 1, mx, my, 1.6, P.bodyL);
      /* head */
      g.ellipse(hx, hy, 6, 4.6, P.body);
      g.ellipse(hx + 2, hy + 2, 3.6, 2.4, P.bodyL);
      /* jaw */
      if (frame === 2) {
        g.rect(hx, hy + 4, 8, 3, P.mouth);
        g.set(hx + 1, hy + 4, P.tooth);
        g.set(hx + 4, hy + 6, P.tooth);
        g.set(hx + 7, hy + 4, P.tooth);
      } else {
        g.rect(hx + 1, hy + 4, 6, 1, P.mouth);
      }
      /* eye */
      g.set(hx + 1, hy - 1, P.eyeD);
      g.set(hx + 2, hy - 1, P.eye);
      g.set(hx + 3, hy - 1, P.eye);
      /* crest */
      g.poly([[hx - 4, hy - 2], [hx - 7, hy - 6], [hx - 1, hy - 5]], P.bodyD);
    });
    g.outline(P.out);
    return Art.pack(g, P, 34, gy, 'hydra' + frame);
  }

  /* =========================================================
     CERYNEIAN HIND (46x36, ground 34)
     ========================================================= */
  function hind(frame) {
    const P = HIND, g = new Grid(48, 38);
    const gy = 35;
    const step = frame === 1 ? 3 : frame === 2 ? -1 : 0;
    const jump = frame === 3;
    /* tail */
    g.poly([[33, 14], [38, 10], [36, 18]], P.furL);
    /* hind legs (long) */
    leg(g, P, 32, 20, 34 - step, gy, P.furD, P.furD, 1.8, 1);
    leg(g, P, 28, 20, 24 + step, gy, P.fur, P.furD, 1.8, -1);
    /* front legs */
    leg(g, P, 17, 20, 14 - step, gy, P.fur, P.furD, 1.6, -1);
    leg(g, P, 21, 20, 24 + step * 0.6, gy, P.furD, P.furD, 1.6, 1);
    /* body */
    g.ellipse(25, 17, 10, 5, P.fur);
    g.ellipse(25, 19, 8, 2, P.furD);
    g.ellipse(24, 15, 7, 1.6, P.furL);
    /* neck */
    g.capsule(16, 17, 11, 9, 3, P.fur);
    /* head */
    g.ellipse(9, 8, 4.2, 3, P.fur);
    g.ellipse(6, 10, 2.4, 1.8, P.furL);
    g.set(4, 9, P.hoof);
    g.set(10, 6, P.eye);
    g.rect(10, 7, 2, 1, P.furD);
    /* ears */
    g.poly([[9, 4], [12, 1], [14, 5]], P.fur);
    g.poly([[6, 4], [3, 1], [2, 5]], P.furL);
    /* golden antlers */
    g.capsule(9, 3, 7, -2 + 1, 0.8, P.antler);
    g.capsule(7, 1, 4, 0, 0.8, P.antler);
    g.capsule(11, 2, 14, -1, 0.8, P.antler);
    g.capsule(13, 1, 16, 2, 0.8, P.antler);
    if (jump) {
      g.capsule(10, 2, 9, 5, 0.6, P.antler);
    }
    g.outline(P.out);
    return Art.pack(g, P, 24, gy, 'hind' + frame);
  }

  /* =========================================================
     ERYMANTHIAN BOAR (48x34, ground 32)
     ========================================================= */
  function boar(frame) {
    const P = BOAR, g = new Grid(50, 36);
    const gy = 33;
    const step = frame === 1 ? 2 : 0;
    /* tail */
    g.capsule(40, 18, 45, 13, 1.2, P.furD);
    /* legs */
    leg(g, P, 34, 22, 36 - step, gy, P.furD, P.furD, 2.6, 1);
    leg(g, P, 28, 22, 25 + step, gy, P.fur, P.furD, 2.6, -1);
    leg(g, P, 17, 22, 14 - step, gy, P.fur, P.furD, 2.4, -1);
    leg(g, P, 21, 22, 24 + step * 0.5, gy, P.furD, P.furD, 2.4, 1);
    /* body: bulky hump */
    g.ellipse(27, 17, 13, 8.4, P.fur);
    g.ellipse(28, 13, 10, 4, P.furL);
    g.ellipse(27, 22, 11, 2.4, P.furD);
    /* bristles */
    for (let i = 0; i < 6; i++) {
      const bx = 20 + i * 3, by = 9 + (i % 2);
      g.poly([[bx, by], [bx + 1, by - 3], [bx + 2, by]], P.furD);
    }
    /* head low + snout */
    g.ellipse(15, 20, 7, 6, P.fur);
    g.ellipse(9, 23, 4, 3, P.snout);
    g.set(6, 22, P.hoof);
    g.set(6, 24, P.hoof);
    /* tusks */
    g.capsule(9, 25, 6, 29, 1, P.tusk);
    g.capsule(11, 25, 13, 29, 1, P.tusk);
    /* eyes */
    g.set(14, 17, P.eye);
    g.set(15, 17, P.hoof);
    /* ears */
    g.poly([[16, 13], [20, 11], [19, 16]], P.furD);
    g.outline(P.out);
    return Art.pack(g, P, 26, gy, 'boar' + frame);
  }

  /* =========================================================
     DUNG GOLEM (26x30)
     ========================================================= */
  function golem(frame) {
    const P = GOLEM, g = new Grid(28, 32);
    const gy = 30;
    const lift = frame === 1 ? 1 : 0;
    /* legs */
    g.rect(9, 22, 4, 8, P.bodyD);
    g.rect(16, 22, 4, 8, P.bodyD);
    /* body lump */
    g.ellipse(14, 15 + lift, 9.5, 9, P.body);
    g.ellipse(16, 13 + lift, 5, 3.4, P.bodyL);
    g.ellipse(12, 20 + lift, 6, 2.6, P.bodyD);
    /* arms */
    g.capsule(5, 13 + lift, 3, 21, 2.6, P.body);
    g.capsule(23, 13 + lift, 25, 20, 2.6, P.bodyD);
    /* drips */
    g.set(8, 24, P.bodyD);
    g.set(19, 23, P.bodyD);
    /* eyes */
    g.rect(10, 12 + lift, 2, 2, P.eye);
    g.rect(17, 12 + lift, 2, 2, P.eye);
    g.set(11, 13 + lift, P.mouth);
    g.set(18, 13 + lift, P.mouth);
    g.rect(12, 18 + lift, 5, 1, P.mouth);
    g.outline(P.out);
    return Art.pack(g, P, 14, gy, 'golem' + frame);
  }

  /* =========================================================
     STYMPHALIAN BIRD (26x22)
     ========================================================= */
  function bird(frame) {
    const P = BIRD, g = new Grid(28, 24);
    const flap = frame === 1;
    const dive = frame === 2;
    /* body */
    g.ellipse(14, 13, 5.4, 4.4, P.body);
    g.ellipse(13, 11, 3.4, 1.6, P.bodyL);
    /* tail */
    g.poly([[18, 12], [24, 8], [23, 15]], P.bodyD);
    /* head */
    g.circle(8, 9, 3.4, P.body);
    g.poly([[5, 9], [1, 10], [5, 11]], P.beak);
    g.set(7, 8, P.eye);
    /* wings */
    if (flap) {
      g.poly([[13, 9], [10, 1], [18, 6]], P.wing);
      g.poly([[15, 12], [22, 5], [21, 13]], P.bodyD);
    } else if (dive) {
      g.poly([[13, 10], [6, 2], [17, 8]], P.wing);
      g.poly([[14, 12], [21, 20], [20, 12]], P.bodyD);
    } else {
      g.poly([[13, 10], [11, 4], [18, 9]], P.wing);
      g.poly([[14, 12], [20, 10], [19, 15]], P.bodyD);
    }
    /* feet */
    g.set(12, 18, P.beak);
    g.set(15, 18, P.beak);
    if (dive) {
      g.capsule(10, 16, 8, 20, 1, P.bodyD);
      g.capsule(16, 16, 18, 20, 1, P.bodyD);
    }
    g.outline(P.out);
    return Art.pack(g, P, 14, 18, 'bird' + frame);
  }

  /* =========================================================
     CRETAN BULL (50x36, ground 34)
     ========================================================= */
  function bull(frame) {
    const P = BULL, g = new Grid(52, 38);
    const gy = 35;
    const step = frame === 1 ? 3 : 0;
    /* tail */
    g.capsule(43, 18, 49, 22, 1.2, P.bodyD);
    g.circle(50, 23, 1.8, P.bodyD);
    /* legs */
    leg(g, P, 36, 24, 38 - step, gy, P.bodyD, P.bodyD, 2.8, 1);
    leg(g, P, 30, 24, 27 + step, gy, P.body, P.bodyD, 2.8, -1);
    leg(g, P, 18, 24, 15 - step, gy, P.body, P.bodyD, 2.6, -1);
    leg(g, P, 22, 24, 27 + step * 0.5, gy, P.bodyD, P.bodyD, 2.6, 1);
    /* body */
    g.ellipse(29, 19, 14, 8, P.body);
    g.ellipse(29, 14, 11, 3, P.bodyL);
    g.ellipse(29, 24, 12, 2.4, P.bodyD);
    /* shoulder hump */
    g.circle(20, 16, 6, P.body);
    /* neck + head lowered */
    g.capsule(17, 17, 10, 22, 5, P.body);
    g.ellipse(8, 23, 6.4, 5, P.body);
    g.ellipse(5, 26, 3.2, 2.6, P.nose);
    g.set(4, 25, P.hoof);
    /* horns */
    g.capsule(7, 19, 2, 14, 1.4, P.horn);
    g.capsule(2, 14, 4, 11, 1.2, P.horn);
    g.capsule(12, 18, 16, 12, 1.4, P.horn);
    g.capsule(16, 12, 14, 9, 1.2, P.horn);
    /* eyes */
    g.set(9, 21, P.hoof);
    g.set(10, 21, P.eye);
    /* nostrils */
    g.set(3, 27, P.hoof);
    g.outline(P.out);
    return Art.pack(g, P, 28, gy, 'bull' + frame);
  }

  /* =========================================================
     DIOMEDES' MARE (46x38, ground 36)
     ========================================================= */
  function mare(frame) {
    const P = HORSE, g = new Grid(48, 40);
    const gy = 37;
    const step = frame === 1 ? 3 : 0;
    /* tail */
    g.capsule(34, 16, 41, 20, 2, P.mane);
    g.capsule(41, 20, 42, 26, 1.6, P.mane);
    /* legs */
    leg(g, P, 30, 22, 32 - step, gy, P.bodyD, P.bodyD, 1.8, 1);
    leg(g, P, 27, 22, 24 + step, gy, P.body, P.bodyD, 1.8, -1);
    leg(g, P, 16, 22, 13 - step, gy, P.body, P.bodyD, 1.6, -1);
    leg(g, P, 19, 22, 23 + step * 0.5, gy, P.bodyD, P.bodyD, 1.6, 1);
    /* body */
    g.ellipse(24, 19, 10.5, 5.6, P.body);
    g.ellipse(24, 22, 8, 2, P.bodyD);
    g.ellipse(22, 16, 7, 1.4, P.bodyL);
    /* neck + head */
    g.capsule(15, 18, 10, 9, 3.4, P.body);
    g.ellipse(8, 8, 4.6, 3, P.body);
    g.ellipse(4, 10, 2.6, 1.8, P.bodyD);
    g.set(2, 9, P.hoof);
    /* mane */
    g.capsule(16, 15, 11, 6, 1.6, P.mane);
    g.capsule(15, 12, 9, 5, 1.2, P.mane);
    /* ears */
    g.poly([[8, 4], [9, 0], [12, 4]], P.body);
    /* eye: burning red */
    g.set(9, 7, P.eye);
    g.set(10, 7, P.eye);
    /* teeth */
    g.rect(4, 11, 4, 1, '#f4ecd0');
    g.outline(P.out);
    return Art.pack(g, P, 23, gy, 'mare' + frame);
  }

  /* =========================================================
     AMAZON (Hippolyte) — 32x40, ground 38
     ========================================================= */
  function amazon(frame) {
    const P = AMAZ, g = new Grid(34, 42);
    const gy = 39;
    const atk = frame === 1;
    /* legs */
    g.capsule(15, 26, 13, 32, 2, P.skin);
    g.capsule(13, 32, 12, gy - 1, 1.7, P.skinD);
    g.rect(10, gy - 1, 5, 2, P.leather);
    g.capsule(19, 26, 21, 32, 2, P.skin);
    g.capsule(21, 32, 22, gy - 1, 1.7, P.skinD);
    g.rect(20, gy - 1, 5, 2, P.leather);
    /* cape */
    g.poly([[12, 16], [4, 22], [3, 34], [10, 30], [13, 22]], P.clothD);
    /* torso armour */
    g.poly([[11, 15], [23, 15], [22, 27], [12, 27]], P.bronze);
    g.rect(14, 17, 6, 2, P.bronzeL);
    g.rect(12, 24, 10, 2, P.cloth);
    g.rect(12, 27, 10, 3, P.cloth);
    /* shield arm (left) */
    g.circle(8, 21, 5.2, P.bronzeL);
    g.circle(8, 21, 3.6, P.bronze);
    g.circle(8, 21, 1.4, P.cloth);
    /* spear arm (right) */
    if (atk) {
      g.capsule(24, 17, 29, 20, 1.7, P.skinD);
      g.capsule(29, 20, 30, 22, 1.5, P.skin);
    } else {
      g.capsule(24, 17, 27, 23, 1.7, P.skin);
      g.capsule(27, 23, 26, 27, 1.5, P.skin);
    }
    /* spear */
    if (atk) {
      g.capsule(24, 24, 33, 12, 0.9, P.wood);
      g.poly([[33, 12], [32, 6], [35, 10]], P.bronzeL);
    } else {
      g.capsule(26, 30, 30, 4, 0.9, P.wood);
      g.poly([[30, 4], [28, 0], [32, 2]], P.bronzeL);
    }
    /* head */
    g.circle(17, 10, 4.2, P.skin);
    g.ellipse(17, 6, 4.6, 3, P.hair);
    g.rect(13, 8, 1, 5, P.hair);
    g.rect(21, 8, 1, 5, P.hair);
    g.set(16, 10, P.eye);
    g.set(19, 10, P.eye);
    /* helmet crest */
    g.poly([[13, 5], [17, 0], [21, 5]], P.cloth);
    g.rect(12, 6, 11, 1, P.bronze);
    g.outline(P.out);
    return Art.pack(g, P, 17, gy, 'amazon' + frame);
  }

  /* =========================================================
     ORTHRUS — two headed hound (48x34, ground 32)
     ========================================================= */
  function orthrus(frame) {
    const P = DOG, g = new Grid(50, 36);
    const gy = 33;
    const step = frame === 1 ? 2 : 0;
    /* tail */
    g.capsule(40, 18, 46, 12, 1.4, P.furD);
    /* legs */
    leg(g, P, 34, 22, 36 - step, gy, P.furD, P.furD, 2.8, 1);
    leg(g, P, 29, 22, 26 + step, gy, P.fur, P.furD, 2.8, -1);
    leg(g, P, 18, 22, 15 - step, gy, P.fur, P.furD, 2.6, -1);
    leg(g, P, 22, 22, 26 + step * 0.5, gy, P.furD, P.furD, 2.6, 1);
    /* body */
    g.ellipse(28, 18, 13, 7, P.fur);
    g.ellipse(28, 22, 11, 2, P.furD);
    g.ellipse(27, 14, 9, 2, P.furL);
    /* two necks + heads */
    const heads = [[10, 14], [17, 8]];
    heads.forEach(([hx, hy], i) => {
      g.capsule(19 + i * 6, 16, hx, hy + 2, 3, P.fur);
      g.ellipse(hx, hy, 4.6, 3.8, P.fur);
      g.ellipse(hx + 3, hy + 2, 2.6, 1.8, P.furL);
      g.set(hx + 5, hy + 1, P.furD);
      /* ears */
      g.poly([[hx - 3, hy - 4], [hx - 1, hy - 8], [hx + 1, hy - 4]], P.furD);
      /* eyes */
      g.set(hx + 1, hy - 1, P.eye);
      g.set(hx + 2, hy - 1, P.out);
      /* fangs */
      g.set(hx + 4, hy + 3, P.tooth);
      g.set(hx + 2, hy + 3, P.tooth);
    });
    g.outline(P.out);
    return Art.pack(g, P, 28, gy, 'orthrus' + frame);
  }

  /* =========================================================
     GERYON — three headed giant (58x62, ground 60)
     ========================================================= */
  function geryon(frame) {
    const P = GIANT, g = new Grid(60, 64);
    const gy = 61;
    const swing = frame === 1 ? 3 : 0;
    /* legs */
    g.capsule(24, 44, 20, 54, 5, P.skin);
    g.capsule(20, 54, 19, gy - 1, 4, P.skinD);
    g.rect(15, gy - 2, 9, 3, P.cloth);
    g.capsule(34, 44, 38, 54, 5, P.skin);
    g.capsule(38, 54, 39, gy - 1, 4, P.skinD);
    g.rect(35, gy - 2, 9, 3, P.cloth);
    /* torso */
    g.poly([[18, 24], [41, 24], [39, 46], [20, 46]], P.skin);
    g.ellipse(29, 32, 9, 5, P.skinL);
    g.rect(20, 42, 19, 4, P.cloth);
    /* arms */
    g.capsule(18, 26, 11, 36 + swing, 4.4, P.skin);
    g.capsule(11, 36 + swing, 8, 44 + swing, 3.6, P.skinD);
    g.circle(8, 45 + swing, 3.4, P.skin);
    g.capsule(41, 26, 49, 33 - swing, 4.4, P.skin);
    g.capsule(49, 33 - swing, 52, 40 - swing, 3.6, P.skinD);
    /* rock in right hand */
    g.ellipse(53, 41 - swing, 4.4, 3.6, P.rock);
    g.set(52, 40 - swing, P.rockD);
    /* three necks + heads */
    const heads = [[17, 12], [29, 7], [41, 12]];
    heads.forEach(([hx, hy]) => {
      g.capsule(hx + (29 - hx) * 0.5, 25, hx, hy + 3, 3.4, P.skinD);
      g.circle(hx, hy, 5, P.skin);
      g.ellipse(hx, hy - 3, 5.2, 2.6, P.hair);
      g.rect(hx - 4, hy - 2, 9, 1, P.hair);
      g.set(hx - 2, hy + 1, P.eye);
      g.set(hx + 2, hy + 1, P.eye);
      g.rect(hx - 2, hy + 4, 5, 1, P.skinD);
    });
    /* belt buckle */
    g.rect(27, 42, 5, 4, P.rock);
    g.outline(P.out);
    return Art.pack(g, P, 29, gy, 'geryon' + frame);
  }

  /* =========================================================
     LADON — dragon guardian (66x46, ground 44)
     ========================================================= */
  function ladon(frame) {
    const P = DRAGON, g = new Grid(68, 48);
    const gy = 45;
    const breath = frame === 2;
    const sway = frame === 1 ? 2 : 0;
    /* coiled body */
    g.capsule(44, 40, 30, 43, 5, P.bodyD);
    g.ellipse(40, 36, 14, 7, P.body);
    g.ellipse(40, 39, 12, 3, P.bodyD);
    for (let i = 0; i < 6; i++) g.set(34 + i * 3, 33, P.belly);
    /* legs / claws */
    g.capsule(30, 38, 26, gy, 2.6, P.body);
    g.rect(23, gy - 1, 5, 2, P.body);
    g.capsule(40, 40, 44, gy, 2.6, P.bodyD);
    g.rect(42, gy - 1, 5, 2, P.bodyD);
    /* wing */
    g.poly([[44, 28], [58, 6], [62, 30]], P.wing);
    g.poly([[46, 28], [55, 14], [56, 30]], P.bodyD);
    /* neck rising to head */
    g.capsule(32, 32, 22, 22 + sway, 4, P.body);
    g.capsule(22, 22 + sway, 15, 14 + sway, 3.4, P.body);
    g.capsule(32, 32, 22, 22 + sway, 1.4, P.bodyL);
    /* head */
    const hx = 13, hy = 12 + sway;
    g.ellipse(hx, hy, 6.4, 4.6, P.body);
    g.ellipse(hx - 5, hy + 2, 4, 2.4, P.bodyL);
    g.set(hx - 8, hy + 1, P.out);
    /* jaw */
    if (breath) {
      g.rect(hx - 8, hy + 4, 7, 3, P.mouth || '#6a2a2a');
      g.poly([[hx - 9, hy + 6], [hx - 16, hy + 10], [hx - 7, hy + 9]], P.fire);
    } else {
      g.rect(hx - 8, hy + 4, 6, 1, P.bodyD);
    }
    g.set(hx - 6, hy + 3, P.tooth);
    /* eye */
    g.rect(hx + 1, hy - 1, 2, 2, P.eye);
    g.set(hx + 1, hy, P.out);
    /* horns */
    g.capsule(hx + 2, hy - 4, hx + 1, hy - 9, 1.2, P.belly);
    g.capsule(hx + 5, hy - 3, hx + 8, hy - 7, 1.2, P.belly);
    g.outline(P.out);
    return Art.pack(g, P, 40, gy, 'ladon' + frame);
  }

  /* =========================================================
     ATLAS — 48x64 holding the sky
     ========================================================= */
  function atlas(frame) {
    const P = ATLAS, g = new Grid(50, 66);
    const gy = 63;
    /* legs */
    g.capsule(19, 46, 15, 56, 5, P.skin);
    g.capsule(15, 56, 14, gy - 1, 4, P.skinD);
    g.rect(10, gy - 2, 9, 3, P.cloth);
    g.capsule(31, 46, 35, 56, 5, P.skin);
    g.capsule(35, 56, 36, gy - 1, 4, P.skinD);
    g.rect(32, gy - 2, 9, 3, P.cloth);
    /* torso */
    g.poly([[15, 26], [35, 26], [33, 48], [17, 48]], P.skin);
    g.ellipse(25, 34, 7, 4, P.skinL);
    g.rect(17, 44, 16, 3, P.cloth);
    /* arms raised to the sky */
    g.capsule(15, 28, 9, 18, 4.4, P.skin);
    g.capsule(9, 18, 7, 9, 3.6, P.skinD);
    g.capsule(35, 28, 41, 18, 4.4, P.skin);
    g.capsule(41, 18, 43, 9, 3.6, P.skinD);
    g.circle(7, 7, 3.4, P.skin);
    g.circle(43, 7, 3.4, P.skin);
    /* the sky he holds */
    g.ellipse(25, 6, 22, 5, P.skyD);
    g.ellipse(25, 5, 21, 4, P.sky);
    for (let i = 0; i < 10; i++) {
      const sx = 6 + i * 4, sy = 3 + (i % 3);
      if (i % 2 === 0) g.set(sx, sy, P.star);
    }
    /* head */
    g.circle(25, 16, 5.6, P.skin);
    g.ellipse(25, 12, 6, 3, P.hair);
    g.rect(21, 14, 1, 6, P.hair);
    g.rect(29, 14, 1, 6, P.hair);
    g.rect(24, 22, 5, 2, P.hair);
    g.set(23, 16, P.eye);
    g.set(28, 16, P.eye);
    g.rect(24, 19, 4, 1, P.skinD);
    g.outline(P.out);
    return Art.pack(g, P, 25, gy, 'atlas' + frame);
  }

  /* =========================================================
     CERBERUS — three headed hound of Hades (68x50, ground 48)
     ========================================================= */
  function cerberus(frame) {
    const P = CERB, g = new Grid(70, 52);
    const gy = 49;
    const step = frame === 1 ? 3 : 0;
    const breath = frame === 2;
    /* tail: serpent */
    g.capsule(52, 26, 62, 18, 2.2, P.furD);
    g.capsule(62, 18, 65, 10, 1.8, P.fur);
    g.poly([[65, 10], [69, 8], [66, 14]], P.fur);
    /* legs */
    leg(g, P, 44, 32, 47 - step, gy, P.furD, P.furD, 4, 1);
    leg(g, P, 37, 32, 34 + step, gy, P.fur, P.furD, 4, -1);
    leg(g, P, 22, 32, 18 - step, gy, P.fur, P.furD, 3.6, -1);
    leg(g, P, 27, 32, 33 + step * 0.5, gy, P.furD, P.furD, 3.6, 1);
    /* body */
    g.ellipse(36, 26, 17, 10, P.fur);
    g.ellipse(36, 32, 14, 3, P.furD);
    g.ellipse(34, 20, 12, 3, P.furL);
    /* mane of serpents along the back */
    for (let i = 0; i < 5; i++) {
      const sx = 26 + i * 5, sy = 16 - (i % 2);
      g.poly([[sx, sy], [sx + 1, sy - 5], [sx + 3, sy]], P.furD);
      g.set(sx + 1, sy - 5, P.eye);
    }
    /* three heads */
    const heads = [
      [14, 20],
      [22, 10],
      [30, 19]
    ];
    heads.forEach(([hx, hy], i) => {
      g.capsule(24 + i * 4, 22, hx, hy + 3, 4, P.furD);
      g.ellipse(hx, hy, 6, 4.8, P.fur);
      g.ellipse(hx - 4, hy + 2, 3.6, 2.4, P.furL);
      /* ears */
      g.poly([[hx + 1, hy - 5], [hx + 4, hy - 9], [hx + 6, hy - 4]], P.furD);
      /* eyes: hellfire */
      g.rect(hx - 3, hy - 1, 2, 2, P.eye);
      g.rect(hx + 2, hy - 1, 2, 2, P.eye);
      /* jaws */
      if (breath && i === 1) {
        g.rect(hx - 6, hy + 4, 12, 4, P.mouth);
        g.poly([[hx - 7, hy + 5], [hx - 1, hy + 12], [hx + 3, hy + 6]], P.fire);
        g.poly([[hx - 4, hy + 6], [hx + 1, hy + 13], [hx + 4, hy + 6]], P.fireL);
      } else {
        g.rect(hx - 5, hy + 4, 10, 2, P.mouth);
        g.set(hx - 4, hy + 4, P.tooth);
        g.set(hx - 1, hy + 5, P.tooth);
        g.set(hx + 3, hy + 4, P.tooth);
      }
    });
    g.outline(P.out);
    return Art.pack(g, P, 36, gy, 'cerberus' + frame);
  }

  /* =========================================================
     SHADE — underworld soldier (30x36)
     ========================================================= */
  function shade(frame) {
    const P = SHADE, g = new Grid(32, 38);
    const gy = 35;
    const swing = frame === 1;
    /* legs */
    g.capsule(14, 24, 12, 29, 1.8, P.boneD);
    g.capsule(12, 29, 11, gy - 1, 1.6, P.boneD);
    g.capsule(18, 24, 20, 29, 1.8, P.boneD);
    g.capsule(20, 29, 21, gy - 1, 1.6, P.boneD);
    /* ribcage / torso */
    g.poly([[11, 15], [21, 15], [20, 25], [12, 25]], P.bone);
    for (let i = 0; i < 3; i++) g.rect(12, 17 + i * 2, 8, 1, P.boneD);
    g.rect(12, 20, 8, 1, P.cloth);
    /* cloak */
    g.poly([[11, 14], [21, 14], [25, 30], [16, 27], [7, 30]], P.cloth);
    g.rect(11, 14, 10, 2, P.clothD);
    /* skull */
    g.circle(16, 9, 4.4, P.bone);
    g.rect(14, 12, 5, 2, P.bone);
    g.set(14, 9, P.eye);
    g.set(18, 9, P.eye);
    g.rect(15, 12, 3, 1, P.boneD);
    /* arms + blade */
    g.capsule(11, 17, 8, 22, 1.6, P.boneD);
    if (swing) {
      g.capsule(21, 17, 26, 20, 1.6, P.bone);
      g.capsule(26, 20, 30, 12, 1.2, P.blade);
      g.poly([[30, 12], [31, 8], [28, 11]], P.blade);
    } else {
      g.capsule(21, 17, 24, 23, 1.6, P.bone);
      g.capsule(24, 23, 28, 30, 1.2, P.blade);
    }
    g.outline(P.out);
    return Art.pack(g, P, 16, gy, 'shade' + frame);
  }

  /* ---------- exports ---------- */
  const frames = {
    lion: [0, 1, 2, 3],
    hydra: [0, 1, 2],
    hind: [0, 1, 2, 3],
    boar: [0, 1],
    golem: [0, 1],
    bird: [0, 1, 2],
    bull: [0, 1],
    mare: [0, 1],
    amazon: [0, 1],
    orthrus: [0, 1],
    geryon: [0, 1],
    ladon: [0, 1, 2],
    atlas: [0],
    cerberus: [0, 1, 2],
    shade: [0, 1]
  };
  const fns = { lion, hydra, hind, boar, golem, bird, bull, mare, amazon, orthrus, geryon, ladon, atlas, cerberus, shade };
  Art.monster = function (name, frame) {
    const f = fns[name];
    if (!f) return null;
    return f(frame || 0);
  };
  Art.monsterFrames = frames;

  Art.buildMonsters = function () {
    const out = {};
    for (const name in frames) out[name] = frames[name].map((f) => fns[name](f));
    return out;
  };

  const prevPreview = Art.preview;
  Art.preview = function () {
    const out = prevPreview ? prevPreview() : [];
    for (const name in frames) frames[name].forEach((f) => out.push([name + '_' + f, fns[name](f)]));
    return out;
  };
})();
