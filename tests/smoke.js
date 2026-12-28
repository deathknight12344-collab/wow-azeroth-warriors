'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');

function readText(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function assertNoShadowBlur(relFiles) {
  for (const rel of relFiles) {
    const content = readText(rel);
    const count = (content.match(/shadowBlur/g) || []).length;
    assert.strictEqual(count, 0, `${rel} must contain 0 occurrences of shadowBlur (found ${count})`);
  }
}

function runStaticChecks() {
  const legacyPath = path.join(ROOT, '魔獸經典團本_艾澤拉斯無雙_v1.12.html');
  assert.strictEqual(fs.existsSync(legacyPath), false, 'Legacy v1.12 single-file HTML must be deleted');

  const jsFiles = [
    'js/config.js',
    'js/assets_loader.js',
    'js/audio.js',
    'js/net.js',
    'js/engine.js',
    'js/ui.js'
  ];
  const prodFiles = ['index.html', 'css/style.css', 'manifest.json', ...jsFiles];
  assertNoShadowBlur(prodFiles);

  // PWA manifest checks
  const manifest = JSON.parse(readText('manifest.json'));
  assert.strictEqual(manifest.name, '魔獸經典團本：艾澤拉斯無雙');
  assert.strictEqual(manifest.display, 'fullscreen');
  assert.strictEqual(manifest.orientation, 'landscape');
  assert.strictEqual(manifest.background_color, '#0a0c12');
  assert.strictEqual(manifest.theme_color, '#0a0c12');

  // index.html checks
  const html = readText('index.html');
  assert.ok(html.includes('BUILD v2.0'), 'index.html must display BUILD v2.0 watermark');
  assert.ok(html.includes('manifest.json'), 'index.html must link manifest.json');
  assert.ok(html.includes('css/style.css'), 'index.html must link css/style.css');
  for (const js of jsFiles) {
    assert.ok(html.includes(`src="${js}"`), `index.html must load ${js}`);
  }

  // css/style.css checks
  const css = readText('css/style.css');
  assert.ok(css.includes('100dvh'), 'css/style.css must preserve 100dvh');
  assert.ok(css.includes('touch-action: none'), 'css/style.css must preserve touch-action: none');

  // engine.js baseline & checkpoint checks
  const engineCode = readText('js/engine.js');
  assert.ok(engineCode.includes('BASELINE_RATIO'), 'js/engine.js must use BASELINE_RATIO foot alignment');
  assert.ok(engineCode.includes('idle') && engineCode.includes('windup') && engineCode.includes('strike'), 'js/engine.js must keep 3-frame state machine');
  const configCode = readText('js/config.js');
  assert.ok(configCode.includes('366 / 384'), 'js/config.js must preserve BASELINE_RATIO = 366 / 384');
  assert.ok(configCode.includes('wow_azeroth_run_ckpt_v12'), 'js/config.js must preserve wow_azeroth_run_ckpt_v12');

  return { html, jsFiles };
}

function createMockElement(tag, id = '') {
  const attrs = {};
  const listeners = {};
  const classes = new Set();
  const children = [];

  const el = {
    tagName: (tag || 'DIV').toUpperCase(),
    id,
    textContent: '',
    value: '',
    src: '',
    href: '',
    disabled: false,
    _innerHTML: '',
    style: {
      width: '',
      height: '',
      display: '',
      left: '',
      top: '',
      opacity: '',
      transform: '',
      backgroundColor: '',
      color: '',
      setProperty() {}
    },
    dataset: {},
    classList: {
      add(...cs) { cs.forEach((c) => c && classes.add(c)); updateClassName(); },
      remove(...cs) { cs.forEach((c) => classes.delete(c)); updateClassName(); },
      toggle(c, force) {
        if (force === undefined) {
          if (classes.has(c)) { classes.delete(c); updateClassName(); return false; }
          classes.add(c); updateClassName(); return true;
        }
        if (force) classes.add(c); else classes.delete(c);
        updateClassName();
        return !!force;
      },
      contains(c) { return classes.has(c); }
    },
    className: '',
    children,
    setAttribute(k, v) {
      attrs[k] = String(v);
      if (k === 'class') {
        classes.clear();
        String(v).split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
        el.className = Array.from(classes).join(' ');
      }
      if (k === 'id') el.id = String(v);
    },
    getAttribute(k) { return attrs[k] !== undefined ? attrs[k] : null; },
    addEventListener(type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    },
    removeEventListener(type, fn) {
      if (!listeners[type]) return;
      listeners[type] = listeners[type].filter((f) => f !== fn);
    },
    dispatchEvent(ev) {
      const e = ev || { type: '' };
      if (!e.preventDefault) e.preventDefault = () => {};
      if (!e.stopPropagation) e.stopPropagation = () => {};
      const list = listeners[e.type] || [];
      for (const fn of list) fn.call(el, e);
    },
    click() {
      if (el.disabled) return;
      el.dispatchEvent({ type: 'click', target: el });
    },
    appendChild(child) { children.push(child); return child; },
    removeChild(child) {
      const idx = children.indexOf(child);
      if (idx >= 0) children.splice(idx, 1);
      return child;
    },
    querySelector(sel) {
      if (sel === 'button') return children.find((c) => c.tagName === 'BUTTON') || createMockElement('button');
      if (sel.startsWith('#')) {
        const targetId = sel.slice(1);
        return children.find((c) => c.id === targetId) || null;
      }
      return null;
    },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 720, right: 1280, bottom: 720 }; },
    setPointerCapture() {},
    select() {},
    focus() {},
    getContext() {
      return {
        canvas: el,
        save() {}, restore() {}, translate() {}, scale() {}, rotate() {},
        clearRect() {}, fillRect() {}, strokeRect() {}, drawImage() {},
        beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, rect() {},
        fill() {}, stroke() {}, fillText() {}, strokeText() {},
        setLineDash() {},
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; },
        fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
        globalAlpha: 1, globalCompositeOperation: 'source-over'
      };
    }
  };

  Object.defineProperty(el, 'innerHTML', {
    get() { return el._innerHTML; },
    set(val) {
      el._innerHTML = String(val || '');
      if (val === '') children.length = 0;
    }
  });

  function updateClassName() {
    el.className = Array.from(classes).join(' ');
    attrs['class'] = el.className;
  }

  return el;
}

