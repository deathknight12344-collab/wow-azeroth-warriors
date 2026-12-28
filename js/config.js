'use strict';

// ================= v2.0 遠端共用素材庫與 8 首真實 MP3 映射表 =================
const ASSET_VER = '2.0.0';
const ASSETS_BASE = 'https://deathknight12344-collab.github.io/taojinke-assets';
const RUN_CKPT_KEY = 'wow_azeroth_run_ckpt_v12';

const ASSET_TIERS = {
  tier0: [
    { id: '#34', file: 'pack_hero_portraits_3d.json', label: '英雄頭像' },
    { id: '#40', file: 'pack_wow_heroes_anim_3d.json', label: '經典英雄動作' },
    { id: '#46', file: 'pack_wow_heroes_exp_anim_3d.json', label: '傳奇英雄動作' },
    { id: '#35', file: 'pack_roguelike_badges_3d.json', label: '肉鴿強化徽章' },
    { id: '#23', file: 'pack_vfx_combat_3d.json', label: '戰鬥特效光環' },
    { id: '#42', file: 'pack_wow_beatemup_props_3d.json', label: '場景道具與橘武' }
  ],
  tier1a: [
    { id: '#41', file: 'pack_wow_raid_enemies_anim_3d.json', label: '團本首領與雜兵' },
    { id: '#43', file: 'pack_wow_raids_stages_hd.json', label: '經典團本長景' }
  ],
  tier1b: [
    { id: '#44', file: 'pack_wow_raid_bosses_exp_anim_3d.json', label: '擴充十大魔王動作' },
    { id: '#45', file: 'pack_wow_raids_exp_stages_hd.json', label: '擴充十大團本長景' }
  ]
};

const BGM_REAL_BASE = ASSETS_BASE + '/audio';
const BGM_MP3_MAP = {
  lobby_1: {
    id: 'lobby_1',
    name: '旅店營火（真實交響）',
    file: 'bgm_real_15_wow_tavern_camp.mp3',
    url: BGM_REAL_BASE + '/bgm_real_15_wow_tavern_camp.mp3?v=' + ASSET_VER,
    fallbackTrack: 'bgm_08_wow_march'
  },
  lobby_2: {
    id: 'lobby_2',
    name: '魯特琴酒館（真實編曲）',
    file: 'bgm_real_19_cider_tavern_lute.mp3',
    url: BGM_REAL_BASE + '/bgm_real_19_cider_tavern_lute.mp3?v=' + ASSET_VER,
    fallbackTrack: 'bgm_05_weapon_prep'
  },
  raid_general: {
    id: 'raid_general',
    name: '艾澤拉斯史詩交響（一般團本）',
    file: 'bgm_real_07_wow_epic_orchestra.mp3',
    url: BGM_REAL_BASE + '/bgm_real_07_wow_epic_orchestra.mp3?v=' + ASSET_VER,
    fallbackTrack: 'bgm_wow_arcade_molten'
  },
  raid_ruins: {
    id: 'raid_ruins',
    name: '古堡遺跡征途（遺跡團本）',
    file: 'bgm_real_16_ro_castle_epic.mp3',
    url: BGM_REAL_BASE + '/bgm_real_16_ro_castle_epic.mp3?v=' + ASSET_VER,
    fallbackTrack: 'bgm_wow_arcade_fel'
  },
  raid_sanctum: {
    id: 'raid_sanctum',
    name: '星輝聖殿進行曲（聖殿團本）',
    file: 'bgm_real_10_protoss_sanctum.mp3',
    url: BGM_REAL_BASE + '/bgm_real_10_protoss_sanctum.mp3?v=' + ASSET_VER,
    fallbackTrack: 'bgm_wow_arcade_warchief'
  },
  raid_scourge_boss1: {
    id: 'raid_scourge_boss1',
    name: '冰冠城塞（亡靈寒冰／魔王一階段）',
    file: 'bgm_real_11_icecrown_citadel.mp3',
    url: BGM_REAL_BASE + '/bgm_real_11_icecrown_citadel.mp3?v=' + ASSET_VER,
    fallbackTrack: 'bgm_09_icecrown_citadel'
  },
  boss_enrage: {
    id: 'boss_enrage',
    name: '末日啟示錄（狂暴二階段／Boss Rush）',
    file: 'bgm_real_04_boss_apocalypse.mp3',
    url: BGM_REAL_BASE + '/bgm_real_04_boss_apocalypse.mp3?v=' + ASSET_VER,
    fallbackTrack: 'bgm_16_final_overload'
  },
  victory: {
    id: 'victory',
    name: '榮耀凱旋（勝利結算）',
    file: 'bgm_real_18_victory_triumph.mp3',
    url: BGM_REAL_BASE + '/bgm_real_18_victory_triumph.mp3?v=' + ASSET_VER,
    fallbackTrack: 'bgm_08_wow_march'
  }
};

const LOBBY_BGM_KEYS = ['lobby_1', 'lobby_2'];
const REAL_JUKEBOX_IDS = [
  'lobby_1', 'lobby_2', 'raid_general', 'raid_ruins',
  'raid_sanctum', 'raid_scourge_boss1', 'boss_enrage', 'victory'
];

const BUILD_VERSION = 'v2.4.2';

// ================= v2.2 16 大魔王經典團本專屬機制映射表 =================
const BOSS_MECHANICS = {
  wow_side_boss_arthas:     { type: 'defile',        name: '污染 (Defile)',         cd: 11.0, warnDur: 1.4, color: '#a855f7', hint: '拉離黑水！站入會每秒擴大！' },
  wow_side_boss_ragnaros:   { type: 'sons_of_flame', name: '烈焰之子',               cd: 14.0, warnDur: 1.3, color: '#fb923c', hint: '限時擊殺 3 隻烈焰之子阻止核心爆炸！' },
  wow_exp_boss_cthun:       { type: 'dark_glare',    name: '黑暗凝視',               cd: 10.5, warnDur: 1.4, color: '#ef4444', hint: '順時針雷射掃射！用 L/Space 閃避穿過或繞背！' },
  wow_exp_boss_onyxia:      { type: 'deep_breath',   name: '深呼吸龍息',             cd: 11.5, warnDur: 1.5, color: '#f97316', hint: '飛空龍息掃場！快躲進綠色安全區！' },
  wow_exp_boss_deathwing:   { type: 'deep_breath',   name: '大災變深呼吸',           cd: 11.0, warnDur: 1.5, color: '#dc2626', hint: '斜向滅世龍息！快躲進綠色安全區！' },
  wow_exp_boss_nefarian:    { type: 'deep_breath',   name: '暗影烈焰吐息',           cd: 11.5, warnDur: 1.4, color: '#9333ea', hint: '全場暗影烈焰！快進綠色安全區！' },
  wow_side_boss_illidan:    { type: 'dual_flames',   name: '埃辛諾斯烈焰雙火圈',     cd: 10.5, warnDur: 1.3, color: '#4ade80', hint: '避開雙邪能火圈與連線！' },
  wow_exp_boss_kaelthas:    { type: 'phoenix_egg',   name: '鳳凰涅槃火蛋',           cd: 13.0, warnDur: 1.3, color: '#f59e0b', hint: '8 秒內打爆鳳凰火蛋阻止重生！' },
  wow_side_boss_kelthuzad:  { type: 'ice_tomb',      name: '寒冰墳墓',               cd: 10.5, warnDur: 1.3, color: '#38bdf8', hint: '避開冰環！被凍住時連點攻擊或由隊友打破！' },
  wow_side_boss_sindragosa: { type: 'ice_tomb',      name: '極寒冰墓',               cd: 10.5, warnDur: 1.4, color: '#60a5fa', hint: '避開極寒冰環！中招連點掙脫或隊友破冰！' },
  wow_side_boss_garrosh:    { type: 'iron_star',     name: '鋼鐵之星滾輪',           cd: 9.5,  warnDur: 1.4, color: '#f43f5e', hint: '巨輪橫向衝撞！上下 Y 軸錯位閃避！' },
  wow_exp_boss_vashj:       { type: 'sons_of_flame', name: '孢子核心突襲',           cd: 13.0, warnDur: 1.3, color: '#22c55e', hint: '攔截 3 隻孢子核心防止能量暴走！' },
  wow_exp_boss_archimonde:  { type: 'defile',        name: '末日之火污染',           cd: 11.0, warnDur: 1.4, color: '#22c55e', hint: '遠離擴張中的末日之火！' },
  wow_exp_boss_kiljaeden:   { type: 'deep_breath',   name: '千魂之暗・藍龍護罩',     cd: 12.0, warnDur: 1.6, color: '#6366f1', hint: '快躲進綠色藍龍護罩免疫全場暗爆！' },
  wow_exp_boss_yoggsaron:   { type: 'dark_glare',    name: '瘋狂凝視',               cd: 10.5, warnDur: 1.4, color: '#a855f7', hint: '古神視線順時針掃射！閃避無敵幀穿過！' },
  wow_exp_boss_guldan:      { type: 'dark_glare',    name: '薩格拉斯邪能掃射',       cd: 10.0, warnDur: 1.4, color: '#4ade80', hint: '邪能雷射順時針橫掃！閃避穿過或繞背！' }
};
// 四段式冷卻時間基準（秒）：主武 0s / 次武短 CD 3.0s / 重招中 CD 7.5s / 大絕長 CD 22.0s
const SKILL_CDS = { wep1: 0, wep2: 3.0, wep3: 7.5, wep4: 22.0 };
const STORAGE_KEY = 'tjk_wow_arcade_save_v1';
const CANVAS_W = 1280;
const CANVAS_H = 720;
const LANE_TOP = 408;
const LANE_BOTTOM = 682;
const BASELINE_RATIO = 366 / 384;

// ================= 註冊 4 首全新自訂魔獸街機無雙專屬配樂（溫厚低通 <= 1080Hz） =================
const CUSTOM_WOW_TRACKS = [
  {
    id: 'bgm_wow_arcade_molten',
    code: '#17',
    name: '熔火無雙・重金屬街機',
    tag: 'wow_arcade',
    genre: '高速重金屬街機清版（熔火／黑翼／巨龍）',
    usage: '熔火之心、奧妮克希亞、黑翼之巢、巨龍之魂',
    bpm: 136,
    leadCutoff: 1020,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    bassCutoff: 390,
    swing: 0,
    kick:  [1,0,1,0, 1,0,0,1, 1,0,1,0, 1,1,0,0, 1,0,1,0, 1,0,0,1, 1,0,1,1, 1,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,1],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,1,1,0],
    bass:  ['D2','D2','D2','-', 'F2','-','E2','-', 'D2','D2','C2','-', 'Bb1','-','A1','-',
            'D2','D2','F2','-', 'G2','-','A2','-', 'Bb1','-','C2','-', 'D2','-','A1','-'],
    chord: ['D3','-','-','-', 'F3','-','-','-', 'C3','-','-','-', 'Bb2','-','A2','-',
            'D3','-','-','-', 'G3','-','-','-', 'Bb2','-','C3','-', 'D3','-','-','-'],
    lead:  ['D4','-','F4','E4', 'D4','-','A4','-', 'G4','F4','E4','D4', 'C4','-','A3','-',
            'D4','E4','F4','G4', 'A4','-','Bb4','A4', 'G4','-','E4','-', 'D4','-','-','-']
  },
  {
    id: 'bgm_wow_arcade_fel',
    code: '#18',
    name: '燃燒遠征・邪能激戰',
    tag: 'wow_arcade',
    genre: '高速弗里吉亞邪能搖滾（黑暗神廟／暗夜堡）',
    usage: '海加爾山、黑暗神廟、太陽之井、暗夜堡',
    bpm: 140,
    leadCutoff: 1050,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    bassCutoff: 410,
    swing: 0,
    kick:  [1,0,0,1, 1,0,1,0, 1,0,0,1, 1,0,1,1, 1,0,0,1, 1,0,1,0, 1,1,0,1, 1,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,1,0,1],
    hat:   [1,1,0,1, 1,0,1,1, 1,1,0,1, 1,0,1,0, 1,1,0,1, 1,0,1,1, 1,0,1,0, 1,1,1,0],
    bass:  ['E2','E2','F2','-', 'E2','E2','G2','-', 'F2','-','E2','-', 'D2','-','B1','-',
            'E2','E2','G2','-', 'A2','-','G2','-', 'F2','-','E2','-', 'D2','-','E2','-'],
    chord: ['E3','-','-','-', 'F3','-','-','-', 'G3','-','-','-', 'F3','-','E3','-',
            'E3','-','-','-', 'A3','-','-','-', 'F3','-','D3','-', 'E3','-','-','-'],
    lead:  ['E4','F4','G4','-', 'B4','-','A4','G4', 'F4','E4','D4','E4', 'F4','-','E4','-',
            'E4','G4','B4','-', 'C5','B4','A4','G4', 'F4','-','D4','-', 'E4','-','-','-']
  },
  {
    id: 'bgm_wow_arcade_scourge',
    code: '#19',
    name: '冰冠天譴・交響無雙',
    tag: 'wow_arcade',
    genre: '哥德史詩交響無雙（納克薩瑪斯／冰冠城塞）',
    usage: '納克薩瑪斯、奧杜亞、冰冠城塞、冰封王座',
    bpm: 128,
    leadCutoff: 960,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    bassCutoff: 370,
    swing: 0,
    kick:  [1,0,0,0, 1,0,1,0, 1,0,0,1, 1,0,0,0, 1,0,0,0, 1,0,1,0, 1,0,1,0, 1,1,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,1],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1],
    bass:  ['C2','-','C2','G1', 'Ab1','-','Ab1','-', 'F1','-','G1','-', 'C2','-','G1','-',
            'C2','-','Eb2','-', 'F2','-','D2','-', 'Ab1','-','G1','-', 'C2','-','-','-'],
    chord: ['C3','-','-','-', 'Ab2','-','-','-', 'F2','-','G2','-', 'C3','-','-','-',
            'C3','-','Eb3','-', 'F3','-','D3','-', 'Ab2','-','G2','-', 'C3','-','-','-'],
    lead:  ['C4','-','Eb4','D4', 'C4','-','G4','-', 'Ab4','G4','F4','Eb4', 'D4','-','G3','-',
            'C4','D4','Eb4','F4', 'G4','-','Ab4','G4', 'F4','Eb4','D4','-', 'C4','-','-','-']
  },
  {
    id: 'bgm_wow_arcade_warchief',
    code: '#20',
    name: '部落戰鼓・奧格瑪狂潮',
    tag: 'wow_arcade',
    genre: '熱血部落戰鼓街機突擊（毒蛇／風暴／圍攻奧格瑪）',
    usage: '毒蛇神殿、風暴要塞、安其拉、圍攻奧格瑪',
    bpm: 144,
    leadCutoff: 1060,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    bassCutoff: 400,
    swing: 0,
    kick:  [1,0,1,0, 1,0,1,0, 1,0,0,1, 1,1,0,0, 1,0,1,0, 1,0,1,0, 1,0,1,1, 1,0,1,0],
    snare: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,1,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,1,1,0],
    hat:   [1,0,1,1, 1,0,1,0, 1,0,1,1, 1,0,1,0, 1,0,1,1, 1,0,1,0, 1,1,1,0, 1,0,1,0],
    bass:  ['A1','A1','C2','-', 'D2','-','C2','-', 'A1','A1','G1','-', 'E1','-','G1','-',
            'A1','A1','D2','-', 'E2','-','D2','-', 'C2','-','G1','-', 'A1','-','E1','-'],
    chord: ['A2','-','-','-', 'D3','-','-','-', 'G2','-','-','-', 'E2','-','-','-',
            'A2','-','-','-', 'D3','-','E3','-', 'C3','-','G2','-', 'A2','-','-','-'],
    lead:  ['A4','-','G4','E4', 'A4','-','C5','-', 'D5','C5','A4','G4', 'E4','-','G4','-',
            'A4','C5','D5','-', 'E5','-','D5','C5', 'A4','-','G4','-', 'A4','-','-','-']
  }
];

