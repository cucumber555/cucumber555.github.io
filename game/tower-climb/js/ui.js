/* =========================================================
   WORLD TOWER CLIMB — UI controller
   Screens, stage select, HUD, save data (localStorage),
   keyboard + touch input, pause/result overlays.
   ========================================================= */
(function () {
  'use strict';
  const TOWER = window.TOWER = window.TOWER || {};
  const DATA = TOWER.Data;
  const STAGES = DATA.STAGES;
  const Game = TOWER.Game;
  const Audio = TOWER.Audio;
  const TArt = TOWER.Art;
  const SAVE_KEY = 'tower_climb_8bit_v1';
  /* 계정 세션 토큰은 게임 세이브(SAVE_KEY)와 완전히 분리된 키에만 보관합니다.
     session = { token, username, displayName, lastSyncAt } — saveData 에는 절대 섞이지 않습니다. */
  const SESSION_KEY = 'towerClimbSession_v1';
  const AUTO_SYNC_DELAY = 1200;   /* 진행 저장 후 자동 PUT /save 디바운스 (ms) */
  const ACCOUNT_NO_SERVER_MSG = '아직 계정 서버 URL이 설정되지 않았습니다. js/data.js의 ACCOUNT_CONFIG.apiUrl(또는 PREMIUM_CONFIG.redeemApiUrl)에 Cloudflare Worker 주소를 입력해 주세요.';
  const $ = function (id) { return document.getElementById(id); };
  const SKINS = DATA.SKINS || [];
  const SKIN_BY_ID = {};
  SKINS.forEach(function (s) { SKIN_BY_ID[s.id] = s; });
  const COIN_RULES = DATA.COIN_RULES || { perCoin: 1, firstClearBonus: 40, repeatClearBonus: 10 };
  const DONATION = DATA.DONATION_CONFIG || { url: '', presets: [1000, 3000, 5000, 10000], defaultAmount: 3000, amountParam: 'amount' };
  const PREMIUM = DATA.PREMIUM_CONFIG || { priceKRW: 500, paymentUrl: '', redeemApiUrl: '', codes: [], skinCodes: {}, codeHashes: [], skinCodeHashes: {} };
  const ACCOUNT = DATA.ACCOUNT_CONFIG || { apiUrl: '' };
  const FUSION = DATA.FUSION || { maxLevel: 5, maxCopies: 9 };
  const GAME_MODES = DATA.GAME_MODES || [];
  const GAME_MODE_MAX = DATA.GAME_MODE_MAX || 2;
  const PAINTS = DATA.PAINTS || [];
  const PAINT_PARTS = DATA.PAINT_PARTS || [{ id: 'cap', name: '모자 · 머리 포인트', short: '모자', desc: '' }, { id: 'jacket', name: '재킷 · 의상', short: '재킷', desc: '' }, { id: 'scarf', name: '목도리 · 포인트', short: '목도리', desc: '' }];
  const ITEMS = DATA.ITEMS || [];
  const ITEM_SLOTS = DATA.ITEM_SLOTS || [{ id: 'hat', name: '머리', en: 'HAT', icon: '🎩' }, { id: 'back', name: '등 · 망토', en: 'BACK', icon: '🧣' }];
  const ADDONS = DATA.ADDONS || [];
  const PAINT_BY_ID = {}, ITEM_BY_ID = {}, ADDON_BY_ID = {};
  PAINTS.forEach(function (p) { PAINT_BY_ID[p.id] = p; });
  ITEMS.forEach(function (it) { ITEM_BY_ID[it.id] = it; });
  ADDONS.forEach(function (a) { ADDON_BY_ID[a.id] = a; });
  const RANK_LOCAL_LIMIT = 10;
  const RANK_NAME_DEFAULT = '등반가';
  const SPEED_RANKING_ADDON = 'speed_ranking';
  const CUSTOM_ADDON = 'custom_stage';
  const CUSTOM_MAX_SLOTS = 3;
  const CUSTOM_CFG = DATA.CUSTOM_STAGE_CONFIG || {
    grid: 20, cols: 24, maxRows: 50, maxBlocks: 200, maxTitle: 24,
    maxWidth: 4, maxSpan: 12, defaultSpan: 4, defaultWidth: 2, moverSpeed: 24, moverDwell: 0.6, startX: 60,
    blockTypes: [], designs: [], backgrounds: []
  };
  const CUSTOM_BLOCK_META = {};
  (CUSTOM_CFG.blockTypes || []).forEach(function (b) { CUSTOM_BLOCK_META[b.id] = b; });
  /* 알림통(쪽지함 · 업데이트 공지 · 미니 스테이지 피드) */
  const INBOX = DATA.INBOX_CONFIG || { messageCost: 5, messageMaxLength: 300, pollIntervalMs: 12000, toastMs: 1500, toastBodyMax: 48, receivedLimit: 100, sentLimit: 50 };
  const UPDATE_NOTICES = Array.isArray(DATA.UPDATE_NOTICES) ? DATA.UPDATE_NOTICES : [];
  const INBOX_STATE_KEY = 'towerInboxState_v1';   /* 마지막으로 본 공지 id/버전 · 미니 스테이지 승인 시각 (기기별 읽음 상태) */
  /* v1.3.0 — 모바일 버튼 크기 설정(-5 ~ +5, 기본 0) · 쪽지 선물/신고 · 접속 중 표시 */
  const BUTTON_SCALE_MIN = -5, BUTTON_SCALE_MAX = 5, BUTTON_SCALE_STEP = 0.07;   /* -5 = 65% · 0 = 100% · +5 = 135% */
  const CLIENT_ID_KEY = 'towerClimbClientId_v1';
  const PRESENCE_INTERVAL = 60000;            /* 접속 중 표시 갱신 주기 (60초) */
  const GIFT_MAX = 99999;
  const REPORT_REASON_MAX = 300;
  const PROTECTED_SENDERS = ['twr', 'towerclimb', 'cucumberon'];   /* 신고 불가 보호 계정 (서버의 403 protected_account 와 이중 보호) */
  const LONGPRESS_MS = 550;                   /* 모바일 길게 누르기 (약 550ms) */

  let save = loadSave();
  let screen = 's-title';
  let currentStageIdx = -1;
  let lastSnap = null;
  let toastTimer = 0, tipTimer = 0, bannerTimer = 0;
  const hudCache = {};
  let resultShown = false;

  /* ---- account / cloud-save state ---- */
  let account = loadSession();          /* { token, username, displayName, lastSyncAt } | null */
  let accountOpen = false;
  let accountView = 'home';             /* 'home' | 'link' | 'session' */
  let linkMode = 'register';            /* 'register' | 'login' */
  let accountBusy = false;
  let accountDirty = false;             /* local progress changed since the last successful upload */
  let applyingRemote = false;           /* true while server saveData is being applied (skip auto-push) */
  let autoSyncTimer = 0;
  let autoSyncInFlight = false;
  let saveRevision = 0;
  let accountMsgTimer = 0;

  /* ---- custom stage / vault / editor / shared-link state ---- */
  let vaultStages = [];            /* [{ slot, title, design, bg, heightM, blocks, updatedAt }] */
  let vaultLoaded = false;
  let vaultLoading = false;
  let vaultMsg = { text: '', kind: '' };
  let vaultDeleteSlot = null;      /* 삭제 확인 대기 중인 슬롯 */
  let editorSlot = 0;
  let editorData = null;           /* { title, design, bg, heightM, blocks } */
  let editorSavedJson = '';
  let editorTool = 'solid';
  let editorWidth = 2;
  let editorSpan = 4;
  let editorCam = 0;               /* 에디터 보기 하단 고도(px) */
  let editorPainting = false;
  let editorLastCell = '';
  let editorHover = null;          /* { col, row } */
  let editorSaving = false;
  let editorStatus = { text: '', kind: '' };
  let editorBackArmed = false;
  let editorPreviewStage = null;
  let editorPreviewKey = '';
  let currentCustomStage = null;   /* 지금 플레이 중인 커스텀/공유 stage 객체 */
  let currentCustomSource = null;  /* { type: 'vault'|'editor-test'|'shared', slot?, username? } */
  let sharedStageRaw = null;
  let sharedRoute = null;
  let sharedLoading = false;
  let sharedMsg = '';
  let copyOpen = false;
  let copyLinkValue = '';

  /* ---- inbox / notification state ---- */
  let inboxOpen = false;
  let inboxTab = 'messages';         /* 'messages' | 'ministages' */
  let inboxView = 'list';            /* 'list' | 'compose' */
  let mailTab = 'received';          /* 'received' | 'sent' */
  let inboxAutoPaused = false;
  let inboxState = loadInboxState(); /* { seenNoticeId, seenLocalVersion, seenMiniStageAt, auto } */
  let inboxSummary = null;           /* GET /notifications/summary 결과 */
  let inboxMessages = { received: [], sent: [] };
  let inboxNoticesServer = [];
  let inboxNotices = [];             /* 서버 공지 + data.js UPDATE_NOTICES (version 중복 제거) */
  let inboxNoticeNewKeys = {};
  let inboxNoticesLoadedForOpen = false;   /* 이번에 알림통을 연 뒤 공지 목록을 실제로 그렸는지 (NEW 배지 계산 → 본 처리 순서 보장) */
  let inboxMiniStages = [];          /* 관리자 승인을 받은 미니 스테이지 피드 */
  let inboxMsg = { text: '', kind: '' };
  let inboxAlert = false;
  let inboxBaselineMsgId = null;     /* 첫 로드 기준 쪽지 id — 이후 새로 온 쪽지만 토스트 */
  let inboxPollTimer = 0;
  let inboxPollInFlight = false;
  let msgToastTimer = 0;
  let composeSending = false;
  let editorShareStatus = 'none';    /* 에디터에서 연 슬롯의 미니 스테이지 공유·심사 상태 */

  /* ---- v1.3.0 맞춤설정 / 선물 / 신고 / 접속 표시 상태 ---- */
  let customizePanel = '';          /* '' | 'size' | 'password' */
  let pwBusy = false;
  let pwMsgTimer = 0;
  const giftClaiming = {};           /* 쪽지 id 별 수령 요청 진행 중 */
  let reportTarget = null;           /* 신고 대상 쪽지 객체 */
  let reportSending = false;
  let reportMsgTimer = 0;
  let longPressTimer = 0;
  let longPressStart = null;
  let reportMenuOpener = null;
  let presenceTimer = 0;

  /* =========================================================
     save data
     ========================================================= */
  /* `v` records which stage layout a save was written for (STAGES.length).
     The 8-tower build had no `v`, so an older save is recognised by prevV < 12
     and its `unlocked` count is remapped into the 12-tower height order below. */
  function defaultSave() { return { v: STAGES.length, unlocked: 1, muted: false, best: {}, wallet: 0, owned: ['classic'], equipped: 'classic', copies: { classic: 1 }, levels: { classic: 1 }, activeModes: [], modeProgress: {}, modeRewards: {}, buttonScale: 0,
    ownedPaints: [], paintColors: { cap: null, jacket: null, scarf: null },
    ownedItems: [], equippedItems: { hat: null, back: null },
    installedAddons: [], addonToggle: {}, localRankings: {}, rankName: '' }; }
  function sanitizeRankName(raw) {
    return String(raw === null || raw === undefined ? '' : raw).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24);
  }
  function legacyWallet(best) {
    /* Older saves (before the shop existed) have no `wallet`: credit the coins
       recorded in their best runs once as the starting wallet. */
    let sum = 0;
    STAGES.forEach(function (st) {
      const b = best && best[st.id];
      if (b && b.coins) sum += Math.max(0, parseInt(b.coins, 10) || 0);
    });
    return sum;
  }
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      const normalized = normalizeSave(parsed);
      /* 정규화된 저장 형식을 localStorage 에도 맞춰 둔다 (새 필드 addonToggle 등 —
         계정 DB 의 saveData 와 로컬 저장이 같은 형태를 유지) */
      try {
        const nextRaw = JSON.stringify(normalized);
        if (nextRaw !== raw) localStorage.setItem(SAVE_KEY, nextRaw);
      } catch (e2) { /* storage unavailable */ }
      return normalized;
    } catch (e) { return defaultSave(); }
  }
  /* Parses/sanitizes a save object (localStorage OR server saveData from 계정 연동)
     into the current shape, running the same migrations as loadSave(). */
  function normalizeSave(parsed) {
      const s = defaultSave();
      if (parsed && typeof parsed === 'object') {
        s.unlocked = Math.max(1, Math.min(STAGES.length, parseInt(parsed.unlocked, 10) || 1));
        /* 8-tower (or 4-tower) save migration: `unlocked` was counted in the old
           layout. Inserting the 4 new towers by height moved lotte(5→7),
           makkah(6→9), shanghai(7→10) and burj(8→12), so remap the old unlock
           count to keep every tower the player could already enter unlocked:
             1→1 · 2→2 · 3→3 · 4→4 · 5→7 · 6→9 · 7→10 · 8→12 */
        const OLD_UNLOCK_MAP = [1, 2, 3, 4, 7, 9, 10, 12];
        const prevV = parseInt(parsed.v, 10) || 0;
        if (prevV < STAGES.length) {
          const oldU = Math.max(1, Math.min(OLD_UNLOCK_MAP.length, parseInt(parsed.unlocked, 10) || 1));
          s.unlocked = Math.max(s.unlocked, OLD_UNLOCK_MAP[oldU - 1]);
        }
        s.muted = !!parsed.muted;
        s.best = (parsed.best && typeof parsed.best === 'object') ? parsed.best : {};
        /* Coin wallet + skins: a save written before the shop has no `wallet`,
           so it receives its best-run coins once; classic is always owned. */
        if (typeof parsed.wallet === 'number' && isFinite(parsed.wallet)) {
          s.wallet = Math.max(0, Math.floor(parsed.wallet));
        } else {
          s.wallet = legacyWallet(s.best);
        }
        const owned = Array.isArray(parsed.owned) ? parsed.owned.filter(function (id) { return !!SKIN_BY_ID[id]; }) : [];
        if (owned.indexOf('classic') === -1) owned.unshift('classic');
        s.owned = owned;
        s.equipped = (parsed.equipped && owned.indexOf(parsed.equipped) !== -1) ? parsed.equipped : 'classic';
        /* Duplicate copies & fusion levels: saves from before the fusion update
           simply start with 1 copy / Lv.1 for every owned skin. */
        s.copies = {}; s.levels = {};
        const rawCopies = (parsed.copies && typeof parsed.copies === 'object') ? parsed.copies : {};
        const rawLevels = (parsed.levels && typeof parsed.levels === 'object') ? parsed.levels : {};
        const maxC = FUSION.maxCopies || 9, maxL = FUSION.maxLevel || 5;
        s.owned.forEach(function (id) {
          const c = parseInt(rawCopies[id], 10);
          const lv = parseInt(rawLevels[id], 10);
          s.copies[id] = (id === 'classic') ? 1 : Math.max(1, Math.min(maxC, isFinite(c) ? c : 1));
          s.levels[id] = (id === 'classic') ? 1 : Math.max(1, Math.min(maxL, isFinite(lv) ? lv : 1));
        });
        /* Migration: the stage order now follows real tower height, so a save
           from an earlier build may have cleared a tower that moved later in
           the list. Keep every cleared tower's next stage open (id-based best
           records are kept as-is). */
        STAGES.forEach(function (st, idx) {
          const b = s.best[st.id];
          if (b && b.cleared && s.unlocked < STAGES.length && s.unlocked < idx + 2) s.unlocked = Math.min(STAGES.length, idx + 2);
        });
        /* ---- game modes (하위 호환: 예전 저장 파일에는 없음 → 일반 모드) ----
           normal progress stays in the untouched top-level unlocked/best;
           every other mode combination lives in modeProgress[key]. */
        s.activeModes = [];
        const validModeIds = (DATA.GAME_MODES || []).map(function (m) { return m.id; });
        (Array.isArray(parsed.activeModes) ? parsed.activeModes : []).forEach(function (id) {
          if (validModeIds.indexOf(id) !== -1 && s.activeModes.indexOf(id) === -1 && s.activeModes.length < (DATA.GAME_MODE_MAX || 2)) s.activeModes.push(id);
        });
        s.modeProgress = {};
        const rawMP = (parsed.modeProgress && typeof parsed.modeProgress === 'object' && !Array.isArray(parsed.modeProgress)) ? parsed.modeProgress : {};
        Object.keys(rawMP).forEach(function (key) {
          if (key === 'normal') return;
          const mp = rawMP[key];
          if (!mp || typeof mp !== 'object' || Array.isArray(mp)) return;
          const cleanBest = {};
          STAGES.forEach(function (st) {
            const b = (mp.best && typeof mp.best === 'object') ? mp.best[st.id] : null;
            if (b && typeof b === 'object') cleanBest[st.id] = b;
          });
          let u = Math.max(1, Math.min(STAGES.length, parseInt(mp.unlocked, 10) || 1));
          STAGES.forEach(function (st, idx) {
            const b = cleanBest[st.id];
            if (b && b.cleared) u = Math.max(u, Math.min(STAGES.length, idx + 2));
          });
          s.modeProgress[key] = { unlocked: u, best: cleanBest };
        });
        s.modeRewards = {};
        const rawMR = (parsed.modeRewards && typeof parsed.modeRewards === 'object' && !Array.isArray(parsed.modeRewards)) ? parsed.modeRewards : {};
        (DATA.GAME_MODES || []).forEach(function (m) { if (rawMR[m.id]) s.modeRewards[m.id] = true; });
        /* reward skin sync: every mode that grants a reward skin keeps its
           granted flag and ownership in sync (thief → 그림자 도둑 · hard → 별 머리 등반가) */
        (DATA.GAME_MODES || []).forEach(function (m) {
          if (!m.rewardSkin) return;
          const rs = m.rewardSkin;
          if (s.modeRewards[m.id] && s.owned.indexOf(rs) === -1) s.owned.push(rs);
          if (s.owned.indexOf(rs) !== -1) {
            s.modeRewards[m.id] = true;
            if (!s.copies[rs]) s.copies[rs] = 1;
            if (!s.levels[rs]) s.levels[rs] = 1;
          }
        });
        /* ---- 물감 (하위 호환: 예전 저장에는 없음 → 빈 목록 / 기본 색) ---- */
        const validPaintIds = PAINTS.map(function (p) { return p.id; });
        s.ownedPaints = [];
        (Array.isArray(parsed.ownedPaints) ? parsed.ownedPaints : []).forEach(function (id) {
          if (validPaintIds.indexOf(id) !== -1 && s.ownedPaints.indexOf(id) === -1) s.ownedPaints.push(id);
        });
        s.paintColors = { cap: null, jacket: null, scarf: null };
        const rawPC = (parsed.paintColors && typeof parsed.paintColors === 'object' && !Array.isArray(parsed.paintColors)) ? parsed.paintColors : {};
        PAINT_PARTS.forEach(function (part) {
          const pid = rawPC[part.id];
          if (typeof pid === 'string' && s.ownedPaints.indexOf(pid) !== -1) s.paintColors[part.id] = pid;
        });
        /* ---- 장착 아이템 (꾸미기 전용) ---- */
        const validItemIds = ITEMS.map(function (it) { return it.id; });
        s.ownedItems = [];
        (Array.isArray(parsed.ownedItems) ? parsed.ownedItems : []).forEach(function (id) {
          if (validItemIds.indexOf(id) !== -1 && s.ownedItems.indexOf(id) === -1) s.ownedItems.push(id);
        });
        s.equippedItems = { hat: null, back: null };
        const rawEI = (parsed.equippedItems && typeof parsed.equippedItems === 'object' && !Array.isArray(parsed.equippedItems)) ? parsed.equippedItems : {};
        ITEM_SLOTS.forEach(function (slot) {
          const iid = rawEI[slot.id];
          if (typeof iid === 'string' && ITEM_BY_ID[iid] && ITEM_BY_ID[iid].slot === slot.id && s.ownedItems.indexOf(iid) !== -1) s.equippedItems[slot.id] = iid;
        });
        /* ---- 부가 기능 설치 목록 ---- */
        s.installedAddons = [];
        (Array.isArray(parsed.installedAddons) ? parsed.installedAddons : []).forEach(function (id) {
          if (ADDON_BY_ID[id] && s.installedAddons.indexOf(id) === -1) s.installedAddons.push(id);
        });
        /* ---- 부가 기능 ON/OFF 토글 (하위 호환: 예전 저장에는 없음 → 설치된 기능은 모두 ON) ---- */
        s.addonToggle = {};
        const rawAT = (parsed.addonToggle && typeof parsed.addonToggle === 'object' && !Array.isArray(parsed.addonToggle)) ? parsed.addonToggle : {};
        s.installedAddons.forEach(function (id) {
          s.addonToggle[id] = rawAT[id] === false ? false : true;
        });
        /* ---- 스피드 랭킹 로컬 기록 (모드 조합 key → 타워 id → 상위 10개) ---- */
        s.localRankings = {};
        const rawLR = (parsed.localRankings && typeof parsed.localRankings === 'object' && !Array.isArray(parsed.localRankings)) ? parsed.localRankings : {};
        Object.keys(rawLR).forEach(function (mk) {
          if (!/^[a-z+]{1,24}$/.test(mk)) return;
          const bucket = rawLR[mk];
          if (!bucket || typeof bucket !== 'object' || Array.isArray(bucket)) return;
          const cleanBucket = {};
          STAGES.forEach(function (st) {
            const list = Array.isArray(bucket[st.id]) ? bucket[st.id] : null;
            if (!list) return;
            const cleaned = list.map(function (e) {
              if (!e || typeof e !== 'object') return null;
              const time = Number(e.time);
              if (!isFinite(time) || time <= 0) return null;
              return {
                name: sanitizeRankName(e.name) || RANK_NAME_DEFAULT,
                time: Math.round(time * 100) / 100,
                stars: Math.max(0, Math.min(3, parseInt(e.stars, 10) || 0)),
                at: (typeof e.at === 'string' && e.at) ? e.at.slice(0, 32) : ''
              };
            }).filter(Boolean).sort(rankSort).slice(0, RANK_LOCAL_LIMIT);
            if (cleaned.length) cleanBucket[st.id] = cleaned;
          });
          if (Object.keys(cleanBucket).length) s.localRankings[mk] = cleanBucket;
        });
        s.rankName = sanitizeRankName(parsed.rankName);
        /* ---- v1.3.0 모바일 버튼 크기 (-5 ~ +5 정수 · 기본 0 · 구버전 저장에는 없음 → 0) ---- */
        const bsRaw = parseInt(parsed.buttonScale, 10);
        s.buttonScale = isFinite(bsRaw) ? Math.max(BUTTON_SCALE_MIN, Math.min(BUTTON_SCALE_MAX, bsRaw)) : 0;
      }
      return s;
  }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* storage unavailable */ }
    if (!applyingRemote) {
      saveRevision += 1;
      scheduleAutoSync();
    }
  }
  function fmtNum(n) { return String(Math.floor(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function updateWalletUI(bump) {
    const txt = fmtNum(save.wallet);
    hudCache['hud-wallet'] = txt;
    hudCache.walletVal = save.wallet;
    ['hud-wallet', 'shop-wallet', 'stages-wallet', 'title-wallet', 'vault-wallet'].forEach(function (id) {
      const el = $(id);
      if (el) el.textContent = txt;
    });
    const wb = $('hud-wallet-box');
    if (wb && bump) { wb.classList.remove('bump'); void wb.offsetWidth; wb.classList.add('bump'); }
  }
  function addWallet(n, opts) {
    n = Math.floor(n || 0);
    if (!n) return;
    save.wallet = Math.max(0, save.wallet + n);
    persist();
    updateWalletUI(!(opts && opts.silent));
  }
  function totalStars() {
    return STAGES.reduce(function (n, st) { const b = save.best[st.id]; return n + (b && b.stars ? b.stars : 0); }, 0);
  }
  function rankSort(a, b) { return a.time - b.time; }

  /* =========================================================
     꾸미기 (물감 · 장착 아이템) · 부가 기능 helpers
     ========================================================= */
  function hasAddon(id) { return Array.isArray(save.installedAddons) && save.installedAddons.indexOf(id) !== -1; }
  /* 설치된 부가 기능이 켜져 있는지 (addonToggle[id] === false 일 때만 OFF) */
  function isAddonOn(id) { return hasAddon(id) && !(save.addonToggle && save.addonToggle[id] === false); }
  function customVaultVisible() { return hasAddon(CUSTOM_ADDON) && isAddonOn(CUSTOM_ADDON) && !!account; }
  /* 저장된 paintColors(물감 id) → art.js 가 쓰는 { cap: {color, shade, light}, ... } 또는 null */
  function resolvePaintPalette() {
    const pc = save.paintColors || {};
    const out = { cap: null, jacket: null, scarf: null };
    let any = false;
    PAINT_PARTS.forEach(function (part) {
      const p = PAINT_BY_ID[pc[part.id]];
      if (p) { out[part.id] = { id: p.id, name: p.name, color: p.color, shade: p.shade, light: p.light }; any = true; }
    });
    return any ? out : null;
  }
  function activeItems() {
    const ei = save.equippedItems || {};
    return { hat: ei.hat || null, back: ei.back || null };
  }
  function applyLookToGame() {
    if (Game.setPaint) Game.setPaint(resolvePaintPalette());
    if (Game.setItems) Game.setItems(activeItems());
  }

  /* =========================================================
     v1.3.0 맞춤설정 — 모바일 버튼 크기 (-5 ~ +5 · 기본 0 · localStorage + 계정 저장 동기화)
     ========================================================= */
  function clampButtonScale(v) {
    const n = Math.round(Number(v));
    if (!isFinite(n)) return 0;
    return Math.max(BUTTON_SCALE_MIN, Math.min(BUTTON_SCALE_MAX, n));
  }
  function touchScaleFor(v) { return 1 + clampButtonScale(v) * BUTTON_SCALE_STEP; }
  function buttonScaleValue() { return clampButtonScale(save && save.buttonScale); }
  function applyButtonScale() {
    const v = buttonScaleValue();
    const sc = touchScaleFor(v);
    try {
      document.documentElement.style.setProperty('--touch-scale', String(Math.round(sc * 1000) / 1000));
      document.documentElement.setAttribute('data-button-scale', String(v));
    } catch (e) { /* ignore */ }
    renderButtonScaleUI();
  }
  function renderButtonScaleUI() {
    const v = buttonScaleValue();
    const rng = $('btnscale-range');
    if (rng) rng.value = String(v);
    const minus = $('btnscale-minus'); const plus = $('btnscale-plus');
    if (minus) minus.disabled = v <= BUTTON_SCALE_MIN;
    if (plus) plus.disabled = v >= BUTTON_SCALE_MAX;
    const val = $('btnscale-value');
    if (val) val.textContent = v === 0 ? '0 (기본)' : ((v > 0 ? '+' : '') + v + ' · ' + Math.round(touchScaleFor(v) * 100) + '%');
    const rst = $('btnscale-reset');
    if (rst) rst.disabled = v === 0;
  }
  function setButtonScale(v, opts) {
    const n = clampButtonScale(v);
    save.buttonScale = n;
    if (!(opts && opts.silent)) persist();
    applyButtonScale();
    return n;
  }
  function resetButtonScale() { return setButtonScale(0); }
  function clearedCount() {
    return STAGES.filter(function (st) { return save.best[st.id] && save.best[st.id].cleared; }).length;
  }

  /* =========================================================
     GAME MODES — helpers (progress is stored per mode combination)
     ========================================================= */
  function modeInfo(id) {
    for (let i = 0; i < GAME_MODES.length; i++) if (GAME_MODES[i].id === id) return GAME_MODES[i];
    return null;
  }
  function normalizeActiveModes(list) {
    const valid = GAME_MODES.map(function (m) { return m.id; });
    const out = [];
    (Array.isArray(list) ? list : []).forEach(function (id) {
      if (valid.indexOf(id) !== -1 && out.indexOf(id) === -1 && out.length < GAME_MODE_MAX) out.push(id);
    });
    return out;
  }
  function activeModes() { return normalizeActiveModes(save.activeModes || []); }
  function currentModeKey() { return DATA.modeKey ? DATA.modeKey(activeModes()) : 'normal'; }
  /* normal → original top-level { unlocked, best } ; any mode combo → its own bucket (starts at stage 1 only) */
  function progressFor(key) {
    if (key === 'normal') return { unlocked: save.unlocked, best: save.best };
    const mp = (save.modeProgress && save.modeProgress[key]) ? save.modeProgress[key] : null;
    return mp ? { unlocked: Math.max(1, mp.unlocked || 1), best: mp.best || {} } : { unlocked: 1, best: {} };
  }
  function ensureModeProgress(key) {
    if (key === 'normal') return { unlocked: save.unlocked, best: save.best };
    if (!save.modeProgress || typeof save.modeProgress !== 'object') save.modeProgress = {};
    if (!save.modeProgress[key]) save.modeProgress[key] = { unlocked: 1, best: {} };
    return save.modeProgress[key];
  }
  function modeNamesText(ids) {
    const list = normalizeActiveModes(ids);
    if (!list.length) return '일반 모드';
    return list.map(function (id) { const m = modeInfo(id); return m ? m.name : id; }).join(' + ');
  }
  function modeBadgesHtml(ids) {
    const list = normalizeActiveModes(ids);
    if (!list.length) return '<span class="mode-badge mode-normal">일반</span>';
    return list.map(function (id) {
      const m = modeInfo(id);
      return '<span class="mode-badge mode-' + id + '">' + (m ? m.badge : id) + '</span>';
    }).join('');
  }

  /* =========================================================
     screens
     ========================================================= */
  function showScreen(id) {
    if (shopOpen) closeShop();
    if (rankOpen) closeRanking();
    document.querySelectorAll('.screen').forEach(function (el) {
      el.classList.toggle('active', el.id === id);
    });
    screen = id;
    if (id !== 's-game') { Game.releaseAll(); }
    if (id === 's-stages') renderStageList();
    if (id === 's-title') refreshTitle();
    updateWalletUI(false);
  }

  function refreshTitle() {
    const el = $('title-stats');
    if (!el) return;
    const cleared = clearedCount();
    el.innerHTML = '<span class="stat-chip">정복한 타워 <b>' + cleared + '</b> / ' + STAGES.length + '</span>'
      + '<span class="stat-chip">★ <b>' + totalStars() + '</b> / ' + (STAGES.length * 3) + '</span>'
      + '<span class="wallet-chip" title="보유 코인 (지갑)"><span class="wallet-label">보유 코인</span> ★ <b id="title-wallet">' + fmtNum(save.wallet) + '</b></span>';
  }

  /* =========================================================
     stage select
     ========================================================= */
  function renderStageList() {
    const list = $('stage-list');
    list.innerHTML = '';
    const modes = activeModes();
    const key = currentModeKey();
    const prog = progressFor(key);
    const bestMap = prog.best || {};
    const showRank = hasAddon(SPEED_RANKING_ADDON);
    list.setAttribute('data-mode-key', key);
    STAGES.forEach(function (st, idx) {
      const locked = (idx + 1) > prog.unlocked;
      const best = bestMap[st.id];
      const card = document.createElement('article');
      card.className = 'stage-card' + (locked ? ' locked' : '') + (best && best.cleared ? ' cleared' : '');
      card.setAttribute('data-idx', String(idx));
      card.setAttribute('data-stage', st.id);
      card.tabIndex = locked ? -1 : 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', 'STAGE ' + st.no + ' ' + st.name + (locked ? ' (잠김)' : ''));
      const stars = best && best.stars ? best.stars : 0;
      let starsHtml = '';
      for (let i = 0; i < 3; i++) starsHtml += '<span class="' + (i < stars ? 'on' : 'off') + '">★</span>';
      const bestHtml = (best && best.cleared)
        ? '<div class="card-record"><span class="rec-time">최고 ' + fmtTime(best.time) + '</span>' + starsHtml + '<span class="rec-coins">★ ' + (best.coins || 0) + '/' + (best.totalCoins || st.coins.length) + '</span></div>'
        : '<div class="card-record none">기록 없음 — 아직 오르지 않았어요</div>';
      card.innerHTML =
        '<div class="card-top"><span class="stage-no">STAGE ' + st.no + '</span><span class="stage-city">' + st.city + '</span></div>'
        + '<div class="card-art-wrap"><canvas class="card-art" width="160" height="92"></canvas>'
        + (showRank ? '<button class="rank-btn" type="button" data-rank-stage="' + st.id + '" data-mode-key="' + key + '" aria-label="' + st.name + ' 스피드 랭킹 보기" title="스피드 랭킹">🏆</button>' : '')
        + (locked ? '<div class="card-lock"><span class="lock-glyph" aria-hidden="true"></span><small>이전 타워를 정복하면 열립니다</small></div>' : '')
        + '</div>'
        + '<div class="card-body">'
        + '<h3>' + st.name + ' <small>' + st.heightM + 'm</small></h3>'
        + '<p class="card-tagline">' + st.tagline + '</p>'
        + '<div class="chips">' + st.gimmicks.map(function (g) { return '<span class="chip">' + g + '</span>'; }).join('') + '</div>'
        + bestHtml
        + '</div>';
      if (showRank) {
        const rbtn = card.querySelector('.rank-btn');
        if (rbtn) {
          rbtn.addEventListener('click', function (e) {
            e.preventDefault(); e.stopPropagation();
            Audio.unlock(); Audio.play('click');
            openRanking(st.id, key);
          });
          rbtn.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); openRanking(st.id, key); }
          });
          rbtn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
        }
      }
      if (!locked) {
        card.addEventListener('click', function () { Audio.unlock(); Audio.play('start'); startStage(idx); });
        card.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startStage(idx); }
        });
      }
      list.appendChild(card);
    });
    const starsNow = STAGES.reduce(function (n, st) { const b = bestMap[st.id]; return n + (b && b.stars ? b.stars : 0); }, 0);
    $('total-stars').textContent = '★ ' + starsNow + ' / ' + (STAGES.length * 3);
    /* 나만의 스테이지 보관소 — 부가 기능 구매 + 계정 연동 + ON 일 때만 부르즈 할리파 바로 다음에 표시 */
    if (customVaultVisible()) list.appendChild(makeVaultCard());
    const bar = $('stages-modes');
    if (bar) bar.innerHTML = modeBadgesHtml(modes) + (key !== 'normal' ? '<span class="mode-progress-note">' + modeNamesText(modes) + ' 전용 진행도</span>' : '') + (showRank ? '<span class="mode-progress-note rank-on-note">🏆 스피드 랭킹 설치됨</span>' : '');
    updateWalletUI(false);
    drawStageThumbs(true);
  }

  function drawStageThumbs(force) {
    if (screen !== 's-stages') return;
    const cards = document.querySelectorAll('#stage-list .stage-card[data-stage]');
    const t = performance.now() / 1000;
    cards.forEach(function (card, i) {
      const cv = card.querySelector('canvas.card-art');
      if (!cv) return;
      TArt.drawStageThumb(cv, STAGES[i], force ? 0.6 : t);
    });
    const vaultArt = document.getElementById('vault-card-art');
    if (vaultArt) {
      const s = vaultStages.filter(function (v) { return v.slot === 1; })[0] || null;
      TArt.drawCustomThumb(vaultArt, s || defaultStageTemplate(1), force ? 0.6 : t);
    }
  }

  function makeVaultCard() {
    const card = document.createElement('article');
    card.className = 'stage-card vault-card';
    card.id = 'vault-card';
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', '나만의 스테이지 보관소');
    const saved = vaultStages.length;
    card.innerHTML =
      '<div class="card-top"><span class="stage-no">CUSTOM</span><span class="stage-city">보관소</span></div>'
      + '<div class="card-art-wrap"><canvas class="vault-card-art" id="vault-card-art" width="160" height="92"></canvas></div>'
      + '<div class="card-body">'
      + '<h3>나만의 스테이지 보관소</h3>'
      + '<p class="card-tagline">블록을 직접 설치해 내 타워를 만들고, 최대 3개까지 보관하고 공유해 보세요!</p>'
      + '<div class="chips"><span class="chip">🛠️ 직접 만들기</span><span class="chip">최대 3개</span><span class="chip">📤 공유 링크</span></div>'
      + '<div class="card-record"><span class="rec-coins">저장된 스테이지 <b id="vault-card-count">' + (vaultLoaded ? saved : '—') + '</b> / ' + CUSTOM_MAX_SLOTS + '</span></div>'
      + '</div>';
    card.addEventListener('click', function () { Audio.unlock(); Audio.play('start'); openVault(); });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openVault(); }
    });
    /* 계정 서버에서 저장된 스테이지 수를 미리 불러와 카드에 보여 줍니다 */
    if (account && !vaultLoading) prefetchVaultStages();
    return card;
  }

  /* =========================================================
     stage start / HUD
     ========================================================= */
  function startStage(idx) {
    currentStageIdx = idx;
    currentCustomStage = null;
    currentCustomSource = null;
    $('btn-quit').textContent = '타워 선택';
    resultShown = false;
    for (const k in hudCache) delete hudCache[k];
    $('paused').hidden = true;
    $('result').hidden = true;
    $('tip').hidden = true;
    $('toast').className = 'toast';
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    Game.setModes(activeModes());
    showScreen('s-game');
    Game.startStage(idx);
  }

  function onStageStart(stage, snap) {
    lastSnap = snap;
    // progress bar checkpoint marks
    const marks = $('prog-marks');
    marks.innerHTML = '';
    snap.checkpoints.forEach(function (cp, i) {
      const m = document.createElement('i');
      m.className = 'prog-mark';
      m.style.left = Math.max(0, Math.min(100, (cp.y / stage.heightPx) * 100)) + '%';
      m.title = cp.name;
      m.setAttribute('data-cp', String(i));
      marks.appendChild(m);
    });
    const goalMark = document.createElement('i');
    goalMark.className = 'prog-mark goal';
    goalMark.style.left = '100%';
    marks.appendChild(goalMark);
    // banner
    const banner = $('banner');
    $('banner-no').textContent = stage.custom ? 'CUSTOM' : 'STAGE ' + stage.no;
    $('banner-name').textContent = stage.name;
    $('banner-height').textContent = stage.custom
      ? (stage.heightM + 'm · ' + stage.city + ' · CUSTOM STAGE')
      : (stage.heightM + 'm · ' + stage.city + ' · ' + stage.en);
    banner.hidden = false;
    banner.classList.remove('show');
    void banner.offsetWidth;
    banner.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { banner.hidden = true; }, 2300);
    updateHud(snap);
  }

  function fmtTime(t) {
    if (t == null || isNaN(t)) return '00:00.00';
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    const c = Math.floor((t * 100) % 100);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(c).padStart(2, '0');
  }
  function setText(id, val) {
    if (hudCache[id] === val) return;
    hudCache[id] = val;
    const el = $(id);
    if (el) el.textContent = val;
  }

  function updateHud(snap) {
    lastSnap = snap;
    if (screen !== 's-game' || !snap || !snap.active) return;
    setText('hud-stage-no', snap.custom ? 'CUSTOM' : 'STAGE ' + snap.stageNo);
    setText('hud-stage-name', snap.stageName);
    setText('hud-target', String(snap.heightM));
    setText('hud-alt', String(snap.altitudeM));
    setText('hud-time', fmtTime(snap.cleared ? snap.clearTime : snap.time));
    setText('hud-coins', String(snap.coins));
    setText('hud-coins-total', String(snap.totalCoins));
    if (hudCache.walletVal !== save.wallet) updateWalletUI(false);
    /* active game mode badges ([하드] [도둑] / [일반]) — reflects the running stage's modes */
    const mh = modeBadgesHtml(snap.modes || []);
    if (hudCache.modes !== mh) {
      hudCache.modes = mh;
      const hm = $('hud-modes');
      if (hm) { hm.innerHTML = mh; hm.hidden = false; }
    }
    /* v1.3.0 신규 모드 HUD — 쓰나미 물 높이 · 투명 모드 기준 블록 상태 */
    let extra = '';
    if (snap.tsunami && snap.tsunami.active) {
      extra += '<span class="hud-extra-chip tsunami">🌊 물 높이 <b>' + fmtNum(snap.tsunami.waterM || 0) + 'm</b></span>';
    }
    if (snap.invisible && snap.invisible.active) {
      extra += '<span class="hud-extra-chip invisible' + (snap.invisible.reveal ? ' reveal' : '') + '">' + (snap.invisible.reveal ? '👁 기준 블록 위 — 실루엣 표시 중' : '👻 기준 블록 위에서만 발판이 보여요') + '</span>';
    }
    if (hudCache.modeExtra !== extra) {
      hudCache.modeExtra = extra;
      const hx = $('hud-mode-extra');
      if (hx) { hx.innerHTML = extra; hx.hidden = !extra; }
    }

    const pct = Math.round(Math.max(0, Math.min(1, snap.progress)) * 1000) / 10;
    if (hudCache.prog !== pct) {
      hudCache.prog = pct;
      $('prog-fill').style.width = pct + '%';
      $('prog-player').style.left = pct + '%';
    }
    // hearts
    let hh = '';
    for (let i = 0; i < snap.maxHearts; i++) hh += '<span class="heart' + (i < snap.hearts ? ' on' : ' off') + '">♥</span>';
    if (hudCache.hearts !== hh) {
      hudCache.hearts = hh;
      $('hud-hearts').innerHTML = hh;
      $('hud-hearts').classList.toggle('low', snap.hearts <= 1);
    }
    // checkpoint marks
    const cpState = snap.checkpoints.map(function (c) { return c.active ? '1' : '0'; }).join('');
    if (hudCache.cpState !== cpState) {
      hudCache.cpState = cpState;
      document.querySelectorAll('#prog-marks .prog-mark[data-cp]').forEach(function (el) {
        const i = parseInt(el.getAttribute('data-cp'), 10);
        el.classList.toggle('active', !!(snap.checkpoints[i] && snap.checkpoints[i].active));
      });
    }
    // wind indicator
    const wb = $('windbox');
    if (snap.wind) {
      wb.hidden = false;
      wb.classList.toggle('warn', snap.wind.phase === 'warn');
      wb.classList.toggle('active', snap.wind.phase === 'active');
      wb.classList.toggle('sand', !!snap.wind.color && snap.wind.color !== '#ffffff');
      setText('wind-label', snap.wind.phase === 'warn' ? (snap.wind.label || '강풍') + ' 예보!' : (snap.wind.label || '강풍') + '!');
      const arrow = $('wind-arrow');
      if (hudCache.windDir !== snap.wind.dir) {
        hudCache.windDir = snap.wind.dir;
        arrow.style.transform = snap.wind.dir > 0 ? 'scaleX(1)' : 'scaleX(-1)';
      }
    } else {
      if (hudCache.windHidden !== true) {
        hudCache.windHidden = true;
        wb.hidden = true;
      }
    }
    if (snap.wind) hudCache.windHidden = false;
  }

  /* =========================================================
     toast / tip
     ========================================================= */
  function showToast(text, kind) {
    const el = $('toast');
    el.textContent = text;
    el.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast'; }, 2200);
  }
  function showTip(text) {
    const el = $('tip');
    el.textContent = text;
    el.hidden = false;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(tipTimer);
    tipTimer = setTimeout(function () { el.hidden = true; }, 5200);
  }

  /* =========================================================
     result overlay
     ========================================================= */
  const RESULT_ACTIONS = { clear: 'clear', fail: 'fail', pause: 'pause' };

  /* 실패 원인 문구 — result.cause 기준(하드모드 추락 낙사는 원인이 더 분명하게) */
  function failCauseText(result) {
    const c = result && result.cause;
    if (c === 'fall') return (result && result.hard && !result.custom) ? '높은 곳에서 추락했습니다!' : '발판 아래로 추락했습니다!';
    if (c === 'water') return '쓰나미에 휩쓸렸습니다!';
    if (c === 'police') return '순찰 경찰에게 붙잡혔습니다!';
    if (c === 'bolt') return '낙하 볼트에 맞았습니다!';
    if (c === 'spike') return '가시 블록에 부딪혔습니다!';
    if (c === 'hurt') return '장애물에 부딪혔습니다!';
    return '';
  }

  function clearGameOverlays() {
    $('result').hidden = true;
    $('paused').hidden = true;
    Game.stop();
  }

  function customResultDestination() {
    const src = currentCustomSource || {};
    if (src.type === 'editor-test') return { label: '에디터로', fn: function () { returnToEditorFromTest(); } };
    if (src.type === 'vault') return { label: '보관소로', fn: function () { clearGameOverlays(); openVault(); } };
    return { label: '타워 선택으로', fn: function () { clearGameOverlays(); clearSharedHash(); showScreen('s-stages'); } };
  }

  /* 나만의 스테이지 · 공유 스테이지 결과 — 공식 타워 기록/보상/코인과 완전히 분리 (무한 코인 방지) */
  function showCustomResult(result) {
    resultShown = true;
    const isClear = result.kind === 'clear';
    const overlay = $('result');
    overlay.hidden = false;
    overlay.classList.toggle('fail', !isClear);
    const src = currentCustomSource || {};
    const shared = src.type === 'shared';
    $('result-kicker').textContent = isClear ? 'CUSTOM STAGE CLEAR' : 'OUT OF HEARTS';
    $('result-title').textContent = isClear ? (shared ? '공유 스테이지 클리어!' : '나만의 스테이지 클리어!') : '하트를 모두 잃었어요';
    $('result-sub').textContent = isClear
      ? (result.stageName + ' · ' + (result.author ? result.author + '님의 스테이지' : '내가 만든 스테이지') + ' — 정상까지 올랐습니다!')
      : ((failCauseText(result) ? failCauseText(result) + ' ' : '') + '도달 고도 ' + result.maxAltM + 'm / ' + result.heightM + 'm — 다시 도전해 보세요!');
    $('result-stars').hidden = true;
    const rows = [];
    if (isClear) {
      rows.push(row('클리어 타임', fmtTime(result.time)));
      rows.push(row('남은 하트', '♥ ' + result.hearts + ' / ' + result.maxHearts));
    } else {
      rows.push(row('도달 고도', result.maxAltM + 'm / ' + result.heightM + 'm'));
      rows.push(row('진행 시간', fmtTime(result.time)));
    }
    rows.push(row('낙하 · 피격', result.falls + '회 · ' + result.hits + '회'));
    rows.push(row('게임모드', modeNamesText(result.modes || activeModes())));
    rows.push(row('보상 안내', '커스텀 스테이지는 공식 타워 진행도 · 코인 보상과 따로 기록됩니다'));
    $('result-stats').innerHTML = rows.join('');

    const actions = $('result-actions');
    actions.innerHTML = '';
    function addBtn(label, cls, fn, id) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ' + cls;
      b.textContent = label;
      if (id) b.id = id;
      b.addEventListener('click', function () { Audio.unlock(); Audio.play('click'); fn(); });
      actions.appendChild(b);
      return b;
    }
    addBtn('다시 도전', 'primary', function () { restartCurrentStage(); }, 'btn-retry-stage');
    const dest = customResultDestination();
    addBtn(dest.label, '', dest.fn, 'btn-result-stages');
    const first = actions.querySelector('button');
    if (first) first.focus();
  }

  function showResult(result) {
    if (result && result.custom) { showCustomResult(result); return; }
    resultShown = true;
    const isClear = result.kind === 'clear';
    const overlay = $('result');
    overlay.hidden = false;
    overlay.classList.toggle('fail', !isClear);
    const isFinal = isClear && result.stageIdx === STAGES.length - 1;
    $('result-kicker').textContent = isClear ? (isFinal ? 'ALL TOWERS CLEARED · WORLD COMPLETE' : 'TOWER CLEARED') : 'OUT OF HEARTS';
    $('result-title').textContent = isClear ? result.stageName + ' 정상 정복!' : '하트를 모두 잃었어요';
    $('result-sub').textContent = isClear
      ? result.stageCity + ' · ' + result.heightM + 'm — ' + (isFinal ? '세계의 모든 타워를 정복했습니다!' : '세계의 타워를 하나 정복했습니다!')
      : ((failCauseText(result) ? failCauseText(result) + ' ' : '') + '도달 고도 ' + result.maxAltM + 'm / ' + result.heightM + 'm — 다시 도전해 보세요!');

    const starsEl = $('result-stars');
    if (isClear) {
      let s = '';
      for (let i = 0; i < 3; i++) s += '<span class="rstar ' + (i < result.stars ? 'on' : 'off') + '">★</span>';
      starsEl.innerHTML = s;
      starsEl.hidden = false;
    } else {
      starsEl.hidden = true;
    }

    const resultModeIds = Array.isArray(result.modes) ? normalizeActiveModes(result.modes) : activeModes();
    const resultModeKey = DATA.modeKey ? DATA.modeKey(resultModeIds) : 'normal';
    const prog = progressFor(resultModeKey);
    const prev = (prog.best && prog.best[result.stageId]) || null;
    let newBest = false, newStars = false;
    let firstClear = false;
    let clearBonus = 0;
    let rewardResults = [];   /* [{ modeId, skinId, status: 'earned' | 'owned' }] */
    if (isClear) {
      if (!prev || !prev.cleared || result.time < prev.time) newBest = true;
      if (!prev || result.stars > (prev.stars || 0)) newStars = true;
      firstClear = !(prev && prev.cleared);
      clearBonus = firstClear ? (COIN_RULES.firstClearBonus || 0) : (COIN_RULES.repeatClearBonus || 0);
      save.wallet += clearBonus;
      const record = {
        cleared: true,
        time: (prev && prev.cleared && prev.time < result.time) ? prev.time : result.time,
        coins: Math.max(result.coins, (prev && prev.coins) || 0),
        totalCoins: result.totalCoins,
        stars: Math.max(result.stars, (prev && prev.stars) || 0),
        clears: ((prev && prev.clears) || 0) + 1
      };
      if (resultModeKey === 'normal') {
        /* normal mode keeps using the original top-level fields */
        save.best[result.stageId] = record;
        if (result.stageIdx + 1 < STAGES.length && save.unlocked < result.stageIdx + 2) {
          save.unlocked = result.stageIdx + 2;
        }
      } else {
        /* mode combination → independent unlock / best / stars bucket */
        const mp = ensureModeProgress(resultModeKey);
        if (!mp.best || typeof mp.best !== 'object') mp.best = {};
        mp.best[result.stageId] = record;
        if (result.stageIdx + 1 < STAGES.length && (mp.unlocked || 1) < result.stageIdx + 2) {
          mp.unlocked = Math.min(STAGES.length, result.stageIdx + 2);
        } else if (!mp.unlocked) {
          mp.unlocked = 1;
        }
      }
      /* mode rewards: clearing Burj Khalifa (stage 12) with a reward mode ON
         grants that mode's reward skin forever. With hard + thief both ON
         both skins (star + thief) are granted together. Already-owned skins
         are never granted twice. */
      if (result.stageIdx === STAGES.length - 1) {
        resultModeIds.forEach(function (mid) {
          const m = modeInfo(mid);
          if (!m || !m.rewardSkin) return;
          const rs = m.rewardSkin;
          if (skinOwned(rs)) {
            save.modeRewards[mid] = true;
            rewardResults.push({ modeId: mid, skinId: rs, status: 'owned' });
          } else {
            save.owned.push(rs);
            save.copies[rs] = 1;
            save.levels[rs] = 1;
            save.modeRewards[mid] = true;
            rewardResults.push({ modeId: mid, skinId: rs, status: 'earned' });
          }
        });
      }
      /* 스피드 랭킹: 기기 내 기록 자동 저장 + (부가 기능 설치 + Worker 설정 시) 서버 전체 랭킹에 자동 등록 */
      recordLocalRanking(resultModeKey, result.stageId, result.time, result.stars);
      persist();
      updateWalletUI(true);
      if (hasAddon(SPEED_RANKING_ADDON)) {
        submitServerRanking(resultModeKey, result.stageId, result.time, result.stars).then(function (out) {
          if (out && out.ok) showToast('🏆 스피드 랭킹' + (out.rank ? ' ' + out.rank + '위' : '') + '에 기록을 등록했습니다!', 'checkpoint');
        });
      }
      window.dispatchEvent(new CustomEvent('tower-save-updated'));
    }

    const stats = $('result-stats');
    if (isClear) {
      stats.innerHTML =
        row('클리어 타임', fmtTime(result.time) + (newBest ? ' <span class="badge">NEW BEST!</span>' : ''))
        + row('코인', '★ ' + result.coins + ' / ' + result.totalCoins)
        + row('코인 보상', '+★ ' + clearBonus + (firstClear ? ' (첫 정복 보너스)' : ' (재클리어 보너스)') + ' · 지갑 ★ ' + fmtNum(save.wallet))
        + row('남은 하트', '♥ ' + result.hearts + ' / ' + result.maxHearts)
        + row('별점', '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars) + (newStars ? ' <span class="badge gold">신기록</span>' : ''))
        + row('기록 기준', '2★ 코인 60% · 3★ 코인 80% + ' + fmtTime(result.star3Time) + ' 이내')
        + row('낙하 · 피격', result.falls + '회 · ' + result.hits + '회');
      if (isFinal) {
        stats.innerHTML += row('세계 완주', '★ ' + STAGES.length + ' / ' + STAGES.length + ' 타워 · ' + totalStars() + ' / ' + (STAGES.length * 3) + '★');
      }
      stats.innerHTML += row('게임모드', modeNamesText(resultModeIds) + (resultModeKey !== 'normal' ? ' <span class="badge">' + resultModeKey + '</span>' : ''));
      rewardResults.forEach(function (rr) {
        const rskin = SKIN_BY_ID[rr.skinId];
        if (rr.skinId === 'thief') {
          if (rr.status === 'earned') stats.innerHTML += row('도둑 스킨 선물', '🎁 영구 지급! 인벤토리(E)에서 장착할 수 있어요');
          else stats.innerHTML += row('도둑 스킨', '✓ 이미 보유 중');
          return;
        }
        const gift = (rskin && rskin.giftName) || ((rskin ? rskin.name : rr.skinId) + ' 스킨');
        if (rr.status === 'earned') stats.innerHTML += row(gift, '🎁 ' + gift + ' 선물 — 영구 지급! 인벤토리(E)에서 장착할 수 있어요');
        else stats.innerHTML += row(gift, '✓ 이미 보유 중');
      });
    } else {
      stats.innerHTML =
        row('도달 고도', result.maxAltM + 'm / ' + result.heightM + 'm')
        + row('진행 시간', fmtTime(result.time))
        + row('모은 코인', '★ ' + result.coins + ' / ' + result.totalCoins)
        + row('지갑 적립', '+★ ' + result.coins + ' · 보유 ★ ' + fmtNum(save.wallet) + ' (주운 코인은 그대로 남아요)')
        + row('게임모드', modeNamesText(resultModeIds) + (resultModeKey !== 'normal' ? ' <span class="badge">' + resultModeKey + '</span>' : ''))
        + row('낙하 · 피격', result.falls + '회 · ' + result.hits + '회');
    }

    const actions = $('result-actions');
    actions.innerHTML = '';
    function addBtn(label, cls, fn) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ' + cls;
      b.textContent = label;
      b.addEventListener('click', function () { Audio.unlock(); Audio.play('click'); fn(); });
      actions.appendChild(b);
      return b;
    }
    if (isClear && result.stageIdx + 1 < STAGES.length) {
      const next = addBtn('다음 타워 ▶', 'primary', function () { startStage(result.stageIdx + 1); });
      next.id = 'btn-next-stage';
    }
    const again = addBtn(isClear ? '다시 오르기' : '다시 도전', isClear ? '' : 'primary', function () { startStage(result.stageIdx); });
    again.id = 'btn-retry-stage';
    const toList = addBtn('타워 선택', '', function () { quitToStages(); });
    toList.id = 'btn-result-stages';
    if (isClear && result.stageIdx === STAGES.length - 1) {
      const sub = document.createElement('p');
      sub.className = 'all-clear-note';
      sub.textContent = '★ 세계의 모든 타워를 정복했습니다! ★ · ★ ' + totalStars() + ' / ' + (STAGES.length * 3) + '★';
      actions.appendChild(sub);
    }
    // first button focus for keyboard users
    const first = actions.querySelector('button');
    if (first) first.focus();
  }
  function row(k, v) {
    return '<div class="stat-row"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>';
  }

  function quitToStages() {
    clearGameOverlays();
    showScreen('s-stages');
  }

  /* 일시정지 화면의 「타워 선택」 버튼 — 커스텀/공유 스테이지면 그 출처로 돌아갑니다 */
  function quitCurrent() {
    if (currentCustomStage) {
      const dest = customResultDestination();
      clearGameOverlays();
      dest.fn();
      return;
    }
    quitToStages();
  }

  /* =========================================================
     pause
     ========================================================= */
  function togglePause(force) {
    if (screen !== 's-game' || !Game.isActive()) return;
    if (Game.isOver() || Game.isCleared()) return;
    const next = (force !== undefined) ? force : !Game.isPaused();
    Game.setPaused(next);
    $('paused').hidden = !next;
    if (next) Audio.play('click');
  }

  /* =========================================================
     SHOP / INVENTORY / SKINS / DONATION MODAL
     ========================================================= */
  let shopOpen = false;
  let shopTab = 'shop';
  let shopSubTab = 'skins';          /* 상점 서브 카테고리: skins | paints | items | addons */
  let paintPart = 'jacket';          /* 인벤토리에서 물감을 칠할 현재 부위 */
  let shopAutoPaused = false;
  let shopMsgTimer = 0;
  let donateAmount = DONATION.defaultAmount || 3000;
  const SHOP_SUBS = ['skins', 'paints', 'items', 'addons'];

  /* ---- 스피드 랭킹 모달 상태 ---- */
  let rankOpen = false;
  let rankState = { stageId: null, modeKey: 'normal', entries: [], source: 'local', loading: false, note: '' };

  function skinOwned(id) { return save.owned.indexOf(id) !== -1; }
  function shopSkins() { return SKINS.filter(function (s) { return s.id !== 'classic' && !s.reward; }); }
  function coinSkins() { return SKINS.filter(function (s) { return s.id !== 'classic' && !s.premium && !s.reward; }); }
  function premiumSkins() { return SKINS.filter(function (s) { return !!s.premium; }); }
  function premiumPrice(skin) { return (PREMIUM && PREMIUM.priceKRW) || (skin && skin.price) || 500; }
  function copiesOf(id) { return Math.max(1, Math.min(FUSION.maxCopies || 9, parseInt(save.copies[id], 10) || 1)); }
  function levelOf(id) { return Math.max(1, Math.min(FUSION.maxLevel || 5, parseInt(save.levels[id], 10) || 1)); }
  function dupPriceOf(skin) { return skin.dupPrice || (skin.premium ? premiumPrice(skin) : skin.price); }
  function canFuseSkin(id) { return skinOwned(id) && id !== 'classic' && copiesOf(id) >= 2 && levelOf(id) < (FUSION.maxLevel || 5); }
  function abilityOf(id, level) {
    const lv = (level === undefined) ? levelOf(id) : level;
    if (DATA.resolveAbility) return DATA.resolveAbility(id, lv);
    return { id: id, level: lv, speedMul: 1, jumpMul: 1, windResist: 0, invulnMul: 1, iceGrip: 0, bonusHearts: 0, coinBonus: 0 };
  }
  function abilityChips(a) {
    const out = [];
    if (a.speedMul > 1.001) out.push('이동 +' + Math.round((a.speedMul - 1) * 100) + '%');
    if (a.jumpMul > 1.001) out.push('점프 +' + Math.round((a.jumpMul - 1) * 100) + '%');
    if (a.windResist > 0.001) out.push('바람 저항 ' + Math.round(a.windResist * 100) + '%');
    if (a.iceGrip > 0.001) out.push('유리 미끄럼 ' + Math.round(a.iceGrip * 100) + '% 완화');
    if (a.invulnMul > 1.001) out.push('피격 무적 +' + Math.round((a.invulnMul - 1) * 100) + '%');
    if (a.bonusHearts > 0) out.push('하트 +' + a.bonusHearts);
    if (a.coinBonus > 0) out.push('코인 +' + a.coinBonus);
    if (a.glide !== undefined && a.glide < 0.999) out.push('활공 (낙하 ' + Math.round((1 - a.glide) * 100) + '% 감소)');
    if (!out.length) out.push('기본 능력치 (보너스 없음)');
    return out;
  }

  function showShopMsg(text, kind, holdMs) {
    const el = $('shop-msg');
    if (!el) return;
    clearTimeout(shopMsgTimer);
    if (!text) { el.hidden = true; el.textContent = ''; el.className = 'shop-msg'; return; }
    el.textContent = text;
    el.className = 'shop-msg' + (kind ? ' ' + kind : '');
    el.hidden = false;
    shopMsgTimer = setTimeout(function () { el.hidden = true; }, holdMs || 4200);
  }

  function setShopTab(tab) {
    shopTab = (tab === 'inventory' || tab === 'modes') ? tab : 'shop';
    ['shop', 'inventory', 'modes'].forEach(function (t) {
      const on = shopTab === t;
      const tb = $('tab-' + t);
      if (tb) { tb.classList.toggle('active', on); tb.setAttribute('aria-selected', on ? 'true' : 'false'); }
      const pane = $('pane-' + t);
      if (pane) pane.hidden = !on;
    });
    if (shopTab === 'inventory') renderInventory();
    if (shopTab === 'modes') renderModes();
    if (shopTab === 'shop') setShopSubTab(shopSubTab);
    paintShopPreviews();
  }

  /* 상점 서브 카테고리 전환: 스킨 | 물감 | 장착 아이템 | 부가 기능 */
  function setShopSubTab(sub) {
    shopSubTab = SHOP_SUBS.indexOf(sub) !== -1 ? sub : 'skins';
    SHOP_SUBS.forEach(function (s) {
      const on = shopSubTab === s;
      const b = $('subtab-' + s);
      if (b) { b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); }
      const pane = $('shop-sub-' + s);
      if (pane) pane.hidden = !on;
    });
    paintShopPreviews();
  }

  function openShop(tab, sub) {
    if (resultShown && screen === 's-game') return;
    if (screen !== 's-game' && screen !== 's-stages' && screen !== 's-title') return;
    const wasClosed = !shopOpen;
    shopOpen = true;
    if (wasClosed && screen === 's-game' && Game.isActive() && !Game.isPaused() && !Game.isOver() && !Game.isCleared() && !resultShown) {
      /* freeze the climb while shopping so the climber never falls mid-purchase */
      shopAutoPaused = true;
      Game.releaseAll();
      Game.setPaused(true);
    }
    const modal = $('shop');
    modal.hidden = false;
    showShopMsg('');
    if (SHOP_SUBS.indexOf(sub) !== -1) shopSubTab = sub;
    renderShop();
    setShopTab(tab);
    updateWalletUI(false);
    if (wasClosed) Audio.play('click');
  }

  function closeShop() {
    if (!shopOpen) return;
    if (accountOpen) closeAccount();
    shopOpen = false;
    $('shop').hidden = true;
    if (shopAutoPaused) {
      shopAutoPaused = false;
      if (screen === 's-game' && Game.isActive() && Game.isPaused() && $('paused').hidden) Game.setPaused(false);
    }
    Audio.play('click');
  }

  function toggleShop(tab) {
    const t = (tab === 'inventory' || tab === 'modes') ? tab : 'shop';
    if (shopOpen) {
      if (shopTab === t) closeShop();
      else { setShopTab(t); Audio.play('click'); }
      return;
    }
    openShop(t);
  }

  const codeDrafts = {};   /* keeps the unlock-code inputs alive across re-renders */
  const redeemPending = {};   /* skinId → true while a server /redeem request is in flight */

  function abilityChipEls(a) {
    const wrap = document.createElement('div');
    wrap.className = 'skin-ability';
    abilityChips(a).forEach(function (txt) {
      const s = document.createElement('span');
      s.className = 'ability-chip';
      s.textContent = txt;
      wrap.appendChild(s);
    });
    return wrap;
  }

  function makeSkinCard(skin, mode) {
    const owned = skinOwned(skin.id);
    const equipped = save.equipped === skin.id;
    const isPremium = !!skin.premium;
    const lv = owned ? levelOf(skin.id) : 1;
    const cp = owned ? copiesOf(skin.id) : 0;
    const maxLv = FUSION.maxLevel || 5;
    const maxCp = FUSION.maxCopies || 9;
    const atMaxLv = owned && lv >= maxLv;
    const canBuyNew = mode === 'shop' && !owned && save.wallet >= skin.price;
    const dupPrice = dupPriceOf(skin);
    const canBuyDup = owned && !atMaxLv && cp < maxCp && save.wallet >= dupPrice;
    const card = document.createElement('article');
    card.className = 'skin-card' + (equipped ? ' equipped' : '') + (owned ? ' owned' : '') + (mode !== 'inventory' && isPremium ? ' premium' : '') + (mode === 'shop' && !owned && !canBuyNew ? ' locked' : '') + (lv >= 2 ? ' fused lv' + lv : '');
    card.setAttribute('data-skin', skin.id);
    card.setAttribute('data-mode', mode);
    card.setAttribute('data-level', String(lv));
    card.setAttribute('data-copies', String(cp));

    const sw = document.createElement('div');
    sw.className = 'skin-preview-wrap';
    const cv = document.createElement('canvas');
    cv.className = 'skin-preview';
    cv.width = 84; cv.height = 92;
    cv.setAttribute('data-skin', skin.id);
    cv.setAttribute('data-level', String(lv));
    cv.setAttribute('aria-label', skin.name + ' 미리보기');
    sw.appendChild(cv);
    if (isPremium) {
      const pr = document.createElement('span');
      pr.className = 'premium-badge';
      pr.textContent = 'PREMIUM';
      sw.appendChild(pr);
    }
    if (equipped) {
      const b = document.createElement('span');
      b.className = 'equipped-badge';
      b.textContent = '장착 중';
      sw.appendChild(b);
    }
    card.appendChild(sw);

    const info = document.createElement('div');
    info.className = 'skin-info';
    const title = document.createElement('div');
    title.className = 'skin-title';
    const nm = document.createElement('b'); nm.className = 'skin-name'; nm.textContent = skin.name;
    const en = document.createElement('small'); en.className = 'skin-en'; en.textContent = skin.en;
    title.appendChild(nm); title.appendChild(en);
    if (skin.reward) {
      const rb = document.createElement('span');
      rb.className = 'skin-reward-tag';
      rb.textContent = '보상 전용';
      title.appendChild(rb);
    }
    if (owned && skin.id !== 'classic') {
      const lb = document.createElement('span');
      lb.className = 'skin-level' + (lv >= 2 ? ' on' : '');
      lb.textContent = 'Lv.' + lv + (lv >= maxLv ? ' MAX' : '');
      title.appendChild(lb);
    }
    info.appendChild(title);
    const desc = document.createElement('p'); desc.className = 'skin-desc'; desc.textContent = skin.desc;
    info.appendChild(desc);
    info.appendChild(abilityChipEls(abilityOf(skin.id, lv)));

    const foot = document.createElement('div');
    foot.className = 'skin-foot';
    if (mode === 'shop') {
      const price = document.createElement('span');
      price.className = 'skin-price';
      price.textContent = owned ? ('보유 ×' + cp + ' · 사본 ★' + fmtNum(dupPrice)) : ('★ ' + fmtNum(skin.price));
      foot.appendChild(price);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn small skin-buy';
      btn.setAttribute('data-skin', skin.id);
      if (owned) {
        if (atMaxLv) {
          btn.textContent = '최대 Lv.' + maxLv;
          btn.disabled = true;
        } else if (canBuyDup) {
          btn.classList.add('primary');
          btn.textContent = '사본 구매';
          btn.addEventListener('click', function () { buySkin(skin.id); });
        } else {
          btn.textContent = cp >= maxCp ? '사본 최대 (' + maxCp + ')' : ('코인 부족 (★' + fmtNum(dupPrice) + ')');
          btn.disabled = true;
          btn.title = fmtNum(Math.max(0, dupPrice - save.wallet)) + ' 코인 더 모으면 사본을 살 수 있어요';
        }
      } else if (canBuyNew) {
        btn.classList.add('primary');
        btn.textContent = '구매';
        btn.addEventListener('click', function () { buySkin(skin.id); });
      } else {
        btn.textContent = '코인 부족 (★' + fmtNum(skin.price) + ')';
        btn.disabled = true;
        btn.title = fmtNum(skin.price - save.wallet) + ' 코인 더 모으면 살 수 있어요';
      }
      foot.appendChild(btn);
      info.appendChild(foot);
    } else if (mode === 'premium') {
      const price = document.createElement('span');
      price.className = 'skin-price premium-price';
      price.textContent = '₩' + fmtNum(premiumPrice(skin)) + (owned ? ' · 보유 ×' + cp : '');
      foot.appendChild(price);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn small skin-buy skin-buy-premium';
      btn.setAttribute('data-skin', skin.id);
      if (owned) {
        if (atMaxLv) {
          btn.textContent = '최대 Lv.' + maxLv;
          btn.disabled = true;
        } else if (canBuyDup) {
          btn.classList.add('primary');
          btn.textContent = '사본 구매 ★' + fmtNum(dupPrice);
          btn.addEventListener('click', function () { buySkin(skin.id); });
        } else {
          btn.textContent = cp >= maxCp ? '사본 최대 (' + maxCp + ')' : ('코인 부족 (★' + fmtNum(dupPrice) + ')');
          btn.disabled = true;
          btn.title = fmtNum(Math.max(0, dupPrice - save.wallet)) + ' 코인 더 모으면 사본을 살 수 있어요';
        }
      } else {
        btn.classList.add('primary');
        btn.textContent = '구매 ₩' + fmtNum(premiumPrice(skin));
        btn.addEventListener('click', function () { buyPremiumClick(skin.id); });
      }
      foot.appendChild(btn);
      info.appendChild(foot);
      /* code row: unlocks when unowned, adds a duplicate copy (사본 추가) when owned */
      if (!atMaxLv) {
        const row = document.createElement('div');
        row.className = 'skin-code-row';
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.className = 'skin-code-input';
        inp.setAttribute('data-skin', skin.id);
        inp.setAttribute('aria-label', skin.name + (owned ? ' 사본 코드' : ' 해금 코드'));
        inp.setAttribute('placeholder', owned ? '코드로 사본 추가' : '해금 코드 입력');
        inp.title = owned ? '해금 코드를 한 번 더 입력하면 사본이 1개 추가됩니다' : '입금 후 받은 해금 코드를 입력하세요';
        inp.setAttribute('maxlength', '32');
        inp.setAttribute('autocomplete', 'off');
        inp.setAttribute('spellcheck', 'false');
        inp.value = codeDrafts[skin.id] || '';
        inp.addEventListener('input', function () { codeDrafts[skin.id] = inp.value; });
        inp.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); unlockPremium(skin.id, inp.value); }
          e.stopPropagation();
        });
        const ub = document.createElement('button');
        ub.type = 'button';
        ub.className = 'btn small skin-unlock';
        ub.setAttribute('data-skin', skin.id);
        ub.textContent = owned ? '사본 추가' : '해금';
        ub.addEventListener('click', function () { unlockPremium(skin.id, inp.value); });
        row.appendChild(inp); row.appendChild(ub);
        info.appendChild(row);
      }
    } else {
      /* inventory card: copies · level · 합성하기 · 장착 */
      const tag = document.createElement('span');
      tag.className = 'skin-owned-tag';
      tag.textContent = (equipped ? '✓ 장착 중 · ' : '✓ ') + '보유 ×' + cp;
      foot.appendChild(tag);
      const btns = document.createElement('span');
      btns.className = 'skin-inv-btns';
      if (skin.id !== 'classic') {
        const fb = document.createElement('button');
        fb.type = 'button';
        fb.className = 'btn small skin-fuse';
        fb.setAttribute('data-skin', skin.id);
        if (canFuseSkin(skin.id)) {
          fb.classList.add('fuse-ready');
          fb.textContent = '합성하기';
          fb.addEventListener('click', function () { fuseSkin(skin.id); });
        } else {
          fb.disabled = true;
          fb.textContent = atMaxLv ? ('최대 Lv.' + maxLv) : '사본 부족 (×2)';
          fb.title = atMaxLv ? '이미 최대 레벨이에요' : '상점에서 같은 스킨을 한 번 더 구매·해금하면 합성할 수 있어요';
        }
        btns.appendChild(fb);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn small skin-equip';
      btn.setAttribute('data-skin', skin.id);
      if (equipped) {
        btn.textContent = '장착 중';
        btn.disabled = true;
      } else {
        btn.classList.add('primary');
        btn.textContent = '장착';
        btn.addEventListener('click', function () { equipSkin(skin.id); });
      }
      btns.appendChild(btn);
      foot.appendChild(btns);
      info.appendChild(foot);
    }
    card.appendChild(info);
    return card;
  }

  function renderShopGrid() {
    const grid = $('shop-grid');
    if (grid) {
      grid.innerHTML = '';
      coinSkins().forEach(function (skin) { grid.appendChild(makeSkinCard(skin, 'shop')); });
    }
    const pgrid = $('premium-grid');
    if (pgrid) {
      pgrid.innerHTML = '';
      premiumSkins().forEach(function (skin) { pgrid.appendChild(makeSkinCard(skin, 'premium')); });
    }
  }

  /* =========================================================
     상점 서브탭 — 물감 | 장착 아이템 | 부가 기능
     ========================================================= */
  function paintSwatchBg(paint) {
    return 'linear-gradient(135deg, ' + paint.light + ' 0 22%, ' + paint.color + ' 22% 62%, ' + paint.shade + ' 62% 100%)';
  }
  function partNameOf(partId) {
    for (let i = 0; i < PAINT_PARTS.length; i++) if (PAINT_PARTS[i].id === partId) return PAINT_PARTS[i].name;
    return partId;
  }
  function makePaintCard(paint) {
    const owned = save.ownedPaints.indexOf(paint.id) !== -1;
    const canBuy = !owned && save.wallet >= paint.price;
    const usedParts = PAINT_PARTS.filter(function (part) { return save.paintColors && save.paintColors[part.id] === paint.id; }).map(function (part) { return part.short; });
    const card = document.createElement('article');
    card.className = 'paint-card' + (owned ? ' owned' : '') + (!owned && !canBuy ? ' locked' : '');
    card.setAttribute('data-paint', paint.id);
    const sw = document.createElement('span');
    sw.className = 'paint-swatch'; sw.style.background = paintSwatchBg(paint);
    card.appendChild(sw);
    const info = document.createElement('div');
    info.className = 'paint-info';
    const title = document.createElement('div'); title.className = 'skin-title';
    const nm = document.createElement('b'); nm.className = 'skin-name'; nm.textContent = paint.name;
    const en = document.createElement('small'); en.className = 'skin-en'; en.textContent = paint.en;
    title.appendChild(nm); title.appendChild(en);
    if (usedParts.length) {
      const ub = document.createElement('span'); ub.className = 'paint-used-tag'; ub.textContent = usedParts.join('·') + ' 적용 중';
      title.appendChild(ub);
    }
    info.appendChild(title);
    const foot = document.createElement('div'); foot.className = 'skin-foot';
    const price = document.createElement('span'); price.className = 'skin-price';
    price.textContent = owned ? ('✓ 보유 중' + (usedParts.length ? '' : ' · 인벤토리에서 적용')) : ('★ ' + fmtNum(paint.price));
    foot.appendChild(price);
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn small paint-buy';
    btn.setAttribute('data-paint', paint.id);
    if (owned) {
      btn.textContent = '인벤토리에서 칠하기';
      btn.addEventListener('click', function () {
        Audio.unlock(); Audio.play('click');
        setShopTab('inventory');
        const sec = $('inv-custom');
        if (sec && sec.scrollIntoView) sec.scrollIntoView({ block: 'start' });
      });
    } else if (canBuy) {
      btn.classList.add('primary');
      btn.textContent = '구매';
      btn.addEventListener('click', function () { buyPaint(paint.id); });
    } else {
      btn.textContent = '코인 부족 (★' + fmtNum(paint.price) + ')';
      btn.disabled = true;
      btn.title = fmtNum(paint.price - save.wallet) + ' 코인 더 모으면 살 수 있어요';
    }
    foot.appendChild(btn);
    info.appendChild(foot);
    card.appendChild(info);
    return card;
  }
  function renderPaints() {
    const grid = $('paint-grid');
    if (!grid) return;
    grid.innerHTML = '';
    PAINTS.forEach(function (paint) { grid.appendChild(makePaintCard(paint)); });
  }
  function buyPaint(id) {
    const paint = PAINT_BY_ID[id];
    if (!paint) return false;
    if (save.ownedPaints.indexOf(id) !== -1) { showShopMsg('이미 보유 중인 물감이에요.', 'warn'); return false; }
    if (save.wallet < paint.price) {
      showShopMsg('코인이 부족해요! ★' + fmtNum(paint.price) + ' 필요 · 보유 ★' + fmtNum(save.wallet), 'warn');
      return false;
    }
    save.wallet -= paint.price;
    save.ownedPaints.push(id);
    persist();
    updateWalletUI(true);
    Audio.unlock(); Audio.play('buy');
    renderShop();
    showShopMsg('[' + paint.name + '] 물감 구매 완료! 인벤토리(E) → 🎨 물감으로 꾸미기에서 내 스킨에 칠해 보세요. · 남은 코인 ★' + fmtNum(save.wallet), 'ok');
    return true;
  }
  function applyPaintToPart(paintId, partId) {
    const paint = PAINT_BY_ID[paintId];
    if (!paint) return false;
    if (save.ownedPaints.indexOf(paintId) === -1) { showShopMsg('보유하지 않은 물감이에요. 상점 → 🎨 물감 탭에서 먼저 구매해 주세요.', 'warn'); return false; }
    const part = partId || paintPart;
    if (!PAINT_PARTS.some(function (p) { return p.id === part; })) return false;
    if (!save.paintColors || typeof save.paintColors !== 'object') save.paintColors = { cap: null, jacket: null, scarf: null };
    const on = save.paintColors[part] !== paintId;
    save.paintColors[part] = on ? paintId : null;
    persist();
    applyLookToGame();
    Audio.unlock(); Audio.play(on ? 'equip' : 'click');
    renderInventory();
    paintShopPreviews();
    if (on) showShopMsg('[' + paint.name + '] → ' + partNameOf(part) + '에 칠했어요! 미리보기와 게임 속 등반가에 바로 반영됩니다.', 'ok');
    else showShopMsg('[' + partNameOf(part) + '] 기본 색으로 되돌렸어요.', 'ok');
    return true;
  }
  function resetPaints() {
    save.paintColors = { cap: null, jacket: null, scarf: null };
    persist();
    applyLookToGame();
    Audio.unlock(); Audio.play('click');
    renderInventory();
    paintShopPreviews();
    showShopMsg('물감을 모두 지우고 스킨 본연의 기본 색으로 되돌렸어요.', 'ok');
    return true;
  }

  function slotNameOf(slotId) {
    for (let i = 0; i < ITEM_SLOTS.length; i++) if (ITEM_SLOTS[i].id === slotId) return ITEM_SLOTS[i].icon + ' ' + ITEM_SLOTS[i].name;
    return slotId;
  }
  function isItemEquipped(itemId) {
    const item = ITEM_BY_ID[itemId];
    if (!item || !save.equippedItems) return false;
    return save.equippedItems[item.slot] === itemId;
  }
  function makeItemCard(item, mode) {
    const owned = save.ownedItems.indexOf(item.id) !== -1;
    const equipped = isItemEquipped(item.id);
    const canBuy = mode === 'shop' && !owned && save.wallet >= item.price;
    const card = document.createElement('article');
    card.className = 'item-card' + (owned ? ' owned' : '') + (equipped ? ' equipped' : '') + (mode === 'shop' && !owned && !canBuy ? ' locked' : '');
    card.setAttribute('data-item', item.id);
    card.setAttribute('data-slot', item.slot);
    card.setAttribute('data-mode', mode);
    const sw = document.createElement('div');
    sw.className = 'skin-preview-wrap item-preview-wrap';
    const cv = document.createElement('canvas');
    cv.className = 'skin-preview item-preview';
    cv.width = 84; cv.height = 92;
    cv.setAttribute('data-item', item.id);
    cv.setAttribute('aria-label', item.name + ' 미리보기');
    sw.appendChild(cv);
    if (equipped) {
      const b = document.createElement('span'); b.className = 'equipped-badge'; b.textContent = '착용 중';
      sw.appendChild(b);
    }
    card.appendChild(sw);
    const info = document.createElement('div');
    info.className = 'skin-info';
    const title = document.createElement('div'); title.className = 'skin-title';
    const nm = document.createElement('b'); nm.className = 'skin-name'; nm.textContent = item.name;
    const en = document.createElement('small'); en.className = 'skin-en'; en.textContent = item.en;
    const slotTag = document.createElement('span'); slotTag.className = 'item-slot-tag'; slotTag.textContent = slotNameOf(item.slot);
    title.appendChild(nm); title.appendChild(en); title.appendChild(slotTag);
    info.appendChild(title);
    const desc = document.createElement('p'); desc.className = 'skin-desc'; desc.textContent = item.desc;
    info.appendChild(desc);
    const foot = document.createElement('div'); foot.className = 'skin-foot';
    if (mode === 'shop') {
      const price = document.createElement('span'); price.className = 'skin-price';
      price.textContent = owned ? '✓ 보유 중' : ('★ ' + fmtNum(item.price));
      foot.appendChild(price);
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn small item-buy';
      btn.setAttribute('data-item', item.id);
      if (owned) {
        btn.textContent = '보유 중';
        btn.disabled = true;
      } else if (canBuy) {
        btn.classList.add('primary');
        btn.textContent = '구매';
        btn.addEventListener('click', function () { buyItem(item.id); });
      } else {
        btn.textContent = '코인 부족 (★' + fmtNum(item.price) + ')';
        btn.disabled = true;
        btn.title = fmtNum(item.price - save.wallet) + ' 코인 더 모으면 살 수 있어요';
      }
      foot.appendChild(btn);
    } else {
      const tag = document.createElement('span'); tag.className = 'skin-owned-tag';
      tag.textContent = equipped ? '✓ 착용 중' : '✓ 보유';
      foot.appendChild(tag);
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn small item-equip';
      btn.setAttribute('data-item', item.id);
      btn.setAttribute('data-slot', item.slot);
      if (equipped) {
        btn.textContent = '해제';
        btn.addEventListener('click', function () { unequipItem(item.slot); });
      } else {
        btn.classList.add('primary');
        btn.textContent = '착용';
        btn.addEventListener('click', function () { equipItem(item.id); });
      }
      foot.appendChild(btn);
    }
    info.appendChild(foot);
    card.appendChild(info);
    return card;
  }
  function renderItems() {
    const grid = $('item-grid');
    if (!grid) return;
    grid.innerHTML = '';
    ITEMS.forEach(function (item) { grid.appendChild(makeItemCard(item, 'shop')); });
  }
  function buyItem(id) {
    const item = ITEM_BY_ID[id];
    if (!item) return false;
    if (save.ownedItems.indexOf(id) !== -1) { showShopMsg('이미 보유 중인 장착 아이템이에요.', 'warn'); return false; }
    if (save.wallet < item.price) {
      showShopMsg('코인이 부족해요! ★' + fmtNum(item.price) + ' 필요 · 보유 ★' + fmtNum(save.wallet), 'warn');
      return false;
    }
    save.wallet -= item.price;
    save.ownedItems.push(id);
    persist();
    updateWalletUI(true);
    Audio.unlock(); Audio.play('buy');
    renderShop();
    showShopMsg('[' + item.name + '] 구매 완료! 인벤토리(E) → 🎩 장착 아이템에서 착용할 수 있어요. · 남은 코인 ★' + fmtNum(save.wallet), 'ok');
    return true;
  }
  function equipItem(id) {
    const item = ITEM_BY_ID[id];
    if (!item || save.ownedItems.indexOf(id) === -1) return false;
    if (!save.equippedItems || typeof save.equippedItems !== 'object') save.equippedItems = { hat: null, back: null };
    const same = save.equippedItems[item.slot] === id;
    save.equippedItems[item.slot] = id;
    persist();
    applyLookToGame();
    Audio.unlock(); Audio.play('equip');
    renderInventory();
    renderItems();
    paintShopPreviews();
    showShopMsg('[' + item.name + '] ' + (same ? '착용 중' : slotNameOf(item.slot) + ' 슬롯에 착용 완료!') + ' 게임 속 등반가와 미리보기에 바로 반영됩니다.', 'ok');
    return true;
  }
  function unequipItem(slotId) {
    if (!save.equippedItems || typeof save.equippedItems !== 'object') return false;
    const prev = save.equippedItems[slotId];
    if (!prev) return false;
    save.equippedItems[slotId] = null;
    persist();
    applyLookToGame();
    Audio.unlock(); Audio.play('click');
    renderInventory();
    renderItems();
    paintShopPreviews();
    const item = ITEM_BY_ID[prev];
    showShopMsg('[' + (item ? item.name : prev) + '] 착용을 해제했어요.', 'ok');
    return true;
  }

  function makeAddonCard(addon) {
    const installed = hasAddon(addon.id);
    const requiresAccount = !!addon.requiresAccount;
    const linked = !!account;
    const needsAccount = requiresAccount && !linked;
    const isOn = installed && !(addon.toggleable && save.addonToggle && save.addonToggle[addon.id] === false);
    const canInstall = !installed && !needsAccount && save.wallet >= addon.price;
    const card = document.createElement('article');
    card.className = 'addon-card' + (installed ? ' installed' : '') + (installed && !isOn ? ' off' : '') + (!installed && (!canInstall || needsAccount) ? ' locked' : '');
    card.setAttribute('data-addon', addon.id);
    card.setAttribute('data-installed', installed ? '1' : '0');
    card.setAttribute('data-addon-on', installed ? (isOn ? '1' : '0') : '0');
    if (requiresAccount) card.setAttribute('data-requires-account', '1');
    const top = document.createElement('div');
    top.className = 'addon-top';
    const ico = document.createElement('span'); ico.className = 'addon-icon'; ico.textContent = addon.icon || '🧩';
    const tw = document.createElement('div'); tw.className = 'addon-title-wrap';
    const nm = document.createElement('b'); nm.className = 'addon-name'; nm.textContent = addon.name;
    const en = document.createElement('small'); en.className = 'skin-en'; en.textContent = addon.en || '';
    tw.appendChild(nm); tw.appendChild(en);
    const state = document.createElement('span');
    state.className = 'addon-state' + (installed && isOn ? ' on' : '');
    state.textContent = installed ? (addon.toggleable ? (isOn ? 'ON' : 'OFF') : '설치됨') : '미설치';
    top.appendChild(ico); top.appendChild(tw);
    if (requiresAccount) {
      const badge = document.createElement('span');
      badge.className = 'addon-requires' + (linked ? ' ok' : '');
      badge.setAttribute('data-account-badge', addon.id);
      badge.textContent = linked ? '🔗 계정 연동 ✓' : '🔗 계정 연동 필요';
      top.appendChild(badge);
    }
    top.appendChild(state);
    card.appendChild(top);
    const desc = document.createElement('p'); desc.className = 'mode-desc'; desc.textContent = addon.desc;
    card.appendChild(desc);
    const ul = document.createElement('ul'); ul.className = 'mode-rules';
    (addon.features || []).forEach(function (f) { const li = document.createElement('li'); li.textContent = f; ul.appendChild(li); });
    card.appendChild(ul);
    if (requiresAccount && needsAccount) {
      const warn = document.createElement('p'); warn.className = 'addon-account-note';
      warn.textContent = '이 부가 기능은 계정 연동을 해야만 이용할 수 있어요. 계정 설정에서 계정을 먼저 연동해 주세요. (코인은 차감되지 않습니다)';
      card.appendChild(warn);
    }
    const foot = document.createElement('div'); foot.className = 'mode-foot';
    if (installed) {
      const price = document.createElement('span'); price.className = 'skin-price';
      price.textContent = addon.toggleable
        ? (isOn ? '✓ 설치 완료 · ON (보관소 표시)' : '✓ 설치 완료 · OFF (보관소 숨김)')
        : '✓ 영구 설치 완료';
      foot.appendChild(price);
      if (addon.toggleable) {
        const tg = document.createElement('button');
        tg.type = 'button';
        tg.className = 'addon-toggle-btn' + (isOn ? ' on' : '');
        tg.setAttribute('data-addon-toggle', addon.id);
        tg.setAttribute('aria-pressed', isOn ? 'true' : 'false');
        tg.textContent = isOn ? 'ON — 끄기' : 'OFF — 켜기';
        tg.addEventListener('click', function () { toggleAddon(addon.id); });
        foot.appendChild(tg);
      } else {
        const done = document.createElement('button');
        done.type = 'button'; done.className = 'btn small addon-install'; done.setAttribute('data-addon', addon.id);
        done.textContent = '✓ 설치 완료'; done.disabled = true;
        foot.appendChild(done);
      }
    } else if (needsAccount) {
      const price = document.createElement('span'); price.className = 'skin-price';
      price.textContent = '★ ' + fmtNum(addon.price) + ' · 계정 연동 후 구매 가능';
      foot.appendChild(price);
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn small addon-install'; btn.setAttribute('data-addon', addon.id);
      btn.textContent = '🔗 계정 연동 후 구매 가능';
      btn.addEventListener('click', function () { installAddon(addon.id); });
      foot.appendChild(btn);
    } else if (canInstall) {
      const price = document.createElement('span'); price.className = 'skin-price';
      price.textContent = '★ ' + fmtNum(addon.price) + ' · 코인으로 영구 설치';
      foot.appendChild(price);
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn small primary addon-install'; btn.setAttribute('data-addon', addon.id);
      btn.textContent = addon.price > 0 ? ('★ ' + fmtNum(addon.price) + ' 코인으로 설치') : '무료 설치';
      btn.addEventListener('click', function () { installAddon(addon.id); });
      foot.appendChild(btn);
    } else {
      const price = document.createElement('span'); price.className = 'skin-price';
      price.textContent = '★ ' + fmtNum(addon.price) + ' · 코인으로 영구 설치';
      foot.appendChild(price);
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn small addon-install'; btn.setAttribute('data-addon', addon.id);
      btn.textContent = '코인 부족 (★' + fmtNum(addon.price) + ')';
      btn.disabled = true;
      btn.title = fmtNum(addon.price - save.wallet) + ' 코인 더 모으면 설치할 수 있어요';
      foot.appendChild(btn);
    }
    card.appendChild(foot);
    return card;
  }
  function renderAddons() {
    const grid = $('addon-grid');
    if (!grid) return;
    grid.innerHTML = '';
    ADDONS.forEach(function (addon) { grid.appendChild(makeAddonCard(addon)); });
  }
  function installAddon(id) {
    const addon = ADDON_BY_ID[id];
    if (!addon) return false;
    if (addon.requiresAccount && !account) {
      /* 계정 연동 전에는 절대 구매·차감되지 않도록 여기서 막고 계정 설정 모달로 안내 */
      showShopMsg('[' + addon.name + '] 은(는) 계정 연동을 해야만 이용할 수 있어요. 계정 설정에서 계정을 먼저 연동해 주세요 — 코인은 차감되지 않았습니다.', 'warn', 6000);
      Audio.play('hurt');
      openAccount();
      return false;
    }
    if (hasAddon(id)) { showShopMsg('이미 설치된 부가 기능이에요.', 'warn'); return false; }
    if (save.wallet < addon.price) {
      showShopMsg('코인이 부족해요! ★' + fmtNum(addon.price) + ' 필요 · 보유 ★' + fmtNum(save.wallet), 'warn');
      return false;
    }
    save.wallet -= addon.price;
    save.installedAddons.push(id);
    if (!save.addonToggle || typeof save.addonToggle !== 'object') save.addonToggle = {};
    save.addonToggle[id] = true;
    persist();
    updateWalletUI(true);
    Audio.unlock(); Audio.play('buy');
    renderShop();
    if (screen === 's-stages') renderStageList();
    if (id === CUSTOM_ADDON) {
      showShopMsg('[' + addon.name + '] 설치 완료! 타워 선택 화면의 부르즈 할리파 바로 다음에 「나만의 스테이지 보관소」 카드가 생겼어요. ON/OFF 로 보이게 하거나 숨길 수 있어요. · 남은 코인 ★' + fmtNum(save.wallet), 'ok', 6000);
    } else {
      showShopMsg('[' + addon.name + '] 설치 완료! 타워 선택 화면의 모든 모드 × 타워 카드에 ' + (addon.icon || '🧩') + ' 아이콘이 생겼어요. · 남은 코인 ★' + fmtNum(save.wallet), 'ok');
    }
    return true;
  }

  /* 설치한 부가 기능 켜기/끄기 — 계정 연동이 필요한 기능은 미연동 상태에서 절대 켜지지 않음 */
  function toggleAddon(id) {
    const addon = ADDON_BY_ID[id];
    if (!addon || !hasAddon(id)) return false;
    if (addon.requiresAccount && !account) {
      showShopMsg('[' + addon.name + '] 은(는) 계정 연동을 해야만 이용할 수 있어요. 계정 설정에서 계정을 먼저 연동해 주세요.', 'warn', 6000);
      Audio.play('hurt');
      openAccount();
      return false;
    }
    if (!save.addonToggle || typeof save.addonToggle !== 'object') save.addonToggle = {};
    const next = !isAddonOn(id);
    save.addonToggle[id] = next;
    persist();
    Audio.unlock(); Audio.play('click');
    renderShop();
    if (screen === 's-stages') renderStageList();
    if (id === CUSTOM_ADDON) {
      showShopMsg(next
        ? '[' + addon.name + '] 을(를) 켰어요! 타워 선택 화면의 부르즈 할리파 바로 다음에 「나만의 스테이지 보관소」가 표시됩니다.'
        : '[' + addon.name + '] 을(를) 껐어요. 타워 선택 화면에서 「나만의 스테이지 보관소」가 숨겨집니다. (설치와 저장한 스테이지는 그대로 유지)', 'ok', 5500);
    }
    return next;
  }

  function renderInventory() {
    const cur = SKIN_BY_ID[save.equipped] || SKIN_BY_ID.classic;
    const curLv = levelOf(cur.id);
    const big = $('inv-big-preview');
    if (big) { big.setAttribute('data-skin', cur.id); big.setAttribute('data-level', String(curLv)); }
    if ($('inv-current-name')) $('inv-current-name').textContent = cur.name;
    if ($('inv-current-desc')) $('inv-current-desc').textContent = cur.desc;
    const lvEl = $('inv-current-level');
    if (lvEl) lvEl.textContent = cur.id === 'classic' ? '' : ('Lv.' + curLv + (curLv >= (FUSION.maxLevel || 5) ? ' MAX' : ''));
    const abEl = $('inv-current-ability');
    if (abEl) {
      abEl.innerHTML = '';
      abilityChips(abilityOf(cur.id, curLv)).forEach(function (txt) {
        const s = document.createElement('span');
        s.className = 'ability-chip';
        s.textContent = txt;
        abEl.appendChild(s);
      });
    }
    const grid = $('inv-grid');
    if (grid) {
      grid.innerHTML = '';
      const ownedSkins = SKINS.filter(function (s) { return skinOwned(s.id); });
      ownedSkins.forEach(function (skin) { grid.appendChild(makeSkinCard(skin, 'inventory')); });
      const empty = $('inv-empty');
      if (empty) empty.hidden = ownedSkins.length > 1 || shopSkins().length === 0;
    }
    renderInventoryPaints();
    renderInventoryItems();
  }

  /* 인벤토리 — 🎨 물감으로 꾸미기 (부위 선택 + 보유 물감 스와치 + 기본 색 복원) */
  function renderInventoryPaints() {
    const parts = $('paint-parts');
    if (parts) {
      parts.innerHTML = '';
      PAINT_PARTS.forEach(function (part) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'paint-part' + (paintPart === part.id ? ' active' : '');
        b.id = 'paint-part-' + part.id;
        b.setAttribute('data-part', part.id);
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', paintPart === part.id ? 'true' : 'false');
        const used = save.paintColors && save.paintColors[part.id];
        b.textContent = part.short + (used ? ' ●' : '');
        b.title = part.name + ' — ' + part.desc;
        b.addEventListener('click', function () { paintPart = part.id; Audio.unlock(); Audio.play('click'); renderInventoryPaints(); });
        parts.appendChild(b);
      });
    }
    const desc = $('paint-part-desc');
    if (desc) {
      const part = PAINT_PARTS.filter(function (p) { return p.id === paintPart; })[0];
      desc.textContent = part ? (part.name + ' — ' + part.desc) : '';
    }
    const wrap = $('inv-paints');
    if (wrap) {
      wrap.innerHTML = '';
      save.ownedPaints.forEach(function (id) {
        const paint = PAINT_BY_ID[id];
        if (!paint) return;
        const active = !!(save.paintColors && save.paintColors[paintPart] === id);
        const usedParts = PAINT_PARTS.filter(function (part) { return save.paintColors && save.paintColors[part.id] === id; }).map(function (part) { return part.short; });
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'paint-swatch-btn' + (active ? ' active' : '') + (usedParts.length ? ' in-use' : '');
        b.setAttribute('data-paint', id);
        b.setAttribute('data-part', paintPart);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
        b.title = paint.name + (usedParts.length ? ' · ' + usedParts.join('·') + ' 적용 중' : '');
        const sw = document.createElement('span'); sw.className = 'paint-swatch'; sw.style.background = paintSwatchBg(paint);
        const nm = document.createElement('span'); nm.className = 'paint-swatch-name'; nm.textContent = paint.name + (active ? ' ✓' : '');
        b.appendChild(sw); b.appendChild(nm);
        b.addEventListener('click', function () { applyPaintToPart(id, paintPart); });
        wrap.appendChild(b);
      });
      const empty = $('inv-paints-empty');
      if (empty) empty.hidden = save.ownedPaints.length > 0;
    }
  }

  /* 인벤토리 — 🎩 장착 아이템 (슬롯별 착용 / 해제) */
  function renderInventoryItems() {
    const wrap = $('inv-items');
    if (!wrap) return;
    wrap.innerHTML = '';
    let ownedCount = 0;
    ITEM_SLOTS.forEach(function (slot) {
      const slotItems = ITEMS.filter(function (it) { return it.slot === slot.id && save.ownedItems.indexOf(it.id) !== -1; });
      ownedCount += slotItems.length;
      const box = document.createElement('div');
      box.className = 'inv-item-slot';
      box.setAttribute('data-slot', slot.id);
      const head = document.createElement('div'); head.className = 'inv-item-slot-head';
      const hb = document.createElement('b'); hb.textContent = slot.icon + ' ' + slot.name + ' 슬롯';
      const eqId = save.equippedItems && save.equippedItems[slot.id];
      const eqName = eqId && ITEM_BY_ID[eqId] ? ITEM_BY_ID[eqId].name : '없음';
      const hs = document.createElement('span'); hs.className = 'inv-item-slot-state'; hs.textContent = '장착 중: ' + eqName;
      head.appendChild(hb); head.appendChild(hs);
      box.appendChild(head);
      const row = document.createElement('div'); row.className = 'inv-item-row';
      if (!slotItems.length) {
        const p = document.createElement('p'); p.className = 'inv-item-none'; p.textContent = '보유한 ' + slot.name + ' 아이템이 없어요.';
        row.appendChild(p);
      } else {
        slotItems.forEach(function (item) { row.appendChild(makeItemCard(item, 'inventory')); });
      }
      box.appendChild(row);
      wrap.appendChild(box);
    });
    const empty = $('inv-items-empty');
    if (empty) empty.hidden = ownedCount > 0;
  }

  function syncDonateSelection() {
    document.querySelectorAll('#donate-amounts .donate-amt').forEach(function (b) {
      const on = parseInt(b.getAttribute('data-amount'), 10) === donateAmount;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function buildDonateButtons() {
    const wrap = $('donate-amounts');
    if (!wrap || wrap.childElementCount > 0) return;
    const presets = (DONATION.presets && DONATION.presets.length) ? DONATION.presets : [1000, 3000, 5000, 10000];
    if (presets.indexOf(donateAmount) === -1) donateAmount = presets.indexOf(DONATION.defaultAmount) !== -1 ? DONATION.defaultAmount : presets[0];
    presets.forEach(function (amt) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'donate-amt';
      b.setAttribute('data-amount', String(amt));
      b.setAttribute('aria-pressed', 'false');
      b.textContent = fmtNum(amt) + '원';
      b.addEventListener('click', function () {
        donateAmount = amt;
        Audio.unlock(); Audio.play('click');
        syncDonateSelection();
        $('donate-note').hidden = true;
      });
      wrap.appendChild(b);
    });
  }

  function renderShop() {
    renderShopGrid();
    renderPaints();
    renderItems();
    renderAddons();
    renderInventory();
    renderModes();
    buildDonateButtons();
    syncDonateSelection();
    setShopSubTab(shopSubTab);
    updateWalletUI(false);
    paintShopPreviews();
  }

  /* =========================================================
     GAME MODES TAB — toggle cards (max 2 ON), independent progress
     ========================================================= */
  function refreshModeUI() {
    const bar = $('stages-modes');
    if (bar) {
      const modes = activeModes();
      const key = currentModeKey();
      bar.innerHTML = modeBadgesHtml(modes) + (key !== 'normal' ? '<span class="mode-progress-note">' + modeNamesText(modes) + ' 전용 진행도</span>' : '');
    }
    if (screen === 's-stages') renderStageList();
  }

  function toggleMode(id) {
    const mode = modeInfo(id);
    if (!mode) return false;
    const cur = activeModes();
    const idx = cur.indexOf(id);
    if (idx !== -1) {
      cur.splice(idx, 1);
      save.activeModes = cur;
      persist();
      Audio.unlock(); Audio.play('click');
      renderModes();
      refreshModeUI();
      showShopMsg('[' + mode.name + '] OFF — ' + modeNamesText(cur) + '(으)로 플레이합니다.', 'ok');
      return true;
    }
    if (cur.length >= GAME_MODE_MAX) {
      Audio.play('hurt');
      showShopMsg('최대 ' + GAME_MODE_MAX + '개까지 선택할 수 있어요. 다른 모드를 끄고 다시 선택해 주세요.', 'warn');
      return false;
    }
    cur.push(id);
    save.activeModes = cur;
    persist();
    Audio.unlock(); Audio.play('buy');
    renderModes();
    refreshModeUI();
    showShopMsg('[' + mode.name + '] ON — ' + modeNamesText(cur) + ' (' + cur.length + '/' + GAME_MODE_MAX + ')', 'ok');
    return true;
  }

  function renderModes() {
    const grid = $('mode-grid');
    if (!grid) return;
    const cur = activeModes();
    grid.innerHTML = '';
    GAME_MODES.forEach(function (mode) {
      const on = cur.indexOf(mode.id) !== -1;
      const card = document.createElement('article');
      card.className = 'mode-card mode-' + mode.id + (on ? ' on' : ' off');
      card.setAttribute('data-mode', mode.id);
      card.setAttribute('data-on', on ? '1' : '0');

      const top = document.createElement('div');
      top.className = 'mode-card-top';
      const ico = document.createElement('span');
      ico.className = 'mode-icon'; ico.textContent = mode.icon || '🎮';
      const titleWrap = document.createElement('div');
      titleWrap.className = 'mode-title-wrap';
      const name = document.createElement('b'); name.className = 'mode-name'; name.textContent = mode.name;
      const en = document.createElement('small'); en.className = 'mode-en'; en.textContent = mode.en;
      titleWrap.appendChild(name); titleWrap.appendChild(en);
      const state = document.createElement('span');
      state.className = 'mode-state'; state.textContent = on ? 'ON' : 'OFF';
      top.appendChild(ico); top.appendChild(titleWrap); top.appendChild(state);
      card.appendChild(top);

      const desc = document.createElement('p');
      desc.className = 'mode-desc'; desc.textContent = mode.desc;
      card.appendChild(desc);

      const rules = document.createElement('ul');
      rules.className = 'mode-rules';
      (mode.rules || []).forEach(function (r) {
        const li = document.createElement('li'); li.textContent = r; rules.appendChild(li);
      });
      card.appendChild(rules);

      if (mode.rewardSkin) {
        const rw = document.createElement('p');
        const ownedR = skinOwned(mode.rewardSkin);
        rw.className = 'mode-reward-line' + (ownedR ? ' owned' : '');
        const rskin = SKIN_BY_ID[mode.rewardSkin];
        const rname = rskin ? rskin.name : mode.rewardSkin;
        rw.textContent = ownedR ? ('보상: ' + rname + ' ✓ 보유 중') : ('보상: ' + rname + ' — 부르즈 할리파 완주 시 영구 지급');
        card.appendChild(rw);
      }

      const foot = document.createElement('div');
      foot.className = 'mode-foot';
      const pnote = document.createElement('span');
      pnote.className = 'mode-prog-note';
      const mk = DATA.modeKey ? DATA.modeKey([mode.id]) : mode.id;
      const mp = save.modeProgress && save.modeProgress[mk];
      const done = (mp && mp.best) ? STAGES.filter(function (st) { return mp.best[st.id] && mp.best[st.id].cleared; }).length : 0;
      pnote.textContent = '전용 기록: ' + done + ' / ' + STAGES.length + ' 타워';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn small mode-toggle' + (on ? ' on' : '');
      btn.id = 'btn-mode-' + mode.id;
      btn.setAttribute('data-mode', mode.id);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.textContent = on ? 'ON · 끄기' : 'OFF · 켜기';
      btn.addEventListener('click', function () { toggleMode(mode.id); });
      foot.appendChild(pnote); foot.appendChild(btn);
      card.appendChild(foot);
      grid.appendChild(card);
    });
    const cnt = $('mode-count');
    if (cnt) cnt.textContent = '선택 ' + cur.length + ' / ' + GAME_MODE_MAX;
  }

  function paintShopPreviews() {
    if (!shopOpen || !TArt.drawClimberPreview) return;
    const t = performance.now() / 1000;
    const curSkin = save.equipped || 'classic';
    const paint = resolvePaintPalette();
    const items = activeItems();
    document.querySelectorAll('#shop canvas.skin-preview').forEach(function (cv, i) {
      const itemId = cv.getAttribute('data-item');
      const tt = t + i * 0.41;
      if (itemId) {
        if (TArt.drawItemPreview) TArt.drawItemPreview(cv, itemId, tt);
        return;
      }
      const id = cv.getAttribute('data-skin') || 'classic';
      const lv = parseInt(cv.getAttribute('data-level'), 10) || 1;
      const state = (Math.floor(tt / 2.2) % 2 === 0) ? 'run' : 'idle';
      /* 장착 중인 내 스킨에는 물감 색과 장착 아이템을 함께 그립니다 (게임과 동일한 모습) */
      const opts = (id === curSkin) ? { paint: paint, items: items } : null;
      TArt.drawClimberPreview(cv, id, state, tt, lv, opts);
    });
  }

  /* Buy a skin for coins — or, if already owned, buy a duplicate copy (사본)
     at the same coin price that can be fused into +1 level in the inventory. */
  function buySkin(id) {
    const skin = SKIN_BY_ID[id];
    if (!skin || skin.id === 'classic') return false;
    const owned = skinOwned(id);
    const maxLv = FUSION.maxLevel || 5, maxCp = FUSION.maxCopies || 9;
    const price = owned ? dupPriceOf(skin) : skin.price;
    if (owned && levelOf(id) >= maxLv) { showShopMsg('이미 최대 강화(Lv.' + maxLv + ')예요.', 'warn'); return false; }
    if (owned && copiesOf(id) >= maxCp) { showShopMsg('사본을 더 이상 보관할 수 없어요.', 'warn'); return false; }
    if (save.wallet < price) {
      showShopMsg('코인이 부족해요! ★' + fmtNum(price) + ' 필요 · 보유 ★' + fmtNum(save.wallet), 'warn');
      return false;
    }
    save.wallet -= price;
    if (!owned) {
      save.owned.push(id);
      save.copies[id] = 1;
      save.levels[id] = 1;
    } else {
      save.copies[id] = copiesOf(id) + 1;
    }
    persist();
    updateWalletUI(true);
    Audio.unlock(); Audio.play('buy');
    renderShop();
    setShopTab('shop');
    if (!owned) showShopMsg('[' + skin.name + '] 구매 완료! 인벤토리(E)에서 장착할 수 있어요. · 남은 코인 ★' + fmtNum(save.wallet), 'ok');
    else showShopMsg('[' + skin.name + '] 사본 +1 (보유 ×' + copiesOf(id) + ') — 인벤토리에서 「합성하기」로 강화할 수 있어요. · 남은 코인 ★' + fmtNum(save.wallet), 'ok');
    return true;
  }

  /* Fusion (합성): consume 1 duplicate copy → level +1 (max Lv.5). The bonus
     stats rebuild from resolveAbility and apply immediately if equipped. */
  function fuseSkin(id) {
    const skin = SKIN_BY_ID[id];
    if (!skin || id === 'classic') return false;
    if (!skinOwned(id)) { showShopMsg('보유하지 않은 스킨이에요.', 'warn'); return false; }
    const maxLv = FUSION.maxLevel || 5;
    const before = levelOf(id);
    if (before >= maxLv) { showShopMsg('이미 최대 레벨(Lv.' + maxLv + ')이에요.', 'warn'); return false; }
    if (copiesOf(id) < 2) { showShopMsg('사본이 2개 이상 있어야 합성할 수 있어요. 상점에서 같은 스킨을 한 번 더 구매해 보세요!', 'warn'); return false; }
    save.copies[id] = copiesOf(id) - 1;
    save.levels[id] = before + 1;
    persist();
    if (save.equipped === id) Game.setSkin(id, save.levels[id]);
    Audio.unlock(); Audio.play('fuse');
    renderShop();
    showShopMsg('[' + skin.name + '] 합성 성공! Lv.' + before + ' → Lv.' + save.levels[id] + ' — 능력치가 한 단계 강화됐어요.', 'ok');
    return true;
  }

  function equipSkin(id) {
    const skin = SKIN_BY_ID[id];
    if (!skin || !skinOwned(id)) return false;
    if (save.equipped === id) return false;
    save.equipped = id;
    persist();
    Game.setSkin(id, levelOf(id));
    Audio.unlock(); Audio.play('equip');
    renderShop();
    showShopMsg('[' + skin.name + (id !== 'classic' && levelOf(id) >= 2 ? ' Lv.' + levelOf(id) : '') + '] 장착 완료! 게임 속 등반가와 미리보기에 바로 적용됐어요.', 'ok');
    return true;
  }

  function buildPayUrl(baseUrl, amount) {
    let url = String(baseUrl || '').trim();
    if (!url) return '';
    amount = Math.max(1, Math.floor(amount));
    if (url.indexOf('{amount}') !== -1) return url.replace(/\{amount\}/g, String(amount));
    if (DONATION.amountParam === false || DONATION.amountParam === null) return url;
    const param = DONATION.amountParam || 'amount';
    return url + (url.indexOf('?') === -1 ? '?' : '&') + encodeURIComponent(param) + '=' + amount;
  }

  function buildDonateUrl(amount) {
    return buildPayUrl(DONATION.url, amount);
  }

  /* ₩500 premium skin: open the payment link (if configured) and remember that
     the buyer still has to enter the unlock code shown after paying. */
  function buyPremiumClick(id) {
    const skin = SKIN_BY_ID[id];
    if (!skin || !skin.premium) return false;
    if (skinOwned(id)) { showShopMsg('이미 보유 중인 스킨이에요.', 'warn'); return false; }
    const price = premiumPrice(skin);
    const rawUrl = String((PREMIUM && PREMIUM.paymentUrl) || '').trim() || String(DONATION.url || '').trim();
    if (!rawUrl) {
      showShopMsg('아직 송금 링크가 연결되지 않았습니다 — ' + fmtNum(price) + '원 입금 후 받은 해금 코드를 카드 아래 입력창에 넣어 주세요. (js/data.js의 PREMIUM_CONFIG.paymentUrl / DONATION_CONFIG.url)', 'warn', 6000);
      Audio.play('click');
      return false;
    }
    const url = buildPayUrl(rawUrl, price);
    let opened = null;
    try { opened = window.open(url, '_blank', 'noopener'); } catch (e) { opened = null; }
    if (opened && opened.focus) { try { opened.focus(); } catch (e) {} }
    showShopMsg('결제 링크를 새 탭에서 열었습니다 · ' + fmtNum(price) + '원 입금 후 받은 해금 코드를 아래 입력창에 넣으면 영구 해금됩니다.', 'ok', 6000);
    Audio.unlock(); Audio.play('click');
    return true;
  }

  function asList(v) {
    if (Array.isArray(v)) return v;
    if (typeof v === 'string') return [v];
    return [];
  }

  /* Legacy plaintext lists (codes / skinCodes). Empty by default — kept only
     so old configs still work. */
  function premiumCodesFor(id) {
    const cfg = PREMIUM || {};
    let list = asList(cfg.codes);
    if (cfg.skinCodes) list = list.concat(asList(cfg.skinCodes[id]));
    return list.map(function (c) { return String(c).trim().toUpperCase(); }).filter(Boolean);
  }

  /* SHA-256 hash lists (codeHashes / skinCodeHashes) — the default storage.
     Codes are never kept in plain text: compare hashCode(trimmed+UPPERCASE). */
  function premiumCodeHashesFor(id) {
    const cfg = PREMIUM || {};
    let list = asList(cfg.codeHashes);
    if (cfg.skinCodeHashes) list = list.concat(asList(cfg.skinCodeHashes[id]));
    return list.map(function (h) { return String(h).trim().toLowerCase(); }).filter(Boolean);
  }

  function verifyPremiumCode(id, rawCode) {
    const code = String(rawCode === null || rawCode === undefined ? '' : rawCode).trim().toUpperCase();
    if (!code) return false;
    if (premiumCodesFor(id).indexOf(code) !== -1) return true;
    const hashes = premiumCodeHashesFor(id);
    if (!hashes.length) return false;
    const hashFn = DATA.hashCode || (TOWER && TOWER.hashCode);
    if (typeof hashFn !== 'function') return false;
    const digest = String(hashFn(code)).trim().toLowerCase();
    return hashes.indexOf(digest) !== -1;
  }

  /* 1회용 코드 검증 서버(Cloudflare Workers) 주소.
     PREMIUM_CONFIG.redeemApiUrl 우선, 비어 있으면 ACCOUNT_CONFIG.apiUrl 재사용
     (계정 연동과 같은 Worker 하나를 함께 쓰므로 둘 중 한 곳에만 넣어도 서버 검증을 탑니다.
      둘 다 비어 있으면 로컬 해시 설정이 있을 때만 로컬 검증, 없으면 미설정 안내.) */
  function redeemApiBase() {
    const rawPremium = String((PREMIUM && PREMIUM.redeemApiUrl) || '').trim();
    const acct = (DATA.ACCOUNT_CONFIG && typeof DATA.ACCOUNT_CONFIG === 'object') ? DATA.ACCOUNT_CONFIG : ACCOUNT;
    const rawAccount = String((acct && acct.apiUrl) || '').trim();
    const raw = rawPremium || rawAccount;
    return raw ? raw.replace(/\/+$/, '') : '';
  }
  function hasLocalCodeConfig(id) {
    return premiumCodesFor(id).length > 0 || premiumCodeHashesFor(id).length > 0;
  }
  const REDEEM_NO_SERVER_MSG = '아직 해금 코드 검증 서버 URL이 설정되지 않았습니다. js/data.js의 PREMIUM_CONFIG.redeemApiUrl(또는 ACCOUNT_CONFIG.apiUrl)에 Cloudflare Worker 주소를 입력해 주세요.';

  /* 서버 응답을 기다리는 동안 해당 스킨의 해금 버튼을 잠그고 "확인 중..." 으로 바꿉니다. */
  function setUnlockBusy(id, busy) {
    document.querySelectorAll('.skin-unlock[data-skin="' + id + '"]').forEach(function (b) {
      if (busy) {
        if (!b.getAttribute('data-busy')) b.setAttribute('data-label', b.textContent);
        b.setAttribute('data-busy', '1');
        b.disabled = true;
        b.textContent = '확인 중...';
      } else if (b.getAttribute('data-busy')) {
        b.removeAttribute('data-busy');
        b.disabled = false;
        b.textContent = b.getAttribute('data-label') || (skinOwned(id) ? '사본 추가' : '해금');
      }
    });
  }

  /* 코드가 유효할 때 실행되는 기존 해금/사본 추가 로직 (로컬·서버 공통) */
  function grantPremium(skin) {
    const id = skin.id;
    const owned = skinOwned(id);
    if (owned) {
      /* valid code entered again → +1 duplicate copy for fusion */
      save.copies[id] = copiesOf(id) + 1;
      delete codeDrafts[id];
      persist();
      Audio.unlock(); Audio.play('buy');
      renderShop();
      showShopMsg('[' + skin.name + '] 사본 +1 (보유 ×' + copiesOf(id) + ') — 인벤토리에서 「합성하기」로 강화할 수 있어요.', 'ok');
      return true;
    }
    save.owned.push(id);
    save.copies[id] = 1;
    save.levels[id] = 1;
    delete codeDrafts[id];
    persist();
    updateWalletUI(false);
    Audio.unlock(); Audio.play('buy');
    renderShop();
    showShopMsg('[' + skin.name + '] 해금 완료! 인벤토리(E)에서 장착할 수 있어요.', 'ok');
    return true;
  }

  /* 서버 검증 모드: <redeemApiUrl>/redeem 으로 { code, skinId } POST → 성공할 때만 해금 */
  function unlockPremiumOnServer(skin, code, apiBase) {
    const id = skin.id;
    if (redeemPending[id]) return Promise.resolve(false);
    redeemPending[id] = true;
    setUnlockBusy(id, true);
    showShopMsg('해금 코드를 서버에서 확인하는 중...', '', 15000);
    return fetch(apiBase + '/redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: code, skinId: id })
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        return { res: res, data: data };
      });
    }).then(function (out) {
      redeemPending[id] = false;
      setUnlockBusy(id, false);
      if (out.res.ok && out.data && out.data.ok === true) {
        return grantPremium(skin);
      }
      const msg = (out.data && out.data.error)
        ? String(out.data.error)
        : ('해금 코드 확인에 실패했어요. (HTTP ' + out.res.status + ')');
      showShopMsg(msg, 'warn', 5000);
      Audio.play('hurt');
      return false;
    }).catch(function () {
      redeemPending[id] = false;
      setUnlockBusy(id, false);
      showShopMsg('서버에 연결할 수 없어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.', 'warn', 6000);
      Audio.play('hurt');
      return false;
    });
  }

  function unlockPremium(id, rawCode) {
    const skin = SKIN_BY_ID[id];
    if (!skin || !skin.premium) return false;
    const owned = skinOwned(id);
    const maxLv = FUSION.maxLevel || 5, maxCp = FUSION.maxCopies || 9;
    if (owned && levelOf(id) >= maxLv) { showShopMsg('이미 최대 강화(Lv.' + maxLv + ')예요.', 'warn'); return false; }
    if (owned && copiesOf(id) >= maxCp) { showShopMsg('사본을 더 이상 보관할 수 없어요.', 'warn'); return false; }
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) { showShopMsg('해금 코드를 입력해 주세요.', 'warn'); return false; }
    const apiBase = redeemApiBase();
    if (apiBase) return unlockPremiumOnServer(skin, code, apiBase);
    if (!hasLocalCodeConfig(id)) {
      /* 서버 URL도 없고 로컬 코드 설정도 없음 — 가짜 해금 없이 정확한 설정 안내 */
      showShopMsg(REDEEM_NO_SERVER_MSG, 'warn', 7000);
      Audio.play('hurt');
      return false;
    }
    if (!verifyPremiumCode(id, code)) {
      showShopMsg('해금 코드가 올바르지 않아요. 입금 후 받은 코드를 다시 확인해 주세요.', 'warn');
      Audio.play('hurt');
      return false;
    }
    return grantPremium(skin);
  }

  function donateClick() {
    const note = $('donate-note');
    let url = '';
    try { url = buildDonateUrl(donateAmount); } catch (e) { url = ''; }
    if (!url) {
      note.className = 'donate-note warn';
      note.textContent = '개발자의 후원 링크가 아직 설정되지 않았습니다 (js/data.js의 DONATION_CONFIG에 카카오페이/토스 송금 링크나 Ko-fi 주소를 넣으면 바로 연결됩니다)';
      note.hidden = false;
      Audio.play('click');
      return false;
    }
    let opened = null;
    try { opened = window.open(url, '_blank', 'noopener'); } catch (e) { opened = null; }
    note.className = 'donate-note ok';
    note.textContent = '새 탭에서 후원 페이지로 연결합니다 · ' + fmtNum(donateAmount) + '원 (' + (DONATION.provider || '후원 링크') + ')';
    note.hidden = false;
    if (opened && opened.focus) { try { opened.focus(); } catch (e) {} }
    Audio.unlock(); Audio.play('buy');
    return true;
  }

  /* =========================================================
     SPEED RANKING (부가 기능: 스피드 랭킹)
     · 로컬: save.localRankings[modeKey][stageId] 상위 10개
     · 서버: GET/POST <Worker>/leaderboard (같은 CODES_KV, lb: 접두사)
     ========================================================= */
  function rankingName() {
    if (account && account.displayName) return sanitizeRankName(account.displayName) || RANK_NAME_DEFAULT;
    return sanitizeRankName(save.rankName) || RANK_NAME_DEFAULT;
  }
  function localRankEntries(modeKey, stageId) {
    const bucket = save.localRankings && save.localRankings[modeKey];
    const list = bucket && Array.isArray(bucket[stageId]) ? bucket[stageId] : [];
    return list.slice().sort(rankSort).slice(0, RANK_LOCAL_LIMIT);
  }
  function recordLocalRanking(modeKey, stageId, time, stars) {
    if (!isFinite(time) || time <= 0) return null;
    if (!save.localRankings || typeof save.localRankings !== 'object') save.localRankings = {};
    if (!save.localRankings[modeKey] || typeof save.localRankings[modeKey] !== 'object') save.localRankings[modeKey] = {};
    const list = Array.isArray(save.localRankings[modeKey][stageId]) ? save.localRankings[modeKey][stageId].slice() : [];
    const entry = {
      name: rankingName(), time: Math.round(time * 100) / 100,
      stars: Math.max(0, Math.min(3, parseInt(stars, 10) || 0)), at: new Date().toISOString()
    };
    list.push(entry);
    list.sort(rankSort);
    save.localRankings[modeKey][stageId] = list.slice(0, RANK_LOCAL_LIMIT);
    return entry;
  }
  /* 리더보드 API 베이스 — 계정 연동·1회용 코드와 같은 Worker URL (accountApiBase 의 통일된 폴백 사용) */
  function leaderboardApiBase() { return accountApiBase(); }
  function submitServerRanking(modeKey, stageId, time, stars, nameOverride) {
    if (!hasAddon(SPEED_RANKING_ADDON)) return Promise.resolve({ ok: false, error: 'no-addon' });
    const apiBase = leaderboardApiBase();
    if (!apiBase) return Promise.resolve({ ok: false, error: 'no-server' });
    const name = sanitizeRankName(nameOverride || rankingName()) || RANK_NAME_DEFAULT;
    return fetch(apiBase + '/leaderboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: modeKey, stage: stageId, name: name,
        time: Math.round(time * 100) / 100, stars: Math.max(0, Math.min(3, parseInt(stars, 10) || 0))
      })
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) { return { res: res, data: data }; });
    }).then(function (out) {
      if (out.res.ok && out.data && out.data.ok === true) {
        return { ok: true, rank: out.data.rank || null, entries: Array.isArray(out.data.entries) ? out.data.entries : [] };
      }
      return { ok: false, error: (out.data && out.data.error) ? String(out.data.error) : ('HTTP ' + out.res.status) };
    }).catch(function () { return { ok: false, error: 'network' }; });
  }
  function fetchServerRanking(modeKey, stageId) {
    const apiBase = leaderboardApiBase();
    if (!apiBase) return Promise.resolve({ ok: false, error: 'no-server' });
    return fetch(apiBase + '/leaderboard?mode=' + encodeURIComponent(modeKey) + '&stage=' + encodeURIComponent(stageId))
      .then(function (res) {
        return res.json().catch(function () { return null; }).then(function (data) { return { res: res, data: data }; });
      }).then(function (out) {
        if (out.res.ok && out.data && out.data.ok === true && Array.isArray(out.data.entries)) return { ok: true, entries: out.data.entries };
        return { ok: false, error: (out.data && out.data.error) ? String(out.data.error) : ('HTTP ' + out.res.status) };
      }).catch(function () { return { ok: false, error: 'network' }; });
  }
  function fmtRankDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate());
  }
  function renderRankingList(entries, highlightName) {
    const list = $('rank-list');
    if (!list) return;
    list.innerHTML = '';
    entries.forEach(function (e, i) {
      const li = document.createElement('li');
      li.className = 'rank-row' + ((i === 0) ? ' top1' : (i === 1 ? ' top2' : (i === 2 ? ' top3' : ''))) + ((highlightName && e.name === highlightName) ? ' me' : '');
      const no = document.createElement('span'); no.className = 'rank-no'; no.textContent = String(i + 1);
      const nm = document.createElement('span'); nm.className = 'rank-name'; nm.textContent = String(e.name || RANK_NAME_DEFAULT);
      const tm = document.createElement('span'); tm.className = 'rank-time'; tm.textContent = fmtTime(Number(e.time));
      const st = document.createElement('span'); st.className = 'rank-stars';
      const stars = Math.max(0, Math.min(3, parseInt(e.stars, 10) || 0));
      st.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      const dt = document.createElement('span'); dt.className = 'rank-date'; dt.textContent = fmtRankDate(e.at || e.createdAt || '');
      li.appendChild(no); li.appendChild(nm); li.appendChild(tm); li.appendChild(st); li.appendChild(dt);
      list.appendChild(li);
    });
  }
  function renderRanking() {
    const st = STAGES.filter(function (s) { return s.id === rankState.stageId; })[0];
    const entries = rankState.source === 'server' ? rankState.entries : localRankEntries(rankState.modeKey, rankState.stageId);
    const src = $('rank-source');
    if (src) {
      src.textContent = rankState.source === 'server' ? '🌐 전체 유저 랭킹' : '📱 기기 기록';
      src.className = 'rank-badge ' + (rankState.source === 'server' ? 'server' : 'local');
    }
    const note = $('rank-note');
    if (note) {
      if (rankState.loading) note.textContent = '서버에서 전체 유저 랭킹을 불러오는 중…';
      else if (rankState.note) note.textContent = rankState.note;
      else if (rankState.source === 'server') note.textContent = '서버에서 불러온 전체 유저 상위 20명의 최단 클리어 기록입니다.' + (account ? ' 내 기록은 계정 표시 이름 「' + rankingName() + '」(으)로 등록됩니다.' : ' 미연결 시 닉네임 「' + rankingName() + '」(으)로 등록됩니다.');
      else note.textContent = '서버에 연결할 수 없어 이 기기에 저장된 기록만 표시합니다. (오프라인에서도 즉시 동작 · 서버 연결 시 전체 유저 순위 표시)';
    }
    renderRankingList(entries, rankingName());
    const empty = $('rank-empty');
    if (empty) {
      empty.hidden = entries.length > 0 || !!rankState.loading;
      if (!rankState.loading) {
        empty.textContent = rankState.source === 'server'
          ? '서버에 아직 등록된 기록이 없어요 — 이 타워를 클리어하면 첫 기록을 남길 수 있어요!'
          : '아직 기록이 없어요 — 이 타워를 가장 빠르게 정복해 보세요!';
      }
    }
    const foot = $('rank-foot');
    if (foot) foot.textContent = '기기 상위 ' + RANK_LOCAL_LIMIT + '개 기록 · 서버 연결 시 전체 유저 상위 20명' + (st ? ' · ' + modeLabelFor(rankState.modeKey) + ' · ' + st.name : '');
    const nameInput = $('rank-name-input');
    if (nameInput) {
      nameInput.disabled = !!account;
      if (document.activeElement !== nameInput) nameInput.value = account ? (account.displayName || '') : (save.rankName || '');
      nameInput.title = account ? '계정에 연결된 표시 이름을 사용합니다' : '랭킹에 표시할 닉네임 (비우면 등반가)';
    }
    const saveBtn = $('btn-rank-name-save');
    if (saveBtn) saveBtn.disabled = !!account;
  }
  function modeLabelFor(key) {
    if (!key || key === 'normal') return '일반 모드';
    return String(key).split('+').map(function (id) { const m = modeInfo(id); return m ? m.name : id; }).join(' + ');
  }
  function openRanking(stageId, modeKey) {
    const st = STAGES.filter(function (s) { return s.id === stageId; })[0];
    if (!st) return false;
    if (!hasAddon(SPEED_RANKING_ADDON)) { showToast('부가 기능 「스피드 랭킹」을 먼저 설치해 주세요'); return false; }
    const mk = modeKey || currentModeKey();
    rankState = { stageId: st.id, modeKey: mk, entries: [], source: 'local', loading: !!leaderboardApiBase(), note: '' };
    rankOpen = true;
    const modal = $('rank-modal');
    if (modal) modal.hidden = false;
    if ($('rank-title')) $('rank-title').textContent = modeLabelFor(mk) + ' · ' + st.name + ' 스피드 랭킹';
    renderRanking();
    Audio.unlock(); Audio.play('click');
    if (leaderboardApiBase()) {
      fetchServerRanking(mk, st.id).then(function (out) {
        if (!rankOpen || rankState.stageId !== st.id || rankState.modeKey !== mk) return;
        rankState.loading = false;
        if (out && out.ok) {
          rankState.source = 'server';
          rankState.entries = out.entries;
          rankState.note = '';
        } else {
          rankState.source = 'local';
          rankState.entries = [];
          rankState.note = (out && out.error === 'network')
            ? '서버에 연결할 수 없어 이 기기의 기록만 표시합니다. (인터넷 연결 후 다시 열면 전체 유저 순위를 볼 수 있어요)'
            : '서버 랭킹을 불러오지 못해 이 기기의 기록만 표시합니다.';
        }
        renderRanking();
      });
    }
    return true;
  }
  function closeRanking() {
    if (!rankOpen) return false;
    rankOpen = false;
    const modal = $('rank-modal');
    if (modal) modal.hidden = true;
    Audio.play('click');
    return true;
  }
  function saveRankName(raw) {
    if (account) return rankingName();
    save.rankName = sanitizeRankName(raw);
    persist();
    renderRanking();
    showToast('랭킹 닉네임을 「' + rankingName() + '」(으)로 저장했습니다', 'checkpoint');
    return rankingName();
  }

  /* =========================================================
     ACCOUNT LINK · CLOUD SAVE (계정 설정 / 계정 연동 / 자동 동기화)
     ========================================================= */
  /* 계정 세션은 SAVE_KEY 와 별도인 SESSION_KEY 에만 보관한다 (saveData 에 토큰이 섞이지 않음). */
  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.token !== 'string' || !/^[0-9a-f]{64}$/.test(parsed.token)) return null;
      return {
        token: parsed.token,
        username: String(parsed.username || '').trim().toLowerCase(),
        displayName: String(parsed.displayName || parsed.username || ''),
        lastSyncAt: (typeof parsed.lastSyncAt === 'string' && parsed.lastSyncAt) ? parsed.lastSyncAt : null
      };
    } catch (e) { return null; }
  }
  function persistSession() {
    try {
      if (account) localStorage.setItem(SESSION_KEY, JSON.stringify(account));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { /* storage unavailable */ }
  }

  /* 계정 서버 베이스 URL: ACCOUNT_CONFIG.apiUrl 우선, 비어 있으면 PREMIUM_CONFIG.redeemApiUrl 재사용.
     (같은 Cloudflare Worker 하나로 1회용 코드 + 계정 연동을 함께 쓰기 위함) */
  function accountApiBase() {
    const acct = (DATA.ACCOUNT_CONFIG && typeof DATA.ACCOUNT_CONFIG === 'object') ? DATA.ACCOUNT_CONFIG : ACCOUNT;
    const rawAccount = String((acct && acct.apiUrl) || '').trim();
    const rawPremium = String((PREMIUM && PREMIUM.redeemApiUrl) || '').trim();
    const raw = rawAccount || rawPremium;
    return raw ? raw.replace(/\/+$/, '') : '';
  }

  function fmtSyncTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    const p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' +
      p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }

  function hasLocalProgress() {
    if (!save) return false;
    if (save.wallet > 0) return true;
    if (save.unlocked > 1) return true;
    if (Array.isArray(save.owned) && save.owned.length > 1) return true;
    if (save.best && Object.keys(save.best).length > 0) return true;
    if (save.modeProgress && Object.keys(save.modeProgress).length > 0) return true;
    if (save.modeRewards && Object.keys(save.modeRewards).length > 0) return true;
    if (Array.isArray(save.ownedPaints) && save.ownedPaints.length > 0) return true;
    if (Array.isArray(save.ownedItems) && save.ownedItems.length > 0) return true;
    if (Array.isArray(save.installedAddons) && save.installedAddons.length > 0) return true;
    if (save.localRankings && Object.keys(save.localRankings).length > 0) return true;
    return false;
  }

  /* ---- 서버 저장 동기화 ---- */
  function setSyncStatus(text) {
    const el = $('acc-session-status');
    if (el) el.textContent = text;
  }

  function scheduleAutoSync() {
    if (!account) return;
    accountDirty = true;
    if (!accountApiBase()) return;   /* 서버 URL 미설정 → 가만히 로컬 저장만 유지 */
    clearTimeout(autoSyncTimer);
    autoSyncTimer = setTimeout(function () {
      autoSyncTimer = 0;
      pushSaveToServer().then(function (out) {
        /* 이전 요청이 아직 진행 중이었으면 잠시 뒤 다시 시도 (변경 유실 방지) */
        if (out && out.error === 'busy') scheduleAutoSync();
      });
    }, AUTO_SYNC_DELAY);
  }

  /* PUT /save — 현재 로컬 save 전체를 계정 저장소로 올립니다. */
  function pushSaveToServer() {
    if (!account) return Promise.resolve({ ok: false, error: 'no-session' });
    const apiBase = accountApiBase();
    if (!apiBase) return Promise.resolve({ ok: false, error: 'no-server' });
    if (autoSyncInFlight) return Promise.resolve({ ok: false, error: 'busy' });
    const token = account.token;
    const rev = saveRevision;
    let payload;
    try { payload = JSON.parse(JSON.stringify(save)); } catch (e) { payload = save; }
    autoSyncInFlight = true;
    if (accountOpen && accountView === 'session') setSyncStatus('동기화 중…');
    return fetch(apiBase + '/save', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
      body: JSON.stringify({ saveData: payload })
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) { return { res: res, data: data }; });
    }).then(function (out) {
      autoSyncInFlight = false;
      if (out.res.ok && out.data && out.data.ok === true) {
        if (account && account.token === token) {
          account.lastSyncAt = out.data.updatedAt || new Date().toISOString();
          if (saveRevision === rev) accountDirty = false;
          persistSession();
          renderAccountUI();
        }
        if (saveRevision !== rev) scheduleAutoSync();
        if (accountOpen && accountView === 'session') setSyncStatus('마지막 동기화 ' + fmtSyncTime(account ? account.lastSyncAt : null) + ' · 자동 저장됨');
        return { ok: true, updatedAt: out.data.updatedAt };
      }
      if (out.res.status === 401) {
        invalidateSession(out.data && out.data.error);
        return { ok: false, error: 'unauthorized' };
      }
      const msg = (out.data && out.data.error) ? String(out.data.error) : ('동기화에 실패했어요. (HTTP ' + out.res.status + ')');
      if (accountOpen && accountView === 'session') setSyncStatus('동기화 실패 — ' + msg);
      return { ok: false, error: msg };
    }).catch(function () {
      autoSyncInFlight = false;
      if (accountOpen && accountView === 'session') setSyncStatus('동기화 실패 — 인터넷 연결을 확인해 주세요. (로컬 저장은 유지됩니다)');
      return { ok: false, error: 'network' };
    });
  }

  /* GET /save — 서버의 최신 진행 데이터를 받아 이 기기에 반영합니다. */
  function pullSaveFromServer() {
    if (!account) return Promise.resolve({ ok: false, error: 'no-session' });
    const apiBase = accountApiBase();
    if (!apiBase) return Promise.resolve({ ok: false, error: 'no-server' });
    const token = account.token;
    return fetch(apiBase + '/save', {
      method: 'GET',
      headers: { 'Authorization': 'Bearer ' + token }
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) { return { res: res, data: data }; });
    }).then(function (out) {
      if (out.res.ok && out.data && out.data.ok === true) {
        if (!account || account.token !== token) return { ok: false, error: 'stale' };
        if (out.data.user) {
          account.username = String(out.data.user.username || account.username).trim().toLowerCase();
          account.displayName = String(out.data.user.displayName || account.displayName);
        }
        if (typeof out.data.updatedAt === 'string' && out.data.updatedAt) account.lastSyncAt = out.data.updatedAt;
        persistSession();
        let changed = false;
        if (out.data.saveData && typeof out.data.saveData === 'object' && !Array.isArray(out.data.saveData)) {
          changed = applyServerSave(out.data.saveData);
        }
        accountDirty = false;
        renderAccountUI();
        return { ok: true, changed: changed, updatedAt: out.data.updatedAt };
      }
      if (out.res.status === 401) {
        invalidateSession(out.data && out.data.error);
        return { ok: false, error: 'unauthorized' };
      }
      const msg = (out.data && out.data.error) ? String(out.data.error) : ('불러오기에 실패했어요. (HTTP ' + out.res.status + ')');
      return { ok: false, error: msg };
    }).catch(function () {
      return { ok: false, error: 'network' };
    });
  }

  /* 서버에서 받은 saveData 를 localStorage(save)와 살아 있는 게임 상태 전체에 즉시 반영. */
  function applyServerSave(rawSaveData) {
    const incoming = normalizeSave(rawSaveData);
    const changed = JSON.stringify(incoming) !== JSON.stringify(save);
    if (!changed) return false;
    applyingRemote = true;
    save = incoming;
    persist();                 /* applyingRemote → 자동 PUT 유발 안 함 */
    applyingRemote = false;
    refreshAfterSaveChange();
    return true;
  }

  /* HUD · 지갑 · 스킨 · 스테이지 셀렉트 · 인벤토리까지 한 번에 갱신 */
  function refreshAfterSaveChange() {
    applyMute();
    Game.setModes(activeModes());
    Game.setSkin(save.equipped || 'classic', levelOf(save.equipped || 'classic'));
    applyLookToGame();
    applyButtonScale();
    for (const k in hudCache) delete hudCache[k];
    updateWalletUI(false);
    refreshTitle();
    if (screen === 's-stages') renderStageList(); else refreshModeUI();
    if (shopOpen) { renderShop(); setShopTab(shopTab); }
    window.dispatchEvent(new CustomEvent('tower-save-updated'));
  }

  /* 세션이 만료·무효화됐을 때: 로그인 정보만 지우고 게임 세이브는 그대로 유지. */
  function invalidateSession(reason) {
    if (!account) return;
    clearTimeout(autoSyncTimer); autoSyncTimer = 0;
    account = null;
    accountDirty = false;
    persistSession();
    onInboxAccountChanged();
    if (accountOpen) {
      setAccountView('home');
      showAccountMsg(reason ? String(reason) : '세션이 만료되었습니다. 계정 연동에서 다시 연결해 주세요.', 'warn', 6000);
    }
  }

  /* 「지금 동기화」 — 올리지 못한 로컬 변경이 있으면 PUT, 아니면 GET 으로 최신 상태를 받아옵니다. */
  function syncNow() {
    if (!account) return Promise.resolve(false);
    if (accountBusy) return Promise.resolve(false);
    const apiBase = accountApiBase();
    if (!apiBase) { showAccountMsg(ACCOUNT_NO_SERVER_MSG, 'warn'); return Promise.resolve(false); }
    clearTimeout(autoSyncTimer); autoSyncTimer = 0;
    accountBusy = true; setAccountBusy(true, 'sync');
    if (accountDirty) {
      setSyncStatus('내 진행 데이터를 서버로 올리는 중…');
      return pushSaveToServer().then(function (out) {
        accountBusy = false; setAccountBusy(false);
        if (out.ok) {
          showAccountMsg('동기화 완료 — 내 진행 데이터를 서버에 저장했습니다.', 'ok', 5000);
          setSyncStatus('마지막 동기화 ' + fmtSyncTime(account ? account.lastSyncAt : null) + ' · 서버 저장 완료');
          renderAccountUI();
          return true;
        }
        accountSyncFailedMessage(out);
        return false;
      });
    }
    setSyncStatus('서버의 최신 데이터를 확인하는 중…');
    return pullSaveFromServer().then(function (out) {
      accountBusy = false; setAccountBusy(false);
      if (out.ok) {
        if (out.changed) {
          showAccountMsg('다른 기기에서 바뀐 진행 데이터를 이 기기에 반영했습니다.', 'ok', 5000);
          setSyncStatus('마지막 동기화 ' + fmtSyncTime(account ? account.lastSyncAt : null) + ' · 최신 상태');
        } else {
          showAccountMsg('이미 최신 상태입니다.', 'ok', 4000);
          setSyncStatus('마지막 동기화 ' + fmtSyncTime(account ? account.lastSyncAt : null) + ' · 최신 상태');
        }
        renderAccountUI();
        return true;
      }
      accountSyncFailedMessage(out);
      return false;
    });
  }
  function accountSyncFailedMessage(out) {
    if (out.error === 'busy') { showAccountMsg('동기화가 진행 중이에요. 잠시 후 다시 시도해 주세요.', 'warn', 4000); return; }
    if (out.error === 'no-server') { showAccountMsg(ACCOUNT_NO_SERVER_MSG, 'warn'); return; }
    if (out.error === 'unauthorized' || out.error === 'network') {
      if (out.error === 'network') showAccountMsg('서버에 연결할 수 없어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.', 'warn', 6000);
      return;
    }
    showAccountMsg('동기화에 실패했어요. ' + out.error, 'warn', 6000);
  }

  /* ---- 계정 모달 UI ---- */
  function showAccountMsg(text, kind, holdMs) {
    const el = $('account-msg');
    if (!el) return;
    clearTimeout(accountMsgTimer);
    if (!text) { el.hidden = true; el.textContent = ''; el.className = 'account-msg'; return; }
    el.textContent = text;
    el.className = 'account-msg' + (kind ? ' ' + kind : '');
    el.hidden = false;
    if (holdMs) accountMsgTimer = setTimeout(function () { el.hidden = true; }, holdMs);
  }

  function setAccountBusy(busy, which) {
    accountBusy = !!busy;
    ['btn-register', 'btn-login', 'btn-sync-now', 'btn-logout', 'btn-account-link', 'btn-mode-register', 'btn-mode-login'].forEach(function (id) {
      const el = $(id);
      if (el) el.disabled = !!busy;
    });
    const rb = $('btn-register');
    if (rb) rb.textContent = (busy && which === 'register') ? '만드는 중…' : '계정 만들기';
    const lb = $('btn-login');
    if (lb) lb.textContent = (busy && which === 'login') ? '연결하는 중…' : '연결하기';
    const sb = $('btn-sync-now');
    if (sb) sb.textContent = (busy && which === 'sync') ? '동기화 중…' : '지금 동기화';
    const ob = $('btn-logout');
    if (ob) ob.textContent = (busy && which === 'logout') ? '해제하는 중…' : '연결 해제';
  }

  function renderAccountUI() {
    if (account) {
      if ($('acc-user-displayname')) $('acc-user-displayname').textContent = account.displayName || account.username;
      if ($('acc-user-username')) $('acc-user-username').textContent = account.username;
      if ($('acc-last-sync')) $('acc-last-sync').textContent = fmtSyncTime(account.lastSyncAt);
    }
    if ($('login-overwrite-note')) $('login-overwrite-note').hidden = linkMode !== 'login' || !hasLocalProgress();
  }

  function setLinkMode(mode) {
    linkMode = mode === 'login' ? 'login' : 'register';
    const reg = linkMode === 'register';
    $('btn-mode-register').classList.toggle('active', reg);
    $('btn-mode-login').classList.toggle('active', !reg);
    $('btn-mode-register').setAttribute('aria-selected', reg ? 'true' : 'false');
    $('btn-mode-login').setAttribute('aria-selected', reg ? 'false' : 'true');
    $('account-register-form').hidden = !reg;
    $('account-login-form').hidden = reg;
    $('login-overwrite-note').hidden = reg || !hasLocalProgress();
    showAccountMsg('');
  }

  function setAccountView(view) {
    accountView = (view === 'link' || view === 'session' || view === 'customize') ? view : 'home';
    $('acc-view-home').hidden = accountView !== 'home';
    $('acc-view-link').hidden = accountView !== 'link';
    $('acc-view-session').hidden = accountView !== 'session';
    if ($('acc-view-customize')) $('acc-view-customize').hidden = accountView !== 'customize';
    if (accountView === 'link') setLinkMode(linkMode);
    if (accountView === 'session') {
      renderAccountUI();
      setSyncStatus('게임 진행이 바뀌면 자동으로 동기화됩니다. 다른 기기에서 바꾼 내용은 새로고침하거나 「지금 동기화」로 받아옵니다.');
    } else if (accountView === 'customize') {
      /* 맞춤설정: 버튼 크기 설정 · 비밀번호 재설정 */
      if (customizePanel !== 'password') customizePanel = '';
      setPwNote('');
      renderCustomize();
    } else if (accountView === 'home') {
      /* 연동 전 홈에서는 버튼만 */
    }
    const body = document.querySelector('.account-body');
    if (body) body.scrollTop = 0;
  }

  /* ---- 맞춤설정 (버튼 크기 설정 · 비밀번호 재설정) ---- */
  function renderCustomize() {
    const isSize = customizePanel === 'size';
    const isPw = customizePanel === 'password';
    if ($('customize-panel-size')) $('customize-panel-size').hidden = !isSize;
    if ($('customize-panel-password')) $('customize-panel-password').hidden = !isPw;
    [['btn-customize-size', isSize], ['btn-customize-password', isPw]].forEach(function (pair) {
      const b = $(pair[0]);
      if (!b) return;
      b.classList.toggle('active', pair[1]);
      b.setAttribute('aria-expanded', pair[1] ? 'true' : 'false');
    });
    renderButtonScaleUI();
  }
  function openCustomize() {
    if (!account) { setAccountView('home'); return false; }
    showAccountMsg('');
    customizePanel = '';
    setAccountView('customize');
    Audio.play('click');
    return true;
  }
  function toggleCustomizePanel(panel) {
    const want = (panel === 'size' || panel === 'password') ? panel : '';
    customizePanel = (customizePanel === want && want !== '') ? '' : want;
    setPwNote('');
    renderCustomize();
    Audio.play('click');
    return customizePanel;
  }
  function setPwNote(text, kind) {
    const el = $('pw-reset-note');
    if (!el) return;
    clearTimeout(pwMsgTimer);
    if (!text) { el.hidden = true; el.textContent = ''; el.className = 'acc-hint warn'; return; }
    el.textContent = text;
    el.className = 'acc-hint ' + (kind === 'ok' ? 'ok pw-note' : (kind === 'wait' ? 'pw-note' : 'warn pw-note'));
    el.hidden = false;
  }
  /* 비밀번호 재설정 — 현재 비밀번호 확인 → 새 비밀번호 2번 입력 일치 확인 → POST /auth/change-password */
  function changePassword() {
    if (pwBusy) return Promise.resolve(false);
    if (!account) { setPwNote('계정 연동이 필요해요.'); return Promise.resolve(false); }
    const cur = String(($('pw-current') && $('pw-current').value) || '');
    const np = String(($('pw-new') && $('pw-new').value) || '');
    const cf = String(($('pw-confirm') && $('pw-confirm').value) || '');
    if (!cur) { setPwNote('현재 비밀번호를 입력해 주세요.'); Audio.play('hurt'); return Promise.resolve(false); }
    if (!np) { setPwNote('새 비밀번호를 입력해 주세요.'); Audio.play('hurt'); return Promise.resolve(false); }
    if (np.length < 4 || np.length > 64) { setPwNote('새 비밀번호는 4~64자로 입력해 주세요.'); Audio.play('hurt'); return Promise.resolve(false); }
    if (!cf) { setPwNote('새 비밀번호 확인을 한 번 더 입력해 주세요.'); Audio.play('hurt'); return Promise.resolve(false); }
    if (np !== cf) { setPwNote('새 비밀번호가 서로 일치하지 않아요. 다시 확인해 주세요.'); Audio.play('hurt'); return Promise.resolve(false); }
    const apiBase = accountApiBase();
    if (!apiBase) { setPwNote(ACCOUNT_NO_SERVER_MSG); Audio.play('hurt'); return Promise.resolve(false); }
    pwBusy = true;
    const btn = $('btn-pw-change');
    if (btn) { btn.disabled = true; btn.textContent = '변경 중…'; }
    setPwNote('비밀번호를 변경하는 중…', 'wait');
    const token = account.token;
    return fetch(apiBase + '/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
      body: JSON.stringify({ currentPassword: cur, newPassword: np })
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) { return { res: res, data: data }; });
    }).then(function (out) {
      pwBusy = false;
      if (btn) { btn.disabled = false; btn.textContent = '비밀번호 변경'; }
      if (!account || account.token !== token) { setPwNote('세션이 변경되었어요. 다시 연결해 주세요.'); return false; }
      if (out.res.ok && out.data && out.data.ok === true) {
        $('pw-current').value = ''; $('pw-new').value = ''; $('pw-confirm').value = '';
        setPwNote('✓ 비밀번호가 변경되었어요. 다음 연결부터 새 비밀번호를 사용하세요.', 'ok');
        showAccountMsg('비밀번호가 변경되었습니다. 현재 기기는 로그인 상태가 그대로 유지됩니다.', 'ok', 5000);
        Audio.unlock(); Audio.play('buy');
        return true;
      }
      if (out.res.status === 401) {
        const reason = (out.data && out.data.error) ? String(out.data.error) : '세션이 만료되었어요. 계정 설정에서 다시 연결해 주세요.';
        invalidateSession(reason);
        Audio.play('hurt');
        return false;
      }
      const msg = (out.data && out.data.error) ? String(out.data.error) : ('비밀번호를 변경하지 못했어요. (HTTP ' + out.res.status + ')');
      setPwNote(msg);
      Audio.play('hurt');
      return false;
    }).catch(function () {
      pwBusy = false;
      if (btn) { btn.disabled = false; btn.textContent = '비밀번호 변경'; }
      setPwNote('서버에 연결할 수 없어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.');
      Audio.play('hurt');
      return false;
    });
  }

  function openAccount() {
    if (!shopOpen) return false;
    accountOpen = true;
    const modal = $('account');
    if (modal) modal.hidden = false;
    showAccountMsg('');
    if (account) {
      renderAccountUI();
      setAccountView('session');
    } else {
      setAccountView('home');
    }
    Audio.play('click');
    return true;
  }

  function closeAccount() {
    if (!accountOpen) return;
    accountOpen = false;
    const modal = $('account');
    if (modal) modal.hidden = true;
    customizePanel = '';
    showAccountMsg('');
    setPwNote('');
    clearTimeout(accountMsgTimer);
    if (shopOpen) renderAddons();
    if (screen === 's-stages') renderStageList();
    Audio.play('click');
  }

  function validateRegisterInput(displayName, username, password) {
    const dn = String(displayName || '').trim();
    if (dn.length < 1 || dn.length > 24) return '표시 이름은 1~24자로 입력해 주세요.';
    const un = String(username || '').trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(un)) return '아이디는 영문 소문자·숫자·밑줄(_)만 사용해 3~20자로 입력해 주세요.';
    const pw = String(password || '');
    if (pw.length < 4 || pw.length > 64) return '비밀번호는 4~64자로 입력해 주세요.';
    return '';
  }

  /* 만들기 — 현재 로컬 진행 데이터 전체를 계정 저장소(DB)로 옮겨 저장하고 세션을 받습니다. */
  function doRegister() {
    if (accountBusy) return Promise.resolve(false);
    const displayName = $('acc-reg-displayname').value.trim();
    const usernameRaw = $('acc-reg-username').value;
    const username = usernameRaw.trim().toLowerCase();
    const password = $('acc-reg-password').value;
    const invalid = validateRegisterInput(displayName, usernameRaw, password);
    if (invalid) { showAccountMsg(invalid, 'warn'); Audio.play('hurt'); return Promise.resolve(false); }
    const apiBase = accountApiBase();
    if (!apiBase) { showAccountMsg(ACCOUNT_NO_SERVER_MSG, 'warn'); Audio.play('hurt'); return Promise.resolve(false); }
    setAccountBusy(true, 'register');
    showAccountMsg('계정을 만드는 중…', '', 15000);
    let payload;
    try { payload = JSON.parse(JSON.stringify(save)); } catch (e) { payload = save; }
    return fetch(apiBase + '/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: displayName, username: username, password: password, saveData: payload })
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) { return { res: res, data: data }; });
    }).then(function (out) {
      setAccountBusy(false);
      if (out.res.ok && out.data && out.data.ok === true && out.data.token) {
        account = {
          token: String(out.data.token),
          username: String((out.data.user && out.data.user.username) || username).trim().toLowerCase(),
          displayName: String((out.data.user && out.data.user.displayName) || displayName),
          lastSyncAt: out.data.updatedAt || new Date().toISOString()
        };
        persistSession();
        accountDirty = false;
        clearTimeout(autoSyncTimer); autoSyncTimer = 0;
        $('acc-reg-password').value = '';
        $('acc-login-password').value = '';
        Audio.unlock(); Audio.play('buy');
        setAccountView('session');
        setSyncStatus('계정이 만들어졌고 현재 진행 데이터가 계정에 저장되었습니다. 진행 상황이 바뀌면 자동으로 동기화됩니다.');
        showAccountMsg('계정 연동 완료! 다른 기기에서 아이디 「' + account.username + '」(으)로 연결하면 이어서 플레이할 수 있어요.', 'ok', 6000);
        if (shopOpen) { renderAddons(); renderAccountUI(); }
        if (screen === 's-stages') renderStageList();
        prefetchVaultStages();
        onInboxAccountChanged();
        return true;
      }
      const msg = (out.data && out.data.error)
        ? String(out.data.error)
        : ('계정을 만들지 못했어요. (HTTP ' + out.res.status + ')');
      showAccountMsg(msg, 'warn');
      Audio.play('hurt');
      return false;
    }).catch(function () {
      setAccountBusy(false);
      showAccountMsg('서버에 연결할 수 없어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.', 'warn');
      Audio.play('hurt');
      return false;
    });
  }

  /* 연결하기 — 아이디·비밀번호로 로그인해 서버의 saveData 를 이 기기에 즉시 반영합니다. */
  function doLogin() {
    if (accountBusy) return Promise.resolve(false);
    const username = $('acc-login-username').value.trim().toLowerCase();
    const password = $('acc-login-password').value;
    if (!username) { showAccountMsg('아이디를 입력해 주세요.', 'warn'); return Promise.resolve(false); }
    if (!password) { showAccountMsg('비밀번호를 입력해 주세요.', 'warn'); return Promise.resolve(false); }
    const apiBase = accountApiBase();
    if (!apiBase) { showAccountMsg(ACCOUNT_NO_SERVER_MSG, 'warn'); Audio.play('hurt'); return Promise.resolve(false); }
    setAccountBusy(true, 'login');
    showAccountMsg('계정에 연결하는 중…', '', 15000);
    return fetch(apiBase + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username, password: password })
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) { return { res: res, data: data }; });
    }).then(function (out) {
      setAccountBusy(false);
      if (out.res.ok && out.data && out.data.ok === true && out.data.token) {
        account = {
          token: String(out.data.token),
          username: String((out.data.user && out.data.user.username) || username).trim().toLowerCase(),
          displayName: String((out.data.user && out.data.user.displayName) || username),
          lastSyncAt: out.data.updatedAt || new Date().toISOString()
        };
        persistSession();
        accountDirty = false;
        clearTimeout(autoSyncTimer); autoSyncTimer = 0;
        $('acc-reg-password').value = '';
        $('acc-login-password').value = '';
        if (out.data.saveData && typeof out.data.saveData === 'object' && !Array.isArray(out.data.saveData)) {
          applyServerSave(out.data.saveData);
        }
        Audio.unlock(); Audio.play('buy');
        setAccountView('session');
        setSyncStatus('계정에 저장된 진행 데이터를 이 기기에 불러왔습니다. 진행 상황이 바뀌면 자동으로 동기화됩니다.');
        showAccountMsg('연결 완료! ' + account.displayName + '님의 진행 데이터를 이어서 플레이합니다.', 'ok', 6000);
        if (shopOpen) { renderAddons(); renderAccountUI(); }
        if (screen === 's-stages') renderStageList();
        prefetchVaultStages();
        onInboxAccountChanged();
        return true;
      }
      const msg = (out.data && out.data.error)
        ? String(out.data.error)
        : ('연결하지 못했어요. (HTTP ' + out.res.status + ')');
      showAccountMsg(msg, 'warn');
      Audio.play('hurt');
      return false;
    }).catch(function () {
      setAccountBusy(false);
      showAccountMsg('서버에 연결할 수 없어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.', 'warn');
      Audio.play('hurt');
      return false;
    });
  }

  /* 연결 해제 — 서버 세션을 지우고(가능하면) 이 기기의 로그인 정보만 제거. 게임 세이브는 유지. */
  function doLogout() {
    if (accountBusy) return Promise.resolve(false);
    if (!account) { setAccountView('home'); return Promise.resolve(false); }
    const token = account.token;
    const apiBase = accountApiBase();
    clearTimeout(autoSyncTimer); autoSyncTimer = 0;
    setAccountBusy(true, 'logout');
    showAccountMsg('연결을 해제하는 중…', '', 10000);
    const finish = function () {
      account = null;
      accountDirty = false;
      persistSession();
      setAccountBusy(false);
      $('acc-login-password').value = '';
      setAccountView('home');
      vaultStages = []; vaultLoaded = false; vaultDeleteSlot = null;
      if (shopOpen) renderAddons();
      if (screen === 's-stages') renderStageList();
      onInboxAccountChanged();
      showAccountMsg('연결이 해제되었습니다. 게임 진행 데이터는 이 기기에 그대로 남아 있어요.', 'ok', 5000);
      return true;
    };
    if (!apiBase) return Promise.resolve(finish());
    return fetch(apiBase + '/auth/logout', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + token }
    }).catch(function () { return null; }).then(function () { return finish(); });
  }

  /* 페이지를 닫거나 새로고침하기 직전에 아직 못 올린 변경이 있으면 keepalive 로 마지막 저장을 시도. */
  function flushPendingSave() {
    if (!account || !accountDirty) return;
    const apiBase = accountApiBase();
    if (!apiBase) return;
    try {
      fetch(apiBase + '/save', {
        method: 'PUT',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + account.token },
        body: JSON.stringify({ saveData: save })
      }).catch(function () {});
    } catch (e) { /* ignore */ }
  }

  /* =========================================================
     나만의 스테이지 만들기 — 보관소 · 에디터 · 공유 링크
     ========================================================= */
  function defaultStageTemplate(slot) {
    const designs = ['namsan_brick', 'eiffel_iron', 'tokyo_orange'];
    const bgs = ['seoul_sunset', 'paris_night', 'cloud_dawn'];
    const idx = Math.max(0, Math.min(2, (slot || 1) - 1));
    return {
      title: '나의 타워 ' + (slot || 1), design: designs[idx], bg: bgs[idx], heightM: 0,
      blocks: [
        { type: 'solid', x: 2, y: 1, w: 2 },
        { type: 'solid', x: 6, y: 3, w: 2 },
        { type: 'solid', x: 10, y: 5, w: 2 },
        { type: 'solid', x: 14, y: 7, w: 2 },
        { type: 'checkpoint', x: 14, y: 9, w: 2 },
        { type: 'solid', x: 18, y: 9, w: 2 },
        { type: 'goal', x: 18, y: 11, w: 2 }
      ]
    };
  }

  function normalizeStageRecord(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const slot = Math.floor(Number(raw.slot));
    if (!(slot >= 1 && slot <= CUSTOM_MAX_SLOTS)) return null;
    const blocks = (Array.isArray(raw.blocks) ? raw.blocks : []).map(function (b) { return DATA.normalizeCustomBlock(b); }).filter(Boolean).slice(0, CUSTOM_CFG.maxBlocks);
    const designIds = DATA.CUSTOM_STAGE_DESIGN_IDS || [];
    const bgIds = DATA.CUSTOM_STAGE_BG_IDS || [];
    const design = designIds.indexOf(raw.design) !== -1 ? raw.design : designIds[0];
    const bg = bgIds.indexOf(raw.bg) !== -1 ? raw.bg : bgIds[0];
    const title = String(raw.title === undefined || raw.title === null ? '' : raw.title).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, CUSTOM_CFG.maxTitle) || '나의 스테이지';
    const validShare = ['none', 'pending', 'approved', 'rejected'];
    return {
      slot: slot, title: title, design: design, bg: bg,
      heightM: Math.max(0, Math.floor(Number(raw.heightM) || 0)),
      blocks: blocks,
      updatedAt: (typeof raw.updatedAt === 'string' && raw.updatedAt) ? raw.updatedAt : null,
      shareStatus: validShare.indexOf(raw.shareStatus) !== -1 ? raw.shareStatus : 'none',
      sharedAt: (typeof raw.sharedAt === 'string' && raw.sharedAt) ? raw.sharedAt : null,
      approvedAt: (typeof raw.approvedAt === 'string' && raw.approvedAt) ? raw.approvedAt : null
    };
  }

  function stageErrorText(err) {
    if (err === 'no-session' || err === 'unauthorized') return '계정 세션이 만료되었어요. 상점 → 인벤토리 → ⚙ 계정 설정에서 다시 연결해 주세요.';
    if (err === 'no-server') return '계정 서버 URL이 설정되지 않았습니다. js/data.js의 ACCOUNT_CONFIG.apiUrl(또는 PREMIUM_CONFIG.redeemApiUrl)을 확인해 주세요.';
    if (err === 'network') return '서버에 연결할 수 없어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
    return String(err || '알 수 없는 오류');
  }

  function stageApiBase() { return accountApiBase(); }

  function getMyStages() {
    if (!account) return Promise.resolve({ ok: false, error: 'no-session' });
    const apiBase = stageApiBase();
    if (!apiBase) return Promise.resolve({ ok: false, error: 'no-server' });
    const token = account.token;
    return fetch(apiBase + '/stages', { method: 'GET', headers: { 'Authorization': 'Bearer ' + token } })
      .then(function (res) { return res.json().catch(function () { return null; }).then(function (data) { return { res: res, data: data }; }); })
      .then(function (out) {
        if (out.res.ok && out.data && out.data.ok === true && Array.isArray(out.data.stages)) {
          return { ok: true, stages: out.data.stages };
        }
        if (out.res.status === 401) {
          invalidateSession(out.data && out.data.error);
          return { ok: false, error: 'unauthorized', status: 401 };
        }
        return { ok: false, status: out.res.status, error: (out.data && out.data.error) ? String(out.data.error) : ('스테이지 목록을 불러오지 못했어요. (HTTP ' + out.res.status + ')') };
      })
      .catch(function () { return { ok: false, error: 'network' }; });
  }

  function putMyStage(slot, payload) {
    if (!account) return Promise.resolve({ ok: false, error: 'no-session' });
    const apiBase = stageApiBase();
    if (!apiBase) return Promise.resolve({ ok: false, error: 'no-server' });
    const token = account.token;
    return fetch(apiBase + '/stages/' + slot, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
      body: JSON.stringify(payload)
    }).then(function (res) { return res.json().catch(function () { return null; }).then(function (data) { return { res: res, data: data }; }); })
      .then(function (out) {
        if (out.res.ok && out.data && out.data.ok === true && out.data.stage) {
          return { ok: true, stage: out.data.stage, updatedAt: out.data.updatedAt };
        }
        if (out.res.status === 401) {
          invalidateSession(out.data && out.data.error);
          return { ok: false, error: 'unauthorized', status: 401 };
        }
        return { ok: false, status: out.res.status, error: (out.data && out.data.error) ? String(out.data.error) : ('저장하지 못했어요. (HTTP ' + out.res.status + ')') };
      })
      .catch(function () { return { ok: false, error: 'network' }; });
  }

  function deleteMyStage(slot) {
    if (!account) return Promise.resolve({ ok: false, error: 'no-session' });
    const apiBase = stageApiBase();
    if (!apiBase) return Promise.resolve({ ok: false, error: 'no-server' });
    const token = account.token;
    return fetch(apiBase + '/stages/' + slot, { method: 'DELETE', headers: { 'Authorization': 'Bearer ' + token } })
      .then(function (res) { return res.json().catch(function () { return null; }).then(function (data) { return { res: res, data: data }; }); })
      .then(function (out) {
        if (out.res.ok && out.data && out.data.ok === true) return { ok: true };
        if (out.res.status === 401) {
          invalidateSession(out.data && out.data.error);
          return { ok: false, error: 'unauthorized', status: 401 };
        }
        return { ok: false, status: out.res.status, error: (out.data && out.data.error) ? String(out.data.error) : ('삭제하지 못했어요. (HTTP ' + out.res.status + ')') };
      })
      .catch(function () { return { ok: false, error: 'network' }; });
  }

  function upsertVaultStage(rec) {
    if (!rec) return;
    vaultStages = vaultStages.filter(function (s) { return s.slot !== rec.slot; });
    vaultStages.push(rec);
    vaultStages.sort(function (a, b) { return a.slot - b.slot; });
    vaultLoaded = true;
    updateVaultCardCount();
  }

  function updateVaultCardCount() {
    const el = document.getElementById('vault-card-count');
    if (el) el.textContent = vaultLoaded ? String(vaultStages.length) : '—';
    const art = document.getElementById('vault-card-art');
    if (art) {
      const s = vaultStages.filter(function (v) { return v.slot === 1; })[0] || null;
      TArt.drawCustomThumb(art, s || defaultStageTemplate(1), performance.now() / 1000);
    }
  }

  function prefetchVaultStages() {
    if (!account || vaultLoading) return;
    vaultLoading = true;
    getMyStages().then(function (out) {
      vaultLoading = false;
      if (out.ok) {
        vaultStages = out.stages.map(normalizeStageRecord).filter(Boolean).sort(function (a, b) { return a.slot - b.slot; });
        vaultLoaded = true;
        updateVaultCardCount();
        if (screen === 's-vault') renderVault();
      } else if (screen === 's-vault') {
        vaultMsg = { text: stageErrorText(out.error), kind: 'warn' };
        renderVault();
      } else if (screen === 's-stages') {
        renderStageList();
      }
    });
  }

  function loadVaultStages() {
    if (!account) {
      vaultMsg = { text: '계정 연동이 필요해요.', kind: 'warn' };
      renderVault();
      return Promise.resolve(false);
    }
    vaultLoading = true;
    vaultMsg = { text: '', kind: '' };
    renderVault();
    return getMyStages().then(function (out) {
      vaultLoading = false;
      if (out.ok) {
        vaultStages = out.stages.map(normalizeStageRecord).filter(Boolean).sort(function (a, b) { return a.slot - b.slot; });
        vaultLoaded = true;
        renderVault();
        return true;
      }
      vaultMsg = { text: stageErrorText(out.error), kind: 'warn' };
      renderVault();
      return false;
    });
  }

  function openVault() {
    if (!account) { showToast('계정 연동이 필요해요.', 'warn'); showScreen('s-stages'); return false; }
    if (!hasAddon(CUSTOM_ADDON) || !isAddonOn(CUSTOM_ADDON)) {
      showToast('상점 부가 기능에서 「나만의 스테이지 만들기」를 켜 주세요.', 'warn');
      showScreen('s-stages');
      return false;
    }
    vaultDeleteSlot = null;
    vaultMsg = { text: '', kind: '' };
    showScreen('s-vault');
    renderVault();
    loadVaultStages();
    return true;
  }

  function renderVault() {
    if ($('vault-wallet')) $('vault-wallet').textContent = fmtNum(save.wallet);
    if ($('vault-user')) $('vault-user').textContent = account ? ((account.displayName || account.username) + ' (@' + account.username + ')') : '—';
    const slotsEl = $('vault-slots');
    if (!slotsEl) return;
    const msgEl = $('vault-msg');
    if (msgEl) {
      if (vaultMsg.text) { msgEl.hidden = false; msgEl.className = 'vault-msg' + (vaultMsg.kind ? ' ' + vaultMsg.kind : ''); msgEl.textContent = vaultMsg.text; }
      else { msgEl.hidden = true; msgEl.textContent = ''; }
    }
    $('vault-count').textContent = '저장된 스테이지 ' + vaultStages.length + ' / ' + CUSTOM_MAX_SLOTS + (vaultLoading ? ' · 불러오는 중…' : '');
    slotsEl.innerHTML = '';
    for (let slot = 1; slot <= CUSTOM_MAX_SLOTS; slot++) {
      const rec = vaultStages.filter(function (s) { return s.slot === slot; })[0] || null;
      slotsEl.appendChild(makeVaultSlotEl(slot, rec));
    }
    updateVaultCardCount();
  }

  function makeVaultSlotEl(slot, rec) {
    const card = document.createElement('article');
    card.className = 'vault-slot ' + (rec ? 'filled' : 'empty') + (vaultDeleteSlot === slot ? ' confirm' : '');
    card.setAttribute('data-slot', String(slot));
    card.setAttribute('data-filled', rec ? '1' : '0');
    const top = document.createElement('div');
    top.className = 'vault-slot-top';
    const no = document.createElement('span'); no.className = 'vault-slot-no'; no.textContent = 'SLOT ' + slot;
    const st = document.createElement('span'); st.className = 'vault-slot-state';
    st.textContent = rec ? (rec.updatedAt ? ('수정 ' + fmtSyncTime(rec.updatedAt)) : '저장됨') : '비어 있음';
    top.appendChild(no); top.appendChild(st);
    card.appendChild(top);
    if (!rec) {
      const empty = document.createElement('div');
      empty.className = 'vault-slot-empty';
      const plus = document.createElement('span'); plus.className = 'plus'; plus.textContent = '+';
      const txt = document.createElement('span'); txt.textContent = '아직 만든 스테이지가 없어요 — 최대 3개까지 저장할 수 있어요';
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn primary small vault-new-btn'; btn.setAttribute('data-slot', String(slot));
      btn.textContent = '+ 새 스테이지 만들기';
      btn.disabled = vaultLoading;
      btn.addEventListener('click', function () { Audio.unlock(); Audio.play('click'); createStageInSlot(slot); });
      empty.appendChild(plus); empty.appendChild(txt); empty.appendChild(btn);
      card.appendChild(empty);
      return card;
    }
    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'vault-thumb-wrap';
    const cv = document.createElement('canvas');
    cv.className = 'vault-thumb';
    cv.width = 160; cv.height = 100;
    cv.setAttribute('aria-label', rec.title + ' 미리보기');
    thumbWrap.appendChild(cv);
    card.appendChild(thumbWrap);
    TArt.drawCustomThumb(cv, rec, performance.now() / 1000);

    const title = document.createElement('h3'); title.className = 'vault-slot-title'; title.textContent = rec.title;
    card.appendChild(title);
    const meta = document.createElement('div'); meta.className = 'vault-slot-meta';
    const dMeta = DATA.customDesignMeta(rec.design), bMeta = DATA.customBgMeta(rec.bg);
    meta.innerHTML = '<span class="chip">🏰 ' + dMeta.name + '</span><span class="chip">🌌 ' + bMeta.name + '</span><span class="block-count">블록 ' + rec.blocks.length + '개</span>';
    card.appendChild(meta);
    const shareRow = document.createElement('div');
    shareRow.className = 'vault-share-row';
    shareRow.setAttribute('data-share-status', rec.shareStatus || 'none');
    const shareEl = document.createElement('span');
    shareEl.className = 'vault-share-badge ' + (rec.shareStatus || 'none');
    shareEl.textContent = stageShareBadgeText(rec.shareStatus || 'none') || '공유 전 — 📤 공유를 누르면 관리자 승인 후 미니 스테이지 피드에 올라가요';
    shareRow.appendChild(shareEl);
    card.appendChild(shareRow);

    if (vaultDeleteSlot === slot) {
      const box = document.createElement('div');
      box.className = 'vault-confirm-box';
      const q = document.createElement('p'); q.textContent = '「' + rec.title + '」을(를) 정말 삭제할까요? 되돌릴 수 없어요.';
      const rowEl = document.createElement('div'); rowEl.className = 'row';
      const yes = document.createElement('button'); yes.type = 'button'; yes.className = 'btn small danger'; yes.setAttribute('data-vault-action', 'confirm-delete'); yes.textContent = '삭제';
      yes.addEventListener('click', function () { Audio.play('click'); deleteVaultStage(slot); });
      const no = document.createElement('button'); no.type = 'button'; no.className = 'btn small'; no.setAttribute('data-vault-action', 'cancel-delete'); no.textContent = '취소';
      no.addEventListener('click', function () { Audio.play('click'); vaultDeleteSlot = null; renderVault(); });
      rowEl.appendChild(yes); rowEl.appendChild(no);
      box.appendChild(q); box.appendChild(rowEl);
      card.appendChild(box);
      return card;
    }

    const actions = document.createElement('div');
    actions.className = 'vault-slot-actions';
    function addAct(label, action, cls, fn) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn small ' + (cls || ''); b.setAttribute('data-vault-action', action); b.setAttribute('data-slot', String(slot));
      b.textContent = label;
      b.addEventListener('click', function () { Audio.unlock(); Audio.play('click'); fn(); });
      actions.appendChild(b);
      return b;
    }
    addAct('✏ 편집하기', 'edit', 'primary', function () { openEditor(slot, rec); });
    addAct('▶ 플레이', 'play', '', function () { playVaultStage(slot); });
    addAct('📤 공유', 'share', '', function () { shareVaultStage(slot); });
    addAct('🗑 삭제', 'delete', 'danger', function () { vaultDeleteSlot = slot; renderVault(); });
    card.appendChild(actions);
    return card;
  }

  function createStageInSlot(slot) {
    if (!account) { vaultMsg = { text: '계정 연동이 필요해요.', kind: 'warn' }; renderVault(); return Promise.resolve(false); }
    const existing = vaultStages.filter(function (s) { return s.slot === slot; })[0];
    if (existing) { openEditor(slot, existing); return Promise.resolve(true); }
    if (vaultLoading) return Promise.resolve(false);
    const tpl = defaultStageTemplate(slot);
    vaultMsg = { text: 'SLOT ' + slot + ' 에 새 스테이지를 저장하는 중…', kind: '' };
    renderVault();
    return putMyStage(slot, tpl).then(function (out) {
      if (out.ok) {
        const rec = normalizeStageRecord(out.stage);
        upsertVaultStage(rec);
        vaultMsg = { text: 'SLOT ' + slot + ' 에 새 스테이지를 만들었어요. 에디터에서 자유롭게 꾸며 보세요!', kind: 'ok' };
        renderVault();
        openEditor(slot, rec);
        return true;
      }
      vaultMsg = { text: '새 스테이지를 저장하지 못했어요: ' + stageErrorText(out.error), kind: 'warn' };
      renderVault();
      return false;
    });
  }

  function deleteVaultStage(slot) {
    if (!account) return Promise.resolve(false);
    return deleteMyStage(slot).then(function (out) {
      if (out.ok) {
        vaultStages = vaultStages.filter(function (s) { return s.slot !== slot; });
        vaultDeleteSlot = null;
        vaultMsg = { text: 'SLOT ' + slot + ' 스테이지를 삭제했어요.', kind: 'ok' };
        renderVault();
        return true;
      }
      if (out.status === 404) {
        vaultDeleteSlot = null;
        vaultMsg = { text: '이미 삭제된 스테이지예요 — 목록을 다시 불러옵니다.', kind: 'warn' };
        loadVaultStages();
        return false;
      }
      vaultDeleteSlot = null;
      vaultMsg = { text: '삭제하지 못했어요: ' + stageErrorText(out.error), kind: 'warn' };
      renderVault();
      return false;
    });
  }

  function playVaultStage(slot) {
    const rec = vaultStages.filter(function (s) { return s.slot === slot; })[0];
    if (!rec || !account) return false;
    const stage = DATA.buildCustomStageData(Object.assign({}, rec, { username: account.username, author: account.displayName || account.username }));
    return startCustomPlay(stage, { type: 'vault', slot: slot });
  }

  function shareVaultStage(slot) {
    if (!account) return false;
    const link = buildShareLink(account.username, slot);
    copyShareLink(link, '친구에게 이 링크를 보내면 로그인 없이도 내 스테이지를 플레이할 수 있어요!');
    /* 개인 공유 링크는 그대로 즉시 동작 + 미니 스테이지 등록 신청(관리자 승인 대기) */
    requestStageShare(slot).then(function (res) {
      applyShareStatusToVault(slot, res);
      if (res.ok) {
        vaultMsg = { text: '🔗 공유 링크를 복사했어요 · ⏳ 미니 스테이지 승인 대기 (관리자 승인 후 피드에 공개)', kind: 'ok' };
      } else if (res.error !== 'no-server') {
        vaultMsg = { text: '🔗 공유 링크를 복사했어요 · 미니 스테이지 신청 실패: ' + stageErrorText(res.error), kind: 'warn' };
      }
      if (screen === 's-vault') renderVault();
    });
    return link;
  }

  /* ---------- 공유 링크 ---------- */
  function buildShareLink(username, slot) {
    const raw = String(window.location.href || '');
    const base = raw.split('#')[0].split('?')[0];
    return base + '#/' + encodeURIComponent(String(username || '').trim().toLowerCase()) + '/' + String(slot);
  }

  function copyShareLink(link, desc) {
    const finish = function (copied) {
      if (copied) showToast('📤 공유 링크를 복사했어요!', 'checkpoint');
      else openCopyModal(link, desc || '자동 복사가 안 됐어요 — 아래 입력창의 링크를 직접 복사해 주세요.');
      return copied;
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(link).then(function () { return finish(true); }).catch(function () { return finish(false); });
      }
    } catch (e) { /* fall through to modal */ }
    return Promise.resolve(finish(false));
  }

  function openCopyModal(link, desc) {
    copyLinkValue = link;
    copyOpen = true;
    const modal = $('copy-modal');
    if (!modal) return;
    $('copy-link-input').value = link;
    $('copy-desc').textContent = desc || '아래 링크를 복사해서 친구에게 보내 보세요!';
    const m = $('copy-msg');
    if (m) { m.hidden = true; m.textContent = ''; m.className = 'copy-msg'; }
    modal.hidden = false;
    try { $('copy-link-input').focus(); $('copy-link-input').select(); } catch (e) {}
  }

  function closeCopyModal() {
    if (!copyOpen) return;
    copyOpen = false;
    $('copy-modal').hidden = true;
  }

  function tryCopyFromModal() {
    const input = $('copy-link-input');
    const msg = $('copy-msg');
    if (!input || !msg) return;
    try { input.focus(); input.select(); } catch (e) {}
    const fallback = function () {
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      msg.hidden = false;
      msg.className = 'copy-msg' + (ok ? '' : ' warn');
      msg.textContent = ok ? '복사했어요! 이제 친구에게 붙여넣어 보내세요.' : '자동 복사가 안 됐어요 — 선택된 링크를 길게 눌러 직접 복사해 주세요.';
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(copyLinkValue).then(function () {
          msg.hidden = false; msg.className = 'copy-msg'; msg.textContent = '복사했어요! 이제 친구에게 붙여넣어 보내세요.';
        }).catch(fallback);
        return;
      }
    } catch (e) {}
    fallback();
  }

  /* ---------- 스테이지 에디터 ---------- */
  function editorDraftPayload() {
    const blocks = (editorData.blocks || []).map(function (b) { return DATA.normalizeCustomBlock(b); }).filter(Boolean);
    const title = String(editorData.title || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, CUSTOM_CFG.maxTitle);
    return { title: title, design: editorData.design, bg: editorData.bg, heightM: Math.max(0, Math.floor(Number(editorData.heightM) || 0)), blocks: blocks };
  }
  function editorIsDirty() {
    if (!editorData) return false;
    return JSON.stringify(editorDraftPayload()) !== editorSavedJson;
  }
  function setEditorStatus(text, kind) {
    editorStatus = { text: text || '', kind: kind || '' };
    updateEditorChrome();
  }
  function updateEditorChrome() {
    const dirty = editorIsDirty();
    const state = $('editor-save-state');
    if (state) {
      state.className = 'editor-save-state ' + (dirty ? 'dirty' : 'saved');
      state.textContent = editorSaving ? '저장 중…' : (dirty ? '● 저장 안 됨' : '✓ 저장됨');
    }
    const stEl = $('editor-status');
    if (stEl) {
      stEl.className = 'editor-status' + (editorStatus.kind ? ' ' + editorStatus.kind : '');
      const statusText = editorStatus.text || (dirty ? '저장하지 않은 변경이 있어요 — 💾 저장을 눌러 주세요' : '');
      /* 문구에 https://... 공유 링크가 있으면 바로 옆에 「복사」 버튼을 붙인다 */
      const urlMatch = statusText.match(/https?:\/\/[^\s]+/);
      if (urlMatch) {
        stEl.textContent = '';
        stEl.appendChild(document.createTextNode(statusText + ' '));
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.id = 'btn-editor-copy-inline';
        copyBtn.className = 'btn small editor-inline-copy';
        copyBtn.textContent = '복사';
        copyBtn.title = '공유 링크 다시 복사';
        copyBtn.addEventListener('click', function (ev) {
          ev.preventDefault();
          copyShareLink(urlMatch[0], '자동 복사가 안 됐어요 — 아래 입력창의 링크를 직접 복사해 주세요.');
        });
        stEl.appendChild(copyBtn);
      } else {
        stEl.textContent = statusText;
      }
    }
    const slotLabel = $('editor-slot-label');
    if (slotLabel) {
      const badge = stageShareBadgeText(editorShareStatus);
      slotLabel.textContent = 'SLOT ' + editorSlot + (badge ? ' · ' + badge : '');
    }
    const sb = $('btn-editor-share'); if (sb) sb.disabled = editorSaving;
    const sv = $('btn-editor-save');
    if (sv) { sv.disabled = editorSaving; sv.textContent = editorSaving ? '저장 중…' : '💾 저장'; }
    const bk = $('btn-editor-back'); if (bk) bk.textContent = editorBackArmed ? '⚠ 확인 후 나가기' : '← 보관소';
  }
  function updateEditorCamUI() {
    const maxCam = CUSTOM_CFG.maxRows * CUSTOM_CFG.grid - 270 + 40;
    editorCam = Math.max(0, Math.min(maxCam, Math.round(Number(editorCam) || 0)));
    const sl = $('editor-scroll');
    if (sl) { sl.min = '0'; sl.max = String(maxCam); sl.value = String(editorCam); }
    const alt = $('editor-alt-label');
    if (alt) alt.textContent = '고도 ' + editorCam + ' ~ ' + (editorCam + 270) + 'px';
    const row = $('editor-row-label');
    if (row) row.textContent = '행 ' + (Math.floor(editorCam / CUSTOM_CFG.grid) + 1) + ' ~ ' + Math.floor((editorCam + 270) / CUSTOM_CFG.grid) + ' (최대 ' + CUSTOM_CFG.maxRows + '행)';
  }

  function setEditorTool(type) {
    if (type !== 'erase' && !CUSTOM_BLOCK_META[type]) return false;
    editorTool = type;
    renderEditorPalette();
    return true;
  }
  function setEditorDesign(id) {
    if (!editorData || DATA.CUSTOM_STAGE_DESIGN_IDS.indexOf(id) === -1) return false;
    editorData.design = id; editorBackArmed = false;
    renderEditorChips(); updateEditorChrome(); return true;
  }
  function setEditorBg(id) {
    if (!editorData || DATA.CUSTOM_STAGE_BG_IDS.indexOf(id) === -1) return false;
    editorData.bg = id; editorBackArmed = false;
    renderEditorChips(); updateEditorChrome(); return true;
  }
  function setEditorWidth(n) {
    editorWidth = Math.max(1, Math.min(CUSTOM_CFG.maxWidth, Math.floor(Number(n) || 2)));
    const el = $('editor-width'); if (el) el.value = String(editorWidth);
    renderEditorPalette();
    return editorWidth;
  }
  function setEditorSpan(n) {
    editorSpan = Math.max(1, Math.min(CUSTOM_CFG.maxSpan, Math.floor(Number(n) || 4)));
    const el = $('editor-span'); if (el) el.value = String(editorSpan);
    renderEditorPalette();
    return editorSpan;
  }
  function setEditorCam(v) {
    editorCam = v;
    updateEditorCamUI();
    drawEditor();
    return editorCam;
  }
  function setEditorNameValue(value) {
    if (!editorData) return;
    editorData.title = String(value === undefined || value === null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, CUSTOM_CFG.maxTitle);
    editorBackArmed = false;
    updateEditorChrome();
  }

  function renderEditorChips() {
    const dEl = $('editor-designs');
    if (dEl) {
      dEl.innerHTML = '';
      (DATA.CUSTOM_STAGE_CONFIG ? DATA.CUSTOM_STAGE_CONFIG.designs : []).forEach(function (d) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'editor-chip' + (editorData && editorData.design === d.id ? ' active' : '');
        b.setAttribute('data-design', d.id);
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', editorData && editorData.design === d.id ? 'true' : 'false');
        const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = d.colors.body;
        b.appendChild(sw); b.appendChild(document.createTextNode(d.name));
        b.addEventListener('click', function () { Audio.unlock(); Audio.play('click'); setEditorDesign(d.id); drawEditor(); });
        dEl.appendChild(b);
      });
    }
    const bEl = $('editor-bgs');
    if (bEl) {
      bEl.innerHTML = '';
      (DATA.CUSTOM_STAGE_CONFIG ? DATA.CUSTOM_STAGE_CONFIG.backgrounds : []).forEach(function (g) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'editor-chip' + (editorData && editorData.bg === g.id ? ' active' : '');
        b.setAttribute('data-bg', g.id);
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', editorData && editorData.bg === g.id ? 'true' : 'false');
        const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = (g.sky && g.sky[2]) || '#33569e';
        b.appendChild(sw); b.appendChild(document.createTextNode(g.name));
        b.addEventListener('click', function () { Audio.unlock(); Audio.play('click'); setEditorBg(g.id); drawEditor(); });
        bEl.appendChild(b);
      });
    }
  }

  function renderEditorPalette() {
    const pEl = $('editor-palette');
    if (!pEl) return;
    pEl.innerHTML = '';
    CUSTOM_CFG.blockTypes.forEach(function (bt) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'editor-chip' + (editorTool === bt.id ? ' active' : '');
      b.setAttribute('data-block-type', bt.id);
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', editorTool === bt.id ? 'true' : 'false');
      b.title = bt.desc;
      b.textContent = bt.icon + ' ' + bt.name;
      b.addEventListener('click', function () { Audio.unlock(); Audio.play('click'); setEditorTool(bt.id); });
      pEl.appendChild(b);
    });
    const e = document.createElement('button');
    e.type = 'button';
    e.className = 'editor-chip erase' + (editorTool === 'erase' ? ' active' : '');
    e.setAttribute('data-block-type', 'erase');
    e.setAttribute('role', 'radio');
    e.setAttribute('aria-checked', editorTool === 'erase' ? 'true' : 'false');
    e.title = '블록 지우기';
    e.textContent = '🧹 지우개';
    e.addEventListener('click', function () { Audio.unlock(); Audio.play('click'); setEditorTool('erase'); });
    pEl.appendChild(e);
    const hint = $('editor-hint');
    if (hint) {
      if (editorTool === 'erase') {
        hint.textContent = '🧹 지우개 모드 — 지우고 싶은 블록을 클릭하거나 드래그하세요 · 출발점은 지면 왼쪽 고정이에요';
      } else {
        const meta = CUSTOM_BLOCK_META[editorTool];
        const extra = (editorTool === 'moving' || editorTool === 'elevator') ? (' · 이동 거리 ' + editorSpan + '칸') : '';
        hint.textContent = (meta ? (meta.icon + ' ' + meta.name + ' — ' + meta.desc) : '') + extra + ' · 캔버스를 클릭·드래그해 설치 (가로 ' + editorWidth + '칸) · 출발점은 지면 왼쪽 고정이에요';
      }
    }
  }

  function openEditor(slot, rec) {
    if (!account) { showToast('계정 연동이 필요해요.', 'warn'); return false; }
    const norm = normalizeStageRecord(Object.assign({}, rec || {}, { slot: slot }));
    if (!norm) return false;
    editorSlot = slot;
    editorData = { title: norm.title, design: norm.design, bg: norm.bg, heightM: norm.heightM, blocks: norm.blocks.map(function (b) { return Object.assign({}, b); }) };
    editorSavedJson = JSON.stringify(editorDraftPayload());
    editorTool = 'solid'; editorWidth = CUSTOM_CFG.defaultWidth || 2; editorSpan = CUSTOM_CFG.defaultSpan || 4;
    editorCam = 0; editorPainting = false; editorLastCell = ''; editorHover = null; editorBackArmed = false;
    editorStatus = { text: '', kind: '' };
    editorShareStatus = norm.shareStatus || 'none';
    $('editor-name').value = editorData.title;
    $('editor-width').value = String(editorWidth);
    $('editor-span').value = String(editorSpan);
    $('editor-slot-label').textContent = 'SLOT ' + slot;
    renderEditorChips();
    renderEditorPalette();
    updateEditorChrome();
    updateEditorCamUI();
    showScreen('s-editor');
    drawEditor();
    return true;
  }

  function placeEditorBlock(col, row, type) {
    if (!editorData) return false;
    const meta = CUSTOM_BLOCK_META[type || editorTool];
    if (!meta) return false;
    row = Math.floor(Number(row)); col = Math.floor(Number(col));
    if (!(row >= 1 && row <= CUSTOM_CFG.maxRows)) return false;
    if (!(col >= 0 && col < CUSTOM_CFG.cols)) return false;
    let w = Math.max(1, Math.min(CUSTOM_CFG.maxWidth, meta.wide ? editorWidth : 1));
    if (col + w > CUSTOM_CFG.cols) col = CUSTOM_CFG.cols - w;
    if (col < 0) return false;
    const block = { type: meta.id, x: col, y: row, w: w };
    if (meta.id === 'moving') {
      const room = CUSTOM_CFG.cols - col;
      if (room < 2) { setEditorStatus('이동 발판은 오른쪽 벽에서 한 칸 이상 띄워 놓아 주세요.', 'warn'); return false; }
      if (w > room - 1) w = room - 1;
      block.w = w;
      block.span = Math.max(1, Math.min(editorSpan, CUSTOM_CFG.maxSpan, room - w));
    } else if (meta.id === 'elevator') {
      if (row >= CUSTOM_CFG.maxRows) { setEditorStatus('수직 이동 발판은 맨 위 행에 놓을 수 없어요.', 'warn'); return false; }
      block.span = Math.max(1, Math.min(editorSpan, CUSTOM_CFG.maxSpan, CUSTOM_CFG.maxRows - row));
    }
    let next = editorData.blocks.filter(function (b) {
      if (meta.id === 'goal' && b.type === 'goal') return false;   /* 정상 깃발은 1개만 */
      if (b.y !== row) return true;
      return !(b.x < col + w && b.x + b.w > col);
    });
    if (next.length >= CUSTOM_CFG.maxBlocks) {
      setEditorStatus('블록은 최대 ' + CUSTOM_CFG.maxBlocks + '개까지 놓을 수 있어요.', 'warn');
      return false;
    }
    next.push(block);
    editorData.blocks = next;
    editorBackArmed = false;
    editorStatus = { text: '', kind: '' };
    updateEditorChrome();
    return true;
  }

  function eraseEditorBlock(col, row) {
    if (!editorData) return false;
    col = Math.floor(Number(col)); row = Math.floor(Number(row));
    const before = editorData.blocks.length;
    editorData.blocks = editorData.blocks.filter(function (b) { return !(b.y === row && col >= b.x && col < b.x + b.w); });
    if (editorData.blocks.length === before) return false;
    editorBackArmed = false;
    editorStatus = { text: '', kind: '' };
    updateEditorChrome();
    return true;
  }

  function editorCellFromEvent(e) {
    const cv = $('editor-canvas');
    if (!cv) return null;
    const rect = cv.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const lx = (e.clientX - rect.left) / rect.width * 480;
    const ly = (e.clientY - rect.top) / rect.height * 270;
    if (lx < 0 || lx >= 480 || ly < 0 || ly >= 270) return null;
    const alt = editorCam + (270 - ly);
    return {
      col: Math.max(0, Math.min(CUSTOM_CFG.cols - 1, Math.floor(lx / CUSTOM_CFG.grid))),
      row: Math.floor(alt / CUSTOM_CFG.grid)
    };
  }

  function editorApplyAt(cell) {
    if (!cell || !editorData) return false;
    const key = cell.col + ',' + cell.row;
    if (key === editorLastCell) return false;
    editorLastCell = key;
    if (editorTool === 'erase') return eraseEditorBlock(cell.col, cell.row);
    return placeEditorBlock(cell.col, cell.row, editorTool);
  }

  function drawEditorBlock(ctx, b, i, px, py, pw, sy, t) {
    const G = CUSTOM_CFG.grid;
    if (b.type === 'spike') {
      TArt.drawSpike(ctx, px + 2, sy, Math.max(4, pw - 4), t, i);
      return;
    }
    const kind = (b.type === 'solid' || b.type === 'moving' || b.type === 'elevator' || b.type === 'checkpoint') ? 'custom' : (b.type === 'goal' ? 'summit' : b.type);
    let move = null;
    if (b.type === 'moving') move = { toX: (b.x + (b.span || 4)) * G, toY: py, speed: CUSTOM_CFG.moverSpeed, phase: 0, dwell: CUSTOM_CFG.moverDwell };
    else if (b.type === 'elevator') move = { toX: px, toY: (b.y + (b.span || 4)) * G, speed: CUSTOM_CFG.moverSpeed, phase: 0, dwell: CUSTOM_CFG.moverDwell };
    TArt.drawPlatform(ctx, { id: i + 1, kind: kind, x: px, y: py, baseX: px, baseY: py, w: pw, design: editorData.design, move: move, shakeT: 0, bounceAnim: 0 }, px, sy, t);
    if (b.type === 'checkpoint') TArt.drawCheckpoint(ctx, Math.round(px + pw / 2), sy, false, t, false);
    if (b.type === 'goal') TArt.drawGoal(ctx, Math.round(px + pw / 2), sy, false, t);
    if (move) {
      const SY2 = function (alt) { return 270 - (alt - editorCam); };
      ctx.strokeStyle = 'rgba(255, 226, 120, 0.6)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px + pw / 2, sy);
      ctx.lineTo(move.toX + pw / 2, SY2(move.toY));
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawEditor() {
    if (!editorData) return;
    const cv = $('editor-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const t = performance.now() / 1000;
    const G = CUSTOM_CFG.grid;
    const cam = editorCam;
    const SY = function (alt) { return 270 - (alt - cam); };
    TArt.drawBackdrop(ctx, { custom: true, customBg: editorData.bg, customDesign: editorData.design, heightPx: CUSTOM_CFG.maxRows * G }, cam, t);
    const dm = DATA.customDesignMeta(editorData.design);
    const gy = SY(0);
    if (gy < 270) {
      TArt.rect(ctx, 0, gy, 480, 270 - gy + 4, dm.colors.dark);
      TArt.rect(ctx, 0, gy, 480, 4, dm.colors.top);
      TArt.rect(ctx, 0, gy + 4, 480, 2, dm.colors.body);
    }
    /* 격자 */
    ctx.lineWidth = 1;
    for (let c = 0; c <= CUSTOM_CFG.cols; c++) {
      const x = Math.round(c * G) + 0.5;
      ctx.strokeStyle = (c % 4 === 0) ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.08)';
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 270); ctx.stroke();
    }
    const firstRow = Math.max(0, Math.floor(cam / G));
    const lastRow = Math.min(CUSTOM_CFG.maxRows, Math.ceil((cam + 270) / G));
    for (let r = firstRow; r <= lastRow; r++) {
      const y = Math.round(SY(r * G)) + 0.5;
      ctx.strokeStyle = (r % 5 === 0) ? 'rgba(255,226,120,0.28)' : 'rgba(255,255,255,0.09)';
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(480, y); ctx.stroke();
    }
    /* 출발점 (지면 고정) */
    const sx = CUSTOM_CFG.startX;
    if (gy > -24 && gy < 300) {
      TArt.rect(ctx, sx - 1, gy - 16, 2, 16, '#ffd23e');
      TArt.rect(ctx, sx + 1, gy - 16, 9, 5, '#ffd23e');
      TArt.rect(ctx, sx - 12, gy - 25, 26, 10, 'rgba(5,9,32,0.78)');
      ctx.fillStyle = '#ffe9a6';
      ctx.font = 'bold 7px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('출발', sx + 1, gy - 17);
    }
    /* 블록 */
    editorData.blocks.forEach(function (b, i) {
      const px = b.x * G, py = b.y * G, pw = b.w * G;
      const sy = SY(py);
      if (sy < -20 || sy > 290) return;
      drawEditorBlock(ctx, b, i, px, py, pw, sy, t);
    });
    /* 커서 미리보기 */
    if (editorHover && editorHover.row >= 1 && editorHover.row <= CUSTOM_CFG.maxRows) {
      const w = editorTool === 'erase' ? 1 : Math.max(1, Math.min(CUSTOM_CFG.maxWidth, editorWidth));
      let col = Math.min(editorHover.col, CUSTOM_CFG.cols - w);
      const hx = col * G, hy = SY(editorHover.row * G);
      ctx.strokeStyle = editorTool === 'erase' ? 'rgba(255,120,100,0.95)' : 'rgba(255,226,120,0.95)';
      ctx.lineWidth = 2;
      ctx.strokeRect(hx + 1, hy + 1, w * G - 2, G - 2);
      ctx.lineWidth = 1;
    }
  }

  function saveEditor() {
    if (editorSaving) return Promise.resolve(false);
    if (!account) { setEditorStatus('계정 연동이 필요해요.', 'warn'); return Promise.resolve(false); }
    if (!editorData) return Promise.resolve(false);
    const payload = editorDraftPayload();
    if (!payload.title) { setEditorStatus('스테이지 타워 이름을 1~24자로 입력해 주세요.', 'warn'); try { $('editor-name').focus(); } catch (e) {} return Promise.resolve(false); }
    if (payload.blocks.length > CUSTOM_CFG.maxBlocks) { setEditorStatus('블록은 최대 ' + CUSTOM_CFG.maxBlocks + '개까지 저장할 수 있어요.', 'warn'); return Promise.resolve(false); }
    editorSaving = true;
    editorStatus = { text: '서버에 저장하는 중…', kind: '' };
    updateEditorChrome();
    return putMyStage(editorSlot, payload).then(function (out) {
      editorSaving = false;
      if (out.ok) {
        const rec = normalizeStageRecord(out.stage);
        if (rec) {
          upsertVaultStage(rec);
          editorData = { title: rec.title, design: rec.design, bg: rec.bg, heightM: rec.heightM, blocks: rec.blocks.map(function (b) { return Object.assign({}, b); }) };
          $('editor-name').value = editorData.title;
          editorSavedJson = JSON.stringify(editorDraftPayload());
          editorStatus = { text: '✓ 서버에 저장했어요 · SLOT ' + editorSlot + ' · ' + fmtSyncTime(rec.updatedAt), kind: 'ok' };
        }
        updateEditorChrome();
        drawEditor();
        return true;
      }
      editorStatus = { text: '저장 실패 — ' + stageErrorText(out.error), kind: 'warn' };
      updateEditorChrome();
      return false;
    });
  }

  function shareEditor() {
    if (!account) { setEditorStatus('공유하려면 계정 연동이 필요해요.', 'warn'); return Promise.resolve(false); }
    const doCopy = function () {
      const link = buildShareLink(account.username, editorSlot);
      editorStatus = { text: '🔗 공유 링크: ' + link, kind: 'ok' };
      updateEditorChrome();
      return copyShareLink(link, '자동 복사가 안 됐어요 — 아래 입력창의 링크를 직접 복사해 주세요.').then(function (copied) {
        const baseText = copied ? ('🔗 공유 링크: ' + link) : ('🔗 공유 링크를 준비했어요 — 복사 창에서 링크를 복사해 주세요. ' + link);
        if (!copied) setEditorStatus(baseText, 'ok');
        /* 개인 공유 링크는 그대로 즉시 동작 + 미니 스테이지 등록 신청(관리자 승인 대기) */
        return requestStageShare(editorSlot).then(function (res) {
          applyShareStatusToVault(editorSlot, res);
          if (res.ok) {
            editorShareStatus = res.shareStatus || 'pending';
            const badge = stageShareBadgeText(editorShareStatus);
            setEditorStatus(baseText + ' · ' + badge + ' (관리자 승인 후 피드 공개 · 승인 전에도 링크로 바로 플레이 가능)', 'ok');
          } else if (res.error !== 'no-server' && res.error !== 'no-session') {
            setEditorStatus(baseText + ' · 미니 스테이지 신청 실패: ' + stageErrorText(res.error), 'warn');
          } else {
            setEditorStatus(baseText, 'ok');
          }
          updateEditorChrome();
          return true;
        });
      });
    };
    if (!editorIsDirty() && editorSavedJson) return doCopy();
    editorStatus = { text: '공유하기 전에 최신 내용을 서버에 저장하는 중…', kind: '' };
    updateEditorChrome();
    return saveEditor().then(function (ok) {
      if (!ok) { setEditorStatus('공유하려면 먼저 저장해야 해요 — 저장에 실패해 링크를 복사하지 않았습니다.', 'warn'); return false; }
      return doCopy();
    });
  }

  function editorTestPlay() {
    if (!editorData) return false;
    const payload = editorDraftPayload();
    const stage = DATA.buildCustomStageData(Object.assign({}, payload, {
      username: account ? account.username : '', author: account ? (account.displayName || account.username) : '',
      slot: editorSlot, title: payload.title || '나의 스테이지'
    }));
    return startCustomPlay(stage, { type: 'editor-test', slot: editorSlot });
  }

  function returnToEditorFromTest() {
    clearGameOverlays();
    if (editorData) { showScreen('s-editor'); drawEditor(); }
    else openVault();
  }

  function editorBack() {
    if (editorIsDirty() && !editorBackArmed) {
      editorBackArmed = true;
      setEditorStatus('저장하지 않은 변경이 있어요 — 저장하려면 💾 저장, 그냥 나가려면 ← 보관소를 한 번 더 눌러 주세요.', 'warn');
      return false;
    }
    editorBackArmed = false;
    openVault();
    return true;
  }

  /* ---------- 커스텀 / 공유 스테이지 플레이 ---------- */
  function startCustomPlay(stage, source) {
    if (!stage) return false;
    currentCustomStage = stage;
    currentCustomSource = source || { type: 'vault' };
    currentStageIdx = -1;
    resultShown = false;
    for (const k in hudCache) delete hudCache[k];
    $('paused').hidden = true;
    $('result').hidden = true;
    $('tip').hidden = true;
    $('toast').className = 'toast';
    $('btn-quit').textContent = (source && source.type === 'shared') ? '타워 선택' : (source && source.type === 'editor-test' ? '에디터' : '보관소');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    Game.setModes(activeModes());
    showScreen('s-game');
    return Game.startCustomStage(stage);
  }

  /* 현재 스테이지를 처음부터 즉시 다시 시작 — R 키 · 다시 시작/다시 도전 버튼 공용 경로 */
  function restartCurrentStage() {
    if (currentCustomStage) {
      resultShown = false;
      for (const k in hudCache) delete hudCache[k];
      $('paused').hidden = true;
      $('result').hidden = true;
      $('tip').hidden = true;
      $('toast').className = 'toast';
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      Game.setModes(activeModes());
      showScreen('s-game');
      return Game.startCustomStage(currentCustomStage);
    }
    if (currentStageIdx >= 0 && currentStageIdx < STAGES.length) {
      startStage(currentStageIdx);
      return true;
    }
    return false;
  }

  /* ---------- 공유 링크 진입 (#/<username>/<slot> 또는 ?stage=<username>/<slot>) ---------- */
  function parseSharedRoute() {
    const hash = String(window.location.hash || '');
    let m = hash.match(/^#\/([^/?#]+)\/([^/?#]+)\/?$/);
    let username = '', slot = '';
    if (m) { try { username = decodeURIComponent(m[1]); } catch (e) { username = m[1]; } slot = m[2]; }
    else {
      try {
        const q = new URLSearchParams(window.location.search || '');
        const raw = q.get('stage');
        if (raw) {
          const parts = String(raw).split('/');
          if (parts.length === 2) { try { username = decodeURIComponent(parts[0]); } catch (e) { username = parts[0]; } slot = parts[1]; }
        }
      } catch (e) {}
    }
    username = String(username || '').trim().toLowerCase();
    slot = String(slot || '').trim();
    if (!/^[a-z0-9_]{3,20}$/.test(username)) return null;
    if (!/^[1-3]$/.test(slot)) return null;
    return { username: username, slot: parseInt(slot, 10) };
  }

  function clearSharedHash() {
    try {
      const base = window.location.href.split('#')[0].split('?')[0];
      if (window.location.hash) history.replaceState(null, '', base);
    } catch (e) {}
    sharedRoute = null;
  }

  let sharedErrorTimer = 0;

  function renderSharedScreen() {
    const raw = sharedStageRaw;
    const route = sharedRoute;
    $('shared-title').textContent = sharedLoading ? '공유 스테이지를 불러오는 중…' : (raw ? raw.title : '공유 스테이지');
    $('shared-author').textContent = raw
      ? ((raw.displayName || raw.username || '') + ' (@' + (raw.username || '') + ') · SLOT ' + raw.slot)
      : (route ? ('@' + route.username + ' · SLOT ' + route.slot) : '—');
    const chips = $('shared-chips');
    if (chips) {
      if (raw) {
        const dMeta = DATA.customDesignMeta(raw.design), bMeta = DATA.customBgMeta(raw.bg);
        chips.innerHTML = '<span class="chip">🏰 ' + dMeta.name + '</span><span class="chip">🌌 ' + bMeta.name + '</span>'
          + '<span class="chip">🧱 블록 ' + (Array.isArray(raw.blocks) ? raw.blocks.length : 0) + '개</span>'
          + '<span class="chip">📏 ' + (raw.heightM || Math.round((raw.blocks || []).reduce(function (mx, b) { return Math.max(mx, (b.y || 0) * CUSTOM_CFG.grid); }, 20) / 2)) + 'm</span>'
          + '<span class="chip">🔓 로그인 없이 플레이 가능</span>';
      } else chips.innerHTML = '';
    }
    $('shared-desc').textContent = raw
      ? '친구가 만든 나만의 스테이지예요! 블록을 밟고 정상 깃발까지 올라가 보세요. 커스텀 스테이지는 공식 타워의 진행도 · 코인 보상과 따로 기록됩니다.'
      : (sharedLoading ? '서버에서 스테이지 정보를 가져오는 중이에요…' : '공유 스테이지를 불러오지 못했어요.');
    const msgEl = $('shared-msg');
    if (msgEl) {
      if (sharedMsg) { msgEl.hidden = false; msgEl.textContent = sharedMsg; }
      else { msgEl.hidden = true; msgEl.textContent = ''; }
    }
    const playBtn = $('btn-shared-play');
    if (playBtn) { playBtn.disabled = !raw || sharedLoading; playBtn.hidden = !raw; }
    const cv = $('shared-thumb');
    if (cv && raw) TArt.drawCustomThumb(cv, raw, performance.now() / 1000);
  }

  function openSharedStage(route) {
    sharedRoute = route || parseSharedRoute();
    if (!sharedRoute) return Promise.resolve(false);
    sharedStageRaw = null;
    sharedMsg = '';
    sharedLoading = true;
    clearTimeout(sharedErrorTimer);
    renderSharedScreen();
    showScreen('s-shared');
    const apiBase = stageApiBase();
    if (!apiBase) {
      sharedLoading = false;
      sharedMsg = '공유 스테이지를 불러올 서버 주소가 설정되지 않았습니다. 메인 화면으로 돌아갑니다.';
      renderSharedScreen();
      return Promise.resolve(false);
    }
    const myRoute = sharedRoute;
    const url = apiBase + '/stages/public/' + encodeURIComponent(myRoute.username) + '/' + myRoute.slot;
    return fetch(url, { method: 'GET' })
      .then(function (res) { return res.json().catch(function () { return null; }).then(function (data) { return { res: res, data: data }; }); })
      .then(function (out) {
        if (sharedRoute !== myRoute) return false;
        sharedLoading = false;
        if (out.res.ok && out.data && out.data.ok === true && out.data.stage) {
          sharedStageRaw = out.data.stage;
          sharedMsg = '';
          renderSharedScreen();
          return true;
        }
        if (out.res.status === 404) {
          sharedStageRaw = null;
          sharedMsg = '존재하지 않거나 삭제된 스테이지예요. 잠시 후 메인 화면으로 돌아갑니다.';
          renderSharedScreen();
          sharedErrorTimer = setTimeout(function () {
            if (screen === 's-shared' && sharedRoute === myRoute) { clearSharedHash(); showScreen('s-title'); }
          }, 2200);
          return false;
        }
        sharedMsg = (out.data && out.data.error) ? String(out.data.error) : ('공유 스테이지를 불러오지 못했어요. (HTTP ' + out.res.status + ')');
        renderSharedScreen();
        return false;
      })
      .catch(function () {
        if (sharedRoute !== myRoute) return false;
        sharedLoading = false;
        sharedMsg = '서버에 연결할 수 없어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
        renderSharedScreen();
        return false;
      });
  }

  function playSharedStage() {
    if (!sharedStageRaw) return false;
    const raw = sharedStageRaw;
    const stage = DATA.buildCustomStageData(Object.assign({}, raw, { username: raw.username, author: raw.displayName || raw.username }));
    return startCustomPlay(stage, { type: 'shared', username: raw.username, slot: raw.slot });
  }

  /* =========================================================
     알림통 — 쪽지함 · 업데이트 공지 · 미니 스테이지 피드
     ========================================================= */
  function defaultInboxState() { return { seenNoticeId: 0, seenLocalVersion: '', seenMiniStageAt: '', auto: false }; }
  function loadInboxState() {
    try {
      const raw = localStorage.getItem(INBOX_STATE_KEY);
      if (!raw) return defaultInboxState();
      const p = JSON.parse(raw);
      const s = defaultInboxState();
      if (p && typeof p === 'object') {
        s.seenNoticeId = Math.max(0, parseInt(p.seenNoticeId, 10) || 0);
        s.seenLocalVersion = (typeof p.seenLocalVersion === 'string') ? p.seenLocalVersion : '';
        s.seenMiniStageAt = (typeof p.seenMiniStageAt === 'string') ? p.seenMiniStageAt : '';
        s.auto = p.auto === true;
      }
      return s;
    } catch (e) { return defaultInboxState(); }
  }
  function persistInboxState() {
    try { localStorage.setItem(INBOX_STATE_KEY, JSON.stringify(inboxState)); } catch (e) { /* storage unavailable */ }
  }
  function cmpVersion(a, b) {
    const pa = String(a || '').replace(/^v/i, '').split('.').map(function (n) { return parseInt(n, 10) || 0; });
    const pb = String(b || '').replace(/^v/i, '').split('.').map(function (n) { return parseInt(n, 10) || 0; });
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d > 0 ? 1 : -1;
    }
    return 0;
  }
  function latestLocalNotice() {
    let best = null;
    UPDATE_NOTICES.forEach(function (n) { if (!best || cmpVersion(n.version, best.version) > 0) best = n; });
    return best;
  }
  function stageShareBadgeText(status) {
    if (status === 'pending') return '⏳ 승인 대기';
    if (status === 'approved') return '✓ 피드 공개 중';
    if (status === 'rejected') return '✕ 반려됨';
    return '';
  }
  function inboxErrorText(out) {
    if (!out) return '알 수 없는 오류';
    if (out.error === 'no-server') return '서버 주소가 설정되지 않았어요.';
    if (out.error === 'network') return '서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.';
    return String(out.error || '알 수 없는 오류');
  }

  /* 알림통 API 헬퍼 — 로그인 시 Bearer 토큰을 함께 보낸다 (auth:false 는 공개 경로) */
  function inboxRequest(path, opts) {
    opts = opts || {};
    const apiBase = accountApiBase();
    if (!apiBase) return Promise.resolve({ ok: false, status: 0, error: 'no-server' });
    const headers = {};
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.auth !== false && account && account.token) headers['Authorization'] = 'Bearer ' + account.token;
    return fetch(apiBase + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) { return { res: res, data: data }; });
    }).then(function (out) {
      if (out.res.ok && out.data && out.data.ok === true) return { ok: true, status: out.res.status, data: out.data };
      return { ok: false, status: out.res.status, data: out.data, error: (out.data && out.data.error) ? String(out.data.error) : ('HTTP ' + out.res.status) };
    }).catch(function () { return { ok: false, status: 0, error: 'network' }; });
  }

  /* ---------- 알림 종 상태 (기본 ↔ 울림) ---------- */
  function computeInboxAlert() {
    const s = inboxSummary;
    if (s && s.loggedIn && (s.unreadMessages || 0) > 0) return true;
    if (s && (Number(s.latestNoticeId) || 0) > (inboxState.seenNoticeId || 0)) return true;
    const localLatest = latestLocalNotice();
    if (localLatest && cmpVersion(localLatest.version, inboxState.seenLocalVersion) > 0) return true;
    if (s && s.latestMiniStageAt && String(s.latestMiniStageAt) > String(inboxState.seenMiniStageAt || '')) return true;
    return false;
  }
  function updateInboxBell() {
    inboxAlert = computeInboxAlert();
    ['btn-inbox-title', 'btn-inbox-select'].forEach(function (id) {
      const el = $(id);
      if (!el) return;
      el.classList.toggle('has-alert', inboxAlert);
      el.setAttribute('data-alert', inboxAlert ? '1' : '0');
      el.setAttribute('aria-label', inboxAlert ? '알림통 — 새 알림이 있어요' : '알림통 열기');
    });
    updateUnreadBadges();
  }
  function updateUnreadBadges() {
    const unread = (inboxSummary && inboxSummary.loggedIn) ? (inboxSummary.unreadMessages || 0) : 0;
    ['tab-inbox-unread', 'inbox-unread-badge'].forEach(function (id) {
      const el = $(id);
      if (!el) return;
      if (unread > 0) { el.hidden = false; el.textContent = unread > 99 ? '99+' : String(unread); }
      else { el.hidden = true; el.textContent = '0'; }
    });
  }

  /* ---------- 새 쪽지 상단 알림 박스 (정확히 1.5초) ---------- */
  function showMsgToast(msg) {
    const el = $('msg-toast');
    if (!el || !msg) return;
    const who = msg.senderDisplay || msg.senderUsername || '누군가';
    let body = String(msg.body || '').replace(/\s+/g, ' ').trim();
    const max = INBOX.toastBodyMax || 48;
    if (body.length > max) body = body.slice(0, Math.max(1, max - 1)) + '…';
    el.textContent = who + ': ' + body;
    el.setAttribute('data-msg-id', String(msg.id || ''));
    el.hidden = false;
    clearTimeout(msgToastTimer);
    msgToastTimer = setTimeout(function () { msgToastTimer = 0; el.hidden = true; }, INBOX.toastMs || 1500);
  }
  function hideMsgToast() {
    clearTimeout(msgToastTimer); msgToastTimer = 0;
    const el = $('msg-toast'); if (el) el.hidden = true;
  }

  /* ---------- 알림 요약 (12초 폴링) ---------- */
  function fetchInboxSummary(opts) {
    opts = opts || {};
    return inboxRequest('/notifications/summary', { auth: !!account }).then(function (out) {
      if (!out.ok) return out;
      const s = out.data || {};
      inboxSummary = s;
      const latestId = Number(s.latestMessageId || 0);
      if (inboxBaselineMsgId === null) {
        inboxBaselineMsgId = latestId;             /* 첫 로드: 기존 쪽지는 기준 ID만 저장 (토스트 없음) */
      } else if (latestId > inboxBaselineMsgId) {
        inboxBaselineMsgId = latestId;
        if (s.latestMessage && !(account && s.latestMessage.senderUsername === account.username)) showMsgToast(s.latestMessage);
        if (inboxOpen && inboxView === 'list' && inboxTab === 'messages' && mailTab === 'received' && account) loadInboxMessages(true);
      } else if (latestId < inboxBaselineMsgId) {
        inboxBaselineMsgId = latestId;
      }
      refreshInboxSeenForOpenView();
      updateInboxBell();
      return out;
    });
  }
  function refreshInboxSeenForOpenView() {
    if (!inboxOpen || inboxView !== 'list') return;
    if (inboxTab === 'messages') { if (inboxNoticesLoadedForOpen) markNoticesSeen(); }
    else if (inboxTab === 'ministages') markMiniSeen();
  }
  function markNoticesSeen() {
    let changed = false;
    let maxServer = Number((inboxSummary && inboxSummary.latestNoticeId) || 0);
    inboxNoticesServer.forEach(function (n) { maxServer = Math.max(maxServer, Number(n.id) || 0); });
    if (maxServer > (inboxState.seenNoticeId || 0)) { inboxState.seenNoticeId = maxServer; changed = true; }
    const localLatest = latestLocalNotice();
    if (localLatest && cmpVersion(localLatest.version, inboxState.seenLocalVersion) > 0) { inboxState.seenLocalVersion = localLatest.version; changed = true; }
    if (changed) { persistInboxState(); updateInboxBell(); }
  }
  function markMiniSeen() {
    let latest = String((inboxSummary && inboxSummary.latestMiniStageAt) || '');
    inboxMiniStages.forEach(function (st) { const t = String(st.approvedAt || ''); if (t > latest) latest = t; });
    if (latest && latest > String(inboxState.seenMiniStageAt || '')) {
      inboxState.seenMiniStageAt = latest; persistInboxState(); updateInboxBell();
    }
  }
  function inboxPollEligible() {
    if (document.hidden) return false;
    if (!accountApiBase()) return false;
    /* 비로그인 첫 방문은 서버에 자동 요청을 보내지 않는다 (오프라인/로컬 전용 보장).
       알림통을 한 번 열어 본 기기(auto)나 로그인한 계정만 12초마다 새 소식을 확인한다. */
    return !!account || inboxState.auto === true;
  }
  function pollInbox() {
    if (!inboxPollEligible() || inboxPollInFlight) return Promise.resolve(false);
    inboxPollInFlight = true;
    return fetchInboxSummary().then(function (out) {
      inboxPollInFlight = false;
      return !!(out && out.ok);
    });
  }
  function startInboxPolling() {
    if (inboxPollTimer) return;
    inboxPollTimer = setInterval(function () { pollInbox(); }, INBOX.pollIntervalMs || 12000);
  }

  /* ---------- 알림통 열기 / 닫기 / 탭 ---------- */
  function openInbox(tab) {
    if (resultShown && screen === 's-game') return false;
    const wantTab = (tab === 'ministages') ? 'ministages' : 'messages';
    if (!inboxOpen) {
      inboxOpen = true;
      if (screen === 's-game' && Game.isActive() && !Game.isPaused() && !Game.isOver() && !Game.isCleared() && !resultShown) {
        inboxAutoPaused = true;
        Game.releaseAll();
        Game.setPaused(true);
      }
      Audio.play('click');
    }
    if (!inboxState.auto) { inboxState.auto = true; persistInboxState(); }
    hideMsgToast();
    inboxView = 'list';
    inboxTab = wantTab;
    mailTab = 'received';
    inboxMsg = { text: '', kind: '' };
    $('inbox-modal').hidden = false;
    inboxNoticesLoadedForOpen = false;
    renderInboxChrome();
    renderInboxMsg();
    loadInboxNotices();
    fetchInboxSummary();
    if (account) loadInboxMessages(); else { inboxMessages = { received: [], sent: [] }; renderInboxMessagesPane(); }
    if (wantTab === 'ministages') loadMiniStages();
    return true;
  }
  function closeInbox() {
    if (!inboxOpen) return;
    if ($('account') && !$('account').hidden) closeAccount();
    closeReportMenu();
    closeReportModal();
    inboxOpen = false;
    inboxView = 'list';
    inboxMsg = { text: '', kind: '' };
    $('inbox-modal').hidden = true;
    if (inboxAutoPaused) {
      inboxAutoPaused = false;
      if (screen === 's-game' && Game.isActive() && Game.isPaused() && $('paused').hidden) Game.setPaused(false);
    }
    Audio.play('click');
  }
  function setInboxTab(tab) {
    if (!inboxOpen) return false;
    inboxView = 'list';
    inboxTab = (tab === 'ministages') ? 'ministages' : 'messages';
    inboxMsg = { text: '', kind: '' };
    renderInboxChrome();
    renderInboxMsg();
    if (inboxTab === 'ministages') loadMiniStages();
    else {
      inboxNoticesLoadedForOpen = false;
      loadInboxNotices();
      if (account) loadInboxMessages(true); else renderInboxMessagesPane();
    }
    Audio.play('click');
    return true;
  }
  function setMailTab(tab) {
    mailTab = (tab === 'sent') ? 'sent' : 'received';
    renderInboxMessagesPane();
    if (mailTab === 'received' && account) markReceivedRead();
    Audio.play('click');
  }
  function renderInboxChrome() {
    const showMessages = inboxView === 'list' && inboxTab === 'messages';
    const showMini = inboxView === 'list' && inboxTab === 'ministages';
    const showCompose = inboxView === 'compose';
    [['tab-inbox-messages', showMessages], ['tab-inbox-ministages', showMini]].forEach(function (pair) {
      const el = $(pair[0]);
      if (!el) return;
      el.classList.toggle('active', pair[1]);
      el.setAttribute('aria-selected', pair[1] ? 'true' : 'false');
    });
    if ($('pane-inbox-messages')) $('pane-inbox-messages').hidden = !showMessages;
    if ($('pane-inbox-ministages')) $('pane-inbox-ministages').hidden = !showMini;
    if ($('pane-inbox-compose')) $('pane-inbox-compose').hidden = !showCompose;
    if ($('btn-inbox-compose')) $('btn-inbox-compose').hidden = showCompose;
    renderInboxMessagesPane();
    if (showCompose) renderComposeView();
    updateWalletUI(false);
  }
  function renderInboxMsg() {
    const el = $('inbox-msg');
    if (!el) return;
    if (inboxMsg.text) { el.hidden = false; el.className = 'inbox-msg' + (inboxMsg.kind ? ' ' + inboxMsg.kind : ''); el.textContent = inboxMsg.text; }
    else { el.hidden = true; el.textContent = ''; el.className = 'inbox-msg'; }
  }

  /* ---------- 업데이트 공지 ---------- */
  function fmtNoticeDate(raw) {
    const s = String(raw || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const d = new Date(s);
    if (isNaN(d.getTime())) return s;
    const p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function mergeNotices(serverList) {
    const merged = [];
    const seenVersions = {};
    (serverList || []).forEach(function (n) {
      if (n.version) seenVersions[String(n.version)] = true;
      merged.push({ key: 'server-' + n.id + (n.version ? '-' + n.version : ''), serverId: Number(n.id) || 0,
        version: String(n.version || ''), title: n.title || '', body: n.body || '', date: n.createdAt || '', source: 'server' });
    });
    UPDATE_NOTICES.forEach(function (n) {
      if (n.version && seenVersions[String(n.version)]) return;   /* version 기준 중복 제거 (서버 공지 우선) */
      merged.push({ key: 'local-' + n.version, serverId: 0, version: String(n.version || ''),
        title: n.title || '', body: n.body || '', date: n.date || '', source: 'local' });
    });
    merged.sort(function (a, b) {
      if (a.version && b.version) {
        const c = cmpVersion(b.version, a.version);
        if (c !== 0) return c;
      }
      if (a.date && b.date && a.date !== b.date) return a.date < b.date ? 1 : -1;
      return (b.serverId || 0) - (a.serverId || 0);
    });
    return merged;
  }
  function loadInboxNotices() {
    return inboxRequest('/notices', { auth: false }).then(function (out) {
      inboxNoticesServer = (out.ok && Array.isArray(out.data.notices)) ? out.data.notices : [];
      inboxNotices = mergeNotices(inboxNoticesServer);
      inboxNoticeNewKeys = {};
      inboxNotices.forEach(function (n) {
        const isNew = n.serverId > 0 ? n.serverId > (inboxState.seenNoticeId || 0) : cmpVersion(n.version, inboxState.seenLocalVersion) > 0;
        if (isNew) inboxNoticeNewKeys[n.key] = true;
      });
      renderNotices();
      inboxNoticesLoadedForOpen = true;
      if (out.ok) {
        let maxServer = inboxNoticesServer.reduce(function (m, x) { return Math.max(m, Number(x.id) || 0); }, 0);
        if (inboxSummary) inboxSummary.latestNoticeId = Math.max(Number(inboxSummary.latestNoticeId || 0), maxServer);
      }
      refreshInboxSeenForOpenView();
      updateInboxBell();
      return out.ok;
    });
  }
  function renderNotices() {
    const list = $('inbox-notice-list');
    if (!list) return;
    list.textContent = '';
    if ($('inbox-notice-count')) $('inbox-notice-count').textContent = inboxNotices.length ? (inboxNotices.length + '건 · 최신순') : '';
    if ($('inbox-notice-empty')) $('inbox-notice-empty').hidden = inboxNotices.length > 0;
    inboxNotices.forEach(function (n) {
      const isNew = !!inboxNoticeNewKeys[n.key];
      const card = document.createElement('article');
      card.className = 'inbox-notice' + (isNew ? ' new' : '');
      card.setAttribute('data-notice-id', String(n.serverId || ''));
      card.setAttribute('data-notice-version', n.version || '');
      card.setAttribute('data-notice-source', n.source);
      const top = document.createElement('div'); top.className = 'inbox-notice-top';
      const title = document.createElement('h4'); title.className = 'inbox-notice-title'; title.textContent = n.title;
      top.appendChild(title);
      if (n.version) {
        const b = document.createElement('span'); b.className = 'inbox-notice-badge' + (isNew ? ' new' : '');
        b.textContent = (isNew ? 'NEW · ' : '') + 'v' + n.version;
        top.appendChild(b);
      }
      if (n.date) { const d = document.createElement('span'); d.className = 'inbox-notice-date'; d.textContent = fmtNoticeDate(n.date); top.appendChild(d); }
      card.appendChild(top);
      const body = document.createElement('p'); body.className = 'inbox-notice-body'; body.textContent = n.body;
      card.appendChild(body);
      list.appendChild(card);
    });
  }

  /* ---------- 쪽지함 ---------- */
  function loadInboxMessages(silent) {
    if (!account) { inboxMessages = { received: [], sent: [] }; renderInboxMessagesPane(); return Promise.resolve(false); }
    return inboxRequest('/messages', { auth: true }).then(function (out) {
      if (!out.ok) {
        if (!silent) { inboxMsg = { text: '쪽지함을 불러오지 못했어요 — ' + inboxErrorText(out), kind: 'warn' }; renderInboxMsg(); }
        return false;
      }
      inboxMessages = {
        received: Array.isArray(out.data.received) ? out.data.received : [],
        sent: Array.isArray(out.data.sent) ? out.data.sent : []
      };
      if (inboxSummary) inboxSummary.unreadMessages = Number(out.data.unreadMessages || 0);
      renderInboxMessagesPane();
      updateInboxBell();
      if (inboxOpen && inboxView === 'list' && inboxTab === 'messages' && mailTab === 'received') markReceivedRead();
      return true;
    });
  }
  function markReceivedRead() {
    if (!account) return;
    const unread = inboxMessages.received.filter(function (m) { return !m.isRead; });
    if (!unread.length) return;
    const ids = unread.map(function (m) { return m.id; });
    inboxRequest('/messages/read', { method: 'POST', auth: true, body: { ids: ids } }).then(function (out) {
      if (!out.ok) return;
      unread.forEach(function (m) { m.isRead = true; });
      if (inboxSummary) inboxSummary.unreadMessages = Number(out.data.unreadMessages || 0);
      renderInboxMessagesPane();
      updateInboxBell();
    });
  }
  function renderInboxMessagesPane() {
    const isReceived = mailTab !== 'sent';
    if ($('tab-inbox-received')) { $('tab-inbox-received').classList.toggle('active', isReceived); $('tab-inbox-received').setAttribute('aria-selected', isReceived ? 'true' : 'false'); }
    if ($('tab-inbox-sent')) { $('tab-inbox-sent').classList.toggle('active', !isReceived); $('tab-inbox-sent').setAttribute('aria-selected', !isReceived ? 'true' : 'false'); }
    const list = $('inbox-mail-list');
    if (!list) return;
    const empty = $('inbox-mail-empty');
    list.textContent = '';
    if (!account) {
      if (empty) { empty.hidden = false; empty.textContent = '계정 연동 후 개인 쪽지를 받을 수 있어요. (업데이트 공지는 위에서 누구나 볼 수 있어요!)'; }
      return;
    }
    const items = isReceived ? inboxMessages.received : inboxMessages.sent;
    if (!items.length) {
      if (empty) {
        empty.hidden = false;
        empty.textContent = isReceived ? '아직 받은 쪽지가 없어요. 친구가 보낸 쪽지를 기다려 보세요!' : '아직 보낸 쪽지가 없어요. ✉ 쪽지 쓰기로 ★5 코인을 내고 쪽지를 보내 보세요! (🎁 선물 코인도 함께 보낼 수 있어요) ';
      }
      return;
    }
    if (empty) { empty.hidden = true; empty.textContent = ''; }
    items.forEach(function (m) {
      const gift = Math.max(0, Math.floor(Number(m.coinGift) || 0));
      const el = document.createElement('article');
      el.className = 'inbox-mail-item' + (isReceived && !m.isRead ? ' unread' : '') + (isReceived ? ' reportable' : '');
      el.setAttribute('data-msg-id', String(m.id));
      el.setAttribute('data-read', m.isRead ? '1' : '0');
      el.setAttribute('data-gift', String(gift));
      el.setAttribute('data-gift-claimed', m.giftClaimed ? '1' : '0');
      const top = document.createElement('div'); top.className = 'inbox-mail-top';
      const who = document.createElement('span'); who.className = 'inbox-mail-who';
      if (isReceived) {
        who.textContent = (m.senderDisplay || m.senderUsername) + ' ';
        const small = document.createElement('small'); small.textContent = '@' + m.senderUsername; who.appendChild(small);
        if (m.senderIsAdmin === true) {
          const ab = document.createElement('span'); ab.className = 'inbox-admin-badge'; ab.textContent = '🛡 관리자'; ab.title = '공식 관리자 계정';
          who.appendChild(document.createTextNode(' ')); who.appendChild(ab);
        }
      } else {
        who.textContent = '→ ' + (m.recipientDisplay || m.recipientUsername) + ' ';
        const small = document.createElement('small'); small.textContent = '@' + m.recipientUsername; who.appendChild(small);
        if (m.recipientIsAdmin === true) {
          const ab = document.createElement('span'); ab.className = 'inbox-admin-badge'; ab.textContent = '🛡 관리자'; ab.title = '공식 관리자 계정';
          who.appendChild(document.createTextNode(' ')); who.appendChild(ab);
        }
      }
      top.appendChild(who);
      if (isReceived && !m.isRead) { const nb = document.createElement('span'); nb.className = 'inbox-notice-badge new'; nb.textContent = 'NEW'; top.appendChild(nb); }
      if (!isReceived) { const sb = document.createElement('span'); sb.className = 'inbox-notice-badge'; sb.textContent = m.isRead ? '읽음' : '안 읽음'; top.appendChild(sb); }
      if (m.reported) { const rb0 = document.createElement('span'); rb0.className = 'inbox-reported-badge'; rb0.textContent = '🚨 신고 접수됨'; top.appendChild(rb0); }
      const when = document.createElement('span'); when.className = 'inbox-mail-when'; when.textContent = fmtSyncTime(m.createdAt).slice(5, 16); top.appendChild(when);
      if (isReceived && account && !isProtectedSender(m)) {
        const rb = document.createElement('button');
        rb.type = 'button'; rb.className = 'inbox-report-btn'; rb.textContent = '🚨';
        rb.title = '신고하기 (우클릭 · 길게 누르기)'; rb.setAttribute('aria-label', '이 쪽지 신고하기'); rb.setAttribute('data-report-btn', String(m.id));
        rb.addEventListener('click', function (e) { e.stopPropagation(); Audio.unlock(); openReportMenuFor(m, rb, e); });
        top.appendChild(rb);
      }
      el.appendChild(top);
      const body = document.createElement('p'); body.className = 'inbox-mail-body'; body.textContent = m.body;
      el.appendChild(body);
      /* v1.3.0 — 선물 코인 배지 · 코인 받기 버튼 · 수령 상태 */
      if (gift > 0) {
        const grow = document.createElement('div'); grow.className = 'inbox-mail-gift';
        const gb = document.createElement('span'); gb.className = 'inbox-gift-badge'; gb.textContent = '🎁 ★' + fmtNum(gift); grow.appendChild(gb);
        if (isReceived) {
          if (m.giftClaimed) {
            const st = document.createElement('span'); st.className = 'inbox-gift-status claimed'; st.textContent = '✓ 수령 완료'; grow.appendChild(st);
          } else {
            const cb = document.createElement('button');
            cb.type = 'button'; cb.className = 'btn small primary inbox-claim-btn';
            cb.setAttribute('data-claim-id', String(m.id));
            cb.textContent = giftClaiming[m.id] ? '받는 중…' : '코인 받기';
            cb.disabled = !!giftClaiming[m.id];
            cb.addEventListener('click', function (e) { e.stopPropagation(); Audio.unlock(); Audio.play('buy'); claimGift(m.id); });
            grow.appendChild(cb);
          }
        } else {
          const st = document.createElement('span'); st.className = 'inbox-gift-status' + (m.giftClaimed ? ' claimed' : '');
          st.textContent = m.giftClaimed ? '✓ 수령 완료' : '수령 전';
          grow.appendChild(st);
        }
        el.appendChild(grow);
      }
      list.appendChild(el);
      if (isReceived && account) bindMailReportGestures(el, m);
    });
  }

  /* ---------- v1.3.0 선물 코인 받기 (POST /messages/claim · 1회만) ---------- */
  function claimGift(id) {
    if (!account) return Promise.resolve(false);
    const msg = inboxMessages.received.filter(function (m) { return m.id === id; })[0];
    if (!msg || !(Number(msg.coinGift) > 0)) return Promise.resolve(false);
    if (msg.giftClaimed) { inboxMsg = { text: '이미 받은 선물이에요.', kind: 'warn' }; renderInboxMsg(); return Promise.resolve(false); }
    if (giftClaiming[id]) return Promise.resolve(false);
    giftClaiming[id] = true;
    renderInboxMessagesPane();
    return inboxRequest('/messages/claim', { method: 'POST', auth: true, body: { id: id } }).then(function (out) {
      delete giftClaiming[id];
      if (out.ok) {
        const gift = Math.max(0, Math.floor(Number((out.data && out.data.coinGift) || msg.coinGift || 0)));
        const serverWallet = (out.data && typeof out.data.wallet === 'number' && isFinite(out.data.wallet)) ? Math.max(0, Math.floor(out.data.wallet)) : null;
        /* 로컬에 아직 동기화 전 코인이 있어도 잃지 않도록: 로컬+선물 vs 서버가 알려준 잔액 중 큰 값 */
        save.wallet = Math.max(Math.max(0, Math.floor(save.wallet || 0)) + gift, serverWallet !== null ? serverWallet : 0);
        msg.giftClaimed = true;
        persist();
        updateWalletUI(true);
        clearTimeout(autoSyncTimer); autoSyncTimer = 0;
        pushSaveToServer();                    /* 수령 즉시 서버 저장 동기화 */
        inboxMsg = { text: '🎁 ★' + fmtNum(gift) + ' 코인을 받았어요! (보유 ★' + fmtNum(save.wallet) + ')', kind: 'ok' };
        renderInboxMessagesPane();
        renderInboxMsg();
        return true;
      }
      if (out.status === 409 || out.error === 'already_claimed') {
        msg.giftClaimed = true;
        inboxMsg = { text: '이미 받은 선물이에요. (중복으로 지급되지 않았어요)', kind: 'warn' };
        renderInboxMessagesPane();
        renderInboxMsg();
        loadInboxMessages(true);
        return false;
      }
      if (out.status === 401) {
        invalidateSession('세션이 만료되었어요. 계정 설정에서 다시 연결해 주세요.');
        inboxMsg = { text: '계정 세션이 만료되었어요. 계정 설정에서 다시 연결해 주세요.', kind: 'warn' };
        renderInboxMsg();
        return false;
      }
      inboxMsg = { text: '코인을 받지 못했어요 — ' + inboxErrorText(out), kind: 'warn' };
      renderInboxMessagesPane();
      renderInboxMsg();
      return false;
    });
  }

  /* ---------- v1.3.0 쪽지 신고 (우클릭 · 길게 누르기 → 신고 메뉴 → 사유 작성 모달) ---------- */
  function isProtectedSender(msg) {
    if (!msg) return false;
    if (msg.senderIsProtected === true) return true;
    const u = String(msg.senderUsername || '').trim().toLowerCase().replace(/^@+/, '');
    return PROTECTED_SENDERS.indexOf(u) !== -1;
  }
  function showProtectedReportNotice() {
    inboxMsg = { text: '신고할 수 없는 보호 계정입니다.', kind: 'warn' };
    renderInboxMsg();
    Audio.play('hurt');
  }
  function closeReportMenu() {
    const menu = $('report-menu');
    if (menu) menu.hidden = true;
    reportMenuOpener = null;
  }
  function openReportMenuFor(msg, anchorEl, ev) {
    if (!account || !msg) return false;
    const menu = $('report-menu');
    if (!menu) return false;
    reportTarget = msg;
    reportMenuOpener = anchorEl || null;
    if ($('report-menu-title')) $('report-menu-title').textContent = '쪽지 #' + msg.id + ' · ' + (msg.senderDisplay || msg.senderUsername || '');
    menu.hidden = false;
    let x = 12, y = 12;
    if (ev && typeof ev.clientX === 'number' && (ev.clientX || ev.clientY)) { x = ev.clientX; y = ev.clientY; }
    else if (anchorEl && anchorEl.getBoundingClientRect) { const r = anchorEl.getBoundingClientRect(); x = r.left; y = r.bottom + 4; }
    const mw = menu.offsetWidth || 170, mh = menu.offsetHeight || 64;
    const vw = window.innerWidth || 390, vh = window.innerHeight || 700;
    x = Math.max(6, Math.min(vw - mw - 6, x));
    y = Math.max(6, Math.min(vh - mh - 6, y));
    menu.style.left = Math.round(x) + 'px';
    menu.style.top = Math.round(y) + 'px';
    return true;
  }
  function setReportNote(text, kind) {
    const el = $('report-note');
    if (!el) return;
    clearTimeout(reportMsgTimer);
    if (!text) { el.hidden = true; el.textContent = ''; el.className = 'inbox-compose-note'; return; }
    el.hidden = false;
    el.className = 'inbox-compose-note' + (kind === 'ok' ? ' ok' : '');
    el.textContent = text;
  }
  function openReportModal() {
    if (!reportTarget) return false;
    const msg = reportTarget;
    closeReportMenu();
    const modal = $('report-modal');
    if (!modal) return false;
    modal.hidden = false;
    if ($('report-target')) $('report-target').textContent = '보낸 사람: ' + (msg.senderDisplay || msg.senderUsername) + ' (@' + msg.senderUsername + ') · 쪽지 #' + msg.id;
    if ($('report-quote')) $('report-quote').textContent = msg.body || '';
    if ($('report-reason')) $('report-reason').value = '';
    if ($('report-count')) $('report-count').textContent = '0 / ' + REPORT_REASON_MAX;
    setReportNote('');
    try { if ($('report-reason')) $('report-reason').focus(); } catch (e) {}
    Audio.play('click');
    return true;
  }
  function closeReportModal() {
    const modal = $('report-modal');
    if (modal) modal.hidden = true;
    reportTarget = null;
    reportSending = false;
    setReportNote('');
  }
  function submitReport() {
    if (reportSending) return Promise.resolve(false);
    if (!reportTarget) return Promise.resolve(false);
    if (!account) { setReportNote('계정 연동이 필요해요.'); return Promise.resolve(false); }
    const reason = String(($('report-reason') && $('report-reason').value) || '').trim();
    if (!reason) { setReportNote('신고 사유를 입력해 주세요.'); Audio.play('hurt'); return Promise.resolve(false); }
    if (reason.length > REPORT_REASON_MAX) { setReportNote('신고 사유는 최대 ' + REPORT_REASON_MAX + '자까지 쓸 수 있어요.'); return Promise.resolve(false); }
    reportSending = true;
    const btn = $('btn-report-submit');
    if (btn) { btn.disabled = true; btn.textContent = '신고하는 중…'; }
    const targetObj = reportTarget;
    return inboxRequest('/messages/report', { method: 'POST', auth: true, body: { messageId: targetObj.id, reason: reason } }).then(function (out) {
      reportSending = false;
      if (btn) { btn.disabled = false; btn.textContent = '🚨 신고 제출'; }
      if (out.ok) {
        targetObj.reported = true;
        closeReportModal();
        inboxMsg = { text: '🚨 신고를 접수했어요. 관리자가 확인 후 처리할게요.', kind: 'ok' };
        renderInboxMsg();
        renderInboxMessagesPane();
        Audio.play('buy');
        return true;
      }
      if (out.status === 401) {
        invalidateSession('세션이 만료되었어요. 계정 설정에서 다시 연결해 주세요.');
        setReportNote('계정 세션이 만료되었어요. 계정 설정에서 다시 연결해 주세요.');
        return false;
      }
      let msg;
      if (out.status === 409 || out.error === 'already_reported') { targetObj.reported = true; msg = '이미 신고한 쪽지예요.'; }
      else if (out.error === 'protected_account' || out.error === 'admin_message_protected') msg = (out.data && out.data.message) || '관리자 및 보호된 계정의 쪽지는 신고할 수 없습니다.';
      else if (out.error === 'not_your_message') msg = '본인이 받은 쪽지만 신고할 수 있어요.';
      else if (out.error === 'message_not_found') msg = '쪽지를 찾을 수 없어요.';
      else if (out.error === 'network') msg = '서버에 연결할 수 없어 신고하지 못했어요.';
      else msg = '신고하지 못했어요: ' + (out.error || ('HTTP ' + out.status));
      setReportNote(msg);
      Audio.play('hurt');
      return false;
    });
  }
  function cancelLongPress() {
    clearTimeout(longPressTimer);
    longPressTimer = 0;
    longPressStart = null;
  }
  function bindMailReportGestures(el, msg) {
    /* PC: 우클릭 — 이 쪽지 위에서만 브라우저 메뉴를 막고 신고 메뉴를 띄운다 */
    el.addEventListener('contextmenu', function (e) {
      if (!account) return;
      e.preventDefault();
      if (isProtectedSender(msg)) { showProtectedReportNotice(); return; }   /* 보호 계정은 신고 메뉴 자체를 열지 않음 */
      openReportMenuFor(msg, el, e);
    });
    /* 모바일: 약 550ms 길게 누르기 (스크롤·이동·취소 시 해제) — 보호 계정은 반응하지 않음 */
    el.addEventListener('pointerdown', function (e) {
      if (!account || isProtectedSender(msg)) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target && e.target.closest && e.target.closest('button')) return;
      closeReportMenu();
      longPressStart = { x: e.clientX || 0, y: e.clientY || 0, id: e.pointerId };
      clearTimeout(longPressTimer);
      longPressTimer = setTimeout(function () {
        longPressTimer = 0;
        if (!longPressStart) return;
        const ev = { clientX: longPressStart.x, clientY: longPressStart.y };
        longPressStart = null;
        try { if (navigator.vibrate) navigator.vibrate(12); } catch (err) {}
        openReportMenuFor(msg, el, ev);
      }, LONGPRESS_MS);
    });
    el.addEventListener('pointermove', function (e) {
      if (!longPressStart) return;
      const dx = (e.clientX || 0) - longPressStart.x, dy = (e.clientY || 0) - longPressStart.y;
      if (Math.sqrt(dx * dx + dy * dy) > 10) cancelLongPress();   /* 스크롤·드래그 이동이면 취소 */
    });
    el.addEventListener('pointerup', cancelLongPress);
    el.addEventListener('pointercancel', cancelLongPress);
    el.addEventListener('pointerleave', cancelLongPress);
    el.addEventListener('scroll', cancelLongPress, true);
  }

  /* ---------- 쪽지 쓰기 ---------- */
  function setComposeNote(text, kind) {
    const el = $('compose-note');
    if (!el) return;
    if (text) { el.hidden = false; el.className = 'inbox-compose-note' + (kind === 'ok' ? ' ok' : ''); el.textContent = text; }
    else { el.hidden = true; el.textContent = ''; el.className = 'inbox-compose-note'; }
  }
  /* ---------- 쪽지 선물 코인 입력 도우미 (v1.3.0) ---------- */
  function parseGiftInput() {
    const el = $('compose-gift');
    const raw = String(el ? el.value : '0').trim();
    if (raw === '') return { ok: true, value: 0 };
    if (!/^[0-9]+$/.test(raw)) return { ok: false, value: 0 };
    const n = parseInt(raw, 10);
    if (!isFinite(n) || n < 0 || n > GIFT_MAX) return { ok: false, value: 0 };
    return { ok: true, value: n };
  }
  function setComposeCostWarn(text) {
    const el = $('compose-cost-warn');
    if (!el) return;
    if (text) { el.hidden = false; el.textContent = text; } else { el.hidden = true; el.textContent = ''; }
  }
  function updateComposeCost() {
    const cost = INBOX.messageCost || 5;
    const wallet = Math.floor(save.wallet || 0);
    const g = parseGiftInput();
    const gift = g.ok ? g.value : 0;
    const total = cost + gift;
    if ($('compose-wallet')) $('compose-wallet').textContent = fmtNum(wallet);
    if ($('compose-gift-show')) $('compose-gift-show').textContent = g.ok ? fmtNum(gift) : '?';
    if ($('compose-total')) $('compose-total').textContent = g.ok ? fmtNum(total) : '?';
    const btn = $('btn-compose-send');
    if (btn && !composeSending) {
      btn.textContent = g.ok ? (gift > 0 ? ('보내기 (총 ★' + fmtNum(total) + ')') : ('보내기 (★' + fmtNum(total) + ')')) : '보내기';
    }
    if (!g.ok) {
      setComposeCostWarn('선물 코인은 0~' + GIFT_MAX + ' 사이의 정수만 입력할 수 있어요.');
    } else if (wallet < total) {
      setComposeCostWarn('코인이 부족해요! 쪽지 ★' + cost + ' + 선물 ★' + fmtNum(gift) + ' = 총 ★' + fmtNum(total) + ' 코인이 필요해요. (보유 ★' + fmtNum(wallet) + ')');
    } else {
      setComposeCostWarn('');
    }
    return { ok: g.ok, gift: gift, cost: cost, total: total, wallet: wallet };
  }
  function addComposeGift(amount) {
    const el = $('compose-gift');
    if (!el) return;
    if (!amount) el.value = '0';
    else {
      const cur = parseGiftInput();
      const base = cur.ok ? cur.value : 0;
      el.value = String(Math.min(GIFT_MAX, base + amount));
    }
    updateComposeCost();
    setComposeNote('');
  }

  function renderComposeView() {
    const linked = !!account;
    if ($('compose-guest')) $('compose-guest').hidden = linked;
    if ($('inbox-compose-form')) $('inbox-compose-form').hidden = !linked;
    updateComposeCost();
  }
  function openCompose() {
    if (!inboxOpen) return;
    inboxView = 'compose';
    setComposeNote('');
    if ($('compose-gift')) $('compose-gift').value = '0';
    renderInboxChrome();
    if ($('compose-count') && $('compose-body')) $('compose-count').textContent = String($('compose-body').value.length) + ' / ' + (INBOX.messageMaxLength || 300);
    updateComposeCost();
    try { if (account && $('compose-to')) $('compose-to').focus(); } catch (e) {}
  }
  function closeCompose() {
    inboxView = 'list';
    setComposeNote('');
    setComposeCostWarn('');
    renderInboxChrome();
  }
  function sendInboxMessage() {
    if (composeSending) return Promise.resolve(false);
    if (!account) { setComposeNote('계정 연동이 필요해요.'); return Promise.resolve(false); }
    const cost = INBOX.messageCost || 5;
    const maxLen = INBOX.messageMaxLength || 300;
    const toRaw = String(($('compose-to') && $('compose-to').value) || '').replace(/^@+/, '').trim().toLowerCase();
    const bodyText = String(($('compose-body') && $('compose-body').value) || '').trim();
    const giftInfo = updateComposeCost();
    if (!toRaw) { setComposeNote('받는 사람 아이디를 입력해 주세요.'); return Promise.resolve(false); }
    if (toRaw === String(account.username || '').toLowerCase()) { setComposeNote('자기 자신에게는 쪽지를 보낼 수 없어요.'); return Promise.resolve(false); }
    if (!/^[a-z0-9_]{3,20}$/.test(toRaw)) { setComposeNote('받는 사람 아이디를 찾을 수 없어요. (영문 소문자·숫자·밑줄 3~20자 · 코인은 차감되지 않았어요)'); return Promise.resolve(false); }
    if (!bodyText) { setComposeNote('쪽지 내용을 입력해 주세요.'); return Promise.resolve(false); }
    if (bodyText.length > maxLen) { setComposeNote('쪽지는 최대 ' + maxLen + '자까지 쓸 수 있어요.'); return Promise.resolve(false); }
    if (!giftInfo.ok) { setComposeNote('선물 코인은 0~' + GIFT_MAX + ' 사이의 정수만 보낼 수 있어요. (코인은 차감되지 않았어요)'); return Promise.resolve(false); }
    const gift = giftInfo.gift;
    const total = giftInfo.total;
    if (save.wallet < total) {
      setComposeNote('코인이 부족해요! 쪽지 ★' + cost + ' + 선물 ★' + fmtNum(gift) + ' = 총 ★' + fmtNum(total) + ' 코인이 필요해요. (보유 ★' + fmtNum(save.wallet) + ')');
      return Promise.resolve(false);
    }
    composeSending = true;
    const btn = $('btn-compose-send');
    if (btn) { btn.disabled = true; btn.textContent = '보내는 중…'; }
    return inboxRequest('/messages', { method: 'POST', auth: true, body: { toUsername: toRaw, body: bodyText, coinGift: gift } }).then(function (out) {
      composeSending = false;
      if (btn) { btn.disabled = false; updateComposeCost(); }
      if (out.ok) {
        save.wallet = Math.max(0, save.wallet - total);
        persist();
        updateWalletUI(true);
        clearTimeout(autoSyncTimer); autoSyncTimer = 0;
        pushSaveToServer();                    /* 차감 즉시 서버에 저장 동기화 */
        if (out.data && out.data.message) inboxMessages.sent.unshift(out.data.message);
        if ($('compose-to')) $('compose-to').value = '';
        if ($('compose-body')) $('compose-body').value = '';
        if ($('compose-gift')) $('compose-gift').value = '0';
        if ($('compose-count')) $('compose-count').textContent = '0 / ' + maxLen;
        setComposeNote('');
        setComposeCostWarn('');
        inboxView = 'list';
        inboxTab = 'messages';
        mailTab = 'sent';
        inboxMsg = { text: '쪽지를 보냈어요! ★' + fmtNum(total) + ' 코인을 사용했어요.' + (gift > 0 ? (' (수수료 ★' + cost + ' + 선물 ★' + fmtNum(gift) + ')') : '') + ' (보유 ★' + fmtNum(save.wallet) + ')', kind: 'ok' };
        renderInboxChrome();
        renderInboxMsg();
        updateComposeCost();
        loadInboxMessages(true);
        return true;
      }
      let msg;
      if (out.status === 401) {
        invalidateSession('세션이 만료되었어요. 계정 설정에서 다시 연결해 주세요.');
        msg = '계정 세션이 만료되었어요. 계정 설정에서 다시 연결해 주세요. (코인은 차감되지 않았어요)';
      } else if (out.status === 403 && out.error === 'message_banned') {
        const banText = (out.data && out.data.message) ? String(out.data.message) : '쪽지 보내기가 제한된 계정이에요.';
        msg = banText + ' (코인은 차감되지 않았어요)';
      } else if (out.error === 'recipient_not_found') {
        msg = '받는 사람 아이디를 찾을 수 없어요. (코인은 차감되지 않았어요)';
      } else if (out.error === 'insufficient_coins') {
        msg = '코인이 부족해요! 쪽지 ★' + cost + ' + 선물 ★' + fmtNum(gift) + ' = 총 ★' + fmtNum(total) + ' 코인이 필요해요. (코인은 차감되지 않았어요)';
      } else if (out.error === 'network') {
        msg = '서버에 연결할 수 없어 쪽지를 보내지 못했어요. (코인은 차감되지 않았어요)';
      } else if (out.error === 'no-server') {
        msg = '서버 주소가 설정되지 않아 쪽지를 보낼 수 없어요. (코인은 차감되지 않았어요)';
      } else {
        msg = '쪽지를 보내지 못했어요: ' + out.error + ' (코인은 차감되지 않았어요)';
      }
      setComposeNote(msg);
      return false;
    });
  }

  /* ---------- 미니 스테이지 피드 ---------- */
  function loadMiniStages() {
    return inboxRequest('/mini-stages', { auth: false }).then(function (out) {
      if (!out.ok) {
        inboxMiniStages = [];
        renderMiniStages();
        inboxMsg = { text: '미니 스테이지를 불러오지 못했어요 — ' + inboxErrorText(out), kind: 'warn' };
        renderInboxMsg();
        return false;
      }
      inboxMiniStages = (Array.isArray(out.data.stages) ? out.data.stages : []).map(function (s) {
        const n = normalizeStageRecord(s) || {};
        return {
          username: String(s.username || ''), displayName: s.displayName || s.username || '',
          slot: Number(s.slot) || 1, title: s.title || n.title || '미니 스테이지',
          design: s.design, bg: s.bg, heightM: Number(s.heightM) || 0,
          blocks: Array.isArray(s.blocks) ? s.blocks : [],
          sharedAt: s.sharedAt || null, approvedAt: s.approvedAt || null, updatedAt: s.updatedAt || null
        };
      });
      if (inboxSummary) {
        let latest = String(inboxSummary.latestMiniStageAt || '');
        inboxMiniStages.forEach(function (st) { const t = String(st.approvedAt || ''); if (t > latest) latest = t; });
        inboxSummary.latestMiniStageAt = latest || null;
        inboxSummary.miniStageCount = inboxMiniStages.length;
      }
      renderMiniStages();
      markMiniSeen();
      updateInboxBell();
      return true;
    });
  }
  function renderMiniStages() {
    const box = $('inbox-mini-list');
    if (!box) return;
    box.textContent = '';
    if ($('inbox-mini-count')) $('inbox-mini-count').textContent = inboxMiniStages.length ? (inboxMiniStages.length + '개 · 최신 승인순') : '';
    if ($('inbox-mini-empty')) $('inbox-mini-empty').hidden = inboxMiniStages.length > 0;
    inboxMiniStages.forEach(function (st) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'inbox-mini-card';
      card.setAttribute('data-username', st.username);
      card.setAttribute('data-slot', String(st.slot));
      const cv = document.createElement('canvas');
      cv.className = 'inbox-mini-thumb';
      cv.width = 160; cv.height = 90;
      card.appendChild(cv);
      const info = document.createElement('div'); info.className = 'inbox-mini-info';
      const h = document.createElement('p'); h.className = 'inbox-mini-title'; h.textContent = st.title;
      info.appendChild(h);
      const au = document.createElement('div'); au.className = 'inbox-mini-author';
      au.textContent = (st.displayName || st.username) + ' (@' + st.username + ')';
      info.appendChild(au);
      const chips = document.createElement('div'); chips.className = 'inbox-mini-chips';
      const dm = DATA.customDesignMeta(st.design), bm = DATA.customBgMeta(st.bg);
      ['🏰 ' + dm.name, '🌌 ' + bm.name, '🧱 ' + (st.blocks || []).length + '개'].forEach(function (t) {
        const c = document.createElement('span'); c.className = 'inbox-mini-chip'; c.textContent = t; chips.appendChild(c);
      });
      info.appendChild(chips);
      const play = document.createElement('span'); play.className = 'btn small primary inbox-mini-play'; play.textContent = '▶ 플레이하기';
      info.appendChild(play);
      card.appendChild(info);
      card.addEventListener('click', function () { Audio.unlock(); Audio.play('start'); playMiniStage(st); });
      box.appendChild(card);
      try { TArt.drawCustomThumb(cv, st, performance.now() / 1000); } catch (e) { /* preview unavailable */ }
    });
  }
  function playMiniStage(st) {
    if (!st) return false;
    const raw = {
      slot: st.slot, title: st.title, design: st.design, bg: st.bg, heightM: st.heightM, blocks: st.blocks,
      username: st.username, displayName: st.displayName, author: st.displayName || st.username
    };
    const stage = DATA.buildCustomStageData(raw);
    stage.author = st.displayName || st.username;
    stage.username = st.username;
    closeInbox();
    hideMsgToast();
    return startCustomPlay(stage, { type: 'shared', username: st.username, slot: st.slot, from: 'mini' });
  }

  /* ---------- 공유 신청 (POST /stages/<slot>/share → 관리자 승인 대기) ---------- */
  function requestStageShare(slot) {
    if (!account) return Promise.resolve({ ok: false, error: 'no-session' });
    if (!accountApiBase()) return Promise.resolve({ ok: false, error: 'no-server' });
    return inboxRequest('/stages/' + slot + '/share', { method: 'POST', auth: true }).then(function (out) {
      if (out.ok) return { ok: true, shareStatus: out.data.shareStatus || 'pending', sharedAt: out.data.sharedAt || null, message: out.data.message || '' };
      if (out.status === 401) { invalidateSession('세션이 만료되었어요. 계정 설정에서 다시 연결해 주세요.'); return { ok: false, error: 'unauthorized' }; }
      return { ok: false, status: out.status, error: out.error };
    });
  }
  function applyShareStatusToVault(slot, res) {
    vaultStages.forEach(function (s) {
      if (s.slot !== slot || !res || !res.ok) return;
      s.shareStatus = res.shareStatus || 'pending';
      s.sharedAt = res.sharedAt || s.sharedAt;
      s.approvedAt = null;
    });
    if (editorSlot === slot && res && res.ok) editorShareStatus = res.shareStatus || 'pending';
  }

  /* 로그인·로그아웃 직후 알림통 상태를 계정에 맞게 다시 불러온다. */
  function onInboxAccountChanged() {
    sendPresence();   /* 로그인/로그아웃 즉시 접속 상태(로그인 ↔ 게스트) 갱신 */
    inboxBaselineMsgId = null;
    inboxMessages = { received: [], sent: [] };
    if (!account) {
      inboxSummary = null;
      if (inboxOpen && inboxView === 'list') renderInboxChrome();
      updateInboxBell();
      return;
    }
    pollInbox();
    if (inboxOpen) {
      if (inboxView === 'list' && inboxTab === 'messages') loadInboxMessages(true);
      else if (inboxView === 'compose') renderComposeView();
    }
  }

  function wireCustomUI() {
    if ($('btn-vault-back')) $('btn-vault-back').addEventListener('click', function () { Audio.unlock(); Audio.play('click'); showScreen('s-stages'); });
    if ($('btn-vault-refresh')) $('btn-vault-refresh').addEventListener('click', function () { Audio.unlock(); Audio.play('click'); loadVaultStages(); });
    if ($('btn-editor-back')) $('btn-editor-back').addEventListener('click', function () { Audio.play('click'); editorBack(); });
    if ($('btn-editor-vault')) $('btn-editor-vault').addEventListener('click', function () { Audio.play('click'); editorBack(); });
    if ($('btn-editor-save')) $('btn-editor-save').addEventListener('click', function () { Audio.unlock(); saveEditor(); });
    if ($('btn-editor-test')) $('btn-editor-test').addEventListener('click', function () { Audio.unlock(); Audio.play('start'); editorTestPlay(); });
    if ($('btn-editor-share')) $('btn-editor-share').addEventListener('click', function () { Audio.unlock(); Audio.play('click'); shareEditor(); });
    if ($('editor-name')) {
      $('editor-name').addEventListener('input', function () {
        const el = $('editor-name');
        let v = el.value.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, CUSTOM_CFG.maxTitle);
        if (v !== el.value) el.value = v;
        setEditorNameValue(v);
      });
      $('editor-name').addEventListener('keydown', function (e) {
        e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); try { $('editor-name').blur(); } catch (err) {} }
      });
    }
    if ($('editor-width')) $('editor-width').addEventListener('change', function () { setEditorWidth($('editor-width').value); });
    if ($('editor-span')) $('editor-span').addEventListener('change', function () { setEditorSpan($('editor-span').value); });
    if ($('editor-scroll')) $('editor-scroll').addEventListener('input', function () { setEditorCam($('editor-scroll').value); });
    if ($('editor-up')) $('editor-up').addEventListener('click', function () { Audio.unlock(); setEditorCam(editorCam + 80); });
    if ($('editor-down')) $('editor-down').addEventListener('click', function () { Audio.unlock(); setEditorCam(editorCam - 80); });
    const cv = $('editor-canvas');
    if (cv) {
      cv.addEventListener('pointerdown', function (e) {
        if (!editorData) return;
        e.preventDefault();
        Audio.unlock();
        editorPainting = true; editorLastCell = '';
        try { cv.setPointerCapture(e.pointerId); } catch (err) {}
        const cell = editorCellFromEvent(e);
        editorHover = cell;
        editorApplyAt(cell);
        drawEditor();
      });
      cv.addEventListener('pointermove', function (e) {
        if (!editorData) return;
        const cell = editorCellFromEvent(e);
        if (editorPainting) {
          if (cell) editorApplyAt(cell);
          editorHover = cell;
          drawEditor();
        } else if (cell && (!editorHover || editorHover.col !== cell.col || editorHover.row !== cell.row)) {
          editorHover = cell; drawEditor();
        }
      });
      const endPaint = function () { editorPainting = false; editorLastCell = ''; };
      cv.addEventListener('pointerup', endPaint);
      cv.addEventListener('pointercancel', endPaint);
      cv.addEventListener('pointerleave', function () { if (!editorPainting) { editorHover = null; drawEditor(); } });
      cv.addEventListener('wheel', function (e) {
        if (screen !== 's-editor') return;
        e.preventDefault();
        setEditorCam(editorCam + (e.deltaY > 0 ? -60 : 60));
      }, { passive: false });
    }
    if ($('btn-shared-tostages')) $('btn-shared-tostages').addEventListener('click', function () { Audio.play('click'); clearSharedHash(); showScreen('s-title'); });
    if ($('btn-shared-play')) $('btn-shared-play').addEventListener('click', function () { Audio.unlock(); Audio.play('start'); playSharedStage(); });
    ['btn-copy-close', 'btn-copy-close2'].forEach(function (id) { if ($(id)) $(id).addEventListener('click', function () { closeCopyModal(); }); });
    if ($('btn-copy-again')) $('btn-copy-again').addEventListener('click', function () { Audio.unlock(); tryCopyFromModal(); });
    if ($('copy-modal')) $('copy-modal').addEventListener('pointerdown', function (e) { if (e.target === $('copy-modal')) closeCopyModal(); });
    if ($('copy-link-input')) $('copy-link-input').addEventListener('focus', function () { try { this.select(); } catch (e) {} });
    if ($('btn-copy-inline')) $('btn-copy-inline').addEventListener('click', function () { Audio.unlock(); copyFromInlineButton(); });

    /* ---- 알림통 (타이틀 · 타워 선택 우측 상단 종 버튼) ---- */
    ['btn-inbox-title', 'btn-inbox-select'].forEach(function (id) {
      if ($(id)) $(id).addEventListener('click', function () { Audio.unlock(); openInbox('messages'); });
    });
    if ($('btn-inbox-close')) $('btn-inbox-close').addEventListener('click', function () { closeInbox(); });
    if ($('inbox-modal')) $('inbox-modal').addEventListener('pointerdown', function (e) { if (e.target === $('inbox-modal')) closeInbox(); });
    document.querySelectorAll('#inbox-modal .inbox-tab').forEach(function (b) {
      b.addEventListener('click', function () { Audio.unlock(); setInboxTab(b.getAttribute('data-inbox-tab')); });
    });
    document.querySelectorAll('#inbox-modal .inbox-subtab').forEach(function (b) {
      b.addEventListener('click', function () { Audio.unlock(); setMailTab(b.getAttribute('data-mail-tab')); });
    });
    if ($('btn-inbox-compose')) $('btn-inbox-compose').addEventListener('click', function () { Audio.unlock(); Audio.play('click'); openCompose(); });
    if ($('btn-compose-back')) $('btn-compose-back').addEventListener('click', function () { Audio.play('click'); closeCompose(); });
    if ($('btn-compose-cancel')) $('btn-compose-cancel').addEventListener('click', function () { Audio.play('click'); closeCompose(); });
    if ($('btn-compose-open-account')) $('btn-compose-open-account').addEventListener('click', function () {
      Audio.unlock(); Audio.play('click');
      closeInbox();
      if (screen !== 's-game' && screen !== 's-stages' && screen !== 's-title') showScreen('s-title');
      openShop('inventory');
      openAccount();
    });
    if ($('inbox-compose-form')) $('inbox-compose-form').addEventListener('submit', function (e) { e.preventDefault(); Audio.unlock(); sendInboxMessage(); });
    if ($('compose-body')) $('compose-body').addEventListener('input', function () {
      if ($('compose-count')) $('compose-count').textContent = String(String($('compose-body').value || '').length) + ' / ' + (INBOX.messageMaxLength || 300);
      setComposeNote('');
    });
    if ($('compose-to')) $('compose-to').addEventListener('input', function () { setComposeNote(''); });
    if ($('msg-toast')) $('msg-toast').addEventListener('click', function () { Audio.unlock(); openInbox('messages'); });

    /* ---- v1.3.0 쪽지 선물 코인 UI ---- */
    if ($('compose-gift')) $('compose-gift').addEventListener('input', function () { setComposeNote(''); updateComposeCost(); });
    document.querySelectorAll('.inbox-gift-quick .gift-quick').forEach(function (b) {
      b.addEventListener('click', function () {
        Audio.unlock(); Audio.play('click');
        addComposeGift(parseInt(b.getAttribute('data-gift') || '0', 10) || 0);
      });
    });

    /* ---- v1.3.0 쪽지 신고 메뉴 · 모달 ---- */
    if ($('btn-report-open')) $('btn-report-open').addEventListener('click', function () { Audio.unlock(); openReportModal(); });
    ['btn-report-close', 'btn-report-cancel'].forEach(function (id) { if ($(id)) $(id).addEventListener('click', function () { Audio.play('click'); closeReportModal(); }); });
    if ($('btn-report-submit')) $('btn-report-submit').addEventListener('click', function () { Audio.unlock(); submitReport(); });
    if ($('report-reason')) $('report-reason').addEventListener('input', function () {
      if ($('report-count')) $('report-count').textContent = String(String($('report-reason').value || '').length) + ' / ' + REPORT_REASON_MAX;
      setReportNote('');
    });
    if ($('report-modal')) $('report-modal').addEventListener('pointerdown', function (e) { if (e.target === $('report-modal')) closeReportModal(); });
    document.addEventListener('pointerdown', function (e) {
      const menu = $('report-menu');
      if (!menu || menu.hidden) return;
      if (menu.contains(e.target)) return;
      if (e.target && e.target.closest && (e.target.closest('.inbox-report-btn') || e.target.closest('#btn-report-open'))) return;
      closeReportMenu();
    }, true);
  }

  /* 공유 링크 복사 모달: 입력창 옆 인라인 「복사」 버튼 */
  function copyFromInlineButton() {
    const input = $('copy-link-input');
    const msg = $('copy-msg');
    const link = copyLinkValue || (input ? input.value : '');
    if (!link) return;
    const done = function (ok) {
      if (!msg) return;
      msg.hidden = false;
      msg.className = 'copy-msg' + (ok ? '' : ' warn');
      msg.textContent = ok ? '복사했어요! 이제 친구에게 붙여넣어 보내세요.' : '자동 복사가 안 됐어요 — 링크를 길게 눌러 직접 복사해 주세요.';
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(function () { done(true); }).catch(function () { done(fallbackInlineCopy(input)); });
        return;
      }
    } catch (e) { /* fall through */ }
    done(fallbackInlineCopy(input));
  }
  function fallbackInlineCopy(input) {
    try { if (input) { input.focus(); input.select(); } } catch (e) {}
    try { return document.execCommand('copy'); } catch (e) { return false; }
  }

  function startEditorLoop() {
    setInterval(function () { if (screen === 's-editor' && editorData) drawEditor(); }, 110);
  }

  /* =========================================================
     audio / mute
     ========================================================= */
  function applyMute() {
    Audio.setMuted(save.muted);
    document.querySelectorAll('.sound-toggle').forEach(function (b) {
      b.classList.toggle('muted', save.muted);
      b.textContent = '♪';
      b.setAttribute('aria-label', save.muted ? '소리 켜기' : '소리 끄기');
      b.setAttribute('aria-pressed', save.muted ? 'false' : 'true');
    });
  }
  function toggleMute() {
    save.muted = !save.muted;
    persist();
    applyMute();
    if (!save.muted) { Audio.unlock(); Audio.play('click'); }
  }

  /* =========================================================
     input — keyboard
     ========================================================= */
  const KEY_ACTIONS = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'jump', KeyW: 'jump', ArrowUp: 'jump', KeyZ: 'jump',
    ShiftLeft: 'dash', ShiftRight: 'dash', KeyX: 'dash'
  };

  function onKeyDown(e) {
    const code = e.code || '';
    const t = e.target;
    const typing = !!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable));
    if (copyOpen) {
      if (code === 'Escape') { e.preventDefault(); closeCopyModal(); }
      return;
    }
    if (inboxOpen) {
      /* 알림통 모달이 열려 있으면 입력칸 타이핑을 방해하지 않고 Esc 로만 닫는다. */
      if (code === 'Escape') {
        e.preventDefault();
        if ($('report-modal') && !$('report-modal').hidden) { closeReportModal(); return; }
        if ($('report-menu') && !$('report-menu').hidden) { closeReportMenu(); return; }
        closeInbox();
        return;
      }
      if (code === 'KeyM' && !typing) { e.preventDefault(); toggleMute(); return; }
      if (!typing && KEY_ACTIONS[code]) e.preventDefault();
      return;
    }
    if (accountOpen) {
      /* 계정 모달이 열려 있으면 입력칸 타이핑을 방해하지 않고 Esc 로만 닫습니다. */
      if (code === 'Escape') { e.preventDefault(); closeAccount(); return; }
      if (code === 'KeyM' && !typing) { e.preventDefault(); toggleMute(); return; }
      return;
    }
    if (rankOpen) {
      if (code === 'Escape') { e.preventDefault(); closeRanking(); return; }
      if (code === 'KeyM' && !typing) { e.preventDefault(); toggleMute(); return; }
      if (!typing) e.preventDefault();
      return;
    }
    if (shopOpen) {
      if (code === 'KeyM') { e.preventDefault(); toggleMute(); return; }
      if (code === 'Escape') { e.preventDefault(); closeShop(); return; }
      if (code === 'KeyS') { e.preventDefault(); toggleShop('shop'); return; }
      if (code === 'KeyE') { e.preventDefault(); toggleShop('inventory'); return; }
      if (code === 'KeyG') { e.preventDefault(); toggleShop('modes'); return; }
      if (code === 'Tab') { e.preventDefault(); toggleShop(shopTab === 'shop' ? 'inventory' : (shopTab === 'inventory' ? 'modes' : 'shop')); return; }
      if (KEY_ACTIONS[code] || code === 'KeyP' || code === 'Enter') e.preventDefault();
      return;
    }
    /* Shop / inventory / game-mode hotkeys: S = shop, E = inventory, G = game modes — works on the
       title, stage select and during a climb (desktop hides the touch button). */
    if ((code === 'KeyS' || code === 'KeyE' || code === 'KeyG') && (screen === 's-title' || screen === 's-stages' || (screen === 's-game' && $('result').hidden && !resultShown))) {
      e.preventDefault();
      Audio.unlock();
      toggleShop(code === 'KeyS' ? 'shop' : (code === 'KeyE' ? 'inventory' : 'modes'));
      return;
    }
    if (screen === 's-game') {
      if (code === 'Escape' || code === 'KeyP') {
        e.preventDefault();
        if (!$('result').hidden) return;
        togglePause();
        return;
      }
      /* R — 현재 스테이지를 처음부터 즉시 다시 시작 (공식 타워 · 커스텀/공유 모두, 버튼과 같은 경로)
         입력칸 포커스 · 일시정지 · 결과 창 · 모달 열림 상태에서는 동작하지 않습니다. */
      if ((code === 'KeyR' || String(e.key || '').toLowerCase() === 'r') && !typing) {
        e.preventDefault();
        if (resultShown || !$('result').hidden || !$('paused').hidden || Game.isOver() || Game.isCleared()) return;
        Audio.unlock();
        restartCurrentStage();
        return;
      }
      if (code === 'KeyM') { e.preventDefault(); toggleMute(); return; }
      const act = KEY_ACTIONS[code];
      if (act) {
        if (Game.isPaused() || Game.isOver() || Game.isCleared() || resultShown) return;
        e.preventDefault();
        Audio.unlock();
        if (!e.repeat || act === 'left' || act === 'right') Game.keyDown(act);
        return;
      }
      if (code === 'Enter' && resultShown) {
        const b = $('result-actions').querySelector('button');
        if (b) { e.preventDefault(); b.click(); }
      }
      return;
    }
    if (screen === 's-help' && (code === 'Escape')) { closeHelp(); return; }
    if (code === 'KeyM') { toggleMute(); }
  }
  function onKeyUp(e) {
    const code = e.code || '';
    const act = KEY_ACTIONS[code];
    if (act) Game.keyUp(act);
  }
  function onBlur() {
    Game.releaseAll();
    if (screen === 's-game' && Game.isActive() && !Game.isPaused() && !Game.isOver() && !Game.isCleared()) togglePause(true);
  }

  /* =========================================================
     input — touch buttons
     ========================================================= */
  function bindHold(el, action) {
    if (!el) return;
    const down = function (e) {
      e.preventDefault();
      Audio.unlock();
      document.body.classList.add('touch-mode');
      Game.keyDown(action);
      if (el.setPointerCapture && e.pointerId !== undefined) {
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
      }
      el.classList.add('pressed');
    };
    const up = function (e) {
      if (e) e.preventDefault();
      Game.keyUp(action);
      el.classList.remove('pressed');
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  /* =========================================================
     wiring
     ========================================================= */
  function openHelp() { showScreen('s-help'); }
  function closeHelp() { showScreen($('s-title').dataset.prev === 'stages' && false ? 's-stages' : 's-title'); }

  function wire() {
    // title
    $('btn-play').addEventListener('click', function () { Audio.unlock(); Audio.play('start'); showScreen('s-stages'); });
    $('btn-help').addEventListener('click', function () { Audio.unlock(); Audio.play('click'); openHelp(); });
    $('btn-help-close').addEventListener('click', function () { Audio.play('click'); closeHelp(); });
    $('btn-stages-back').addEventListener('click', function () { Audio.play('click'); showScreen('s-title'); });
    document.querySelectorAll('.sound-toggle').forEach(function (b) {
      b.addEventListener('click', function () { toggleMute(); });
    });
    $('btn-pause').addEventListener('click', function () { togglePause(); });
    $('btn-resume').addEventListener('click', function () { togglePause(false); });
    $('btn-restart').addEventListener('click', function () { Audio.play('click'); restartCurrentStage(); });
    $('btn-quit').addEventListener('click', function () { Audio.play('click'); quitCurrent(); });

    // shop / inventory modal
    document.querySelectorAll('.shop-toggle').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        Audio.unlock();
        openShop('shop');
      });
    });
    $('tab-shop').addEventListener('click', function () { Audio.unlock(); setShopTab('shop'); Audio.play('click'); });
    $('tab-inventory').addEventListener('click', function () { Audio.unlock(); setShopTab('inventory'); Audio.play('click'); });
    $('tab-modes').addEventListener('click', function () { Audio.unlock(); setShopTab('modes'); Audio.play('click'); });
    /* 상점 서브 카테고리 탭: 스킨 | 물감 | 장착 아이템 | 부가 기능 */
    document.querySelectorAll('#shop-subtabs .shop-subtab').forEach(function (b) {
      b.addEventListener('click', function () {
        Audio.unlock(); Audio.play('click');
        setShopSubTab(b.getAttribute('data-sub'));
      });
    });
    /* 인벤토리 — 물감 기본 색으로 되돌리기 */
    if ($('btn-paint-reset')) $('btn-paint-reset').addEventListener('click', function () { resetPaints(); });
    /* 스피드 랭킹 모달 */
    if ($('btn-rank-close')) $('btn-rank-close').addEventListener('click', function () { closeRanking(); });
    if ($('rank-modal')) $('rank-modal').addEventListener('pointerdown', function (e) { if (e.target === $('rank-modal')) closeRanking(); });
    if ($('btn-rank-name-save')) $('btn-rank-name-save').addEventListener('click', function () { Audio.unlock(); Audio.play('click'); saveRankName($('rank-name-input') ? $('rank-name-input').value : ''); });
    if ($('rank-name-input')) $('rank-name-input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); saveRankName($('rank-name-input').value); }
      e.stopPropagation();
    });
    if ($('btn-stages-modes')) $('btn-stages-modes').addEventListener('click', function () { Audio.unlock(); Audio.play('click'); openShop('modes'); });
    $('btn-shop-close').addEventListener('click', function () { closeShop(); });
    $('shop').addEventListener('pointerdown', function (e) { if (e.target === $('shop')) closeShop(); });
    $('btn-donate').addEventListener('click', function () { Audio.unlock(); donateClick(); });

    /* account settings (인벤토리 → 계정 설정 → 계정 연동) */
    $('btn-account').addEventListener('click', function () { Audio.unlock(); openAccount(); });
    $('btn-account-close').addEventListener('click', function () { closeAccount(); });
    $('account').addEventListener('pointerdown', function (e) { if (e.target === $('account')) closeAccount(); });
    $('btn-account-link').addEventListener('click', function () { Audio.unlock(); Audio.play('click'); showAccountMsg(''); setLinkMode('register'); setAccountView('link'); });
    $('btn-account-back').addEventListener('click', function () { Audio.play('click'); showAccountMsg(''); setAccountView('home'); });
    $('btn-mode-register').addEventListener('click', function () { Audio.play('click'); setLinkMode('register'); });
    $('btn-mode-login').addEventListener('click', function () { Audio.play('click'); setLinkMode('login'); });
    $('account-register-form').addEventListener('submit', function (e) { e.preventDefault(); Audio.unlock(); doRegister(); });
    $('account-login-form').addEventListener('submit', function (e) { e.preventDefault(); Audio.unlock(); doLogin(); });
    $('btn-sync-now').addEventListener('click', function () { Audio.unlock(); syncNow(); });
    $('btn-logout').addEventListener('click', function () { Audio.play('click'); doLogout(); });
    /* ---- v1.3.0 맞춤설정 (버튼 크기 설정 · 비밀번호 재설정) ---- */
    if ($('btn-customize')) $('btn-customize').addEventListener('click', function () { Audio.unlock(); openCustomize(); });
    if ($('btn-customize-back')) $('btn-customize-back').addEventListener('click', function () { Audio.play('click'); setAccountView('session'); });
    if ($('btn-customize-size')) $('btn-customize-size').addEventListener('click', function () { Audio.unlock(); toggleCustomizePanel('size'); });
    if ($('btn-customize-password')) $('btn-customize-password').addEventListener('click', function () { Audio.unlock(); toggleCustomizePanel('password'); });
    if ($('btnscale-range')) $('btnscale-range').addEventListener('input', function () { Audio.unlock(); setButtonScale(parseInt($('btnscale-range').value, 10)); });
    if ($('btnscale-minus')) $('btnscale-minus').addEventListener('click', function () { Audio.unlock(); Audio.play('click'); setButtonScale(buttonScaleValue() - 1); });
    if ($('btnscale-plus')) $('btnscale-plus').addEventListener('click', function () { Audio.unlock(); Audio.play('click'); setButtonScale(buttonScaleValue() + 1); });
    if ($('btnscale-reset')) $('btnscale-reset').addEventListener('click', function () { Audio.unlock(); Audio.play('click'); resetButtonScale(); });
    if ($('password-reset-form')) $('password-reset-form').addEventListener('submit', function (e) { e.preventDefault(); Audio.unlock(); changePassword(); });
    ['pw-current', 'pw-new', 'pw-confirm'].forEach(function (id) { if ($(id)) $(id).addEventListener('input', function () { setPwNote(''); }); });
    window.addEventListener('pagehide', flushPendingSave);

    bindHold($('tbtn-left'), 'left');
    bindHold($('tbtn-right'), 'right');
    bindHold($('tbtn-jump'), 'jump');
    bindHold($('tbtn-dash'), 'dash');

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && screen === 's-game' && Game.isActive() && !Game.isPaused() && !Game.isOver() && !Game.isCleared()) togglePause(true);
      if (!document.hidden) { pollInbox(); sendPresence(); }   /* 탭으로 돌아오면 새 쪽지 · 소식 · 접속 상태 확인 */
    });
    window.addEventListener('touchstart', function () {
      document.body.classList.add('touch-mode');
    }, { passive: true });
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      document.body.classList.add('touch-mode');
    }
  }

  /* =========================================================
     animation loops (title scene + stage thumbs)
     ========================================================= */
  function startTitleLoop() {
    const cv = $('title-canvas');
    const tctx = cv.getContext('2d');
    tctx.imageSmoothingEnabled = false;
    let last = 0;
    function tick(ts) {
      requestAnimationFrame(tick);
      if (screen !== 's-title') return;
      if (ts - last < 40) return;
      last = ts;
      TArt.drawTitleScene(tctx, ts / 1000);
    }
    requestAnimationFrame(tick);
  }
  function startThumbLoop() {
    setInterval(function () { drawStageThumbs(false); }, 130);
  }

  /* =========================================================
     v1.3.0 접속 중 표시 (presence) — 60초마다 · 탭이 보일 때만
     ========================================================= */
  function getClientId() {
    let id = '';
    try { id = localStorage.getItem(CLIENT_ID_KEY) || ''; } catch (e) { id = ''; }
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
      const part = function () { return Math.random().toString(36).slice(2, 10); };
      id = 'c_' + part() + part();
      try { localStorage.setItem(CLIENT_ID_KEY, id); } catch (e2) { /* storage unavailable */ }
    }
    return id;
  }
  function sendPresence() {
    const apiBase = accountApiBase();
    if (!apiBase) return Promise.resolve(false);
    const headers = { 'Content-Type': 'application/json' };
    if (account && account.token) headers['Authorization'] = 'Bearer ' + account.token;
    return fetch(apiBase + '/presence', {
      method: 'POST', headers: headers, body: JSON.stringify({ clientId: getClientId() })
    }).then(function (res) { return !!(res && res.ok); }).catch(function () { return false; });
  }
  function startPresence() {
    if (!accountApiBase()) return;
    sendPresence();
    if (presenceTimer) return;
    presenceTimer = setInterval(function () { if (!document.hidden) sendPresence(); }, PRESENCE_INTERVAL);
  }

  /* =========================================================
     init
     ========================================================= */
  function init() {
    wire();
    wireCustomUI();
    applyMute();
    applyButtonScale();
    refreshTitle();
    updateWalletUI(false);
    Game.setModes(activeModes());
    Game.setSkin(save.equipped || 'classic', levelOf(save.equipped || 'classic'));
    applyLookToGame();
    const gameCanvas = $('game');
    Game.init(gameCanvas, {
      onHud: updateHud,
      onTip: function (text) { showTip(text); },
      onCheckpoint: function (cp) { showToast('체크포인트! ' + cp.name, 'checkpoint'); },
      onCoin: function () { addWallet((COIN_RULES.perCoin || 1) + ((Game.getAbility() && Game.getAbility().coinBonus) || 0), { silent: false }); },
      onClear: function (result) { showResult(result); },
      onFail: function (result) { showResult(result); },
      onStageStart: onStageStart
    });
    startTitleLoop();
    startThumbLoop();
    startEditorLoop();
    setInterval(function () { if (shopOpen) paintShopPreviews(); }, 120);
    renderAccountUI();
    showScreen('s-title');
    updateInboxBell();
    startInboxPolling();
    startPresence();   /* 접속 중인 플레이어 수 표시용 (게스트 포함 · 60초마다) */
    /* 로그인 상태면 첫 로드부터 알림 요약을 확인한다. 비로그인 첫 방문은 알림통을 한 번 열면(auto) 12초 폴링 시작 */
    if (account && accountApiBase()) pollInbox();
    window.addEventListener('hashchange', function () {
      const r = parseSharedRoute();
      if (r) openSharedStage(r);
    });
    /* 공유 링크(#/<username>/<slot> 또는 ?stage=<username>/<slot>)로 들어오면 해당 스테이지 화면을 엽니다. */
    const sharedStart = parseSharedRoute();
    if (sharedStart) {
      openSharedStage(sharedStart);
    } else if (account && accountApiBase()) {
      /* 저장된 세션이 있으면 서버의 최신 진행 데이터를 조용히 받아옵니다 (다른 기기에서 바꾼 내용 반영).
         서버 URL 미설정 · 오프라인이어도 게임은 localStorage 만으로 정상 동작합니다. */
      pullSaveFromServer().then(function (out) {
        if (out && out.ok) renderAccountUI();
      });
    }
  }

  TOWER.UI = {
    init: init,
    screen: function () { return screen; },
    save: function () { return save; },
    resetSave: function () { save = defaultSave(); persist(); Game.setModes([]); Game.setSkin('classic', 1); applyLookToGame(); applyButtonScale(); refreshTitle(); updateWalletUI(false); if (screen === 's-stages') renderStageList(); if (shopOpen) renderShop(); },
    startStage: startStage,
    showScreen: showScreen,
    togglePause: togglePause,
    toggleMute: toggleMute,
    lastSnap: function () { return lastSnap; },
    openShop: openShop,
    closeShop: closeShop,
    toggleShop: toggleShop,
    buySkin: buySkin,
    equipSkin: equipSkin,
    buyPremium: buyPremiumClick,
    unlockPremium: unlockPremium,
    verifyPremiumCode: verifyPremiumCode,
    redeemApiBase: redeemApiBase,
    hashCode: DATA.hashCode,
    fuseSkin: fuseSkin,
    canFuse: canFuseSkin,
    copiesOf: copiesOf,
    levelOf: levelOf,
    abilityOf: abilityOf,
    wallet: function () { return save.wallet; },
    shopOpen: function () { return shopOpen; },
    shopTab: function () { return shopTab; },
    shopSubTab: function () { return shopSubTab; },
    setShopSubTab: setShopSubTab,
    /* 물감 · 장착 아이템 · 부가 기능 · 스피드 랭킹 — test/debug helpers */
    paints: PAINTS, items: ITEMS, addons: ADDONS, paintParts: PAINT_PARTS, itemSlots: ITEM_SLOTS,
    buyPaint: buyPaint, applyPaint: applyPaintToPart, resetPaints: resetPaints,
    buyItem: buyItem, equipItem: equipItem, unequipItem: unequipItem,
    installAddon: installAddon, hasAddon: hasAddon,
    resolvePaintPalette: resolvePaintPalette,
    openRanking: openRanking, closeRanking: closeRanking, saveRankName: saveRankName,
    submitServerRanking: submitServerRanking, fetchServerRanking: fetchServerRanking,
    rankState: function () { return { open: rankOpen, stageId: rankState.stageId, modeKey: rankState.modeKey, source: rankState.source, loading: rankState.loading, count: rankState.entries.length, note: rankState.note }; },
    /* game modes — test/debug helpers */
    activeModes: activeModes,
    currentModeKey: currentModeKey,
    progressFor: progressFor,
    toggleMode: toggleMode,
    modeBadgesHtml: modeBadgesHtml,
    modeNamesText: modeNamesText,
    modeState: function () {
      const key = currentModeKey();
      const prog = progressFor(key);
      return { activeModes: activeModes(), key: key, unlocked: prog.unlocked, cleared: STAGES.filter(function (st) { return prog.best[st.id] && prog.best[st.id].cleared; }).length };
    },
    skins: SKINS,
    donate: function () { return donateClick(); },
    buildDonateUrl: buildDonateUrl,
    /* account link (계정 연동) — test/debug helpers */
    accountState: function () {
      return {
        linked: !!account,
        username: account ? account.username : null,
        displayName: account ? account.displayName : null,
        lastSyncAt: account ? account.lastSyncAt : null,
        open: accountOpen,
        view: accountView,
        linkMode: linkMode,
        busy: accountBusy,
        dirty: accountDirty,
        apiBase: accountApiBase(),
        hasLocalProgress: hasLocalProgress()
      };
    },
    accountApiBase: accountApiBase,
    accountToken: function () { return account ? account.token : null; },
    openAccount: openAccount,
    closeAccount: closeAccount,
    syncNow: syncNow,
    pushSave: pushSaveToServer,
    pullSave: pullSaveFromServer,
    /* 나만의 스테이지 만들기 (보관소 · 에디터 · 공유 링크) — test/debug helpers */
    CUSTOM_CFG: CUSTOM_CFG,
    isAddonOn: isAddonOn, toggleAddon: toggleAddon, customVaultVisible: customVaultVisible,
    vaultState: function () {
      return { screen: screen, stages: vaultStages.map(function (s) { return Object.assign({}, s, { blocks: s.blocks.map(function (b) { return Object.assign({}, b); }) }); }), loaded: vaultLoaded, loading: vaultLoading, msg: vaultMsg.text, msgKind: vaultMsg.kind, deleteSlot: vaultDeleteSlot, maxSlots: CUSTOM_MAX_SLOTS };
    },
    openVault: openVault, loadVaultStages: loadVaultStages, createStageInSlot: createStageInSlot,
    deleteVaultStage: deleteVaultStage, playVaultStage: playVaultStage,
    editVaultStage: function (slot) { const rec = vaultStages.filter(function (s) { return s.slot === slot; })[0]; return rec ? openEditor(slot, rec) : false; },
    shareVaultStage: shareVaultStage,
    editorState: function () {
      return {
        open: screen === 's-editor', slot: editorSlot,
        title: editorData ? editorData.title : '', design: editorData ? editorData.design : '', bg: editorData ? editorData.bg : '',
        blocks: editorData ? editorData.blocks.map(function (b) { return Object.assign({}, b); }) : [],
        tool: editorTool, width: editorWidth, span: editorSpan, cam: editorCam,
        dirty: editorIsDirty(), saving: editorSaving, status: editorStatus.text, statusKind: editorStatus.kind, savedJson: editorSavedJson
      };
    },
    openEditor: openEditor, setEditorTool: setEditorTool, setEditorDesign: setEditorDesign, setEditorBg: setEditorBg,
    setEditorWidth: setEditorWidth, setEditorSpan: setEditorSpan, setEditorCam: setEditorCam,
    placeEditorBlock: placeEditorBlock, eraseEditorBlock: eraseEditorBlock,
    saveEditor: saveEditor, shareEditor: shareEditor, testPlayEditor: editorTestPlay, editorBack: editorBack,
    buildShareLink: buildShareLink,
    copyModalState: function () { return { open: copyOpen, link: copyLinkValue, input: $('copy-link-input') ? $('copy-link-input').value : '' }; },
    closeCopyModal: closeCopyModal,
    sharedState: function () { return { route: sharedRoute, stage: sharedStageRaw, loading: sharedLoading, msg: sharedMsg, screen: screen }; },
    openSharedStage: openSharedStage, parseSharedRoute: parseSharedRoute,
    customSource: function () { return currentCustomSource ? Object.assign({}, currentCustomSource) : null; },
    currentCustomStage: function () { return currentCustomStage; },
    restartCurrentStage: restartCurrentStage,
    /* 알림통 (쪽지함 · 업데이트 공지 · 미니 스테이지) — test/debug helpers */
    INBOX_CONFIG: INBOX,
    updateNotices: UPDATE_NOTICES,
    inboxState: function () {
      const toast = $('msg-toast');
      return {
        open: inboxOpen, tab: inboxTab, view: inboxView, mailTab: mailTab, alert: inboxAlert,
        seenNoticeId: inboxState.seenNoticeId, seenLocalVersion: inboxState.seenLocalVersion,
        seenMiniStageAt: inboxState.seenMiniStageAt, auto: inboxState.auto,
        summary: inboxSummary ? JSON.parse(JSON.stringify(inboxSummary)) : null,
        notices: inboxNotices.map(function (n) { return Object.assign({}, n); }),
        noticesServerCount: inboxNoticesServer.length,
        messages: {
          received: inboxMessages.received.map(function (m) { return Object.assign({}, m); }),
          sent: inboxMessages.sent.map(function (m) { return Object.assign({}, m); })
        },
        miniStages: inboxMiniStages.map(function (s) { return Object.assign({}, s, { blocks: (s.blocks || []).map(function (b) { return Object.assign({}, b); }) }); }),
        msg: inboxMsg.text, msgKind: inboxMsg.kind, baselineMsgId: inboxBaselineMsgId,
        toastVisible: !!(toast && !toast.hidden), toastText: toast ? toast.textContent : ''
      };
    },
    openInbox: openInbox, closeInbox: closeInbox, setInboxTab: setInboxTab, setMailTab: setMailTab,
    openCompose: openCompose, closeCompose: closeCompose, sendInboxMessage: sendInboxMessage,
    loadInboxMessages: loadInboxMessages, loadMiniStages: loadMiniStages, loadInboxNotices: loadInboxNotices,
    pollInbox: pollInbox, fetchInboxSummary: fetchInboxSummary, showMsgToast: showMsgToast,
    requestStageShare: requestStageShare, stageShareBadgeText: stageShareBadgeText,
    playMiniStage: playMiniStage, copyFromInlineButton: copyFromInlineButton,
    /* v1.3.0 맞춤설정 · 선물 · 신고 · 접속 표시 — test/debug helpers */
    buttonScale: function () { return buttonScaleValue(); },
    touchScaleFor: touchScaleFor,
    setButtonScale: setButtonScale, resetButtonScale: resetButtonScale,
    customizeState: function () {
      const v = buttonScaleValue();
      return { view: accountView, panel: customizePanel, scale: v, cssScale: touchScaleFor(v),
        cssVar: document.documentElement.style.getPropertyValue('--touch-scale'),
        pwBusy: pwBusy, pwNote: $('pw-reset-note') ? ($('pw-reset-note').hidden ? '' : $('pw-reset-note').textContent) : '' };
    },
    openCustomize: openCustomize, toggleCustomizePanel: toggleCustomizePanel, changePassword: changePassword,
    parseGiftInput: parseGiftInput, updateComposeCost: updateComposeCost, addComposeGift: addComposeGift,
    claimGift: claimGift,
    reportState: function () {
      return { menuOpen: $('report-menu') ? !$('report-menu').hidden : false,
        modalOpen: $('report-modal') ? !$('report-modal').hidden : false,
        targetId: reportTarget ? reportTarget.id : null, sending: reportSending,
        note: $('report-note') ? ($('report-note').hidden ? '' : $('report-note').textContent) : '' };
    },
    openReportMenuFor: openReportMenuFor, openReportModal: openReportModal, closeReportMenu: closeReportMenu,
    closeReportModal: closeReportModal, submitReport: submitReport, isProtectedSender: isProtectedSender,
    getClientId: getClientId, sendPresence: sendPresence
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
