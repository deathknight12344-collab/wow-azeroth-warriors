'use strict';

// ================= 遊戲核心狀態（7200px 8 波超長長廊＋3 場王前菁英戰） =================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const WAVE_TRIGGERS = [0, 880, 1760, 2640, 3520, 4400, 5280, 5700];

const G = {
  mode: 'campaign', // 'campaign' | 'bossrush' | 'endless'
  pickMode: 'main', // 'main' | 'partner'
  state: 'lobby',
  qaGod: false,
  qaSpeed: false,
  qaBossJump: false,
  aiCoopSim: false,
  p2AiTakeover: false,
  player2: null,
  ultStrikes: [],
  stageIdx: 0,
  bossRushIdx: 0,
  endlessWave: 1,
  bossRushList: STAGES.filter(s => s.boss),
  stageLen: 7200,
  camX: 0,
  waveIndex: 0,
  waveSubSpawned: false,
  waveLocked: false,
  lockMinX: 0,
  lockMaxX: 1280,
  bossSpawned: false,
  bossClearTimer: 0,
  shrinesDone: {},
  rogueContext: 'stage',
  activeAffix: null,
  hitstop: 0,
  slowMoTimer: 0,
  flashAlpha: 0,
  flashColor: '#ffffff',
  combo: 0,
  maxComboRun: 0,
  comboTimer: 0,
  multiKill: 0,
  multiKillTimer: 0,
  feverTimer: 0,
  bountyTimer: 0,
  bountyActive: false,
  kills: 0,
  earnedHonor: 0,
  gold: 0,
  nextStageGear: [],
  activeStageGear: [],
  totalDamage: 0,
  runSeconds: 0,
  armorBreaks: 0,
  perfectCount: 0,
  achievements: {},
  lastHudTime: 0,
  allyCd: 0,
  allyUnit: null,
  fountains: [],
  buffs: null,
  player: null,
  enemies: [],
  props: [],
  drops: [],
  projectiles: [],
  hazards: [],
  vfxList: [],
  floatTexts: [],
  rogueChoices: [],
  roguePickedIdx: -1,
  stance: 'berserk', // 'berserk' | 'defense'
  tauntCd: 0,
  banners: [],
  totems: [],
  weatherParticles: [],
  merchantDone: false,
  merchantPickedIdx: -1,
  propsBrokenRun: 0,
  allyCallsRun: 0,
  damageTakenRun: 0,
  runQuest: null,
  runQuestDone: false,
  // v2.1 RPG 懸賞、撞牆、3D 地形障礙與前景視差粒子
  battleQuests: [],
  wallSlamsRun: 0,
  obstacles: [],
  fgParticles: [],
  // v2.2 魔王專屬機制、雙人合體無雙、MVP 統計與長廊隨機奇遇
  bossMechs: [],
  activeMechHint: '',
  activeMechHintTimer: 0,
  coopUltWindow: { ownerSlot: 0, timer: 0 },
  resonanceTimer: 0,
  resonanceCount: 0,
  resonanceBanner: '',
  coopStats: {
    p1: { damage: 0, breaks: 0, kills: 0, maxCombo: 0, curCombo: 0 },
    p2: { damage: 0, breaks: 0, kills: 0, maxCombo: 0, curCombo: 0 }
  },
  encounterTriggered: false,
  encounterWave: 2,
  captiveCage: null,
  captiveNpc: null,
  // v2.4 純本地街機打擊頓幀／鏡頭震動（絕不寫入網路快照）
  visualHitstop: 0,
  shakeAmp: 0,
  shakeX: 0,
  shakeY: 0,
  bossFightStartSec: 0,
  _clientResShakeDone: false
};

// ================= v2.1 離屏預繪稀有度光環（純漸層繪製） =================
function createRarityAuraCanvas(r, g, b) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 72;
  const gctx = c.getContext && c.getContext('2d');
  if (!gctx) return c;
  const grad = gctx.createRadialGradient(80, 36, 8, 80, 36, 76);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.55)`);
  grad.addColorStop(0.55, `rgba(${r},${g},${b},0.28)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  gctx.fillStyle = grad;
  gctx.beginPath();
  gctx.ellipse(80, 36, 76, 32, 0, 0, Math.PI * 2);
  gctx.fill();
  gctx.strokeStyle = `rgba(${r},${g},${b},0.82)`;
  gctx.lineWidth = 2.5;
  gctx.beginPath();
  gctx.ellipse(80, 36, 56, 22, 0, 0, Math.PI * 2);
  gctx.stroke();
  return c;
}
const epicAuraCanvas = createRarityAuraCanvas(192, 132, 252);
const legendaryAuraCanvas = createRarityAuraCanvas(251, 146, 60);

// v2.4 離屏預繪榮耀稱號腳底光環（純漸層繪製）
const _titleAuraCache = {};
function createTitleAuraCanvas(r, g, b) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas');
  c.width = 180;
  c.height = 80;
  const gctx = c.getContext && c.getContext('2d');
  if (!gctx) return c;
  const grad = gctx.createRadialGradient(90, 40, 12, 90, 40, 84);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.28)`);
  grad.addColorStop(0.55, `rgba(${r},${g},${b},0.10)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  gctx.fillStyle = grad;
  gctx.beginPath();
  gctx.ellipse(90, 40, 84, 34, 0, 0, Math.PI * 2);
  gctx.fill();
  gctx.strokeStyle = `rgba(${r},${g},${b},0.36)`;
  gctx.lineWidth = 1.5;
  gctx.beginPath();
  gctx.ellipse(90, 40, 68, 26, 0, 0, Math.PI * 2);
  gctx.stroke();
  return c;
}
function getTitleAuraCanvas(titleDef) {
  if (!titleDef || !titleDef.id) return null;
  if (_titleAuraCache[titleDef.id]) return _titleAuraCache[titleDef.id];
  const rgb = Array.isArray(titleDef.rgb) ? titleDef.rgb : [250, 204, 21];
  const c = createTitleAuraCanvas(rgb[0], rgb[1], rgb[2]);
  _titleAuraCache[titleDef.id] = c;
  return c;
}

// v2.4 純本地視覺回饋：打擊頓幀（30~55ms）與微幅鏡頭座標震動（不影響網路快照）
function triggerImpactFeedback(hitstopMs, shakeAmp) {
  if (typeof userSettings !== 'undefined' && !userSettings.impactFeedback) return false;
  const hsSec = Math.max(0.030, Math.min(0.055, (hitstopMs || 40) / 1000));
  G.visualHitstop = Math.max(G.visualHitstop || 0, hsSec);
  const nextAmp = Math.min(12, Math.max(0, shakeAmp || 0));
  G.shakeAmp = Math.max(G.shakeAmp || 0, nextAmp);
  if (G.shakeAmp > 0) {
    G.shakeX = (Math.random() * 2 - 1) * G.shakeAmp;
    G.shakeY = (Math.random() * 2 - 1) * G.shakeAmp * 0.7;
  }
  return true;
}

function decayImpactFeedback(dt) {
  const d = Math.max(0, dt || 0);
  if ((G.visualHitstop || 0) > 0) {
    G.visualHitstop = Math.max(0, G.visualHitstop - d);
  }
  if ((G.shakeAmp || 0) > 0) {
    G.shakeAmp = Math.max(0, G.shakeAmp - d * 28);
    if (G.shakeAmp <= 0.05) {
      G.shakeAmp = 0;
      G.shakeX = 0;
      G.shakeY = 0;
    } else {
      G.shakeX = (Math.random() * 2 - 1) * G.shakeAmp;
      G.shakeY = (Math.random() * 2 - 1) * G.shakeAmp * 0.7;
    }
  } else {
    G.shakeX = 0;
    G.shakeY = 0;
  }
}

function resetImpactFeedback() {
  G.visualHitstop = 0;
  G.hitstop = 0;
  G.shakeAmp = 0;
  G.shakeX = 0;
  G.shakeY = 0;
}

function getDiff() { return DIFFICULTIES[saveData.difficulty] || DIFFICULTIES.normal; }

function getComboRankInfo(c) {
  if (c >= 55) return { rank: 'SSS', color: '#ff6b6b', dmgMul: 1.35, honorMul: 1.5 };
  if (c >= 35) return { rank: 'S', color: '#ffd43b', dmgMul: 1.25, honorMul: 1.35 };
  if (c >= 22) return { rank: 'A', color: '#ffa94d', dmgMul: 1.18, honorMul: 1.2 };
  if (c >= 12) return { rank: 'B', color: '#69db7c', dmgMul: 1.10, honorMul: 1.1 };
  if (c >= 5)  return { rank: 'C', color: '#74c0fc', dmgMul: 1.05, honorMul: 1.05 };
  return { rank: 'D', color: '#ced4da', dmgMul: 1.0, honorMul: 1.0 };
}

function unlockAchievement(id, title, bonusHonor) {
  if (G.achievements[id]) return;
  G.achievements[id] = true;
  G.earnedHonor += bonusHonor;
  audio.playSfx('sfx_multikill');
  showToast(`🏅 成就解鎖：【${title}】軍功 +${bonusHonor}！`);
}

function resetBuffs() {
  G.buffs = {
    atkMul: 1, hpMul: 1, spdMul: 1, rangeMul: 1,
    critAdd: 0, critDmg: 1.85, bossDmgMul: 1, armorDmgMul: 1,
    lifesteal: 0, dmgReduce: 0, mpRegenMul: 1,
    rageMul: 1, ultMul: 1, allyCdMul: 1, cdRate: 1,
    chainLightning: false, bonusLoot: false
  };
}

function currentStageDef() {
  if (G.mode === 'bossrush') return G.bossRushList[G.bossRushIdx] || G.bossRushList[0];
  if (G.mode === 'endless') return STAGES[(G.endlessWave - 1) % STAGES.length];
  return STAGES[G.stageIdx] || STAGES[0];
}

function createPlayer(heroId, slot) {
  const isP2 = (slot === 2);
  const h = HEROES.find(x => x.id === (heroId || saveData.selectedHero)) || HEROES[0];
  const partner = HEROES.find(x => x.id === saveData.partnerHero) || HEROES[1];
  const syn = getSynergy(h, partner);
  const t = saveData.talents;
  const b = G.buffs;
  const mLv = getHeroMasteryLv(h.id);
  const gearBonuses = computeEquippedBonuses();
  const rpgInfo = getHeroRpgInfo(h.id);
  const maxHp = Math.round((h.hp + rpgInfo.hpAdd + gearBonuses.hp) * (1 + t.t_hp * 0.10 + (mLv - 1) * 0.03 + syn.hpBonus + (gearBonuses.hpPct || 0)) * b.hpMul);
  const startRage = G.qaBossJump ? 100 : (saveData.selectedTrinket === 'tr_darkmoon' ? 60 : 20);
  return {
    slot: isP2 ? 2 : 1,
    def: h,
    partnerDef: partner,
    synergy: syn,
    gearBonuses,
    rpgInfo,
    x: isP2 ? 155 : 210, y: isP2 ? 590 : 545, z: 0, vz: 0,
    facing: 1,
    hp: maxHp, maxHp,
    mp: 100, maxMp: 100,
    rage: startRage, maxRage: 100,
    downed: false,
    reviveProg: 0,
    bleedoutTimer: 0,
    iceTombTimer: 0,
    iceTombHp: 0,
    cds: { wep2: 0, wep3: 0, wep4: G.qaBossJump ? 0 : 8.0 },
    state: 'idle', // 'idle' | 'windup' | 'strike' | 'dodge' | 'guard'
    stateTimer: 0,
    guardWindow: 0,
    chargeTime: 0,
    charging: false,
    comboStep: 0,
    comboReset: 0,
    invuln: 0,
    hurtRecoverTimer: 0,
    dashAttackWindow: 0,
    hitFlash: 0,
    perfectCounterReady: false,
    paladinBubbleUsed: false,
    malfRegenTimer: 0,
    legendary: null,
    legendaryTimer: 0,
    stridePhase: 0,
    activeAttackType: 'wep1'
  };
}

function applyActiveStageGear() {
  G.activeStageGear = G.nextStageGear.slice();
  G.nextStageGear = [];
  if (G.activeStageGear.length > 0 && G.player) {
    const p = G.player;
    const wItem = SHOP_WEAPONS.find(w => G.activeStageGear.includes(w.id));
    if (wItem) {
      const leg = LEGENDARY_ITEMS.find(l => l.key === wItem.legKey);
      if (leg) {
        p.legendary = leg;
        p.legendaryTimer = (wItem.id === 'w_sulfuras' ? 22 : 20);
      }
    }
    if (G.activeStageGear.includes('s_fury')) {
      p.rage = p.maxRage;
      G.allyCd = 0;
    }
    showToast(`🎒 整備武器與技能已於本關生效（共 ${G.activeStageGear.length} 項）！`);
  }
}

// ================= v2.1 2.5D 軟體繪製 3D 立體地形障礙與撞牆機制 =================
function generateStageObstacles(st, mode) {
  const list = [];
  const bgId = (st && st.bg) || '';
  const isIce = /icc|frozen|naxx|ulduar/.test(bgId);
  const isFel = /bt_|nighthold|hyjal|sunwell/.test(bgId);
  const hazardKind = isIce ? 'frost_zone' : 'lava_rift';
  const solidKinds = isIce ? ['pillar', 'pillar', 'barricade'] : (isFel ? ['pillar', 'barricade', 'pillar'] : ['pillar', 'barricade', 'pillar']);
  const count = (mode === 'campaign') ? 5 : 2;
  const xs = (mode === 'campaign')
    ? [1220, 2320, 3260, 4680, 5680]
    : [490, 890];
  const ys = [490, 595, 535, 485, 590];
  for (let i = 0; i < count; i++) {
    const isHazard = (mode === 'campaign' && (i === 1 || i === 3));
    const kind = isHazard ? hazardKind : solidKinds[i % solidKinds.length];
    const w = isHazard ? 156 : (kind === 'barricade' ? 116 : 74);
    const d = isHazard ? 64 : (kind === 'barricade' ? 42 : 44);
    const h = isHazard ? 0 : (kind === 'barricade' ? 68 : 138);
    list.push({
      id: 'obs_' + i,
      kind,
      solid: !isHazard,
      theme: isIce ? 'ice' : (isFel ? 'fel' : 'molten'),
      x: xs[i],
      y: ys[i],
      w,
      d,
      h,
      hitFlash: 0
    });
  }
  return list;
}

function resolveObstacleCollision(ent, obstacles, isEnemy) {
  if (!ent || !Array.isArray(obstacles) || obstacles.length === 0) return { collided: false, wallSlam: false, slamDmg: 0 };
  ent._terrainSlow = 1.0;
  let collided = false;
  let wallSlam = false;
  let slamDmg = 0;
  const erx = isEnemy ? 26 : 24;
  const ery = isEnemy ? 16 : 15;
  // v2.2.1：兩輪推出檢查，避免被夾在兩根相鄰石柱間時推出 A 又陷進 B 而來回抖動
  for (let pass = 0; pass < 2; pass++) {
    let movedThisPass = false;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (!obs) continue;
    const hw = obs.w * 0.5 + erx;
    const hd = obs.d * 0.5 + ery;
    const dx = ent.x - obs.x;
    const dy = ent.y - obs.y;
    const ox = hw - Math.abs(dx);
    const oy = hd - Math.abs(dy);
    if (ox > 0 && oy > 0) {
      if (!obs.solid) {
        ent._terrainSlow = 0.65;
        continue;
      }
      collided = true;
      movedThisPass = true;
      if (ox <= oy) {
        ent.x += dx >= 0 ? ox : -ox;
      } else {
        ent.y += dy >= 0 ? oy : -oy;
      }
      // v2.2.1：冷卻 ≥ 暈眩時間，且暈眩中不重觸發，避免被反覆撞牆無限暈眩
      if (isEnemy && !ent.dead && Math.abs(ent.vx || 0) >= 135 && (ent.wallSlamCd || 0) <= 0 && (ent.stunTimer || 0) <= 0) {
        wallSlam = true;
        ent.wallSlamCd = 2.2;
        obs.hitFlash = 0.25;
        ent.vx = -ent.vx * 0.35;
        ent.stunTimer = Math.max(ent.stunTimer || 0, 1.5);
        const rawSlam = Math.round(ent.maxHp * 0.25);
        slamDmg = (ent.kind === 'boss' && ent.barHp) ? Math.min(rawSlam, Math.round(ent.barHp * 0.16)) : rawSlam;
        ent.hp = Math.max(1, ent.hp - slamDmg);
        ent.hitFlash = 0.22;
        if (typeof G !== 'undefined') {
          G.totalDamage += slamDmg;
          G.wallSlamsRun = (G.wallSlamsRun || 0) + 1;
        }
        if (typeof saveData !== 'undefined') {
          saveData.totalWallSlams = (saveData.totalWallSlams || 0) + 1;
          if (typeof checkAndUnlockTitles === 'function') checkAndUnlockTitles();
          if (typeof persistSave === 'function') persistSave();
        }
        triggerImpactFeedback(48, 8);
        if (typeof audio !== 'undefined' && audio.playSfx) audio.playSfx('sfx_shield_break');
        if (typeof spawnVfx === 'function') spawnVfx('vfx_crit_slash', ent.x, ent.y - 75, 190, 0.32, true);
        if (typeof spawnFloatText === 'function') spawnFloatText(`💥 WALL SLAM! +${slamDmg}`, ent.x, ent.y - 175, '#fb923c', true);
      }
    }
  }
    if (!movedThisPass) break;
  }
  return { collided, wallSlam, slamDmg };
}

// v2.2.1：判斷點位是否落在實心 3D 障礙物（石柱／路障）內
function isPointInSolidObstacle(x, y, rx, ry) {
  if (!Array.isArray(G.obstacles)) return false;
  for (let i = 0; i < G.obstacles.length; i++) {
    const obs = G.obstacles[i];
    if (!obs || !obs.solid) continue;
    if (Math.abs(x - obs.x) < obs.w * 0.5 + (rx || 0) && Math.abs(y - obs.y) < obs.d * 0.5 + (ry || 0)) return true;
  }
  return false;
}

// v2.2.1：在戰區與車道範圍內，找出最接近目標、且不在石柱內的生成點（找不到則回傳原點）
function findFreeSpawnSpot(x, y, rx, ry, minX, maxX, minY, maxY) {
  const clampX = (v) => Math.max(minX, Math.min(maxX, v));
  const clampY = (v) => Math.max(minY, Math.min(maxY, v));
  const sx = clampX(x), sy = clampY(y);
  if (!isPointInSolidObstacle(sx, sy, rx, ry)) return { x: sx, y: sy };
  for (let r = 1; r <= 8; r++) {
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2;
      const cx = clampX(sx + Math.cos(ang) * r * 70);
      const cy = clampY(sy + Math.sin(ang) * r * 40);
      if (!isPointInSolidObstacle(cx, cy, rx, ry)) return { x: cx, y: cy };
    }
  }
  return { x: sx, y: sy };
}

function initStage(keepPlayerProgress) {
  const st = currentStageDef();
  G.stageLen = (G.mode === 'bossrush' || G.mode === 'endless') ? 1360 : 7200;
  G.camX = 0;
  G.waveIndex = 0;
  G.waveSubSpawned = false;
  G.waveLocked = false;
  G.bossSpawned = false;
  G.bossClearTimer = 0;
  G.shrinesDone = {};
  G.merchantDone = false;
  G.banners = [];
  G.totems = [];
  G.p2AiTakeover = false;
  G.bossMechs = [];
  G.activeMechHint = '';
  G.activeMechHintTimer = 0;
  G.coopUltWindow = { ownerSlot: 0, timer: 0 };
  G.resonanceTimer = 0;
  G.resonanceBanner = '';
  G.encounterTriggered = false;
  G.encounterWave = 2 + Math.floor(Math.random() * 4); // 第 3~6 波隨機觸發 1 次
  G.captiveCage = null;
  G.captiveNpc = null;
  G.tauntCd = 0;
  G.bountyActive = false;
  if (!keepPlayerProgress) {
    G.propsBrokenRun = 0;
    G.allyCallsRun = 0;
    G.damageTakenRun = 0;
    G.wallSlamsRun = 0;
    G.battleQuests = generateBattleQuests();
    G.runQuest = G.battleQuests[0] || RUN_QUESTS[0];
    G.runQuestDone = false;
  }
  // 2.5D 3D 立體地形障礙生成（4~6 個長廊障礙／減速裂谷）
  G.obstacles = generateStageObstacles(st, G.mode);
  // Dynamic Raid Weather particles (v1.4 #10) + Foreground parallax particles (v2.1)
  G.weatherParticles = [];
  G.fgParticles = [];
  const bgId = st.bg || '';
  const wType = /icc|frozen|naxx|ulduar/.test(bgId) ? 'snow' : (/bt_|nighthold|hyjal|sunwell/.test(bgId) ? 'fel' : (/aq40|ulduar|naxx/.test(bgId) ? 'shadow' : 'ember'));
  for (let wi = 0; wi < 34; wi++) {
    G.weatherParticles.push({
      type: wType,
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H,
      vx: wType === 'snow' ? (-35 - Math.random() * 45) : (wType === 'fel' ? (12 - Math.random() * 24) : (25 + Math.random() * 35)),
      vy: wType === 'snow' ? (75 + Math.random() * 65) : (-35 - Math.random() * 45),
      sz: 2 + Math.random() * 3.5
    });
  }
  for (let fi = 0; fi < 22; fi++) {
    G.fgParticles.push({
      type: wType,
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H,
      vx: wType === 'snow' ? (-95 - Math.random() * 75) : (wType === 'fel' ? (22 - Math.random() * 44) : (48 + Math.random() * 52)),
      vy: wType === 'snow' ? (110 + Math.random() * 80) : (-45 - Math.random() * 55),
      sz: 3.5 + Math.random() * 4.5,
      depth: 1.25 + Math.random() * 0.6
    });
  }
  G.bountyTimer = 0;
  G.allyCd = 0;
  G.allyUnit = null;
  G.enemies = [];
  G.props = [];
  G.drops = [];
  G.projectiles = [];
  G.hazards = [];
  G.vfxList = [];
  G.floatTexts = [];
  G.hitstop = 0;
  G.visualHitstop = 0;
  G.shakeAmp = 0;
  G.shakeX = 0;
  G.shakeY = 0;
  G.bossFightStartSec = 0;
  G._clientResShakeDone = false;
  G.slowMoTimer = 0;
  G.flashAlpha = 0;

  // 隨機大秘境詞綴（遊戲性 #9）
  G.activeAffix = (saveData.affixEnabled && G.mode === 'campaign')
    ? AFFIXES[(st.id + Math.floor(Math.random() * AFFIXES.length)) % AFFIXES.length]
    : null;

  G.ultStrikes = [];
  if (!keepPlayerProgress || !G.player) {
    G.player = createPlayer(saveData.selectedHero, 1);
  } else {
    const prevHpRatio = Math.max(0.45, G.player.hp / G.player.maxHp);
    const prevRage = G.player.rage;
    G.player = createPlayer(saveData.selectedHero, 1);
    G.player.hp = Math.min(G.player.maxHp, Math.round(G.player.maxHp * Math.min(1, prevHpRatio + 0.10)));
    G.player.rage = Math.max(prevRage, 15);
  }
  if (NET.isCoopActive()) {
    const p2Id = (NET.role === 'host' && NET.connected)
      ? NET.p2HeroId
      : (saveData.partnerHero && saveData.partnerHero !== saveData.selectedHero ? saveData.partnerHero : (HEROES.find(x => x.id !== saveData.selectedHero) || HEROES[1]).id);
    G.player2 = createPlayer(p2Id, 2);
    const av2 = document.getElementById('hudAvatarP2');
    const h2 = G.player2.def;
    if (av2) av2.src = (h2.portrait && window.GAME_ASSETS && window.GAME_ASSETS[h2.portrait]) ? window.GAME_ASSETS[h2.portrait] : ((window.GAME_ASSETS && window.GAME_ASSETS[h2.id + '_idle']) || '');
    const nm2 = document.getElementById('hudHeroNameP2');
    if (nm2) nm2.textContent = (G.aiCoopSim && !NET.connected ? 'AI ' : 'P2 ') + h2.name;
  } else {
    G.player2 = null;
  }

  // 7200px 硬派長廊精簡為 7 個互動場景物（稀缺補給平衡，保留爆裂火盆與寒冰晶簇）
  const propCount = (G.mode === 'campaign') ? 7 : 2;
  const altProps = ['wow_prop_barrel', 'wow_prop_iron_crate', 'wow_prop_fel_brazier', 'wow_prop_ice_crystal'];
  for (let i = 0; i < propCount; i++) {
    const px = (G.mode === 'campaign') ? (680 + i * 900) : (420 + i * 500);
    const py = LANE_TOP + 45 + ((i * 83) % (LANE_BOTTOM - LANE_TOP - 90));
    const pKey = (i % 3 === 1) ? 'wow_prop_fel_brazier' : ((i % 3 === 2) ? 'wow_prop_ice_crystal' : (st.prop || altProps[0]));
    const isChest = (G.mode === 'campaign' && i === 3);
    G.props.push({ id: 'prop_' + i, key: isChest ? 'wow_prop_iron_crate' : pKey, isChest, x: px, y: py, hp: isChest ? 140 : 100, maxHp: isChest ? 140 : 100, hitFlash: 0, broken: false });
  }

  // 長廊中段僅保留 1 座神聖治療噴泉
  G.fountains = (G.mode === 'campaign') ? [
    { x: 3650, y: 535, used: false }
  ] : [];

  const h = G.player.def;
  const av = document.getElementById('hudAvatar');
  if (av) av.src = (h.portrait && window.GAME_ASSETS && window.GAME_ASSETS[h.portrait]) ? window.GAME_ASSETS[h.portrait] : ((window.GAME_ASSETS && window.GAME_ASSETS[h.id + '_idle']) || '');
  const nm = document.getElementById('hudHeroName');
  if (nm) nm.textContent = h.name;
  const stTitle = document.getElementById('hudStageTitle');
  if (stTitle) {
    stTitle.textContent = G.mode === 'bossrush'
      ? `Boss Rush ${G.bossRushIdx + 1}/${G.bossRushList.length}｜${st.name}`
      : (G.mode === 'endless' ? `🌀 無盡潮水 第 ${G.endlessWave} 波｜${st.name}` : `第 ${st.id} 關｜${st.name}（${getDiff().name}）`);
  }

  // 套用戰間軍需整備營地購買之「下一關武器與技能」（v1.5 / v1.9 無盡模式共用）
  applyActiveStageGear();

  if (typeof ASSETS_LOADER !== 'undefined') ASSETS_LOADER.ensureStageAssets(st, G.mode);
  if (G.mode === 'bossrush' || (G.mode === 'endless' && G.endlessWave >= 5)) { audio.playRealBgm('boss_enrage', st.bossBgm || 'bgm_16_final_overload'); } else { audio.playRealBgm(st.realBgm || 'raid_general', st.bgm); }

  if (G.mode === 'bossrush' || G.qaBossJump) {
    jumpDirectToBoss();
  } else if (G.mode === 'endless') {
    spawnEndlessWave();
  } else {
    spawnWave(0);
  }
  updateHudDom(true);
}