// 點唱機輪播清單（優先魔獸無雙 4 首新曲＋原版精選魔獸／魔王曲）
const JUKEBOX_IDS = [
  'bgm_wow_arcade_molten', 'bgm_wow_arcade_fel', 'bgm_wow_arcade_scourge', 'bgm_wow_arcade_warchief',
  'bgm_08_wow_march', 'bgm_09_icecrown_citadel', 'bgm_02_abyss_battle', 'bgm_07_doom_boss', 'bgm_16_final_overload'
];

// ================= 難度、大秘境詞綴與傳說飾品（遊戲性 #9, #12） =================
const DIFFICULTIES = {
  normal: { name: '普通團本', hpMul: 1.0, atkMul: 1.0, honorMul: 1.0 },
  heroic: { name: '英雄難度', hpMul: 1.4, atkMul: 1.28, honorMul: 1.45 },
  mythic: { name: '史詩傳奇', hpMul: 1.9, atkMul: 1.6, honorMul: 2.0 }
};

const AFFIXES = [
  { id: 'fortified', name: '強韌', desc: '菁英與雜兵生命 +20%，通關軍功 +35%' },
  { id: 'raging', name: '激怒', desc: '敵人低血量時攻速提升，通關軍功 +35%' },
  { id: 'bolster', name: '爆發', desc: '連殺攻速與怒氣加速，但敵傷 +12%' },
  { id: 'sanguine', name: '血池', desc: '菁英死亡留下短暫毒池，閃避即安全' }
];

const TRINKETS = [
  { id: 'tr_fang', name: '🐉 龍牙飾物', desc: '全攻速 +15%、暴擊 +6%' },
  { id: 'tr_will', name: '💀 死神的意志', desc: '每擊殺 1 敵攻擊 +1%（最高 +35%）' },
  { id: 'tr_onyxia', name: '🛡️ 奧妮克希亞護符', desc: '常駐減傷 +12%、彈反反傷 +40%' },
  { id: 'tr_darkmoon', name: '🃏 暗月卡片：偉大', desc: '開局 60% 怒氣、法力與援護加速 25%' }
];

// ================= 8 大傳奇英雄（含陣營羈絆＆元素屬性） =================
const HEROES = [
  {
    id: 'hero_paladin', w1: { name: '灰燼連斬', vfx: 'vfx_crit_slash' }, w2: { name: '十字軍打擊', vfx: 'vfx_holy_aura' }, w3: { name: '奉獻聖錘', vfx: 'vfx_holy_aura' }, w4: { name: '灰燼聖光裁決', vfx: 'vfx_holy_aura' }, name: '聖騎士', title: '灰燼使者・聖光審判', faction: 'light', elem: 'burn',
    portrait: 'port_wow_paladin', color: '#ffd43b',
    hp: 1180, atk: 74, spd: 325, range: 145, crit: 0.18, isRanged: false,
    passiveName: '聖盾保命', passiveDesc: '每關受致命傷觸發 1 次 3 秒聖盾並回 35% 血',
    skillName: '審判聖錘', skillDesc: '聖光震盪重擊、削甲並附加燃燒', skillVfx: 'vfx_holy_aura', skillCost: 35,
    ultName: '灰燼聖光斬', ultDesc: '神聖爆發清場、破甲並回 18% 血', ultVfx: 'vfx_holy_aura'
  },
  {
    id: 'hero_dk', w1: { name: '符文冰斬', vfx: 'vfx_crit_slash' }, w2: { name: '凜風衝擊', vfx: 'vfx_ice_shatter' }, w3: { name: '死亡凋零・冰柱', vfx: 'vfx_ice_shatter' }, w4: { name: '辛德拉苟莎之怒', vfx: 'vfx_ice_shatter' }, name: '死亡騎士', title: '寒冰符文劍・天譴領主', faction: 'shadow', elem: 'chill',
    portrait: 'port_wow_deathknight', color: '#4dabf7',
    hp: 1280, atk: 76, spd: 300, range: 150, crit: 0.16, isRanged: false,
    passiveName: '死亡虹吸', passiveDesc: '每次擊殺回復 4% 最大生命值',
    skillName: '凜風衝擊', skillDesc: '寒冰裂地爆發並附加冰緩減速', skillVfx: 'vfx_ice_shatter', skillCost: 35,
    ultName: '冰龍吐息・凋零', ultDesc: '寒冰衝擊凍結敵軍並大量削甲', ultVfx: 'vfx_ice_shatter'
  },
  {
    id: 'hero_dh', w1: { name: '雙刃亂舞', vfx: 'vfx_crit_slash' }, w2: { name: '邪能衝刺', vfx: 'vfx_fel_shockwave' }, w3: { name: '刃舞・混亂新星', vfx: 'vfx_fel_shockwave' }, w4: { name: '惡魔化身・眼稜', vfx: 'vfx_fel_shockwave' }, name: '惡魔獵人', title: '埃辛諾斯雙刃・極速刺客', faction: 'shadow', elem: 'shock',
    portrait: 'port_wow_demonhunter', color: '#39e66b',
    hp: 980, atk: 72, spd: 395, range: 138, crit: 0.28, isRanged: false,
    passiveName: '惡魔之怒', passiveDesc: '連擊 15+ 時暴擊傷害額外 +35%',
    skillName: '邪能衝刺', skillDesc: '高速穿透敵陣並附加感電易傷', skillVfx: 'vfx_fel_shockwave', skillCost: 30,
    ultName: '惡魔化身・眼稜', ultDesc: '邪能毀滅光束收割雜兵並重創護甲', ultVfx: 'vfx_fel_shockwave'
  },
  {
    id: 'hero_mage', w1: { name: '奧術火球', vfx: 'vfx_fire_explosion' }, w2: { name: '火焰衝擊', vfx: 'vfx_fire_explosion' }, w3: { name: '烈焰風暴・冰環', vfx: 'vfx_ice_shatter' }, w4: { name: '炎爆隕石雨', vfx: 'vfx_fire_explosion' }, name: '大法師', title: '奧術火焰・元素砲台', faction: 'arcane', elem: 'burn',
    portrait: 'port_wow_archmage', color: '#ff922b',
    hp: 880, atk: 112, spd: 325, range: 380, crit: 0.26, isRanged: true, projVfx: 'vfx_fire_explosion',
    passiveName: '奧術回流', passiveDesc: '法力自動回復速度額外 +45%',
    skillName: '烈焰風暴', skillDesc: '前方大範圍烈焰爆燃附加灼燒', skillVfx: 'vfx_fire_explosion', skillCost: 35,
    ultName: '炎爆隕石雨', ultDesc: '流星轟炸清場並引爆燃燒反應', ultVfx: 'vfx_fire_explosion'
  },
  {
    id: 'hero_thrall', w1: { name: '毀滅重擊', vfx: 'vfx_crit_slash' }, w2: { name: '連鎖閃電', vfx: 'vfx_tesla_orb' }, w3: { name: '熔岩地震術', vfx: 'vfx_fire_explosion' }, w4: { name: '風暴大地震擊', vfx: 'vfx_tesla_orb' }, name: '索爾', title: '毀滅之錘・雷霆薩滿', faction: 'horde', elem: 'shock',
    portrait: null, color: '#3bc9db',
    hp: 1150, atk: 75, spd: 330, range: 165, crit: 0.20, isRanged: false,
    passiveName: '風怒打擊', passiveDesc: '普攻 22% 機率追加一道連鎖閃電',
    skillName: '連鎖閃電', skillDesc: '召喚風暴雷球並附加感電易傷', skillVfx: 'vfx_tesla_orb', skillCost: 35,
    ultName: '毀滅大地震擊', ultDesc: '雷霆崩裂震飛全場並重創魔王護甲', ultVfx: 'vfx_tesla_orb'
  },
  {
    id: 'hero_sylvanas', w1: { name: '暗影連射', vfx: 'vfx_acid_splash' }, w2: { name: '凋零黑箭', vfx: 'vfx_acid_splash' }, w3: { name: '毒蛇哀嚎箭', vfx: 'vfx_rail_beam' }, w4: { name: '女妖暗影箭雨', vfx: 'vfx_acid_splash' }, name: '希瓦娜斯', title: '暗影長弓・女妖之王', faction: 'horde', elem: 'poison',
    portrait: null, color: '#be4bdb',
    hp: 910, atk: 108, spd: 375, range: 430, crit: 0.29, isRanged: true, projVfx: 'vfx_acid_splash',
    passiveName: '黑箭穿刺', passiveDesc: '對空中浮空敵人與魔王暴擊率 +12%',
    skillName: '凋零黑箭', skillDesc: '三連穿透毒箭附加劇毒腐蝕', skillVfx: 'vfx_acid_splash', skillCost: 30,
    ultName: '女妖之嚎・箭雨', ultDesc: '暗影箭雨貫穿全場並觸發過載', ultVfx: 'vfx_acid_splash'
  },
  {
    id: 'hero_varian', w1: { name: '薩拉邁恩斬', vfx: 'vfx_crit_slash' }, w2: { name: '致死打擊', vfx: 'vfx_crit_slash' }, w3: { name: '英勇飛躍破甲', vfx: 'vfx_fire_explosion' }, w4: { name: '獅心劍刃風暴', vfx: 'vfx_crit_slash' }, name: '瓦里安', title: '薩拉邁恩巨劍・暴風之王', faction: 'light', elem: 'burn',
    portrait: null, color: '#ff6b6b',
    hp: 1240, atk: 80, spd: 335, range: 158, crit: 0.23, isRanged: false,
    passiveName: '獅心狂戰', passiveDesc: '血量每損失 10%，全攻擊力提升 +4%',
    skillName: '英勇飛躍斬', skillDesc: '巨劍重劈雙倍削甲並大幅擊飛', skillVfx: 'vfx_crit_slash', skillCost: 35,
    ultName: '獅心無雙亂舞', ultDesc: '雙刃暴擊連斬破防收割戰場', ultVfx: 'vfx_crit_slash'
  },
  {
    id: 'hero_malfurion', w1: { name: '翡翠星火', vfx: 'vfx_holy_aura' }, w2: { name: '月火憤怒', vfx: 'vfx_acid_splash' }, w3: { name: '糾纏藤蔓颱風', vfx: 'vfx_acid_splash' }, w4: { name: '翡翠星落之怒', vfx: 'vfx_holy_aura' }, name: '瑪法里恩', title: '翡翠法杖・大德魯伊', faction: 'arcane', elem: 'poison',
    portrait: null, color: '#69db7c',
    hp: 1020, atk: 104, spd: 340, range: 370, crit: 0.22, isRanged: true, projVfx: 'vfx_holy_aura',
    passiveName: '自然庇佑', passiveDesc: '每 5 秒自動回復 2.5% 最大生命',
    skillName: '翡翠藤蔓', skillDesc: '自然能量束縛並附加劇毒侵蝕', skillVfx: 'vfx_acid_splash', skillCost: 35,
    ultName: '星落・自然之怒', ultDesc: '翡翠星落清場並回復 18% 生命', ultVfx: 'vfx_holy_aura'
  }
];