function buildMockDocument(html) {
  const byId = new Map();
  const byClass = new Map();
  const all = [];

  const tagRe = /<([a-zA-Z0-9]+)\b([^>]*)>/g;
  let m;
  while ((m = tagRe.exec(html)) !== null) {
    const tag = m[1];
    const rawAttrs = m[2];
    const idMatch = rawAttrs.match(/\bid="([^"]+)"/);
    const classMatch = rawAttrs.match(/\bclass="([^"]+)"/);
    const dataTabMatch = rawAttrs.match(/\bdata-tab="([^"]+)"/);
    const dataDiffMatch = rawAttrs.match(/\bdata-diff="([^"]+)"/);

    if (!idMatch && !classMatch && !dataTabMatch && !dataDiffMatch) continue;
    const el = createMockElement(tag, idMatch ? idMatch[1] : '');
    if (classMatch) el.setAttribute('class', classMatch[1]);
    if (dataTabMatch) el.setAttribute('data-tab', dataTabMatch[1]);
    if (dataDiffMatch) el.setAttribute('data-diff', dataDiffMatch[1]);
    if (/\bdisabled\b/.test(rawAttrs)) el.disabled = true;

    all.push(el);
    if (el.id) byId.set(el.id, el);
    for (const cls of el.className.split(/\s+/).filter(Boolean)) {
      if (!byClass.has(cls)) byClass.set(cls, []);
      byClass.get(cls).push(el);
    }
  }

  const docListeners = {};
  const docEl = createMockElement('html', 'htmlRoot');
  const body = createMockElement('body', 'bodyRoot');
  const head = createMockElement('head', 'headRoot');

  return {
    documentElement: docEl,
    body,
    head,
    visibilityState: 'visible',
    getElementById(id) {
      return byId.get(id) || null;
    },
    querySelectorAll(sel) {
      if (sel.startsWith('.')) return (byClass.get(sel.slice(1)) || []).slice();
      return [];
    },
    querySelector(sel) {
      if (sel.startsWith('#')) return byId.get(sel.slice(1)) || null;
      if (sel.startsWith('.')) return (byClass.get(sel.slice(1)) || [])[0] || null;
      return null;
    },
    createElement(tag) { return createMockElement(tag); },
    addEventListener(t, fn) {
      if (!docListeners[t]) docListeners[t] = [];
      docListeners[t].push(fn);
    },
    execCommand() { return true; }
  };
}

