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
  fgParticles: []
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
      if (ox <= oy) {
        ent.x += dx >= 0 ? ox : -ox;
      } else {
        ent.y += dy >= 0 ? oy : -oy;
      }
      if (isEnemy && !ent.dead && Math.abs(ent.vx || 0) >= 135 && (ent.wallSlamCd || 0) <= 0) {
        wallSlam = true;
        ent.wallSlamCd = 0.75;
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
        if (typeof audio !== 'undefined' && audio.playSfx) audio.playSfx('sfx_shield_break');
        if (typeof spawnVfx === 'function') spawnVfx('vfx_crit_slash', ent.x, ent.y - 75, 190, 0.32, true);
        if (typeof spawnFloatText === 'function') spawnFloatText(`💥 WALL SLAM! +${slamDmg}`, ent.x, ent.y - 175, '#fb923c', true);
      }
    }
  }
  return { collided, wallSlam, slamDmg };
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
    G.hitstop = 0.06;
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
    G.props.forEach(pr => {
      if (!pr.broken && pr.x >= G.camX && pr.x <= G.camX + CANVAS_W) damageProp(pr, 999);
    });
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
    if (hitAny && (isFinisher || isW2 || isW3 || isCharged || p.legendary)) G.hitstop = (isW3 || isCharged) ? 0.055 : 0.034;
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
    const aHit = Math.round((armorDmg || 30) * G.buffs.armorDmgMul * gearArmorMul * (1 + saveData.talents.t_rage * 0.12));
    e.armor = Math.max(0, e.armor - aHit);
    if (e.armor === 0) {
      e.stunTimer = 2.6;
      e.weakTimer = 4.0; // 4 秒破甲虛弱增傷 +60% 輸出窗口！
      e.state = 'idle';
      e.telegraph = false;
      G.armorBreaks++;
      audio.playSfx('sfx_shield_break');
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
    G.hitstop = 0.08;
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
  if (G.combo > G.maxComboRun) G.maxComboRun = G.combo;
  if (G.combo > saveData.bestCombo) saveData.bestCombo = G.combo;
  if (G.combo >= 100) unlockAchievement('ach_100combo', '百斬無雙', 180);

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
  if (!hasSuperArmor && e.kind !== 'boss') {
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
    const baseH = e.kind === 'boss' ? 180 : (e.kind === 'goblin' ? 220 : (e.kind === 'bounty' ? 160 : (e.kind === 'elite' ? 65 : 15)));
    G.earnedHonor += Math.round(baseH * rankMul);
    const baseGold = e.kind === 'boss' ? 240 : (e.kind === 'goblin' ? 260 : (e.kind === 'bounty' ? 180 : (e.kind === 'elite' ? 65 : 15)));
    G.gold += Math.round(baseGold * rankMul);
    spawnVfx(e.kind === 'boss' ? 'vfx_fire_explosion' : 'vfx_crit_slash', e.x, e.y - 80, e.kind === 'boss' ? 280 : 150, 0.38, true);
    audio.playSfx(e.kind === 'boss' ? 'sfx_explosion' : 'sfx_loot_levelup');

    addHeroMasteryXp(p.def.id, e.kind === 'boss' ? 95 : (e.kind === 'elite' || e.kind === 'bounty' ? 28 : 5));
    // v2.1 英雄 RPG 經驗值與升級
    const expGain = e.kind === 'boss' ? 160 : (e.kind === 'bounty' ? 85 : (e.kind === 'elite' ? 50 : (e.kind === 'goblin' ? 75 : 18)));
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
    if (e.kind === 'goblin') {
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
      G.hitstop = 0.09;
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
      showToast(`⚠️ ${p.def.name} 倒地！隊友靠近 1.8 秒即可拉起復活！`);
      if (G.player.downed && G.player2.downed) finishRun(false);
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
  persistSave();

  const isFinal = (G.mode === 'campaign' && G.stageIdx >= STAGES.length - 1) ||
                  (G.mode === 'bossrush' && G.bossRushIdx >= G.bossRushList.length - 1);
  if (isFinal) { finishRun(true); return; }
  openRogueModal('stage');
}


function finishRun(victory) {
  resetInputs();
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
    stats.innerHTML = `
      主戰：<b>${G.player.def.name}</b> ＋ 援護：<b>${G.player.partnerDef.name}</b>（${G.player.synergy.name}）<br>
      抵達：<b>${currentStageDef().name}</b>（${getDiff().name}）<br>
      總輸出傷害：<b>${G.totalDamage.toLocaleString()}</b>（平均 DPS：<b>${dps.toLocaleString()}</b>）<br>
      擊殺：<b>${G.kills}</b>｜破甲：<b>${G.armorBreaks}</b>｜完美彈反／閃避：<b>${G.perfectCount}</b><br>
      最高連擊：<b>${G.maxComboRun} HIT (${getComboRankInfo(G.maxComboRun).rank})</b>｜團本評級：<b style="color:#ffd43b;">${clearGrade} 級${victory ? ` (+${gradeBonus} 軍功)` : ''}</b><br>
      承傷總計：<b>${G.damageTakenRun.toLocaleString()}</b>｜目前軍功：<b>${saveData.honor}</b>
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
    p.x += (ix !== 0 ? Math.sign(ix) : p.facing) * dashSpd * dt;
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

function updateAiCoopBuddy(p2, dt) {
  if (!p2 || p2.downed) return { ix: 0, iy: 0 };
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
function update(dt) {
  if (G.state !== 'playing') return;
  if (NET.role === 'client' && NET.connected) {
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

  if (G.player2) {
    let ix2 = 0, iy2 = 0;
    if (NET.role === 'host' && NET.connected) {
      ix2 = NET.p2Input.ix; iy2 = NET.p2Input.iy;
    } else if (G.aiCoopSim) {
      const ai = updateAiCoopBuddy(G.player2, dt);
      ix2 = ai.ix; iy2 = ai.iy;
    }
    updateHeroUnit(G.player2, ix2, iy2, dt, isBossP3);

    // 雙人倒地拉起復活機制（1.8 秒）
    [[G.player, G.player2], [G.player2, G.player]].forEach(([downedP, rescuer]) => {
      if (downedP.downed && !rescuer.downed && Math.hypot(downedP.x - rescuer.x, downedP.y - rescuer.y) < 88) {
        downedP.reviveProg += dt;
        if (downedP.reviveProg >= 1.8) {
          downedP.downed = false;
          downedP.reviveProg = 0;
          downedP.hp = Math.round(downedP.maxHp * 0.45);
          downedP.invuln = 2.0;
          spawnVfx('vfx_holy_aura', downedP.x, downedP.y - 80, 220, 0.45, true);
          audio.playSfx('sfx_loot_levelup');
          showToast(`💚 ${rescuer.def.name} 成功拉起復活 ${downedP.def.name}！`);
        }
      }
    });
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

    const targetP = (livingPlayers.length === 2 && Math.hypot(G.player2.x - e.x, G.player2.y - e.y) < Math.hypot(G.player.x - e.x, G.player.y - e.y)) ? G.player2 : (livingPlayers[0] || G.player);
    const dx = targetP.x - e.x, dy = targetP.y - e.y;
    e.facing = dx >= 0 ? 1 : -1;
    const spdMod = (e.chillTimer > 0 ? 0.6 : 1.0) * (e.aura === 'frenzy' ? 1.18 : 1.0) * (e._terrainSlow || 1.0);

    if (e.kind === 'boss') {
      if (e.phaseInvuln > 0) e.phaseInvuln -= dt;
      e.hazardCd -= worldDt;
      e.specialCd -= worldDt;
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
      NET.send({
        type: 'snap',
        s: {
          stIdx: G.stageIdx, mode: G.mode, camX: Math.round(G.camX), waveIndex: G.waveIndex,
          kills: G.kills, combo: G.combo, gold: G.gold, honor: G.earnedHonor,
          p1: {
            id: G.player.def.id, x: Math.round(G.player.x), y: Math.round(G.player.y),
            f: G.player.facing, st: G.player.state, hp: Math.ceil(G.player.hp), mhp: G.player.maxHp,
            mp: Math.ceil(G.player.mp), mmp: G.player.maxMp, rg: Math.ceil(G.player.rage), mrg: G.player.maxRage,
            dn: G.player.downed
          },
          p2: G.player2 ? {
            id: G.player2.def.id, x: Math.round(G.player2.x), y: Math.round(G.player2.y),
            f: G.player2.facing, st: G.player2.state, hp: Math.ceil(G.player2.hp), mhp: G.player2.maxHp,
            mp: Math.ceil(G.player2.mp), mmp: G.player2.maxMp, rg: Math.ceil(G.player2.rage), mrg: G.player2.maxRage,
            dn: G.player2.downed, cds: G.player2.cds
          } : null,
          en: G.enemies.map(e => ({
            k: e.key, x: Math.round(e.x), y: Math.round(e.y), z: Math.round(e.z), f: e.facing,
            st: e.state, hp: Math.ceil(e.hp), mhp: e.maxHp, ar: Math.ceil(e.armor), mar: e.maxArmor,
            sc: e.scale, kd: e.kind, nm: e.name, t3: e.isThreeFrame, tg: e.telegraph, ph: e.phase || 1, bh: e.barHp || e.maxHp
          })),
          hz: G.hazards.map(h => ({ x: Math.round(h.x), y: Math.round(h.y), r: h.radius, t: h.timer, mt: h.maxTimer })),
          pr: G.props.map(pr => ({ k: pr.key, x: Math.round(pr.x), y: Math.round(pr.y) })),
          dr: G.drops.map(dr => ({ k: dr.key, x: Math.round(dr.x), y: Math.round(dr.y) })),
          pj: G.projectiles.map(pj => ({ x: Math.round(pj.x), y: Math.round(pj.y), c: pj.color || '#ffd43b', r: pj.radius || 12 }))
        }
      });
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


function renderClientSnapshot(s) {
  const st = currentStageDef();
  const bgImg = getImg(st.bg);
  if (bgImg && bgImg.complete) {
    const tileW = CANVAS_W;
    const startTile = Math.floor(s.camX / tileW);
    for (let t = startTile; t <= startTile + 1; t++) {
      const dx = t * tileW - s.camX;
      ctx.save();
      if (t % 2 === 1) { ctx.translate(dx + tileW, 0); ctx.scale(-1, 1); ctx.drawImage(bgImg, 0, 0, tileW, CANVAS_H); }
      else ctx.drawImage(bgImg, dx, 0, tileW, CANVAS_H);
      ctx.restore();
    }
  }
  (s.hz || []).forEach(hz => {
    const sx = hz.x - s.camX;
    ctx.save();
    ctx.fillStyle = 'rgba(225,35,35,0.32)'; ctx.strokeStyle = '#ff8787'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(sx, hz.y, hz.r, hz.r * 0.42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  });
  const list = [];
  (s.pr || []).forEach(pr => list.push({ y: pr.y, t: 'pr', o: pr }));
  (s.dr || []).forEach(dr => list.push({ y: dr.y, t: 'dr', o: dr }));
  (s.en || []).forEach(e => list.push({ y: e.y, t: 'e', o: e }));
  if (s.p1) list.push({ y: s.p1.y, t: 'p', o: s.p1, tag: 'P1' });
  if (s.p2) list.push({ y: s.p2.y, t: 'p', o: s.p2, tag: 'P2' });
  list.sort((a, b) => a.y - b.y);
  list.forEach(it => {
    if (it.t === 'pr') {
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
      ctx.save();
      ctx.font = '800 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = it.tag === 'P2' ? '#69db7c' : '#ffd43b';
      ctx.fillText(p.dn ? `${it.tag} 倒地待救` : it.tag, sx, p.y - 216);
      ctx.restore();
    }
  });
  (s.pj || []).forEach(pj => {
    ctx.save();
    ctx.fillStyle = pj.c;
    ctx.beginPath(); ctx.arc(pj.x - s.camX, pj.y - 80, pj.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });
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

function render() {
  if (!ctx) return;
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (NET.role === 'client' && NET.remoteSnapshot) { renderClientSnapshot(NET.remoteSnapshot); return; }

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

  const drawList = [];
  G.obstacles.forEach(obs => { if (obs.solid && obs.x >= G.camX - 180 && obs.x <= G.camX + CANVAS_W + 180) drawList.push({ y: obs.y, type: 'obs', obj: obs }); });
  G.props.forEach(pr => { if (!pr.broken && pr.x >= G.camX - 160 && pr.x <= G.camX + CANVAS_W + 160) drawList.push({ y: pr.y, type: 'prop', obj: pr }); });
  G.drops.forEach(d => drawList.push({ y: d.y, type: 'drop', obj: d }));
  G.enemies.forEach(e => drawList.push({ y: e.y, type: 'enemy', obj: e }));
  if (G.allyUnit) drawList.push({ y: G.allyUnit.y, type: 'ally', obj: G.allyUnit });
  if (G.player) drawList.push({ y: G.player.y, type: 'player', obj: G.player });
  if (G.player2) drawList.push({ y: G.player2.y, type: 'player', obj: G.player2 });
  drawList.sort((a, b) => a.y - b.y);

  for (const item of drawList) {
    if (item.type === 'obs') {
      draw3DObstacle(item.obj, G.camX);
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
      const bob = (e.state === 'idle' && e.stunTimer <= 0 && e.freezeTimer <= 0) ? Math.abs(Math.sin(e.stridePhase)) * 5 : 0;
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
      const bob = (p.state === 'idle') ? Math.abs(Math.sin(p.stridePhase)) * 6 : 0;
      const alpha = p.downed ? 0.38 : ((p.state === 'dodge') ? 0.62 : (p.invuln > 0 && Math.floor(p.invuln * 20) % 2 === 0 ? 0.68 : 1));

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
      if (G.player2) {
        ctx.save();
        ctx.font = '900 13px sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = p.slot === 2 ? '#8ce99a' : '#ffe066';
        ctx.fillText(p.downed ? `💚 救援 ${Math.round((p.reviveProg / 1.8) * 100)}%` : (p.slot === 2 ? 'P2 隊友' : 'P1'), sx, p.y - 218);
        ctx.restore();
      }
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
  if (G.flashAlpha > 0) {
    ctx.save(); ctx.globalAlpha = G.flashAlpha; ctx.fillStyle = G.flashColor;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); ctx.restore();
  }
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
  else if (G.state === 'paused' || G.state === 'rogue' || G.state === 'prep') render();
  rafId = requestAnimationFrame(loop);
}