// 雙英雄羈絆（遊戲性 #5）
function getSynergy(h1, h2) {
  if (!h1 || !h2 || h1.id === h2.id) return { name: '孤狼無雙', desc: '基礎攻擊 +5%', atkBonus: 0.05, hpBonus: 0 };
  if (h1.faction === h2.faction) {
    const map = {
      light: { name: '聖光聯盟羈絆', desc: '生命 +12%、攻擊 +10%', atkBonus: 0.10, hpBonus: 0.12 },
      shadow: { name: '暗影天譴羈絆', desc: '暴擊傷害 +25%、攻擊 +12%', atkBonus: 0.12, hpBonus: 0.06 },
      horde: { name: '部落之魂羈絆', desc: '全攻 +14%、移速 +8%', atkBonus: 0.14, hpBonus: 0.06 },
      arcane: { name: '秘法自然議會', desc: '攻擊 +12%、法力回復 +30%', atkBonus: 0.12, hpBonus: 0.08 }
    };
    return map[h1.faction] || { name: '艾澤拉斯聯軍', desc: '攻擊 +10%、生命 +10%', atkBonus: 0.10, hpBonus: 0.10 };
  }
  return { name: '跨陣營元素共鳴', desc: '攻擊 +8%、元素反應傷害 +25%', atkBonus: 0.08, hpBonus: 0.08 };
}

// ================= 20 關經典團本（配置專屬魔獸無雙新曲＋魔王曲） =================
const STAGES = [
  { id: 1, name: '熔火之心', bg: 'bg_wow_mc_cavern', boss: 'wow_side_boss_ragnaros', bossName: '炎魔拉格納羅斯', bgm: 'bgm_wow_arcade_molten', bossBgm: 'bgm_02_abyss_battle', prop: 'wow_prop_fel_brazier', mobs: ['wow_side_mob_fel_orc', 'wow_side_mob_korkron'], bossVfx: 'vfx_fire_explosion', hazardName: '熔岩火柱', realBgm: 'raid_general' },
  { id: 2, name: '奧妮克希亞巢穴', bg: 'bg_wow_onyxia_lair', boss: 'wow_exp_boss_onyxia', bossName: '黑龍公主奧妮克希亞', bgm: 'bgm_wow_arcade_molten', bossBgm: 'bgm_02_abyss_battle', prop: 'wow_prop_barrel', mobs: ['wow_side_mob_korkron', 'wow_side_mob_fel_orc'], bossVfx: 'vfx_fire_explosion', hazardName: '深呼吸烈焰', realBgm: 'raid_general' },
  { id: 3, name: '黑翼之巢', bg: 'bg_wow_bwl_hall', boss: 'wow_exp_boss_nefarian', bossName: '黑翼之主奈法利安', bgm: 'bgm_wow_arcade_molten', bossBgm: 'bgm_07_doom_boss', prop: 'wow_prop_iron_crate', mobs: ['wow_side_mob_korkron', 'wow_side_mob_scourge_knight'], bossVfx: 'vfx_fire_explosion', hazardName: '暗影烈焰', realBgm: 'raid_general' },
  { id: 4, name: '安其拉神廟', bg: 'bg_wow_aq40_temple', boss: 'wow_exp_boss_cthun', bossName: '古神克蘇恩', bgm: 'bgm_wow_arcade_warchief', bossBgm: 'bgm_07_doom_boss', prop: 'wow_prop_barrel', mobs: ['wow_side_mob_fel_orc', 'wow_side_mob_valkyr'], bossVfx: 'vfx_acid_splash', hazardName: '黑暗凝視眼稜', realBgm: 'raid_ruins' },
  { id: 5, name: '納克薩瑪斯', bg: 'bg_wow_naxx_hall', boss: 'wow_side_boss_kelthuzad', bossName: '巫妖克爾蘇加德', bgm: 'bgm_wow_arcade_scourge', bossBgm: 'bgm_09_icecrown_citadel', prop: 'wow_prop_ice_crystal', mobs: ['wow_side_mob_scourge_knight', 'wow_side_mob_valkyr'], bossVfx: 'vfx_ice_shatter', hazardName: '暗影裂隙', realBgm: 'raid_scourge_boss1' },
  { id: 6, name: '毒蛇神殿', bg: 'bg_wow_serpentshrine', boss: 'wow_exp_boss_vashj', bossName: '瓦許女士', bgm: 'bgm_wow_arcade_warchief', bossBgm: 'bgm_02_abyss_battle', prop: 'wow_prop_barrel', mobs: ['wow_side_mob_valkyr', 'wow_side_mob_fel_orc'], bossVfx: 'vfx_tesla_orb', hazardName: '靜電風暴', realBgm: 'raid_ruins' },
  { id: 7, name: '風暴要塞', bg: 'bg_wow_tempest_keep', boss: 'wow_exp_boss_kaelthas', bossName: '凱爾薩斯・逐日者', bgm: 'bgm_wow_arcade_warchief', bossBgm: 'bgm_02_abyss_battle', prop: 'wow_prop_fel_brazier', mobs: ['wow_side_mob_valkyr', 'wow_side_mob_korkron'], bossVfx: 'vfx_fire_explosion', hazardName: '鳳凰烈焰衝擊', realBgm: 'raid_sanctum' },
  { id: 8, name: '海加爾山', bg: 'bg_wow_hyjal_summit', boss: 'wow_exp_boss_archimonde', bossName: '汙染者阿克蒙德', bgm: 'bgm_wow_arcade_fel', bossBgm: 'bgm_07_doom_boss', prop: 'wow_prop_fel_brazier', mobs: ['wow_side_mob_fel_orc', 'wow_side_mob_scourge_knight'], bossVfx: 'vfx_fel_shockwave', hazardName: '末日之火', realBgm: 'raid_general' },
  { id: 9, name: '黑暗神廟下水道', bg: 'bg_wow_bt_sewer', boss: null, eliteBoss: 'wow_side_mob_fel_orc', bossName: '邪能前哨督軍（菁英戰）', bgm: 'bgm_wow_arcade_fel', bossBgm: 'bgm_06_corridor_rush', prop: 'wow_prop_barrel', mobs: ['wow_side_mob_fel_orc', 'wow_side_mob_korkron'], bossVfx: 'vfx_fel_shockwave', hazardName: '邪能毒爆', realBgm: 'raid_ruins' },
  { id: 10, name: '黑暗神廟大殿', bg: 'bg_wow_bt_halls', boss: null, eliteBoss: 'wow_side_mob_valkyr', bossName: '神廟高階議會（菁英連戰）', bgm: 'bgm_wow_arcade_fel', bossBgm: 'bgm_06_corridor_rush', prop: 'wow_prop_fel_brazier', mobs: ['wow_side_mob_valkyr', 'wow_side_mob_fel_orc'], bossVfx: 'vfx_fel_shockwave', hazardName: '神廟審判', realBgm: 'raid_ruins' },
  { id: 11, name: '黑暗神廟之巔', bg: 'bg_wow_bt_summit', boss: 'wow_side_boss_illidan', bossName: '背叛者伊利丹', bgm: 'bgm_wow_arcade_fel', bossBgm: 'bgm_07_doom_boss', prop: 'wow_prop_fel_brazier', mobs: ['wow_side_mob_fel_orc', 'wow_side_mob_valkyr'], bossVfx: 'vfx_fel_shockwave', hazardName: '埃辛諾斯烈焰', realBgm: 'raid_ruins' },
  { id: 12, name: '太陽之井高地', bg: 'bg_wow_sunwell', boss: 'wow_exp_boss_kiljaeden', bossName: '欺詐者基爾加丹', bgm: 'bgm_wow_arcade_fel', bossBgm: 'bgm_07_doom_boss', prop: 'wow_prop_fel_brazier', mobs: ['wow_side_mob_fel_orc', 'wow_side_mob_valkyr'], bossVfx: 'vfx_fire_explosion', hazardName: '千魂之暗', realBgm: 'raid_sanctum' },
  { id: 13, name: '奧杜亞', bg: 'bg_wow_ulduar', boss: 'wow_exp_boss_yoggsaron', bossName: '千喉之魔尤格薩倫', bgm: 'bgm_wow_arcade_scourge', bossBgm: 'bgm_07_doom_boss', prop: 'wow_prop_iron_crate', mobs: ['wow_side_mob_scourge_knight', 'wow_side_mob_valkyr'], bossVfx: 'vfx_acid_splash', hazardName: '瘋狂暗影裂痕', realBgm: 'raid_sanctum' },
  { id: 14, name: '冰冠城塞中庭', bg: 'bg_wow_icc_courtyard', boss: null, eliteBoss: 'wow_side_mob_scourge_knight', bossName: '天譴死亡領主（突圍戰）', bgm: 'bgm_wow_arcade_scourge', bossBgm: 'bgm_09_icecrown_citadel', prop: 'wow_prop_ice_crystal', mobs: ['wow_side_mob_scourge_knight', 'wow_side_mob_valkyr'], bossVfx: 'vfx_ice_shatter', hazardName: '死亡凋零', realBgm: 'raid_scourge_boss1' },
  { id: 15, name: '冰冠尖塔', bg: 'bg_wow_icc_spire', boss: 'wow_side_boss_sindragosa', bossName: '冰霜巨龍辛德拉苟莎', bgm: 'bgm_wow_arcade_scourge', bossBgm: 'bgm_09_icecrown_citadel', prop: 'wow_prop_ice_crystal', mobs: ['wow_side_mob_scourge_knight', 'wow_side_mob_valkyr'], bossVfx: 'vfx_ice_shatter', hazardName: '極寒冰墓', realBgm: 'raid_scourge_boss1' },
  { id: 16, name: '冰封王座', bg: 'bg_wow_frozen_throne', boss: 'wow_side_boss_arthas', bossName: '巫妖王阿薩斯', bgm: 'bgm_wow_arcade_scourge', bossBgm: 'bgm_09_icecrown_citadel', prop: 'wow_prop_ice_crystal', mobs: ['wow_side_mob_scourge_knight', 'wow_side_mob_valkyr'], bossVfx: 'vfx_ice_shatter', hazardName: '褻瀆黑水', realBgm: 'raid_scourge_boss1' },
  { id: 17, name: '巨龍之魂', bg: 'bg_wow_dragon_soul', boss: 'wow_exp_boss_deathwing', bossName: '滅世者死亡之翼', bgm: 'bgm_wow_arcade_molten', bossBgm: 'bgm_16_final_overload', prop: 'wow_prop_iron_crate', mobs: ['wow_side_mob_fel_orc', 'wow_side_mob_korkron'], bossVfx: 'vfx_fire_explosion', hazardName: '大災變隕石', realBgm: 'raid_sanctum' },
  { id: 18, name: '圍攻奧格瑪城門', bg: 'bg_wow_soo_gates', boss: null, eliteBoss: 'wow_side_mob_korkron', bossName: '柯爾克隆鋼鐵指揮官', bgm: 'bgm_wow_arcade_warchief', bossBgm: 'bgm_06_corridor_rush', prop: 'wow_prop_iron_crate', mobs: ['wow_side_mob_korkron', 'wow_side_mob_fel_orc'], bossVfx: 'vfx_fire_explosion', hazardName: '鋼鐵砲擊', realBgm: 'raid_general' },
  { id: 19, name: '圍攻奧格瑪地下堡壘', bg: 'bg_wow_soo_underhold', boss: 'wow_side_boss_garrosh', bossName: '卡爾洛斯・地獄吼', bgm: 'bgm_wow_arcade_warchief', bossBgm: 'bgm_07_doom_boss', prop: 'wow_prop_iron_crate', mobs: ['wow_side_mob_korkron', 'wow_side_mob_fel_orc'], bossVfx: 'vfx_crit_slash', hazardName: '亞煞極腐化漩渦', realBgm: 'raid_general' },
  { id: 20, name: '暗夜堡（終局決戰）', bg: 'bg_wow_nighthold', boss: 'wow_exp_boss_guldan', bossName: '古爾丹・終極覺醒', bgm: 'bgm_wow_arcade_fel', bossBgm: 'bgm_16_final_overload', prop: 'wow_prop_fel_brazier', mobs: ['wow_side_mob_fel_orc', 'wow_side_mob_valkyr', 'wow_side_mob_scourge_knight'], bossVfx: 'vfx_fel_shockwave', hazardName: '薩格拉斯邪能風暴', realBgm: 'raid_ruins' }
];