function createMockFetchPayload(url) {
  const dummy = 'data:image/webp;base64,AAAA';
  if (url.includes('pack_hero_portraits_3d.json')) {
    return { port_wow_paladin: dummy, port_wow_deathknight: dummy, port_wow_demonhunter: dummy, port_wow_archmage: dummy };
  }
  if (url.includes('pack_roguelike_badges_3d.json')) {
    return { ico_rapid_fire: dummy, ico_multishot: dummy, ico_pierce_laser: dummy, ico_chain_lightning: dummy, ico_inferno_burn: dummy, ico_aegis_reflect: dummy };
  }
  if (url.includes('pack_vfx_combat_3d.json')) {
    return { pack_id: '23', assets: { vfx_fire_explosion: dummy, vfx_fel_shockwave: dummy, vfx_ice_shatter: dummy, vfx_holy_aura: dummy, vfx_crit_slash: dummy } };
  }
  if (url.includes('pack_wow_beatemup_props_3d.json')) {
    return { pack_id: '42', assets: { wow_prop_barrel: { data_uri: dummy }, wow_prop_iron_crate: { data_uri: dummy }, wow_prop_fel_brazier: { data_uri: dummy }, wow_prop_ice_crystal: { data_uri: dummy }, wow_item_ashbringer: { data_uri: dummy } } };
  }
  if (url.includes('pack_wow_heroes_anim_3d.json')) {
    return { pack_id: '40', baseline_y: 366, heroes: { hero_paladin: { frames: { idle: dummy, windup: dummy, strike: dummy } }, hero_dk: { frames: { idle: dummy, windup: dummy, strike: dummy } }, hero_dh: { frames: { idle: dummy, windup: dummy, strike: dummy } }, hero_mage: { frames: { idle: dummy, windup: dummy, strike: dummy } } } };
  }
  if (url.includes('pack_wow_heroes_exp_anim_3d.json')) {
    return { pack_id: '46', baseline_y: 366, heroes: { hero_thrall: { frames: { idle: dummy, windup: dummy, strike: dummy } }, hero_sylvanas: { frames: { idle: dummy, windup: dummy, strike: dummy } }, hero_varian: { frames: { idle: dummy, windup: dummy, strike: dummy } }, hero_malfurion: { frames: { idle: dummy, windup: dummy, strike: dummy } } } };
  }
  if (url.includes('pack_wow_raid_enemies_anim_3d.json')) {
    return {
      pack_id: '41', baseline_y: 366,
      bosses: { wow_side_boss_ragnaros: { frames: { idle: dummy, windup: dummy, strike: dummy } }, wow_side_boss_arthas: { frames: { idle: dummy, windup: dummy, strike: dummy } }, wow_side_boss_illidan: { frames: { idle: dummy, windup: dummy, strike: dummy } } },
      mobs: { wow_side_mob_fel_orc: { frames: { idle: dummy, attack: dummy } }, wow_side_mob_korkron: { frames: { idle: dummy, attack: dummy } } },
      items: { wow_item_test_relic: { data_uri: dummy } }
    };
  }
  if (url.includes('pack_wow_raids_stages_hd.json')) {
    return { pack_id: '43', assets: { bg_wow_mc_cavern: { data_uri: dummy }, bg_wow_frozen_throne: { data_uri: dummy } } };
  }
  if (url.includes('pack_wow_raid_bosses_exp_anim_3d.json')) {
    return { pack_id: '44', baseline_y: 366, bosses: { wow_exp_boss_onyxia: { frames: { idle: dummy, windup: dummy, strike: dummy } }, wow_exp_boss_guldan: { frames: { idle: dummy, windup: dummy, strike: dummy } } } };
  }
  if (url.includes('pack_wow_raids_exp_stages_hd.json')) {
    return { pack_id: '45', assets: { bg_wow_onyxia_lair: { data_uri: dummy }, bg_wow_nighthold: { data_uri: dummy } } };
  }
  return {};
}

