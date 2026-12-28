/**
 * 淘金客-遊戲工人｜Web Audio 精品樂譜庫 v3.0 (16 首獨立編曲 + 16 組戰鬥 SFX)
 * ------------------------------------------------------------------------
 * 特色：
 * 1. 完整保留 v2.0 既有 10 首（含 v1.0 經典 3 首）與低通溫厚搖滾合成引擎：
 *    - 所有吉他／主奏合成器低通濾波嚴格鎖定 <= 1080Hz，久聽溫厚不刺耳。
 *    - 悶鈸 (Hi-hat) 採帶通＋低通雙濾波與低音量，杜絕高頻尖銳雜音。
 *    - 主匯流排內建 DynamicsCompressorNode 防爆音與削波。
 *    - 全音符採用平滑 ADSR 包絡（起點 >= 0.0001），杜絕切換喀嚓聲。
 * 2. v3.0 專門新增 6 首 148～168 BPM 射擊遊戲緊湊高速 BGM：
 *    - #11 星海人族重裝鄉村搖滾 (148 BPM)
 *    - #12 異蟲潮水高速突圍 (158 BPM)
 *    - #13 賽博高架高速合成波追擊 (154 BPM)
 *    - #14 核能反應爐倒數緊急撤離 (162 BPM)
 *    - #15 雷電超音速彈幕疾風 (166 BPM)
 *    - #16 最終魔王極限超載決戰 (168 BPM)
 * 3. 戰鬥 SFX 由 6 組擴充至 16 組（全數內建 55ms 節流防爆音）。
 * 4. 零外部依賴、純 Web Audio API，單檔 HTML5 遊戲可直接內嵌或引用。
 */