function spawnMob(mobKey, x, y, scale, kind, aura) {
  const st = currentStageDef();
  const diff = getDiff();
  const isBounty = (kind === 'bounty');
  const isGoblin = (kind === 'goblin');
  const isElite = (kind === 'elite' || isBounty);
  const affixHp = (G.activeAffix && G.activeAffix.id === 'fortified') ? 1.2 : 1.0;
  const hpBase = isGoblin ? (950 + st.id * 140) : (isBounty ? (2100 + st.id * 380) : (isElite ? (1550 + st.id * 300) : (520 + st.id * 94)));
  const atkBase = isElite ? (98 + st.id * 11.2) : (48 + st.id * 6.8);
  const cs = getCoopScale();
  const maxHp = Math.round(hpBase * scale * diff.hpMul * affixHp * cs.mobHpMul);
  const maxArmor = isElite ? Math.round((560 + st.id * 90) * diff.hpMul * cs.bossArmorMul * 0.65) : 0;
  const eliteAura = isElite ? (aura || ['vamp', 'frost', 'frenzy'][Math.floor(Math.random() * 3)]) : null;

  G.enemies.push({
    kind: isGoblin ? 'goblin' : (isBounty ? 'bounty' : (isElite ? 'elite' : 'mob')),
    key: mobKey,
    aura: eliteAura,
    name: isGoblin ? '💰 哥布林藏寶小鬼' : (isBounty ? '🎯 懸賞賞金領主' : (isElite ? '團本菁英統領' : '團本守衛')),
    x, y, z: 0, vz: 0, vx: 0,
    facing: -1,
    hp: maxHp, maxHp,
    armor: maxArmor, maxArmor,
    atk: Math.round(atkBase * diff.atkMul * cs.atkMul * (G.activeAffix && G.activeAffix.id === 'bolster' ? 1.12 : 1)),
    weakTimer: 0,
    spd: isGoblin ? 245 : (isElite ? 208 : (168 + Math.random() * 48)),
    range: (mobKey === 'wow_side_mob_valkyr') ? 230 : (isElite ? 168 : 118),
    rangedMob: (mobKey === 'wow_side_mob_valkyr' || isElite),
    state: 'idle',
    stateTimer: 0,
    aiCd: 0.38 + Math.random() * 0.52,
    hitFlash: 0,
    stunTimer: 0,
    freezeTimer: 0,
    burnTimer: 0,
    chillTimer: 0,
    shockTimer: 0,
    poisonTimer: 0,
    scale: isGoblin ? 0.78 : (isBounty ? 1.32 : (isElite ? 1.24 : 0.92)),
    stridePhase: Math.random() * 6,
    dead: false,
    enteredArena: false,
    spawnAge: 0
  });
}

function spawnBoss() {
  if (G.bossSpawned) return;
  G.bossSpawned = true;
  G.bossFightStartSec = G.runSeconds || 0;
  const st = currentStageDef();
  const diff = getDiff();
  const isRealBoss = !!st.boss;
  const key = isRealBoss ? st.boss : st.eliteBoss;
  // 3 條獨立血條（P1 紫條 → P2 橙條 → P3 紅條），結合雙人 3.5× 難度縮放！
  const cs = getCoopScale();
  const barHp = Math.round(((isRealBoss ? 3200 : 2200) + st.id * 560) * diff.hpMul * cs.bossHpMul);
  const totalBossHp = barHp * 3;
  const bossArmor = Math.round((1050 + st.id * 155) * diff.hpMul * cs.bossArmorMul);
  const bossAtk = Math.round((104 + st.id * 13) * diff.atkMul * cs.atkMul);
  const bx = Math.min(G.stageLen - 220, G.camX + CANVAS_W - 210);

  G.enemies.push({
    kind: 'boss',
    isThreeFrame: isRealBoss,
    key,
    name: st.bossName,
    vfx: st.bossVfx || 'vfx_fire_explosion',
    x: bx, y: 545, z: 0, vz: 0, vx: 0,
    facing: -1,
    hp: totalBossHp, maxHp: totalBossHp,
    barHp: barHp,
    phase: 1, // 1: 紫條 ×3 | 2: 橙條 ×2 | 3: 紅條 ×1
    armor: bossArmor, maxArmor: bossArmor,
    atk: bossAtk,
    spd: 210 + Math.min(72, st.id * 3.0),
    range: 192,
    state: 'idle',
    stateTimer: 0,
    aiCd: 0.85,
    hazardCd: 4.0,
    specialCd: 5.2,
    sigMech: (typeof BOSS_MECHANICS !== 'undefined' && BOSS_MECHANICS[key]) ? BOSS_MECHANICS[key] : null,
    sigMechCd: 4.5,
    sonsTriggered: false,
    phaseInvuln: 0,
    weakTimer: 0,
    hitFlash: 0,
    stunTimer: 0,
    freezeTimer: 0,
    burnTimer: 0, chillTimer: 0, shockTimer: 0, poisonTimer: 0,
    scale: isRealBoss ? 1.50 : 1.34,
    stridePhase: 0,
    telegraph: false,
    phase2: false,
    enrageBgmTriggered: false,
    dead: false,
    enteredArena: true,
    spawnAge: 0
  });

  for (let i = 0; i < 4; i++) {
    spawnMob(st.mobs[i % st.mobs.length], bx - 140 + (i % 2) * 90, LANE_TOP + 40 + i * 62, 0.95, 'mob');
  }

  audio.playSfx('sfx_boss_horn');
  const _bossBgmKey = (G.mode === 'bossrush' || (G.mode === 'endless' && G.endlessWave >= 5)) ? 'boss_enrage' : 'raid_scourge_boss1';
  audio.playRealBgm(_bossBgmKey, st.bossBgm || 'bgm_09_icecrown_citadel');
  if (NET.role === 'host' && NET.connected) NET.send({ type: 'bgm', id: _bossBgmKey });
  showToast(`⚠️ 魔王降臨：${st.bossName}！善用彈反與蓄力重擊破甲！`);
  updateHudDom(true);
}

function spawnEndlessWave() {
  const st = currentStageDef();
  G.waveLocked = true;
  G.lockMinX = 0;
  G.lockMaxX = G.stageLen;
  G.bossSpawned = false;
  const titleEl = document.getElementById('hudStageTitle');
  if (titleEl) titleEl.textContent = `無盡潮水 第 ${G.endlessWave} 波・${st.name}`;
  if (G.endlessWave % 3 === 0) {
    spawnBoss();
  } else {
    const cnt = 8 + G.endlessWave * 2;
    for (let i = 0; i < cnt; i++) {
      spawnMob(st.mobs[i % st.mobs.length], (i % 2 === 0 ? 1280 : 60), LANE_TOP + 40 + Math.random() * 220, 1 + G.endlessWave * 0.08, i === 0 ? 'elite' : 'mob');
    }
    audio.playRealBgm(G.endlessWave >= 5 ? 'boss_enrage' : (st.realBgm || 'raid_general'), st.bgm || 'bgm_wow_arcade_molten');
    showToast(`🌀 無盡潮水第 ${G.endlessWave} 波來襲！`);
    updateHudDom(true);
  }
}

// 8 大戰區波次編排：含王前 3 場菁英級小兵硬仗（Wave 2、Wave 4、Wave 6）
function spawnWave(idx) {
  const st = currentStageDef();
  G.waveIndex = idx;
  G.waveSubSpawned = false;
  G.waveLocked = true;
  G.lockMinX = Math.max(0, G.camX);
  G.lockMaxX = Math.min(G.stageLen, G.lockMinX + CANVAS_W);

  if (idx >= 7) {
    spawnBoss();
    return;
  }

  const baseCount = Math.min(26, Math.round((7 + Math.min(5, idx) + Math.min(4, Math.floor(st.id / 5))) * getCoopScale().mobCountMul));
  for (let i = 0; i < baseCount; i++) {
    const mKey = st.mobs[i % st.mobs.length];
    const fromRight = (i % 3 !== 2);
    const sx = fromRight ? (G.camX + CANVAS_W + 45 + (i % 6) * 58) : (G.camX - 45 - (i % 4) * 48);
    const sy = LANE_TOP + 30 + Math.random() * (LANE_BOTTOM - LANE_TOP - 60);
    spawnMob(mKey, Math.max(40, Math.min(G.stageLen - 40, sx)), sy, 1, 'mob');
  }

  // 3 場王前菁英小兵戰鬥！
  if (idx === 1) {
    spawnMob(st.mobs[0], G.camX + CANVAS_W - 110, 520, 1.05, 'elite', 'vamp');
    spawnMob(st.mobs[1 % st.mobs.length], G.camX + CANVAS_W - 150, 610, 1.0, 'elite', 'frost');
    showToast('⚔️ 【菁英戰 1/3】團本先鋒菁英衛隊攔路！');
  } else if (idx === 3) {
    spawnMob(st.mobs[0], G.camX + CANVAS_W - 120, 540, 1.1, 'bounty', 'frenzy');
    spawnMob(st.mobs[1 % st.mobs.length], G.camX + CANVAS_W - 90, 460, 1.05, 'elite', 'vamp');
    G.bountyActive = true;
    G.bountyTimer = 20.0;
    audio.playSfx('sfx_boss_horn');
    showToast('🎯 【菁英戰 2/3】懸賞賞金領主＋菁英圍攻！20 秒內擊殺必掉橘武！');
  } else if (idx === 4) {
    // 藏寶哥布林隨機現身（遊戲性 #8）
    spawnMob(st.mobs[0], G.camX + 220, 545, 0.9, 'goblin');
    showToast('💰 哥布林藏寶小鬼竄出！快在牠逃走前攔截擊殺！');
  } else if (idx === 5) {
    // 王前最硬菁英戰：三巨頭禁衛軍！
    spawnMob(st.mobs[0], G.camX + CANVAS_W - 100, 455, 1.15, 'elite', 'vamp');
    spawnMob(st.mobs[1 % st.mobs.length], G.camX + CANVAS_W - 130, 545, 1.15, 'elite', 'frost');
    spawnMob(st.mobs[0], G.camX + CANVAS_W - 100, 635, 1.15, 'elite', 'frenzy');
    audio.playSfx('sfx_boss_horn');
    showToast('💀 【菁英戰 3/3】魔王禁衛軍三巨頭壓陣！突破即可直逼王座！');
  }

  // v2.2 長廊隨機奇遇事件（第 3～6 波之間隨機觸發 1 次，不影響原有 8 波進度）
  if (G.mode === 'campaign' && !G.encounterTriggered && idx === G.encounterWave) {
    triggerRandomCorridorEncounter();
  }
}

function spawnWaveReinforcements() {
  if (G.waveSubSpawned || G.bossSpawned) return;
  G.waveSubSpawned = true;
  const st = currentStageDef();
  const extra = 5 + Math.min(4, G.waveIndex) + Math.min(3, Math.floor(st.id / 6));
  for (let i = 0; i < extra; i++) {
    const mKey = st.mobs[(i + 1) % st.mobs.length];
    const fromRight = (i % 2 === 0);
    const sx = fromRight ? (G.camX + CANVAS_W + 50 + i * 35) : (G.camX - 50 - i * 35);
    const sy = LANE_TOP + 35 + Math.random() * (LANE_BOTTOM - LANE_TOP - 70);
    spawnMob(mKey, Math.max(40, Math.min(G.stageLen - 40, sx)), sy, 0.95, (i === 0 && G.waveIndex >= 4) ? 'elite' : 'mob');
  }
  showToast('🚨 團本增援怪潮湧入！');
}

function jumpDirectToBoss() {
  G.enemies = [];
  G.hazards = [];
  G.waveIndex = 7;
  G.waveLocked = true;
  G.camX = Math.max(0, G.stageLen - CANVAS_W);
  G.lockMinX = G.camX;
  G.lockMaxX = G.stageLen;
  if (G.player) {
    G.player.x = G.camX + 260;
    G.player.y = 545;
    G.player.hp = G.player.maxHp;
    G.player.mp = G.player.maxMp;
    G.player.rage = G.player.maxRage;
  }
  G.bossSpawned = false;
  spawnBoss();
}

function spawnVfx(key, x, y, size, dur, additive) {
  if (G.vfxList.length > 36) G.vfxList.shift();
  G.vfxList.push({ key, x, y, size: size || 160, timer: dur || 0.32, maxTimer: dur || 0.32, additive: additive !== false });
}
function spawnFloatText(text, x, y, color, big) {
  if (G.floatTexts.length > 42) G.floatTexts.shift();
  G.floatTexts.push({ text, x, y, color: color || '#ffffff', big: !!big, timer: 0.72, vy: -74 });
}
function spawnBossHazard(boss) {
  const p = G.player;
  const ph = boss.phase || 1;
  const count = ph >= 3 ? 5 : (ph === 2 ? 3 : 2);
  const delay = ph >= 3 ? 0.92 : (ph === 2 ? 1.05 : 1.15);
  for (let i = 0; i < count; i++) {
    const tx = (i === 0) ? p.x : (G.lockMinX + 140 + Math.random() * (CANVAS_W - 280));
    const ty = (i === 0) ? p.y : (LANE_TOP + 35 + Math.random() * (LANE_BOTTOM - LANE_TOP - 70));
    G.hazards.push({
      x: Math.max(G.lockMinX + 75, Math.min(G.lockMaxX - 75, tx)),
      y: Math.max(LANE_TOP + 20, Math.min(LANE_BOTTOM - 20, ty)),
      radius: ph >= 3 ? 92 : 82, timer: delay, maxTimer: delay,
      dmg: Math.round(boss.atk * (ph >= 3 ? 1.25 : 1.1)),
      vfx: boss.vfx || 'vfx_fire_explosion'
    });
  }
  showToast(`🔥 ${boss.name} [P${ph}] 施放【${currentStageDef().hazardName}】！`);
}

function spawnBossPhaseSkill(boss) {
  const p = G.player;
  if (!p || boss.dead) return;
  const dir = (p.x >= boss.x) ? 1 : -1;
  boss.facing = dir;
  const ph = boss.phase || 1;
  if (ph === 1) {
    // Phase 1（紫條）：重型貫穿直線衝擊波
    G.projectiles.push({
      from: 'enemy', owner: boss, x: boss.x + dir * 70, y: boss.y,
      vx: dir * 610, vy: 0, vfx: boss.vfx || 'vfx_fire_explosion',
      dmg: Math.round(boss.atk * 0.95), life: 1.4
    });
    audio.playSfx('sfx_plasma_cannon');
  } else if (ph === 2) {
    // Phase 2（橙條）：霸體高速衝鋒斬＋三向扇形彈幕
    boss.vx = dir * 560;
    [-115, 0, 115].forEach(vy => {
      G.projectiles.push({
        from: 'enemy', owner: boss, x: boss.x + dir * 65, y: boss.y,
        vx: dir * 560, vy: vy, vfx: boss.vfx || 'vfx_fel_shockwave',
        dmg: Math.round(boss.atk * 0.92), life: 1.4
      });
    });
    audio.playSfx('sfx_boss_horn');
    showToast(`⚡ ${boss.name} [P2] 發動「狂暴衝鋒・三連彈幕」！`);
  } else {
    // Phase 3（紅條）：終焉五向滅世風暴＋高壓衝鋒
    boss.vx = dir * 650;
    [-175, -88, 0, 88, 175].forEach(vy => {
      G.projectiles.push({
        from: 'enemy', owner: boss, x: boss.x + dir * 65, y: boss.y,
        vx: dir * 610, vy: vy, vfx: boss.vfx || 'vfx_fire_explosion',
        dmg: Math.round(boss.atk * 1.0), life: 1.5
      });
    });
    audio.playSfx('sfx_explosion');
    showToast(`💀 ${boss.name} [P3 終焉] 釋放「滅世五向彈幕風暴」！`);
  }
}

// ================= v2.2 16 大魔王經典團本專屬機制 =================
function pointToSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function triggerBossSignatureMechanic(boss, forcedType) {
  if (!boss || boss.dead) return null;
  const st = currentStageDef();
  const def = boss.sigMech || (typeof BOSS_MECHANICS !== 'undefined' && BOSS_MECHANICS[boss.key]) || {
    type: 'defile', name: '暗影裂隙', cd: 11.0, warnDur: 1.4, color: '#a855f7', hint: '遠離擴張中的黑水區域！'
  };
  const mType = forcedType || def.type;
  const p = G.player || { x: G.lockMinX + 360, y: 545 };
  const warnDur = Math.max(1.3, def.warnDur || 1.4);
  const color = def.color || '#a855f7';
  const dmg = Math.max(40, Math.round((boss.atk || 110) * 0.9));

  G.activeMechHint = `⚠️ ${boss.name}・${def.name}：${def.hint}`;
  G.activeMechHintTimer = Math.max(4.5, warnDur + 3.0);
  audio.playSfx('sfx_boss_horn');
  showToast(G.activeMechHint);

  let mechObj = null;
  if (mType === 'defile') {
    mechObj = {
      type: 'defile', name: def.name, state: 'warn',
      warnTimer: warnDur, maxWarn: warnDur, duration: 9.0,
      x: Math.max(G.lockMinX + 90, Math.min(G.lockMaxX - 90, p.x)),
      y: Math.max(LANE_TOP + 25, Math.min(LANE_BOTTOM - 25, p.y)),
      radius: 66, maxRadius: 230, growRate: 28, tickCd: 0, color, dmg: Math.round(dmg * 0.42)
    };
    G.bossMechs.push(mechObj);
  } else if (mType === 'sons_of_flame') {
    // v2.2.1：火核與烈焰之子生成點避開 3D 石柱
    const coreSpot = findFreeSpawnSpot(
      Math.max(G.lockMinX + 260, Math.min(G.lockMaxX - 260, G.lockMinX + CANVAS_W * 0.5)), 545, 70, 40,
      G.lockMinX + 260, G.lockMaxX - 260, LANE_TOP + 40, LANE_BOTTOM - 40
    );
    const coreX = coreSpot.x;
    const coreY = coreSpot.y;
    mechObj = {
      type: 'flame_core', name: def.name, state: 'active',
      x: coreX, y: coreY, timer: 10.0, maxTimer: 10.0, color, bossRef: boss, dmg: Math.round(dmg * 1.45)
    };
    G.bossMechs.push(mechObj);
    const spawnPos = [
      { x: Math.max(G.lockMinX + 70, coreX - 360), y: LANE_TOP + 55 },
      { x: Math.min(G.lockMaxX - 70, coreX + 360), y: 545 },
      { x: Math.max(G.lockMinX + 70, coreX - 320), y: LANE_BOTTOM - 45 }
    ].map((sp) => findFreeSpawnSpot(sp.x, sp.y, 30, 20, G.lockMinX + 70, G.lockMaxX - 70, LANE_TOP + 30, LANE_BOTTOM - 30));
    spawnPos.forEach((sp, idx) => {
      const mHp = Math.round(420 + (st ? st.id : 1) * 45);
      G.enemies.push({
        kind: 'mech_add', key: (st && st.mobs && st.mobs[0]) || 'wow_side_mob_fel_orc',
        name: boss.key === 'wow_exp_boss_vashj' ? '孢子核心' : '🔥 烈焰之子',
        x: sp.x, y: sp.y, z: 0, vz: 0, vx: 0, facing: sp.x < coreX ? 1 : -1,
        hp: mHp, maxHp: mHp, armor: 0, maxArmor: 0, atk: 20, weakTimer: 0,
        spd: 72 + idx * 6, range: 60, rangedMob: false,
        state: 'idle', stateTimer: 0, aiCd: 1, hitFlash: 0, stunTimer: 0, freezeTimer: 0,
        burnTimer: 0, chillTimer: 0, shockTimer: 0, poisonTimer: 0,
        scale: 0.78, stridePhase: idx, dead: false, enteredArena: true, spawnAge: 1,
        coreTargetX: coreX, coreTargetY: coreY
      });
    });
  } else if (mType === 'dark_glare') {
    mechObj = {
      type: 'dark_glare', name: def.name, state: 'warn',
      warnTimer: warnDur, maxWarn: warnDur, duration: 3.6,
      bossRef: boss, x: boss.x, y: boss.y - 70,
      angle: Math.PI, rotSpeed: 1.45, length: 680, width: 32,
      tickCd: 0, color, dmg: Math.round(dmg * 0.85)
    };
    G.bossMechs.push(mechObj);
  } else if (mType === 'deep_breath') {
    const safeX = G.lockMinX + 220 + Math.random() * (CANVAS_W - 440);
    const safeY = LANE_TOP + 55 + Math.random() * (LANE_BOTTOM - LANE_TOP - 110);
    mechObj = {
      type: 'deep_breath', name: def.name, state: 'warn',
      warnTimer: Math.max(1.5, warnDur), maxWarn: Math.max(1.5, warnDur), duration: 1.2,
      safeX, safeY, safeR: 94, slope: (Math.random() < 0.5 ? 0.14 : -0.14),
      hitDone: false, color, dmg: Math.round(dmg * 1.35)
    };
    G.bossMechs.push(mechObj);
  } else if (mType === 'dual_flames') {
    const c1 = { x: Math.max(G.lockMinX + 120, Math.min(G.lockMaxX - 120, p.x - 120)), y: Math.max(LANE_TOP + 35, Math.min(LANE_BOTTOM - 35, p.y - 40)) };
    const c2 = { x: Math.max(G.lockMinX + 120, Math.min(G.lockMaxX - 120, p.x + 160)), y: Math.max(LANE_TOP + 35, Math.min(LANE_BOTTOM - 35, p.y + 45)) };
    mechObj = {
      type: 'dual_flames', name: def.name, state: 'warn',
      warnTimer: warnDur, maxWarn: warnDur, duration: 6.5,
      c1, c2, radius: 92, tickCd: 0, color, dmg: Math.round(dmg * 0.55)
    };
    G.bossMechs.push(mechObj);
  } else if (mType === 'phoenix_egg') {
    // v2.2.1：火蛋避開 3D 石柱，並預留玩家可站位的距離
    const eggSpot = findFreeSpawnSpot(
      Math.max(G.lockMinX + 180, Math.min(G.lockMaxX - 180, boss.x - 170)),
      Math.max(LANE_TOP + 45, Math.min(LANE_BOTTOM - 45, 545)), 60, 36,
      G.lockMinX + 180, G.lockMaxX - 180, LANE_TOP + 45, LANE_BOTTOM - 45
    );
    const ex = eggSpot.x;
    const ey = eggSpot.y;
    const eHp = Math.round(580 + (st ? st.id : 1) * 60);
    mechObj = {
      kind: 'mech_egg', key: 'wow_prop_fel_brazier',
      name: '🔥 鳳凰涅槃火蛋', x: ex, y: ey, z: 0, vz: 0, vx: 0, facing: -1,
      hp: eHp, maxHp: eHp, armor: 0, maxArmor: 0, atk: 0, weakTimer: 0,
      spd: 0, range: 0, rangedMob: false, state: 'idle', stateTimer: 0, aiCd: 99,
      hitFlash: 0, stunTimer: 0, freezeTimer: 0, burnTimer: 0, chillTimer: 0, shockTimer: 0, poisonTimer: 0,
      scale: 0.95, stridePhase: 0, dead: false, enteredArena: true, spawnAge: 1,
      eggTimer: 8.5, maxEggTimer: 8.5, bossRef: boss, mechDmg: Math.round(dmg * 1.25), noKnockback: true
    };
    G.enemies.push(mechObj);
  } else if (mType === 'ice_tomb') {
    mechObj = {
      type: 'ice_tomb', name: def.name, state: 'warn',
      warnTimer: warnDur, maxWarn: warnDur,
      targetX: Math.max(G.lockMinX + 90, Math.min(G.lockMaxX - 90, p.x)),
      targetY: Math.max(LANE_TOP + 25, Math.min(LANE_BOTTOM - 25, p.y)),
      radius: 82, color, dmg: Math.round(dmg * 0.6)
    };
    G.bossMechs.push(mechObj);
  } else if (mType === 'iron_star') {
    const fromRight = Math.random() < 0.5;
    mechObj = {
      type: 'iron_star', name: def.name, state: 'warn',
      warnTimer: warnDur, maxWarn: warnDur,
      dir: fromRight ? -1 : 1,
      laneY: Math.max(LANE_TOP + 35, Math.min(LANE_BOTTOM - 35, p.y)),
      laneH: 78,
      x: fromRight ? (G.lockMaxX + 70) : (G.lockMinX - 70),
      vx: fromRight ? -760 : 760,
      hitPlayers: new Set(),
      color, dmg: Math.round(dmg * 1.1)
    };
    G.bossMechs.push(mechObj);
  }
  return mechObj;
}

// ================= v2.2 雙人合體無雙技（艾澤拉斯共鳴）與 MVP 看板 =================
function triggerAzerothResonance(p1, p2) {
  const a = p1 || G.player;
  const b = p2 || G.player2;
  if (!a || !b) return false;
  G.coopUltWindow = { ownerSlot: 0, timer: 0 };
  G.resonanceTimer = 2.6;
  G.resonanceCount = (G.resonanceCount || 0) + 1;
  G.resonanceBanner = `⚡ 艾澤拉斯共鳴：${a.def.name} × ${b.def.name}！⚡`;
  G.flashAlpha = 0.55;
  G.flashColor = '#ffe066';
  triggerImpactFeedback(55, 11);
  if ((!NET || !NET.connected) && (typeof userSettings === 'undefined' || userSettings.impactFeedback)) G.hitstop = 0.055;
  a.invuln = Math.max(a.invuln || 0, 1.5);
  b.invuln = Math.max(b.invuln || 0, 1.5);
  audio.playSfx('sfx_explosion');
  audio.playSfx('sfx_multikill');
  showToast(`⚡ 雙人合體無雙【艾澤拉斯共鳴】發動！全場巨量破甲＋四元素連鎖！`);
  if (typeof NET !== 'undefined' && NET.role === 'host' && NET.connected) {
    NET.send({ type: 'resonance', p1Name: a.def.name, p2Name: b.def.name });
  }
  for (let k = 0; k < 5; k++) {
    spawnVfx(k % 2 === 0 ? 'vfx_holy_aura' : 'vfx_fire_explosion', G.camX + 140 + k * 250, 520, 260, 0.55, true);
  }
  const elems = ['burn', 'chill', 'shock', 'poison'];
  G.enemies.forEach((e) => {
    if (!e || e.dead) return;
    const baseDmg = Math.round((a.def.atk + b.def.atk) * 3.4 * G.buffs.ultMul);
    damageEnemy(e, baseDmg, true, true, true, 420, false, elems[Math.floor(Math.random() * elems.length)], a, true);
    if (!e.dead) {
      e.burnTimer = Math.max(e.burnTimer || 0, 3.5);
      e.chillTimer = Math.max(e.chillTimer || 0, 3.5);
      e.shockTimer = Math.max(e.shockTimer || 0, 3.5);
      e.poisonTimer = Math.max(e.poisonTimer || 0, 3.5);
    }
  });
  return true;
}

function computeCoopMvp(stats) {
  const s = stats || G.coopStats;
  const p1 = (s && s.p1) || { damage: 0, breaks: 0, kills: 0, maxCombo: 0 };
  const p2 = (s && s.p2) || { damage: 0, breaks: 0, kills: 0, maxCombo: 0 };
  const score1 = Math.round(p1.damage + p1.breaks * 450 + p1.kills * 180 + p1.maxCombo * 60);
  const score2 = Math.round(p2.damage + p2.breaks * 450 + p2.kills * 180 + p2.maxCombo * 60);
  return { winner: score1 >= score2 ? 'p1' : 'p2', score1, score2, p1, p2 };
}

function buildCoopMvpHtml(p1Name, p2Name, stats) {
  const mvp = computeCoopMvp(stats);
  const cardStyle = (isWin) => `flex:1;min-width:170px;background:${isWin ? 'rgba(245,204,108,0.16)' : 'rgba(255,255,255,0.05)'};border:1.5px solid ${isWin ? '#ffd43b' : 'rgba(255,255,255,0.18)'};border-radius:10px;padding:8px 10px;text-align:left;font-size:12px;line-height:1.65;`;
  return `
    <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(200,155,60,0.35);">
      <div style="font-size:12px;font-weight:900;color:#ffe066;margin-bottom:6px;text-align:center;">🏆 雙人團本貢獻 MVP 看板</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
        <div style="${cardStyle(mvp.winner === 'p1')}">
          <div style="font-weight:900;color:#ffe066;">P1 ${p1Name} ${mvp.winner === 'p1' ? '👑 MVP 團本之星' : ''}</div>
          <div>總輸出：<b>${mvp.p1.damage.toLocaleString()}</b></div>
          <div>破甲：<b>${mvp.p1.breaks}</b>｜擊殺：<b>${mvp.p1.kills}</b>｜最高連擊：<b>${mvp.p1.maxCombo}</b></div>
        </div>
        <div style="${cardStyle(mvp.winner === 'p2')}">
          <div style="font-weight:900;color:#8ce99a;">P2 ${p2Name} ${mvp.winner === 'p2' ? '👑 MVP 團本之星' : ''}</div>
          <div>總輸出：<b>${mvp.p2.damage.toLocaleString()}</b></div>
          <div>破甲：<b>${mvp.p2.breaks}</b>｜擊殺：<b>${mvp.p2.kills}</b>｜最高連擊：<b>${mvp.p2.maxCombo}</b></div>
        </div>
      </div>
    </div>
  `;
}