const ROGUE_POOL = [
  { id: 'r_atk', name: '泰坦狂暴之力', icon: 'ico_rapid_fire', desc: '全攻擊力 +22%，普攻揮砍與移動速度提升', apply: (b) => { b.atkMul += 0.22; b.spdMul += 0.08; } },
  { id: 'r_multi', name: '順劈旋風連斬', icon: 'ico_multishot', desc: '攻擊判定範圍 +28%，群怪清場更暴力', apply: (b) => { b.rangeMul += 0.28; } },
  { id: 'r_pierce', name: '破甲貫穿打擊', icon: 'ico_pierce_laser', desc: '暴擊率 +15%，對護甲條削甲效率 +45%', apply: (b) => { b.critAdd += 0.15; b.armorDmgMul += 0.45; } },
  { id: 'r_chain', name: '風暴連鎖雷弧', icon: 'ico_chain_lightning', desc: '每次普攻 35% 機率觸發閃電震盪與感電', apply: (b) => { b.chainLightning = true; b.atkMul += 0.10; } },
  { id: 'r_burn', name: '熔火烈焰附魔', icon: 'ico_inferno_burn', desc: '攻擊附加烈焰爆傷 +18%，擊破場景物必掉補給', apply: (b) => { b.atkMul += 0.18; b.bonusLoot = true; } },
  { id: 'r_toxic', name: '暗影腐蝕劇毒', icon: 'ico_toxic_acid', desc: '對魔王與菁英傷害額外 +28%', apply: (b) => { b.bossDmgMul += 0.28; } },
  { id: 'r_vamp', name: '血魄符文吸血', icon: 'ico_vampiric_leech', desc: '每次命中回復 2.2% 最大生命，超長長廊續戰神器', apply: (b) => { b.lifesteal += 0.022; } },
  { id: 'r_aegis', name: '聖光神盾護體', icon: 'ico_aegis_reflect', desc: '最大生命 +25% 並回血 50%，常駐減傷 15%', apply: (b) => { b.hpMul += 0.25; b.dmgReduce += 0.15; b.healNow = 0.5; } },
  { id: 'r_magnet', name: '秘法疾風步伐', icon: 'ico_magnet_field', desc: '移速 +18%、法力回復加倍、援護冷卻縮短 30%', apply: (b) => { b.spdMul += 0.18; b.mpRegenMul += 0.8; b.allyCdMul *= 0.7; } },
  { id: 'r_fever', name: '無雙狂熱超載', icon: 'ico_fever_overload', desc: '怒氣累積 +40%、無雙與處決傷害 +28%', apply: (b) => { b.rageMul += 0.4; b.ultMul += 0.28; } }
];

const TALENTS = [
  { id: 't_atk', name: '⚔️ 泰坦之力', desc: '每級全英雄基礎攻擊 +8%', max: 10, baseCost: 120 },
  { id: 't_hp', name: '❤️ 巨龍之血', desc: '每級全英雄最大生命 +10%', max: 10, baseCost: 120 },
  { id: 't_crit', name: '💥 嗜血暴擊', desc: '每級基礎暴擊率 +3%', max: 8, baseCost: 150 },
  { id: 't_rage', name: '🔥 無雙湧動', desc: '每級怒氣累積與破甲效率 +12%', max: 8, baseCost: 150 },
  { id: 't_luck', name: '👑 傳說眷顧', desc: '每級橘武掉落率與持續時間 +15%', max: 6, baseCost: 180 }
];


// ================= v1.5 戰間軍需整備商店（花費關內金幣購買下一關武器與技能） =================
const SHOP_WEAPONS = [
  { id: 'w_ashbringer', name: '灰燼使者（聖光覺醒）', price: 180, icon: 'wow_item_ashbringer', legKey: 'wow_item_ashbringer', desc: '下一關開場獲得 20s 灰燼使者橘武覺醒＋整關攻擊 +18%' },
  { id: 'w_frostmourne', name: '霜之哀傷（極寒符文）', price: 180, icon: 'wow_item_frostmourne', legKey: 'wow_item_frostmourne', desc: '下一關開場獲得 20s 霜之哀傷覺醒＋普攻 25% 冰凍緩速敵軍' },
  { id: 'w_warglaives', name: '埃辛諾斯雙戰刃', price: 200, icon: 'wow_item_warglaives', legKey: 'wow_item_warglaives', desc: '下一關開場獲得 20s 雙戰刃覺醒＋攻速移速 +15%、暴擊 +10%' },
  { id: 'w_sulfuras', name: '炎魔之手薩弗拉斯', price: 220, icon: 'wow_item_sulfuras', legKey: 'wow_item_sulfuras', desc: '下一關開場獲得 22s 薩弗拉斯覺醒＋破甲效率 +40%' }
];

const SHOP_SKILLS = [
  { id: 's_chain', name: '連鎖雷霆捲軸', price: 140, icon: 'ico_chain_lightning', desc: '下一關所有攻擊 40% 機率額外觸發雷霆震盪波' },
  { id: 's_vamp', name: '血魄吸血附魔', price: 150, icon: 'ico_vampiric_leech', desc: '下一關命中額外回復 3.2% 最大生命，長廊續戰利器' },
  { id: 's_pierce', name: '破甲重擊戰技書', price: 160, icon: 'ico_pierce_laser', desc: '下一關職業戰技傷害 +45%、削甲效率 +50%' },
  { id: 's_fury', name: '滿怒無雙合劑', price: 130, icon: 'ico_fever_overload', desc: '下一關開場直接 100% 滿怒氣＋戰友援護零冷卻' },
  { id: 's_aegis', name: '奧術神盾捲軸', price: 120, icon: 'ico_aegis_reflect', desc: '下一關常駐減傷 +20%、戰技法力消耗降低 30%' },
  { id: 's_feast', name: '烤乳豬盛宴（即時）', price: 80, icon: 'wow_item_boar_feast', instant: true, desc: '立即在營地回滿 100% 生命與法力' },
  { id: 's_strudel', name: '法力點心禮盒', price: 65, icon: 'wow_item_mana_strudel', desc: '下一關法力自然回復 +65%，戰技連發不停歇' }
];

const LEGENDARY_ITEMS = [
  { key: 'wow_item_ashbringer', name: '灰燼使者', color: '#ffe066', vfx: 'vfx_holy_aura' },
  { key: 'wow_item_frostmourne', name: '霜之哀傷', color: '#74c0fc', vfx: 'vfx_ice_shatter' },
  { key: 'wow_item_warglaives', name: '埃辛諾斯雙刃', color: '#69db7c', vfx: 'vfx_fel_shockwave' },
  { key: 'wow_item_sulfuras', name: '炎魔之手薩弗拉斯', color: '#ff922b', vfx: 'vfx_fire_explosion' }
];

// ================= 狀態與存檔 =================
const RUN_QUESTS = [
  { id: 'q_combo', label: '達成 40 連擊', check: () => G.maxComboRun >= 40, prog: () => `${Math.min(40, G.maxComboRun)}/40` },
  { id: 'q_props', label: '擊破 6 個場景物', check: () => G.propsBrokenRun >= 6, prog: () => `${Math.min(6, G.propsBrokenRun)}/6` },
  { id: 'q_perfect', label: '完美彈反/閃避 2 次', check: () => G.perfectCount >= 2, prog: () => `${Math.min(2, G.perfectCount)}/2` },
  { id: 'q_ally', label: '發動戰友援護 2 次', check: () => G.allyCallsRun >= 2, prog: () => `${Math.min(2, G.allyCallsRun)}/2` }
];
const MERCHANT_ITEMS = [
  { id: 'm_feast', name: '🍖 滿血盛宴大餐', cost: 80, icon: 'wow_item_boar_feast', desc: '立即回滿 100% 血量與法力，怒氣 +40', apply: () => { if (G.player) { G.player.hp = G.player.maxHp; G.player.mp = G.player.maxMp; G.player.rage = Math.min(G.player.maxRage, G.player.rage + 40); } } },
  { id: 'm_leg', name: '👑 即刻橘武覺醒箱', cost: 130, icon: 'wow_item_ashbringer', desc: '立刻裝備隨機傳說橘武並持續 18 秒', apply: () => { if (G.player) { const leg = LEGENDARY_ITEMS[Math.floor(Math.random() * LEGENDARY_ITEMS.length)]; G.player.legendary = leg; G.player.legendaryTimer = 18; } } },
  { id: 'm_rune', name: '🛡️ 泰坦破甲符文', cost: 110, icon: 'ico_pierce_laser', desc: '本局攻擊 +15%、破甲效率 +35%、減傷 +10%', apply: () => { G.buffs.atkMul += 0.15; G.buffs.armorDmgMul += 0.35; G.buffs.dmgReduce += 0.10; } }
];

const SAVE_VERSION = 3; // v2.4：存檔結構版本（新增 16 魔王攻略紀錄、8 榮耀稱號與統計欄位）
let saveData = {
  saveVersion: SAVE_VERSION,
  honor: 300,
  bestCombo: 0,
  cleared: [],
  stars: {}, // { stageId: 1..3 }
  talents: { t_atk: 0, t_hp: 0, t_crit: 0, t_rage: 0, t_luck: 0 },
  selectedHero: 'hero_paladin',
  partnerHero: 'hero_thrall',
  selectedTrinket: 'tr_fang',
  selectedStage: 1,
  difficulty: 'normal',
  affixEnabled: true,
  mastery: {},
  // v2.1 RPG 刷寶紙娃娃與等級永久存檔
  enhanceStones: 30,
  bag: [],
  equipped: { weapon: null, helm: null, armor: null, gloves: null, boots: null, trinket: null },
  heroRpg: {},
  // v2.4 魔王圖鑑統計與榮耀稱號
  bossStats: {},
  unlockedTitles: ['title_novice'],
  equippedTitle: '',
  totalWallSlams: 0,
  totalRevives: 0,
  bossRushCleared: false,
  mythicCleared: false
};

// ================= v2.1 RPG 裝備、套裝、英雄升級與懸賞任務系統 =================
const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const GEAR_RARITIES = {
  common:    { id: 'common',    name: '一般', color: '#d1d5db', mul: 1.00, salvageStones: 2,  beamH: 65 },
  uncommon:  { id: 'uncommon',  name: '優良', color: '#4ade80', mul: 1.35, salvageStones: 5,  beamH: 90 },
  rare:      { id: 'rare',      name: '菁英', color: '#60a5fa', mul: 1.75, salvageStones: 10, beamH: 120 },
  epic:      { id: 'epic',      name: '史詩', color: '#c084fc', mul: 2.30, salvageStones: 25, beamH: 155 },
  legendary: { id: 'legendary', name: '傳說', color: '#fb923c', mul: 3.10, salvageStones: 60, beamH: 195 }
};
const GEAR_SLOTS = [
  { id: 'weapon',  name: '武器', icon: '⚔️', side: 'left' },
  { id: 'helm',    name: '頭盔', icon: '🪖', side: 'left' },
  { id: 'armor',   name: '胸甲', icon: '🛡️', side: 'left' },
  { id: 'gloves',  name: '護手', icon: '🧤', side: 'right' },
  { id: 'boots',   name: '戰靴', icon: '👢', side: 'right' },
  { id: 'trinket', name: '飾品', icon: '💍', side: 'right' }
];
const GEAR_SETS = {
  judgement: {
    id: 'judgement',
    name: '審判聖光套',
    color: '#ffe066',
    twoPcDesc: '最大生命 +18%',
    fourPcDesc: '受擊聖光反傷 120% 攻擊＋燃燒',
    twoPc: { hpPct: 0.18 },
    fourPc: { holyThorns: 1.2 }
  },
  frozenthrone: {
    id: 'frozenthrone',
    name: '冰封王座套',
    color: '#60a5fa',
    twoPcDesc: '暴擊傷害 +35%',
    fourPcDesc: '攻擊 35% 機率附帶極寒冰緩',
    twoPc: { critDmgAdd: 0.35 },
    fourPc: { chillOnHit: 0.35 }
  },
  gorehowl: {
    id: 'gorehowl',
    name: '血吼狂戰套',
    color: '#fb7185',
    twoPcDesc: '攻擊速度 +18%',
    fourPcDesc: '擊殺敵人回復 5% 最大生命',
    twoPc: { atkSpdPct: 0.18 },
    fourPc: { killHealPct: 0.05 }
  }
};
const GEAR_SET_IDS = Object.keys(GEAR_SETS);
const GEAR_SLOT_NAMES = {
  weapon:  ['巨劍', '戰斧', '法杖', '符文刃', '長弓', '戰錘'],
  helm:    ['王冠', '戰盔', '護面', '兜帽', '頭環'],
  armor:   ['胸甲', '鎖甲', '法袍', '鱗甲', '聖鎧'],
  gloves:  ['護手', '鐵腕', '手套', '握拳', '臂甲'],
  boots:   ['戰靴', '長靴', '脛甲', '輕靴', '重靴'],
  trinket: ['徽章', '聖物', '符印', '吊墜', '戒璽']
};
let _gearUidSeq = 1;
const BAG_MAX_SIZE = 60;

