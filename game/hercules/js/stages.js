/* =========================================================
   HERCULES · 12 LABORS — the twelve labors
   ========================================================= */
(function () {
  'use strict';
  const HC = (window.HC = window.HC || {});
  const G = (HC.G = HC.G || {});

  const GY = () => G.GROUND_Y;

  function edgeWalls(S) {
    S.walls = true;
  }

  /* ---------------------------------------------------------
     1. NEMEA
     --------------------------------------------------------- */
  const L1 = {
    id: 1,
    name: '네메아의 사자',
    sub: '네메아 골짜기',
    theme: 'nemea',
    width: 1320,
    startX: 48,
    objective: '사자를 몽둥이로 기절시켜 제압',
    tool: 'bow',
    toolName: '활 (사자에게 통하지 않는다)',
    bossAt: 720,
    arena: true,
    bossKind: 1,
    intro: [
      { face: 'eurystheus', who: '에우리스테우스', text: '헤라클레스! 첫 번째 과업이다. 네메아 골짜기의 사자를 잡아 오너라.' },
      { face: 'heracles', who: '헤라클레스', text: '사자라면 몽둥이로 충분하지. 화살은 챙겨 두지.' },
      { face: 'athena', who: '아테나', text: '조심해라. 그 사자의 가죽은 쇠도 튕겨 낸다. 몽둥이로 정신을 잃게 만든 뒤에 덮쳐야 한다.' }
    ],
    reward: '네메아 사자 가죽',
    bestiary: '네메아의 사자 — 쇠와 화살을 튕겨 내는 가죽. 목을 조르는 것 말고는 죽일 방법이 없었다. 헤라클레스는 사자 가죽을 뒤집어쓰고 갑옷 대신 삼았다.',
    setup(S) {
      S.ground(0, 1320);
      S.plat(250, 136, 64);
      S.plat(470, 120, 48);
      S.plat(880, 132, 64);
      S.prop('columnBroken', 180, GY());
      S.prop('column', 330, GY());
      S.prop('tree', 140, GY());
      S.prop('tree', 1160, GY());
      S.prop('pine', 420, GY());
      S.prop('rock', 620, GY());
      S.prop('rockBig', 980, GY());
      S.prop('bones', 700, GY());
      S.item('heartHalf', 260, 124);
      S.item('heartHalf', 890, 120);
    },
    spawnBoss(S) {
      const b = G.spawnBoss('lion', S.def.bossAt + 120, GY(), { w: 44, h: 32, hp: 8, name: '네메아의 사자', color: '#d9a441' });
      b.stunMeter = 0;
      b.state = 'idle';
      b.timer = 60;
      b.onHit = HC.BOSS[1].onHit;
      return b;
    },
    special(S, p) {
      const b = S.boss;
      S.projectiles.push({ x: p.x + p.w / 2 + p.dir * 10, y: p.y + 12, vx: p.dir * 5, vy: 0, life: 60, hostile: false, dmg: 1, color: '#e8e0c8', dead: false });
      if (HC.Audio) HC.Audio.sfx('arrow');
      if (b && !b.dead) S.say('화살이 튕겨 나간다! 가죽은 쇠도 막는다', 80);
      p.specialCd = 26;
      return true;
    },
    check(S) {
      return S.boss && S.boss.dead;
    }
  };

  /* ---------------------------------------------------------
     2. LERNA
     --------------------------------------------------------- */
  const L2 = {
    id: 2,
    name: '레르나의 히드라',
    sub: '레르나 늪',
    theme: 'lerna',
    width: 1280,
    startX: 48,
    objective: '횃불로 목을 태우고 베어 내라',
    tool: 'torch',
    toolName: '횃불 (머리를 태운다)',
    bossAt: 760,
    arena: true,
    bossKind: 2,
    intro: [
      { face: 'eurystheus', who: '에우리스테우스', text: '레르나 늪에 머리 아홉 달린 뱀이 나타났다. 하나를 베면 둘이 자란다더군.' },
      { face: 'iolaus', who: '이올라오스', text: '형님, 횃불을 들고 가세요! 잘린 목을 불로 지져야 다시 자라지 않습니다.' },
      { face: 'heracles', who: '헤라클레스', text: '좋다. 불로 지지고, 몽둥이로 베어 주지.' }
    ],
    reward: '히드라의 독',
    bestiary: '레르나의 히드라 — 목을 베면 두 개가 자라났다. 이올라오스가 횃불로 목을 지져 재생을 막았고, 마지막 목은 바위 밑에 눌러 두었다.',
    setup(S) {
      /* 구덩이는 폭 56px 하나만 둔다(최대 점프 수평거리 77.55px의 약 72%).
         예전에는 520→620, 900→1000 두 곳 모두 폭 100px(최대의 129%)이라 건널 수 없었고,
         두 번째 구덩이는 히드라 보스 아레나(670~1120) 한가운데에 있었다. */
      S.ground(0, 520);
      S.ground(576, 1280);
      S.plat(300, 130, 64);
      S.plat(680, 126, 64);
      S.prop('reeds', 120, GY());
      S.prop('reeds', 420, GY());
      S.prop('tree', 60, GY());
      S.prop('pine', 600, GY());
      S.prop('rock', 880, GY());
      S.prop('bones', 1060, GY());
      S.prop('brazier', 240, GY());
      S.item('heartHalf', 320, 118);
      S.item('heartHalf', 700, 114);
    },
    spawnBoss(S) {
      const b = G.spawnBoss('hydra', S.def.bossAt + 120, GY(), { w: 54, h: 46, hp: 6, name: '레르나의 히드라', color: '#4f8f42' });
      b.heads = null;
      b.timer = 68;
      b.state = 'idle';
      /* 목은 횃불로 불이 붙은 동안에만 베어진다.
         맞았을 때는 항상 소리·깜빡임·타격 이펙트를 보여 준다(무반응 방지). */
      b.onHit = HC.BOSS[2] && (function (bb, dmg, dir, opts) {
        if (bb.bodyOpen) return true;
        let target = null, td = 1e9;
        for (const h of bb.heads) {
          if (h.dead) continue;
          const hx = bb.x + bb.w / 2 + h.ox * bb.dir;
          const d = Math.abs(hx - (G.player.x + G.player.w / 2));
          if (d < td) { td = d; target = h; }
        }
        if (!target) return true;
        bb.hitFlash = Math.max(bb.hitFlash || 0, 6);
        if (!target.burning) {
          if (HC.Audio) HC.Audio.sfx('block');
          G.spawnParticles(bb.x + bb.w / 2, bb.y + 12, 5, { color: '#7ab858', speed: 1.2, life: 12 });
          S.say('불 없이 베면 머리가 다시 자란다! 횃불(X)로 태워라', 80);
          return false;
        }
        target.hp -= dmg;
        target.burning = Math.max(target.burning, 120);
        if (HC.Audio) HC.Audio.sfx(opts && opts.heavy ? 'hitHeavy' : 'hit');
        G.spawnParticles(bb.x + bb.w / 2, bb.y + 12, 5, { color: '#8fd45a', speed: 1.4, life: 14 });
        return false;
      });
      return b;
    },
    special(S, p) {
      const b = S.boss;
      if (b && !b.dead && b.torch) {
        b.torch();
        p.specialCd = 40;
        return true;
      }
      S.say('아직 횃불을 쓸 대상이 없다', 60);
      p.specialCd = 20;
      return true;
    },
    onTick(S) {
      if (S.boss && S.boss.bodyOpen && !S.flags.opened) {
        S.flags.opened = true;
        S.say('목이 모두 불에 타 버렸다! 몸통을 공격하라', 120);
      }
    },
    check(S) {
      return S.boss && S.boss.dead;
    }
  };

  /* ---------------------------------------------------------
     3. CERYNEIA — the golden hind
     --------------------------------------------------------- */
  const L3 = {
    id: 3,
    name: '케리네이아의 암사슴',
    sub: '케리네이아 언덕',
    theme: 'ceryneia',
    width: 2400,
    startX: 60,
    objective: '지친 사슴을 세 번 붙잡아라',
    target: 3,
    tool: 'none',
    toolName: '구르기 (아래 + X)',
    intro: [
      { face: 'eurystheus', who: '에우리스테우스', text: '황금 뿔을 가진 암사슴을 산 채로 데려와라. 상처 하나 내선 안 된다.' },
      { face: 'athena', who: '아테나', text: '달리는 사슴을 이길 수는 없다. 지칠 때까지 쫓아가 붙잡아라. 세 번이면 충분하다.' }
    ],
    reward: '황금 뿔',
    bestiary: '케리네이아의 암사슴 — 아르테미스의 성스러운 짐승. 헤라클레스는 한 해 동안 쫓아다닌 끝에 지친 사슴을 붙잡았다.',
    setup(S) {
      /* 구덩이 폭을 80px→58px(최대 점프 거리의 약 75%)로 줄여 사슴과 헤라클레스 모두 건널 수 있게 한다 */
      S.ground(0, 700);
      S.ground(758, 1500);
      S.ground(1558, 2400);
      S.plat(360, 128, 80);
      S.plat(980, 120, 80);
      S.plat(1760, 126, 80);
      for (let i = 0; i < 6; i++) S.prop('tree', 200 + i * 380, GY());
      S.prop('rockBig', 620, GY());
      S.prop('rock', 1440, GY());
      S.prop('pine', 1900, GY());
      const hind = {
        kind: 'hind', x: 520, y: GY() - 26, w: 32, h: 26,
        vx: 0, vy: 0, dir: 1, hp: 999, dead: false, contact: false,
        frames: G.spr.mon.hind, anim: 0, spr: G.spr.mon.hind[0], t: 0,
        stamina: 3, tired: 0, paused: 0, pause: 0, caught: 0, ai: 'hind', grounded: false, hitFlash: 0
      };
      S.enemies.push(hind);
      S.hind = hind;
      S.say('황금 사슴이 도망친다! 지칠 때까지 쫓아가라', 140);
    },
    onTick(S, dt) {
      const h = S.hind, p = G.player;
      if (!h || h.dead) return;
      h.t += dt;
      h.anim += dt;
      h.spr = G.spr.mon.hind[Math.floor(h.anim / (h.tired > 0 ? 24 : 5)) % 4];
      const dist = Math.abs(p.x + p.w / 2 - (h.x + h.w / 2));
      if (h.tired > 0) {
        h.tired -= dt;
        h.vx = 0;
        h.vy += 0.6;
        G.collide(h);
        if (h.tired <= 0) S.say('사슴이 다시 일어선다!', 60);
        if (dist < 42 && p.grounded) {
          h.caught++;
          h.tired = 0;
          h.stamina = 3;
          h.pause = 40;
          S.progress = h.caught;
          if (HC.UI) HC.UI.progress(S.progress, S.target);
          if (HC.Audio) HC.Audio.sfx('pickup');
          G.spawnParticles(h.x + h.w / 2, h.y + 6, 10, { color: '#f4e0a0', speed: 1.8, life: 20 });
          S.say('붙잡았다! ' + h.caught + ' / 3', 100);
        }
      } else if (h.pause > 0) {
        h.pause -= dt;
        h.vx = 0;
        h.vy += 0.6;
        if (h.vy > 12) h.vy = 12;
        G.collide(h);
        h.dir = p.x < h.x ? -1 : 1;
      } else {
        const away = p.x + p.w / 2 < h.x + h.w / 2 ? 1 : -1;
        h.dir = away;
        h.vx = away * 2.7;
        h.vy += 0.6;
        if (h.vy > 12) h.vy = 12;
        G.collide(h);
        if (h.grounded) {
          const ahead = h.x + (h.vx > 0 ? h.w + 6 : -6);
          if (!G.groundAt(ahead, h.y + h.h + 6)) { h.vy = -8.6; h.stamina -= 1; }
        }
        if (dist > 250) h.pause = 40;
        if (h.t >= 66) {
          h.t = 0;
          if (dist < 260) h.stamina -= 1;
          if (h.stamina <= 0) {
            h.tired = 180;
            S.say('사슴이 지쳐 숨을 몰아쉰다 — 다가가 붙잡아라!', 120);
          }
        }
      }
      if (h.x < 16) h.x = 16;
      if (h.x + h.w > S.width - 16) h.x = S.width - 16 - h.w;
      /* 사슴은 이 과업의 유일한 목표라 구덩이에 빠져 사라지면 클리어가 막힌다 — 안전하게 되돌린다 */
      if (h.y > G.GROUND_Y + 120) {
        let best = null, bd = 1e9;
        for (const g of S.grounds) {
          const cx = Math.min(Math.max(h.x, g.x + 24), g.x + g.w - h.w - 24);
          const d = Math.abs(cx - h.x);
          if (d < bd) { bd = d; best = cx; }
        }
        h.x = best != null ? best : 16;
        h.y = G.GROUND_Y - h.h;
        h.vx = 0; h.vy = 0; h.tired = 0; h.pause = 30;
      }
      if (S.progress >= 3 && !S.clearFlag) S.say('세 번 붙잡았다!', 100);
    },
    special(S, p) {
      p.rollT = 22;
      p.vx = p.dir * 5;
      p.iframes = Math.max(p.iframes, 20);
      p.specialCd = 22;
      if (HC.Audio) HC.Audio.sfx('roll');
      return true;
    },
    check(S) {
      return S.progress >= 3;
    }
  };

  /* ---------------------------------------------------------
     4. ERYMANTHUS — the boar
     --------------------------------------------------------- */
  const L4 = {
    id: 4,
    name: '에리만토스의 멧돼지',
    sub: '에리만토스 눈밭',
    theme: 'erymanthus',
    width: 1250,
    startX: 48,
    objective: '얼음기둥으로 유인해 기절시켜라',
    tool: 'none',
    toolName: '구르기 (아래 + X)',
    bossAt: 520,
    arena: true,
    bossKind: 4,
    intro: [
      { face: 'eurystheus', who: '에우리스테우스', text: '에리만토스 산의 거대한 멧돼지를 산 채로 잡아 오너라.' },
      { face: 'heracles', who: '헤라클레스', text: '눈밭이라 발이 미끄럽군. 그럼 얼음기둥 쪽으로 몰아 주지.' }
    ],
    reward: '멧돼지 엄니',
    bestiary: '에리만토스의 멧돼지 — 눈밭을 들이받으며 달렸다. 헤라클레스는 얼음기둥에 부딪히게 해 기절시키고 그물로 묶었다.',
    setup(S) {
      S.ground(0, 1250);
      S.plat(300, 128, 64);
      S.plat(700, 120, 80);
      S.pillars = [];
      [560, 760, 980].forEach((x) => {
        const d = S.prop('rockBig', x, GY());
        d.pillar = true;
        S.pillars.push({ x, y: GY(), alive: true, deco: d, spr: S.theme.rockBig });
      });
      S.prop('pine', 120, GY());
      S.prop('pine', 380, GY());
      S.prop('pine', 1120, GY());
      S.prop('brazier', 220, GY());
      S.item('heartHalf', 310, 116);
    },
    spawnBoss(S) {
      const b = G.spawnBoss('boar', S.def.bossAt + 160, GY(), { w: 40, h: 30, hp: 6, name: '에리만토스의 멧돼지', color: '#8a5a3a' });
      b.state = 'idle';
      b.timer = 70;
      b.onHit = HC.BOSS[4].onHit;
      return b;
    },
    special(S, p) {
      p.rollT = 22;
      p.vx = p.dir * 5;
      p.iframes = Math.max(p.iframes, 20);
      p.specialCd = 22;
      if (HC.Audio) HC.Audio.sfx('roll');
      return true;
    },
    check(S) {
      return S.boss && S.boss.dead;
    }
  };

  /* ---------------------------------------------------------
     5. AUGEAS — the stables
     --------------------------------------------------------- */
  const L5 = {
    id: 5,
    name: '아우게이아스의 외양간',
    sub: '엘리스의 외양간',
    theme: 'augeas',
    width: 1380,
    startX: 48,
    objective: '수문 두 곳을 열어 오물을 씻어 내라',
    target: 2,
    tool: 'none',
    toolName: '레버 (가까이서 X)',
    intro: [
      { face: 'eurystheus', who: '에우리스테우스', text: '아우게이아스 왕의 외양간을 하루 만에 치워라. 삼천 마리 소가 30년 동안 싼 오물이다.' },
      { face: 'heracles', who: '헤라클레스', text: '삽으로는 불가능하지. 강물을 끌어들이면 된다. 수문 두 개를 열자.' }
    ],
    reward: '외양간 청소의 명예',
    bestiary: '아우게이아스의 외양간 — 헤라클레스는 알페이오스 강과 페네이오스 강의 물길을 돌려 하루 만에 씻어 냈다.',
    setup(S) {
      S.ground(0, 1380);
      S.plat(260, 130, 64);
      S.plat(640, 122, 64);
      S.plat(1000, 128, 64);
      S.levers = [];
      [520, 1080].forEach((x, i) => {
        const d = S.prop('lever', x, GY());
        const lv = { x, y: GY(), on: false, deco: d, id: i };
        S.levers.push(lv);
      });
      S.gates = [];
      [360, 900].forEach((x) => {
        const d = S.prop('gate', x, GY());
        S.gates.push({ x, deco: d, open: false });
      });
      S.prop('tree', 80, GY());
      S.prop('bones', 200, GY());
      S.prop('reeds', 1240, GY());
      S.prop('tree', 1300, GY());
      /* guards */
      for (let i = 0; i < 3; i++) G.spawnEnemy('golem', 420 + i * 260, GY());
      S.golemTimer = 300;
      S.item('heartHalf', 270, 118);
      S.item('heartHalf', 650, 110);
    },
    special(S, p) {
      let hit = false;
      for (const lv of S.levers) {
        if (lv.on) continue;
        if (Math.abs(p.x + p.w / 2 - lv.x) < 34) {
          lv.on = true;
          lv.deco.spr = S.theme.leverOn;
          hit = true;
          if (HC.Audio) HC.Audio.sfx('lever');
          G.spawnParticles(lv.x, lv.y - 14, 8, { color: '#8ac8e0', speed: 1.6, life: 18 });
          const opened = S.levers.filter((l) => l.on).length;
          S.progress = opened;
          if (HC.UI) HC.UI.progress(S.progress, S.target);
          S.say('수문이 열린다! (' + opened + ' / 2)', 90);
          for (const g2 of S.gates) {
            if (!g2.open && Math.abs(g2.x - lv.x) < 300) { g2.open = true; g2.deco.spr = S.theme.gateOpen; }
          }
        }
      }
      if (!hit) S.say('가까이 가서 X — 수문을 열 레버다', 60);
      p.specialCd = 24;
      return true;
    },
    onTick(S, dt) {
      S.golemTimer -= dt;
      if (S.golemTimer <= 0 && S.enemies.filter((e) => !e.dead).length < 4) {
        S.golemTimer = 260;
        G.spawnEnemy('golem', 300 + Math.random() * 800, GY());
      }
      if (S.levers.every((l) => l.on) && !S.flags.flood) {
        S.flags.flood = true;
        S.floodT = 0;
        if (HC.Audio) HC.Audio.sfx('water');
        S.say('강물이 밀려온다!', 120);
      }
      if (S.flags.flood) {
        S.floodT = (S.floodT || 0) + dt;
        if (S.floodT < 110) {
          S.flash = 3;
        }
      }
    },
    check(S) {
      return S.flags.flood && (S.floodT || 0) > 110;
    }
  };

  /* ---------------------------------------------------------
     6. STYMPHALOS — the birds
     --------------------------------------------------------- */
  const L6 = {
    id: 6,
    name: '스팀팔로스의 새',
    sub: '스팀팔로스 호수',
    theme: 'stymphalos',
    width: 1320,
    startX: 48,
    objective: '딸랑이로 날려 보내 활로 쏘아 떨어뜨려라',
    target: 6,
    tool: 'rattle',
    toolName: '딸랑이 → 활',
    intro: [
      { face: 'eurystheus', who: '에우리스테우스', text: '스팀팔로스 호수의 새 떼를 쫓아내라. 쇠 깃털을 화살처럼 쏘는 놈들이다.' },
      { face: 'athena', who: '아테나', text: '아테나가 청동 딸랑이를 주마. 소리로 새를 날려 보낸 뒤 활로 쏘아라.' }
    ],
    reward: '청동 딸랑이',
    bestiary: '스팀팔로스의 새 — 쇠 부리와 쇠 깃털을 지닌 새 떼. 딸랑이 소리에 놀라 날아오르면 활로 쏘아 떨어뜨렸다.',
    setup(S) {
      S.ground(0, 700);
      S.ground(760, 1320);
      S.plat(240, 120, 64);
      S.plat(560, 110, 64);
      S.plat(880, 118, 64);
      S.plat(1120, 126, 64);
      S.birds = [];
      const spots = [[300, 92], [460, 84], [620, 92], [880, 86], [1040, 92], [1180, 84]];
      spots.forEach(([x, y], i) => {
        S.prop('tree', x - 8, GY());
        const b = G.spawnEnemy('bird', x, GY() - 20);
        b.perched = true;
        b.homeY = y;
        b.y = y;
        b.state = 'perched';
        b.contact = false;
        b.birdIndex = i;
        S.birds.push(b);
      });
      S.say('나무에 앉은 새들 — 딸랑이(X)로 날려 보내라', 140);
      S.item('heartHalf', 250, 106);
    },
    special(S, p) {
      const flying = S.birds.filter((b) => !b.dead && !b.perched);
      const perched = S.birds.filter((b) => !b.dead && b.perched);
      const near = perched.filter((b) => Math.abs(b.x + b.w / 2 - (p.x + p.w / 2)) < 240);
      if (near.length) {
        for (const b of near) { b.perched = false; b.state = 'idle'; b.t = 0; }
        if (HC.Audio) HC.Audio.sfx('rattle');
        G.spawnParticles(p.x + p.w / 2, p.y + 10, 10, { color: '#f2d67c', speed: 2, life: 20 });
        S.say('딸랑이 소리에 새들이 날아올랐다! 이제 활로 쏘아라', 100);
        p.specialCd = 30;
        return true;
      }
      if (flying.length) {
        let t = null, td = 1e9;
        for (const bd of flying) {
          const d = Math.hypot(bd.x + bd.w / 2 - (p.x + p.w / 2), bd.y + bd.h / 2 - (p.y + 12));
          if (d < td) { td = d; t = bd; }
        }
        const ox = p.x + p.w / 2, oy = p.y + 12;
        const dx = (t.x + t.w / 2) - ox, dy = (t.y + t.h / 2) - oy;
        const d = Math.hypot(dx, dy) || 1;
        S.projectiles.push({ x: ox, y: oy, vx: (dx / d) * 7, vy: (dy / d) * 7, life: 80, hostile: false, dmg: 2, color: '#e8e0c8', dead: false });
        if (HC.Audio) HC.Audio.sfx('arrow');
        p.specialCd = 16;
        return true;
      }
      S.say('쏠 새가 없다 — 딸랑이로 새를 깨워라', 70);
      p.specialCd = 20;
      return true;
    },
    onTick(S, dt) {
      for (const b of S.birds) {
        if (b.dead) continue;
        if (b.perched) {
          b.x = b.homeX != null ? b.homeX - b.w / 2 : b.x;
          b.y = b.homeY;
          b.vx = 0; b.vy = 0;
          b.anim += dt * 0.3;
          b.spr = G.spr.mon.bird[0];
        }
      }
      S.progress = S.birds.filter((b) => b.dead).length;
      if (HC.UI && S.progress !== S._lastProg) {
        S._lastProg = S.progress;
        HC.UI.progress(S.progress, S.target);
      }
    },
    check(S) {
      return S.birds && S.birds.every((b) => b.dead);
    }
  };

  /* ---------------------------------------------------------
     7. CRETE — the bull
     --------------------------------------------------------- */
  const L7 = {
    id: 7,
    name: '크레타의 황소',
    sub: '크레타 궁전',
    theme: 'crete',
    width: 1280,
    startX: 48,
    objective: '황소의 돌진을 피해 벽에 부딪히게 하라',
    tool: 'none',
    toolName: '구르기 (아래 + X)',
    bossAt: 600,
    arena: true,
    arenaWalls: true,             /* palace stone walls appear on both arena edges when the bull fight starts */
    bossKind: 7,
    intro: [
      { face: 'eurystheus', who: '에우리스테우스', text: '크레타의 미노스 왕이 기르던 황소를 데려와라. 바다에서 올라온 짐승이다.' },
      { face: 'heracles', who: '헤라클레스', text: '돌진하는 황소를 정면에서 받아 낼 수는 없지. 벽으로 유인하자.' }
    ],
    reward: '크레타 황소',
    bestiary: '크레타의 황소 — 포세이돈이 보낸 황소. 헤라클레스는 돌진을 피해 벽에 부딪히게 하고 뿔을 붙잡아 제압했다.',
    setup(S) {
      S.ground(0, 1280);
      S.plat(260, 128, 64);
      S.plat(820, 124, 64);
      S.prop('column', 180, GY());
      S.prop('column', 420, GY());
      S.prop('column', 1000, GY());
      S.prop('columnBroken', 1150, GY());
      S.prop('brazier', 620, GY());
      for (let i = 0; i < 3; i++) G.spawnEnemy('shade', 300 + i * 220, GY());
      S.item('heartHalf', 270, 116);
    },
    spawnBoss(S) {
      const b = G.spawnBoss('bull', S.def.bossAt + 180, GY(), { w: 44, h: 32, hp: 7, name: '크레타의 황소', color: '#e8e0d0' });
      b.state = 'idle';
      b.timer = 70;
      b.onHit = HC.BOSS[7].onHit;
      return b;
    },
    special(S, p) {
      p.rollT = 22;
      p.vx = p.dir * 5.2;
      p.iframes = Math.max(p.iframes, 22);
      p.specialCd = 20;
      if (HC.Audio) HC.Audio.sfx('roll');
      return true;
    },
    check(S) { return S.boss && S.boss.dead; }
  };

  /* ---------------------------------------------------------
     8. DIOMEDES — the mares
     --------------------------------------------------------- */
  const L8 = {
    id: 8,
    name: '디오메데스의 식인 말',
    sub: '트라키아 해안',
    theme: 'diomedes',
    width: 1340,
    startX: 48,
    objective: '고삐를 던져 말 세 마리를 길들여라',
    target: 3,
    tool: 'reins',
    toolName: '고삐 (가까이서 X)',
    intro: [
      { face: 'eurystheus', who: '에우리스테우스', text: '트라키아의 디오메데스 왕이 사람 고기를 먹이는 말 네 마리를 기른다. 그 말들을 가져와라.' },
      { face: 'iolaus', who: '이올라오스', text: '말이 달려들면 고삐를 던져 붙잡으세요! 세 마리면 충분합니다.' }
    ],
    reward: '황금 고삐',
    bestiary: '디오메데스의 식인 말 — 쇠사슬로 묶여 있던 사나운 암말들. 헤라클레스는 고삐로 목을 묶어 길들였다.',
    setup(S) {
      S.ground(0, 1340);
      S.plat(300, 126, 64);
      S.plat(760, 118, 64);
      S.plat(1120, 126, 64);
      S.prop('gate', 200, GY());
      S.prop('gate', 1180, GY());
      S.prop('rock', 620, GY());
      S.prop('bones', 880, GY());
      S.prop('tree', 120, GY());
      S.prop('tree', 1280, GY());
      S.mares = [];
      [520, 780, 1040].forEach((x) => {
        const m = G.spawnEnemy('mare', x, GY());
        m.state = 'idle';
        m.timer = 30;
        m.tamed = false;
        m.contact = false;
        S.mares.push(m);
      });
      S.item('heartHalf', 310, 114);
    },
    special(S, p) {
      let best = null, bd = 1e9;
      for (const m of S.mares) {
        if (m.dead || m.tamed) continue;
        const d = Math.abs(m.x + m.w / 2 - (p.x + p.w / 2));
        if (d < bd) { bd = d; best = m; }
      }
      if (best && bd < 54) {
        best.tamed = true;
        best.contact = false;
        best.vx = 0;
        best.state = 'idle';
        best.timer = 99999;
        S.progress++;
        if (HC.UI) HC.UI.progress(S.progress, S.target);
        if (HC.Audio) HC.Audio.sfx('pickup');
        G.spawnParticles(best.x + best.w / 2, best.y + 8, 10, { color: '#f2d67c', speed: 1.8, life: 20 });
        S.say('말 한 마리를 길들였다! (' + S.progress + ' / 3)', 100);
      } else {
        S.say('더 가까이에서 고삐를 던져라', 60);
      }
      p.specialCd = 26;
      return true;
    },
    onTick(S, dt) {
      for (const m of S.mares) {
        if (m.tamed || m.dead) { m.vx = 0; continue; }
        if (m.state === 'charge') m.contact = true;
        else m.contact = false;
      }
    },
    check(S) { return S.progress >= 3; }
  };

  /* ---------------------------------------------------------
     9. THEMISCYRA — Hippolyte
     --------------------------------------------------------- */
  const L9 = {
    id: 9,
    name: '히폴리테의 허리띠',
    sub: '테미스키라 해안',
    theme: 'themiscyra',
    width: 1240,
    startX: 48,
    objective: '아마존 여왕 히폴리테를 이겨라',
    tool: 'none',
    toolName: '구르기 (아래 + X)',
    bossAt: 560,
    arena: true,
    bossKind: 9,
    intro: [
      { face: 'eurystheus', who: '에우리스테우스', text: '아마존 여왕 히폴리테의 허리띠를 가져와라. 아레스가 준 것이라 한다.' },
      { face: 'athena', who: '아테나', text: '그녀는 방패로 정면을 모두 막는다. 뒤로 돌거나, 창을 휘두른 직후를 노려라.' }
    ],
    reward: '아마존의 허리띠',
    bestiary: '히폴리테의 허리띠 — 아마존 여왕이 아레스에게 받은 전투의 허리띠. 정면의 공격은 모두 방패에 막혔다.',
    setup(S) {
      S.ground(0, 1240);
      S.plat(220, 126, 64);
      S.plat(700, 118, 64);
      S.plat(950, 126, 64);
      S.prop('rockBig', 120, GY());
      S.prop('rockBig', 1120, GY());
      S.prop('tree', 380, GY());
      S.prop('reeds', 640, GY());
      S.item('heartHalf', 230, 114);
      S.item('heartHalf', 710, 106);
    },
    spawnBoss(S) {
      const b = G.spawnBoss('amazon', S.def.bossAt + 200, GY(), { w: 26, h: 38, hp: 12, name: '히폴리테', color: '#c89a3f' });
      b.state = 'idle';
      b.timer = 50;
      b.onHit = HC.BOSS[9].onHit;
      return b;
    },
    special(S, p) {
      p.rollT = 24;
      p.vx = p.dir * 5.4;
      p.iframes = Math.max(p.iframes, 24);
      p.specialCd = 20;
      if (HC.Audio) HC.Audio.sfx('roll');
      return true;
    },
    check(S) { return S.boss && S.boss.dead; }
  };

  /* ---------------------------------------------------------
     10. ERYTHEIA — Geryon
     --------------------------------------------------------- */
  const L10 = {
    id: 10,
    name: '게리온의 붉은 소',
    sub: '에리테이아 섬',
    theme: 'erytheia',
    width: 1380,
    startX: 48,
    objective: '쌍두견 오르트로스를 쓰러뜨리고 게리온을 이겨라',
    tool: 'none',
    toolName: '구르기 (아래 + X)',
    bossAt: 620,
    arena: true,
    bossKind: 10,
    intro: [
      { face: 'eurystheus', who: '에우리스테우스', text: '서쪽 끝 에리테이아의 붉은 소를 몰고 와라. 세 머리 거인 게리온이 지킨다.' },
      { face: 'heracles', who: '헤라클레스', text: '쌍두견 오르트로스부터 처리하지. 그다음이 세 머리 거인이다.' }
    ],
    reward: '붉은 소',
    bestiary: '게리온의 붉은 소 — 세 몸을 가진 거인 게리온과 쌍두견 오르트로스가 지켰다. 헤라클레스는 둘을 차례로 쓰러뜨리고 소를 몰았다.',
    setup(S) {
      S.ground(0, 1380);
      S.plat(280, 124, 64);
      S.plat(880, 120, 64);
      S.prop('rockBig', 160, GY());
      S.prop('rock', 480, GY());
      S.prop('bones', 1080, GY());
      S.prop('brazier', 720, GY());
      S.prop('brazier', 1240, GY());
      S.item('heartHalf', 290, 112);
      S.item('heartHalf', 890, 108);
    },
    spawnBoss(S) {
      const b = G.spawnBoss('orthrus', S.def.bossAt + 180, GY(), { w: 40, h: 30, hp: 6, name: '오르트로스', color: '#6a5a4a' });
      b.state = 'idle';
      b.timer = 60;
      b.phase = 1;
      return b;
    },
    onTick(S) {
      const b = S.boss;
      if (b && b.dead && !S.flags.geryon) {
        S.flags.geryon = true;
        if (HC.Audio) HC.Audio.sfx('roar');
        S.say('오르트로스가 쓰러졌다. 게리온이 일어선다!', 140);
        G.shake(10);
        const g = G.spawnBoss('geryon', S.boss.x + 40, GY(), { w: 44, h: 54, hp: 12, name: '게리온', color: '#c08a6a' });
        g.state = 'idle';
        g.timer = 70;
        S.boss = g;
        if (HC.UI) HC.UI.bossBar(g);
        if (HC.Audio) HC.Audio.music('boss');
      }
    },
    special(S, p) {
      p.rollT = 24;
      p.vx = p.dir * 5.4;
      p.iframes = Math.max(p.iframes, 24);
      p.specialCd = 20;
      if (HC.Audio) HC.Audio.sfx('roll');
      return true;
    },
    check(S) { return S.flags.geryon && S.boss && S.boss.dead; }
  };

  /* ---------------------------------------------------------
     11. HESPERIDES — Ladon & the apples
     --------------------------------------------------------- */
  const L11 = {
    id: 11,
    name: '헤스페리데스의 황금 사과',
    sub: '헤스페리데스 정원',
    theme: 'hesperides',
    width: 1300,
    startX: 48,
    objective: '황금 사과 세 개를 따라',
    target: 3,
    tool: 'none',
    toolName: '구르기 (아래 + X)',
    bossAt: 420,
    arena: false,
    bossKind: 11,
    intro: [
      { face: 'eurystheus', who: '에우리스테우스', text: '헤스페리데스의 정원에서 황금 사과를 가져와라. 용 라돈이 지킨다.' },
      { face: 'athena', who: '아테나', text: '라돈의 불을 피해 사과 세 개를 따면 된다. 모두 베어 낼 필요는 없다.' }
    ],
    reward: '황금 사과',
    bestiary: '헤스페리데스의 황금 사과 — 불로 숨을 뿜는 용 라돈이 지키는 나무. 헤라클레스는 라돈을 피해 사과를 땄다.',
    setup(S) {
      /* 구덩이 80px→58px. 계단 발판은 한 칸 상승 24px·수평 간격 54px
         (상승 24px 기준 최대 간격 72px의 75%)로 맞춰 누구나 오를 수 있게 했다.
         예전에는 간격 72px/상승 24px이라 2·3번째 사과 발판에 도달할 수 없었고,
         4번째 발판(660..708)은 구덩이 바로 위로 튀어나와 있었다. */
      S.ground(0, 700);
      S.ground(758, 1300);
      S.plat(300, 140, 48);
      S.plat(402, 116, 48);
      S.plat(504, 92, 48);
      S.plat(900, 140, 48);
      S.plat(1002, 116, 48);
      S.plat(1104, 92, 48);
      S.prop('goldtree', 150, GY());
      S.prop('goldtree', 1220, GY());
      S.prop('tree', 380, GY());
      S.prop('goldtree', 560, GY());
      S.item('apple', 324, 120);
      S.item('apple', 528, 72);
      S.item('apple', 1128, 72);
      S.item('heartHalf', 790, 150);
      S.apples = 3;
    },
    spawnBoss(S) {
      const b = G.spawnBoss('ladon', S.def.bossAt + 260, GY(), { w: 56, h: 40, hp: 10, name: '라돈', color: '#3a7a4a' });
      b.state = 'idle';
      b.timer = 80;
      return b;
    },
    onItem(S, it) {
      if (it.kind === 'apple') {
        S.progress++;
        if (HC.UI) HC.UI.progress(S.progress, S.target);
        S.say('황금 사과를 땄다! (' + S.progress + ' / 3)', 90);
      }
    },
    special(S, p) {
      p.rollT = 24;
      p.vx = p.dir * 5.4;
      p.iframes = Math.max(p.iframes, 24);
      p.specialCd = 20;
      if (HC.Audio) HC.Audio.sfx('roll');
      return true;
    },
    check(S) { return S.progress >= 3; }
  };

  /* ---------------------------------------------------------
     12. UNDERWORLD — Cerberus
     --------------------------------------------------------- */
  const L12 = {
    id: 12,
    name: '케르베로스',
    sub: '하데스의 지하세계',
    theme: 'underworld',
    width: 1400,
    startX: 48,
    objective: '지옥견 케르베로스를 제압하라',
    tool: 'none',
    toolName: '구르기 (아래 + X)',
    bossAt: 640,
    arena: true,
    bossKind: 12,
    intro: [
      { face: 'hades', who: '하데스', text: '살아 있는 자가 내 영역에 들어왔군. 케르베로스를 데려가려는 것인가?' },
      { face: 'heracles', who: '헤라클레스', text: '무기도 쓰지 않겠다. 맨손으로 그 개를 끌고 나가면 된다.' },
      { face: 'athena', who: '아테나', text: '마지막 과업이다. 세 개의 목이 뿜는 지옥불을 조심해라.' }
    ],
    reward: '케르베로스',
    bestiary: '케르베로스 — 하데스의 문을 지키는 세 머리 지옥견. 헤라클레스는 무기 없이 목을 조르는 것만으로 그를 끌고 나왔다.',
    setup(S) {
      S.ground(0, 1400);
      S.plat(260, 122, 64);
      S.plat(820, 116, 64);
      S.plat(1120, 122, 64);
      S.prop('stalag', 140, GY());
      S.prop('stalag', 420, GY());
      S.prop('stalag', 1180, GY());
      S.prop('brazier', 620, GY());
      S.prop('bones', 980, GY());
      S.prop('bones', 220, GY());
      S.item('heartHalf', 270, 110);
      S.item('heartHalf', 830, 104);
      S.shadeTimer = 420;
      S.hadesSpawned = false;
    },
    spawnBoss(S) {
      const b = G.spawnBoss('cerberus', S.def.bossAt + 200, GY(), { w: 56, h: 44, hp: 18, name: '케르베로스', color: '#4a3a5a' });
      b.state = 'idle';
      b.timer = 80;
      b.onHit = function (bb, dmg) {
        if (bb.state === 'leap' || bb.state === 'swipe') {
          bb.hitFlash = Math.max(bb.hitFlash || 0, 5);
          if (HC.Audio) HC.Audio.sfx('thud');
          G.spawnParticles(bb.x + bb.w / 2, bb.y + bb.h / 2, 4, { color: '#c8c0e8', speed: 1.6, life: 12 });
          S.say('지금은 통하지 않는다 — 공격이 끝날 때를 노려라', 70);
          return false;
        }
        return true;
      };
      return b;
    },
    onTick(S, dt) {
      S.shadeTimer -= dt;
      if (S.shadeTimer <= 0 && S.enemies.filter((e) => !e.dead).length < 4) {
        S.shadeTimer = 480;
        if (S.bossActive) {
          G.spawnEnemy('shade', S.boss.x - 160, GY());
          G.spawnEnemy('shade', S.boss.x + 200, GY());
          S.say('망령들이 몰려온다!', 80);
        }
      }
      if (S.boss && S.boss.hp <= S.boss.maxhp * 0.5 && !S.flags.p2) {
        S.flags.p2 = true;
        S.flash = 6;
      }
    },
    special(S, p) {
      p.rollT = 24;
      p.vx = p.dir * 5.4;
      p.iframes = Math.max(p.iframes, 24);
      p.specialCd = 20;
      if (HC.Audio) HC.Audio.sfx('roll');
      return true;
    },
    check(S) { return S.boss && S.boss.dead; }
  };

  HC.STAGES = [L1, L2, L3, L4, L5, L6, L7, L8, L9, L10, L11, L12];
  HC.MAP_POS = [
    { x: 8, y: 68 }, { x: 17, y: 56 }, { x: 27, y: 66 }, { x: 36, y: 52 },
    { x: 45, y: 62 }, { x: 55, y: 48 }, { x: 64, y: 58 }, { x: 74, y: 46 },
    { x: 83, y: 56 }, { x: 90, y: 44 }, { x: 95, y: 60 }, { x: 92, y: 78 }
  ];
})();