// ================= v2.2 長廊「隨機奇遇事件」 =================
function triggerRandomCorridorEncounter(forcedType) {
  if (G.encounterTriggered && !forcedType) return null;
  G.encounterTriggered = true;
  const st = currentStageDef();
  const kind = forcedType || (Math.random() < 0.5 ? 'treasure_goblin' : 'captive_rescue');
  if (kind === 'treasure_goblin') {
    const gx = Math.max(G.lockMinX + 180, Math.min(G.lockMaxX - 180, G.camX + CANVAS_W * 0.55));
    const gy = 545;
    const gHp = Math.round(1050 + (st ? st.id : 1) * 160);
    const gob = {
      kind: 'enc_goblin',
      key: (st && st.mobs && st.mobs[0]) || 'wow_side_mob_fel_orc',
      name: '💰 奇遇盜寶地精',
      x: gx, y: gy, z: 0, vz: 0, vx: 0, facing: 1,
      hp: gHp, maxHp: gHp, armor: 0, maxArmor: 0, atk: 0, weakTimer: 0,
      spd: 235, range: 0, rangedMob: false,
      state: 'idle', stateTimer: 0, aiCd: 99, hitFlash: 0,
      stunTimer: 0, freezeTimer: 0, burnTimer: 0, chillTimer: 0, shockTimer: 0, poisonTimer: 0,
      scale: 0.88, stridePhase: 0, dead: false, enteredArena: true, spawnAge: 1,
      escapeTimer: 15.0, dir: 1
    };
    G.enemies.push(gob);
    audio.playSfx('sfx_loot_levelup');
    showToast('💰 【長廊奇遇】盜寶地精現身！15 秒內追殺必掉史詩／傳說裝備寶箱＋強化石！');
    return { type: 'treasure_goblin', entity: gob };
  } else {
    const isLight = Math.random() < 0.5;
    const cx = Math.max(G.lockMinX + 200, Math.min(G.lockMaxX - 200, G.camX + CANVAS_W * 0.45));
    const cy = 535;
    G.captiveCage = {
      x: cx, y: cy, hp: 220, maxHp: 220, broken: false, hitFlash: 0,
      faction: isLight ? 'light' : 'horde',
      heroId: isLight ? 'hero_paladin' : 'hero_thrall',
      name: isLight ? '聯盟聖殿騎士俘虜' : '部落薩滿俘虜'
    };
    audio.playSfx('sfx_boss_horn');
    showToast(`🔓 【長廊奇遇】發現【${G.captiveCage.name}】！打破牢籠即可獲得 35 秒強援！`);
    return { type: 'captive_rescue', cage: G.captiveCage };
  }
}

function damageCaptiveCage(dmg) {
  const c = G.captiveCage;
  if (!c || c.broken) return false;
  c.hp = Math.max(0, c.hp - Math.max(10, Math.round(dmg || 40)));
  c.hitFlash = 0.16;
  audio.playSfx('sfx_shotgun');
  if (c.hp <= 0) {
    c.broken = true;
    const hDef = HEROES.find(h => h.id === c.heroId) || HEROES[0];
    G.captiveNpc = {
      def: hDef,
      name: c.name.replace('俘虜', ''),
      x: c.x, y: c.y, facing: 1,
      timer: 35.0, maxTimer: 35.0,
      atkCd: 0.4, tauntCd: 0.5, stridePhase: 0
    };
    spawnVfx('vfx_holy_aura', c.x, c.y - 60, 220, 0.45, true);
    audio.playSfx('sfx_loot_levelup');
    spawnFloatText(`🤝 解救成功！強援 35s`, c.x, c.y - 140, '#69db7c', true);
    showToast(`🤝 成功解救【${G.captiveNpc.name}】！接下來 35 秒自動協戰並嘲諷吸怪！`);
    return true;
  }
  return false;
}

// ================= 攻擊、元素連鎖、蓄力破甲與處決 =================
function calcHeroDamage(mult, target, attacker) {
  const p = attacker || G.player;
  const t = saveData.talents;
  const b = G.buffs;
  const rankInfo = getComboRankInfo(G.combo);
  const mLv = getHeroMasteryLv(p.def.id);
  const stanceAtk = (G.stance === 'berserk') ? 1.18 : 0.92;
  const gb = p.gearBonuses || computeEquippedBonuses();
  const rpgAtk = p.rpgInfo ? p.rpgInfo.atkAdd : 0;
  let base = (p.def.atk + rpgAtk + gb.atk) * (1 + t.t_atk * 0.08 + (mLv - 1) * 0.03 + p.synergy.atkBonus) * b.atkMul * rankInfo.dmgMul * stanceAtk * mult;

  // 死神的意志飾品疊攻
  if (saveData.selectedTrinket === 'tr_will') {
    base *= (1 + Math.min(0.35, G.kills * 0.01));
  }
  if (p.def.id === 'hero_varian') {
    base *= (1 + Math.max(0, 1 - p.hp / p.maxHp) * 0.4);
  }
  if (p.legendary) base *= 1.55;
  if (G.activeStageGear.includes('w_ashbringer')) base *= 1.18;
  if (G.activeStageGear.includes('s_pierce') && p.activeAttackType === 'skill') base *= 1.45;
  if (G.feverTimer > 0) base *= 1.15;
  if (target && (target.kind === 'boss' || target.kind === 'elite' || target.kind === 'bounty')) base *= b.bossDmgMul;

  const isAir = target && target.z > 10;
  if (isAir) base *= 1.30;
  // Ranged Snipe Sweet-Spot >210px (v1.4 #3)
  const isSnipe = !!(p.def.isRanged && target && Math.abs(target.x - p.x) > 210);
  if (isSnipe) base *= 1.18;
  // Backstab bonus (v1.4 #8)
  const isBackstab = !!(target && target.kind !== 'goblin' && ((p.x < target.x && target.facing === 1) || (p.x > target.x && target.facing === -1)));
  if (isBackstab) base *= 1.22;
  if (target && target.maxArmor > 0 && target.armor <= 0) base *= 1.50;
  if (target && target.shockTimer > 0) base *= 1.20; // 感電易傷

  let critChance = p.def.crit + t.t_crit * 0.03 + b.critAdd + (gb.crit || 0) + (saveData.selectedTrinket === 'tr_fang' ? 0.06 : 0) + (G.activeStageGear.includes('w_warglaives') ? 0.10 : 0);
  if (p.def.id === 'hero_sylvanas' && target && (isAir || target.kind === 'boss')) critChance += 0.12;

  let isCrit = p.perfectCounterReady || isBackstab || (Math.random() < critChance);
  let critMul = b.critDmg + (gb.critDmg || 0) + (gb.critDmgAdd || 0);
  if (p.def.id === 'hero_dh' && G.combo >= 15) critMul += 0.35;
  if (p.perfectCounterReady) {
    critMul = Math.max(critMul, 2.25);
    p.perfectCounterReady = false;
  }
  if (target && target.weakTimer > 0) base *= 1.60;
  if (isCrit) base *= critMul;

  return { dmg: Math.max(10, Math.round(base * (0.93 + Math.random() * 0.14))), isCrit, isAir, isSnipe, isBackstab };
}

function applyElementAndReactions(e, elem, baseDmg) {
  if (!elem || e.hp <= 0) return;
  if (elem === 'burn') {
    if (e.chillTimer > 0) {
      e.chillTimer = 0;
      const melt = Math.round(baseDmg * 0.55);
      e.hp -= melt;
      G.totalDamage += melt;
      spawnFloatText(`🔥❄️ 融化 +${melt}!`, e.x, e.y - 175, '#ff922b', true);
    } else e.burnTimer = 3.5;
  } else if (elem === 'chill') {
    if (e.burnTimer > 0) {
      e.burnTimer = 0;
      const melt = Math.round(baseDmg * 0.55);
      e.hp -= melt;
      G.totalDamage += melt;
      spawnFloatText(`❄️🔥 融化 +${melt}!`, e.x, e.y - 175, '#74c0fc', true);
    } else e.chillTimer = 3.5;
  } else if (elem === 'shock') {
    if (e.poisonTimer > 0) {
      e.poisonTimer = 0;
      const ov = Math.round(baseDmg * 0.6);
      e.hp -= ov;
      G.totalDamage += ov;
      spawnVfx('vfx_tesla_orb', e.x, e.y - 80, 180, 0.3, true);
      spawnFloatText(`⚡☠️ 過載 +${ov}!`, e.x, e.y - 175, '#da77f2', true);
    } else e.shockTimer = 4.0;
  } else if (elem === 'poison') {
    if (e.shockTimer > 0) {
      e.shockTimer = 0;
      const ov = Math.round(baseDmg * 0.6);
      e.hp -= ov;
      G.totalDamage += ov;
      spawnVfx('vfx_acid_splash', e.x, e.y - 80, 180, 0.3, true);
      spawnFloatText(`☠️⚡ 過載 +${ov}!`, e.x, e.y - 175, '#69db7c', true);
    } else e.poisonTimer = 4.0;
  }
}

function triggerAllyStrike() {
  if (G.state !== 'playing' || !G.player || G.allyCd > 0) return;
  const allyDef = G.player.partnerDef || HEROES[1];
  const trinketCd = (saveData.selectedTrinket === 'tr_darkmoon') ? 0.75 : 1.0;
  G.allyCd = 20 * G.buffs.allyCdMul * trinketCd;
  G.allyUnit = {
    def: allyDef,
    x: G.player.x - G.player.facing * 140,
    y: G.player.y,
    facing: G.player.facing,
    timer: 1.25,
    struck: false
  };
  G.allyCallsRun++;
  audio.playSfx('sfx_shield_charge');
  showToast(`🤝 專屬搭檔【${allyDef.name}】衝陣合擊！`);
}

function triggerHeroAction(p, type) {
  if (G.state !== 'playing' || !p || p.downed) return;
  if (type === 'ally') { triggerAllyStrike(); return; }

  // 向下相容別名映射（normal -> wep1, skill -> wep2, ult -> wep4）
  if (type === 'normal') type = 'wep1';
  else if (type === 'skill') type = 'wep2';
  else if (type === 'ult') type = 'wep4';

  // v2.2 寒冰墳墓連點掙脫
  if (p.iceTombTimer > 0 && (type === 'wep1' || type === 'dodge')) {
    p.iceTombHp = Math.max(0, (p.iceTombHp || 1) - 1);
    audio.playSfx('sfx_shotgun');
    if (p.iceTombHp <= 0) {
      p.iceTombTimer = 0;
      spawnVfx('vfx_ice_shatter', p.x, p.y - 70, 175, 0.3, true);
      spawnFloatText('💥 破冰脫困！', p.x, p.y - 165, '#38bdf8', true);
    } else {
      spawnFloatText(`❄️ 掙脫冰墓 (${p.iceTombHp})`, p.x, p.y - 155, '#bae6fd', false);
    }
    return;
  }

  // 格擋與完美彈反（v1.7 保留）
  if (type === 'guard') {
    if (p.state === 'dodge') return;
    p.state = 'guard';
    p.stateTimer = 0.45;
    p.guardWindow = (G.stance === 'defense') ? 0.40 : 0.28;
    audio.playSfx('sfx_reload_mag');
    spawnFloatText('🛡️ 舉盾彈反', p.x, p.y - 135, '#dee2e6', false);
    return;
  }

  // 閃避無敵＋受身震退＋精準閃避（v1.7 保留）
  if (type === 'dodge') {
    if (p.state === 'dodge') return;
    if (p.hurtRecoverTimer > 0) {
      p.hurtRecoverTimer = 0;
      p.invuln = 0.6;
      spawnVfx('vfx_holy_aura', p.x, p.y - 70, 220, 0.3, true);
      G.enemies.forEach(e => {
        if (Math.hypot(e.x - p.x, e.y - p.y) < 190) {
          e.vx = (e.x >= p.x ? 1 : -1) * 320;
          e.stunTimer = Math.max(e.stunTimer, 0.6);
        }
      });
      spawnFloatText('💨 受身震退！', p.x, p.y - 150, '#69db7c', true);
    }
    const threatNear = G.enemies.some(e => e.state === 'windup' && Math.hypot(e.x - p.x, e.y - p.y) < e.range + 95) ||
                       G.projectiles.some(pr => pr.from === 'enemy' && Math.hypot(pr.x - p.x, pr.y - p.y) < 125) ||
                       G.hazards.some(hz => hz.timer < 0.45 && Math.hypot(hz.x - p.x, hz.y - p.y) < hz.radius + 35);
    p.state = 'dodge';
    p.stateTimer = 0.34;
    p.invuln = 0.46;
    p.dashAttackWindow = 0.78;
    if (threatNear) {
      G.slowMoTimer = 0.65;
      G.perfectCount++;
      p.perfectCounterReady = true;
      p.mp = Math.min(p.maxMp, p.mp + 25);
      p.rage = Math.min(p.maxRage, p.rage + 18);
      p.cds.wep2 = Math.max(0, p.cds.wep2 - 1.5);
      p.cds.wep3 = Math.max(0, p.cds.wep3 - 1.5);
      audio.playSfx('sfx_multikill');
      spawnFloatText('⚡ 精準閃避！必爆＋減CD', p.x, p.y - 155, '#69db7c', true);
      if (G.perfectCount >= 3) unlockAchievement('ach_parry', '彈反閃避宗師', 120);
    } else {
      audio.playSfx('sfx_shield_charge');
    }
    return;
  }

  // （4）四段武技大絕招：22s 冷卻（或滿怒氣可免費觸發），3 段連擊破甲轟炸（嚴格受魔王防秒殺上限約束）
  if (type === 'wep4') {
    const canUseByCd = (p.cds.wep4 <= 0);
    const canUseByRage = (p.rage >= p.maxRage);
    if (!canUseByCd && !canUseByRage) {
      if (p.slot === 1) showToast(`大絕冷卻中（剩 ${p.cds.wep4.toFixed(1)}s）`);
      return;
    }
    if (canUseByRage) p.rage = 0;
    p.cds.wep4 = SKILL_CDS.wep4;
    p.state = 'strike';
    p.stateTimer = 0.52;
    p.invuln = 0.75;
    p.activeAttackType = 'wep4';
    triggerImpactFeedback(50, 8);
    if ((!NET || !NET.connected) && (typeof userSettings === 'undefined' || userSettings.impactFeedback)) G.hitstop = 0.05;
    G.flashAlpha = 0.36;
    G.flashColor = p.def.color;
    audio.playSfx('sfx_explosion');
    audio.playSfx('sfx_multikill');
    showToast(`🔥 ${p.def.name} 施放終極大招【${(p.def.w4 && p.def.w4.name) || p.def.ultName}】！`);

    if (p.def.id === 'hero_paladin' || p.def.id === 'hero_malfurion') {
      [G.player, G.player2].forEach(tp => {
        if (tp && !tp.downed) {
          const healAmt = Math.round(tp.maxHp * 0.18);
          tp.hp = Math.min(tp.maxHp, tp.hp + healAmt);
          spawnFloatText(`+${healAmt} HP`, tp.x, tp.y - 150, '#69db7c', true);
        }
      });
    }
    for (let k = 0; k < 3; k++) {
      G.ultStrikes.push({ owner: p, delay: k * 0.16, wave: k });
    }
    // v2.2 雙人合體無雙技（艾澤拉斯共鳴）
    if (G.player && G.player2 && !G.player.downed && !G.player2.downed) {
      const other = (p === G.player) ? G.player2 : G.player;
      const otherFullRage = (other.rage >= other.maxRage);
      const winActive = (G.coopUltWindow && G.coopUltWindow.timer > 0 && G.coopUltWindow.ownerSlot !== p.slot);
      if (winActive || otherFullRage) {
        if (otherFullRage && !winActive) other.rage = 0;
        triggerAzerothResonance(G.player, G.player2);
      } else {
        G.coopUltWindow = { ownerSlot: p.slot, timer: 3.0 };
      }
    }
    G.props.forEach(pr => {
      if (!pr.broken && pr.x >= G.camX && pr.x <= G.camX + CANVAS_W) damageProp(pr, 999);
    });
    if (G.captiveCage && !G.captiveCage.broken && G.captiveCage.x >= G.camX && G.captiveCage.x <= G.camX + CANVAS_W) {
      damageCaptiveCage(999);
    }
    return;
  }

  if (p.state === 'windup' || p.state === 'strike' || p.state === 'dodge') return;

  // 蓄力破甲重擊（v1.7 長按 J 保留）
  if (type === 'charged') {
    p.state = 'windup';
    p.stateTimer = 0.14;
    p.activeAttackType = 'charged';
    audio.playSfx('sfx_railgun');
    return;
  }

  // （2）次武器／法術：3.0s 短 CD、可斷法！
  if (type === 'wep2') {
    if (p.cds.wep2 > 0) {
      if (p.slot === 1) showToast(`次武冷卻中（${p.cds.wep2.toFixed(1)}s）`);
      return;
    }
    p.cds.wep2 = SKILL_CDS.wep2 * (G.activeStageGear.includes('s_aegis') ? 0.8 : 1);
    p.state = 'windup';
    p.stateTimer = 0.12;
    p.activeAttackType = 'wep2';
    audio.playSfx('sfx_plasma_cannon');
    return;
  }

  // （3）第2次武器／重招：7.5s 中 CD、強力破甲＋浮空控場＋斷法！
  if (type === 'wep3') {
    if (p.cds.wep3 > 0) {
      if (p.slot === 1) showToast(`重招冷卻中（${p.cds.wep3.toFixed(1)}s）`);
      return;
    }
    p.cds.wep3 = SKILL_CDS.wep3 * (G.activeStageGear.includes('s_aegis') ? 0.85 : 1);
    p.state = 'windup';
    p.stateTimer = 0.14;
    p.activeAttackType = 'wep3';
    audio.playSfx('sfx_railgun');
    return;
  }

  // （1）主武器攻擊：0 CD、3 段連斬＋衝刺突襲
  const inBanner = G.banners.some(bn => Math.hypot(p.x - bn.x, p.y - bn.y) < 165);
  const gbAtkSpd = (p.gearBonuses && p.gearBonuses.atkSpdPct) ? (1 / (1 + p.gearBonuses.atkSpdPct)) : 1.0;
  const fangSpd = ((saveData.selectedTrinket === 'tr_fang') ? 0.85 : 1.0) * (inBanner ? 0.78 : 1.0) * gbAtkSpd;
  const isDashAtk = (p.dashAttackWindow > 0);
  p.dashAttackWindow = 0;
  p.comboStep = (p.comboReset > 0) ? ((p.comboStep % 3) + 1) : 1;
  p.comboReset = 0.78;
  p.state = 'windup';
  p.stateTimer = (p.comboStep === 3 ? 0.12 : 0.08) * (G.feverTimer > 0 ? 0.82 : 1) * fangSpd;
  p.activeAttackType = isDashAtk ? 'dash' : 'wep1';
  if (isDashAtk) {
    p.x += p.facing * 52;
    spawnFloatText('⚡ 衝刺突襲!', p.x, p.y - 145, '#74c0fc', false);
  }
  audio.playSfx(p.def.isRanged ? 'sfx_laser_pulse' : 'sfx_crit_slash');
}

function triggerPlayerAction(type) {
  if (NET.role === 'client' && NET.connected) {
    NET.send({ type: 'act', act: type });
    return;
  }
  triggerHeroAction(G.player, type);
}

function executeHeroStrike(p) {
  if (!p) return;
  const act = p.activeAttackType;
  const isW2 = (act === 'wep2' || act === 'skill');
  const isW3 = (act === 'wep3');
  const isCharged = (act === 'charged');
  const isDash = (act === 'dash');
  const isFinisher = (!isW2 && !isW3 && !isCharged && p.comboStep === 3);

  const mult = isW3 ? 2.55 : (isCharged ? 2.4 : (isW2 ? 1.85 : (isDash ? 1.28 : (isFinisher ? 1.48 : 0.96))));
  const armorHit = isW3 ? 220 : (isCharged ? 220 : (isW2 ? (p.def.id === 'hero_varian' ? 155 : 110) : (isDash ? 75 : (isFinisher ? 68 : 26))));
  const reach = (isW3 ? Math.max(290, p.def.range * 1.6) : ((isW2 || isCharged) ? Math.max(245, p.def.range * 1.4) : p.def.range)) * G.buffs.rangeMul;
  const zTol = isW3 ? 132 : ((isW2 || isCharged) ? 112 : 74);

  if (p.def.id === 'hero_sylvanas' && (isW2 || isW3)) {
    const ys = isW3 ? [-48, -16, 16, 48] : [-34, 0, 34];
    ys.forEach((yOff) => {
      G.projectiles.push({
        from: 'player', owner: p, x: p.x + p.facing * 55, y: Math.max(LANE_TOP, Math.min(LANE_BOTTOM, p.y + yOff)),
        vx: p.facing * 940, vfx: isW3 ? 'vfx_rail_beam' : 'vfx_acid_splash',
        mult: isW3 ? 1.95 : 1.55, armorHit: isW3 ? 140 : 90, finisher: true, canInterrupt: true, elem: 'poison',
        pierce: true, maxPierce: 9, hitIds: new Set(), life: 0.78
      });
    });
    spawnVfx(isW3 ? 'vfx_rail_beam' : 'vfx_acid_splash', p.x + p.facing * 75, p.y - 75, isW3 ? 215 : 175, 0.25, true);
  } else if (p.def.isRanged && !isW2 && !isW3 && !isCharged) {
    const offsets = (p.def.id === 'hero_sylvanas' && isFinisher) ? [-28, 0, 28] :
                    ((p.def.id === 'hero_mage' && isFinisher) ? [-18, 18] : [0]);
    offsets.forEach((yOff) => {
      G.projectiles.push({
        from: 'player', owner: p,
        x: p.x + p.facing * 55,
        y: Math.max(LANE_TOP, Math.min(LANE_BOTTOM, p.y + yOff)),
        vx: p.facing * 860,
        vfx: p.legendary ? p.legendary.vfx : (p.def.projVfx || 'vfx_fire_explosion'),
        mult: offsets.length > 1 ? mult * 0.72 : mult,
        armorHit,
        finisher: isFinisher,
        elem: isFinisher ? p.def.elem : null,
        pierce: (p.def.id === 'hero_sylvanas' || p.def.id === 'hero_malfurion'),
        maxPierce: p.def.id === 'hero_sylvanas' ? 3 : 2,
        splashRadius: p.def.id === 'hero_mage' ? 105 : (p.def.id === 'hero_malfurion' ? 85 : 0),
        hitIds: new Set(),
        life: 0.72
      });
    });
  } else {
    const hitCenterX = p.x + p.facing * (reach * 0.55);
    const vfxKey = isCharged ? 'vfx_rail_beam'
      : (isW3 ? ((p.def.w3 && p.def.w3.vfx) || p.def.skillVfx)
      : (isW2 ? ((p.def.w2 && p.def.w2.vfx) || p.def.skillVfx)
      : (p.legendary ? p.legendary.vfx : 'vfx_crit_slash')));
    spawnVfx(vfxKey, hitCenterX, p.y - 75, isW3 ? 265 : ((isW2 || isCharged) ? 225 : (isFinisher ? 180 : 145)), 0.28, true);
    if (isCharged) spawnFloatText('⚡ 蓄力破甲重斬!', p.x, p.y - 165, '#ffe066', true);
    else if (isW3) spawnFloatText(`💥 ${(p.def.w3 && p.def.w3.name) || '破甲重招'}!`, p.x, p.y - 165, '#e599f7', true);

    let hitAny = false;
    G.enemies.forEach(e => {
      const dx = (e.x - p.x) * p.facing;
      const dy = Math.abs(e.y - p.y);
      if (dx >= -45 && dx <= reach + 40 && dy <= zTol) {
        const r = calcHeroDamage(mult, e, p);
        if (act === 'wep1' || act === 'dash') p.cds.wep4 = Math.max(0, p.cds.wep4 - 0.25);
        damageEnemy(e, r.dmg, r.isCrit, isFinisher || isW3 || isCharged, isW2 || isW3 || isCharged, armorHit, r.isAir, (isW2 || isW3 || isCharged || isFinisher) ? p.def.elem : null, p, false);
        hitAny = true;
      }
    });
    G.totems.forEach(tm => {
      if (tm.hp > 0 && Math.abs(tm.x - p.x) <= reach + 45 && Math.abs(tm.y - p.y) <= zTol + 15) {
        damageTotem(tm, Math.round(p.def.atk * mult * 1.4));
        hitAny = true;
      }
    });
    G.props.forEach(pr => {
      if (!pr.broken) {
        const dx = (pr.x - p.x) * p.facing;
        const dy = Math.abs(pr.y - p.y);
        if (dx >= -40 && dx <= reach + 40 && dy <= 78) { damageProp(pr, 45); hitAny = true; }
      }
    });
    if (G.captiveCage && !G.captiveCage.broken) {
      const dx = (G.captiveCage.x - p.x) * p.facing;
      const dy = Math.abs(G.captiveCage.y - p.y);
      if (dx >= -50 && dx <= reach + 55 && dy <= 90) { damageCaptiveCage(isW3 || isW2 ? 95 : 55); hitAny = true; }
    }
    const allyP = (p === G.player) ? G.player2 : G.player;
    if (allyP && !allyP.downed && allyP.iceTombTimer > 0 && Math.hypot(allyP.x - p.x, allyP.y - p.y) <= reach + 65) {
      allyP.iceTombTimer = 0; allyP.iceTombHp = 0;
      spawnVfx('vfx_ice_shatter', allyP.x, allyP.y - 70, 185, 0.3, true);
      spawnFloatText('💥 隊友破冰！', allyP.x, allyP.y - 165, '#38bdf8', true);
      hitAny = true;
    }
    if (hitAny && (isFinisher || isW2 || isW3 || isCharged || p.legendary) && (typeof userSettings === 'undefined' || userSettings.impactFeedback)) G.hitstop = (isW3 || isCharged) ? 0.055 : 0.034;
  }

  if (p.legendary) {
    G.projectiles.push({
      from: 'player', owner: p, x: p.x + p.facing * 70, y: p.y, vx: p.facing * 700,
      vfx: p.legendary.vfx, mult: 0.68, armorHit: 40, finisher: false, elem: p.def.elem, life: 0.42
    });
  }
}

function executePlayerStrike() { executeHeroStrike(G.player); }