function getGearEffectiveStats(item) {
  if (!item || !item.stats) return { atk: 0, hp: 0, crit: 0, spd: 0, critDmg: 0, armorPen: 0 };
  const enhMul = 1 + (item.enhance || 0) * 0.12;
  return {
    atk: Math.round((item.stats.atk || 0) * enhMul),
    hp: Math.round((item.stats.hp || 0) * enhMul),
    crit: Number(((item.stats.crit || 0) * enhMul).toFixed(4)),
    spd: Math.round((item.stats.spd || 0) * enhMul),
    critDmg: Number(((item.stats.critDmg || 0) * enhMul).toFixed(3)),
    armorPen: Math.round((item.stats.armorPen || 0) * enhMul)
  };
}

function getGearPowerScore(item) {
  if (!item) return 0;
  const s = getGearEffectiveStats(item);
  const rIdx = Math.max(0, RARITY_ORDER.indexOf(item.rarity));
  return Math.round(s.atk * 5 + s.hp * 0.45 + s.crit * 900 + s.spd * 2 + s.critDmg * 260 + (s.armorPen || 0) * 6 + rIdx * 22 + (item.setId ? 18 : 0));
}

function rollLootRarity(stageId, diffKey, sourceKind) {
  if (sourceKind === 'quest_chest') {
    const legChance = Math.min(0.45, 0.22 + (stageId || 1) * 0.01 + (diffKey === 'mythic' ? 0.12 : (diffKey === 'heroic' ? 0.06 : 0)));
    return Math.random() < legChance ? 'legendary' : 'epic';
  }
  const stBonus = Math.min(20, Math.max(0, (stageId || 1) - 1));
  const diffMul = diffKey === 'mythic' ? 2.1 : (diffKey === 'heroic' ? 1.45 : 1.0);
  const srcBoost = sourceKind === 'boss' ? 2.6 : (sourceKind === 'chest' ? 1.9 : (sourceKind === 'elite' || sourceKind === 'bounty' || sourceKind === 'goblin' ? 1.55 : 1.0));
  const legW = (sourceKind === 'mob' ? 1.2 : 4.5) * diffMul * srcBoost + stBonus * 0.45;
  const epicW = (sourceKind === 'mob' ? 5.0 : 16.0) * diffMul * srcBoost + stBonus * 0.9;
  const rareW = 24 + (sourceKind === 'boss' ? 22 : 10);
  const uncomW = sourceKind === 'boss' ? 14 : 32;
  const comW = (sourceKind === 'boss' || sourceKind === 'chest') ? 4 : 36;
  const total = comW + uncomW + rareW + epicW + legW;
  let r = Math.random() * total;
  if ((r -= legW) <= 0) return 'legendary';
  if ((r -= epicW) <= 0) return 'epic';
  if ((r -= rareW) <= 0) return 'rare';
  if ((r -= uncomW) <= 0) return 'uncommon';
  return 'common';
}

function generateGearItem(opts) {
  const o = opts || {};
  const stageId = Math.max(1, Number(o.stageId) || (saveData.selectedStage || 1));
  const diffKey = o.diffKey || saveData.difficulty || 'normal';
  const sourceKind = o.sourceKind || 'mob';
  const rarity = (o.rarity && GEAR_RARITIES[o.rarity]) ? o.rarity : rollLootRarity(stageId, diffKey, sourceKind);
  const slotObj = (o.slot && GEAR_SLOTS.find(s => s.id === o.slot)) || GEAR_SLOTS[Math.floor(Math.random() * GEAR_SLOTS.length)];
  const rMeta = GEAR_RARITIES[rarity];
  let setId = o.setId && GEAR_SETS[o.setId] ? o.setId : null;
  if (!setId && (rarity === 'epic' || rarity === 'legendary' || (rarity === 'rare' && Math.random() < 0.45))) {
    setId = GEAR_SET_IDS[Math.floor(Math.random() * GEAR_SET_IDS.length)];
  }
  const ilvl = Math.round(stageId * 5 + (diffKey === 'mythic' ? 12 : (diffKey === 'heroic' ? 6 : 0)) + RARITY_ORDER.indexOf(rarity) * 4);
  const baseScale = (1 + stageId * 0.11) * rMeta.mul;
  const stats = { atk: 0, hp: 0, crit: 0, spd: 0, critDmg: 0 };
  if (slotObj.id === 'weapon') {
    stats.atk = Math.round(11 * baseScale);
    stats.crit = Number((0.015 * rMeta.mul).toFixed(4));
    stats.critDmg = Number((0.05 * rMeta.mul).toFixed(3));
  } else if (slotObj.id === 'helm') {
    stats.hp = Math.round(72 * baseScale);
    stats.atk = Math.round(3 * baseScale);
  } else if (slotObj.id === 'armor') {
    stats.hp = Math.round(110 * baseScale);
    stats.atk = Math.round(2 * baseScale);
  } else if (slotObj.id === 'gloves') {
    stats.atk = Math.round(7 * baseScale);
    stats.crit = Number((0.02 * rMeta.mul).toFixed(4));
  } else if (slotObj.id === 'boots') {
    stats.hp = Math.round(48 * baseScale);
    stats.spd = Math.round(10 * rMeta.mul);
  } else {
    stats.atk = Math.round(6 * baseScale);
    stats.hp = Math.round(45 * baseScale);
    stats.crit = Number((0.018 * rMeta.mul).toFixed(4));
    stats.critDmg = Number((0.06 * rMeta.mul).toFixed(3));
  }
  const baseNames = GEAR_SLOT_NAMES[slotObj.id] || ['裝備'];
  const baseName = baseNames[Math.floor(Math.random() * baseNames.length)];
  const prefix = setId ? GEAR_SETS[setId].name.slice(0, 2) + '・' : rMeta.name + '・';
  return {
    uid: 'g_' + Date.now().toString(36) + '_' + (_gearUidSeq++),
    name: prefix + baseName,
    slot: slotObj.id,
    rarity,
    setId,
    ilvl,
    enhance: 0,
    locked: Boolean(o.locked),
    stats
  };
}

function isLowRarityGear(it) {
  return !!it && (it.rarity === 'common' || it.rarity === 'uncommon' || it.rarity === 'rare');
}

function addGearToBag(item) {
  if (!item) return null;
  if (!Array.isArray(saveData.bag)) saveData.bag = [];
  if (saveData.bag.length >= BAG_MAX_SIZE) {
    // v2.2.1 滿包處理：①新掉落是藍白綠 → 直接分解新掉落；
    // ②新掉落是史詩／傳說 → 分解背包內「戰力最低、未強化且未鎖定」的藍白綠裝；③都沒有 → 新掉落轉成強化石。皆顯示提示。
    const newMeta = GEAR_RARITIES[item.rarity] || GEAR_RARITIES.common;
    if (isLowRarityGear(item)) {
      saveData.enhanceStones = (saveData.enhanceStones || 0) + newMeta.salvageStones;
      persistSave();
      if (typeof showToast === 'function') showToast(`🎒 背包已滿！新掉落【${item.name}】已自動分解為 ${newMeta.salvageStones} 顆強化石`);
      return null;
    }
    let lowIdx = -1, lowScore = Infinity;
    saveData.bag.forEach((it, idx) => {
      if (isLowRarityGear(it) && !(it.enhance > 0) && !it.locked) {
        const sc = getGearPowerScore(it);
        if (sc < lowScore) { lowScore = sc; lowIdx = idx; }
      }
    });
    if (lowIdx >= 0) {
      const removed = saveData.bag.splice(lowIdx, 1)[0];
      const meta = GEAR_RARITIES[removed.rarity] || GEAR_RARITIES.common;
      saveData.enhanceStones = (saveData.enhanceStones || 0) + meta.salvageStones;
      if (typeof showToast === 'function') showToast(`🎒 背包已滿！已自動分解最弱裝備【${removed.name}】（+${meta.salvageStones} 強化石）騰出空間`);
    } else {
      saveData.enhanceStones = (saveData.enhanceStones || 0) + newMeta.salvageStones;
      persistSave();
      if (typeof showToast === 'function') showToast(`🎒 背包已滿且無可分解裝備！新掉落【${item.name}】已轉為 ${newMeta.salvageStones} 顆強化石，請整理背包`);
      return null;
    }
  }
  saveData.bag.push(item);
  if (typeof checkAndUnlockTitles === 'function' && (item.rarity === 'epic' || item.rarity === 'legendary')) {
    checkAndUnlockTitles();
  }
  persistSave();
  return item;
}

function equipGearItem(uid) {
  if (!Array.isArray(saveData.bag)) saveData.bag = [];
  if (!saveData.equipped) saveData.equipped = { weapon: null, helm: null, armor: null, gloves: null, boots: null, trinket: null };
  const idx = saveData.bag.findIndex(it => it && it.uid === uid);
  if (idx < 0) return false;
  const item = saveData.bag[idx];
  const slot = item.slot;
  if (!GEAR_SLOTS.some(s => s.id === slot)) return false;
  const prev = saveData.equipped[slot];
  saveData.bag.splice(idx, 1);
  if (prev) saveData.bag.push(prev);
  saveData.equipped[slot] = item;
  persistSave();
  return true;
}

function unequipGearSlot(slot) {
  if (!saveData.equipped || !saveData.equipped[slot]) return false;
  if (!Array.isArray(saveData.bag)) saveData.bag = [];
  if (saveData.bag.length >= BAG_MAX_SIZE) {
    if (typeof showToast === 'function') {
      showToast(`🎒 背包已滿（${BAG_MAX_SIZE}/${BAG_MAX_SIZE}），無法卸下裝備！請先分解舊裝備或直接點選背包裝備替換`);
    }
    return false;
  }
  const prev = saveData.equipped[slot];
  saveData.equipped[slot] = null;
  saveData.bag.push(prev);
  persistSave();
  return true;
}