async function runSmoke() {
  const { html, jsFiles } = runStaticChecks();
  const mockDoc = buildMockDocument(html);
  const fetchedUrls = [];
  const audioInstances = [];
  const activeIntervals = new Set();
  const activeTimeouts = new Set();

  function makeStorage() {
    const store = new Map();
    return {
      getItem(k) { return store.has(k) ? store.get(k) : null; },
      setItem(k, v) { store.set(k, String(v)); },
      removeItem(k) { store.delete(k); }
    };
  }

  class MockAudioContext {
    constructor() {
      this.currentTime = 0;
      this.sampleRate = 44100;
      this.state = 'running';
      this.destination = {};
    }
    resume() { this.state = 'running'; return Promise.resolve(); }
    createGain() {
      return {
        gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} },
        connect() {}
      };
    }
    createDynamicsCompressor() {
      return {
        threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 1 },
        attack: { value: 0 }, release: { value: 0 },
        connect() {}
      };
    }
    createOscillator() {
      return {
        type: 'sine',
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {}, start() {}, stop() {}
      };
    }
    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        Q: { value: 1 },
        connect() {}
      };
    }
    createBuffer(ch, len) {
      const arr = new Float32Array(len);
      return { getChannelData() { return arr; } };
    }
    createBufferSource() {
      return { buffer: null, connect() {}, start() {}, stop() {} };
    }
  }

  class MockAudioElement {
    constructor() {
      this.src = '';
      this.preload = 'auto';
      this.crossOrigin = '';
      this.loop = false;
      this.volume = 1;
      this.muted = false;
      this.paused = true;
      this.onended = null;
      this.onerror = null;
      audioInstances.push(this);
    }
    load() {}
    play() {
      this.paused = false;
      return Promise.resolve();
    }
    pause() {
      this.paused = true;
    }
  }

  class MockImage {
    constructor() {
      this.src = '';
      this.complete = true;
      this.naturalWidth = 384;
      this.naturalHeight = 384;
    }
  }

  const sandbox = {
    console,
    Math,
    Date,
    JSON,
    Promise,
    Number,
    String,
    Boolean,
    Array,
    Object,
    RegExp,
    Error,
    URLSearchParams,
    encodeURIComponent,
    decodeURIComponent,
    escape,
    unescape,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    parseInt,
    parseFloat,
    isNaN,
    document: mockDoc,
    performance: { now: () => Date.now() },
    localStorage: makeStorage(),
    sessionStorage: makeStorage(),
    navigator: { clipboard: { writeText: () => Promise.resolve() } },
    location: {
      origin: 'https://deathknight12344-collab.github.io',
      pathname: '/wow-azeroth-warriors/',
      search: '?room=4829',
      href: 'https://deathknight12344-collab.github.io/wow-azeroth-warriors/?room=4829'
    },
    screen: { orientation: { lock: () => Promise.resolve() } },
    Audio: MockAudioElement,
    AudioContext: MockAudioContext,
    webkitAudioContext: MockAudioContext,
    Image: MockImage,
    fetch: (url) => {
      fetchedUrls.push(String(url));
      const payload = createMockFetchPayload(String(url));
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(payload) });
    },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setInterval: (fn, ms) => {
      const id = setInterval(fn, ms);
      if (id && id.unref) id.unref();
      activeIntervals.add(id);
      return id;
    },
    clearInterval: (id) => {
      activeIntervals.delete(id);
      clearInterval(id);
    },
    setTimeout: (fn, ms) => {
      const id = setTimeout(fn, ms);
      if (id && id.unref) id.unref();
      activeTimeouts.add(id);
      return id;
    },
    clearTimeout: (id) => {
      activeTimeouts.delete(id);
      clearTimeout(id);
    },
    addEventListener() {},
    removeEventListener() {}
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);
  for (const js of jsFiles) {
    vm.runInContext(readText(js), ctx, { filename: js });
  }

  const api = sandbox.__WOW_ARCADE__;
  assert.ok(api, 'window.__WOW_ARCADE__ must be exported');
  assert.strictEqual(api.BUILD_VERSION, 'v2.0');
  assert.strictEqual(api.ASSET_VER, '2.0.0');
  assert.strictEqual(api.ASSETS_BASE, 'https://deathknight12344-collab.github.io/taojinke-assets');
  assert.strictEqual(api.HEROES.length, 8, 'Must preserve 8 heroes');
  assert.strictEqual(api.STAGES.length, 20, 'Must preserve 20 stages');
  assert.strictEqual(api.STAGES.filter((s) => s.boss).length, 16, 'Must preserve 16 bosses');

  // Verify all 8 real MP3 mappings
  const requiredMp3s = [
    'bgm_real_15_wow_tavern_camp.mp3',
    'bgm_real_19_cider_tavern_lute.mp3',
    'bgm_real_07_wow_epic_orchestra.mp3',
    'bgm_real_16_ro_castle_epic.mp3',
    'bgm_real_10_protoss_sanctum.mp3',
    'bgm_real_11_icecrown_citadel.mp3',
    'bgm_real_04_boss_apocalypse.mp3',
    'bgm_real_18_victory_triumph.mp3'
  ];
  const mappedFiles = Object.values(api.BGM_MP3_MAP).map((t) => t.file);
  for (const mp3 of requiredMp3s) {
    assert.ok(mappedFiles.includes(mp3), `Missing MP3 mapping: ${mp3}`);
  }
  assert.strictEqual(mappedFiles.length, 8, 'Must map exactly 8 real MP3 tracks');

  // 1. Initialize via bootApp() (Tier 0 loading + Tier 1A background + ?room=4829 invite detection)
  await api.bootApp();
  assert.strictEqual(api.ASSETS_LOADER.tier0Done, true, 'Tier 0 must be complete after bootApp');
  assert.strictEqual(mockDoc.getElementById('assetLoadingScreen').classList.contains('active'), false, 'Loading screen must hide after Tier 0');
  assert.strictEqual(mockDoc.getElementById('lobbyScreen').classList.contains('active'), true, 'Lobby must be active after Tier 0');
  assert.ok(sandbox.GAME_ASSETS.port_wow_paladin, 'Tier 0 #34 portrait must unpack');
  assert.ok(sandbox.GAME_ASSETS.hero_paladin_idle, 'Tier 0 #40 hero idle must unpack');
  assert.ok(sandbox.GAME_ASSETS.hero_thrall_strike, 'Tier 0 #46 expansion hero strike must unpack');
  assert.ok(sandbox.GAME_ASSETS.ico_rapid_fire, 'Tier 0 #35 badge must unpack');
  assert.ok(sandbox.GAME_ASSETS.vfx_fire_explosion, 'Tier 0 #23 vfx must unpack');
  assert.ok(sandbox.GAME_ASSETS.wow_prop_barrel, 'Tier 0 #42 prop must unpack');
  assert.ok(fetchedUrls.some((u) => u.includes('pack_wow_raid_enemies_anim_3d.json')), 'Tier 1A #41 must start preloading');
  assert.ok(fetchedUrls.some((u) => u.includes('pack_wow_raids_stages_hd.json')), 'Tier 1A #43 must start preloading');

  // Verify ?room=4829 LINE auto-detect & invite URL builder
  assert.strictEqual(mockDoc.getElementById('inputJoinCode').value, '4829', '?room=4829 must auto-fill join code');
  assert.strictEqual(mockDoc.getElementById('roomInviteModal').classList.contains('active'), true, '?room=4829 must open invite modal');
  const inviteUrl = api.buildRoomInviteUrl('4829');
  assert.ok(inviteUrl.includes('?room=4829'), 'Invite URL must include ?room=4829');

  // 2. Switch lobby tabs
  const tabs = mockDoc.querySelectorAll('.tab-btn');
  assert.strictEqual(tabs.length, 4, 'Lobby must have 4 tab buttons');
  for (const t of tabs) {
    t.click();
    const target = t.getAttribute('data-tab');
    assert.strictEqual(mockDoc.getElementById('tab-' + target).classList.contains('active'), true, `Tab ${target} should activate`);
  }

  // Trigger Tier 1B on demand (Stage 15+)
  await api.ASSETS_LOADER.ensureStageAssets(api.STAGES[14], 'campaign');
  assert.strictEqual(api.ASSETS_LOADER.tier1bDone, true, 'Tier 1B must load on demand for Stage 15');
  assert.ok(sandbox.GAME_ASSETS.wow_exp_boss_onyxia_idle, 'Tier 1B #44 boss must unpack');
  assert.ok(sandbox.GAME_ASSETS.bg_wow_nighthold, 'Tier 1B #45 stage bg must unpack');

  // 3. Start game
  mockDoc.getElementById('btnStartGame').click();
  assert.strictEqual(api.G.state, 'playing', 'Game state must be playing after clicking Start');
  assert.ok(api.G.player, 'Player entity must exist');
  for (let i = 0; i < 5; i++) api.update(0.016);
  api.render();

  // 4. Combat actions & Boss enrage BGM switch
  api.triggerPlayerAction('wep1');
  api.triggerPlayerAction('wep2');
  api.triggerPlayerAction('wep3');
  api.triggerPlayerAction('wep4');
  api.triggerPlayerAction('dodge');
  api.triggerPlayerAction('guard');
  api.triggerAllyStrike();
  api.executePlayerStrike();

  api.jumpDirectToBoss();
  const boss = api.G.enemies.find((e) => e.kind === 'boss' && !e.dead);
  assert.ok(boss, 'Boss must spawn via jumpDirectToBoss');
  assert.strictEqual(api.audio.currentRealKey, 'raid_scourge_boss1', 'Boss Phase 1 must play raid_scourge_boss1');

  // Trigger boss phase 2 / 50% enrage BGM hook
  boss.phase = 2;
  boss.hp = Math.round(boss.maxHp * 0.45);
  api.damageEnemy(boss, 10, false, false, false, 0, false, 'physical', api.G.player, false);
  assert.strictEqual(api.audio.currentRealKey, 'boss_enrage', 'Boss Phase 2 / <=50% must switch BGM to boss_enrage');

  // 5. Roguelike 3-choice secondary confirm flow
  api.openRogueModal('stage');
  const confirmBtn = mockDoc.getElementById('btnRogueConfirm');
  assert.strictEqual(confirmBtn.disabled, true, 'Rogue confirm button must start disabled');
  const rogueWrap = mockDoc.getElementById('rogueCards');
  assert.strictEqual(rogueWrap.children.length, 3, 'Rogue modal must render 3 cards');
  rogueWrap.children[0].click();
  assert.strictEqual(confirmBtn.disabled, false, 'Rogue confirm button must enable after picking a card');
  confirmBtn.click();
  assert.strictEqual(api.G.state, 'prep', 'Confirming Rogue choice must enter prep camp');

  // 6. BGM switching, dual HTMLAudioElement preload="none", fallback & mute
  assert.ok(audioInstances.length === 2, 'Must create exactly 2 HTMLAudioElement decks for crossfade');
  assert.ok(audioInstances.every((a) => a.preload === 'none'), 'Audio decks must use preload="none"');
  api.audio.nextJukebox();
  api.audio.nextJukebox();
  api.audio.playRealBgm('victory');
  assert.strictEqual(api.audio.currentRealKey, 'victory');

  // Allow play() promise microtask to complete crossfade deck activation
  await Promise.resolve();
  // Simulate MP3 error -> automatic Web Audio v3.0 fallback
  const activeDeck = api.audio.decks[api.audio.activeDeck];
  assert.ok(activeDeck && typeof activeDeck.onerror === 'function', 'Active deck must have onerror fallback handler');
  activeDeck.onerror();
  assert.strictEqual(api.audio.usingFallbackBgm, true, 'MP3 error must fall back to Web Audio v3.0');
  api.audio.toggleMute();
  api.audio.toggleMute();

  // 7. Checkpoint save & load
  api.G.state = 'playing';
  api.saveRunCheckpoint(true);
  const ck = api.loadRunCheckpoint();
  assert.ok(ck && typeof ck.stageIdx === 'number', 'Checkpoint wow_azeroth_run_ckpt_v12 must save and load');
  api.clearRunCheckpoint();

  // Clean up timers so Node exits cleanly
  api.audio._stopAllDecks();
  api.audio._stopWebAudioBgm();
  for (const id of activeIntervals) clearInterval(id);
  for (const id of activeTimeouts) clearTimeout(id);

  console.log('✅ Smoke tests passed: 0 shadowBlur, 8/8 MP3s, Tier 0/1A/1B, ?room=4829, tabs, combat, boss enrage BGM, rogue confirm, fallback audio, checkpoint.');
}

runSmoke().catch((err) => {
  console.error('❌ Smoke test failed:', err);
  process.exit(1);
});