function damageEnemy(e, dmg, isCrit, knockLaunch, canInterrupt, armorDmg, isAir, elem, attacker, isUltHit) {
  if (!e || e.dead) return;
  const p = attacker || G.player;

  // 終結處決 EXECUTE（遊戲性 #4）：非 Boss 殘血 <=20% 且暈眩/破甲直接處決！
  if (e.kind !== 'boss' && e.hp > 0 && e.hp <= e.maxHp * 0.22 && (e.stunTimer > 0 || (e.maxArmor > 0 && e.armor <= 0))) {
    dmg = e.hp + 99;
    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.08));
    p.rage = Math.min(p.maxRage, p.rage + 15);
    audio.playSfx('sfx_crit_slash');
    spawnFloatText('💀 終結處決 EXECUTE!', e.x, e.y - 190, '#ff6b6b', true);
  }

  // 魔王多段弱點打斷（v1.7＋v1.2 整併：打斷紅光讀條 -> 暈眩＋重削甲＋全技能冷卻 -3s！）
  if (e.kind === 'boss' && e.telegraph && (canInterrupt || isCrit)) {
    e.telegraph = false;
    e.stunTimer = 2.2;
    e.state = 'idle';
    dmg = Math.round(dmg * 1.42);
    armorDmg = (armorDmg || 40) + Math.max(140, Math.round(e.maxArmor * 0.28));
    if (p && p.cds) {
      p.cds.wep2 = Math.max(0, p.cds.wep2 - 3.0);
      p.cds.wep3 = Math.max(0, p.cds.wep3 - 3.0);
      p.cds.wep4 = Math.max(0, p.cds.wep4 - 3.0);
    }
    audio.playSfx('sfx_shield_break');
    spawnFloatText('⚡ 斷法破招！全CD -3s', e.x, e.y - 215, '#ffe066', true);
  }

  if (e.maxArmor > 0 && e.armor > 0) {
    const gearArmorMul = (G.activeStageGear.includes('w_sulfuras') ? 1.4 : 1) * (G.activeStageGear.includes('s_pierce') ? 1.5 : 1);
    const gearArmorPen = (p && p.gearBonuses && p.gearBonuses.armorPen) ? p.gearBonuses.armorPen : 0;
    const aHit = Math.round(((armorDmg || 30) + gearArmorPen) * G.buffs.armorDmgMul * gearArmorMul * (1 + saveData.talents.t_rage * 0.12));
    e.armor = Math.max(0, e.armor - aHit);
    if (e.armor === 0) {
      e.stunTimer = 2.6;
      e.weakTimer = 4.0; // 4 秒破甲虛弱增傷 +60% 輸出窗口！
      e.state = 'idle';
      e.telegraph = false;
      G.armorBreaks++;
      if (G.coopStats && p) {
        const sk = p.slot === 2 ? 'p2' : 'p1';
        if (G.coopStats[sk]) G.coopStats[sk].breaks++;
      }
      audio.playSfx('sfx_shield_break');
      triggerImpactFeedback(45, 7);
      spawnVfx('vfx_holy_aura', e.x, e.y - 100, 230, 0.42, true);
      spawnFloatText('💥 破甲虛弱！傷害 +60%', e.x, e.y - 245, '#ffd43b', true);
      if (G.armorBreaks >= 5) unlockAchievement('ach_breaker', '破甲大師', 120);
    }
  }

  if (e.kind === 'boss' && e.phaseInvuln > 0) {
    spawnFloatText('轉階段無敵', e.x, e.y - 155, '#ffd43b', false);
    return;
  }

  // Heavy Finisher Execution（魔王僅限 P3 終焉階段 <12% 血量可處決，絕不跳階段秒王！）
  const canExec = (e.kind === 'boss')
    ? (e.phase >= 3 && e.hp / e.maxHp < 0.12)
    : ((e.kind === 'elite' || e.kind === 'bounty') && ((e.hp / e.maxHp < 0.15) || (e.maxArmor > 0 && e.armor <= 0 && e.hp / e.maxHp < 0.22)));
  if (canExec && dmg >= 30) {
    dmg = Math.max(dmg, e.hp + 10);
    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.12));
    p.rage = Math.min(p.maxRage, p.rage + 25);
    G.earnedHonor += 45;
    if (typeof userSettings === 'undefined' || userSettings.impactFeedback) G.hitstop = 0.08;
    spawnVfx('vfx_crit_slash', e.x, e.y - 90, 250, 0.4, true);
    spawnFloatText('☠️ 處決斬殺 EXECUTION!', e.x, e.y - 230, '#ffd43b', true);
  }

  // 魔王防秒殺雙重保護：有護甲減傷 38% ＋ 單擊／大絕硬上限 ＋ 三階段鎖血轉階！
  if (e.kind === 'boss' && e.barHp) {
    const hasBossArmor = (e.armor > 0);
    if (hasBossArmor && !canExec) dmg = Math.round(dmg * 0.62);
    if (!canExec) {
      const capDmg = isUltHit
        ? Math.max(60, Math.round(e.maxHp * (hasBossArmor ? 0.045 : 0.065)))
        : Math.round(e.barHp * 0.18);
      dmg = Math.min(dmg, capDmg);
    }
    const p2Floor = e.barHp * 2;
    const p3Floor = e.barHp;
    if (e.phase === 1 && e.hp - dmg <= p2Floor) {
      e.hp = p2Floor;
      e.phase = 2;
      e.phase2 = true;
      e.phaseInvuln = 1.3;
      e.armor = e.maxArmor;
      e.spd *= 1.14;
      e.stunTimer = 0;
      e.freezeTimer = 0;
      e.telegraph = false;
      e.state = 'idle';
      audio.playSfx('sfx_boss_horn');
      spawnVfx(e.vfx || 'vfx_fire_explosion', e.x, e.y - 100, 300, 0.55, true);
      spawnFloatText('⚠️ PHASE 2 狂暴覺醒！', e.x, e.y - 235, '#ff922b', true);
      showToast(`🔥 ${e.name} 進入【P2 第二階段】！護甲重鑄＋召喚療癒晶柱與護衛＋衝鋒彈幕！`);
      const st = currentStageDef();
      spawnMob(st.mobs[0], Math.max(G.lockMinX + 70, e.x - 160), LANE_TOP + 65, 0.95, 'mob');
      spawnMob(st.mobs[1 % st.mobs.length], Math.min(G.lockMaxX - 70, e.x + 120), LANE_BOTTOM - 55, 0.95, 'mob');
      spawnBossHazard(e);
      if (e.key === 'wow_side_boss_ragnaros' && !e.sonsTriggered) {
        e.sonsTriggered = true;
        triggerBossSignatureMechanic(e, 'sons_of_flame');
      }
      G.totems.push({
        x: Math.max(G.lockMinX + 120, Math.min(G.lockMaxX - 120, e.x - 160)),
        y: LANE_TOP + 55 + Math.random() * 140,
        hp: Math.round(520 + st.id * 65),
        maxHp: Math.round(520 + st.id * 65),
        hitFlash: 0,
        bossRef: e
      });
    } else if (e.phase === 2 && e.hp - dmg <= p3Floor) {
      e.hp = p3Floor;
      e.phase = 3;
      e.phaseInvuln = 1.5;
      e.armor = Math.round(e.maxArmor * 1.2);
      e.spd *= 1.15;
      e.stunTimer = 0;
      e.freezeTimer = 0;
      e.telegraph = false;
      e.state = 'idle';
      audio.playSfx('sfx_boss_horn');
      audio.playSfx('sfx_explosion');
      spawnVfx(e.vfx || 'vfx_fel_shockwave', e.x, e.y - 100, 320, 0.6, true);
      spawnFloatText('💀 PHASE 3 終焉死鬥！', e.x, e.y - 240, '#ff4747', true);
      showToast(`💀 ${e.name} 進入【P3 最終階段】！強化護甲＋五連紅圈大災變＋五向滅世風暴！`);
      spawnBossHazard(e);
      spawnBossPhaseSkill(e);
    } else {
      e.hp -= dmg;
    }
  } else {
    e.hp -= dmg;
  }

  if (e.kind === 'boss' && !e.dead && !e.enrageBgmTriggered && (e.phase >= 2 || e.hp <= e.maxHp * 0.5)) {
    e.enrageBgmTriggered = true;
    audio.playRealBgm('boss_enrage', 'bgm_16_final_overload');
    if (NET.role === 'host' && NET.connected) NET.send({ type: 'bgm', id: 'boss_enrage' });
  }

  G.totalDamage += dmg;
  e.hitFlash = 0.14;
  G.combo++;
  G.comboTimer = 2.8;
  if (G.coopStats && p) {
    const sk = p.slot === 2 ? 'p2' : 'p1';
    const csObj = G.coopStats[sk];
    if (csObj) {
      csObj.damage += dmg;
      csObj.curCombo = (csObj.curCombo || 0) + 1;
      if (csObj.curCombo > csObj.maxCombo) csObj.maxCombo = csObj.curCombo;
    }
  }
  if (G.combo > G.maxComboRun) G.maxComboRun = G.combo;
  if (G.combo > saveData.bestCombo) saveData.bestCombo = G.combo;
  if (isCrit && isUltHit) triggerImpactFeedback(38, 6);
  if (G.combo >= 100) {
    unlockAchievement('ach_100combo', '百斬無雙', 180);
    if (typeof checkAndUnlockTitles === 'function') checkAndUnlockTitles();
  }

  if (G.combo === 25 && G.feverTimer <= 0) {
    G.feverTimer = 10.0;
    audio.playSfx('sfx_multikill');
    showToast('🔥 25 連擊達成！觸發【嗜血狂熱 FEVER】！');
  }

  if (elem) applyElementAndReactions(e, elem, dmg);

  const darkmoonBonus = (saveData.selectedTrinket === 'tr_darkmoon') ? 1.25 : 1.0;
  const rageGain = (e.kind === 'boss' ? 3.0 : 2.1) * (1 + saveData.talents.t_rage * 0.12) * G.buffs.rageMul * darkmoonBonus;
  p.rage = Math.min(p.maxRage, p.rage + rageGain);
  const totalLs = G.buffs.lifesteal * 0.5 + (G.activeStageGear.includes('s_vamp') ? 0.012 : 0);
  if (totalLs > 0) p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * totalLs));
  if (G.activeStageGear.includes('w_frostmourne') && Math.random() < 0.25 && e.kind !== 'boss') { e.freezeTimer = Math.max(e.freezeTimer || 0, 1.4); }
  // v2.1 冰封王座 4 件套：攻擊機率附加極寒冰緩
  if (p && p.gearBonuses && p.gearBonuses.chillOnHit > 0 && Math.random() < p.gearBonuses.chillOnHit) {
    e.chillTimer = Math.max(e.chillTimer || 0, 3.0);
  }

  if ((G.activeStageGear.includes('s_chain') && Math.random() < 0.40) || (G.buffs.chainLightning && Math.random() < 0.35) || (p.def.id === 'hero_thrall' && Math.random() < 0.22)) {
    spawnVfx('vfx_tesla_orb', e.x, e.y - 90, 150, 0.24, true);
    e.hp -= Math.round(dmg * 0.30);
    applyElementAndReactions(e, 'shock', dmg);
  }

  const pushDir = (e.x >= p.x) ? 1 : -1;
  const hasSuperArmor = (e.maxArmor > 0 && e.armor > 0);
  if (!hasSuperArmor && e.kind !== 'boss' && !e.noKnockback) {
    e.vx = pushDir * (knockLaunch ? 260 : 105);
    if (e.z > 10) e.vz = Math.max(e.vz, 235);
    else if (knockLaunch) e.vz = 330;
    e.stunTimer = Math.max(e.stunTimer, knockLaunch ? 0.44 : 0.24);
  } else if (e.kind === 'boss' && !hasSuperArmor) {
    e.vx = pushDir * (knockLaunch ? 95 : 35);
  }

  const label = isAir ? `AIR ${dmg}!` : (isCrit ? `${dmg}!` : `${dmg}`);
  spawnFloatText(label, e.x + (Math.random() * 24 - 12), e.y - 125 - e.z, isAir ? '#74c0fc' : (isCrit ? '#ffe066' : '#ffffff'), isCrit || isAir);

  if (e.hp <= 0 && !e.dead) {
    e.dead = true;
    G.kills++;
    if (G.coopStats && p) {
      const sk = p.slot === 2 ? 'p2' : 'p1';
      if (G.coopStats[sk]) G.coopStats[sk].kills++;
    }
    G.multiKill++;
    G.multiKillTimer = 2.4;
    if (G.multiKill === 3) spawnFloatText('🔥 TRIPLE KILL!', p.x, p.y - 190, '#ffd43b', true);
    else if (G.multiKill === 5) { spawnFloatText('⚡ MEGA KILL! 軍功+30', p.x, p.y - 190, '#ff922b', true); G.earnedHonor += 30; }
    else if (G.multiKill === 8) { spawnFloatText('👑 GODLIKE! 軍功+60', p.x, p.y - 190, '#ff6b6b', true); G.earnedHonor += 60; }

    if (p.def.id === 'hero_dk') p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.04));
    // v2.1 血吼狂戰 4 件套：擊殺回血
    if (p && p.gearBonuses && p.gearBonuses.killHealPct > 0) {
      const kHeal = Math.round(p.maxHp * p.gearBonuses.killHealPct);
      p.hp = Math.min(p.maxHp, p.hp + kHeal);
      spawnFloatText(`+${kHeal}`, p.x, p.y - 170, '#4ade80', false);
    }

    // 血池詞綴：菁英死亡留毒圈
    if (G.activeAffix && G.activeAffix.id === 'sanguine' && (e.kind === 'elite' || e.kind === 'bounty')) {
      G.hazards.push({ x: e.x, y: e.y, radius: 75, timer: 1.4, maxTimer: 1.4, dmg: Math.round(e.atk * 0.7), vfx: 'vfx_acid_splash' });
    }

    const rankMul = getComboRankInfo(G.combo).honorMul * getDiff().honorMul * getCoopScale().honorMul * (G.activeAffix ? 1.35 : 1);
    const baseH = e.kind === 'boss' ? 180 : (e.kind === 'goblin' || e.kind === 'enc_goblin' ? 220 : (e.kind === 'bounty' ? 160 : (e.kind === 'elite' ? 65 : 15)));
    G.earnedHonor += Math.round(baseH * rankMul);
    const baseGold = e.kind === 'boss' ? 240 : (e.kind === 'goblin' || e.kind === 'enc_goblin' ? 260 : (e.kind === 'bounty' ? 180 : (e.kind === 'elite' ? 65 : 15)));
    G.gold += Math.round(baseGold * rankMul);
    spawnVfx(e.kind === 'boss' ? 'vfx_fire_explosion' : 'vfx_crit_slash', e.x, e.y - 80, e.kind === 'boss' ? 280 : 150, 0.38, true);
    audio.playSfx(e.kind === 'boss' ? 'sfx_explosion' : 'sfx_loot_levelup');

    addHeroMasteryXp(p.def.id, e.kind === 'boss' ? 95 : (e.kind === 'elite' || e.kind === 'bounty' ? 28 : 5));
    // v2.1 英雄 RPG 經驗值與升級
    const expGain = e.kind === 'boss' ? 160 : (e.kind === 'bounty' ? 85 : (e.kind === 'elite' ? 50 : (e.kind === 'goblin' || e.kind === 'enc_goblin' ? 75 : 18)));
    const lvRes = grantHeroRpgExp(p.def.id, expGain);
    if (lvRes.leveledUp) {
      p.rpgInfo = getHeroRpgInfo(p.def.id);
      const hpGain = lvRes.levelsGained * 28;
      p.maxHp += hpGain;
      p.hp = Math.min(p.maxHp, p.hp + hpGain + Math.round(p.maxHp * 0.25));
      spawnVfx('vfx_holy_aura', p.x, p.y - 80, 230, 0.5, true);
      spawnFloatText(`✨ LEVEL UP! Lv.${lvRes.newLv}`, p.x, p.y - 210, '#ffe066', true);
      audio.playSfx('sfx_loot_levelup');
      showToast(`⬆️ ${p.def.name} 升至 Lv.${lvRes.newLv}！基礎 HP/ATK 永久提升！`);
    }

    if ((e.kind === 'elite' || e.kind === 'bounty') && Math.random() < 0.20) {
      G.banners.push({ x: e.x, y: e.y, timer: 10.5 });
      showToast('🚩 戰場插下金色戰旗！站入光環享攻速+25%與回血！');
    }
    if (e.kind === 'enc_goblin') {
      spawnGearDrop(e.x, e.y, 'quest_chest');
      saveData.enhanceStones = (saveData.enhanceStones || 0) + 18;
      persistSave();
      spawnFloatText('💎 強化石 +18!', e.x, e.y - 165, '#60a5fa', true);
      showToast('🏆 成功攔截【奇遇盜寶地精】！必掉史詩／傳說裝備光柱＋強化石 +18＋大量軍功！');
    } else if (e.kind === 'mech_egg') {
      if (e.bossRef && !e.bossRef.dead) {
        e.bossRef.stunTimer = Math.max(e.bossRef.stunTimer || 0, 2.0);
        spawnFloatText('💥 鳳凰火蛋擊破！魔王暈眩！', e.bossRef.x, e.bossRef.y - 220, '#ffe066', true);
      }
      showToast('💥 成功擊破【鳳凰涅槃火蛋】，阻止魔王重生並暈眩 2 秒！');
    } else if (e.kind === 'mech_add') {
      const remAdds = G.enemies.filter(other => other !== e && !other.dead && other.kind === 'mech_add');
      if (remAdds.length === 0) {
        const coreIdx = G.bossMechs.findIndex(m => m.type === 'flame_core');
        if (coreIdx >= 0) {
          const core = G.bossMechs.splice(coreIdx, 1)[0];
          if (core.bossRef && !core.bossRef.dead) {
            core.bossRef.stunTimer = Math.max(core.bossRef.stunTimer || 0, 2.0);
            spawnFloatText('💥 烈焰之子全滅！核心解除！', core.bossRef.x, core.bossRef.y - 220, '#69db7c', true);
          }
        }
        showToast('🛡️ 全數擊殺烈焰之子，成功解除核心爆炸危機！');
      }
    } else if (e.kind === 'goblin') {
      spawnDrop(e.x, e.y, true, true);
      spawnGearDrop(e.x + 28, e.y, 'goblin');
      unlockAchievement('ach_goblin', '藏寶獵人', 150);
    } else if (e.kind === 'bounty') {
      G.bountyActive = false;
      spawnDrop(e.x, e.y, true, true);
      spawnGearDrop(e.x + 28, e.y, 'bounty');
      showToast('🏆 懸賞領主討伐成功！掉落傳說橘武＋裝備光柱＋雙倍軍功！');
    } else if (e.kind === 'boss') {
      spawnGearDrop(e.x - 30, e.y, 'boss');
      spawnGearDrop(e.x + 30, e.y, 'boss');
      if (typeof recordBossKill === 'function' && typeof BOSS_MECHANICS !== 'undefined' && BOSS_MECHANICS[e.key]) {
        const fightSec = Math.max(1, Number(((G.runSeconds || 0) - (G.bossFightStartSec || 0)).toFixed(1)));
        recordBossKill(e.key, fightSec);
      }
      G.bossMechs = [];
      // v2.2.1：魔王死亡時一併解除玩家的寒冰墳墓冰凍，避免通關演出期間仍被凍住
      [G.player, G.player2].forEach(pp => { if (pp) { pp.iceTombTimer = 0; pp.iceTombHp = 0; } });
      G.activeMechHint = '';
      G.activeMechHintTimer = 0;
      if (typeof userSettings === 'undefined' || userSettings.impactFeedback) G.hitstop = 0.09;
      G.slowMoTimer = 0.75;
      G.bossClearTimer = 0.75;
      G.hazards = [];
      G.totems = [];
      G.projectiles = G.projectiles.filter(pr => pr.from === 'player');
      G.enemies.forEach(other => {
        if (other !== e && !other.dead && other.hp > 0) {
          other.hp = 0;
          other.dead = true;
          spawnVfx('vfx_crit_slash', other.x, other.y - 80, 140, 0.3, true);
        }
      });
      showToast(`🏆 魔王【${e.name}】討伐成功！掉落 2 道裝備光柱，即將進入軍需整備營地！`);
    } else if (e.kind === 'elite') {
      spawnGearDrop(e.x, e.y, 'elite');
      if (Math.random() < 0.25) spawnDrop(e.x, e.y, false, false);
    } else {
      if (Math.random() < 0.12) spawnGearDrop(e.x, e.y, 'mob');
      if (Math.random() < 0.03) spawnDrop(e.x, e.y, false, false);
    }
  }
}

function damageTotem(tm, dmg) {
  tm.hp -= dmg;
  tm.hitFlash = 0.15;
  audio.playSfx('sfx_shotgun');
  spawnFloatText(`-${dmg}`, tm.x, tm.y - 105, '#da77f2', false);
  if (tm.hp <= 0) {
    spawnVfx('vfx_fel_shockwave', tm.x, tm.y - 60, 260, 0.45, true);
    audio.playSfx('sfx_shield_break');
    if (tm.bossRef && !tm.bossRef.dead) {
      tm.bossRef.stunTimer = Math.max(tm.bossRef.stunTimer, 2.0);
      tm.bossRef.armor = Math.max(0, tm.bossRef.armor - 200);
      spawnFloatText('💥 晶柱爆破！魔王暈眩！', tm.bossRef.x, tm.bossRef.y - 220, '#ffe066', true);
    }
    showToast('💥 暗影療癒晶柱已摧毀！魔王陷入暈眩！');
  }
}

function damageProp(pr, dmg) {
  pr.hp -= dmg;
  pr.hitFlash = 0.14;
  audio.playSfx('sfx_shotgun');
  if (pr.hp <= 0 && !pr.broken) {
    pr.broken = true;
    G.propsBrokenRun++;
    if (pr.isChest) {
      spawnVfx('vfx_holy_aura', pr.x, pr.y - 60, 220, 0.4, true);
      audio.playSfx('sfx_loot_levelup');
      spawnDrop(pr.x, pr.y, true, Math.random() < 0.35);
      spawnGearDrop(pr.x + 26, pr.y, 'chest');
      G.gold += 90;
      spawnFloatText('🎁 史詩寶箱 +90 G！', pr.x, pr.y - 125, '#ffd43b', true);
      return;
    }
    if (pr.key === 'wow_prop_fel_brazier') {
      spawnVfx('vfx_fire_explosion', pr.x, pr.y - 50, 260, 0.42, true);
      audio.playSfx('sfx_explosion');
      G.enemies.forEach(e => {
        if (Math.hypot(e.x - pr.x, e.y - pr.y) < 250) damageEnemy(e, 260 + currentStageDef().id * 35, true, true, true, 120, false, 'burn');
      });
      spawnFloatText('🔥 邪能火盆引爆！', pr.x, pr.y - 110, '#ff922b', true);
    } else if (pr.key === 'wow_prop_ice_crystal') {
      spawnVfx('vfx_ice_shatter', pr.x, pr.y - 50, 250, 0.42, true);
      G.enemies.forEach(e => {
        if (Math.hypot(e.x - pr.x, e.y - pr.y) < 240) {
          e.freezeTimer = 2.5;
          damageEnemy(e, 140 + currentStageDef().id * 22, false, false, true, 90, false, 'chill');
        }
      });
      spawnFloatText('❄️ 寒冰晶簇碎裂凍結！', pr.x, pr.y - 110, '#74c0fc', true);
    } else {
      spawnVfx('vfx_fire_explosion', pr.x, pr.y - 50, 140, 0.26, true);
    }
    // 鐵箱有機率掉落地精投擲炸彈（遊戲性 #7）
    if (pr.key === 'wow_prop_iron_crate' && Math.random() < 0.45) {
      G.drops.push({ kind: 'bomb', key: 'wow_prop_fel_brazier', x: pr.x, y: pr.y, bob: 0 });
    } else {
      G.gold += 25;
    spawnFloatText('+25 G', pr.x, pr.y - 80, '#ffd43b', false);
    if (Math.random() < (G.buffs.bonusLoot ? 0.48 : 0.30)) spawnDrop(pr.x, pr.y, true, false);
    }
  }
}

function spawnDrop(x, y, fromProp, forceLegendary) {
  const luckBonus = saveData.talents.t_luck * 0.04;
  const r = Math.random();
  let item;
  if (forceLegendary || r < (fromProp ? 0.12 : 0.06) + luckBonus) {
    const leg = LEGENDARY_ITEMS[Math.floor(Math.random() * LEGENDARY_ITEMS.length)];
    item = { kind: 'legendary', key: leg.key, leg, x, y, bob: 0 };
  } else if (r < 0.62) {
    item = { kind: 'hp', key: 'wow_item_boar_feast', x, y, bob: 0 };
  } else {
    item = { kind: 'mp', key: 'wow_item_mana_strudel', x, y, bob: 0 };
  }
  G.drops.push(item);
}

// v2.1 戰場裝備光柱掉落
function spawnGearDrop(x, y, sourceKind, forcedRarity) {
  const st = currentStageDef();
  const gear = generateGearItem({
    stageId: st ? st.id : 1,
    diffKey: saveData.difficulty || 'normal',
    sourceKind: sourceKind || 'mob',
    rarity: forcedRarity || undefined
  });
  const rMeta = GEAR_RARITIES[gear.rarity] || GEAR_RARITIES.common;
  const drop = {
    kind: 'gear',
    key: 'wow_prop_iron_crate',
    gear,
    rarityColor: rMeta.color,
    beamH: rMeta.beamH || 90,
    x: Math.max(40, Math.min((G.stageLen || 7200) - 40, x)),
    y: Math.max(LANE_TOP + 12, Math.min(LANE_BOTTOM - 12, y)),
    bob: 0
  };
  G.drops.push(drop);
  return drop;
}

function damagePlayer(rawDmg, attacker, targetPlayer) {
  const p = targetPlayer || G.player;
  if (!p || p.downed || p.invuln > 0 || G.qaGod) return;

  // 格擋與完美彈反判定（遊戲性 #1）
  if (p.state === 'guard') {
    if (p.guardWindow > 0) {
      G.perfectCount++;
      p.invuln = 0.6;
      p.rage = Math.min(p.maxRage, p.rage + 24);
      p.perfectCounterReady = true;
      audio.playSfx('sfx_shield_break');
      spawnVfx('vfx_holy_aura', p.x, p.y - 80, 210, 0.35, true);
      spawnFloatText('🛡️ 完美彈反 PARRY!', p.x, p.y - 160, '#ffe066', true);
      if (attacker && attacker.hp > 0) {
        const refMul = (saveData.selectedTrinket === 'tr_onyxia') ? 2.1 : 1.5;
        attacker.stunTimer = 2.0;
        damageEnemy(attacker, Math.round(rawDmg * refMul + p.def.atk * 1.4), true, true, true, 160);
      }
      if (G.perfectCount >= 3) unlockAchievement('ach_parry', '彈反閃避宗師', 120);
      return;
    } else {
      rawDmg = Math.round(rawDmg * 0.3);
      spawnFloatText('🛡️ 格擋', p.x, p.y - 140, '#a5d8ff', false);
    }
  }

  const trinketDR = (saveData.selectedTrinket === 'tr_onyxia') ? 0.12 : 0;
  const inBanner = G.banners.some(bn => Math.hypot(p.x - bn.x, p.y - bn.y) < 165);
  const stanceMul = (G.stance === 'defense') ? 0.78 : 1.15;
  const gearDR = G.activeStageGear.includes('s_aegis') ? 0.20 : 0;
  const dmg = Math.max(4, Math.round(rawDmg * Math.max(0.2, 1 - G.buffs.dmgReduce - trinketDR - gearDR - (inBanner ? 0.15 : 0)) * stanceMul));
  G.damageTakenRun += dmg;
  p.hp = Math.max(0, p.hp - dmg);
  p.hitFlash = 0.22;
  p.invuln = 0.55;
  p.hurtRecoverTimer = 0.42; // 允許受身震退
  G.combo = 0;
  audio.playSfx('sfx_hit_alarm');
  spawnFloatText(`-${dmg}`, p.x, p.y - 140, '#ff6b6b', true);
  // v2.1 審判聖光 4 件套：受擊聖光反傷＋燃燒
  if (p.gearBonuses && p.gearBonuses.holyThorns > 0 && attacker && !attacker.dead && attacker.hp > 0) {
    const tDmg = Math.max(20, Math.round((p.def.atk + (p.rpgInfo ? p.rpgInfo.atkAdd : 0) + (p.gearBonuses.atk || 0)) * p.gearBonuses.holyThorns));
    damageEnemy(attacker, tDmg, false, false, false, 40, false, 'burn', p, false);
    spawnFloatText(`✨ 聖光反傷 ${tDmg}!`, attacker.x, attacker.y - 160, '#ffe066', false);
  }

  if (p.hp <= 0 && p.def.id === 'hero_paladin' && !p.paladinBubbleUsed) {
    p.paladinBubbleUsed = true;
    p.hp = Math.round(p.maxHp * 0.35);
    p.invuln = 3.0;
    spawnVfx('vfx_holy_aura', p.x, p.y - 80, 240, 0.55, true);
    audio.playSfx('sfx_shield_charge');
    showToast('🛡️ 聖騎士觸發【聖盾術】！');
    return;
  }
  if (p.hp <= 0) {
    if (G.player2) {
      p.downed = true;
      p.reviveProg = 0;
      p.bleedoutTimer = 15.0;
      showToast(`⚠️ ${p.def.name} 瀕死倒地（15 秒）！隊友靠近停留 2.5 秒即可拉起復活！`);
      if (G.player.downed && G.player2.downed && G.state === 'playing') finishRun(false);
    } else {
      finishRun(false);
    }
  }
}