function autoEquipBestGear() {
  if (!saveData.equipped) saveData.equipped = { weapon: null, helm: null, armor: null, gloves: null, boots: null, trinket: null };
  if (!Array.isArray(saveData.bag)) saveData.bag = [];
  let changed = 0;
  GEAR_SLOTS.forEach(s => {
    const slot = s.id;
    const cur = saveData.equipped[slot];
    let best = cur;
    let bestIdx = -1;
    let bestScore = getGearPowerScore(cur);
    for (let i = 0; i < saveData.bag.length; i++) {
      const cand = saveData.bag[i];
      if (!cand || cand.slot !== slot) continue;
      const sc = getGearPowerScore(cand);
      if (sc > bestScore) {
        bestScore = sc;
        best = cand;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0 && best) {
      saveData.bag.splice(bestIdx, 1);
      if (cur) saveData.bag.push(cur);
      saveData.equipped[slot] = best;
      changed++;
    }
  });
  if (changed > 0) persistSave();
  return changed;
}

function getEnhanceCost(item) {
  const lv = (item && item.enhance) || 0;
  return { stones: 4 + lv * 3, honor: 25 + lv * 20 };
}

function findGearByUid(uid) {
  if (saveData.equipped) {
    for (const s of GEAR_SLOTS) {
      const eq = saveData.equipped[s.id];
      if (eq && eq.uid === uid) return { item: eq, isEquipped: true, slot: s.id };
    }
  }
  if (Array.isArray(saveData.bag)) {
    const idx = saveData.bag.findIndex(it => it && it.uid === uid);
    if (idx >= 0) return { item: saveData.bag[idx], isEquipped: false, bagIdx: idx };
  }
  return null;
}

function enhanceGearItem(uid) {
  const found = findGearByUid(uid);
  if (!found || !found.item) return { ok: false, reason: '找不到裝備' };
  const item = found.item;
  if ((item.enhance || 0) >= 10) return { ok: false, reason: '已達強化上限 +10' };
  const cost = getEnhanceCost(item);
  if ((saveData.enhanceStones || 0) < cost.stones) return { ok: false, reason: `強化石不足（需 ${cost.stones}）` };
  if ((saveData.honor || 0) < cost.honor) return { ok: false, reason: `軍功不足（需 ${cost.honor}）` };
  saveData.enhanceStones -= cost.stones;
  saveData.honor -= cost.honor;
  item.enhance = (item.enhance || 0) + 1;
  persistSave();
  return { ok: true, item, cost };
}

function toggleGearLock(uid) {
  const found = findGearByUid(uid);
  if (!found || !found.item) return { ok: false, locked: false };
  found.item.locked = !found.item.locked;
  persistSave();
  return { ok: true, item: found.item, locked: found.item.locked };
}

// ================= v2.4 鐵匠鋪「洗詞條（重鑄）」與背包篩選排序 =================
const _pendingReforges = {};
const REFORGE_COSTS = {
  common:    { stones: 2,  honor: 20 },
  uncommon:  { stones: 3,  honor: 35 },
  rare:      { stones: 5,  honor: 50 },
  epic:      { stones: 8,  honor: 80 },
  legendary: { stones: 12, honor: 120 }
};

function getReforgeCost(item) {
  const r = (item && item.rarity && REFORGE_COSTS[item.rarity]) ? item.rarity : 'common';
  return { stones: REFORGE_COSTS[r].stones, honor: REFORGE_COSTS[r].honor };
}

function getPendingReforge(uid) {
  return (uid && _pendingReforges[uid]) ? _pendingReforges[uid] : null;
}

function _rollReforgeStats(target) {
  const rMeta = GEAR_RARITIES[target.rarity] || GEAR_RARITIES.common;
  const approxStage = Math.max(1, Math.round(((target.ilvl || 5) - RARITY_ORDER.indexOf(target.rarity) * 4) / 5));
  const baseScale = (1 + approxStage * 0.11) * rMeta.mul;
  const vary = () => 0.85 + Math.random() * 0.40; // 0.85x ~ 1.25x
  const stats = { atk: 0, hp: 0, crit: 0, spd: 0, critDmg: 0, armorPen: 0 };

  if (target.slot === 'weapon') {
    stats.atk = Math.max(1, Math.round(11 * baseScale * vary()));
    stats.crit = Number((0.015 * rMeta.mul * vary()).toFixed(4));
    stats.critDmg = Number((0.05 * rMeta.mul * vary()).toFixed(3));
  } else if (target.slot === 'helm') {
    stats.hp = Math.max(10, Math.round(72 * baseScale * vary()));
    stats.atk = Math.max(1, Math.round(3 * baseScale * vary()));
  } else if (target.slot === 'armor') {
    stats.hp = Math.max(15, Math.round(110 * baseScale * vary()));
    stats.atk = Math.max(1, Math.round(2 * baseScale * vary()));
  } else if (target.slot === 'gloves') {
    stats.atk = Math.max(1, Math.round(7 * baseScale * vary()));
    stats.crit = Number((0.02 * rMeta.mul * vary()).toFixed(4));
  } else if (target.slot === 'boots') {
    stats.hp = Math.max(8, Math.round(48 * baseScale * vary()));
    stats.spd = Math.max(2, Math.round(10 * rMeta.mul * vary()));
  } else {
    stats.atk = Math.max(1, Math.round(6 * baseScale * vary()));
    stats.hp = Math.max(8, Math.round(45 * baseScale * vary()));
    stats.crit = Number((0.018 * rMeta.mul * vary()).toFixed(4));
    stats.critDmg = Number((0.06 * rMeta.mul * vary()).toFixed(3));
  }

  // 隨機附加 1～2 條副詞條（含破甲、暴擊、暴傷、移速、攻血）
  const extraPool = ['armorPen', 'crit', 'critDmg', 'spd', 'atk', 'hp'];
  extraPool.sort(() => Math.random() - 0.5);
  const extraCount = (target.rarity === 'legendary' || target.rarity === 'epic') ? 2 : 1;
  for (let i = 0; i < extraCount; i++) {
    const key = extraPool[i];
    if (key === 'armorPen') stats.armorPen += Math.max(2, Math.round(4 * rMeta.mul * vary()));
    else if (key === 'crit') stats.crit = Number((stats.crit + 0.012 * rMeta.mul * vary()).toFixed(4));
    else if (key === 'critDmg') stats.critDmg = Number((stats.critDmg + 0.04 * rMeta.mul * vary()).toFixed(3));
    else if (key === 'spd') stats.spd += Math.max(2, Math.round(5 * rMeta.mul * vary()));
    else if (key === 'atk') stats.atk += Math.max(1, Math.round(3 * baseScale * vary()));
    else if (key === 'hp') stats.hp += Math.max(10, Math.round(28 * baseScale * vary()));
  }

  const orig = target.stats || {};
  const keys = ['atk', 'hp', 'crit', 'spd', 'critDmg', 'armorPen'];
  const same = keys.every(k => Number(orig[k] || 0) === Number(stats[k] || 0));
  if (same) {
    stats.atk = (stats.atk || 0) + Math.max(1, Math.round(rMeta.mul * 2));
  }
  return stats;
}

function rollReforgePreview(item) {
  const uid = (typeof item === 'string') ? item : (item && item.uid);
  const found = uid ? findGearByUid(uid) : null;
  if (!found || !found.item) return { ok: false, reason: '找不到裝備' };
  const target = found.item;
  if (_pendingReforges[target.uid]) return { ok: false, reason: '已有待確認的重鑄預覽，請先套用或保留原詞條' };
  const cost = getReforgeCost(target);
  if ((saveData.enhanceStones || 0) < cost.stones) return { ok: false, reason: `強化石不足（需 ${cost.stones}）` };
  if ((saveData.honor || 0) < cost.honor) return { ok: false, reason: `軍功不足（需 ${cost.honor}）` };

  saveData.enhanceStones -= cost.stones;
  saveData.honor -= cost.honor;
  persistSave();

  const newStats = _rollReforgeStats(target);
  const preview = {
    uid: target.uid,
    name: target.name,
    slot: target.slot,
    rarity: target.rarity,
    setId: target.setId || null,
    ilvl: target.ilvl || 1,
    enhance: target.enhance || 0,
    locked: Boolean(target.locked),
    stats: newStats
  };
  _pendingReforges[target.uid] = { itemId: target.uid, preview, cost };
  return { ok: true, itemId: target.uid, original: target, preview, cost };
}

function applyReforge(itemId, accept) {
  const entry = itemId ? _pendingReforges[itemId] : null;
  if (!entry) return { ok: false, applied: false, reason: '沒有待確認的重鑄預覽' };
  delete _pendingReforges[itemId];
  const found = findGearByUid(itemId);
  if (!found || !found.item) return { ok: false, applied: false, reason: '找不到裝備' };
  if (!accept) {
    return { ok: true, applied: false, item: found.item };
  }
  const st = entry.preview.stats || {};
  found.item.stats = {
    atk: safeNum(st.atk, 0, 0),
    hp: safeNum(st.hp, 0, 0),
    crit: safeNum(st.crit, 0, 0),
    spd: safeNum(st.spd, 0, 0),
    critDmg: safeNum(st.critDmg, 0, 0),
    armorPen: safeNum(st.armorPen, 0, 0)
  };
  persistSave();
  return { ok: true, applied: true, item: found.item };
}

function getFilteredSortedBag(bag, filter, sort) {
  const list = Array.isArray(bag) ? bag.filter(Boolean) : [];
  const f = filter || 'all';
  const s = sort || 'power';
  const filtered = list.filter(it => {
    if (f === 'legendary') return it.rarity === 'legendary';
    if (f === 'epic') return it.rarity === 'epic';
    if (f === 'low') return it.rarity === 'rare' || it.rarity === 'uncommon' || it.rarity === 'common';
    return true;
  });
  const slotIdx = (slotId) => {
    const idx = GEAR_SLOTS.findIndex(sl => sl.id === slotId);
    return idx >= 0 ? idx : 99;
  };
  return filtered.slice().sort((a, b) => {
    if (s === 'rarity') {
      const dr = RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity);
      if (dr !== 0) return dr;
      return getGearPowerScore(b) - getGearPowerScore(a);
    }
    if (s === 'slot') {
      const ds = slotIdx(a.slot) - slotIdx(b.slot);
      if (ds !== 0) return ds;
      return getGearPowerScore(b) - getGearPowerScore(a);
    }
    return getGearPowerScore(b) - getGearPowerScore(a);
  });
}

function compareGearStats(candidate, reference) {
  const ref = arguments.length < 2
    ? ((candidate && saveData.equipped) ? saveData.equipped[candidate.slot] : null)
    : reference;
  const cStats = getGearEffectiveStats(candidate);
  const rStats = ref ? getGearEffectiveStats(ref) : { atk: 0, hp: 0, crit: 0, spd: 0, critDmg: 0, armorPen: 0 };
  const atk = cStats.atk - rStats.atk;
  const hp = cStats.hp - rStats.hp;
  const crit = Number((cStats.crit - rStats.crit).toFixed(4));
  const armorPen = (cStats.armorPen || 0) - (rStats.armorPen || 0);
  const spd = cStats.spd - rStats.spd;
  const critDmg = Number((cStats.critDmg - rStats.critDmg).toFixed(3));
  const power = getGearPowerScore(candidate) - (ref ? getGearPowerScore(ref) : 0);

  const entries = [];
  const pushNum = (key, label, diff) => {
    if (!diff) return;
    entries.push({
      key,
      label,
      diff,
      dir: diff > 0 ? 'up' : 'down',
      text: diff > 0 ? `${label} +${diff} ▲` : `${label} ${diff} ▼`
    });
  };
  const pushPct = (key, label, diff) => {
    const pctVal = Number((diff * 100).toFixed(1));
    if (!pctVal) return;
    entries.push({
      key,
      label,
      diff,
      dir: pctVal > 0 ? 'up' : 'down',
      text: pctVal > 0 ? `${label} +${pctVal}% ▲` : `${label} ${pctVal}% ▼`
    });
  };

  pushNum('atk', 'ATK', atk);
  pushNum('hp', 'HP', hp);
  pushPct('crit', '暴擊', crit);
  pushNum('armorPen', '破甲', armorPen);
  pushNum('spd', '移速', spd);
  pushPct('critDmg', '暴傷', critDmg);

  return { isEmptySlot: !ref, atk, hp, crit, armorPen, spd, critDmg, power, entries };
}

function salvageSingleGear(uid) {
  if (!Array.isArray(saveData.bag)) return { ok: false, stones: 0 };
  const idx = saveData.bag.findIndex(it => it && it.uid === uid);
  if (idx < 0) return { ok: false, stones: 0 };
  if (saveData.bag[idx].locked) return { ok: false, stones: 0, reason: '🔒 裝備已鎖定，請先解鎖再分解' };
  const item = saveData.bag.splice(idx, 1)[0];
  const meta = GEAR_RARITIES[item.rarity] || GEAR_RARITIES.common;
  const stones = meta.salvageStones + (item.enhance || 0) * 3;
  saveData.enhanceStones = (saveData.enhanceStones || 0) + stones;
  persistSave();
  return { ok: true, item, stones };
}

function salvageLowRarityGear() {
  if (!Array.isArray(saveData.bag)) saveData.bag = [];
  let count = 0;
  let stones = 0;
  const kept = [];
  for (const item of saveData.bag) {
    // v2.3：已強化（+1 以上）與已鎖定（locked === true）的裝備皆不會被一鍵分解
    if (item && isLowRarityGear(item) && !(item.enhance > 0) && !item.locked) {
      const meta = GEAR_RARITIES[item.rarity] || GEAR_RARITIES.common;
      stones += meta.salvageStones + (item.enhance || 0) * 3;
      count++;
    } else if (item) {
      kept.push(item);
    }
  }
  saveData.bag = kept;
  saveData.enhanceStones = (saveData.enhanceStones || 0) + stones;
  persistSave();
  return { count, stones };
}

function computeEquippedBonuses() {
  const res = {
    atk: 0, hp: 0, crit: 0, spd: 0, critDmg: 0, armorPen: 0,
    hpPct: 0, critDmgAdd: 0, atkSpdPct: 0,
    holyThorns: 0, chillOnHit: 0, killHealPct: 0,
    setCounts: {},
    activeSets: [],
    highestRarity: null,
    totalPower: 0
  };
  let bestRank = -1;
  if (saveData.equipped) {
    GEAR_SLOTS.forEach(s => {
      const item = saveData.equipped[s.id];
      if (!item) return;
      const eff = getGearEffectiveStats(item);
      res.atk += eff.atk;
      res.hp += eff.hp;
      res.crit += eff.crit;
      res.spd += eff.spd;
      res.critDmg += eff.critDmg;
      res.armorPen += (eff.armorPen || 0);
      res.totalPower += getGearPowerScore(item);
      if (item.setId && GEAR_SETS[item.setId]) {
        res.setCounts[item.setId] = (res.setCounts[item.setId] || 0) + 1;
      }
      const rIdx = RARITY_ORDER.indexOf(item.rarity);
      if (rIdx > bestRank) bestRank = rIdx;
    });
  }
  if (bestRank >= 4) res.highestRarity = 'legendary';
  else if (bestRank === 3) res.highestRarity = 'epic';

  GEAR_SET_IDS.forEach(sid => {
    const cnt = res.setCounts[sid] || 0;
    const def = GEAR_SETS[sid];
    if (cnt >= 2) {
      if (def.twoPc.hpPct) res.hpPct += def.twoPc.hpPct;
      if (def.twoPc.critDmgAdd) res.critDmgAdd += def.twoPc.critDmgAdd;
      if (def.twoPc.atkSpdPct) res.atkSpdPct += def.twoPc.atkSpdPct;
      res.activeSets.push({ id: sid, name: def.name, count: cnt, tier: cnt >= 4 ? 4 : 2, desc: cnt >= 4 ? `${def.twoPcDesc} / ${def.fourPcDesc}` : def.twoPcDesc });
    }
    if (cnt >= 4) {
      if (def.fourPc.holyThorns) res.holyThorns += def.fourPc.holyThorns;
      if (def.fourPc.chillOnHit) res.chillOnHit += def.fourPc.chillOnHit;
      if (def.fourPc.killHealPct) res.killHealPct += def.fourPc.killHealPct;
    }
  });
  return res;
}