(function (global) {
  'use strict';

  const NOTE_MAP = {
    C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5,
    'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11
  };

  function noteToFreq(note) {
    if (!note || note === '-' || note === '.') return 0;
    const m = /^([A-G][#b]?)(-?\d)$/.exec(note.trim());
    if (!m) return 0;
    const semi = NOTE_MAP[m[1]];
    const oct = parseInt(m[2], 10);
    const midi = (oct + 1) * 12 + semi;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // 16 首獨立編曲資料（16 步進 / 小節，32 步雙小節無縫循環）
  const TRACKS = [
    {
      id: 'bgm_01_castle_march',
      code: '#01',
      name: '古城遠征',
      tag: 'classic',
      genre: '中世紀奇幻探險（v1.0 經典保留）',
      usage: '魔獸／奇幻關卡推進、地圖探索',
      bpm: 118,
      leadCutoff: 960,
      leadWave: 'triangle',
      bassWave: 'sawtooth',
      bassCutoff: 420,
      swing: 0,
      kick:  [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0, 1,0,1,0, 0,0,1,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
      hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,1,1,0],
      bass:  ['D2','-','D2','-', 'A1','-','D2','-', 'Bb1','-','Bb1','-', 'C2','-','A1','-',
              'D2','-','D2','-', 'F2','-','E2','-', 'C2','-','A1','-', 'D2','-','A1','-'],
      chord: ['D3','-','-','-', 'D3','-','-','-', 'Bb2','-','-','-', 'C3','-','-','-',
              'D3','-','-','-', 'F3','-','-','-', 'C3','-','-','-', 'A2','-','-','-'],
      lead:  ['D4','-','F4','A4', 'G4','-','F4','E4', 'D4','-','C4','D4', 'E4','-','-','-',
              'F4','-','G4','A4', 'Bb4','-','A4','G4', 'F4','E4','D4','C4', 'D4','-','-','-']
    },
    {
      id: 'bgm_02_abyss_battle',
      code: '#02',
      name: '深淵決戰',
      tag: 'classic',
      genre: '熱血暗黑快節奏（v1.0 經典保留）',
      usage: '割草潮水、菁英波次、地城激戰',
      bpm: 142,
      leadCutoff: 1020,
      leadWave: 'sawtooth',
      bassWave: 'sawtooth',
      bassCutoff: 460,
      swing: 0,
      kick:  [1,0,1,0, 0,0,1,0, 1,0,1,0, 0,1,1,0, 1,0,1,0, 0,0,1,0, 1,1,0,1, 0,0,1,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,1],
      hat:   [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
      bass:  ['E2','E2','G2','E2', 'A2','E2','G2','E2', 'C2','C2','E2','C2', 'B1','B1','D2','B1',
              'E2','E2','G2','E2', 'B2','A2','G2','E2', 'C2','C2','D2','D2', 'E2','-','B1','-'],
      chord: ['E3','-','E3','-', 'G3','-','E3','-', 'C3','-','C3','-', 'B2','-','B2','-',
              'E3','-','E3','-', 'A3','-','G3','-', 'C3','-','D3','-', 'E3','-','-','-'],
      lead:  ['E4','G4','B4','-', 'A4','G4','E4','D4', 'E4','G4','A4','B4', 'D5','B4','A4','G4',
              'E4','G4','B4','E5', 'D5','B4','A4','G4', 'A4','G4','F#4','D4', 'E4','-','-','-']
    },
    {
      id: 'bgm_03_anomaly_alert',
      code: '#03',
      name: '異常警戒',
      tag: 'classic',
      genre: '陰沉緊張收容警報（v1.0 經典保留）',
      usage: 'SCP 收容失效、恐怖關卡、潛行警戒',
      bpm: 108,
      leadCutoff: 840,
      leadWave: 'triangle',
      bassWave: 'sine',
      bassCutoff: 340,
      swing: 0,
      kick:  [1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,0],
      snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,1],
      hat:   [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0, 0,1,1,0],
      bass:  ['C2','-','-','-', 'C2','-','Eb2','-', 'F#2','-','-','-', 'F2','-','C2','-',
              'C2','-','-','-', 'Db2','-','C2','-', 'G1','-','-','-', 'Ab1','-','G1','-'],
      chord: ['C3','-','-','-', '-','-','-','-', 'F#3','-','-','-', '-','-','-','-',
              'C3','-','-','-', '-','-','-','-', 'G2','-','-','-', 'Db3','-','-','-'],
      lead:  ['G4','-','-','-', 'F#4','-','-','-', 'C4','-','Eb4','-', 'F#4','-','-','-',
              'G4','-','Ab4','-', 'G4','-','Eb4','-', 'D4','-','Db4','-', 'C4','-','-','-']
    },
    {
      id: 'bgm_04_doom_lobby',
      code: '#04',
      name: 'DOOM 戰備選角',
      tag: 'classic',
      genre: '低沉暗黑工業搖滾（v2.0 保留）',
      usage: 'DOOM／光槍主畫面、戰備選角、基地待機',
      bpm: 112,
      leadCutoff: 980,
      leadWave: 'sawtooth',
      bassWave: 'sawtooth',
      bassCutoff: 400,
      swing: 0,
      kick:  [1,0,0,1, 0,0,1,0, 1,0,0,0, 0,1,0,0, 1,0,0,1, 0,0,1,0, 1,0,1,0, 0,0,0,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
      hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      bass:  ['E1','E1','-','E1', 'G1','-','E1','-', 'E1','E1','-','E1', 'Bb1','-','A1','-',
              'E1','E1','-','E1', 'G1','-','F1','-', 'E1','-','G1','A1', 'Bb1','-','E1','-'],
      chord: ['E2','E2','-','-', 'G2','-','-','-', 'E2','E2','-','-', 'Bb2','-','A2','-',
              'E2','E2','-','-', 'G2','-','F2','-', 'E2','-','G2','-', 'Bb2','-','-','-'],
      lead:  ['E3','-','-','G3', 'E3','-','-','-', 'Bb3','-','A3','G3', 'E3','-','-','-',
              'E3','-','G3','A3', 'Bb3','-','A3','G3', 'F3','-','E3','-', '-','-','-','-']
    },
    {
      id: 'bgm_05_weapon_prep',
      code: '#05',
      name: '軍火整備選武',
      tag: 'classic',
      genre: '緊湊悶音 Power Chord（v2.0 保留）',
      usage: '整備分頁、武器升級商店、肉鴿三選一',
      bpm: 124,
      leadCutoff: 950,
      leadWave: 'square',
      bassWave: 'sawtooth',
      bassCutoff: 430,
      swing: 0,
      kick:  [1,0,0,0, 1,0,0,0, 1,0,1,0, 0,0,1,0, 1,0,0,0, 1,0,0,0, 1,0,1,0, 1,0,0,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
      hat:   [1,1,0,1, 1,1,0,1, 1,1,0,1, 1,1,1,0, 1,1,0,1, 1,1,0,1, 1,1,0,1, 1,1,1,1],
      bass:  ['A1','A1','A1','-', 'C2','A1','D2','-', 'A1','A1','A1','-', 'G1','G1','E1','-',
              'A1','A1','A1','-', 'C2','D2','E2','-', 'F2','E2','D2','C2', 'A1','-','E1','-'],
      chord: ['A2','A2','-','A2', 'C3','-','D3','-', 'A2','A2','-','A2', 'G2','-','E2','-',
              'A2','A2','-','A2', 'C3','-','E3','-', 'F3','-','D3','-', 'E3','-','-','-'],
      lead:  ['A3','-','C4','-', 'D4','-','C4','A3', 'G3','-','A3','-', 'E3','-','-','-',
              'A3','-','C4','D4', 'E4','-','D4','C4', 'A3','G3','E3','G3', 'A3','-','-','-']
    },
    {
      id: 'bgm_06_corridor_rush',
      code: '#06',
      name: '廊道突圍激戰',
      tag: 'classic',
      genre: '高速雙軌低頻搖滾（v2.0 保留）',
      usage: 'SITE-19 廊道突圍、2.5D 光槍推進、飛船彈幕',
      bpm: 152,
      leadCutoff: 1060,
      leadWave: 'sawtooth',
      bassWave: 'sawtooth',
      bassCutoff: 480,
      swing: 0,
      kick:  [1,0,1,0, 0,0,1,0, 1,0,1,0, 0,1,0,1, 1,0,1,0, 0,0,1,0, 1,1,0,1, 0,1,1,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
      hat:   [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
      bass:  ['D2','D2','D2','F2', 'D2','D2','G2','F2', 'D2','D2','D2','A2', 'C2','C2','Bb1','A1',
              'D2','D2','D2','F2', 'G2','G2','A2','G2', 'Bb1','Bb1','C2','C2', 'D2','D2','A1','-'],
      chord: ['D3','-','D3','-', 'F3','-','G3','-', 'D3','-','D3','-', 'C3','-','A2','-',
              'D3','-','D3','-', 'G3','-','A3','-', 'Bb2','-','C3','-', 'D3','-','-','-'],
      lead:  ['D4','D4','F4','A4', 'G4','F4','E4','D4', 'F4','G4','A4','C5', 'A4','G4','F4','E4',
              'D4','F4','A4','D5', 'C5','A4','G4','F4', 'G4','F4','E4','C4', 'D4','-','-','-']
    },
    {
      id: 'bgm_07_doom_boss',
      code: '#07',
      name: '魔王降臨決戰',
      tag: 'classic',
      genre: 'Drop-D 雙踏重金屬（v2.0 保留）',
      usage: '大魔王 Boss 戰、最終波次、狂暴階段',
      bpm: 162,
      leadCutoff: 1080,
      leadWave: 'sawtooth',
      bassWave: 'sawtooth',
      bassCutoff: 500,
      swing: 0,
      kick:  [1,1,1,0, 1,1,1,0, 1,1,0,1, 1,1,1,0, 1,1,1,0, 1,1,1,0, 1,1,1,1, 0,1,1,1],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,1],
      hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,1,1,1],
      bass:  ['D1','D1','D1','Eb1', 'D1','D1','F1','D1', 'D1','D1','Ab1','G1', 'F1','Eb1','D1','C1',
              'D1','D1','D1','Eb1', 'F1','F1','G1','Ab1', 'Bb1','Ab1','G1','F1', 'Eb1','D1','C1','D1'],
      chord: ['D2','D2','-','Eb2', 'D2','-','F2','-', 'D2','D2','-','Ab2', 'G2','-','F2','-',
              'D2','D2','-','Eb2', 'F2','-','G2','-', 'Bb2','-','Ab2','-', 'Eb2','-','D2','-'],
      lead:  ['D4','-','Eb4','D4', 'F4','-','D4','-', 'Ab4','G4','F4','Eb4', 'D4','-','C4','-',
              'D4','F4','Ab4','G4', 'Bb4','Ab4','G4','F4', 'Eb4','D4','C4','Eb4', 'D4','-','-','-']
    },
    {
      id: 'bgm_08_wow_march',
      code: '#08',
      name: '魔獸史詩戰場',
      tag: 'classic',
      genre: '宏大軍鼓銅管行軍（v2.0 保留）',
      usage: '魔獸戰團出征、推塔攻城、陣營大決戰',
      bpm: 106,
      leadCutoff: 920,
      leadWave: 'sawtooth',
      bassWave: 'triangle',
      bassCutoff: 380,
      swing: 0,
      kick:  [1,0,0,1, 1,0,0,0, 1,0,0,1, 1,0,1,0, 1,0,0,1, 1,0,0,0, 1,0,1,0, 1,1,0,0],
      snare: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,1,1,1, 0,0,1,0, 0,0,1,0, 0,0,1,0, 1,0,1,1],
      hat:   [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0],
      bass:  ['C2','-','C2','-', 'G1','-','C2','-', 'Ab1','-','Ab1','-', 'Bb1','-','G1','-',
              'C2','-','Eb2','-', 'F2','-','G2','-', 'Ab1','-','Bb1','-', 'C2','-','G1','-'],
      chord: ['C3','-','-','-', 'G2','-','-','-', 'Ab2','-','-','-', 'Bb2','-','G2','-',
              'C3','-','Eb3','-', 'F3','-','G3','-', 'Ab2','-','Bb2','-', 'C3','-','-','-'],
      lead:  ['C4','-','-','D4', 'Eb4','-','G4','-', 'F4','-','Eb4','D4', 'C4','-','G3','-',
              'C4','-','D4','Eb4', 'G4','-','Ab4','G4', 'F4','-','D4','-', 'C4','-','-','-']
    },
    {
      id: 'bgm_09_icecrown_citadel',
      code: '#09',
      name: '冰封王座',
      tag: 'classic',
      genre: '寒風深沉低音史詩（v2.0 保留）',
      usage: '巫妖王 Boss 戰、雪原堡壘、悲壯高潮關卡',
      bpm: 94,
      leadCutoff: 880,
      leadWave: 'triangle',
      bassWave: 'sawtooth',
      bassCutoff: 350,
      swing: 0,
      kick:  [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0, 1,0,1,0, 0,0,0,0],
      snare: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0],
      hat:   [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
      bass:  ['D2','-','-','-', 'A1','-','-','-', 'Bb1','-','-','-', 'F1','-','G1','-',
              'A1','-','-','-', 'Bb1','-','C2','-', 'G1','-','A1','-', 'D2','-','-','-'],
      chord: ['D3','-','-','-', 'F3','-','-','-', 'Bb2','-','-','-', 'D3','-','-','-',
              'A2','-','-','-', 'Bb2','-','C3','-', 'G2','-','A2','-', 'D3','-','-','-'],
      lead:  ['A4','-','-','G4', 'F4','-','E4','D4', 'F4','-','-','E4', 'D4','-','C4','-',
              'E4','-','F4','G4', 'A4','-','Bb4','A4', 'G4','-','E4','-', 'D4','-','-','-']
    },
    {
      id: 'bgm_10_re_mansion',
      code: '#10',
      name: '廢棄洋館探索',
      tag: 'classic',
      genre: '陰森低頻懸疑鋼琴與脈動（v2.0 保留）',
      usage: '惡靈古堡洋館、廢棄醫院、暗巷生存探索',
      bpm: 84,
      leadCutoff: 780,
      leadWave: 'sine',
      bassWave: 'sine',
      bassCutoff: 280,
      swing: 0,
      kick:  [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0],
      snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
      hat:   [0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,1,0],
      bass:  ['A1','-','-','-', '-','-','-','-', 'F1','-','-','-', '-','-','-','-',
              'E1','-','-','-', '-','-','F1','-', 'E1','-','-','-', '-','-','-','-'],
      chord: ['A2','-','-','-', 'C3','-','-','-', 'F2','-','-','-', 'A2','-','-','-',
              'E2','-','-','-', 'G#2','-','-','-', 'A2','-','-','-', '-','-','-','-'],
      lead:  ['E4','-','A4','-', 'C5','-','B4','-', 'A4','-','F4','-', 'E4','-','-','-',
              'E4','-','G#4','-', 'B4','-','A4','-', 'F4','-','E4','-', 'A3','-','-','-']
    },
    // ================= v3.0 新增 6 首射擊遊戲緊湊高速 BGM (148～168 BPM) =================
    {
      id: 'bgm_11_terran_rock',
      code: '#11',
      name: '星海人族重裝鄉村搖滾',
      tag: 'v3_shooter',
      genre: '星海前線藍調工業搖滾（v3.0 新增）',
      usage: '星海人族機甲推進、太空前哨防守、重裝火力壓制',
      bpm: 148,
      leadCutoff: 1020,
      leadWave: 'sawtooth',
      bassWave: 'sawtooth',
      bassCutoff: 450,
      swing: 0,
      kick:  [1,0,0,1, 0,0,1,0, 1,0,0,0, 0,1,1,0, 1,0,0,1, 0,0,1,0, 1,0,1,0, 0,1,0,1],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
      hat:   [1,0,1,1, 1,0,1,0, 1,0,1,1, 1,0,1,0, 1,0,1,1, 1,0,1,0, 1,0,1,1, 1,1,1,0],
      bass:  ['E2','E2','-','G2', 'A2','G2','E2','-', 'E2','E2','-','B1', 'D2','-','E2','-',
              'A1','A1','-','C2', 'D2','C2','A1','-', 'B1','B1','A1','G1', 'E2','-','B1','-'],
      chord: ['E3','-','E3','-', 'G3','-','A3','-', 'E3','-','D3','-', 'E3','-','-','-',
              'A2','-','A2','-', 'C3','-','D3','-', 'B2','-','A2','-', 'E3','-','-','-'],
      lead:  ['E4','-','G4','A4', 'Bb4','A4','G4','E4', 'D4','E4','G4','-', 'E4','-','-','-',
              'A4','-','G4','E4', 'D4','E4','G4','A4', 'B4','A4','G4','D4', 'E4','-','-','-']
    },
    {
      id: 'bgm_12_zerg_swarm',
      code: '#12',
      name: '異蟲潮水高速突圍',
      tag: 'v3_shooter',
      genre: 'Phrygian 暗黑急促蟲潮突圍（v3.0 新增）',
      usage: '異蟲割草潮水、防線告急、高密度光槍掃射',
      bpm: 158,
      leadCutoff: 1050,
      leadWave: 'sawtooth',
      bassWave: 'sawtooth',
      bassCutoff: 470,
      swing: 0,
      kick:  [1,1,0,1, 0,1,1,0, 1,1,0,1, 0,1,0,1, 1,1,0,1, 0,1,1,0, 1,0,1,1, 0,1,1,0],
      snare: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,1,1],
      hat:   [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
      bass:  ['C2','C2','Db2','C2', 'C2','Db2','E2','Db2', 'C2','C2','G1','Ab1', 'G1','F1','E1','G1',
              'C2','C2','Db2','E2', 'F2','E2','Db2','C2', 'Ab1','Ab1','G1','G1', 'Db2','C2','G1','-'],
      chord: ['C3','C3','-','Db3', 'C3','-','E3','-', 'C3','C3','-','Ab2', 'G2','-','-','-',
              'C3','-','Db3','-', 'F3','-','E3','-', 'Ab2','-','G2','-', 'C3','-','-','-'],
      lead:  ['C4','Db4','E4','F4', 'G4','F4','E4','Db4', 'C4','E4','G4','Ab4', 'G4','F4','E4','Db4',
              'C5','Ab4','G4','F4', 'E4','F4','G4','Ab4', 'G4','F4','E4','Db4', 'C4','-','-','-']
    },
    {
      id: 'bgm_13_cyber_chase',
      code: '#13',
      name: '賽博高架高速合成波追擊',
      tag: 'v3_shooter',
      genre: '高速 Synthwave 八度脈衝追擊（v3.0 新增）',
      usage: '賽博高架橋夜戰、機甲飛車追逐、霓虹射擊關卡',
      bpm: 154,
      leadCutoff: 1040,
      leadWave: 'square',
      bassWave: 'sawtooth',
      bassCutoff: 460,
      swing: 0,
      kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,0,0, 1,0,0,1, 1,0,1,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
      hat:   [0,1,1,1, 0,1,1,1, 0,1,1,1, 0,1,1,1, 0,1,1,1, 0,1,1,1, 0,1,1,1, 0,1,1,1],
      bass:  ['A1','A2','A1','A2', 'A1','A2','G1','G2', 'F1','F2','F1','F2', 'G1','G2','E1','E2',
              'A1','A2','A1','A2', 'C2','C3','B1','B2', 'F1','F2','G1','G2', 'A1','A2','E1','E2'],
      chord: ['A2','-','-','A2', '-','-','G2','-', 'F2','-','-','F2', '-','-','G2','-',
              'A2','-','-','A2', 'C3','-','B2','-', 'F2','-','G2','-', 'A2','-','-','-'],
      lead:  ['A4','E4','A4','C5', 'B4','G4','E4','G4', 'F4','C4','F4','A4', 'G4','D4','E4','G4',
              'A4','C5','E5','D5', 'C5','B4','A4','G4', 'F4','A4','G4','B4', 'A4','-','-','-']
    },
    {
      id: 'bgm_14_reactor_countdown',
      code: '#14',
      name: '核能反應爐倒數緊急撤離',
      tag: 'v3_shooter',
      genre: '高張力警報脈衝＋工業倒數（v3.0 新增）',
      usage: '反應爐倒數限時撤離、自爆倒數、SITE-19 最終走廊',
      bpm: 162,
      leadCutoff: 1060,
      leadWave: 'square',
      bassWave: 'sawtooth',
      bassCutoff: 490,
      swing: 0,
      kick:  [1,0,1,0, 1,0,0,1, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,0,1, 1,1,0,1, 1,0,1,1],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,1,0,1],
      hat:   [1,1,0,1, 1,1,0,1, 1,1,0,1, 1,1,1,1, 1,1,0,1, 1,1,0,1, 1,1,0,1, 1,1,1,1],
      bass:  ['F1','F1','F2','F1', 'Ab1','F1','B1','F1', 'F1','F1','F2','F1', 'C2','B1','Ab1','G1',
              'F1','F1','F2','F1', 'Bb1','B1','C2','B1', 'Ab1','G1','F1','Eb1', 'F1','F1','C1','-'],
      chord: ['F2','F2','-','-', 'B2','-','-','-', 'F2','F2','-','-', 'C3','-','B2','-',
              'F2','F2','-','-', 'Bb2','-','C3','-', 'Ab2','-','G2','-', 'F2','-','-','-'],
      lead:  ['F4','-','B4','-', 'F4','-','C5','B4', 'Ab4','F4','B4','-', 'C5','-','Ab4','G4',
              'F4','Ab4','B4','C5', 'Db5','C5','B4','Ab4', 'G4','F4','E4','G4', 'F4','-','-','-']
    },
    {
      id: 'bgm_15_raiden_mach',
      code: '#15',
      name: '雷電超音速彈幕疾風',
      tag: 'v3_shooter',
      genre: '街機高速彈幕搖滾琶音（v3.0 新增）',
      usage: '雷電直向彈幕射擊、超音速空戰、太空戰機衝鋒',
      bpm: 166,
      leadCutoff: 1070,
      leadWave: 'sawtooth',
      bassWave: 'sawtooth',
      bassCutoff: 490,
      swing: 0,
      kick:  [1,0,1,0, 0,1,1,0, 1,0,1,0, 0,1,1,0, 1,0,1,0, 0,1,1,0, 1,1,0,1, 0,1,1,0],
      snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,1],
      hat:   [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
      bass:  ['G2','G2','Bb2','G2', 'D2','D2','F2','D2', 'Eb2','Eb2','G2','Eb2', 'F2','F2','A2','F2',
              'G2','G2','Bb2','C3', 'D3','C3','Bb2','A2', 'Eb2','Eb2','F2','F2', 'G2','G2','D2','-'],
      chord: ['G3','-','G3','-', 'D3','-','D3','-', 'Eb3','-','Eb3','-', 'F3','-','F3','-',
              'G3','-','Bb3','-', 'D3','-','C3','-', 'Eb3','-','F3','-', 'G3','-','-','-'],
      lead:  ['G4','Bb4','D5','G5', 'F5','D5','C5','Bb4', 'Eb5','D5','C5','Bb4', 'C5','A4','F4','A4',
              'G4','Bb4','D5','F5', 'G5','F5','D5','C5', 'Bb4','A4','G4','F4', 'G4','-','-','-']
    },
    {
      id: 'bgm_16_final_overload',
      code: '#16',
      name: '最終魔王極限超載決戰',
      tag: 'v3_shooter',
      genre: '168 BPM 極限雙踏 Drop-C 終局重金屬（v3.0 新增）',
      usage: '最終魔王超載狂暴階段、終極彈幕決戰、全軍總攻',
      bpm: 168,
      leadCutoff: 1080,
      leadWave: 'sawtooth',
      bassWave: 'sawtooth',
      bassCutoff: 510,
      swing: 0,
      kick:  [1,1,1,0, 1,1,1,0, 1,1,1,1, 0,1,1,0, 1,1,1,0, 1,1,1,0, 1,1,1,1, 1,0,1,1],
      snare: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,1,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,1,1,1],
      hat:   [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
      bass:  ['C1','C1','C1','Db1', 'C1','C1','Gb1','F1', 'C1','C1','C1','Ab1', 'G1','Gb1','F1','Eb1',
              'C1','C1','Db1','Eb1', 'F1','Gb1','G1','Ab1', 'Bb1','Ab1','G1','Gb1', 'F1','Eb1','Db1','C1'],
      chord: ['C2','C2','-','Db2', 'C2','-','Gb2','-', 'C2','C2','-','Ab2', 'G2','-','F2','-',
              'C2','C2','-','Eb2', 'F2','-','G2','-', 'Bb2','-','Ab2','-', 'Db2','-','C2','-'],
      lead:  ['C4','Db4','C4','Gb4', 'F4','Eb4','C4','-', 'Ab4','G4','Gb4','F4', 'Eb4','Db4','C4','-',
              'C4','Eb4','Gb4','G4', 'Ab4','Bb4','C5','Bb4', 'Ab4','G4','Gb4','Eb4', 'C4','-','-','-']
    }
  ];

  // 16 組戰鬥 SFX 元資料清單
  const SFX_LIST = [
    { id: 'sfx_gunshot',       icon: '🔫', name: '步槍單發重擊', tag: 'v2.0' },
    { id: 'sfx_shotgun',       icon: '💥', name: '雙管散彈重擊', tag: 'v2.0' },
    { id: 'sfx_railgun',       icon: '⚡', name: '磁軌穿甲砲',   tag: 'v2.0' },
    { id: 'sfx_explosion',     icon: '🔥', name: '重型爆炸衝擊', tag: 'v2.0' },
    { id: 'sfx_crit_slash',    icon: '⚔️', name: '符文暴擊斬',   tag: 'v2.0' },
    { id: 'sfx_loot_levelup',  icon: '🏆', name: '史詩掉寶升級', tag: 'v2.0' },
    { id: 'sfx_minigun_burst', icon: '🔫', name: '機槍連射',     tag: 'v3.0 新增' },
    { id: 'sfx_laser_pulse',   icon: '🔷', name: '雷射脈衝',     tag: 'v3.0 新增' },
    { id: 'sfx_plasma_cannon', icon: '☄️', name: '等離子砲',     tag: 'v3.0 新增' },
    { id: 'sfx_sniper_pierce', icon: '🎯', name: '狙擊穿甲',     tag: 'v3.0 新增' },
    { id: 'sfx_shield_charge', icon: '🛡️', name: '護盾充能',     tag: 'v3.0 新增' },
    { id: 'sfx_shield_break',  icon: '💔', name: '護盾破裂',     tag: 'v3.0 新增' },
    { id: 'sfx_hit_alarm',     icon: '🚨', name: '受擊警報',     tag: 'v3.0 新增' },
    { id: 'sfx_reload_mag',    icon: '🔄', name: '彈匣裝填',     tag: 'v3.0 新增' },
    { id: 'sfx_multikill',     icon: '🔥', name: '連殺提示',     tag: 'v3.0 新增' },
    { id: 'sfx_boss_horn',     icon: '📯', name: '魔王登場號角', tag: 'v3.0 新增' }
  ];

  class WarmRockAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.noiseBuffer = null;
      this.volume = 0.72;
      this.muted = false;
      this.currentTrackId = null;
      this.isPlaying = false;
      this.stepIndex = 0;
      this.timer = null;
      this.generation = 0;
      this.lastSfxTime = {};
      this.onStepCallback = null;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) throw new Error('Web Audio API is not supported');
        this.ctx = new AudioCtx();

        // Master DynamicsCompressorNode 防爆音與削波
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.16;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0.0001 : this.volume;

        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this._buildNoiseBuffer();
      }
      if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        this.ctx.resume();
      }
      return this.ctx;
    }

    _buildNoiseBuffer() {
      const sr = this.ctx.sampleRate || 44100;
      const len = Math.floor(sr * 0.5);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, Number(v)));
      if (this.masterGain && this.ctx) {
        const now = this.ctx.currentTime;
        const target = this.muted ? 0.0001 : Math.max(0.0001, this.volume);
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(target, now, 0.02);
      }
    }

    setMuted(flag) {
      this.muted = !!flag;
      this.setVolume(this.volume);
    }

    getTracks() {
      return TRACKS.slice();
    }

    getSfxList() {
      return SFX_LIST.slice();
    }

    getTrackById(id) {
      return TRACKS.find(t => t.id === id) || TRACKS[0];
    }

    stop() {
      this.generation += 1;
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
      this.isPlaying = false;
      this.currentTrackId = null;
      this.stepIndex = 0;
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.015);
      }
    }

    play(trackId) {
      this.init();
      const track = this.getTrackById(trackId);
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
      this.generation += 1;
      const myGen = this.generation;
      this.currentTrackId = track.id;
      this.isPlaying = true;
      this.stepIndex = 0;

      const now = this.ctx.currentTime;
      const target = this.muted ? 0.0001 : Math.max(0.0001, this.volume);
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value || 0.0001), now);
      this.masterGain.gain.linearRampToValueAtTime(target, now + 0.04);

      const stepMs = (60 / track.bpm / 4) * 1000;
      this._triggerStep(track, 0, myGen);
      this.stepIndex = 1;

      this.timer = setInterval(() => {
        if (myGen !== this.generation || !this.isPlaying) return;
        const idx = this.stepIndex % 32;
        this._triggerStep(track, idx, myGen);
        this.stepIndex = (this.stepIndex + 1) % 32;
      }, stepMs);

      return track;
    }

    _triggerStep(track, idx, gen) {
      if (gen !== this.generation || !this.ctx) return;
      const t = this.ctx.currentTime + 0.015;
      const stepSec = 60 / track.bpm / 4;

      const heavyBoss = (track.id === 'bgm_07_doom_boss' || track.id === 'bgm_16_final_overload');
      if (track.kick[idx]) this._playKick(t, heavyBoss ? 0.42 : 0.34);
      if (track.snare[idx]) this._playSnare(t, 0.22);
      if (track.hat[idx]) this._playMutedHat(t, 0.065);

      const bassF = noteToFreq(track.bass[idx]);
      if (bassF > 0) {
        this._playFilteredVoice(t, bassF, stepSec * 1.45, track.bassWave, Math.min(520, track.bassCutoff), 0.24, 0.008);
      }

      const chordF = noteToFreq(track.chord[idx]);
      if (chordF > 0) {
        const chCut = Math.min(900, track.leadCutoff);
        this._playFilteredVoice(t, chordF, stepSec * 2.1, 'sawtooth', chCut, 0.11, 0.012);
        this._playFilteredVoice(t, chordF * 1.498, stepSec * 2.1, 'sawtooth', chCut, 0.09, 0.012);
      }

      const leadF = noteToFreq(track.lead[idx]);
      if (leadF > 0) {
        // 吉他／主奏低通嚴格鎖定 <= 1080Hz
        const safeCut = Math.min(1080, track.leadCutoff);
        this._playFilteredVoice(t, leadF, stepSec * 1.7, track.leadWave, safeCut, 0.15, 0.01);
      }

      if (typeof this.onStepCallback === 'function') {
        this.onStepCallback(idx, track);
      }
    }

    _playFilteredVoice(startTime, freq, duration, wave, cutoffHz, peakGain, attackSec) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = wave || 'sawtooth';
      osc.frequency.setValueAtTime(freq, startTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(1080, cutoffHz), startTime);
      filter.Q.value = 1.6;

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + attackSec);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(attackSec + 0.03, duration));

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.04);
    }

    _playKick(startTime, peakGain) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, startTime);
      osc.frequency.exponentialRampToValueAtTime(38, startTime + 0.11);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.16);

      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(startTime);
      osc.stop(startTime + 0.18);
    }

    _playSnare(startTime, peakGain) {
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1200, startTime);
      filter.Q.value = 0.9;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.13);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor);
      src.start(startTime);
      src.stop(startTime + 0.15);
    }

    _playMutedHat(startTime, peakGain) {
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3200, startTime);

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1400, startTime);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.045);

      src.connect(hp);
      hp.connect(lp);
      lp.connect(gain);
      gain.connect(this.compressor);
      src.start(startTime);
      src.stop(startTime + 0.06);
    }

    _playNoiseBurst(startTime, duration, lpStartHz, lpEndHz, peakGain) {
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(Math.min(1080, lpStartHz), startTime);
      if (lpEndHz && lpEndHz !== lpStartHz) {
        lp.frequency.exponentialRampToValueAtTime(Math.max(40, lpEndHz), startTime + duration);
      }
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(peakGain, startTime + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
      src.connect(lp); lp.connect(g); g.connect(this.compressor);
      src.start(startTime); src.stop(startTime + duration + 0.02);
    }

    _playSweepOsc(startTime, duration, wave, fStart, fEnd, lpHz, peakGain) {
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(fStart, startTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, fEnd), startTime + duration);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(Math.min(1080, lpHz), startTime);
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(peakGain, startTime + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
      osc.connect(lp); lp.connect(g); g.connect(this.compressor);
      osc.start(startTime); osc.stop(startTime + duration + 0.02);
    }

    // 16 組戰鬥 SFX（全數內建 55ms 節流防爆音）
    playSfx(sfxId) {
      this.init();
      const nowMs = Date.now();
      if (this.lastSfxTime[sfxId] && nowMs - this.lastSfxTime[sfxId] < 55) return false;
      this.lastSfxTime[sfxId] = nowMs;

      const t = this.ctx.currentTime + 0.005;
      switch (sfxId) {
        case 'sfx_gunshot': {
          this._playKick(t, 0.28);
          this._playSnare(t, 0.18);
          break;
        }
        case 'sfx_shotgun': {
          this._playKick(t, 0.48);
          this._playNoiseBurst(t, 0.24, 980, 320, 0.35);
          break;
        }
        case 'sfx_railgun': {
          this._playSweepOsc(t, 0.28, 'sawtooth', 680, 95, 1050, 0.32);
          break;
        }
        case 'sfx_explosion': {
          this._playKick(t, 0.52);
          this._playNoiseBurst(t, 0.46, 620, 110, 0.45);
          break;
        }
        case 'sfx_crit_slash': {
          this._playSweepOsc(t, 0.16, 'triangle', 520, 170, 1020, 0.30);
          break;
        }
        case 'sfx_loot_levelup': {
          [440, 554.37, 659.25, 880].forEach((f, i) => {
            this._playFilteredVoice(t + i * 0.065, f, 0.22, 'triangle', 1020, 0.18, 0.008);
          });
          break;
        }
        // ================= v3.0 新增 10 組射擊與戰場 SFX =================
        case 'sfx_minigun_burst': {
          // 機槍三連發金屬快打
          for (let i = 0; i < 3; i++) {
            const st = t + i * 0.055;
            this._playKick(st, 0.22);
            this._playNoiseBurst(st, 0.045, 960, 420, 0.18);
          }
          break;
        }
        case 'sfx_laser_pulse': {
          // 科幻雷射脈衝
          this._playSweepOsc(t, 0.13, 'square', 920, 210, 1040, 0.22);
          this._playSweepOsc(t + 0.01, 0.11, 'triangle', 640, 160, 980, 0.14);
          break;
        }
        case 'sfx_plasma_cannon': {
          // 重型等離子電漿砲
          this._playKick(t, 0.36);
          this._playSweepOsc(t, 0.26, 'sawtooth', 420, 82, 920, 0.28);
          this._playSweepOsc(t + 0.015, 0.22, 'triangle', 260, 62, 760, 0.22);
          break;
        }
        case 'sfx_sniper_pierce': {
          // 高壓狙擊穿甲音爆
          this._playKick(t, 0.44);
          this._playNoiseBurst(t, 0.18, 1060, 240, 0.32);
          this._playSweepOsc(t + 0.02, 0.24, 'sawtooth', 780, 110, 1020, 0.20);
          break;
        }
        case 'sfx_shield_charge': {
          // 能量護盾充能上揚和弦
          [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
            this._playFilteredVoice(t + i * 0.055, f, 0.28, 'sine', 960, 0.16, 0.015);
          });
          this._playSweepOsc(t, 0.32, 'triangle', 220, 560, 920, 0.12);
          break;
        }
        case 'sfx_shield_break': {
          // 護盾破裂失壓下墜
          this._playSweepOsc(t, 0.28, 'sawtooth', 580, 90, 980, 0.26);
          this._playNoiseBurst(t, 0.22, 1020, 260, 0.24);
          break;
        }
        case 'sfx_hit_alarm': {
          // 戰甲受擊雙音警告脈衝
          this._playFilteredVoice(t, 520, 0.09, 'square', 940, 0.18, 0.005);
          this._playFilteredVoice(t + 0.10, 390, 0.11, 'square', 880, 0.18, 0.005);
          break;
        }
        case 'sfx_reload_mag': {
          // 彈匣退出＋卡榫上膛機械雙段音
          this._playNoiseBurst(t, 0.055, 860, 420, 0.18);
          this._playSweepOsc(t, 0.05, 'triangle', 320, 180, 820, 0.16);
          this._playNoiseBurst(t + 0.14, 0.06, 980, 520, 0.22);
          this._playSweepOsc(t + 0.14, 0.07, 'square', 240, 460, 900, 0.16);
          break;
        }
        case 'sfx_multikill': {
          // 連殺熱血三音上行提示
          [392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
            this._playFilteredVoice(t + i * 0.055, f, 0.24, 'sawtooth', 1020, 0.15, 0.006);
          });
          break;
        }
        case 'sfx_boss_horn': {
          // 魔王登場深沉銅管低音號角
          this._playKick(t, 0.42);
          this._playFilteredVoice(t, 98.0, 0.72, 'sawtooth', 540, 0.26, 0.04);
          this._playFilteredVoice(t, 146.83, 0.72, 'sawtooth', 620, 0.20, 0.05);
          this._playFilteredVoice(t + 0.08, 73.42, 0.68, 'triangle', 380, 0.24, 0.05);
          break;
        }
        default:
          return false;
      }
      return true;
    }
  }

  const api = {
    version: '3.0.0',
    TRACKS: TRACKS,
    SFX_LIST: SFX_LIST,
    WarmRockAudioEngine: WarmRockAudioEngine,
    noteToFreq: noteToFreq,
    createEngine: function () { return new WarmRockAudioEngine(); }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.TJK_BGM_V3 = api;
    global.TJK_BGM_V2 = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);