function onStageCleared() {
  const st = currentStageDef();
  // v2.1 過關自動拾取場上尚未撿取的裝備光柱＋通關經驗值
  if (Array.isArray(G.drops)) {
    let autoCount = 0;
    for (let i = G.drops.length - 1; i >= 0; i--) {
      const d = G.drops[i];
      if (d && d.kind === 'gear' && d.gear) {
        addGearToBag(d.gear);
        G.drops.splice(i, 1);
        autoCount++;
      }
    }
    if (autoCount > 0) showToast(`🎒 通關自動收入 ${autoCount} 件戰利品裝備！`);
  }
  if (G.player) {
    const clearExp = 120 + st.id * 25;
    const lvRes = grantHeroRpgExp(G.player.def.id, clearExp);
    if (lvRes.leveledUp) {
      G.player.rpgInfo = getHeroRpgInfo(G.player.def.id);
      showToast(`✨ 通關升級！${G.player.def.name} Lv.${lvRes.newLv}`);
    }
  }
  if (G.mode === 'endless') {
    const wasBossWave = (G.endlessWave % 3 === 0);
    G.endlessWave++;
    if (wasBossWave) {
      G.gold += 160;
      audio.playRealBgm('victory', 'bgm_08_wow_march');
  if (NET.role === 'host' && NET.connected) NET.send({ type: 'bgm', id: 'victory' });
  openRogueModal('stage');
    } else {
      openRogueModal('shrine');
    }
    return;
  }
  if (G.mode === 'campaign') {
    if (!saveData.cleared.includes(st.id)) saveData.cleared.push(st.id);
    if (st.id < STAGES.length) saveData.selectedStage = st.id + 1;
    // 3 星評價（遊戲性 #13）
    let stars = 1;
    if (G.maxComboRun >= 22) stars++;
    if (G.player && G.player.hp >= G.player.maxHp * 0.5) stars++;
    saveData.stars[st.id] = Math.max(saveData.stars[st.id] || 0, stars);
  }
  saveData.honor += G.earnedHonor + Math.round(90 * getDiff().honorMul);
  G.earnedHonor = 0;
  if (saveData.difficulty === 'mythic') saveData.mythicCleared = true;
  if (G.mode === 'bossrush' && G.bossRushIdx >= G.bossRushList.length - 1) saveData.bossRushCleared = true;
  if (typeof checkAndUnlockTitles === 'function') checkAndUnlockTitles();
  persistSave();

  const isFinal = (G.mode === 'campaign' && G.stageIdx >= STAGES.length - 1) ||
                  (G.mode === 'bossrush' && G.bossRushIdx >= G.bossRushList.length - 1);
  if (isFinal) { finishRun(true); return; }
  openRogueModal('stage');
}


function finishRun(victory) {
  if (G.state === 'result') return; // v2.2.1：已結算則不重複結算（雙倒／失血同幀觸發防呆）
  resetInputs();
  resetImpactFeedback();
  G.state = 'result';
  saveData.honor += G.earnedHonor;
  G.earnedHonor = 0;
  persistSave();
  const dps = Math.round(G.totalDamage / Math.max(1, G.runSeconds));
  const gradeScore = (victory ? 40 : 15) + Math.min(35, G.maxComboRun * 0.7) + (G.damageTakenRun < 900 ? 25 : (G.damageTakenRun < 2000 ? 15 : 5));
  const clearGrade = gradeScore >= 85 ? 'S' : (gradeScore >= 65 ? 'A' : (gradeScore >= 45 ? 'B' : 'C'));
  const gradeBonus = clearGrade === 'S' ? 200 : (clearGrade === 'A' ? 120 : (clearGrade === 'B' ? 60 : 20));
  if (victory) { saveData.honor += gradeBonus; persistSave(); audio.playRealBgm('victory', 'bgm_08_wow_march'); if (NET.role === 'host' && NET.connected) NET.send({ type: 'bgm', id: 'victory' }); }
  const title = document.getElementById('resultTitle');
  const stats = document.getElementById('resultStats');
  if (title) title.textContent = victory ? '🏆 艾澤拉斯傳奇稱霸！全團本制霸！' : '💀 英雄倒下了！';
  if (stats) {
    const mvpHtml = G.player2 ? buildCoopMvpHtml(G.player.def.name, G.player2.def.name, G.coopStats) : '';
    stats.innerHTML = `
      主戰：<b>${G.player.def.name}</b> ＋ 援護：<b>${G.player.partnerDef.name}</b>（${G.player.synergy.name}）<br>
      抵達：<b>${currentStageDef().name}</b>（${getDiff().name}）<br>
      總輸出傷害：<b>${G.totalDamage.toLocaleString()}</b>（平均 DPS：<b>${dps.toLocaleString()}</b>）<br>
      擊殺：<b>${G.kills}</b>｜破甲：<b>${G.armorBreaks}</b>｜完美彈反／閃避：<b>${G.perfectCount}</b><br>
      最高連擊：<b>${G.maxComboRun} HIT (${getComboRankInfo(G.maxComboRun).rank})</b>｜團本評級：<b style="color:#ffd43b;">${clearGrade} 級${victory ? ` (+${gradeBonus} 軍功)` : ''}</b><br>
      承傷總計：<b>${G.damageTakenRun.toLocaleString()}</b>｜目前軍功：<b>${saveData.honor}</b>
      ${mvpHtml}
    `;
  }
  if (typeof clearRunCheckpoint === 'function') clearRunCheckpoint();
  if (NET.role === 'host' && NET.connected) {
    NET.send({ type: 'result', victory: !!victory, summary: stats ? stats.innerHTML : '' });
  }
  document.getElementById('resultModal').classList.add('active');
}


function toggleStance() {
  G.stance = (G.stance === 'berserk') ? 'defense' : 'berserk';
  const b = document.getElementById('btnStance');
  if (b) b.textContent = (G.stance === 'berserk') ? '⚔️ 狂暴' : '🛡️ 防禦';
  audio.playSfx('sfx_reload_mag');
  showToast(G.stance === 'berserk' ? '⚔️ 切換【狂暴姿態】：攻擊 +18%' : '🛡️ 切換【防禦姿態】：減傷 +22%・彈反窗延長');
}
function triggerTaunt() {
  if (G.state !== 'playing' || !G.player || G.tauntCd > 0) return;
  G.tauntCd = 12.0;
  G.comboTimer = 3.2;
  G.player.rage = Math.min(G.player.maxRage, G.player.rage + 15);
  spawnVfx('vfx_holy_aura', G.player.x, G.player.y - 80, 210, 0.35, true);
  audio.playSfx('sfx_boss_horn');
  spawnFloatText('📢 戰吼續連擊！怒氣+15', G.player.x, G.player.y - 165, '#ffe066', true);
}
function rescueStuckEnemies() {
  if (!G.player) return;
  let moved = 0;
  G.enemies.forEach(e => {
    if (e.dead || e.hp <= 0) return;
    if (Number.isNaN(e.x) || Number.isNaN(e.y) || e.x < G.lockMinX + 40 || e.x > G.lockMaxX - 40) {
      e.x = Math.max(G.lockMinX + 90, Math.min(G.lockMaxX - 90, G.player.x + 180));
      e.y = Math.max(LANE_TOP + 30, Math.min(LANE_BOTTOM - 30, G.player.y));
      e.enteredArena = true;
      e.freezeTimer = 0;
      e.stunTimer = 0;
      moved++;
    }
  });
  showToast(moved > 0 ? `🔓 已將 ${moved} 名場外敵人拉回戰區！` : '✅ 場內敵人位置皆正常！');
}


// ================= 單一英雄更新（P1 / 連線 P2 / AI 隊友共用） =================
function updateHeroUnit(p, ix, iy, dt, isBossP3) {
  if (!p) return;
  const cdMul = (G.buffs.cdRate || 1.0) * (1 + saveData.talents.t_rage * 0.08) * (p.def.id === 'hero_mage' ? 1.18 : 1) * (isBossP3 ? 1.25 : 1);
  if (p.cds) {
    p.cds.wep2 = Math.max(0, p.cds.wep2 - dt * cdMul);
    p.cds.wep3 = Math.max(0, p.cds.wep3 - dt * cdMul);
    p.cds.wep4 = Math.max(0, p.cds.wep4 - dt * cdMul);
  }
  if (p.downed) return;
  if (p.iceTombTimer > 0) {
    p.iceTombTimer = Math.max(0, p.iceTombTimer - dt);
    if (p.iceTombTimer <= 0) p.iceTombHp = 0;
    return;
  }
  if (p.charging) p.chargeTime += dt;
  if (p.hurtRecoverTimer > 0) p.hurtRecoverTimer -= dt;
  if (p.guardWindow > 0) p.guardWindow -= dt;
  if (p.dashAttackWindow > 0) p.dashAttackWindow = Math.max(0, p.dashAttackWindow - dt);

  const mpBonus = ((p.def.id === 'hero_mage') ? 1.45 : 1.0) * (saveData.selectedTrinket === 'tr_darkmoon' ? 1.25 : 1.0) * (G.stance === 'defense' ? 1.25 : 1.0) * (G.activeStageGear.includes('s_strudel') ? 1.65 : 1.0);
  p.mp = Math.min(p.maxMp, p.mp + 7.8 * mpBonus * G.buffs.mpRegenMul * dt);
  if (p.def.id === 'hero_malfurion') {
    p.malfRegenTimer += dt;
    if (p.malfRegenTimer >= 5.0) {
      p.malfRegenTimer = 0;
      [G.player, G.player2].forEach(tp => {
        if (tp && !tp.downed) tp.hp = Math.min(tp.maxHp, tp.hp + Math.round(tp.maxHp * 0.025));
      });
    }
  }
  if (p.invuln > 0) p.invuln -= dt;
  if (p.hitFlash > 0) p.hitFlash -= dt;
  if (p.comboReset > 0) p.comboReset -= dt;
  if (p.legendaryTimer > 0) { p.legendaryTimer -= dt; if (p.legendaryTimer <= 0) p.legendary = null; }

  G.fountains.forEach(ft => {
    if (!ft.used && Math.hypot(ft.x - p.x, ft.y - p.y) < 88) {
      ft.used = true;
      [G.player, G.player2].forEach(tp => {
        if (tp && !tp.downed) {
          tp.hp = Math.min(tp.maxHp, tp.hp + Math.round(tp.maxHp * 0.30));
          tp.mp = Math.min(tp.maxMp, tp.mp + 35);
        }
      });
      spawnVfx('vfx_holy_aura', ft.x, ft.y - 40, 220, 0.5, true);
      audio.playSfx('sfx_shield_charge');
      showToast('⛲ 觸發【神聖生命噴泉】！全隊回復 30% 生命與法力！');
    }
  });

  if (p.state === 'dodge') {
    p.stateTimer -= dt;
    const dashSpd = 700 * G.buffs.spdMul;
    p.x += (ix !== 0 ? Math.sign(ix) : (p.facing || 1)) * dashSpd * dt;
    p.y += iy * 240 * dt;
    if (p.stateTimer <= 0) p.state = 'idle';
  } else if (p.state === 'guard') {
    p.stateTimer -= dt;
    if (p.stateTimer <= 0) p.state = 'idle';
  } else if (p.state === 'windup') {
    p.stateTimer -= dt;
    if (p.stateTimer <= 0) {
      p.state = 'strike';
      p.stateTimer = (p.activeAttackType === 'wep3' || p.activeAttackType === 'charged') ? 0.24 : (p.activeAttackType === 'wep2' ? 0.20 : 0.15);
      executeHeroStrike(p);
    }
  } else if (p.state === 'strike') {
    p.stateTimer -= dt;
    if (p.stateTimer <= 0) p.state = 'idle';
  } else {
    const mag = Math.hypot(ix, iy);
    if (mag > 0.05) {
      const nx = mag > 1 ? ix / mag : ix, ny = mag > 1 ? iy / mag : iy;
      const gearSpd = (p.gearBonuses && p.gearBonuses.spd) ? p.gearBonuses.spd : 0;
      const terrainSlow = p._terrainSlow || 1.0;
      const spd = (p.def.spd + gearSpd) * terrainSlow * G.buffs.spdMul * (p.legendary ? 1.22 : 1) * (G.feverTimer > 0 ? 1.15 : 1) * (G.activeStageGear.includes('w_warglaives') ? 1.15 : 1);
      p.x += nx * spd * dt;
      p.y += ny * (spd * 0.68) * dt;
      if (Math.abs(nx) > 0.08) p.facing = nx > 0 ? 1 : -1;
      p.stridePhase += dt * 13;
    }
  }

  resolveObstacleCollision(p, G.obstacles, false);
  const minX = G.waveLocked ? (G.lockMinX + 45) : 45;
  const maxX = G.waveLocked ? (G.lockMaxX - 45) : (G.stageLen - 45);
  p.x = Math.max(minX, Math.min(maxX, p.x));
  p.y = Math.max(LANE_TOP, Math.min(LANE_BOTTOM, p.y));
}

// v2.2.2：AI 隊友危險避讓向量（G.bossMechs / G.hazards / G.projectiles），必要預警期觸發 dodge
function computeAiHazardAvoidance(p2) {
  if (!p2 || p2.downed) return { active: false, ix: 0, iy: 0, wantDodge: false };
  let ax = 0, ay = 0;
  let wantDodge = false;
  const centerX = G.lockMinX + CANVAS_W * 0.5;
  const centerY = (LANE_TOP + LANE_BOTTOM) * 0.5;
  const pushAway = (cx, cy, weight) => {
    let dx = p2.x - cx;
    let dy = p2.y - cy;
    let d = Math.hypot(dx, dy);
    if (d < 1) {
      dx = centerX - p2.x;
      dy = centerY - p2.y;
      d = Math.hypot(dx, dy) || 1;
      if (d < 1) { dx = 1; dy = 0; d = 1; }
    }
    ax += (dx / d) * weight;
    ay += (dy / d) * weight;
  };
  const pushPerpFromSeg = (x1, y1, x2, y2, px, py, weight) => {
    const sx = x2 - x1, sy = y2 - y1;
    const lenSq = sx * sx + sy * sy;
    let t = lenSq > 0.0001 ? ((px - x1) * sx + (py - y1) * sy) / lenSq : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + t * sx, cy = y1 + t * sy;
    let dx = px - cx, dy = py - cy;
    let d = Math.hypot(dx, dy);
    if (d < 1) {
      const len = Math.sqrt(lenSq) || 1;
      dx = -sy / len;
      dy = sx / len;
      d = 1;
    }
    ax += (dx / d) * weight;
    ay += (dy / d) * weight;
  };

  // 1. 16 魔王專屬機制
  if (Array.isArray(G.bossMechs)) {
    for (let i = 0; i < G.bossMechs.length; i++) {
      const m = G.bossMechs[i];
      if (!m) continue;
      if (m.type === 'deep_breath') {
        const dx = m.safeX - p2.x, dy = m.safeY - p2.y;
        const dist = Math.hypot(dx, dy);
        if (dist > m.safeR * 0.72) {
          const d = dist || 1;
          ax += (dx / d) * 3.5;
          ay += (dy / d) * 3.5;
          if (m.state === 'warn' && (m.warnTimer || 0) <= 0.45 && dist > m.safeR * 0.92) {
            wantDodge = true;
          }
        }
      } else if (m.type === 'defile') {
        const dist = Math.hypot(p2.x - m.x, p2.y - m.y);
        if (dist < m.radius + 48) {
          pushAway(m.x, m.y, 2.6);
          if (m.state === 'warn' && (m.warnTimer || 0) <= 0.35 && dist < m.radius) {
            wantDodge = true;
          }
        }
      } else if (m.type === 'dark_glare') {
        const ex = m.x + Math.cos(m.angle || 0) * (m.length || 680);
        const ey = m.y + Math.sin(m.angle || 0) * ((m.length || 680) * 0.42);
        const bw = m.width || 32;
        const dist = pointToSegDist(p2.x, p2.y - 40, m.x, m.y, ex, ey);
        if (dist < bw + 56) {
          pushPerpFromSeg(m.x, m.y, ex, ey, p2.x, p2.y - 40, 2.8);
          if ((m.state === 'active' && dist < bw + 28) || (m.state === 'warn' && (m.warnTimer || 0) <= 0.35 && dist < bw + 30)) {
            wantDodge = true;
          }
        }
      } else if (m.type === 'dual_flames' && m.c1 && m.c2) {
        const d1 = Math.hypot(p2.x - m.c1.x, p2.y - m.c1.y);
        const d2 = Math.hypot(p2.x - m.c2.x, p2.y - m.c2.y);
        const dSeg = pointToSegDist(p2.x, p2.y, m.c1.x, m.c1.y, m.c2.x, m.c2.y);
        if (d1 < m.radius + 36) pushAway(m.c1.x, m.c1.y, 2.4);
        if (d2 < m.radius + 36) pushAway(m.c2.x, m.c2.y, 2.4);
        if (dSeg < 58) pushPerpFromSeg(m.c1.x, m.c1.y, m.c2.x, m.c2.y, p2.x, p2.y, 2.4);
        if (m.state === 'warn' && (m.warnTimer || 0) <= 0.35 && (d1 < m.radius || d2 < m.radius || dSeg < 34)) {
          wantDodge = true;
        }
      } else if (m.type === 'ice_tomb') {
        const dist = Math.hypot(p2.x - m.targetX, p2.y - m.targetY);
        if (dist < m.radius + 40) {
          pushAway(m.targetX, m.targetY, 2.6);
          if ((m.warnTimer || 0) <= 0.35 && dist < m.radius + 10) wantDodge = true;
        }
      } else if (m.type === 'iron_star') {
        const halfBand = (m.laneH || 90) * 0.55 + 24;
        if (Math.abs(p2.y - m.laneY) < halfBand) {
          const roomAbove = (m.laneY - halfBand) - LANE_TOP;
          const roomBelow = LANE_BOTTOM - (m.laneY + halfBand);
          let dirY = p2.y >= m.laneY ? 1 : -1;
          if (dirY < 0 && roomAbove < 20) dirY = 1;
          else if (dirY > 0 && roomBelow < 20) dirY = -1;
          ay += dirY * 3.0;
          if (m.state === 'active' && Math.abs(p2.x - m.x) < 160) wantDodge = true;
        }
      }
    }
  }

  // 2. 一般地面紅圈危害 G.hazards
  if (Array.isArray(G.hazards)) {
    for (let i = 0; i < G.hazards.length; i++) {
      const hz = G.hazards[i];
      if (!hz) continue;
      const dist = Math.hypot(p2.x - hz.x, p2.y - hz.y);
      if (dist < hz.radius + 36) {
        pushAway(hz.x, hz.y, 2.6);
        if ((hz.timer || 0) <= 0.35 && dist < hz.radius + 10) wantDodge = true;
      }
    }
  }

  // 3. 敵方投射物 G.projectiles
  if (Array.isArray(G.projectiles)) {
    for (let i = 0; i < G.projectiles.length; i++) {
      const pr = G.projectiles[i];
      if (!pr || pr.from !== 'enemy') continue;
      const rx = p2.x - pr.x, ry = p2.y - pr.y;
      const dist = Math.hypot(rx, ry);
      if (dist >= 190) continue;
      const pvx = pr.vx || 0, pvy = pr.vy || 0;
      const dot = rx * pvx + ry * pvy;
      if (dot <= 0) continue;
      const vLen = Math.hypot(pvx, pvy) || 1;
      const perpDist = Math.abs(rx * pvy - ry * pvx) / vLen;
      if (perpDist < 62) {
        // 垂直彈道側移，避免貼住上下車道邊界
        let nx = -pvy / vLen, ny = pvx / vLen;
        if (rx * nx + ry * ny < 0) { nx = -nx; ny = -ny; }
        if (p2.y <= LANE_TOP + 28 && ny < 0) ny = -ny;
        else if (p2.y >= LANE_BOTTOM - 28 && ny > 0) ny = -ny;
        ax += nx * 2.2;
        ay += ny * 2.2;
        if (dist < 105) wantDodge = true;
      }
    }
  }

  const mag = Math.hypot(ax, ay);
  if (mag < 0.05) return { active: false, ix: 0, iy: 0, wantDodge: false };

  // 邊界防頂牆修正
  if (p2.y <= LANE_TOP + 22 && ay < 0) {
    ay = 0;
    if (Math.abs(ax) < 0.2) ax = p2.x < centerX ? 1 : -1;
  } else if (p2.y >= LANE_BOTTOM - 22 && ay > 0) {
    ay = 0;
    if (Math.abs(ax) < 0.2) ax = p2.x < centerX ? 1 : -1;
  }
  const fMag = Math.hypot(ax, ay) || 1;
  return { active: true, ix: ax / fMag, iy: ay / fMag, wantDodge };
}

function updateAiCoopBuddy(p2, dt) {
  if (!p2 || p2.downed) return { ix: 0, iy: 0 };
  // v2.2.1：AI 掙脫寒冰墳墓加 0.25 秒間隔（原本每幀連點，約 3 幀就破冰）
  if (p2.iceTombTimer > 0) {
    p2._aiIceCd = (p2._aiIceCd || 0) - dt;
    if (p2._aiIceCd <= 0) {
      p2._aiIceCd = 0.25;
      triggerHeroAction(p2, 'wep1');
    }
    return { ix: 0, iy: 0 };
  }
  p2._aiIceCd = 0;
  // v2.2.2：AI 主動避開紅圈／污染／雷射／投射物，必要預警期觸發閃避 dodge
  p2._aiDodgeCd = Math.max(0, (p2._aiDodgeCd || 0) - dt);
  const avoid = computeAiHazardAvoidance(p2);
  if (avoid.active) {
    if (Math.abs(avoid.ix) > 0.08) p2.facing = avoid.ix > 0 ? 1 : -1;
    if (avoid.wantDodge && p2._aiDodgeCd <= 0 && p2.state !== 'dodge' && (p2.invuln || 0) <= 0) {
      p2._aiDodgeCd = 1.2;
      triggerHeroAction(p2, 'dodge');
    }
    return { ix: avoid.ix, iy: avoid.iy };
  }
  if (G.player && G.player.downed) {
    const dx = G.player.x - p2.x, dy = G.player.y - p2.y;
    const d = Math.hypot(dx, dy) || 1;
    return d > 40 ? { ix: dx / d, iy: dy / d } : { ix: 0, iy: 0 };
  }
  let nearest = null, bestD = 9999;
  G.enemies.forEach(e => {
    if (e.dead || e.hp <= 0) return;
    const d = Math.hypot(e.x - p2.x, e.y - p2.y);
    if (d < bestD) { bestD = d; nearest = e; }
  });
  if (!nearest) {
    const dx = (G.player.x - 90) - p2.x, dy = (G.player.y + 40) - p2.y;
    const d = Math.hypot(dx, dy);
    return d > 55 ? { ix: dx / d, iy: dy / d } : { ix: 0, iy: 0 };
  }
  const dx = nearest.x - p2.x, dy = nearest.y - p2.y;
  p2.facing = dx >= 0 ? 1 : -1;
  if (Math.abs(dx) <= p2.def.range && Math.abs(dy) <= 68) {
    if (p2.cds.wep4 <= 0 && (nearest.kind === 'boss' || G.enemies.length >= 6)) triggerHeroAction(p2, 'wep4');
    else if (p2.cds.wep3 <= 0) triggerHeroAction(p2, 'wep3');
    else if (p2.cds.wep2 <= 0) triggerHeroAction(p2, 'wep2');
    else triggerHeroAction(p2, 'wep1');
    return { ix: 0, iy: 0 };
  }
  const d = Math.hypot(dx, dy) || 1;
  return { ix: dx / d, iy: dy / d };
}

// ================= 主更新迴圈 =================
// v2.2.2：雙人斷線收尾處理（Host 轉 AI 接管不拖累團滅；Client 清空快照安全回大廳）
function handleCoopDisconnect(wasHost) {
  const inBattle = (G.state === 'playing' || G.state === 'paused' || G.state === 'rogue' || G.state === 'prep' || G.state === 'merchant');
  if (wasHost) {
    if (inBattle && G.player2) {
      G.p2AiTakeover = true;
      NET.p2Input = { ix: 0, iy: 0 };
      if (G.player2.downed) {
        G.player2.bleedoutTimer = Math.max(G.player2.bleedoutTimer || 0, 15.0);
      }
      const nm2 = document.getElementById('hudHeroNameP2');
      if (nm2 && G.player2.def) nm2.textContent = 'AI接管 ' + G.player2.def.name;
      showToast('⚠️ P2 隊友已斷線，已自動轉由 AI 接管繼續作戰！');
    } else {
      showToast('⚠️ P2 隊友已斷開連線');
      if (typeof renderLobby === 'function') renderLobby();
    }
  } else {
    NET.remoteSnapshot = null;
    resetImpactFeedback();
    G.flashAlpha = 0;
    G.resonanceTimer = 0;
    G.resonanceBanner = '';
    if (typeof NET !== 'undefined' && NET.disconnect) NET.disconnect(true);
    if (inBattle) {
      if (typeof returnToLobby === 'function') returnToLobby(true);
      showToast('⚠️ 與房主連線中斷，已安全返回主大廳！');
      if (typeof NET !== 'undefined' && NET.updateStatusUi) {
        NET.updateStatusUi('⚠️ 與房主連線中斷，已返回大廳', '#ff8787');
      }
    } else {
      showToast('⚠️ 與房主連線中斷');
      if (typeof renderLobby === 'function') renderLobby();
    }
  }
}