// 英雄 RPG 經驗值與等級 (Lv.1 → Lv.60)
const HERO_RPG_MAX_LV = 60;
function getHeroRpgExpNeeded(lv) {
  return Math.round(100 + (Math.max(1, lv) - 1) * 65);
}
function getHeroRpgInfo(hid) {
  if (!saveData.heroRpg) saveData.heroRpg = {};
  const rec = saveData.heroRpg[hid] || { lv: 1, exp: 0 };
  const lv = Math.max(1, Math.min(HERO_RPG_MAX_LV, Math.floor(rec.lv || 1)));
  const exp = Math.max(0, Math.floor(rec.exp || 0));
  const nextExp = lv >= HERO_RPG_MAX_LV ? 0 : getHeroRpgExpNeeded(lv);
  return {
    lv,
    exp,
    nextExp,
    hpAdd: (lv - 1) * 28,
    atkAdd: (lv - 1) * 3
  };
}
function grantHeroRpgExp(hid, amt) {
  if (!saveData.heroRpg) saveData.heroRpg = {};
  if (!saveData.heroRpg[hid]) saveData.heroRpg[hid] = { lv: 1, exp: 0 };
  const rec = saveData.heroRpg[hid];
  const oldLv = Math.max(1, Math.min(HERO_RPG_MAX_LV, rec.lv || 1));
  if (oldLv >= HERO_RPG_MAX_LV) return { leveledUp: false, oldLv, newLv: oldLv, levelsGained: 0 };
  rec.exp = (rec.exp || 0) + Math.max(0, Math.round(amt || 0));
  let curLv = oldLv;
  while (curLv < HERO_RPG_MAX_LV && rec.exp >= getHeroRpgExpNeeded(curLv)) {
    rec.exp -= getHeroRpgExpNeeded(curLv);
    curLv++;
  }
  if (curLv >= HERO_RPG_MAX_LV) rec.exp = 0;
  rec.lv = curLv;
  persistSave();
  return { leveledUp: curLv > oldLv, oldLv, newLv: curLv, levelsGained: curLv - oldLv };
}

// 局內冒險者懸賞任務（每場隨機生成 3 個）
const ADVENTURER_QUEST_POOL = [
  { id: 'aq_kills',    label: '擊殺 20 名敵人',       target: 20, rewardHonor: 140, val: () => G.kills },
  { id: 'aq_breaks',   label: '破甲 2 次',            target: 2,  rewardHonor: 160, val: () => G.armorBreaks },
  { id: 'aq_combo',    label: '連擊達 35',            target: 35, rewardHonor: 150, val: () => G.maxComboRun },
  { id: 'aq_wallslam', label: '觸發撞牆暈眩 2 次',     target: 2,  rewardHonor: 180, val: () => G.wallSlamsRun || 0 },
  { id: 'aq_perfect',  label: '完美彈反/閃避 2 次',    target: 2,  rewardHonor: 150, val: () => G.perfectCount },
  { id: 'aq_props',    label: '擊破 4 個場景物',       target: 4,  rewardHonor: 120, val: () => G.propsBrokenRun }
];
function generateBattleQuests() {
  const shuffled = ADVENTURER_QUEST_POOL.slice().sort(() => Math.random() - 0.5).slice(0, 3);
  return shuffled.map(q => ({
    id: q.id,
    label: q.label,
    target: q.target,
    rewardHonor: q.rewardHonor,
    done: false,
    prog: () => `${Math.min(q.target, q.val())}/${q.target}`,
    check: () => q.val() >= q.target
  }));
}

function getHeroMasteryLv(hid) {
  const xp = (saveData.mastery && saveData.mastery[hid]) || 0;
  return Math.min(10, 1 + Math.floor(xp / 250));
}
function addHeroMasteryXp(hid, amt) {
  if (!saveData.mastery) saveData.mastery = {};
  const prev = getHeroMasteryLv(hid);
  saveData.mastery[hid] = (saveData.mastery[hid] || 0) + amt;
  const next = getHeroMasteryLv(hid);
  if (next > prev) showToast(`⭐ 英雄熟練度升級！Lv.${next}（基礎攻血 +${(next-1)*3}%）`);
}
// v2.2.1：存檔數值正規化（Number.isFinite 防 NaN／undefined／字串流入戰鬥計算）
function safeNum(v, def, min, max) {
  const n = (typeof v === 'string' && v.trim() !== '') ? Number(v) : v;
  let r = (typeof n === 'number' && Number.isFinite(n)) ? n : def;
  if (typeof min === 'number' && r < min) r = min;
  if (typeof max === 'number' && r > max) r = max;
  return r;
}
const _hasOwn = (obj, k) => !!obj && Object.prototype.hasOwnProperty.call(obj, k);
const _isUnsafeKey = (k) => (k === '__proto__' || k === 'constructor' || k === 'prototype');
function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
function sanitizeGearName(raw) {
  if (typeof raw !== 'string') return '未知裝備';
  const cleaned = raw.replace(/[<>&"'`]/g, '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 32);
  return cleaned || '未知裝備';
}
function normalizeGearItem(it) {
  if (!it || typeof it !== 'object' || !it.uid || !_hasOwn(GEAR_RARITIES, it.rarity)) return null;
  const st = (it.stats && typeof it.stats === 'object') ? it.stats : {};
  return {
    uid: String(it.uid).slice(0, 64),
    name: sanitizeGearName(it.name),
    slot: GEAR_SLOTS.some(s => s.id === it.slot) ? it.slot : 'weapon',
    rarity: it.rarity,
    setId: (it.setId && typeof GEAR_SETS !== 'undefined' && _hasOwn(GEAR_SETS, it.setId)) ? it.setId : null,
    ilvl: Math.floor(safeNum(it.ilvl, 1, 1, 9999)),
    enhance: Math.floor(safeNum(it.enhance, 0, 0, 10)),
    locked: Boolean(it.locked),
    stats: {
      atk: safeNum(st.atk, 0, 0, 50000),
      hp: safeNum(st.hp, 0, 0, 500000),
      crit: safeNum(st.crit, 0, 0, 1),
      spd: safeNum(st.spd, 0, 0, 500),
      critDmg: safeNum(st.critDmg, 0, 0, 5),
      armorPen: safeNum(st.armorPen, 0, 0, 5000)
    }
  };
}
// ================= v2.4 16 大魔王團本攻略圖鑑 =================
const BOSS_COUNTER_TIPS = {
  wow_side_boss_ragnaros:   '核心出現時優先集火 3 隻烈焰之子，破甲後爆發壓血。',
  wow_exp_boss_onyxia:      '見綠圈立刻閃進安全區，龍息結束馬上貼身打背。',
  wow_exp_boss_nefarian:    '暗影烈焰預警 1.4 秒，保持在場中央方便進安全區。',
  wow_exp_boss_cthun:       '雷射順時針旋轉，看準角度按 L/Space 無敵幀穿過。',
  wow_side_boss_kelthuzad:  '冰環預警往外撤；被凍住時連點攻擊或由隊友敲碎。',
  wow_exp_boss_vashj:       '孢子核心移動快，用 Y 軸提前卡位攔截擊殺。',
  wow_exp_boss_kaelthas:    '火蛋出現立即轉火 8 秒內打爆，否則魔王回血重生。',
  wow_exp_boss_archimonde:  '邊打邊拉離末日之火，避免站水疊大封鎖走位。',
  wow_side_boss_illidan:    '避開雙火圈與中央連線，等火勢消散再集火破甲。',
  wow_exp_boss_kiljaeden:   '全場暗爆前務必站進綠色藍龍護罩免疫致命傷。',
  wow_exp_boss_yoggsaron:   '順時針掃射期間逆向繞背或抓準閃避幀穿過。',
  wow_side_boss_sindragosa: '保持移動避開冰墓，雙人時優先幫隊友打碎冰塊。',
  wow_side_boss_arthas:     '黑水點名往邊緣拉放，切勿把污染放在戰場中央。',
  wow_exp_boss_deathwing:   '龍息掃場傷害極高，預警亮起立刻停止連招跑安全區。',
  wow_side_boss_garrosh:    '鋼鐵之星沿固定橫線滾動，只需上下錯開 Y 軸即可。',
  wow_exp_boss_guldan:      '邪能雷射轉速快，建議留著閃避 CD 穿射線並趁隙反擊。'
};

const BOSS_CODEX = STAGES.filter(s => s.boss).map(st => {
  const m = BOSS_MECHANICS[st.boss] || { type: 'unknown', name: '未知機制', color: '#f5cc6c', hint: '留意紅圈預警並保持走位' };
  return {
    bossKey: st.boss,
    stageId: st.id,
    stageName: st.name,
    bossName: st.bossName,
    mechType: m.type,
    mechName: m.name,
    color: m.color || '#f5cc6c',
    hint: m.hint || '',
    counterTip: BOSS_COUNTER_TIPS[st.boss] || m.hint || ''
  };
});

// ================= v2.4 8 大榮耀稱號 =================
const HONOR_TITLES = [
  { id: 'title_novice',    name: '初出茅廬',       desc: '踏上艾澤拉斯征途的冒險者',               color: '#94a3b8', rgb: [148, 163, 184], check: () => true },
  { id: 'title_combo100',  name: '百連無雙',       desc: '歷史最高連擊達 100 HIT',                 color: '#facc15', rgb: [250, 204, 21],  check: (sd) => (sd.bestCombo || 0) >= 100 },
  { id: 'title_wallslam',  name: '撞牆大師',       desc: '累計觸發撞牆暈眩（WALL SLAM!）10 次',   color: '#fb923c', rgb: [251, 146, 60],  check: (sd) => (sd.totalWallSlams || 0) >= 10 },
  { id: 'title_medic',     name: '戰地醫護官',     desc: '累計成功戰復倒地隊友 3 次',               color: '#4ade80', rgb: [74, 222, 128],  check: (sd) => (sd.totalRevives || 0) >= 3 },
  { id: 'title_lichking',  name: '冰封王座征服者', desc: '擊敗第 16 關巫妖王阿薩斯',               color: '#38bdf8', rgb: [56, 189, 248],  check: (sd) => !!(sd.bossStats && sd.bossStats.wow_side_boss_arthas && sd.bossStats.wow_side_boss_arthas.kills >= 1) },
  { id: 'title_bossrush',  name: 'Boss Rush 霸主', desc: '通關一次 Boss Rush 模式',                color: '#f43f5e', rgb: [244, 63, 94],   check: (sd) => !!sd.bossRushCleared },
  { id: 'title_collector', name: '裝備收藏家',     desc: '持有史詩／傳說裝備累計 6 件（含已穿戴）', color: '#c084fc', rgb: [192, 132, 252], check: (sd) => countHighRarityGear(sd) >= 6 },
  { id: 'title_mythic',    name: '史詩傳奇',       desc: '於史詩傳奇難度通關任一關卡',             color: '#fde047', rgb: [253, 224, 71],  check: (sd) => !!sd.mythicCleared }
];

function countHighRarityGear(sd) {
  const src = sd || saveData;
  let cnt = 0;
  if (Array.isArray(src.bag)) {
    src.bag.forEach(it => { if (it && (it.rarity === 'epic' || it.rarity === 'legendary')) cnt++; });
  }
  if (src.equipped && typeof src.equipped === 'object') {
    GEAR_SLOTS.forEach(s => {
      const it = src.equipped[s.id];
      if (it && (it.rarity === 'epic' || it.rarity === 'legendary')) cnt++;
    });
  }
  return cnt;
}

function checkAndUnlockTitles() {
  if (!Array.isArray(saveData.unlockedTitles)) saveData.unlockedTitles = ['title_novice'];
  const newlyUnlocked = [];
  HONOR_TITLES.forEach(t => {
    if (!saveData.unlockedTitles.includes(t.id) && t.check(saveData)) {
      saveData.unlockedTitles.push(t.id);
      newlyUnlocked.push(t);
    }
  });
  if (newlyUnlocked.length > 0) {
    persistSave();
    newlyUnlocked.forEach(t => {
      if (typeof showToast === 'function') showToast(`👑 解鎖榮耀稱號：【${t.name}】！`);
    });
  }
  return newlyUnlocked;
}

function recordBossKill(bossKey, clearSec) {
  if (!bossKey || !_hasOwn(BOSS_MECHANICS, bossKey)) return null;
  if (!saveData.bossStats || typeof saveData.bossStats !== 'object') saveData.bossStats = {};
  const prev = saveData.bossStats[bossKey] || { kills: 0, bestSec: 0 };
  const secVal = Number(safeNum(clearSec, 0, 0).toFixed(1));
  const kills = Math.floor(safeNum(prev.kills, 0, 0)) + 1;
  let bestSec = Number(safeNum(prev.bestSec, 0, 0).toFixed(1));
  if (secVal > 0 && (bestSec <= 0 || secVal < bestSec)) bestSec = secVal;
  saveData.bossStats[bossKey] = { kills, bestSec };
  checkAndUnlockTitles();
  persistSave();
  return saveData.bossStats[bossKey];
}

function equipTitle(titleId) {
  if (!titleId) {
    saveData.equippedTitle = '';
    persistSave();
    return { ok: true, equippedTitle: '' };
  }
  const def = HONOR_TITLES.find(t => t.id === titleId);
  if (!def) return { ok: false, reason: '找不到此稱號' };
  if (!Array.isArray(saveData.unlockedTitles) || !saveData.unlockedTitles.includes(titleId)) {
    return { ok: false, reason: '尚未解鎖此稱號' };
  }
  saveData.equippedTitle = titleId;
  persistSave();
  return { ok: true, equippedTitle: titleId, title: def };
}

function getEquippedTitleDef() {
  if (!saveData.equippedTitle) return null;
  if (!Array.isArray(saveData.unlockedTitles) || !saveData.unlockedTitles.includes(saveData.equippedTitle)) return null;
  return HONOR_TITLES.find(t => t.id === saveData.equippedTitle) || null;
}

// ================= v2.4 存檔正規化與跨機轉移碼（UTF-8 Base64 + 校驗） =================
const TRANSFER_CODE_PREFIX = 'WOW24:';

function _getDefaultSaveSnapshot() {
  return {
    saveVersion: SAVE_VERSION,
    honor: 300,
    bestCombo: 0,
    cleared: [],
    stars: {},
    talents: { t_atk: 0, t_hp: 0, t_crit: 0, t_rage: 0, t_luck: 0 },
    selectedHero: 'hero_paladin',
    partnerHero: 'hero_thrall',
    selectedTrinket: 'tr_fang',
    selectedStage: 1,
    difficulty: 'normal',
    affixEnabled: true,
    mastery: {},
    enhanceStones: 30,
    bag: [],
    equipped: { weapon: null, helm: null, armor: null, gloves: null, boots: null, trinket: null },
    heroRpg: {},
    bossStats: {},
    unlockedTitles: ['title_novice'],
    equippedTitle: '',
    totalWallSlams: 0,
    totalRevives: 0,
    bossRushCleared: false,
    mythicCleared: false
  };
}

function normalizeSaveObject(p, fallback) {
  const fb = fallback || _getDefaultSaveSnapshot();
  const src = (p && typeof p === 'object') ? p : {};
  const next = _getDefaultSaveSnapshot();
  next.honor = Math.floor(safeNum(src.honor, 0, 0, 99999999));
  next.bestCombo = Math.floor(safeNum(src.bestCombo, 0, 0, 999999));
  next.cleared = Array.isArray(src.cleared) ? src.cleared.filter(n => n !== null && n !== '' && Number.isFinite(Number(n))).map(Number) : [];
  next.stars = {};
  if (src.stars && typeof src.stars === 'object') {
    Object.keys(src.stars).forEach(k => {
      if (_isUnsafeKey(k)) return;
      next.stars[k] = Math.floor(safeNum(src.stars[k], 0, 0, 3));
    });
  }
  next.talents = { t_atk: 0, t_hp: 0, t_crit: 0, t_rage: 0, t_luck: 0 };
  if (src.talents && typeof src.talents === 'object') {
    Object.keys(next.talents).forEach(k => { next.talents[k] = Math.floor(safeNum(src.talents[k], 0, 0, 99)); });
  }
  if (HEROES.some(h => h.id === src.selectedHero)) next.selectedHero = src.selectedHero;
  else if (HEROES.some(h => h.id === fb.selectedHero)) next.selectedHero = fb.selectedHero;
  if (HEROES.some(h => h.id === src.partnerHero)) next.partnerHero = src.partnerHero;
  else if (HEROES.some(h => h.id === fb.partnerHero)) next.partnerHero = fb.partnerHero;
  if (next.partnerHero === next.selectedHero) {
    const alt = HEROES.find(h => h.id !== next.selectedHero);
    if (alt) next.partnerHero = alt.id;
  }
  if (TRINKETS.some(t => t.id === src.selectedTrinket)) next.selectedTrinket = src.selectedTrinket;
  else if (TRINKETS.some(t => t.id === fb.selectedTrinket)) next.selectedTrinket = fb.selectedTrinket;
  if (src.selectedStage >= 1 && src.selectedStage <= 20) next.selectedStage = Math.floor(safeNum(src.selectedStage, 1, 1, 20));
  else next.selectedStage = Math.floor(safeNum(fb.selectedStage, 1, 1, 20));
  if (typeof src.difficulty === 'string' && _hasOwn(DIFFICULTIES, src.difficulty)) next.difficulty = src.difficulty;
  else if (typeof fb.difficulty === 'string' && _hasOwn(DIFFICULTIES, fb.difficulty)) next.difficulty = fb.difficulty;
  next.affixEnabled = typeof src.affixEnabled === 'boolean' ? src.affixEnabled : Boolean(fb.affixEnabled);
  next.mastery = {};
  if (src.mastery && typeof src.mastery === 'object') {
    Object.keys(src.mastery).forEach(k => {
      if (_isUnsafeKey(k)) return;
      next.mastery[k] = Math.floor(safeNum(src.mastery[k], 0, 0, 1000000));
    });
  }
  next.enhanceStones = src.enhanceStones !== undefined
    ? Math.floor(safeNum(src.enhanceStones, fb.enhanceStones, 0, 9999999))
    : Math.floor(safeNum(fb.enhanceStones, 30, 0, 9999999));
  const normalizedBag = Array.isArray(src.bag)
    ? src.bag.map(normalizeGearItem).filter(Boolean)
    : [];
  if (normalizedBag.length > BAG_MAX_SIZE) {
    const ranked = normalizedBag.map((item, idx) => ({ item, idx }));
    ranked.sort((a, b) => {
      const lockDiff = (b.item.locked ? 1 : 0) - (a.item.locked ? 1 : 0);
      if (lockDiff !== 0) return lockDiff;
      const enhA = a.item.enhance || 0;
      const enhB = b.item.enhance || 0;
      const enhFlagDiff = (enhB > 0 ? 1 : 0) - (enhA > 0 ? 1 : 0);
      if (enhFlagDiff !== 0) return enhFlagDiff;
      if (enhB !== enhA) return enhB - enhA;
      const rarDiff = RARITY_ORDER.indexOf(b.item.rarity) - RARITY_ORDER.indexOf(a.item.rarity);
      if (rarDiff !== 0) return rarDiff;
      const powDiff = getGearPowerScore(b.item) - getGearPowerScore(a.item);
      if (powDiff !== 0) return powDiff;
      return a.idx - b.idx;
    });
    const keepIdx = new Set(ranked.slice(0, BAG_MAX_SIZE).map(entry => entry.idx));
    next.bag = normalizedBag.filter((_, idx) => keepIdx.has(idx));
  } else {
    next.bag = normalizedBag;
  }
  const nextEq = { weapon: null, helm: null, armor: null, gloves: null, boots: null, trinket: null };
  if (src.equipped && typeof src.equipped === 'object') {
    GEAR_SLOTS.forEach(s => {
      const nit = normalizeGearItem(src.equipped[s.id]);
      if (nit && nit.slot === s.id) nextEq[s.id] = nit;
    });
  }
  next.equipped = nextEq;
  next.heroRpg = {};
  if (src.heroRpg && typeof src.heroRpg === 'object') {
    Object.keys(src.heroRpg).forEach(k => {
      if (_isUnsafeKey(k) || !HEROES.some(h => h.id === k)) return;
      const r = src.heroRpg[k] || {};
      next.heroRpg[k] = {
        lv: Math.floor(safeNum(r.lv, 1, 1, HERO_RPG_MAX_LV)),
        exp: Math.floor(safeNum(r.exp, 0, 0, 1000000))
      };
    });
  }
  next.bossStats = {};
  if (src.bossStats && typeof src.bossStats === 'object') {
    Object.keys(src.bossStats).forEach(k => {
      if (_isUnsafeKey(k) || !_hasOwn(BOSS_MECHANICS, k)) return;
      const rec = src.bossStats[k] || {};
      next.bossStats[k] = {
        kills: Math.floor(safeNum(rec.kills, 0, 0, 999999)),
        bestSec: Number(safeNum(rec.bestSec, 0, 0, 86400).toFixed(1))
      };
    });
  }
  const validIds = new Set(['title_novice']);
  if (Array.isArray(src.unlockedTitles)) {
    src.unlockedTitles.forEach(id => {
      if (HONOR_TITLES.some(t => t.id === id)) validIds.add(id);
    });
  }
  next.unlockedTitles = Array.from(validIds);
  next.equippedTitle = (typeof src.equippedTitle === 'string' && validIds.has(src.equippedTitle)) ? src.equippedTitle : '';
  next.totalWallSlams = Math.floor(safeNum(src.totalWallSlams, 0, 0, 999999));
  next.totalRevives = Math.floor(safeNum(src.totalRevives, 0, 0, 999999));
  next.bossRushCleared = Boolean(src.bossRushCleared);
  next.mythicCleared = Boolean(src.mythicCleared);
  next.saveVersion = SAVE_VERSION;
  return next;
}

function _utf8ToBase64(str) {
  const bytes = encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, p1) => String.fromCharCode(parseInt(p1, 16)));
  return btoa(bytes);
}

