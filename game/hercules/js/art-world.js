/* =========================================================
   HERCULES · 12 LABORS — world tiles, props, items, faces
   ========================================================= */
(function () {
  'use strict';
  const ROOT = typeof globalThis !== 'undefined' ? globalThis : this;
  const HC = (ROOT.HC = ROOT.HC || {});
  const Art = (HC.Art = HC.Art || {});
  const Grid = Art.Grid;
  const pal = Art.pal;
  const OUT = '#140e16';

  /* =========================================================
     THEMES — one palette per labor
     ========================================================= */
  const THEMES = {
    nemea: {
      name: '네메아 골짜기',
      sky: ['#1b2340', '#2a3a5e', '#4d6a92', '#7d9ac0'],
      far: '#1d2a44', near: '#243a3a', star: '#dfe8ff', moon: '#f4f0d8',
      gTop: '#6f8f4c', gTop2: '#87a85c', gFill: '#5a4028', gDark: '#3d2a18', gStone: '#7a6a56',
      propA: '#c9c0a8', propB: '#8f8674', accent: '#d8c88a',
      kind: 'grass'
    },
    lerna: {
      name: '레르나 늪',
      sky: ['#101c1c', '#172a26', '#22403a', '#3a5c4a'],
      far: '#16241f', near: '#1b2e24', star: '#cfe8d8', moon: '#bcd8c0',
      gTop: '#4f7a42', gTop2: '#618c4c', gFill: '#3a2c1e', gDark: '#241a12',
      propA: '#5a7a4a', propB: '#3a5a34', accent: '#8fc46a',
      kind: 'swamp'
    },
    ceryneia: {
      name: '케리네이아 언덕',
      sky: ['#2a2340', '#5a3a56', '#9a5a5a', '#d98a5a'],
      far: '#3a2a3a', near: '#4a3a2a', star: '#f8e0b0', moon: '#ffe8b8',
      gTop: '#c8a858', gTop2: '#ddc070', gFill: '#7a5a30', gDark: '#4e3820',
      propA: '#7a8a4a', propB: '#5a6a34', accent: '#f0d88a',
      kind: 'gold'
    },
    erymanthus: {
      name: '에리만토스 눈밭',
      sky: ['#2a3a5a', '#5a7a9e', '#9ab4cc', '#d8e8f4'],
      far: '#4a5a74', near: '#5c6e88', star: '#ffffff', moon: '#eef6ff',
      gTop: '#eef4fa', gTop2: '#ffffff', gFill: '#a8bccc', gDark: '#7a8ea0',
      propA: '#cfe0ee', propB: '#9ab0c4', accent: '#7ad0e8',
      kind: 'snow'
    },
    augeas: {
      name: '아우게이아스 외양간',
      sky: ['#5a7a9a', '#7a9ab4', '#a8bccc', '#cdd8dc'],
      far: '#6a7a6a', near: '#7a6a4a', star: '#fff4d0', moon: '#fff0c8',
      gTop: '#a88a52', gTop2: '#c0a068', gFill: '#6e5230', gDark: '#4a3520',
      propA: '#c8b080', propB: '#8a7048', accent: '#8ac8e0',
      kind: 'dirt'
    },
    stymphalos: {
      name: '스팀팔로스 호수',
      sky: ['#20283a', '#3a4a5e', '#8a6a5a', '#d09a5a'],
      far: '#2a3444', near: '#3a4a3a', star: '#f8e0b0', moon: '#ffe0a8',
      gTop: '#5a7a4a', gTop2: '#6e8c56', gFill: '#4a3a26', gDark: '#302418',
      propA: '#6a8a5a', propB: '#3a5a3a', accent: '#a8c8e8',
      kind: 'reeds'
    },
    crete: {
      name: '크레타 궁전',
      sky: ['#3a5a7a', '#6a8aa8', '#a8bccc', '#d8e0e8'],
      far: '#5a6a7a', near: '#7a6a5a', star: '#fff8e0', moon: '#fff4d0',
      gTop: '#c8b090', gTop2: '#dcc8a8', gFill: '#a08868', gDark: '#6e5a40',
      propA: '#d8c8b0', propB: '#a08a70', accent: '#c8452f',
      kind: 'stone'
    },
    diomedes: {
      name: '디오메데스 해안',
      sky: ['#2a3a4a', '#4a5e70', '#7a8e9e', '#a8b8c4'],
      far: '#3a4a58', near: '#4a4a40', star: '#e8f0f8', moon: '#eef4fa',
      gTop: '#6a6a5a', gTop2: '#7e7e6c', gFill: '#4a463a', gDark: '#2e2c24',
      propA: '#8a8474', propB: '#5a5648', accent: '#c8b070',
      kind: 'rock'
    },
    themiscyra: {
      name: '테미스키라 해안',
      sky: ['#2a4a6a', '#4a7a9a', '#8ab0c8', '#c8dce8'],
      far: '#3a5a6a', near: '#6a5a4a', star: '#ffffff', moon: '#f0f8ff',
      gTop: '#8a7a56', gTop2: '#a08e68', gFill: '#5e5040', gDark: '#3c3228',
      propA: '#a89880', propB: '#7a6a56', accent: '#3a6ac8',
      kind: 'cliff'
    },
    erytheia: {
      name: '에리테이아 섬',
      sky: ['#4a1e28', '#8a3428', '#c85e2a', '#e89a4a'],
      far: '#4a2430', near: '#5a2e22', star: '#ffd8a0', moon: '#ffb060',
      gTop: '#8a5a3a', gTop2: '#a4704a', gFill: '#5a3a22', gDark: '#3a2414',
      propA: '#8a6a4a', propB: '#5a4030', accent: '#e8c05a',
      kind: 'red'
    },
    hesperides: {
      name: '헤스페리데스 정원',
      sky: ['#201a38', '#3a2a4e', '#6a4460', '#c8826a'],
      far: '#2a2438', near: '#2f3a2a', star: '#f8f0c0', moon: '#ffe8b0',
      gTop: '#4a7a3a', gTop2: '#5e8e44', gFill: '#3a2a1c', gDark: '#241a10',
      propA: '#e8c46a', propB: '#a88a3a', accent: '#f8e08a',
      kind: 'garden'
    },
    underworld: {
      name: '지하세계',
      sky: ['#08060e', '#120c1c', '#1e1230', '#2e1c46'],
      far: '#140f1e', near: '#1c1428', star: '#8a7ac8', moon: '#a08ae0',
      gTop: '#3a3048', gTop2: '#4a3e5c', gFill: '#241c30', gDark: '#140e1c',
      propA: '#5a4a70', propB: '#3a2e4a', accent: '#6ae0ff',
      kind: 'hell'
    }
  };
  Art.THEMES = THEMES;

  function themePal(t) {
    return pal({
      out: OUT,
      top: t.gTop, top2: t.gTop2, fill: t.gFill, dark: t.gDark, stone: t.gStone || t.gFill,
      propA: t.propA, propB: t.propB, accent: t.accent, white: '#f8f4e8', glass: '#8ad0e8',
      wood: '#8a5a2a', woodD: '#5a3a18', metal: '#c0c8d8', fire: '#f8a838', red: '#c8452f'
    });
  }

  /* ---------- tiles ---------- */
  function groundTile(t, P) {
    const g = new Grid(16, 16);
    g.rect(0, 0, 16, 16, P.fill);
    /* top crust */
    g.rect(0, 0, 16, 4, P.top);
    g.rect(0, 0, 16, 1, P.top2);
    if (t.kind === 'snow' || t.kind === 'grass' || t.kind === 'reeds') {
      g.set(2, 4, P.top); g.set(3, 4, P.top); g.set(9, 4, P.top); g.set(13, 4, P.top);
    } else {
      g.set(1, 4, P.top); g.set(10, 5, P.top);
    }
    /* speckles / pebbles */
    const sp = [[3, 8], [11, 7], [6, 11], [13, 12], [2, 13], [8, 6], [14, 9], [5, 15]];
    sp.forEach(([x, y], i) => g.set(x, y, i % 2 ? P.dark : P.top));
    if (t.kind === 'stone' || t.kind === 'hell') {
      g.rect(0, 7, 16, 1, P.dark);
      g.rect(7, 7, 1, 5, P.dark);
      g.rect(0, 12, 16, 1, P.dark);
      g.rect(12, 12, 1, 4, P.dark);
    }
    if (t.kind === 'snow') {
      g.rect(0, 4, 16, 2, P.top);
      g.set(4, 4, P.white); g.set(12, 3, P.white);
    }
    g.outline(P.out);
    return Art.pack(g, P, 0, 0, 'ground');
  }
  function deepTile(t, P) {
    const g = new Grid(16, 16);
    g.rect(0, 0, 16, 16, P.fill);
    const sp = [[2, 3], [9, 2], [5, 8], [13, 7], [3, 12], [11, 13], [7, 5], [14, 11]];
    sp.forEach(([x, y], i) => g.set(x, y, i % 2 ? P.dark : P.fill));
    if (t.kind === 'stone' || t.kind === 'hell') {
      g.rect(0, 5, 16, 1, P.dark);
      g.rect(6, 5, 1, 6, P.dark);
      g.rect(0, 11, 16, 1, P.dark);
      g.rect(11, 11, 1, 5, P.dark);
    }
    if (t.kind === 'snow') { g.rect(0, 0, 16, 2, P.top); }
    g.outline(P.out);
    return Art.pack(g, P, 0, 0, 'deep');
  }

  function platformTile(t, P) {
    const g = new Grid(16, 16);
    g.rect(0, 0, 16, 16, P.stone);
    g.rect(0, 0, 16, 3, P.top);
    g.rect(0, 3, 16, 1, P.dark);
    g.rect(0, 8, 16, 1, P.dark);
    g.rect(8, 3, 1, 5, P.dark);
    g.rect(4, 8, 1, 8, P.dark);
    g.rect(12, 8, 1, 8, P.dark);
    g.set(2, 5, P.top2); g.set(6, 11, P.top2); g.set(14, 12, P.top2);
    g.outline(P.out);
    return Art.pack(g, P, 0, 0, 'plat');
  }

  /* ---------- props ---------- */
  function propColumn(t, P, broken) {
    const g = new Grid(18, broken ? 30 : 52);
    const h = g.h;
    /* base */
    g.rect(2, h - 4, 14, 4, P.propB);
    g.rect(1, h - 6, 16, 2, P.propA);
    /* shaft */
    g.rect(4, 6, 10, h - 12, P.propA);
    for (let x = 6; x < 14; x += 3) g.rect(x, 6, 1, h - 12, P.propB);
    g.rect(4, 6, 2, h - 12, P.white);
    /* capital */
    if (!broken) {
      g.rect(2, 2, 14, 3, P.propA);
      g.rect(1, 0, 16, 2, P.propB);
      g.rect(4, 5, 10, 2, P.propB);
    } else {
      g.rect(4, 4, 10, 3, P.propB);
      g.set(6, 3, P.propB); g.set(9, 2, P.propB); g.set(12, 4, P.propB);
    }
    g.outline(P.out);
    return Art.pack(g, P, 9, h - 1, 'column');
  }
  function propTree(t, P) {
    const g = new Grid(26, 44);
    g.rect(10, 24, 5, 20, P.wood);
    g.rect(10, 24, 1, 20, P.woodD);
    g.circle(13, 16, 10, P.propB);
    g.circle(9, 12, 7, P.propA);
    g.circle(17, 13, 7, P.propA);
    g.circle(13, 10, 6, P.propA);
    g.rect(6, 16, 4, 1, P.propB);
    g.set(10, 9, P.white);
    g.outline(P.out);
    return Art.pack(g, P, 13, 43, 'tree');
  }
  function propPine(t, P) {
    const g = new Grid(24, 44);
    g.rect(11, 34, 3, 9, P.woodD);
    for (let i = 0; i < 4; i++) {
      const y = 4 + i * 8, w = 4 + i * 2;
      g.poly([[12, y], [12 - w, y + 11], [12 + w, y + 11]], P.propB);
      g.poly([[12, y], [12 - w + 2, y + 11], [12, y + 11]], P.propA);
    }
    g.outline(P.out);
    return Art.pack(g, P, 12, 43, 'pine');
  }
  function propRock(t, P, size) {
    const g = new Grid(size, size - 2);
    g.ellipse(size / 2, size - 5, size / 2 - 1, (size - 6) / 2 + 2, P.propB);
    g.ellipse(size / 2 - 1, size - 7, size / 2 - 3, (size - 10) / 2, P.propA);
    g.set(size - 4, size - 8, P.propB);
    g.outline(P.out);
    return Art.pack(g, P, size / 2, size - 3, 'rock');
  }
  function propReeds(t, P) {
    const g = new Grid(18, 30);
    for (let i = 0; i < 5; i++) {
      const x = 2 + i * 3;
      g.rect(x, 10 + (i % 2) * 3, 1, 19 - (i % 2) * 3, P.propA);
      g.rect(x, 8 + (i % 2) * 3, 2, 4, P.propB);
    }
    g.ellipse(9, 27, 8, 3, P.propB);
    g.outline(P.out);
    return Art.pack(g, P, 9, 29, 'reeds');
  }
  function propStalagmite(t, P) {
    const g = new Grid(16, 34);
    g.poly([[8, 0], [13, 32], [3, 32]], P.propA);
    g.poly([[8, 2], [11, 32], [8, 32]], P.propB);
    g.outline(P.out);
    return Art.pack(g, P, 8, 33, 'stalag');
  }
  function propGoldTree(t, P) {
    const g = new Grid(34, 52);
    g.rect(15, 28, 4, 24, P.woodD);
    g.capsule(17, 30, 9, 20, 1.4, P.woodD);
    g.capsule(17, 30, 25, 19, 1.4, P.woodD);
    g.circle(17, 14, 11, P.propB);
    g.circle(10, 17, 7, P.propA);
    g.circle(24, 17, 7, P.propA);
    g.circle(17, 8, 7, P.propA);
    /* golden apples */
    [[9, 14], [17, 6], [25, 14], [13, 20], [21, 21], [17, 18]].forEach(([x, y]) => {
      g.set(x, y, P.accent);
      g.set(x + 1, y, P.accent);
      g.set(x, y + 1, P.propB);
    });
    g.outline(P.out);
    return Art.pack(g, P, 17, 51, 'goldtree');
  }
  function propBrazier(t, P) {
    const g = new Grid(16, 26);
    g.rect(5, 12, 6, 12, P.propB);
    g.rect(3, 22, 10, 3, P.propB);
    g.ellipse(8, 11, 7, 4, P.propA);
    g.ellipse(8, 10, 5, 2, P.fire);
    g.poly([[8, 2], [11, 8], [5, 8]], P.fire);
    g.set(8, 5, P.white);
    g.outline(P.out);
    return Art.pack(g, P, 8, 25, 'brazier');
  }
  function propGate(t, P, open) {
    const g = new Grid(22, 40);
    g.rect(1, 0, 3, 40, P.stone);
    g.rect(18, 0, 3, 40, P.stone);
    g.rect(0, 0, 22, 4, P.stone);
    if (!open) {
      g.rect(4, 4, 14, 34, P.woodD);
      for (let i = 0; i < 4; i++) g.rect(4, 8 + i * 8, 14, 2, P.wood);
      g.rect(10, 4, 2, 34, P.metal);
    } else {
      g.rect(4, 4, 4, 34, P.woodD);
      g.rect(14, 4, 4, 34, P.woodD);
    }
    g.outline(P.out);
    return Art.pack(g, P, 11, 39, 'gate');
  }
  function propLever(t, P, on) {
    const g = new Grid(14, 22);
    g.rect(4, 14, 6, 7, P.propB);
    g.rect(2, 19, 10, 3, P.propA);
    const lean = on ? -4 : 4;
    g.capsule(7, 14, 7 + lean, 4, 1.6, P.wood);
    g.circle(7 + lean, 4, 2.4, on ? P.accent : P.metal);
    g.outline(P.out);
    return Art.pack(g, P, 7, 21, 'lever');
  }
  function propBones(t, P) {
    const g = new Grid(20, 14);
    g.rect(2, 10, 16, 2, P.white);
    g.circle(4, 8, 2.4, P.white);
    g.circle(16, 8, 2.4, P.white);
    g.rect(8, 6, 3, 3, P.white);
    g.outline(P.out);
    return Art.pack(g, P, 10, 13, 'bones');
  }

  /* =========================================================
     ITEMS
     ========================================================= */
  const ITEMP = pal({
    out: OUT, red: '#e04a3a', redD: '#a02820', white: '#fff4e8', gold: '#f2c84a', goldD: '#b88a1e',
    wood: '#9a6a34', woodD: '#5f3d18', flame: '#f8a838', flameL: '#ffe08a', metal: '#cdd4e2',
    metalD: '#878fa4', bronze: '#c79a3f', cloth: '#c84a3a', blue: '#4a8ad0', green: '#6ac86a',
    bone: '#f0e8d0', dark: '#2a1a24', arrow: '#e8e0c8'
  });
  Art.P.item = ITEMP;

  function heart(size) {
    const g = new Grid(11, 10);
    const rows = ['.##.###.##.', '###########', '###########', '###########', '.#########.', '..#######..', '...#####...', '....###....', '.....#.....'];
    const fill = size === 'empty' ? 'empty' : 'full';
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== '#') continue;
        let c = ITEMP.red;
        if (fill === 'empty') c = ITEMP.dark;
        else if (size === 'half' && x > 5) c = ITEMP.redD;
        g.set(x + 1, y + 1, c);
      }
    });
    g.set(3, 2, fill === 'empty' ? ITEMP.metalD : ITEMP.white);
    if (size === 'half') g.rect(5, 2, 1, 5, ITEMP.red);
    g.outline(OUT);
    return Art.pack(g, ITEMP, 5, 5, 'heart_' + size);
  }
  function apple() {
    const g = new Grid(12, 12);
    g.circle(6, 7, 4.2, ITEMP.gold);
    g.circle(4.5, 5.5, 1.6, ITEMP.flameL);
    g.rect(6, 1, 1, 3, ITEMP.woodD);
    g.rect(7, 1, 3, 1, ITEMP.green);
    g.set(9, 2, ITEMP.green);
    g.outline(OUT);
    return Art.pack(g, ITEMP, 6, 11, 'apple');
  }
  function torch() {
    const g = new Grid(12, 20);
    g.capsule(6, 8, 6, 18, 1.6, ITEMP.wood);
    g.rect(4, 7, 5, 3, ITEMP.woodD);
    g.poly([[6, 0], [9, 5], [6, 8], [3, 5]], ITEMP.flame);
    g.poly([[6, 2], [8, 5], [6, 7], [4, 5]], ITEMP.flameL);
    g.outline(OUT);
    return Art.pack(g, ITEMP, 6, 19, 'torch');
  }
  function rattle() {
    const g = new Grid(12, 16);
    g.capsule(6, 6, 6, 15, 1.4, ITEMP.wood);
    g.circle(6, 5, 4, ITEMP.bronze);
    g.circle(6, 5, 2.4, ITEMP.wood);
    g.set(4, 3, ITEMP.white);
    g.outline(OUT);
    return Art.pack(g, ITEMP, 6, 15, 'rattle');
  }
  function bow() {
    const g = new Grid(14, 20);
    g.capsule(4, 2, 8, 10, 1.2, ITEMP.wood);
    g.capsule(8, 10, 4, 18, 1.2, ITEMP.wood);
    g.line(4, 2, 4, 18, ITEMP.arrow);
    g.set(4, 10, ITEMP.metal);
    g.outline(OUT);
    return Art.pack(g, ITEMP, 6, 19, 'bow');
  }
  function reins() {
    const g = new Grid(16, 14);
    g.capsule(2, 4, 13, 4, 1, ITEMP.cloth);
    g.capsule(13, 4, 13, 10, 1, ITEMP.cloth);
    g.capsule(13, 10, 2, 10, 1, ITEMP.cloth);
    g.circle(2, 4, 1.6, ITEMP.bronze);
    g.circle(2, 10, 1.6, ITEMP.bronze);
    g.outline(OUT);
    return Art.pack(g, ITEMP, 8, 12, 'reins');
  }
  function arrow() {
    const g = new Grid(16, 6);
    g.rect(1, 2, 12, 1, ITEMP.arrow);
    g.poly([[15, 1], [15, 4], [11, 2.5]], ITEMP.metal);
    g.rect(1, 1, 2, 3, ITEMP.cloth);
    g.outline(OUT);
    return Art.pack(g, ITEMP, 8, 3, 'arrow');
  }
  function flame(size) {
    const g = new Grid(size, size + 2);
    const c = size / 2;
    g.poly([[c, 0], [size - 1, size * 0.7], [c, size + 1], [0, size * 0.7]], ITEMP.flame);
    g.poly([[c, size * 0.3], [size * 0.75, size * 0.8], [c, size], [size * 0.25, size * 0.8]], ITEMP.flameL);
    g.outline(OUT);
    return Art.pack(g, ITEMP, c, size, 'flame' + size);
  }
  function clubIcon() {
    const g = new Grid(14, 16);
    g.capsule(3, 14, 10, 4, 2.2, ITEMP.wood);
    g.circle(10, 3, 3, ITEMP.woodD);
    g.outline(OUT);
    return Art.pack(g, ITEMP, 7, 15, 'club');
  }

  /* =========================================================
     PORTRAITS — 40x40 busts for the cutscenes
     ========================================================= */
  const FACE = pal({
    out: OUT, skin: '#f0b184', skinL: '#ffd2a8', skinD: '#bd7745', hair: '#4e2b15', hairL: '#8b5326',
    hairD: '#2e1a0c', grey: '#d8d4c8', greyD: '#a8a496', white: '#fbf6e8', eye: '#2a1a24', red: '#c8452f',
    gold: '#e8c060', goldD: '#a8862c', bronze: '#c79a3f', bronzeL: '#f2d67c', blue: '#3a6ac8',
    blueD: '#24448a', green: '#4a8a5a', cloth: '#e8e0c8', clothD: '#b8ad90', dark: '#2a1a2a',
    purple: '#6a3a7a', purpleD: '#3e2050', steel: '#cfd6e4', steelD: '#8b93a8'
  });

  function bust(o) {
    const P = FACE, g = new Grid(42, 42);
    const cx = 21;
    const robe = P[o.robe] || P.cloth;
    const robe2 = P[o.robe2] || P.clothD;
    const hair = P[o.hair] || P.hair;
    /* shoulders / robe */
    g.poly([[3, 41], [8, 30], [34, 30], [39, 41]], robe);
    g.poly([[13, 31], [21, 36], [29, 31], [30, 41], [12, 41]], robe2);
    g.rect(12, 30, 18, 2, robe);
    /* neck */
    g.rect(cx - 3, 25, 7, 6, P.skinD);
    /* head */
    g.ellipse(cx, 17, 8.4, 9.4, P.skin);
    g.ellipse(cx, 14, 6.4, 4, P.skinL);
    /* ears */
    g.rect(cx - 9, 17, 2, 4, P.skinD);
    g.rect(cx + 8, 17, 2, 4, P.skinD);
    /* hair */
    g.ellipse(cx, 10, 9, 5.6, hair);
    g.rect(cx - 9, 11, 2, 8, hair);
    g.rect(cx + 8, 11, 2, 8, hair);
    /* brows */
    g.rect(cx - 6, 15, 4, 1, P[o.brow] || P.hairD);
    g.rect(cx + 3, 15, 4, 1, P[o.brow] || P.hairD);
    /* eyes */
    g.rect(cx - 6, 16, 3, 2, P.white);
    g.rect(cx + 3, 16, 3, 2, P.white);
    g.set(cx - 5, 16, P.eye);
    g.set(cx + 4, 16, P.eye);
    /* nose */
    g.rect(cx - 1, 18, 2, 3, P.skinD);
    /* mouth */
    g.rect(cx - 3, 23, 6, 1, P[o.mouth] || P.red);
    if (o.beard) {
      const b = P[o.beard];
      g.ellipse(cx, 25, 6.6, 4.4, b);
      g.rect(cx - 4, 22, 9, 1, b);
      g.rect(cx - 5, 21, 2, 4, b);
      g.rect(cx + 4, 21, 2, 4, b);
    }
    if (o.helmet) {
      const hm = P[o.helmet], cr = P[o.crest] || P.red;
      g.ellipse(cx, 9, 10, 7, hm);
      g.rect(cx - 10, 9, 20, 3, hm);
      g.rect(cx - 10, 11, 20, 1, P.steelD);
      g.poly([[cx - 9, 6], [cx - 6, 0], [cx - 3, 6]], cr);
      g.poly([[cx - 3, 6], [cx, -1], [cx + 3, 6]], cr);
      g.poly([[cx + 3, 6], [cx + 6, 0], [cx + 9, 6]], cr);
      g.rect(cx - 1, 12, 2, 5, P.bronze);
    }
    if (o.crown) {
      g.rect(cx - 7, 5, 15, 3, P.gold);
      g.poly([[cx - 7, 5], [cx - 5, 0], [cx - 3, 5]], P.gold);
      g.poly([[cx - 2, 5], [cx, -1], [cx + 2, 5]], P.gold);
      g.poly([[cx + 3, 5], [cx + 5, 0], [cx + 7, 5]], P.gold);
      g.set(cx, 3, P.red);
    }
    if (o.hood) {
      const hd = P[o.hood];
      g.ellipse(cx, 9, 11, 9, hd);
      g.rect(cx - 11, 10, 3, 16, hd);
      g.rect(cx + 9, 10, 3, 16, hd);
      g.poly([[cx - 11, 26], [cx + 11, 26], [cx + 8, 31], [cx - 8, 31]], hd);
    }
    if (o.scar) g.line(cx + 5, 12, cx + 8, 19, P.red);
    g.outline(P.out);
    return Art.pack(g, P, 0, 41, 'bust');
  }

  const FACES = {
    heracles: () => bust({ hair: 'hair', beard: 'hairD', robe: 'clothD', robe2: 'hairD', scar: true }),
    athena: () => bust({ helmet: 'steel', crest: 'red', robe: 'cloth', robe2: 'blue', hair: 'hairD' }),
    eurystheus: () => bust({ crown: true, hair: 'greyD', beard: 'grey', robe: 'purple', robe2: 'purpleD', mouth: 'red' }),
    iolaus: () => bust({ hair: 'hairL', robe: 'green', robe2: 'blueD' }),
    hera: () => bust({ crown: true, hair: 'hairD', robe: 'cloth', robe2: 'goldD', mouth: 'red', brow: 'hairD' }),
    hades: () => bust({ hood: 'purpleD', hair: 'hairD', robe: 'purpleD', robe2: 'dark', mouth: 'purple' }),
    narrator: () => bust({ hood: 'purpleD', robe: 'dark', robe2: 'dark', beard: 'grey', hair: 'grey' })
  };
  Art.FACES = FACES;

  /* =========================================================
     bake + preview registry
     ========================================================= */
  Art.buildWorld = function () {
    const out = { themes: {} };
    for (const key in THEMES) {
      const t = THEMES[key];
      const P = themePal(t);
      out.themes[key] = {
        pal: P,
        ground: groundTile(t, P),
        deep: deepTile(t, P),
        plat: platformTile(t, P),
        column: propColumn(t, P, false),
        columnBroken: propColumn(t, P, true),
        tree: propTree(t, P),
        pine: propPine(t, P),
        rock: propRock(t, P, 18),
        rockBig: propRock(t, P, 26),
        reeds: propReeds(t, P),
        stalag: propStalagmite(t, P),
        goldtree: propGoldTree(t, P),
        brazier: propBrazier(t, P),
        gate: propGate(t, P, false),
        gateOpen: propGate(t, P, true),
        lever: propLever(t, P, false),
        leverOn: propLever(t, P, true),
        bones: propBones(t, P)
      };
    }
    out.items = {
      heartFull: heart('full'),
      heartHalf: heart('half'),
      heartEmpty: heart('empty'),
      apple: apple(),
      torch: torch(),
      rattle: rattle(),
      bow: bow(),
      reins: reins(),
      arrow: arrow(),
      flameS: flame(7),
      flameM: flame(11),
      flameL: flame(16),
      club: clubIcon()
    };
    out.faces = {};
    for (const k in FACES) out.faces[k] = FACES[k]();
    return out;
  };

  if (!Art.preview) Art.preview = function () { return []; };
  const prev2 = Art.preview;
  Art.preview = function () {
    const out = prev2();
    const w = Art.buildWorld();
    out.push(['ground_nemea', w.themes.nemea.ground]);
    out.push(['plat_nemea', w.themes.nemea.plat]);
    out.push(['ground_snow', w.themes.erymanthus.ground]);
    out.push(['ground_hell', w.themes.underworld.ground]);
    out.push(['column', w.themes.nemea.column]);
    out.push(['tree', w.themes.nemea.tree]);
    out.push(['pine', w.themes.erymanthus.pine]);
    out.push(['rock', w.themes.diemeas ? w.themes.diomedes.rock : w.themes.nemea.rock]);
    out.push(['reeds', w.themes.lerna.reeds]);
    out.push(['stalag', w.themes.underworld.stalag]);
    out.push(['goldtree', w.themes.hesperides.goldtree]);
    out.push(['brazier', w.themes.nemea.brazier]);
    out.push(['gate', w.themes.augeas.gate]);
    out.push(['lever', w.themes.augeas.lever]);
    out.push(['heart_full', w.items.heartFull]);
    out.push(['heart_half', w.items.heartHalf]);
    out.push(['heart_empty', w.items.heartEmpty]);
    out.push(['apple', w.items.apple]);
    out.push(['torch', w.items.torch]);
    out.push(['rattle', w.items.rattle]);
    out.push(['bow', w.items.bow]);
    out.push(['reins', w.items.reins]);
    out.push(['flameM', w.items.flameM]);
    out.push(['face_heracles', w.faces.heracles]);
    out.push(['face_athena', w.faces.athena]);
    out.push(['face_eurystheus', w.faces.eurystheus]);
    out.push(['face_iolaus', w.faces.iolaus]);
    out.push(['face_hera', w.faces.hera]);
    out.push(['face_hades', w.faces.hades]);
    return out;
  };
})();