function update(dt) {
  if (G.state !== 'playing') return;
  if (NET.role === 'client' && NET.connected) {
    // v2.2.2：Client 端也遞減合體無雙橫幅與全螢幕閃光計時器
    decayImpactFeedback(dt);
    if (G.flashAlpha > 0) G.flashAlpha = Math.max(0, G.flashAlpha - dt * 1.4);
    if (G.resonanceTimer > 0) {
      if (G.resonanceTimer > 2.2 && !G._clientResShakeDone) {
        G._clientResShakeDone = true;
        triggerImpactFeedback(55, 10);
      }
      G.resonanceTimer = Math.max(0, G.resonanceTimer - dt);
      if (G.resonanceTimer <= 0) {
        G.resonanceBanner = '';
        G._clientResShakeDone = false;
      }
    }
    let cix = 0, ciy = 0;
    if (keys['a'] || keys['arrowleft']) cix -= 1;
    if (keys['d'] || keys['arrowright']) cix += 1;
    if (keys['w'] || keys['arrowup']) ciy -= 1;
    if (keys['s'] || keys['arrowdown']) ciy += 1;
    if (joy.active) {
      if (Math.abs(joy.dx) > 0.14) cix = Number(joy.dx.toFixed(2));
      if (Math.abs(joy.dy) > 0.14) ciy = Number(joy.dy.toFixed(2));
    }
    const nowMs = performance.now();
    const changed = (cix !== NET.lastSentIx || ciy !== NET.lastSentIy);
    const moving = (cix !== 0 || ciy !== 0);
    if (changed || (moving && nowMs - NET.lastInputSendTime >= 50)) {
      NET.lastSentIx = cix;
      NET.lastSentIy = ciy;
      NET.lastInputSendTime = nowMs;
      NET.send({ type: 'input', ix: cix, iy: ciy });
    }
    return;
  }
  if (!G.player) return;
  if (G.qaSpeed) dt *= 1.5;
  G.runSeconds += dt;
  decayImpactFeedback(dt);

  if (G.hitstop > 0) { G.hitstop -= dt; return; }
  if (G.bossClearTimer > 0) {
    G.bossClearTimer -= dt;
    if (G.bossClearTimer <= 0) {
      G.enemies = [];
      onStageCleared();
      return;
    }
  }
  let worldDt = dt;
  if (G.slowMoTimer > 0) { G.slowMoTimer -= dt; worldDt = dt * 0.45; }

  if (G.flashAlpha > 0) G.flashAlpha = Math.max(0, G.flashAlpha - dt * 1.4);
  if (G.comboTimer > 0) { G.comboTimer -= dt; if (G.comboTimer <= 0) G.combo = 0; }
  if (G.multiKillTimer > 0) { G.multiKillTimer -= dt; if (G.multiKillTimer <= 0) G.multiKill = 0; }
  if (G.feverTimer > 0) G.feverTimer = Math.max(0, G.feverTimer - dt);
  if (G.allyCd > 0) G.allyCd = Math.max(0, G.allyCd - dt);
  if (G.tauntCd > 0) G.tauntCd = Math.max(0, G.tauntCd - dt);
  // Banners heal & timer (v1.4 #4)
  for (let bi = G.banners.length - 1; bi >= 0; bi--) {
    const bn = G.banners[bi];
    bn.timer -= dt;
    if (Math.hypot(G.player.x - bn.x, G.player.y - bn.y) < 165) {
      G.player.hp = Math.min(G.player.maxHp, G.player.hp + G.player.maxHp * 0.03 * dt);
    }
    if (bn.timer <= 0) G.banners.splice(bi, 1);
  }
  // Boss Healing Totems (v1.4 #7)
  for (let ti = G.totems.length - 1; ti >= 0; ti--) {
    const tm = G.totems[ti];
    if (tm.hitFlash > 0) tm.hitFlash -= dt;
    if (tm.hp <= 0 || !tm.bossRef || tm.bossRef.dead) { G.totems.splice(ti, 1); continue; }
    tm.bossRef.hp = Math.min(tm.bossRef.maxHp, tm.bossRef.hp + tm.bossRef.maxHp * 0.015 * worldDt);
  }
  // Dynamic Weather update (v1.4 #10) + Foreground parallax particles (v2.1)
  G.weatherParticles.forEach(wp => {
    wp.x += wp.vx * dt; wp.y += wp.vy * dt;
    if (wp.x < 0) wp.x += CANVAS_W; if (wp.x > CANVAS_W) wp.x -= CANVAS_W;
    if (wp.y < 0) wp.y += CANVAS_H; if (wp.y > CANVAS_H) wp.y -= CANVAS_H;
  });
  G.fgParticles.forEach(fp => {
    fp.x += fp.vx * dt; fp.y += fp.vy * dt;
    if (fp.x < -40) fp.x += CANVAS_W + 80; if (fp.x > CANVAS_W + 40) fp.x -= CANVAS_W + 80;
    if (fp.y < -40) fp.y += CANVAS_H + 80; if (fp.y > CANVAS_H + 40) fp.y -= CANVAS_H + 80;
  });
  G.obstacles.forEach(obs => { if (obs.hitFlash > 0) obs.hitFlash = Math.max(0, obs.hitFlash - dt); });
  // v2.1 局內 3 懸賞任務完成檢查（直接獎勵史詩／傳說裝備寶箱與軍功）
  if (Array.isArray(G.battleQuests) && G.battleQuests.length > 0) {
    G.battleQuests.forEach(q => {
      if (!q.done && q.check()) {
        q.done = true;
        const stNow = currentStageDef();
        G.earnedHonor += q.rewardHonor || 150;
        const rewardGear = generateGearItem({
          stageId: stNow ? stNow.id : 1,
          diffKey: saveData.difficulty || 'normal',
          sourceKind: 'quest_chest'
        });
        addGearToBag(rewardGear);
        const rMeta = GEAR_RARITIES[rewardGear.rarity] || GEAR_RARITIES.epic;
        audio.playSfx('sfx_multikill');
        showToast(`📜 懸賞達成【${q.label}】！獲 ${rMeta.name}【${rewardGear.name}】＋軍功 ${q.rewardHonor}！`);
        if (G.player) spawnFloatText(`🎁 ${rMeta.name}寶箱!`, G.player.x, G.player.y - 195, rMeta.color, true);
      }
    });
    G.runQuestDone = G.battleQuests.every(q => q.done);
  } else if (G.runQuest && !G.runQuestDone && G.runQuest.check()) {
    G.runQuestDone = true;
    G.earnedHonor += 250;
    G.gold += 180;
    audio.playSfx('sfx_multikill');
    showToast(`📜 懸賞任務達成【${G.runQuest.label}】！軍功 +250！`);
  }
  if (G.bountyActive) {
    G.bountyTimer -= dt;
    if (G.bountyTimer <= 0) {
      G.bountyActive = false;
      G.enemies = G.enemies.filter(e => e.kind !== 'bounty');
      showToast('💨 懸賞領主已撤離！');
    }
  }

  const p = G.player;

  // 3 段式大絕連擊波（嚴格受魔王防秒殺上限約束）
  for (let ui = G.ultStrikes.length - 1; ui >= 0; ui--) {
    const us = G.ultStrikes[ui];
    us.delay -= dt;
    if (us.delay <= 0) {
      const owner = us.owner || G.player;
      const ultVfx = (owner.def.w4 && owner.def.w4.vfx) || owner.def.ultVfx;
      for (let k = 0; k < 4; k++) {
        spawnVfx(ultVfx, G.camX + 180 + k * 270 + (us.wave * 40), LANE_TOP + 65 + ((k + us.wave) % 2) * 125, 235, 0.38, true);
      }
      G.enemies.forEach(e => {
        if (!e.dead && e.x >= G.camX - 80 && e.x <= G.camX + CANVAS_W + 80) {
          const isHeavy = (e.kind === 'boss' || e.kind === 'elite' || e.kind === 'bounty');
          const waveMult = (isHeavy ? 1.15 : 1.55) * G.buffs.ultMul;
          const r = calcHeroDamage(waveMult, e, owner);
          damageEnemy(e, r.dmg, true, us.wave === 2, true, 125, false, owner.def.elem, owner, true);
          if (owner.def.id === 'hero_dk' && !e.dead && us.wave === 0) {
            e.freezeTimer = Math.max(e.freezeTimer, e.kind === 'boss' ? 1.4 : 2.6);
            e.telegraph = false; e.state = 'idle';
          }
        }
      });
      G.ultStrikes.splice(ui, 1);
    }
  }

  if (G.allyUnit) {
    const al = G.allyUnit;
    al.timer -= dt;
    al.x += al.facing * 420 * dt;
    if (!al.struck && al.timer < 0.75) {
      al.struck = true;
      spawnVfx(al.def.skillVfx, al.x + al.facing * 80, al.y - 80, 260, 0.42, true);
      audio.playSfx('sfx_explosion');
      G.enemies.forEach(e => {
        if (Math.abs(e.x - al.x) < 290 && Math.abs(e.y - al.y) < 145) {
          const r = calcHeroDamage(1.9, e, G.player);
          damageEnemy(e, r.dmg, true, true, true, 120, false, al.def.elem, G.player, false);
        }
      });
    }
    if (al.timer <= 0) G.allyUnit = null;
  }

  const activeBoss = G.enemies.find(e => e.kind === 'boss' && !e.dead);
  const isBossP3 = !!(activeBoss && activeBoss.phase >= 3);

  let ix = 0, iy = 0;
  if (keys['a'] || keys['arrowleft']) ix -= 1;
  if (keys['d'] || keys['arrowright']) ix += 1;
  if (keys['w'] || keys['arrowup']) iy -= 1;
  if (keys['s'] || keys['arrowdown']) iy += 1;
  if (joy.active) {
    if (Math.abs(joy.dx) > 0.14) ix = joy.dx;
    if (Math.abs(joy.dy) > 0.14) iy = joy.dy;
  }
  updateHeroUnit(G.player, ix, iy, dt, isBossP3);

  if (G.coopUltWindow && G.coopUltWindow.timer > 0) {
    G.coopUltWindow.timer = Math.max(0, G.coopUltWindow.timer - dt);
    if (G.coopUltWindow.timer <= 0) G.coopUltWindow.ownerSlot = 0;
  }
  if (G.resonanceTimer > 0) {
    G.resonanceTimer = Math.max(0, G.resonanceTimer - dt);
    if (G.resonanceTimer <= 0) G.resonanceBanner = '';
  }
  if (G.activeMechHintTimer > 0) {
    G.activeMechHintTimer = Math.max(0, G.activeMechHintTimer - dt);
    if (G.activeMechHintTimer <= 0) G.activeMechHint = '';
  }

  if (G.player2) {
    let ix2 = 0, iy2 = 0;
    if (NET.role === 'host' && NET.connected) {
      ix2 = NET.p2Input.ix; iy2 = NET.p2Input.iy;
    } else if (G.aiCoopSim || G.p2AiTakeover) {
      const ai = updateAiCoopBuddy(G.player2, dt);
      ix2 = ai.ix; iy2 = ai.iy;
    }
    updateHeroUnit(G.player2, ix2, iy2, dt, isBossP3);

    // v2.2 雙人瀕死倒地（15 秒失血）＋靠近 2.5 秒圓形戰復讀條（回復 45% HP）
    [[G.player, G.player2], [G.player2, G.player]].forEach(([downedP, rescuer]) => {
      if (!downedP.downed) return;
      const inReach = !rescuer.downed && Math.hypot(downedP.x - rescuer.x, downedP.y - rescuer.y) < 95;
      // v2.2.1：救援者被冰凍／受擊震退／閃避／格擋（被控或位移）時讀條中斷並歸零；離開範圍同樣歸零
      const rescuerBusy = inReach && ((rescuer.iceTombTimer || 0) > 0 || (rescuer.hurtRecoverTimer || 0) > 0 || rescuer.state === 'dodge' || (rescuer.stunTimer || 0) > 0);
      const rescuing = inReach && !rescuerBusy;
      if (!rescuing && (downedP.reviveProg || 0) > 0) {
        downedP.reviveProg = 0;
        if (rescuerBusy) spawnFloatText('❌ 戰復中斷', downedP.x, downedP.y - 150, '#fca5a5', false);
      }
      if (rescuing) {
        downedP.reviveProg += dt;
        if (downedP.reviveProg >= 2.5) {
          downedP.downed = false;
          downedP.reviveProg = 0;
          downedP.bleedoutTimer = 0;
          downedP.hp = Math.round(downedP.maxHp * 0.45);
          downedP.invuln = 2.2;
          if (typeof saveData !== 'undefined') {
            saveData.totalRevives = (saveData.totalRevives || 0) + 1;
            if (typeof checkAndUnlockTitles === 'function') checkAndUnlockTitles();
            if (typeof persistSave === 'function') persistSave();
          }
          spawnVfx('vfx_holy_aura', downedP.x, downedP.y - 80, 220, 0.45, true);
          audio.playSfx('sfx_loot_levelup');
          showToast(`💚 ${rescuer.def.name} 戰復成功！${downedP.def.name} 回復 45% 生命！`);
        }
      } else {
        downedP.bleedoutTimer = Math.max(0, (downedP.bleedoutTimer || 0) - dt);
        if (downedP.bleedoutTimer <= 0 && G.state === 'playing') {
          // v2.2.2：斷線後由 AI 接管的 P2 失血歸零只安全撤離，不拖累活著的 P1 團滅
          if (downedP === G.player2 && G.p2AiTakeover && G.player && !G.player.downed) {
            G.player2 = null;
            G.p2AiTakeover = false;
            const p2Hud = document.getElementById('p2Hud');
            if (p2Hud) p2Hud.classList.remove('active');
            showToast('⚠️ 斷線的 P2 AI 隊友已撤離戰場，你仍可單人繼續作戰！');
            return;
          }
          showToast(`💀 ${downedP.def.name} 瀕死失血過多，小隊團滅！`);
          finishRun(false);
        }
      }
    });
  }

  // v2.2 解救陣營俘虜 NPC（35 秒跟隨自動攻擊並嘲諷吸怪）
  if (G.captiveCage && G.captiveCage.hitFlash > 0) G.captiveCage.hitFlash = Math.max(0, G.captiveCage.hitFlash - dt);
  if (G.captiveNpc) {
    const npc = G.captiveNpc;
    npc.timer -= dt;
    npc.atkCd -= dt;
    npc.tauntCd -= dt;
    let nearest = null, bestD = 9999;
    G.enemies.forEach(e => {
      if (e.dead || e.hp <= 0) return;
      const d = Math.hypot(e.x - npc.x, e.y - npc.y);
      if (d < bestD) { bestD = d; nearest = e; }
    });
    const tx = nearest ? nearest.x : (G.player.x - 85);
    const ty = nearest ? nearest.y : (G.player.y + 30);
    const ddx = tx - npc.x, ddy = ty - npc.y;
    const dist = Math.hypot(ddx, ddy) || 1;
    npc.facing = ddx >= 0 ? 1 : -1;
    if (dist > (nearest ? 95 : 55)) {
      npc.x += (ddx / dist) * 265 * dt;
      npc.y += (ddy / dist) * 185 * dt;
      npc.stridePhase += dt * 11;
    }
    if (nearest && dist <= 135 && npc.atkCd <= 0) {
      npc.atkCd = 0.72;
      const ndmg = Math.round((G.player.def.atk * 0.9) * (1 + (currentStageDef().id || 1) * 0.08));
      damageEnemy(nearest, ndmg, false, false, false, 45, false, npc.def.elem, G.player, false);
      spawnVfx('vfx_crit_slash', nearest.x, nearest.y - 70, 120, 0.2, true);
    }
    if (npc.tauntCd <= 0) {
      npc.tauntCd = 3.5;
      G.enemies.forEach(e => {
        if (!e.dead && e.kind !== 'boss' && e.kind !== 'enc_goblin' && Math.hypot(e.x - npc.x, e.y - npc.y) < 320) {
          e.tauntTarget = npc;
          e.tauntTimer = 2.6;
        }
      });
    }
    if (npc.timer <= 0) {
      showToast(`👋 【${npc.name}】完成支援，榮耀退場！`);
      G.captiveNpc = null;
    }
  }

  const livingPlayers = [G.player, G.player2].filter(u => u && !u.downed);

  if (!G.waveLocked && G.mode === 'campaign') {
    const leadX = (G.player2 && !G.player2.downed && !G.player.downed)
      ? Math.max(G.player.x, G.player2.x)
      : (G.player.downed && G.player2 ? G.player2.x : G.player.x);
    const targetCam = Math.max(0, Math.min(G.stageLen - CANVAS_W, leadX - CANVAS_W * 0.38));
    G.camX += (targetCam - G.camX) * Math.min(1, dt * 7);
    const nextWave = G.waveIndex + 1;
    if (nextWave < WAVE_TRIGGERS.length && G.camX >= WAVE_TRIGGERS[nextWave]) spawnWave(nextWave);
  }

  // Pick up drops (including Goblin Throwable Bomb!)
  for (let i = G.drops.length - 1; i >= 0; i--) {
    const d = G.drops[i];
    d.bob += dt * 5;
    if (Math.hypot(d.x - p.x, d.y - p.y) < 76) {
      audio.playSfx('sfx_loot_levelup');
      if (d.kind === 'hp') {
        const hAmt = Math.round(p.maxHp * 0.20);
        p.hp = Math.min(p.maxHp, p.hp + hAmt);
        spawnFloatText(`🍖 +${hAmt} HP`, d.x, d.y - 60, '#69db7c', true);
      } else if (d.kind === 'mp') {
        p.mp = Math.min(p.maxMp, p.mp + 55);
        p.rage = Math.min(p.maxRage, p.rage + 28);
        spawnFloatText('🥐 法力＋無雙！', d.x, d.y - 60, '#74c0fc', true);
      } else if (d.kind === 'bomb') {
        // 地精高爆炸彈投擲（遊戲性 #7）
        const bx = p.x + p.facing * 240;
        spawnVfx('vfx_fire_explosion', bx, p.y - 60, 290, 0.48, true);
        audio.playSfx('sfx_explosion');
        G.enemies.forEach(e => {
          if (Math.hypot(e.x - bx, e.y - p.y) < 260) damageEnemy(e, 340 + currentStageDef().id * 45, true, true, true, 160, false, 'burn');
        });
        showToast('💣 投擲【地精高爆炸彈】！炸飛前方敵陣！');
      } else if (d.kind === 'legendary') {
        p.legendary = d.leg;
        p.legendaryTimer = 12 * (1 + saveData.talents.t_luck * 0.15);
        spawnVfx(d.leg.vfx, p.x, p.y - 80, 220, 0.4, true);
        showToast(`👑 拾取傳說橘武：${d.leg.name}！`);
      } else if (d.kind === 'gear' && d.gear) {
        const added = addGearToBag(d.gear);
        const rMeta = GEAR_RARITIES[d.gear.rarity] || GEAR_RARITIES.common;
        if (added) {
          spawnFloatText(`🎒 ${rMeta.name}・${d.gear.name}`, d.x, d.y - 82, rMeta.color, d.gear.rarity === 'epic' || d.gear.rarity === 'legendary');
          showToast(`✨ 獲得 ${rMeta.name}裝備：【${d.gear.name}】（已存入永久背包）`);
        } else {
          spawnFloatText(`💎 滿包自動分解 +${rMeta.salvageStones}石`, d.x, d.y - 82, '#a5d8ff', false);
        }
      }
      G.drops.splice(i, 1);
    }
  }

  for (let i = G.hazards.length - 1; i >= 0; i--) {
    const hz = G.hazards[i];
    hz.timer -= worldDt;
    if (hz.timer <= 0) {
      spawnVfx(hz.vfx, hz.x, hz.y - 45, 210, 0.36, true);
      audio.playSfx('sfx_explosion');
      livingPlayers.forEach(lp => { if (Math.hypot(lp.x - hz.x, lp.y - hz.y) < hz.radius + 25) damagePlayer(hz.dmg, null, lp); });
      G.hazards.splice(i, 1);
    }
  }

  // v2.2 魔王專屬機制更新迴圈
  for (let mi = G.bossMechs.length - 1; mi >= 0; mi--) {
    const m = G.bossMechs[mi];
    if (m.type === 'defile') {
      if (m.state === 'warn') {
        m.warnTimer -= worldDt;
        if (m.warnTimer <= 0) m.state = 'active';
      } else {
        m.duration -= worldDt;
        m.tickCd -= worldDt;
        const someoneInside = livingPlayers.some(lp => Math.hypot(lp.x - m.x, lp.y - m.y) < m.radius);
        if (someoneInside) m.radius = Math.min(m.maxRadius, m.radius + m.growRate * worldDt);
        if (m.tickCd <= 0 && someoneInside) {
          m.tickCd = 0.45;
          livingPlayers.forEach(lp => {
            if (Math.hypot(lp.x - m.x, lp.y - m.y) < m.radius) damagePlayer(m.dmg, null, lp);
          });
        }
        if (m.duration <= 0) G.bossMechs.splice(mi, 1);
      }
    } else if (m.type === 'flame_core') {
      m.timer -= worldDt;
      if (m.timer <= 0) {
        const aliveAdds = G.enemies.filter(e => !e.dead && e.kind === 'mech_add');
        if (aliveAdds.length > 0) {
          spawnVfx('vfx_fire_explosion', m.x, m.y - 40, 340, 0.55, true);
          audio.playSfx('sfx_explosion');
          livingPlayers.forEach(lp => damagePlayer(m.dmg, null, lp));
          showToast('🔥 烈焰之子引爆熔岩核心！全場火焰衝擊！');
          G.enemies = G.enemies.filter(e => e.kind !== 'mech_add');
        }
        G.bossMechs.splice(mi, 1);
      }
    } else if (m.type === 'dark_glare') {
      if (m.bossRef && !m.bossRef.dead) { m.x = m.bossRef.x; m.y = m.bossRef.y - 70; }
      if (m.state === 'warn') {
        m.warnTimer -= worldDt;
        if (m.warnTimer <= 0) m.state = 'active';
      } else {
        m.duration -= worldDt;
        m.angle += m.rotSpeed * worldDt;
        m.tickCd -= worldDt;
        const ex = m.x + Math.cos(m.angle) * m.length;
        const ey = m.y + Math.sin(m.angle) * (m.length * 0.42);
        livingPlayers.forEach(lp => {
          const dist = pointToSegDist(lp.x, lp.y - 40, m.x, m.y, ex, ey);
          if (dist < m.width + 18) {
            if (lp.invuln > 0 || lp.state === 'dodge') {
              if (!m._dodged) {
                m._dodged = true;
                lp.rage = Math.min(lp.maxRage, lp.rage + 12);
                spawnFloatText('⚡ 閃避穿過雷射！', lp.x, lp.y - 165, '#69db7c', true);
              }
            } else if (m.tickCd <= 0) {
              m.tickCd = 0.4;
              damagePlayer(m.dmg, m.bossRef || null, lp);
            }
          }
        });
        if (m.duration <= 0) G.bossMechs.splice(mi, 1);
      }
    } else if (m.type === 'deep_breath') {
      if (m.state === 'warn') {
        m.warnTimer -= worldDt;
        if (m.warnTimer <= 0) {
          m.state = 'active';
          audio.playSfx('sfx_explosion');
          if (!m.hitDone) {
            m.hitDone = true;
            livingPlayers.forEach(lp => {
              const inSafe = Math.hypot(lp.x - m.safeX, lp.y - m.safeY) <= m.safeR;
              if (inSafe) spawnFloatText('🛡️ 安全區規避！', lp.x, lp.y - 165, '#4ade80', true);
              else damagePlayer(m.dmg, null, lp);
            });
          }
        }
      } else {
        m.duration -= worldDt;
        if (m.duration <= 0) G.bossMechs.splice(mi, 1);
      }
    } else if (m.type === 'dual_flames') {
      if (m.state === 'warn') {
        m.warnTimer -= worldDt;
        if (m.warnTimer <= 0) m.state = 'active';
      } else {
        m.duration -= worldDt;
        m.tickCd -= worldDt;
        if (m.tickCd <= 0) {
          m.tickCd = 0.5;
          livingPlayers.forEach(lp => {
            const in1 = Math.hypot(lp.x - m.c1.x, lp.y - m.c1.y) < m.radius;
            const in2 = Math.hypot(lp.x - m.c2.x, lp.y - m.c2.y) < m.radius;
            const onLine = pointToSegDist(lp.x, lp.y, m.c1.x, m.c1.y, m.c2.x, m.c2.y) < 28;
            if (in1 || in2 || onLine) damagePlayer(m.dmg, null, lp);
          });
        }
        if (m.duration <= 0) G.bossMechs.splice(mi, 1);
      }
    } else if (m.type === 'ice_tomb') {
      m.warnTimer -= worldDt;
      if (m.warnTimer <= 0) {
        spawnVfx('vfx_ice_shatter', m.targetX, m.targetY - 40, 210, 0.4, true);
        livingPlayers.forEach(lp => {
          if (Math.hypot(lp.x - m.targetX, lp.y - m.targetY) < m.radius && lp.invuln <= 0 && lp.state !== 'dodge') {
            lp.iceTombTimer = 4.0;
            lp.iceTombHp = 3;
            damagePlayer(m.dmg, null, lp);
            spawnFloatText('🧊 寒冰墳墓！連點掙脫！', lp.x, lp.y - 175, '#38bdf8', true);
          }
        });
        G.bossMechs.splice(mi, 1);
      }
    } else if (m.type === 'iron_star') {
      if (m.state === 'warn') {
        m.warnTimer -= worldDt;
        if (m.warnTimer <= 0) { m.state = 'active'; audio.playSfx('sfx_shield_charge'); }
      } else {
        m.x += m.vx * worldDt;
        livingPlayers.forEach(lp => {
          if (!m.hitPlayers.has(lp.slot) && Math.abs(lp.x - m.x) < 58 && Math.abs(lp.y - m.laneY) < m.laneH * 0.55) {
            m.hitPlayers.add(lp.slot);
            damagePlayer(m.dmg, null, lp);
            spawnFloatText('💥 鋼鐵之星撞擊！', lp.x, lp.y - 165, '#f43f5e', true);
          }
        });
        G.enemies.forEach(e => {
          if (!e.dead && e.kind === 'mob' && Math.abs(e.x - m.x) < 55 && Math.abs(e.y - m.laneY) < m.laneH * 0.55) {
            damageEnemy(e, Math.round(e.maxHp * 0.4), false, true, false, 60);
          }
        });
        if (m.x < G.lockMinX - 180 || m.x > G.lockMaxX + 180) G.bossMechs.splice(mi, 1);
      }
    }
  }

  for (let i = G.projectiles.length - 1; i >= 0; i--) {
    const pr = G.projectiles[i];
    const useDt = (pr.from === 'enemy') ? worldDt : dt;
    pr.x += pr.vx * useDt;
    if (pr.vy) pr.y += pr.vy * useDt;
    pr.life -= useDt;
    let hit = false;
    if (pr.from === 'player') {
      for (const e of G.enemies) {
        if (e.dead || e.hp <= 0) continue;
        if (pr.hitIds && pr.hitIds.has(e)) continue;
        if (Math.abs(e.x - pr.x) < 62 && Math.abs(e.y - pr.y) < 68) {
          const r = calcHeroDamage(pr.mult, e);
          damageEnemy(e, r.dmg, r.isCrit, pr.finisher, !!pr.canInterrupt, pr.armorHit || 30, r.isAir, pr.elem);
          if (r.isSnipe) spawnFloatText('🎯 SNIPE!', e.x, e.y - 165, '#74c0fc', false);
          spawnVfx(pr.vfx, e.x, e.y - 80, pr.splashRadius ? 175 : 140, 0.22, true);
          // Ranged Splash AoE (Mage Fireball / Malfurion Starbolt)
          if (pr.splashRadius > 0) {
            G.enemies.forEach(e2 => {
              if (e2 !== e && !e2.dead && e2.hp > 0 && Math.hypot(e2.x - e.x, e2.y - e.y) <= pr.splashRadius) {
                damageEnemy(e2, Math.round(r.dmg * 0.65), false, false, false, 18, false, pr.elem);
              }
            });
          }
          if (pr.pierce && pr.hitIds) {
            pr.hitIds.add(e);
            if (pr.maxPierce && pr.hitIds.size >= pr.maxPierce) { hit = true; break; }
          } else {
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const tm of G.totems) {
          if (tm.hp > 0 && Math.abs(tm.x - pr.x) < 55 && Math.abs(tm.y - pr.y) < 62) {
            damageTotem(tm, Math.round(p.def.atk * pr.mult * 1.25));
            hit = true; break;
          }
        }
      }
      if (!hit) {
        for (const prop of G.props) {
          if (pr.hitIds && pr.hitIds.has(prop)) continue;
          if (!prop.broken && Math.abs(prop.x - pr.x) < 55 && Math.abs(prop.y - pr.y) < 60) {
            damageProp(prop, 45);
            if (pr.pierce && pr.hitIds) {
              pr.hitIds.add(prop);
            } else {
              hit = true; break;
            }
          }
        }
      }
    } else {
      for (const lp of livingPlayers) {
        if (Math.abs(lp.x - pr.x) < 52 && Math.abs(lp.y - pr.y) < 56) {
          damagePlayer(pr.dmg, pr.owner || null, lp);
          spawnVfx(pr.vfx, lp.x, lp.y - 80, 140, 0.25, true);
          hit = true;
          break;
        }
      }
    }
    if (hit || pr.life <= 0) G.projectiles.splice(i, 1);
  }

  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    if (e.dead || e.hp <= 0) { G.enemies.splice(i, 1); continue; }
    if (e.hitFlash > 0) e.hitFlash -= dt;
    if (e.weakTimer > 0) e.weakTimer -= worldDt;
    if (e.wallSlamCd > 0) e.wallSlamCd = Math.max(0, e.wallSlamCd - dt);

    // 元素異常持續傷害
    if (e.burnTimer > 0) { e.burnTimer -= worldDt; e.hp -= 28 * worldDt; }
    if (e.poisonTimer > 0) { e.poisonTimer -= worldDt; e.hp -= 24 * worldDt; }
    if (e.chillTimer > 0) e.chillTimer -= worldDt;
    if (e.shockTimer > 0) e.shockTimer -= worldDt;
    if (e.hp <= 0 && !e.dead) { damageEnemy(e, 1, false, false, false, 0); continue; }

    if (e.z > 0 || e.vz > 0) {
      e.z += e.vz * worldDt;
      e.vz -= 940 * worldDt;
      if (e.z < 0) { e.z = 0; e.vz = 0; }
    }
    if (Number.isNaN(e.x) || Number.isNaN(e.y)) { e.x = G.lockMinX + 200; e.y = 545; e.enteredArena = true; }
    e.spawnAge = (e.spawnAge || 0) + worldDt;
    if (Math.abs(e.vx) > 5) {
      const nextX = e.x + e.vx * worldDt;
      // Never knock an un-entered enemy further outside the locked arena!
      if (e.enteredArena || (nextX >= G.lockMinX + 35 && nextX <= G.lockMaxX - 35) || Math.abs(nextX - (G.lockMinX + CANVAS_W / 2)) < Math.abs(e.x - (G.lockMinX + CANVAS_W / 2))) {
        e.x = nextX;
      }
      resolveObstacleCollision(e, G.obstacles, true);
      e.vx *= Math.pow(0.05, worldDt);
    }
    if (!e.enteredArena && e.x >= G.lockMinX + 42 && e.x <= G.lockMaxX - 42) e.enteredArena = true;
    // Hard anti-softlock watchdog: force any straggler inside arena after 2.2s!
    if (!e.enteredArena && e.spawnAge > 2.2) {
      e.x = Math.max(G.lockMinX + 65, Math.min(G.lockMaxX - 65, e.x));
      e.enteredArena = true;
    }
    if (e.freezeTimer > 0) {
      e.freezeTimer -= worldDt;
      e.telegraph = false;
      if (!e.enteredArena) e.x += Math.sign((G.lockMinX + CANVAS_W / 2) - e.x) * 140 * worldDt;
      continue;
    }
    if (e.stunTimer > 0) {
      e.stunTimer -= worldDt;
      if (e.enteredArena) e.x = Math.max(G.lockMinX + 35, Math.min(G.lockMaxX - 35, e.x));
      else e.x += Math.sign((G.lockMinX + CANVAS_W / 2) - e.x) * 140 * worldDt;
      continue;
    }

    // 藏寶哥布林向右逃跑
    if (e.kind === 'goblin') {
      e.facing = 1;
      e.x += e.spd * worldDt;
      e.stridePhase += worldDt * 14;
      if (e.x > G.lockMaxX + 40) {
        G.enemies.splice(i, 1);
        showToast('💨 藏寶小鬼溜走了！');
      }
      continue;
    }
    // v2.2 奇遇盜寶地精（場內折返逃竄 15 秒，不卡波次）
    if (e.kind === 'enc_goblin') {
      e.escapeTimer -= worldDt;
      e.x += (e.dir || 1) * e.spd * worldDt;
      e.stridePhase += worldDt * 15;
      if (e.x > G.lockMaxX - 75) { e.dir = -1; e.facing = -1; }
      if (e.x < G.lockMinX + 75) { e.dir = 1; e.facing = 1; }
      if (e.escapeTimer <= 0) {
        G.enemies.splice(i, 1);
        showToast('💨 盜寶地精打開傳送門逃脫了！');
      }
      continue;
    }
    // v2.2 鳳凰涅槃火蛋（限時未打爆則全場爆炸並替魔王回血 6%）
    if (e.kind === 'mech_egg') {
      e.eggTimer -= worldDt;
      if (e.eggTimer <= 0) {
        spawnVfx('vfx_fire_explosion', e.x, e.y - 50, 320, 0.5, true);
        audio.playSfx('sfx_explosion');
        livingPlayers.forEach(lp => damagePlayer(e.mechDmg || 110, e.bossRef || null, lp));
        if (e.bossRef && !e.bossRef.dead) {
          e.bossRef.hp = Math.min(e.bossRef.maxHp, e.bossRef.hp + Math.round(e.bossRef.maxHp * 0.06));
          spawnFloatText('🔥 鳳凰涅槃！魔王回血 6%', e.bossRef.x, e.bossRef.y - 220, '#fb923c', true);
        }
        G.enemies.splice(i, 1);
      }
      continue;
    }
    // v2.2 烈焰之子／孢子核心朝中央核心移動
    if (e.kind === 'mech_add') {
      const cdx = (e.coreTargetX || (G.lockMinX + CANVAS_W * 0.5)) - e.x;
      const cdy = (e.coreTargetY || 545) - e.y;
      const cdist = Math.hypot(cdx, cdy) || 1;
      e.facing = cdx >= 0 ? 1 : -1;
      e.x += (cdx / cdist) * e.spd * worldDt;
      e.y += (cdy / cdist) * e.spd * 0.7 * worldDt;
      e.stridePhase += worldDt * 10;
      // v2.2.1：套用 3D 障礙碰撞，被石柱擋住時沿 Z 軸繞行；並限制在戰區與車道內
      if (resolveObstacleCollision(e, G.obstacles, true).collided) {
        let nearObs = null, nearD = 1e9;
        G.obstacles.forEach((ob) => {
          if (!ob || !ob.solid) return;
          const dd = Math.hypot(ob.x - e.x, ob.y - e.y);
          if (dd < nearD) { nearD = dd; nearObs = ob; }
        });
        if (nearObs) e.y += (e.y >= nearObs.y ? 1 : -1) * e.spd * 1.3 * worldDt;
        resolveObstacleCollision(e, G.obstacles, true);
      }
      e.x = Math.max(G.lockMinX + 35, Math.min(G.lockMaxX - 35, e.x));
      e.y = Math.max(LANE_TOP, Math.min(LANE_BOTTOM, e.y));
      if (cdist < 44) {
        const coreIdx = G.bossMechs.findIndex(m => m.type === 'flame_core');
        const cDmg = coreIdx >= 0 ? G.bossMechs[coreIdx].dmg : 120;
        if (coreIdx >= 0) G.bossMechs.splice(coreIdx, 1);
        spawnVfx('vfx_fire_explosion', e.x, e.y - 40, 340, 0.55, true);
        audio.playSfx('sfx_explosion');
        livingPlayers.forEach(lp => damagePlayer(cDmg, null, lp));
        showToast('🔥 烈焰之子觸及核心，引發全場火焰衝擊波！');
        G.enemies.splice(i, 1);
      }
      continue;
    }

    if (e.tauntTimer > 0) { e.tauntTimer -= worldDt; if (e.tauntTimer <= 0) e.tauntTarget = null; }
    const targetP = (e.tauntTarget && G.captiveNpc)
      ? e.tauntTarget
      : ((livingPlayers.length === 2 && Math.hypot(G.player2.x - e.x, G.player2.y - e.y) < Math.hypot(G.player.x - e.x, G.player.y - e.y)) ? G.player2 : (livingPlayers[0] || G.player));
    const dx = targetP.x - e.x, dy = targetP.y - e.y;
    e.facing = dx >= 0 ? 1 : -1;
    const spdMod = (e.chillTimer > 0 ? 0.6 : 1.0) * (e.aura === 'frenzy' ? 1.18 : 1.0) * (e._terrainSlow || 1.0);

    if (e.kind === 'boss') {
      if (e.phaseInvuln > 0) e.phaseInvuln -= dt;
      e.hazardCd -= worldDt;
      e.specialCd -= worldDt;
      if (typeof e.sigMechCd === 'number') {
        e.sigMechCd -= worldDt;
        if (e.sigMechCd <= 0 && e.sigMech) {
          e.sigMechCd = e.sigMech.cd || 11.0;
          triggerBossSignatureMechanic(e);
        }
      }
      const ph = e.phase || 1;
      if (e.hazardCd <= 0) {
        e.hazardCd = ph >= 3 ? 4.0 : (ph === 2 ? 5.0 : 6.6);
        spawnBossHazard(e);
      }
      if (e.specialCd <= 0) {
        e.specialCd = ph >= 3 ? 4.2 : (ph === 2 ? 5.4 : 6.4);
        spawnBossPhaseSkill(e);
      }
    }

    if (e.state === 'windup') {
      e.stateTimer -= worldDt;
      if (e.stateTimer <= 0) {
        e.state = 'strike';
        e.stateTimer = 0.28;
        e.telegraph = false;
        if (Math.abs(dx) <= e.range + 35 && Math.abs(dy) <= 78) {
          damagePlayer(e.atk, e, targetP);
          if (e.aura === 'vamp') e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.04));
          spawnVfx(e.vfx || 'vfx_crit_slash', targetP.x, targetP.y - 75, e.kind === 'boss' ? 210 : 130, 0.28, true);
        } else if (e.kind === 'boss' || e.rangedMob) {
          G.projectiles.push({ from: 'enemy', owner: e, x: e.x + e.facing * 70, y: e.y, vx: e.facing * 540, vfx: e.vfx || 'vfx_fire_explosion', dmg: Math.round(e.atk * 0.85), life: 1.15 });
        }
      }
    } else if (e.state === 'strike') {
      e.stateTimer -= worldDt;
      if (e.stateTimer <= 0) {
        e.state = 'idle';
        const raging = (G.activeAffix && G.activeAffix.id === 'raging' && e.hp < e.maxHp * 0.35) ? 0.72 : 1.0;
        e.aiCd = (e.kind === 'boss' ? (e.phase >= 3 ? 0.62 : (e.phase === 2 ? 0.80 : 0.98)) : 0.64) * raging;
      }
    } else {
      e.aiCd -= worldDt;
      if (Math.abs(dx) <= e.range && Math.abs(dy) <= 58 && e.aiCd <= 0) {
        e.state = 'windup';
        e.stateTimer = e.kind === 'boss' ? (e.phase2 ? 0.48 : 0.58) : 0.36;
        e.telegraph = (e.kind === 'boss');
      } else {
        const safePX = Math.max(G.lockMinX + 140, Math.min(G.lockMaxX - 140, targetP.x));
        const targetX = e.enteredArena ? (targetP.x + (e.x >= targetP.x ? 1 : -1) * (e.range * 0.78)) : safePX;
        const mx = targetX - e.x, my = targetP.y - e.y;
        const mDist = Math.hypot(mx, my) || 1;
        e.x += (mx / mDist) * e.spd * spdMod * worldDt;
        e.y += (my / mDist) * (e.spd * 0.65) * spdMod * worldDt;
        e.stridePhase += worldDt * 9;
      }
    }
    resolveObstacleCollision(e, G.obstacles, true);
    if (e.enteredArena) e.x = Math.max(G.lockMinX + 35, Math.min(G.lockMaxX - 35, e.x));
    e.y = Math.max(LANE_TOP, Math.min(LANE_BOTTOM, e.y));
  }

  if (G.waveLocked && !G.bossSpawned && !G.waveSubSpawned && G.mode === 'campaign' && G.enemies.length <= 3) {
    spawnWaveReinforcements();
  }

  if (G.waveLocked && G.enemies.length === 0 && G.bossClearTimer <= 0) {
    if (G.mode === 'endless') {
      onStageCleared();
      return;
    }
    if (G.bossSpawned) {
      onStageCleared();
      return;
    } else {
      G.waveLocked = false;
      // 第 3 波與第 6 波（王前菁英三巨頭後）開啟中場戰神祭壇祝福！
      if ((G.waveIndex === 2 || G.waveIndex === 5) && !G.shrinesDone[G.waveIndex] && G.mode === 'campaign') {
        G.shrinesDone[G.waveIndex] = true;
        openRogueModal('shrine');
        return;
      }
      if (G.waveIndex === 3 && !G.merchantDone && G.mode === 'campaign') {
        G.merchantDone = true;
        openMerchantModal();
        return;
      }
      showToast(`⚡ 區域 ${G.waveIndex + 1}/8 肅清！向右繼續推進 ➔`);
    }
  }

  for (let i = G.vfxList.length - 1; i >= 0; i--) { G.vfxList[i].timer -= dt; if (G.vfxList[i].timer <= 0) G.vfxList.splice(i, 1); }
  for (let i = G.floatTexts.length - 1; i >= 0; i--) { const f = G.floatTexts[i]; f.y += f.vy * dt; f.timer -= dt; if (f.timer <= 0) G.floatTexts.splice(i, 1); }
  G.props.forEach(pr => { if (pr.hitFlash > 0) pr.hitFlash -= dt; });

  // Host 20Hz 快照廣播給 P2 Client（完整含道具、投射物、魔王階段與冷卻）
  if (NET.role === 'host' && NET.connected) {
    const now = performance.now();
    if (now - NET.lastSyncTime >= 50) {
      NET.lastSyncTime = now;
      NET.send({ type: 'snap', s: buildHostSnapshot() });
    }
  }
  // 自動檢查點：每 2 秒儲存一次，防手機轉向重整跳出
  if (G.state === 'playing' && NET.role !== 'client') {
    const nowCk = performance.now();
    if (!G._lastCkptTime || nowCk - G._lastCkptTime >= 2000) {
      G._lastCkptTime = nowCk;
      if (typeof saveRunCheckpoint === 'function') saveRunCheckpoint(false);
    }
  }
}