function _base64ToUtf8(b64) {
  const bin = atob(b64);
  const esc = Array.prototype.map.call(bin, ch => '%' + ('00' + ch.charCodeAt(0).toString(16)).slice(-2)).join('');
  return decodeURIComponent(esc);
}

function _transferChecksum(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul ? Math.imul(hash, 0x01000193) : ((hash * 0x01000193) | 0);
  }
  return ((hash >>> 0) & 0xffff).toString(16).padStart(4, '0');
}

function exportSaveTransferCode() {
  saveData.saveVersion = SAVE_VERSION;
  const json = JSON.stringify(saveData);
  const chk = _transferChecksum(json);
  const b64 = _utf8ToBase64(json);
  return `${TRANSFER_CODE_PREFIX}${chk}:${b64}`;
}

function importSaveTransferCode(code) {
  if (typeof code !== 'string') return { ok: false, error: '存檔碼格式錯誤（非文字）' };
  const trimmed = code.trim();
  if (trimmed.length < 20 || trimmed.length > 200000) return { ok: false, error: '存檔碼長度不合法' };
  if (!trimmed.startsWith(TRANSFER_CODE_PREFIX)) return { ok: false, error: '存檔碼前綴錯誤（需以 WOW24: 開頭）' };
  const rest = trimmed.slice(TRANSFER_CODE_PREFIX.length);
  const sepIdx = rest.indexOf(':');
  if (sepIdx !== 4) return { ok: false, error: '存檔碼缺少校驗欄位' };
  const chk = rest.slice(0, 4).toLowerCase();
  const b64 = rest.slice(5);
  if (!/^[0-9a-f]{4}$/.test(chk) || !b64 || !/^[A-Za-z0-9+/=]+$/.test(b64)) {
    return { ok: false, error: '存檔碼內容含有非法字元' };
  }
  let jsonStr;
  try {
    jsonStr = _base64ToUtf8(b64);
  } catch (e) {
    return { ok: false, error: '存檔碼解碼失敗（內容已損毀）' };
  }
  if (_transferChecksum(jsonStr) !== chk) {
    return { ok: false, error: '存檔碼校驗失敗（可能複製不完整或遭竄改）' };
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (e) {
    return { ok: false, error: '存檔 JSON 解析失敗' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: '存檔資料結構不合法' };
  }
  const knownKeys = ['saveVersion', 'honor', 'talents', 'bag', 'equipped', 'cleared', 'selectedHero', 'bossStats'];
  if (!knownKeys.some(k => Object.prototype.hasOwnProperty.call(parsed, k))) {
    return { ok: false, error: '存檔缺少核心欄位' };
  }
  const normalized = normalizeSaveObject(parsed, _getDefaultSaveSnapshot());
  Object.keys(normalized).forEach(k => { saveData[k] = normalized[k]; });
  checkAndUnlockTitles();
  persistSave();
  return { ok: true, saveData };
}

// ================= v2.4 本地手感與手機觸控設定 =================
const SETTINGS_KEY = 'tjk_wow_arcade_settings_v1';
let userSettings = {
  impactFeedback: true,
  touchScale: 100,
  touchOpacity: 85
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        userSettings.impactFeedback = typeof p.impactFeedback === 'boolean' ? p.impactFeedback : true;
        userSettings.touchScale = Math.round(safeNum(p.touchScale, 100, 85, 125));
        userSettings.touchOpacity = Math.round(safeNum(p.touchOpacity, 85, 40, 100));
      }
    }
  } catch (e) {}
  return userSettings;
}

function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(userSettings)); } catch (e) {}
}

function updateUserSettings(patch) {
  if (patch && typeof patch === 'object') {
    if (typeof patch.impactFeedback === 'boolean') userSettings.impactFeedback = patch.impactFeedback;
    if (patch.touchScale !== undefined) userSettings.touchScale = Math.round(safeNum(patch.touchScale, userSettings.touchScale, 85, 125));
    if (patch.touchOpacity !== undefined) userSettings.touchOpacity = Math.round(safeNum(patch.touchOpacity, userSettings.touchOpacity, 40, 100));
  }
  saveSettings();
  if (typeof applyTouchSettingsToDom === 'function') applyTouchSettingsToDom();
  return userSettings;
}

function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        const oldVer = safeNum(p.saveVersion, 1, 1);
        const normalized = normalizeSaveObject(p, saveData);
        Object.keys(normalized).forEach(k => { saveData[k] = normalized[k]; });
        if (oldVer < SAVE_VERSION) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData)); } catch (e) {} }
      }
    }
  } catch (e) {}
}
function persistSave() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData)); } catch (e) {}
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toastMsg');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
}