// ================= 註冊 4 首自訂魔獸街機無雙專屬配樂至 Web Audio v3.0 =================
if (typeof window !== 'undefined' && window.TJK_BGM_V3 && Array.isArray(window.TJK_BGM_V3.TRACKS) && typeof CUSTOM_WOW_TRACKS !== 'undefined') {
  CUSTOM_WOW_TRACKS.forEach(function (tr) {
    if (!window.TJK_BGM_V3.TRACKS.some(function (x) { return x.id === tr.id; })) {
      window.TJK_BGM_V3.TRACKS.push(tr);
    }
  });
}

// ================= v2.0 雙軌音訊控制器（Web Audio v3.0 SFX + 雙 HTMLAudioElement MP3 0.8s Crossfade） =================
const LEGACY_BGM_TO_REAL = {
  bgm_08_wow_march: 'lobby_1',
  bgm_05_weapon_prep: 'lobby_2',
  bgm_wow_arcade_molten: 'raid_general',
  bgm_wow_arcade_fel: 'raid_ruins',
  bgm_wow_arcade_warchief: 'raid_sanctum',
  bgm_wow_arcade_scourge: 'raid_scourge_boss1',
  bgm_09_icecrown_citadel: 'raid_scourge_boss1',
  bgm_02_abyss_battle: 'raid_scourge_boss1',
  bgm_07_doom_boss: 'boss_enrage',
  bgm_16_final_overload: 'boss_enrage',
  bgm_06_corridor_rush: 'raid_general'
};