// ================= 2.5D 渲染引擎 =================
function drawSpriteAnchored(img, screenX, groundY, elevationZ, heightPx, flipX, hitFlash, tintAlpha) {
  if (!img || !img.complete || !img.naturalWidth) return;
  const aspect = img.naturalWidth / img.naturalHeight;
  const w = heightPx * aspect, h = heightPx, footOffset = h * BASELINE_RATIO;
  const shScale = Math.max(0.55, 1 - elevationZ / 420);
  const shW = w * 0.52 * shScale, shH = shW * 0.30;
  ctx.drawImage(shadowCanvas, screenX - shW / 2, groundY - shH / 2, shW, shH);

  ctx.save();
  ctx.translate(screenX, groundY - elevationZ);
  if (flipX) ctx.scale(-1, 1);
  if (tintAlpha !== undefined && tintAlpha < 1) ctx.globalAlpha = tintAlpha;
  ctx.drawImage(img, -w / 2, -footOffset, w, h);
  if (hitFlash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.72;
    ctx.drawImage(img, -w / 2, -footOffset, w, h);
  }
  ctx.restore();
}


// v2.2.2：Host 快照建立（含輕量 bm 魔王機制、ob 3D 障礙物、冰墓與戰復狀態、機制橫幅提示）
function buildHostSnapshot() {
  const packPlayer = (p, includeCds) => {
    if (!p) return null;
    const o = {
      id: p.def.id, x: Math.round(p.x), y: Math.round(p.y),
      f: p.facing, st: p.state, hp: Math.ceil(p.hp), mhp: p.maxHp,
      mp: Math.ceil(p.mp), mmp: p.maxMp, rg: Math.ceil(p.rage), mrg: p.maxRage,
      dn: !!p.downed,
      it: (p.iceTombTimer || 0) > 0 ? Number(p.iceTombTimer.toFixed(2)) : 0,
      ih: p.iceTombHp || 0,
      rp: p.downed ? Number((p.reviveProg || 0).toFixed(2)) : 0,
      bt: p.downed ? Math.ceil(p.bleedoutTimer || 0) : 0
    };
    if (includeCds) o.cds = p.cds;
    return o;
  };
  const round1 = (v) => Number(Math.max(0, v || 0).toFixed(1));
  const bm = (G.bossMechs || []).map(m => {
    const base = { type: m.type, state: m.state, color: m.color, name: m.name || '' };
    if (m.type === 'defile') {
      return Object.assign(base, { warnTimer: round1(m.warnTimer), x: Math.round(m.x), y: Math.round(m.y), radius: Math.round(m.radius) });
    }
    if (m.type === 'flame_core') {
      return Object.assign(base, { timer: round1(m.timer), x: Math.round(m.x), y: Math.round(m.y) });
    }
    if (m.type === 'dark_glare') {
      return Object.assign(base, { warnTimer: round1(m.warnTimer), x: Math.round(m.x), y: Math.round(m.y), angle: Number((m.angle || 0).toFixed(3)), length: m.length, width: m.width });
    }
    if (m.type === 'deep_breath') {
      return Object.assign(base, { warnTimer: round1(m.warnTimer), safeX: Math.round(m.safeX), safeY: Math.round(m.safeY), safeR: Math.round(m.safeR) });
    }
    if (m.type === 'dual_flames') {
      return Object.assign(base, { warnTimer: round1(m.warnTimer), c1: { x: Math.round(m.c1.x), y: Math.round(m.c1.y) }, c2: { x: Math.round(m.c2.x), y: Math.round(m.c2.y) }, radius: Math.round(m.radius) });
    }
    if (m.type === 'ice_tomb') {
      return Object.assign(base, { warnTimer: round1(m.warnTimer), targetX: Math.round(m.targetX), targetY: Math.round(m.targetY), radius: Math.round(m.radius) });
    }
    if (m.type === 'iron_star') {
      return Object.assign(base, { warnTimer: round1(m.warnTimer), x: Math.round(m.x), laneY: Math.round(m.laneY), laneH: Math.round(m.laneH) });
    }
    return base;
  });
  return {
    stIdx: G.stageIdx, mode: G.mode, camX: Math.round(G.camX), waveIndex: G.waveIndex,
    kills: G.kills, combo: G.combo, gold: G.gold, honor: G.earnedHonor,
    mh: (G.activeMechHintTimer > 0 && G.activeMechHint) ? G.activeMechHint : '',
    p1: packPlayer(G.player, false),
    p2: packPlayer(G.player2, true),
    en: (G.enemies || []).map(e => {
      const eo = {
        k: e.key, x: Math.round(e.x), y: Math.round(e.y), z: Math.round(e.z), f: e.facing,
        st: e.state, hp: Math.ceil(e.hp), mhp: e.maxHp, ar: Math.ceil(e.armor), mar: e.maxArmor,
        sc: e.scale, kd: e.kind, nm: e.name, t3: e.isThreeFrame, tg: e.telegraph, ph: e.phase || 1, bh: e.barHp || e.maxHp
      };
      if (e.kind === 'mech_egg') eo.et = round1(e.eggTimer);
      return eo;
    }),
    hz: (G.hazards || []).map(h => ({ x: Math.round(h.x), y: Math.round(h.y), r: h.radius, t: h.timer, mt: h.maxTimer })),
    ob: (G.obstacles || []).map(o => ({
      kind: o.kind, solid: !!o.solid, theme: o.theme,
      x: Math.round(o.x), y: Math.round(o.y), w: o.w, d: o.d, h: o.h,
      hitFlash: o.hitFlash > 0 ? 1 : 0
    })),
    bm,
    pr: (G.props || []).map(pr => ({ k: pr.key, x: Math.round(pr.x), y: Math.round(pr.y) })),
    dr: (G.drops || []).map(dr => ({ k: dr.key, x: Math.round(dr.x), y: Math.round(dr.y) })),
    pj: (G.projectiles || []).map(pj => ({ x: Math.round(pj.x), y: Math.round(pj.y), c: pj.color || '#ffd43b', r: pj.radius || 12 }))
  };
}

// v2.2.2：Host/Client 共用繪製 — 玩家寒冰墳墓＋瀕死 2.5s 圓形戰復讀條
function drawPlayerStatusOverlay(sx, y, opts) {
  if (!ctx || !opts) return;
  if ((opts.iceTombTimer || 0) > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(56,189,248,0.38)';
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx, y - 195);
    ctx.lineTo(sx + 48, y - 95);
    ctx.lineTo(sx + 34, y);
    ctx.lineTo(sx - 34, y);
    ctx.lineTo(sx - 48, y - 95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText(`🧊 連點掙脫 (${opts.iceTombHp || 0})`, sx, y - 208);
    ctx.restore();
  }
  if (!opts.showLabel && !opts.downed && !opts.titleText) return;
  ctx.save();
  if (opts.downed) {
    const pct = Math.max(0, Math.min(1, (opts.reviveProg || 0) / 2.5));
    const cy = y - 228;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(sx, cy, 20, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#4ade80';
    ctx.beginPath(); ctx.arc(sx, cy, 20, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2); ctx.stroke();
    ctx.font = '900 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.fillText(pct > 0 ? `💚 戰復 ${Math.round(pct * 100)}%` : `💀 瀕死 ${Math.ceil(opts.bleedoutTimer || 0)}s`, sx, cy - 28);
  } else {
    ctx.textAlign = 'center';
    if (opts.showLabel) {
      ctx.font = '900 13px sans-serif';
      ctx.fillStyle = opts.labelColor || '#ffe066';
      ctx.fillText(opts.label || 'P1', sx, y - 218);
    }
    if (opts.titleText) {
      const ty = opts.showLabel ? y - 238 : y - 218;
      ctx.font = '900 12px sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.86)';
      ctx.strokeText(opts.titleText, sx, ty);
      ctx.fillStyle = opts.titleColor || '#facc15';
      ctx.fillText(opts.titleText, sx, ty);
    }
  }
  ctx.restore();
}

// v2.2.2：Host/Client 共用繪製 — 全螢幕閃光與合體無雙「艾澤拉斯共鳴」橫幅（純路徑／純填色）
function drawResonanceAndFlashOverlay() {
  if (!ctx) return;
  if (G.flashAlpha > 0) {
    ctx.save(); ctx.globalAlpha = G.flashAlpha; ctx.fillStyle = G.flashColor;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); ctx.restore();
  }
  if (G.resonanceTimer > 0 && G.resonanceBanner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, G.resonanceTimer);
    ctx.fillStyle = 'rgba(10,14,24,0.72)';
    ctx.fillRect(0, 210, CANVAS_W, 88);
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 210); ctx.lineTo(CANVAS_W, 210); ctx.moveTo(0, 298); ctx.lineTo(CANVAS_W, 298); ctx.stroke();
    ctx.font = '900 38px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe066';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 6;
    ctx.strokeText(G.resonanceBanner, CANVAS_W / 2, 266);
    ctx.fillText(G.resonanceBanner, CANVAS_W / 2, 266);
    ctx.restore();
  }
}

function renderClientSnapshot(s) {
  ctx.save();
  if ((G.shakeAmp || 0) > 0) ctx.translate(Math.round(G.shakeX || 0), Math.round(G.shakeY || 0));
  const st = currentStageDef();
  const bgImg = getImg(st.bg);
  if (bgImg && bgImg.complete && bgImg.naturalWidth) {
    const tileW = CANVAS_W;
    const startTile = Math.floor(s.camX / tileW);
    for (let t = startTile; t <= startTile + 1; t++) {
      const dx = t * tileW - s.camX;
      ctx.save();
      if (t % 2 === 1) { ctx.translate(dx + tileW, 0); ctx.scale(-1, 1); ctx.drawImage(bgImg, 0, 0, tileW, CANVAS_H); }
      else ctx.drawImage(bgImg, dx, 0, tileW, CANVAS_H);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = '#121622';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const nowMs = Date.now();
    if (typeof ASSETS_LOADER !== 'undefined' && st && st.bg && (!window.GAME_ASSETS || !window.GAME_ASSETS[st.bg]) && nowMs - (G._lastBgEnsureMs || 0) >= 2000) {
      G._lastBgEnsureMs = nowMs;
      ASSETS_LOADER.ensureStageAssets(st, G.mode);
    }
  }
  (s.hz || []).forEach(hz => {
    const sx = hz.x - s.camX;
    ctx.save();
    ctx.fillStyle = 'rgba(225,35,35,0.32)'; ctx.strokeStyle = '#ff8787'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(sx, hz.y, hz.r, hz.r * 0.42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  });
  // v2.2.2：同步地面裂谷／寒冰帶與 16 魔王專屬機制預警
  (s.ob || []).forEach(obs => {
    if (!obs.solid && obs.x >= s.camX - 220 && obs.x <= s.camX + CANVAS_W + 220) {
      draw3DObstacle(obs, s.camX);
    }
  });
  drawBossMechanics(s.camX, s.bm || []);
  const list = [];
  (s.ob || []).forEach(obs => {
    if (obs.solid && obs.x >= s.camX - 180 && obs.x <= s.camX + CANVAS_W + 180) {
      list.push({ y: obs.y, t: 'ob', o: obs });
    }
  });
  (s.pr || []).forEach(pr => list.push({ y: pr.y, t: 'pr', o: pr }));
  (s.dr || []).forEach(dr => list.push({ y: dr.y, t: 'dr', o: dr }));
  (s.en || []).forEach(e => list.push({ y: e.y, t: 'e', o: e }));
  if (s.p1) list.push({ y: s.p1.y, t: 'p', o: s.p1, tag: 'P1' });
  if (s.p2) list.push({ y: s.p2.y, t: 'p', o: s.p2, tag: 'P2' });
  list.sort((a, b) => a.y - b.y);
  list.forEach(it => {
    if (it.t === 'ob') {
      draw3DObstacle(it.o, s.camX);
    } else if (it.t === 'pr') {
      drawSpriteAnchored(getImg(it.o.k), it.o.x - s.camX, it.o.y, 0, 125, false, 0, 1);
    } else if (it.t === 'dr') {
      drawSpriteAnchored(getImg(it.o.k), it.o.x - s.camX, it.o.y, 14, 96, false, 0, 1);
    } else if (it.t === 'e') {
      const e = it.o;
      const sx = e.x - s.camX;
      const fr = (e.kd === 'boss' && e.t3) ? (e.st === 'windup' ? 'windup' : (e.st === 'strike' ? 'strike' : 'idle')) : ((e.st === 'windup' || e.st === 'strike') ? 'attack' : 'idle');
      if (e.tg) {
        ctx.save();
        ctx.strokeStyle = '#ff4d4f'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(sx, e.y, 74 * e.sc, 28 * e.sc, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      drawSpriteAnchored(getImg(`${e.k}_${fr}`) || getImg(`${e.k}_idle`), sx, e.y, e.z || 0, 220 * e.sc, e.f === 1, 0, 1);
      if (e.kd === 'mech_egg' && typeof e.et === 'number') {
        ctx.save();
        ctx.font = '900 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a';
        ctx.fillText(`🔥 火蛋 ${e.et.toFixed(1)}s`, sx, e.y - 210 * e.sc);
        ctx.restore();
      }
      if (e.kd !== 'boss') {
        const bw = 72 * e.sc;
        ctx.fillStyle = 'rgba(0,0,0,0.68)';
        ctx.fillRect(sx - bw / 2, e.y - 195 * e.sc, bw, 7);
        ctx.fillStyle = '#ff6b6b';
        ctx.fillRect(sx - bw / 2, e.y - 195 * e.sc, bw * Math.max(0, e.hp / Math.max(1, e.mhp)), 7);
      }
    } else {
      const p = it.o;
      const sx = p.x - s.camX;
      const fr = (p.st === 'windup') ? 'windup' : (p.st === 'strike' ? 'strike' : 'idle');
      drawSpriteAnchored(getImg(`${p.id}_${fr}`) || getImg(`${p.id}_idle`), sx, p.y, 0, 238, p.f === -1, 0, p.dn ? 0.4 : 1);
      drawPlayerStatusOverlay(sx, p.y, {
        iceTombTimer: p.it || 0,
        iceTombHp: p.ih || 0,
        downed: !!p.dn,
        reviveProg: p.rp || 0,
        bleedoutTimer: p.bt || 0,
        showLabel: true,
        label: it.tag === 'P2' ? 'P2 隊友' : 'P1',
        labelColor: it.tag === 'P2' ? '#8ce99a' : '#ffe066'
      });
    }
  });
  (s.pj || []).forEach(pj => {
    ctx.save();
    ctx.fillStyle = pj.c;
    ctx.beginPath(); ctx.arc(pj.x - s.camX, pj.y - 80, pj.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });
  ctx.restore();
  drawResonanceAndFlashOverlay();
}

// ================= v2.1 軟體繪製 3D 立體地形障礙（純漸層繪製） =================
function draw3DObstacle(obs, camX) {
  if (!obs || !ctx) return;
  const sx = obs.x - camX;
  const sy = obs.y;
  const hw = obs.w * 0.5;
  const hd = obs.d * 0.5;

  if (!obs.solid) {
    ctx.save();
    if (obs.kind === 'frost_zone') {
      const grad = ctx.createRadialGradient(sx, sy, 8, sx, sy, hw);
      grad.addColorStop(0, 'rgba(96,165,250,0.48)');
      grad.addColorStop(0.7, 'rgba(56,189,248,0.22)');
      grad.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(sx, sy, hw, hd, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(147,197,253,0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sx, sy, hw * 0.85, hd * 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const grad = ctx.createRadialGradient(sx, sy, 8, sx, sy, hw);
      grad.addColorStop(0, 'rgba(251,146,60,0.58)');
      grad.addColorStop(0.6, 'rgba(220,38,38,0.34)');
      grad.addColorStop(1, 'rgba(220,38,38,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(sx, sy, hw, hd, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(251,191,36,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - hw * 0.7, sy - 4);
      ctx.lineTo(sx - hw * 0.2, sy + 6);
      ctx.lineTo(sx + hw * 0.25, sy - 5);
      ctx.lineTo(sx + hw * 0.68, sy + 4);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // 透視陰影（純半透明填充，純漸層繪製）
  const skewX = 18;
  const h = obs.h || 120;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(sx + 10, sy + hd * 0.55, hw * 1.18, hd * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();

  const flash = obs.hitFlash > 0;
  const topColor = flash ? '#fff3bf' : (obs.theme === 'ice' ? '#7dd3fc' : (obs.theme === 'fel' ? '#4ade80' : '#6b7280'));
  const frontColor = flash ? '#fde68a' : (obs.theme === 'ice' ? '#1d4ed8' : (obs.theme === 'fel' ? '#14532d' : '#374151'));
  const sideColor = flash ? '#fcd34d' : (obs.theme === 'ice' ? '#1e3a8a' : (obs.theme === 'fel' ? '#052e16' : '#1f2937'));
  const runeColor = obs.theme === 'ice' ? '#bae6fd' : (obs.theme === 'fel' ? '#86efac' : '#fb923c');

  // 正面
  ctx.fillStyle = frontColor;
  ctx.beginPath();
  ctx.moveTo(sx - hw, sy - h);
  ctx.lineTo(sx + hw, sy - h);
  ctx.lineTo(sx + hw, sy);
  ctx.lineTo(sx - hw, sy);
  ctx.closePath();
  ctx.fill();

  // 右側立體面
  ctx.fillStyle = sideColor;
  ctx.beginPath();
  ctx.moveTo(sx + hw, sy - h);
  ctx.lineTo(sx + hw + skewX, sy - h - hd * 0.55);
  ctx.lineTo(sx + hw + skewX, sy - hd * 0.55);
  ctx.lineTo(sx + hw, sy);
  ctx.closePath();
  ctx.fill();

  // 頂面
  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.moveTo(sx - hw, sy - h);
  ctx.lineTo(sx - hw + skewX, sy - h - hd * 0.55);
  ctx.lineTo(sx + hw + skewX, sy - h - hd * 0.55);
  ctx.lineTo(sx + hw, sy - h);
  ctx.closePath();
  ctx.fill();

  // 邊線描邊增強立體感
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(sx - hw, sy - h, obs.w, h);

  // 符文或鉚釘細節
  if (obs.kind === 'pillar') {
    ctx.strokeStyle = runeColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy - h + 18);
    ctx.lineTo(sx, sy - 18);
    ctx.moveTo(sx - 12, sy - h * 0.55);
    ctx.lineTo(sx + 12, sy - h * 0.55);
    ctx.stroke();
  } else {
    ctx.fillStyle = runeColor;
    for (let rx = -hw + 14; rx <= hw - 14; rx += 26) {
      ctx.beginPath();
      ctx.arc(sx + rx, sy - h * 0.5, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ================= v2.2 繪製 16 大魔王專屬機制（純漸層／基本路徑） =================
function drawBossMechanics(camX, mechList) {
  const list = Array.isArray(mechList) ? mechList : G.bossMechs;
  if (!ctx || !Array.isArray(list) || list.length === 0) return;
  list.forEach((m) => {
    ctx.save();
    if (m.type === 'defile') {
      const sx = m.x - camX;
      if (m.state === 'warn') {
        ctx.strokeStyle = m.color || '#a855f7';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(sx, m.y, m.radius, m.radius * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(168,85,247,0.22)';
        ctx.fill();
        ctx.fillStyle = '#f3e8ff';
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⚠️ ${m.name || ''} ${(m.warnTimer || 0).toFixed(1)}s`, sx, m.y - m.radius * 0.42 - 8);
      } else {
        const grad = ctx.createRadialGradient(sx, m.y, 10, sx, m.y, m.radius);
        grad.addColorStop(0, 'rgba(15,5,28,0.88)');
        grad.addColorStop(0.65, 'rgba(88,28,135,0.68)');
        grad.addColorStop(1, 'rgba(168,85,247,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(sx, m.y, m.radius, m.radius * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(sx, m.y, m.radius * 0.92, m.radius * 0.39, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (m.type === 'flame_core') {
      const sx = m.x - camX;
      const grad = ctx.createRadialGradient(sx, m.y, 6, sx, m.y, 58);
      grad.addColorStop(0, 'rgba(255,237,213,0.9)');
      grad.addColorStop(0.5, 'rgba(249,115,22,0.7)');
      grad.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(sx, m.y, 58, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde68a';
      ctx.fillText(`🔥 熔岩核心 ${(m.timer || 0).toFixed(1)}s`, sx, m.y - 36);
    } else if (m.type === 'dark_glare') {
      const sx = m.x - camX;
      const ex = sx + Math.cos(m.angle) * m.length;
      const ey = m.y + Math.sin(m.angle) * (m.length * 0.42);
      if (m.state === 'warn') {
        ctx.strokeStyle = 'rgba(239,68,68,0.68)';
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(sx, m.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = m.color || '#ef4444';
        ctx.lineWidth = m.width || 28;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(sx, m.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = '#fff3bf';
        ctx.lineWidth = 8;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.moveTo(sx, m.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
    } else if (m.type === 'deep_breath') {
      ctx.fillStyle = m.state === 'warn' ? 'rgba(239,68,68,0.20)' : 'rgba(249,115,22,0.52)';
      ctx.fillRect(0, LANE_TOP - 20, CANVAS_W, LANE_BOTTOM - LANE_TOP + 40);
      const sx = m.safeX - camX;
      ctx.fillStyle = 'rgba(34,197,94,0.34)';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(sx, m.safeY, m.safeR, m.safeR * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '900 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#bbf7d0';
      ctx.fillText(m.state === 'warn' ? `🟢 安全區 ${(m.warnTimer || 0).toFixed(1)}s` : '🟢 安全區', sx, m.safeY - 4);
    } else if (m.type === 'dual_flames') {
      const x1 = m.c1.x - camX, y1 = m.c1.y;
      const x2 = m.c2.x - camX, y2 = m.c2.y;
      const active = (m.state === 'active');
      ctx.strokeStyle = active ? '#4ade80' : 'rgba(74,222,128,0.55)';
      ctx.lineWidth = active ? 18 : 4;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      [{ x: x1, y: y1 }, { x: x2, y: y2 }].forEach((c) => {
        ctx.fillStyle = active ? 'rgba(34,197,94,0.42)' : 'rgba(34,197,94,0.18)';
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, m.radius, m.radius * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    } else if (m.type === 'ice_tomb') {
      const sx = m.targetX - camX;
      ctx.fillStyle = 'rgba(56,189,248,0.28)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(sx, m.targetY, m.radius, m.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e0f2fe';
      ctx.fillText(`🧊 寒冰墳墓 ${(m.warnTimer || 0).toFixed(1)}s`, sx, m.targetY - 38);
    } else if (m.type === 'iron_star') {
      ctx.fillStyle = m.state === 'warn' ? 'rgba(244,63,94,0.25)' : 'rgba(244,63,94,0.14)';
      ctx.fillRect(0, m.laneY - m.laneH * 0.5, CANVAS_W, m.laneH);
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, m.laneY - m.laneH * 0.5, CANVAS_W, m.laneH);
      if (m.state === 'active') {
        const sx = m.x - camX;
        ctx.fillStyle = '#4b5563';
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(sx, m.laneY - 34, 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  });
}

function render() {
  if (!ctx) return;
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (NET.role === 'client' && NET.remoteSnapshot) { renderClientSnapshot(NET.remoteSnapshot); return; }

  ctx.save();
  if ((G.shakeAmp || 0) > 0) ctx.translate(Math.round(G.shakeX || 0), Math.round(G.shakeY || 0));

  const st = currentStageDef();
  const bgImg = getImg(st.bg);
  if (bgImg && bgImg.complete && bgImg.naturalWidth) {
    const tileW = CANVAS_W, startTile = Math.floor(G.camX / tileW);
    for (let t = startTile; t <= startTile + 1; t++) {
      const dx = t * tileW - G.camX;
      ctx.save();
      if (t % 2 === 1) { ctx.translate(dx + tileW, 0); ctx.scale(-1, 1); ctx.drawImage(bgImg, 0, 0, tileW, CANVAS_H); }
      else ctx.drawImage(bgImg, dx, 0, tileW, CANVAS_H);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = '#121622';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const nowMs = Date.now();
    if (typeof ASSETS_LOADER !== 'undefined' && st && st.bg && (!window.GAME_ASSETS || !window.GAME_ASSETS[st.bg]) && nowMs - (G._lastBgEnsureMs || 0) >= 2000) {
      G._lastBgEnsureMs = nowMs;
      ASSETS_LOADER.ensureStageAssets(st, G.mode);
    }
  }

  const topGrad = ctx.createLinearGradient(0, 0, 0, 120);
  topGrad.addColorStop(0, 'rgba(0,0,0,0.48)');
  topGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, CANVAS_W, 120);

  // 神聖治療噴泉繪製
  G.fountains.forEach(ft => {
    if (!ft.used && ft.x >= G.camX - 100 && ft.x <= G.camX + CANVAS_W + 100) {
      const sx = ft.x - G.camX;
      ctx.save();
      ctx.fillStyle = 'rgba(81, 207, 102, 0.25)';
      ctx.strokeStyle = '#69db7c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(sx, ft.y, 58, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d3f9d8';
      ctx.font = '900 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⛲ 生命聖泉', sx, ft.y - 26);
      ctx.restore();
    }
  });

  G.hazards.forEach(hz => {
    const sx = hz.x - G.camX, prog = 1 - Math.max(0, hz.timer / hz.maxTimer);
    ctx.save();
    ctx.fillStyle = 'rgba(225, 35, 35, 0.25)';
    ctx.strokeStyle = 'rgba(255, 115, 95, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(sx, hz.y, hz.radius, hz.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 80, 50, 0.42)';
    ctx.beginPath();
    ctx.ellipse(sx, hz.y, hz.radius * prog, hz.radius * 0.42 * prog, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // War Banners (v1.4 #4)
  G.banners.forEach(bn => {
    const sx = bn.x - G.camX;
    ctx.save();
    ctx.fillStyle = 'rgba(245, 204, 108, 0.16)';
    ctx.strokeStyle = 'rgba(255, 224, 102, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(sx, bn.y, 165, 62, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe066';
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🚩 戰旗光環', sx, bn.y - 36);
    ctx.restore();
  });
  // Boss Healing Totems (v1.4 #7)
  G.totems.forEach(tm => {
    const sx = tm.x - G.camX;
    drawSpriteAnchored(getImg('wow_prop_ice_crystal'), sx, tm.y, 0, 145, false, tm.hitFlash);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(sx - 44, tm.y - 155, 88, 9);
    ctx.fillStyle = '#da77f2';
    ctx.fillRect(sx - 43, tm.y - 154, 86 * Math.max(0, tm.hp / tm.maxHp), 7);
    ctx.font = '900 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#f3d9fa';
    ctx.fillText('🔮 療癒晶柱(優先擊碎)', sx, tm.y - 162);
    ctx.restore();
  });
  G.enemies.forEach(e => {
    if (e.kind === 'boss' && e.telegraph) {
      const sx = e.x - G.camX;
      ctx.save();
      ctx.fillStyle = 'rgba(235, 45, 45, 0.30)';
      ctx.strokeStyle = 'rgba(255, 110, 110, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(sx + e.facing * 95, e.y, e.range * 0.9, 54, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  });

  // v2.1 地面裂谷／寒冰減速帶
  G.obstacles.forEach(obs => {
    if (!obs.solid && obs.x >= G.camX - 220 && obs.x <= G.camX + CANVAS_W + 220) {
      draw3DObstacle(obs, G.camX);
    }
  });

  // v2.2 魔王專屬機制（黑水、安全區、雙火圈、鋼鐵之星、雷射掃射）
  drawBossMechanics(G.camX);

  const drawList = [];
  G.obstacles.forEach(obs => { if (obs.solid && obs.x >= G.camX - 180 && obs.x <= G.camX + CANVAS_W + 180) drawList.push({ y: obs.y, type: 'obs', obj: obs }); });
  G.props.forEach(pr => { if (!pr.broken && pr.x >= G.camX - 160 && pr.x <= G.camX + CANVAS_W + 160) drawList.push({ y: pr.y, type: 'prop', obj: pr }); });
  if (G.captiveCage && !G.captiveCage.broken) drawList.push({ y: G.captiveCage.y, type: 'cage', obj: G.captiveCage });
  if (G.captiveNpc) drawList.push({ y: G.captiveNpc.y, type: 'npc', obj: G.captiveNpc });
  G.drops.forEach(d => drawList.push({ y: d.y, type: 'drop', obj: d }));
  G.enemies.forEach(e => drawList.push({ y: e.y, type: 'enemy', obj: e }));
  if (G.allyUnit) drawList.push({ y: G.allyUnit.y, type: 'ally', obj: G.allyUnit });
  if (G.player) drawList.push({ y: G.player.y, type: 'player', obj: G.player });
  if (G.player2) drawList.push({ y: G.player2.y, type: 'player', obj: G.player2 });
  drawList.sort((a, b) => a.y - b.y);

  for (const item of drawList) {
    if (item.type === 'obs') {
      draw3DObstacle(item.obj, G.camX);
    } else if (item.type === 'cage') {
      const cg = item.obj;
      const sx = cg.x - G.camX;
      ctx.save();
      ctx.fillStyle = cg.hitFlash > 0 ? 'rgba(255,235,170,0.45)' : 'rgba(15,23,42,0.72)';
      ctx.fillRect(sx - 44, cg.y - 108, 88, 108);
      ctx.strokeStyle = cg.faction === 'light' ? '#fde047' : '#fb7185';
      ctx.lineWidth = 4;
      ctx.strokeRect(sx - 44, cg.y - 108, 88, 108);
      for (let bx = -24; bx <= 24; bx += 24) {
        ctx.beginPath(); ctx.moveTo(sx + bx, cg.y - 108); ctx.lineTo(sx + bx, cg.y); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.fillRect(sx - 46, cg.y - 122, 92, 9);
      ctx.fillStyle = '#4ade80'; ctx.fillRect(sx - 45, cg.y - 121, 90 * Math.max(0, cg.hp / cg.maxHp), 7);
      ctx.font = '900 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#bbf7d0';
      ctx.fillText(`🔓 ${cg.name}`, sx, cg.y - 130);
      ctx.restore();
    } else if (item.type === 'npc') {
      const npc = item.obj;
      const sx = npc.x - G.camX;
      drawSpriteAnchored(getImg(`${npc.def.id}_idle`), sx, npc.y, Math.abs(Math.sin(npc.stridePhase)) * 4, 210, npc.facing === -1, 0, 0.95);
      ctx.save();
      ctx.font = '900 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#69db7c';
      ctx.fillText(`🛡️ ${npc.name} (${Math.ceil(npc.timer)}s)`, sx, npc.y - 196);
      ctx.restore();
    } else if (item.type === 'prop') {
      const pr = item.obj;
      if (pr.isChest) {
        ctx.save(); ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(pr.x - G.camX, pr.y, 58, 20, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      drawSpriteAnchored(getImg(pr.key), pr.x - G.camX, pr.y, 0, pr.isChest ? 132 : 125, false, pr.hitFlash);
    } else if (item.type === 'drop') {
      const d = item.obj;
      if (d.kind === 'gear' && d.gear) {
        const sx = d.x - G.camX;
        const rColor = d.rarityColor || '#d1d5db';
        const beamH = d.beamH || 90;
        const bobY = Math.sin(d.bob) * 5;
        ctx.save();
        // 垂直發光裝備光柱（純線性漸層，純漸層繪製）
        const grad = ctx.createLinearGradient(sx, d.y, sx, d.y - beamH);
        grad.addColorStop(0, rColor);
        grad.addColorStop(0.55, rColor + '66');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(sx - 12, d.y - beamH, 24, beamH);
        ctx.strokeStyle = rColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(sx, d.y, 34, 13, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = rColor;
        ctx.beginPath();
        ctx.arc(sx, d.y - 24 + bobY, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0a0c12';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = '900 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = rColor;
        ctx.strokeStyle = 'rgba(0,0,0,0.88)';
        ctx.lineWidth = 3;
        ctx.strokeText(d.gear.name, sx, d.y - 46 + bobY);
        ctx.fillText(d.gear.name, sx, d.y - 46 + bobY);
        ctx.restore();
      } else {
        drawSpriteAnchored(getImg(d.key), d.x - G.camX, d.y, 10 + Math.sin(d.bob) * 7, d.kind === 'legendary' ? 112 : 86, false, 0);
      }
    } else if (item.type === 'ally') {
      const al = item.obj;
      drawSpriteAnchored(getImg(`${al.def.id}_${al.struck ? 'strike' : 'windup'}`) || getImg(`${al.def.id}_idle`), al.x - G.camX, al.y, 12, 232, al.facing === -1, 0, 0.88);
    } else if (item.type === 'enemy') {
      const e = item.obj;
      const sx = e.x - G.camX;
      let frame = 'idle';
      if (e.kind === 'boss' && e.isThreeFrame) frame = (e.state === 'windup') ? 'windup' : (e.state === 'strike' ? 'strike' : 'idle');
      else if (e.state === 'windup' || e.state === 'strike') frame = 'attack';
      const img = getImg(`${e.key}_${frame}`) || getImg(`${e.key}_idle`);
      const bob = (e.state === 'idle' && e.stunTimer <= 0 && e.freezeTimer <= 0 && (G.visualHitstop || 0) <= 0) ? Math.abs(Math.sin(e.stridePhase)) * 5 : 0;
      const spriteH = 220 * e.scale;

      // 菁英光環（遊戲性 #15）
      if (e.aura || e.kind === 'goblin') {
        ctx.save();
        ctx.strokeStyle = e.kind === 'goblin' ? '#ffd43b' : (e.aura === 'vamp' ? '#ff6b6b' : (e.aura === 'frost' ? '#4dabf7' : '#da77f2'));
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(sx, e.y, 68, 21, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawSpriteAnchored(img, sx, e.y, e.z + bob, spriteH, e.facing === 1, e.hitFlash, e.freezeTimer > 0 ? 0.72 : 1);

      // Execution marker (v1.4 #2)
      if ((e.kind === 'boss' || e.kind === 'elite' || e.kind === 'bounty') && ((e.hp / e.maxHp < 0.15) || (e.maxArmor > 0 && e.armor <= 0 && e.hp / e.maxHp < 0.22))) {
        ctx.save();
        ctx.font = '900 18px sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd43b'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
        ctx.strokeText('☠️ 處決!', sx, e.y - spriteH * 0.98);
        ctx.fillText('☠️ 處決!', sx, e.y - spriteH * 0.98);
        ctx.restore();
      }
      if (e.kind === 'boss' && e.telegraph) {
        const wp = getImg('vfx_boss_weakpoint');
        if (wp && wp.complete) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(wp, sx - 64, e.y - spriteH * 0.65 - 64, 128, 128);
          ctx.restore();
        }
      }
      // 可處決骷髏提示
      if (e.kind !== 'boss' && e.hp <= e.maxHp * 0.22 && (e.stunTimer > 0 || (e.maxArmor > 0 && e.armor <= 0))) {
        ctx.save(); ctx.font = '900 18px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff6b6b';
        ctx.fillText('💀處決', sx, e.y - spriteH * 0.98); ctx.restore();
      }
      if (e.kind !== 'boss' && (e.hp < e.maxHp || e.maxArmor > 0)) {
        const bw = e.kind === 'mob' ? 72 : 96;
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(sx - bw / 2, e.y - spriteH * 0.92, bw, e.maxArmor > 0 ? 11 : 7);
        ctx.fillStyle = e.kind === 'goblin' ? '#ffd43b' : (e.kind === 'bounty' ? '#da77f2' : '#ff5252');
        ctx.fillRect(sx - bw / 2 + 1, e.y - spriteH * 0.92 + 1, (bw - 2) * Math.max(0, e.hp / e.maxHp), 5);
        if (e.maxArmor > 0) {
          ctx.fillStyle = '#ffd43b';
          ctx.fillRect(sx - bw / 2 + 1, e.y - spriteH * 0.92 + 7, (bw - 2) * Math.max(0, e.armor / e.maxArmor), 3);
        }
      }
    } else if (item.type === 'player') {
      const p = item.obj;
      const sx = p.x - G.camX;
      const frame = (p.state === 'windup') ? 'windup' : (p.state === 'strike' ? 'strike' : 'idle');
      const img = getImg(`${p.def.id}_${frame}`) || getImg(`${p.def.id}_idle`);
      const bob = (p.state === 'idle' && (G.visualHitstop || 0) <= 0) ? Math.abs(Math.sin(p.stridePhase)) * 6 : 0;
      const alpha = p.downed ? 0.38 : ((p.state === 'dodge') ? 0.62 : (p.invuln > 0 && Math.floor(p.invuln * 20) % 2 === 0 ? 0.68 : 1));

      // v2.4 榮耀稱號離屏預繪腳底光環（淡淡光環，純漸層繪製）
      const eqTitle = (p.slot === 1 && typeof getEquippedTitleDef === 'function') ? getEquippedTitleDef() : null;
      if (eqTitle) {
        const tAura = getTitleAuraCanvas(eqTitle);
        if (tAura) ctx.drawImage(tAura, sx - 90, p.y - 40, 180, 80);
      }

      // v2.1 史詩／傳說裝備離屏預繪光環（純漸層繪製）
      const hiRarity = p.gearBonuses && p.gearBonuses.highestRarity;
      if (hiRarity === 'legendary' || hiRarity === 'epic') {
        const auraImg = hiRarity === 'legendary' ? legendaryAuraCanvas : epicAuraCanvas;
        if (auraImg) {
          const pulse = 1 + Math.sin(G.runSeconds * 5) * 0.08;
          const aw = 160 * pulse, ah = 72 * pulse;
          ctx.drawImage(auraImg, sx - aw / 2, p.y - ah / 2, aw, ah);
        }
      }

      if (p.legendary || p.perfectCounterReady || p.state === 'guard' || p.chargeTime >= 0.42) {
        ctx.save();
        ctx.strokeStyle = p.state === 'guard' ? '#dee2e6' : (p.chargeTime >= 0.42 ? '#ffe066' : (p.legendary ? p.legendary.color : '#69db7c'));
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(sx, p.y, 72, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawSpriteAnchored(img, sx, p.y, p.z + bob, 238, p.facing === -1, p.hitFlash, alpha);
      drawPlayerStatusOverlay(sx, p.y, {
        iceTombTimer: p.iceTombTimer || 0,
        iceTombHp: p.iceTombHp || 0,
        downed: !!p.downed,
        reviveProg: p.reviveProg || 0,
        bleedoutTimer: p.bleedoutTimer || 0,
        showLabel: !!G.player2,
        label: p.slot === 2 ? (G.p2AiTakeover ? 'AI接管 P2' : 'P2 隊友') : 'P1',
        labelColor: p.slot === 2 ? '#8ce99a' : '#ffe066',
        titleText: eqTitle ? '👑 ' + eqTitle.name : '',
        titleColor: eqTitle ? eqTitle.color : '#facc15'
      });
    }
  }

  G.projectiles.forEach(pr => {
    const img = getImg(pr.vfx);
    if (img && img.complete) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(img, pr.x - G.camX - 58, pr.y - 125, 116, 116);
      ctx.restore();
    }
  });

  G.vfxList.forEach(v => {
    const img = getImg(v.key);
    if (img && img.complete) {
      const ratio = Math.max(0, v.timer / v.maxTimer), sz = v.size * (1.25 - ratio * 0.25);
      ctx.save();
      if (v.additive) ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, ratio * 1.4);
      ctx.drawImage(img, v.x - G.camX - sz / 2, v.y - sz / 2, sz, sz);
      ctx.restore();
    }
  });

  ctx.save();
  ctx.textAlign = 'center';
  G.floatTexts.forEach(f => {
    const sx = f.x - G.camX;
    ctx.font = f.big ? '900 25px sans-serif' : '800 18px sans-serif';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(f.text, sx, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx, f.y);
  });
  ctx.restore();

  // Dynamic Raid Weather overlay (v1.4 #10)
  if (G.weatherParticles.length > 0) {
    ctx.save();
    G.weatherParticles.forEach(wp => {
      ctx.fillStyle = wp.type === 'snow' ? 'rgba(225,245,255,0.55)' : (wp.type === 'fel' ? 'rgba(85,240,120,0.5)' : (wp.type === 'shadow' ? 'rgba(167,139,250,0.45)' : 'rgba(255,145,55,0.55)'));
      ctx.beginPath(); ctx.arc(wp.x, wp.y, wp.sz, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }
  // Foreground atmospheric parallax particles (v2.1)
  if (G.fgParticles && G.fgParticles.length > 0) {
    ctx.save();
    G.fgParticles.forEach(fp => {
      const px = ((fp.x - G.camX * (fp.depth - 1)) % CANVAS_W + CANVAS_W) % CANVAS_W;
      ctx.fillStyle = fp.type === 'snow' ? 'rgba(240,249,255,0.42)' : (fp.type === 'fel' ? 'rgba(74,222,128,0.36)' : (fp.type === 'shadow' ? 'rgba(192,132,252,0.34)' : 'rgba(251,146,60,0.42)'));
      ctx.beginPath(); ctx.arc(px, fp.y, fp.sz, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }
  ctx.restore();
  drawResonanceAndFlashOverlay();
}


// ================= v1.12 全螢幕控制＋橫直向防跳出自動存檔接關 =================

function saveRunCheckpoint(isReloadGuard) {
  if (G.state !== 'playing' || !G.player || NET.role === 'client') return;
  try {
    const ck = {
      stageIdx: G.stageIdx,
      mode: G.mode,
      waveIndex: G.waveIndex,
      camX: Math.round(G.camX),
      kills: G.kills,
      gold: G.gold,
      combo: G.combo,
      maxComboRun: G.maxComboRun,
      earnedHonor: G.earnedHonor,
      runSeconds: Math.round(G.runSeconds),
      hp: Math.ceil(G.player.hp),
      mp: Math.ceil(G.player.mp),
      rage: Math.ceil(G.player.rage),
      heroId: saveData.selectedHero,
      partnerId: saveData.partnerHero,
      autoResume: !!isReloadGuard,
      ts: Date.now()
    };
    const str = JSON.stringify(ck);
    try { sessionStorage.setItem(RUN_CKPT_KEY, str); } catch (e) {}
    try { localStorage.setItem(RUN_CKPT_KEY, str); } catch (e) {}
  } catch (e) {}
}

function loadRunCheckpoint() {
  let raw = null;
  try { raw = sessionStorage.getItem(RUN_CKPT_KEY); } catch (e) {}
  if (!raw) { try { raw = localStorage.getItem(RUN_CKPT_KEY); } catch (e) {} }
  if (!raw) return null;
  try {
    const ck = JSON.parse(raw);
    if (!ck || !ck.ts || Date.now() - ck.ts > 600000) return null;
    return ck;
  } catch (e) { return null; }
}

function clearRunCheckpoint() {
  try { sessionStorage.removeItem(RUN_CKPT_KEY); } catch (e) {}
  try { localStorage.removeItem(RUN_CKPT_KEY); } catch (e) {}
}


function restoreRunCheckpoint() {
  const ck = loadRunCheckpoint();
  if (!ck) return false;
  G.stageIdx = Math.min(STAGES.length - 1, Math.max(0, ck.stageIdx || 0));
  G.mode = ck.mode || 'campaign';
  startGame(true);
  G.waveIndex = Math.min(7, Math.max(0, ck.waveIndex || 0));
  G.camX = Math.max(0, Math.min(Math.max(0, G.stageLen - CANVAS_W), ck.camX || 0));
  G.kills = ck.kills || 0;
  G.gold = ck.gold || 0;
  G.combo = ck.combo || 0;
  G.maxComboRun = ck.maxComboRun || 0;
  G.earnedHonor = ck.earnedHonor || 0;
  G.runSeconds = ck.runSeconds || 0;
  if (G.player) {
    G.player.x = G.camX + 260;
    G.player.hp = Math.min(G.player.maxHp, Math.max(Math.round(G.player.maxHp * 0.2), ck.hp || G.player.maxHp));
    G.player.mp = Math.min(G.player.maxMp, ck.mp || G.player.maxMp);
    G.player.rage = Math.min(G.player.maxRage, ck.rage || 0);
  }
  if (G.player2 && G.player) { G.player2.x = Math.max(80, G.player.x - 85); }
  updateHudDom(true);
  showToast(`⚡ 已無縫接回 第 ${currentStageDef().id} 關（區域 ${Math.min(8, G.waveIndex + 1)}/8）！`);
  return true;
}

// 橫直向切換與視窗尺寸變更：嚴格禁止跳出戰局，僅重置卡鍵並存檔防呆
function handleViewportOrientationSafe() {
  resetInputs();
  if (G.state === 'playing') {
    saveRunCheckpoint(true);
    updateHudDom(true);
  }
}
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('orientationchange', handleViewportOrientationSafe);
  window.addEventListener('resize', handleViewportOrientationSafe);
  window.addEventListener('pagehide', () => saveRunCheckpoint(true));
  document.addEventListener('fullscreenchange', () => { if (typeof updateFullscreenButtons === 'function') updateFullscreenButtons(); });
  document.addEventListener('webkitfullscreenchange', () => { if (typeof updateFullscreenButtons === 'function') updateFullscreenButtons(); });
}

let lastTs = 0, rafId = null;
function loop(ts) {
  if (!lastTs) lastTs = ts;
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  if (G.state === 'playing') { update(dt); render(); updateHudDom(false); }
  else if (G.state === 'paused' || G.state === 'rogue' || G.state === 'prep' || G.state === 'merchant') { resetImpactFeedback(); render(); }
  rafId = requestAnimationFrame(loop);
}