const audio = {
  engine: null,
  muted: false,
  currentTrack: null,
  currentRealKey: null,
  pendingRealKey: null,
  usingFallbackBgm: false,
  jukeIdx: 0,
  lobbyRotIdx: 0,
  decks: [null, null],
  activeDeck: 0,
  fadeTimer: null,
  CROSSFADE_MS: 800,
  mp3Volume: 0.55,
  sfxThrottleMs: 55,
  lastSfxAt: {},
  _playGen: 0,

  init() {
    if (!this.engine && typeof window !== 'undefined' && window.TJK_BGM_V3 && typeof window.TJK_BGM_V3.createEngine === 'function') {
      this.engine = window.TJK_BGM_V3.createEngine();
      try {
        if (typeof this.engine.setVolume === 'function') this.engine.setVolume(0.55);
        else this.engine.volume = 0.55;
      } catch (e) {}
    }
  },

  _ensureDecks() {
    if (this.decks[0] && this.decks[1]) return true;
    const AudioCtor = (typeof Audio !== 'undefined') ? Audio : (typeof window !== 'undefined' && window.Audio ? window.Audio : null);
    if (!AudioCtor) return false;
    for (let i = 0; i < 2; i++) {
      if (!this.decks[i]) {
        const el = new AudioCtor();
        el.preload = 'none';
        el.crossOrigin = 'anonymous';
        el.volume = 0;
        el.muted = this.muted;
        this.decks[i] = el;
      }
    }
    return true;
  },

  _stopFade() {
    if (this.fadeTimer) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  },

  _pauseDeck(el) {
    if (!el) return;
    try { el.pause(); } catch (e) {}
    try { el.volume = 0; } catch (e) {}
  },

  _stopAllDecks() {
    this._stopFade();
    this._pauseDeck(this.decks[0]);
    this._pauseDeck(this.decks[1]);
  },

  _stopWebAudioBgm() {
    if (this.engine && typeof this.engine.stop === 'function') {
      try { this.engine.stop(); } catch (e) {}
    }
  },

  _fallbackWebAudio(trackId) {
    this.init();
    this._stopAllDecks();
    this.usingFallbackBgm = true;
    if (!this.engine) return;
    const tid = trackId || 'bgm_08_wow_march';
    this.currentTrack = tid;
    try { this.engine.play(tid); } catch (e) {}
  },

  unlock() {
    this.init();
    if (this.engine) {
      try {
        if (this.engine.ctx && this.engine.ctx.state === 'suspended') {
          this.engine.ctx.resume();
        }
      } catch (e) {}
    }
    if (this.pendingRealKey) {
      const k = this.pendingRealKey;
      this.pendingRealKey = null;
      // v2.2.1：解鎖後強制重播被瀏覽器自動播放政策擋下的曲目（currentRealKey 相同時也不會被早退略過）
      if (this.currentRealKey === k) this.currentRealKey = null;
      this.playRealBgm(k);
    }
  },

  playRealBgm(realKey, fallbackWebAudioId) {
    this.init();
    const track = (typeof BGM_MP3_MAP !== 'undefined' && BGM_MP3_MAP[realKey]) ? BGM_MP3_MAP[realKey] : null;
    if (!track) {
      this._fallbackWebAudio(fallbackWebAudioId || realKey);
      return;
    }

    const activeEl = this.decks[this.activeDeck];
    if (this.currentRealKey === realKey && !this.usingFallbackBgm && activeEl && !activeEl.paused && activeEl.src) {
      return;
    }

    const jIdx = (typeof REAL_JUKEBOX_IDS !== 'undefined') ? REAL_JUKEBOX_IDS.indexOf(realKey) : -1;
    if (jIdx >= 0) this.jukeIdx = jIdx;

    if (!this._ensureDecks()) {
      this.currentRealKey = realKey;
      this._fallbackWebAudio(fallbackWebAudioId || track.fallbackTrack);
      return;
    }

    this._stopFade();
    this._stopWebAudioBgm();
    this.usingFallbackBgm = false;
    this.pendingRealKey = null; // v2.2.1：新切歌請求會取代舊的待重播曲目（若再被拒絕會於下方重設）
    this.currentRealKey = realKey;
    this.currentTrack = track.fallbackTrack;

    const myGen = ++this._playGen;
    const fromIdx = this.activeDeck;
    const toIdx = 1 - fromIdx;
    const fromEl = this.decks[fromIdx];
    const toEl = this.decks[toIdx];
    const isLobbyLoop = (realKey === 'lobby_1' || realKey === 'lobby_2');

    toEl.onended = null;
    toEl.onerror = null;
    toEl.loop = !isLobbyLoop;
    toEl.muted = this.muted;
    toEl.volume = 0;

    if (isLobbyLoop) {
      const nextLobbyKey = (realKey === 'lobby_1') ? 'lobby_2' : 'lobby_1';
      toEl.onended = () => {
        if (this._playGen !== myGen) return;
        this.playRealBgm(nextLobbyKey);
      };
    }

    toEl.onerror = () => {
      if (this._playGen !== myGen) return;
      this._fallbackWebAudio(fallbackWebAudioId || track.fallbackTrack);
    };

    try {
      toEl.src = track.url;
      if (typeof toEl.load === 'function') toEl.load();
    } catch (e) {}

    let playPromise = null;
    try {
      playPromise = toEl.play();
    } catch (err) {
      this._fallbackWebAudio(fallbackWebAudioId || track.fallbackTrack);
      return;
    }

    const beginCrossfade = () => {
      if (this._playGen !== myGen) return;
      this.activeDeck = toIdx;
      const targetVol = this.muted ? 0 : this.mp3Volume;
      const startFromVol = (fromEl && !fromEl.paused) ? (Number(fromEl.volume) || 0) : 0;
      const steps = Math.max(1, Math.round(this.CROSSFADE_MS / 40));
      let step = 0;
      this._stopFade();
      this.fadeTimer = setInterval(() => {
        if (this._playGen !== myGen) {
          this._stopFade();
          return;
        }
        step++;
        const t = Math.min(1, step / steps);
        try { toEl.volume = targetVol * t; } catch (e) {}
        if (fromEl && fromEl !== toEl) {
          try { fromEl.volume = startFromVol * (1 - t); } catch (e) {}
        }
        if (step >= steps) {
          this._stopFade();
          if (fromEl && fromEl !== toEl) this._pauseDeck(fromEl);
        }
      }, 40);
    };

    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => beginCrossfade())
        .catch((err) => {
          if (this._playGen !== myGen) return;
          const errName = (err && err.name) ? String(err.name) : '';
          if (errName === 'NotAllowedError') {
            this.pendingRealKey = realKey;
          } else {
            this._fallbackWebAudio(fallbackWebAudioId || track.fallbackTrack);
          }
        });
    } else {
      beginCrossfade();
    }
  },

  playLobbyBgm() {
    const keys = (typeof LOBBY_BGM_KEYS !== 'undefined' && LOBBY_BGM_KEYS.length) ? LOBBY_BGM_KEYS : ['lobby_1', 'lobby_2'];
    const key = keys[this.lobbyRotIdx % keys.length];
    this.lobbyRotIdx = (this.lobbyRotIdx + 1) % keys.length;
    this.playRealBgm(key);
  },

  playBgm(trackId) {
    if (!trackId) return;
    if (typeof BGM_MP3_MAP !== 'undefined' && BGM_MP3_MAP[trackId]) {
      this.playRealBgm(trackId);
      return;
    }
    const mapped = LEGACY_BGM_TO_REAL[trackId];
    if (mapped) {
      this.playRealBgm(mapped, trackId);
      return;
    }
    this._fallbackWebAudio(trackId);
  },

  nextJukebox() {
    const list = (typeof REAL_JUKEBOX_IDS !== 'undefined' && REAL_JUKEBOX_IDS.length) ? REAL_JUKEBOX_IDS : JUKEBOX_IDS;
    this.jukeIdx = (this.jukeIdx + 1) % list.length;
    const key = list[this.jukeIdx];
    this.currentRealKey = null;
    this.playRealBgm(key);
    const tr = (typeof BGM_MP3_MAP !== 'undefined') ? BGM_MP3_MAP[key] : null;
    if (typeof showToast === 'function') {
      showToast('🎵 切換配樂：' + (tr ? tr.name : key));
    }
  },

  playSfx(sfxId) {
    this.init();
    if (!this.engine || this.muted || !sfxId) return;
    const now = Date.now();
    const last = this.lastSfxAt[sfxId] || 0;
    if (now - last < this.sfxThrottleMs) return;
    this.lastSfxAt[sfxId] = now;
    try { this.engine.playSfx(sfxId); } catch (e) {}
  },

  toggleMute() {
    this.init();
    this.muted = !this.muted;
    if (this.engine && typeof this.engine.setMuted === 'function') {
      try { this.engine.setMuted(this.muted); } catch (e) {}
    }
    for (let i = 0; i < this.decks.length; i++) {
      if (this.decks[i]) {
        this.decks[i].muted = this.muted;
        if (i === this.activeDeck) {
          try { this.decks[i].volume = this.muted ? 0 : this.mp3Volume; } catch (e) {}
        }
      }
    }
    if (typeof document !== 'undefined') {
      const b1 = document.getElementById('btnMuteLobby');
      const b2 = document.getElementById('btnMuteBattle');
      if (b1) b1.textContent = this.muted ? '🔇 靜音' : '🔊 音效開';
      if (b2) b2.textContent = this.muted ? '🔇' : '🔊';
    }
  }
};
