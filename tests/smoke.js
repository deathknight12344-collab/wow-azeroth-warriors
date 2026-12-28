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
  const prodFiles = ['index.html', 'css/style.css', 'manifest.json', 'sw.js', ...jsFiles];
  assertNoShadowBlur(prodFiles);

  // PWA manifest checks
  const manifest = JSON.parse(readText('manifest.json'));
  assert.strictEqual(manifest.name, '魔獸經典團本：艾澤拉斯無雙');
  assert.strictEqual(manifest.display, 'fullscreen');
  assert.strictEqual(manifest.orientation, 'landscape');
  assert.strictEqual(manifest.background_color, '#0a0c12');
  assert.strictEqual(manifest.theme_color, '#0a0c12');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2, 'manifest.json must include icons array');
  assert.ok(String(manifest.description || '').includes('v2.4.3'), 'manifest.json description must be synced to v2.4.3');

  // index.html & sw.js checks
  const html = readText('index.html');
  assert.ok(html.includes('BUILD v2.4.3'), 'index.html must display BUILD v2.4.3 watermark');
  assert.ok(html.includes('manifest.json'), 'index.html must link manifest.json');
  assert.ok(html.includes('sw.js?v=2.4.3'), 'index.html must register sw.js?v=2.4.3');
  assert.ok(html.includes('css/style.css?v=2.4.3'), 'index.html must link css/style.css?v=2.4.3');
  for (const js of jsFiles) {
    assert.ok(html.includes(`src="${js}?v=2.4.3"`), `index.html must load ${js} with ?v=2.4.3 cache-busting query`);
  }
  const swSrc = readText('sw.js');
  assert.ok(swSrc.includes("wow-azeroth-warriors-v2.4.3'"), 'sw.js must use v2.4.3 cache name');
  assert.ok(swSrc.includes('SCOPE_PATH'), 'sw.js must scope fetch interception to app SCOPE_PATH');
  assert.ok(swSrc.includes('/taojinke-assets/'), 'sw.js must explicitly exclude /taojinke-assets/ from interception');
  assert.ok(swSrc.includes("req.mode === 'navigate'"), 'sw.js catch fallback must only return index.html for navigate requests');
  assert.ok(swSrc.includes("cache: 'reload'"), 'sw.js install must fetch core assets with cache:reload to bypass HTTP cache');
  assert.ok(!swSrc.includes('cache.addAll'), 'sw.js must not use cache.addAll (stale HTTP-cache risk)');
  assert.ok(swSrc.includes('ignoreSearch'), 'sw.js offline fallback must ignore ?v= query');
  assert.ok(html.includes("updateViaCache: 'none'"), 'index.html must register sw.js with updateViaCache:none');
  const uiSrc = readText('js/ui.js');
  for (const evt of ['pointerdown', 'touchstart', 'touchend', 'click']) {
    assert.ok(uiSrc.includes(`'${evt}'`), `ui.js must bind audio unlock on ${evt}`);
  }
  assert.ok(uiSrc.includes("window.addEventListener('keydown', (e) => {\n  audio.unlock();"), 'ui.js must keep keydown audio unlock');

  // css/style.css checks
  const css = readText('css/style.css');
  assert.ok(css.includes('100dvh'), 'css/style.css must preserve 100dvh');
  assert.ok(css.includes('touch-action: none'), 'css/style.css must preserve touch-action: none');
  assert.ok(css.includes('max-width: 720px'), 'css/style.css must include mobile portrait 720px layout rules');
  assert.ok(css.includes('position: static'), 'css/style.css must keep #portraitNotice non-floating');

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
      setProperty(k, v) { this[k] = String(v); },
      getPropertyValue(k) { return this[k] || ''; }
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
    const dataFilterMatch = rawAttrs.match(/\bdata-filter="([^"]+)"/);
    const dataSortMatch = rawAttrs.match(/\bdata-sort="([^"]+)"/);

    if (!idMatch && !classMatch && !dataTabMatch && !dataDiffMatch && !dataFilterMatch && !dataSortMatch) continue;
    const el = createMockElement(tag, idMatch ? idMatch[1] : '');
    if (classMatch) el.setAttribute('class', classMatch[1]);
    if (dataTabMatch) el.setAttribute('data-tab', dataTabMatch[1]);
    if (dataDiffMatch) el.setAttribute('data-diff', dataDiffMatch[1]);
    if (dataFilterMatch) el.setAttribute('data-filter', dataFilterMatch[1]);
    if (dataSortMatch) el.setAttribute('data-sort', dataSortMatch[1]);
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
  assert.strictEqual(api.BUILD_VERSION, 'v2.4.3');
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
  assert.strictEqual(tabs.length, 6, 'Lobby must have 6 tab buttons (including v2.1 gear & v2.4 codex/settings tabs)');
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

  // 8. v2.1 RPG Gear drop, equip, auto-equip, enhance, salvage & persistence
  api.saveData.bag = [];
  api.saveData.equipped = { weapon: null, helm: null, armor: null, gloves: null, boots: null, trinket: null };
  api.saveData.enhanceStones = 30;
  api.saveData.honor = 500;
  const dropped = api.spawnGearDrop(300, 540, 'boss', 'epic');
  assert.ok(dropped && dropped.kind === 'gear' && dropped.gear, 'spawnGearDrop must create a gear loot beam');
  const commonItem = api.generateGearItem({ stageId: 1, rarity: 'common', slot: 'weapon' });
  const uncommonItem = api.generateGearItem({ stageId: 1, rarity: 'uncommon', slot: 'helm' });
  const rareItem = api.generateGearItem({ stageId: 1, rarity: 'rare', slot: 'armor' });
  const epicWeapon = api.generateGearItem({ stageId: 5, rarity: 'epic', slot: 'weapon', setId: 'judgement' });
  const epicHelm = api.generateGearItem({ stageId: 5, rarity: 'epic', slot: 'helm', setId: 'judgement' });
  const legArmor = api.generateGearItem({ stageId: 10, rarity: 'legendary', slot: 'armor', setId: 'judgement' });
  const legGloves = api.generateGearItem({ stageId: 10, rarity: 'legendary', slot: 'gloves', setId: 'judgement' });
  [commonItem, uncommonItem, rareItem, epicWeapon, epicHelm, legArmor, legGloves].forEach((it) => api.addGearToBag(it));

  // Auto-equip strongest should equip epic/legendary over common/uncommon/rare
  const changed = api.autoEquipBestGear();
  assert.ok(changed >= 4, 'autoEquipBestGear must equip best items');
  assert.strictEqual(api.saveData.equipped.weapon.uid, epicWeapon.uid);
  assert.strictEqual(api.saveData.equipped.armor.uid, legArmor.uid);

  // Set bonus calculation (4pc Judgement -> hpPct + holyThorns, highestRarity === 'legendary')
  const bonuses = api.computeEquippedBonuses();
  assert.ok(bonuses.hpPct >= 0.18, '2pc Judgement must grant hpPct >= 0.18');
  assert.ok(bonuses.holyThorns > 0, '4pc Judgement must grant holyThorns');
  assert.strictEqual(bonuses.highestRarity, 'legendary', 'Equipping legendary must trigger legendary aura');

  // Verify Frost Throne 2pc/4pc & Gorehowl 2pc/4pc calculations
  api.saveData.equipped = {
    weapon: api.generateGearItem({ stageId: 5, rarity: 'epic', slot: 'weapon', setId: 'frozenthrone' }),
    helm: api.generateGearItem({ stageId: 5, rarity: 'epic', slot: 'helm', setId: 'frozenthrone' }),
    armor: api.generateGearItem({ stageId: 5, rarity: 'epic', slot: 'armor', setId: 'gorehowl' }),
    gloves: api.generateGearItem({ stageId: 5, rarity: 'epic', slot: 'gloves', setId: 'gorehowl' }),
    boots: null, trinket: null
  };
  const mixB = api.computeEquippedBonuses();
  assert.ok(mixB.critDmgAdd >= 0.35, '2pc Frost Throne must grant critDmgAdd >= 0.35');
  assert.ok(mixB.atkSpdPct >= 0.18, '2pc Gorehowl must grant atkSpdPct >= 0.18');
  assert.strictEqual(mixB.highestRarity, 'epic', 'Equipping epic must trigger epic aura');

  // Enhance equipped item
  const beforeAtk = api.getGearEffectiveStats(api.saveData.equipped.weapon).atk;
  const beforeStones = api.saveData.enhanceStones;
  const beforeHonor = api.saveData.honor;
  const enhRes = api.enhanceGearItem(api.saveData.equipped.weapon.uid);
  assert.strictEqual(enhRes.ok, true, 'enhanceGearItem must succeed with enough stones & honor');
  assert.strictEqual(api.saveData.equipped.weapon.enhance, 1);
  assert.ok(api.saveData.enhanceStones < beforeStones && api.saveData.honor < beforeHonor, 'enhanceGearItem must deduct stones and honor');
  assert.ok(api.getGearEffectiveStats(api.saveData.equipped.weapon).atk > beforeAtk, 'Enhancing weapon must increase effective ATK');

  // Salvage low rarity (white/green/blue) keeps epic/legendary and increases stones
  const keepEpic = api.generateGearItem({ stageId: 5, rarity: 'epic', slot: 'boots' });
  api.addGearToBag(keepEpic);
  const preSalvageStones = api.saveData.enhanceStones;
  const salRes = api.salvageLowRarityGear();
  assert.ok(salRes.count >= 3, 'salvageLowRarityGear must salvage common/uncommon/rare items');
  assert.ok(api.saveData.enhanceStones > preSalvageStones, 'salvageLowRarityGear must grant enhance stones');
  assert.ok(api.saveData.bag.every((it) => it.rarity === 'epic' || it.rarity === 'legendary'), 'salvageLowRarityGear must keep epic/legendary items');

  // Verify persistence in tjk_wow_arcade_save_v1
  const persisted = JSON.parse(sandbox.localStorage.getItem('tjk_wow_arcade_save_v1'));
  assert.ok(persisted && persisted.equipped && persisted.enhanceStones === api.saveData.enhanceStones, 'Save must persist to tjk_wow_arcade_save_v1');

  // 9. v2.1 Hero RPG leveling & Battle Quests
  const lvBefore = api.getHeroRpgInfo('hero_paladin');
  const lvRes = api.grantHeroRpgExp('hero_paladin', 500);
  const lvAfter = api.getHeroRpgInfo('hero_paladin');
  assert.strictEqual(lvRes.leveledUp, true, 'grantHeroRpgExp must level up hero');
  assert.ok(lvAfter.lv > lvBefore.lv && lvAfter.hpAdd > lvBefore.hpAdd && lvAfter.atkAdd > lvBefore.atkAdd, 'Hero RPG level must raise base HP/ATK');

  const quests = api.generateBattleQuests();
  assert.strictEqual(quests.length, 3, 'generateBattleQuests must generate 3 quests');
  api.G.battleQuests = quests;
  api.G.kills = 99; api.G.armorBreaks = 99; api.G.maxComboRun = 99; api.G.wallSlamsRun = 99; api.G.perfectCount = 99; api.G.propsBrokenRun = 99;
  const bagBeforeQuest = api.saveData.bag.length;
  api.G.state = 'playing';
  api.update(0.016);
  assert.ok(api.G.battleQuests.every((q) => q.done), 'Completed battle quests must be marked done');
  assert.ok(api.saveData.bag.length >= bagBeforeQuest + 3, 'Completing 3 quests must grant 3 epic/legendary gear items');

  // 10. v2.1 3D Obstacles generation, collision & WALL SLAM!
  const obsList = api.generateStageObstacles(api.STAGES[0], 'campaign');
  assert.ok(obsList.length >= 4 && obsList.length <= 6, 'Campaign stage must generate 4-6 3D obstacles');
  const pillar = obsList.find((o) => o.solid);
  assert.ok(pillar, 'Stage must include at least one solid 3D pillar/barricade');
  const testMob = { x: pillar.x, y: pillar.y, vx: 280, hp: 1000, maxHp: 1000, stunTimer: 0, wallSlamCd: 0, kind: 'mob', dead: false };
  api.G.wallSlamsRun = 0;
  const colRes = api.resolveObstacleCollision(testMob, [pillar], true);
  assert.strictEqual(colRes.collided, true, 'Entity overlapping solid obstacle must collide');
  assert.strictEqual(colRes.wallSlam, true, 'Knocked-back enemy hitting 3D pillar must trigger WALL SLAM!');
  assert.strictEqual(testMob.hp, 750, 'WALL SLAM! must deal 25% maxHP bonus damage');
  assert.ok(testMob.stunTimer >= 1.5, 'WALL SLAM! must stun enemy for 1.5s');
  assert.strictEqual(api.G.wallSlamsRun, 1, 'WALL SLAM! must increment G.wallSlamsRun');

  // Render gear tab & canvas to verify no exceptions
  api.renderGearTab();
  api.render();

  // 11. v2.2 16 Boss Signature Mechanics
  const bossKeys = api.STAGES.filter((s) => s.boss).map((s) => s.boss);
  assert.strictEqual(bossKeys.length, 16, 'Must have 16 bosses');
  for (const bk of bossKeys) {
    assert.ok(api.BOSS_MECHANICS[bk], `Missing BOSS_MECHANICS for ${bk}`);
    assert.ok(api.BOSS_MECHANICS[bk].warnDur >= 1.2, `Boss ${bk} warnDur must be >= 1.2s`);
  }
  api.G.bossMechs = [];
  api.G.enemies = [];
  api.G.hitstop = 0;
  api.G.bossClearTimer = 0;
  api.G.slowMoTimer = 0;
  api.G.waveLocked = false;
  api.G.bossSpawned = false;
  api.G.player.state = 'idle';
  api.G.player.stateTimer = 0;
  api.G.player.downed = false;
  const mockArthas = { key: 'wow_side_boss_arthas', name: '巫妖王阿薩斯', x: 900, y: 545, atk: 120, maxHp: 5000, hp: 5000, dead: false, sigMech: api.BOSS_MECHANICS.wow_side_boss_arthas };
  const defile = api.triggerBossSignatureMechanic(mockArthas, 'defile');
  assert.ok(defile && defile.type === 'defile' && defile.state === 'warn', 'Defile must start in warn state');
  api.G.player.x = defile.x; api.G.player.y = defile.y; api.G.player.invuln = 0; api.G.qaGod = false;
  defile.state = 'active';
  const defileR0 = defile.radius;
  const pHp0 = api.G.player.hp;
  api.G.state = 'playing';
  api.update(0.5);
  assert.ok(defile.radius > defileR0, 'Defile radius must grow when player stands inside');
  assert.ok(api.G.player.hp < pHp0, 'Defile must damage player standing inside');

  // C'Thun Dark Glare clockwise rotation & dodge immunity
  api.G.bossMechs = [];
  api.G.state = 'playing';
  api.G.waveLocked = false;
  api.G.bossSpawned = false;
  api.G.player.state = 'idle';
  api.G.player.downed = false;
  const mockCthun = { key: 'wow_exp_boss_cthun', name: '古神克蘇恩', x: 900, y: 545, atk: 120, maxHp: 5000, hp: 5000, dead: false, sigMech: api.BOSS_MECHANICS.wow_exp_boss_cthun };
  const glare = api.triggerBossSignatureMechanic(mockCthun, 'dark_glare');
  assert.ok(glare && glare.type === 'dark_glare', 'Dark Glare must spawn');
  glare.state = 'active';
  const ang0 = glare.angle;
  api.G.player.x = mockCthun.x - 200; api.G.player.y = mockCthun.y; api.G.player.invuln = 1.0;
  api.update(0.2);
  assert.ok(glare.angle > ang0, 'Dark Glare laser must rotate clockwise');

  // Ragnaros Sons of Flame (3 adds marching toward core)
  api.G.bossMechs = [];
  api.G.enemies = [];
  const mockRag = { key: 'wow_side_boss_ragnaros', name: '炎魔拉格納羅斯', x: 900, y: 545, atk: 120, maxHp: 5000, hp: 5000, dead: false, sigMech: api.BOSS_MECHANICS.wow_side_boss_ragnaros };
  api.triggerBossSignatureMechanic(mockRag, 'sons_of_flame');
  assert.strictEqual(api.G.enemies.filter((e) => e.kind === 'mech_add').length, 3, 'Sons of Flame must spawn 3 adds');

  // Trigger remaining boss signature mechanics & render cleanly
  api.triggerBossSignatureMechanic(mockRag, 'deep_breath');
  api.triggerBossSignatureMechanic(mockRag, 'dual_flames');
  api.triggerBossSignatureMechanic(mockRag, 'phoenix_egg');
  api.triggerBossSignatureMechanic(mockRag, 'ice_tomb');
  api.triggerBossSignatureMechanic(mockRag, 'iron_star');
  api.render();

  // 12. v2.2 Co-op 15s bleedout / 2.5s revive / Azeroth Resonance / MVP
  api.G.bossMechs = [];
  api.G.state = 'playing';
  api.G.waveLocked = false;
  api.G.bossSpawned = false;
  api.G.aiCoopSim = true;
  api.G.player2 = { slot: 2, def: api.HEROES[1], x: api.G.player.x + 15, y: api.G.player.y, z: 0, vz: 0, facing: 1, hurtRecoverTimer: 0, stunTimer: 0, hp: 1000, maxHp: 1000, mp: 100, maxMp: 100, rage: 100, maxRage: 100, downed: false, reviveProg: 0, bleedoutTimer: 0, iceTombTimer: 0, iceTombHp: 0, cds: { wep2: 0, wep3: 0, wep4: 0 }, invuln: 0, hitFlash: 0, state: 'idle', stateTimer: 0, guardWindow: 0, dashAttackWindow: 0, comboReset: 0, legendaryTimer: 0, stridePhase: 0, gearBonuses: { atk: 0, hp: 0, crit: 0, spd: 0, critDmg: 0 }, rpgInfo: { lv: 1, atkAdd: 0, hpAdd: 0 } };
  api.G.player.hp = 0; api.G.player.downed = true; api.G.player.bleedoutTimer = 15.0; api.G.player.reviveProg = 0;
  for (let r = 0; r < 60; r++) api.update(0.05);
  assert.strictEqual(api.G.player.downed, false, 'Nearby teammate for 2.5s must revive downed player');
  assert.strictEqual(api.G.player.hp, Math.round(api.G.player.maxHp * 0.45), 'Revived player must restore 45% HP');

  // Azeroth Resonance combo ult
  api.G.enemies = [{ kind: 'mob', key: 'wow_side_mob_fel_orc', name: 'TestMob', x: api.G.player.x + 80, y: api.G.player.y, z: 0, vz: 0, vx: 0, hp: 5000, maxHp: 5000, armor: 500, maxArmor: 500, dead: false, scale: 1, state: 'idle', hitFlash: 0, stunTimer: 0, freezeTimer: 0, enteredArena: true }];
  const resBefore = api.G.resonanceCount || 0;
  api.triggerAzerothResonance(api.G.player, api.G.player2);
  assert.strictEqual(api.G.resonanceCount, resBefore + 1, 'triggerAzerothResonance must increment resonanceCount');
  assert.ok(api.G.enemies[0].armor < 500, 'Azeroth Resonance must heavily break enemy armor');

  // Co-op MVP scoreboard
  const mvpStats = {
    p1: { damage: 15000, breaks: 4, kills: 20, maxCombo: 45 },
    p2: { damage: 8000, breaks: 1, kills: 8, maxCombo: 18 }
  };
  const mvp = api.computeCoopMvp(mvpStats);
  assert.strictEqual(mvp.winner, 'p1', 'Higher contributor must win MVP');
  const mvpHtml = api.buildCoopMvpHtml('聖騎士', '死亡騎士', mvpStats);
  assert.ok(mvpHtml.includes('MVP 團本之星'), 'MVP HTML must display crown title');

  // 13. v2.2 Corridor Random Encounters (Treasure Goblin & Captive Rescue)
  api.G.enemies = [];
  const stonesBeforeGob = api.saveData.enhanceStones;
  const bagBeforeGob = api.saveData.bag.length;
  const encGob = api.triggerRandomCorridorEncounter('treasure_goblin');
  assert.ok(encGob && encGob.entity && encGob.entity.kind === 'enc_goblin', 'Must spawn enc_goblin');
  api.damageEnemy(encGob.entity, 99999, true, false, false, 0, false, null, api.G.player, false);
  assert.ok(api.saveData.enhanceStones >= stonesBeforeGob + 18, 'Killing enc_goblin must grant enhance stones');
  assert.ok(api.G.drops.some((d) => d.kind === 'gear' && (d.gear.rarity === 'epic' || d.gear.rarity === 'legendary')), 'Killing enc_goblin must drop epic/legendary gear beam');

  const encCap = api.triggerRandomCorridorEncounter('captive_rescue');
  assert.ok(encCap && encCap.cage && !encCap.cage.broken, 'Must spawn captive cage');
  api.damageCaptiveCage(999);
  assert.ok(api.G.captiveCage.broken && api.G.captiveNpc && api.G.captiveNpc.timer >= 34, 'Breaking cage must spawn 35s captive NPC');
  api.render();
  assert.ok(bagBeforeGob >= 0);


  // ================= v2.2.1 batch-1 regression tests =================
  const sandboxNavigator = sandbox.navigator || (sandbox.navigator = {});
  function resetBattleState() {
    api.G.enemies = []; api.G.bossMechs = []; api.G.hazards = []; api.G.projectiles = [];
    api.G.hitstop = 0; api.G.bossClearTimer = 0; api.G.slowMoTimer = 0;
    api.G.state = 'playing'; api.G.waveLocked = false; api.G.bossSpawned = false;
    api.G.captiveNpc = null; api.G.captiveCage = null;
    api.G.lockMinX = 0; api.G.lockMaxX = 1280;
    api.G.player.downed = false; api.G.player.hp = api.G.player.maxHp; api.G.player.invuln = 5;
    api.G.player.state = 'idle'; api.G.player.stateTimer = 0; api.G.player.iceTombTimer = 0; api.G.player.iceTombHp = 0;
    api.G.player.x = 600; api.G.player.y = 545;
  }
  resetBattleState();
  api.G.aiCoopSim = false;
  api.G.player2 = null;

  // 14. #2 WALL SLAM must not chain-stun: stunned / cooling-down enemies cannot be slammed again
  {
    const pil = { id: 't', kind: 'pillar', solid: true, x: 700, y: 545, w: 74, d: 44, h: 138, hitFlash: 0 };
    const mob = { x: 700, y: 545, vx: 300, hp: 1000, maxHp: 1000, stunTimer: 0, wallSlamCd: 0, kind: 'mob', dead: false };
    assert.strictEqual(api.resolveObstacleCollision(mob, [pil], true).wallSlam, true, 'first WALL SLAM must trigger');
    const hpAfterFirst = mob.hp;
    assert.ok(mob.wallSlamCd >= mob.stunTimer, 'wallSlamCd must be >= stun duration');
    mob.x = 700; mob.y = 545; mob.vx = 300;
    assert.strictEqual(api.resolveObstacleCollision(mob, [pil], true).wallSlam, false, 'stunned enemy must not be slammed again');
    mob.stunTimer = 0; mob.x = 700; mob.y = 545; mob.vx = 300;
    assert.strictEqual(api.resolveObstacleCollision(mob, [pil], true).wallSlam, false, 'cooldown must block repeat slam even after stun ends');
    assert.strictEqual(mob.hp, hpAfterFirst, 'no extra slam damage during cooldown');
  }

  // 15. #21 second-pass push-out between two adjacent pillars
  {
    const pA = { solid: true, x: 500, y: 545, w: 74, d: 44, h: 138, hitFlash: 0 };
    const pB = { solid: true, x: 580, y: 545, w: 74, d: 44, h: 138, hitFlash: 0 };
    const ent = { x: 540, y: 545, vx: 0 };
    api.resolveObstacleCollision(ent, [pA, pB], false);
    const prevObs = api.G.obstacles; api.G.obstacles = [pA, pB];
    assert.strictEqual(api.isPointInSolidObstacle(ent.x, ent.y, 24, 15), false, 'entity squeezed between two pillars must end outside both');
    api.G.obstacles = prevObs;
  }

  // 16. #3 / #13 phoenix egg + sons of flame avoid pillars and respect collisions
  {
    resetBattleState();
    const pillarEgg = { id: 'e', kind: 'pillar', solid: true, x: 730, y: 545, w: 74, d: 44, h: 138, hitFlash: 0 };
    api.G.obstacles = [pillarEgg];
    const bossM = { key: 'wow_side_boss_ragnaros', name: '炎魔', x: 900, y: 545, atk: 120, maxHp: 5000, hp: 5000, dead: false, sigMech: api.BOSS_MECHANICS.wow_side_boss_ragnaros };
    api.triggerBossSignatureMechanic(bossM, 'phoenix_egg');
    const egg = api.G.enemies.find((e) => e.kind === 'mech_egg');
    assert.ok(egg, 'phoenix egg must spawn');
    assert.strictEqual(api.isPointInSolidObstacle(egg.x, egg.y, 60, 36), false, 'phoenix egg must not spawn inside a pillar');
    assert.strictEqual(egg.noKnockback, true, 'phoenix egg must be knockback-immune');
    const eggX0 = egg.x;
    api.damageEnemy(egg, 5, false, false, true, 0, false, 'physical', api.G.player, false);
    assert.ok(Math.abs((egg.vx || 0)) < 1, 'phoenix egg must not receive knockback velocity');
    assert.strictEqual(egg.x, eggX0);

    api.G.enemies = []; api.G.bossMechs = [];
    // pillars on every spawn point row + one between adds and core
    api.G.obstacles = [
      { id: 'a', kind: 'pillar', solid: true, x: 280, y: 463, w: 74, d: 44, h: 138, hitFlash: 0 },
      { id: 'b', kind: 'pillar', solid: true, x: 1000, y: 545, w: 74, d: 44, h: 138, hitFlash: 0 },
      { id: 'c', kind: 'pillar', solid: true, x: 820, y: 545, w: 74, d: 44, h: 138, hitFlash: 0 }
    ];
    api.triggerBossSignatureMechanic(bossM, 'sons_of_flame');
    const adds = api.G.enemies.filter((e) => e.kind === 'mech_add');
    assert.strictEqual(adds.length, 3, 'Sons of Flame must still spawn 3 adds');
    adds.forEach((a) => assert.strictEqual(api.isPointInSolidObstacle(a.x, a.y, 26, 16), false, 'flame add must not spawn inside a pillar'));
    const core = api.G.bossMechs.find((m) => m.type === 'flame_core');
    assert.strictEqual(api.isPointInSolidObstacle(core.x, core.y, 0, 0), false, 'flame core must not sit inside a pillar');
    api.G.player.invuln = 99;
    for (let i = 0; i < 100 && adds.some((a) => api.G.enemies.includes(a)); i++) {
      api.update(0.05);
      adds.forEach((a) => {
        if (!api.G.enemies.includes(a)) return;
        assert.strictEqual(api.isPointInSolidObstacle(a.x, a.y, 0, 0), false, 'flame add must never walk through a solid pillar');
        assert.ok(a.y >= 408 && a.y <= 682 && a.x >= api.G.lockMinX && a.x <= api.G.lockMaxX, 'flame add must stay inside arena lane (Z axis)');
      });
    }
    api.G.enemies = []; api.G.bossMechs = [];
    api.G.obstacles = [];
  }

  // 17. #4 / #5 salvage safety & full-bag handling
  {
    const bagBackup = api.saveData.bag.slice();
    const stonesBackup = api.saveData.enhanceStones;
    const mk = (rarity, enh) => { const g = api.generateGearItem({ rarity, stageId: 3 }); g.enhance = enh || 0; return g; };
    api.saveData.bag = [mk('common', 0), mk('rare', 4), mk('epic', 0), mk('uncommon', 0)];
    const lowRes = api.salvageLowRarityGear();
    assert.strictEqual(lowRes.count, 2, 'one-key salvage must only take un-enhanced blue/green/white gear');
    assert.ok(api.saveData.bag.some((it) => it.rarity === 'rare' && it.enhance === 4), 'enhanced +4 rare must be protected from one-key salvage');
    assert.ok(api.saveData.bag.some((it) => it.rarity === 'epic'), 'epic must be kept');
    const uiSrc2 = fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8');
    assert.ok(/confirm\(`♻️ 確定要分解/.test(uiSrc2), 'one-key salvage must ask for confirm()');

    // full bag: new low-rarity drop is salvaged instead of evicting bag items
    api.saveData.bag = []; for (let i = 0; i < api.BAG_MAX_SIZE; i++) api.saveData.bag.push(mk(i === 0 ? 'common' : 'epic', 0));
    let st0 = api.saveData.enhanceStones;
    const newCommon = mk('common', 0);
    assert.strictEqual(api.addGearToBag(newCommon), null, 'full bag + new low-rarity drop must salvage the new drop');
    assert.strictEqual(api.saveData.bag.length, api.BAG_MAX_SIZE);
    assert.ok(!api.saveData.bag.some((it) => it.uid === newCommon.uid), 'new low-rarity drop must not enter full bag');
    assert.ok(api.saveData.enhanceStones > st0, 'salvaged new drop must grant stones');
    // full bag: new epic evicts weakest un-enhanced low item
    const newEpic = mk('epic', 0);
    assert.strictEqual(api.addGearToBag(newEpic).uid, newEpic.uid, 'full bag + new epic must make room by salvaging weakest low-rarity item');
    assert.strictEqual(api.saveData.bag.length, api.BAG_MAX_SIZE);
    assert.ok(!api.saveData.bag.some((it) => it.rarity === 'common'), 'weakest low-rarity bag item must be the one salvaged');
    // full bag of epics only: new epic converted to stones with notice
    st0 = api.saveData.enhanceStones;
    assert.strictEqual(api.addGearToBag(mk('epic', 0)), null, 'full bag without salvageable items must convert new drop to stones');
    assert.ok(api.saveData.enhanceStones > st0);
    api.saveData.bag = bagBackup; api.saveData.enhanceStones = stonesBackup;
  }

  // 18. #6 save migration v1 -> v2 (saveVersion + Number.isFinite normalization)
  {
    const snap = JSON.parse(JSON.stringify(api.saveData));
    const legacy = {
      honor: 'abc', bestCombo: null, cleared: [1, 'x', 3], stars: { 1: '2', 2: 'NaN', 3: 99 },
      talents: { t_atk: '3', t_hp: null }, mastery: { hero_paladin: 'oops', hero_dk: 120 },
      enhanceStones: null,
      bag: [
        { uid: 'old1', rarity: 'rare', enhance: '3', slot: 'weapon', stats: { atk: '12', hp: null } },
        { uid: 'old2', rarity: 'epic', enhance: 99, stats: null },
        { uid: 'bad', rarity: 'mythic' }
      ],
      equipped: { weapon: { uid: 'eqw', rarity: 'epic', slot: 'weapon', enhance: 'x', stats: { atk: 20 } } },
      heroRpg: { hero_paladin: { lv: 'a', exp: NaN } }
    };
    sandbox.localStorage.setItem(api.STORAGE_KEY, JSON.stringify(legacy));
    api.loadSave();
    const sd = api.saveData;
    assert.strictEqual(sd.saveVersion, api.SAVE_VERSION, 'loadSave must stamp latest saveVersion');
    assert.strictEqual(JSON.parse(sandbox.localStorage.getItem(api.STORAGE_KEY)).saveVersion, api.SAVE_VERSION, 'migrated save must be written back with saveVersion');
    const allNums = [];
    (function walk(o) { if (o && typeof o === 'object') Object.values(o).forEach(walk); else if (typeof o === 'number') allNums.push(o); })(sd);
    assert.ok(allNums.every((n) => Number.isFinite(n)), 'migrated save must contain no NaN/Infinity numbers');
    assert.strictEqual(sd.honor, 0); assert.strictEqual(sd.enhanceStones, snap.enhanceStones);
    assert.strictEqual(sd.bag.length, 2, 'invalid-rarity gear must be dropped');
    assert.strictEqual(sd.bag[0].enhance, 3, 'string enhance must be coerced to number');
    assert.strictEqual(sd.bag[0].stats.atk, 12); assert.strictEqual(sd.bag[0].stats.hp, 0);
    assert.strictEqual(sd.bag[1].enhance, 10, 'enhance must clamp to +10');
    assert.strictEqual(sd.equipped.weapon.enhance, 0);
    assert.strictEqual(sd.heroRpg.hero_paladin.lv, 1);
    assert.strictEqual(sd.stars[3], 3);
    api.getGearEffectiveStats(sd.bag[0]); api.computeEquippedBonuses();
    Object.keys(snap).forEach((k) => { api.saveData[k] = snap[k]; });
    sandbox.localStorage.setItem(api.STORAGE_KEY, JSON.stringify(snap));
  }

  // 19. #11 revive interruption: leave range / ice tomb / dodge reset the revive bar; #17 frozen rescuer cannot revive
  {
    resetBattleState();
    api.G.aiCoopSim = false;
    const mkP2 = () => ({ slot: 2, def: api.HEROES[1], x: 615, y: 545, z: 0, vz: 0, facing: 1, hurtRecoverTimer: 0, stunTimer: 0, hp: 1000, maxHp: 1000, mp: 100, maxMp: 100, rage: 0, maxRage: 100, downed: false, reviveProg: 0, bleedoutTimer: 0, iceTombTimer: 0, iceTombHp: 0, cds: { wep2: 0, wep3: 0, wep4: 0 }, invuln: 99, hitFlash: 0, state: 'idle', stateTimer: 0, guardWindow: 0, dashAttackWindow: 0, comboReset: 0, legendaryTimer: 0, stridePhase: 0, gearBonuses: { atk: 0, hp: 0, crit: 0, spd: 0, critDmg: 0 }, rpgInfo: { lv: 1, atkAdd: 0, hpAdd: 0 } });
    api.G.player2 = mkP2();
    api.G.player.hp = 0; api.G.player.downed = true; api.G.player.bleedoutTimer = 15; api.G.player.reviveProg = 0;
    for (let i = 0; i < 20; i++) api.update(0.05);
    assert.ok(api.G.player.reviveProg > 0.8, 'revive bar must progress while rescuer stands nearby');
    api.G.player2.iceTombTimer = 3; api.G.player2.iceTombHp = 3;
    const bleed0 = api.G.player.bleedoutTimer;
    api.update(0.05);
    assert.strictEqual(api.G.player.reviveProg, 0, 'frozen rescuer must reset the revive bar');
    assert.ok(api.G.player.bleedoutTimer < bleed0, 'bleedout must keep ticking while revive is interrupted');
    assert.strictEqual(api.G.player.downed, true);
    api.G.player2.iceTombTimer = 0; api.G.player2.iceTombHp = 0;
    for (let i = 0; i < 20; i++) api.update(0.05);
    assert.ok(api.G.player.reviveProg > 0.8);
    api.G.player2.x += 500; // leave range
    api.update(0.05);
    assert.strictEqual(api.G.player.reviveProg, 0, 'leaving range must reset the revive bar');
    api.G.player2.x = 615;
    for (let i = 0; i < 10; i++) api.update(0.05);
    api.G.player2.hurtRecoverTimer = 0.4; // rescuer just got hit (hit-stun / knock-back window)
    api.update(0.05);
    assert.strictEqual(api.G.player.reviveProg, 0, 'rescuer being hit must reset the revive bar');
    api.G.player2.hurtRecoverTimer = 0;
    // Actual dodge interruption path (no NaN coords)
    for (let i = 0; i < 12; i++) api.update(0.05);
    assert.ok(api.G.player.reviveProg > 0.4, 'revive bar must progress before dodge');
    api.triggerHeroAction(api.G.player2, 'dodge');
    assert.strictEqual(api.G.player2.state, 'dodge', 'rescuer must enter dodge state');
    api.update(0.05);
    assert.ok(Number.isFinite(api.G.player2.x) && Number.isFinite(api.G.player2.y), 'rescuer coords must stay finite during dodge');
    assert.strictEqual(api.G.player.reviveProg, 0, 'rescuer dodging must reset the revive bar');
    api.G.player2.state = 'idle'; api.G.player2.stateTimer = 0; api.G.player2.invuln = 0;
    api.G.player2.x = 615; api.G.player2.y = 545;
    for (let i = 0; i < 60; i++) api.update(0.05);
    assert.strictEqual(api.G.player.downed, false, 'uninterrupted 2.5s must still revive');
  }

  // 20. #12 AI ice-tomb break interval 0.25s
  {
    resetBattleState();
    const ai = api.G.player2;
    ai.iceTombTimer = 4; ai.iceTombHp = 3; ai._aiIceCd = 0;
    api.updateAiCoopBuddy(ai, 0.016);
    for (let i = 0; i < 5; i++) api.updateAiCoopBuddy(ai, 0.016);
    assert.strictEqual(ai.iceTombHp, 2, 'AI must break only 1 ice layer within the first 0.1s');
    for (let i = 0; i < 20; i++) api.updateAiCoopBuddy(ai, 0.016);
    assert.ok(ai.iceTombHp <= 1 && ai.iceTombHp >= 0, 'AI keeps breaking ice at 0.25s intervals');
    ai.iceTombTimer = 0;
  }

  // 21. #16 boss death clears iceTombTimer; #18 finishRun is idempotent
  {
    resetBattleState();
    api.jumpDirectToBoss();
    const bossD = api.G.enemies.find((e) => e.kind === 'boss' && !e.dead);
    api.G.player.iceTombTimer = 3; api.G.player.iceTombHp = 3;
    for (let i = 0; i < 40 && !bossD.dead; i++) { bossD.phaseInvuln = 0; api.damageEnemy(bossD, 99999999, true, false, false, 0, false, 'physical', api.G.player, false); }
    assert.ok(bossD.dead, 'boss must die');
    assert.strictEqual(api.G.player.iceTombTimer, 0, 'boss death must clear player iceTombTimer');
    assert.strictEqual(api.G.bossMechs.length, 0, 'boss death must clear bossMechs');

    api.G.state = 'result';
    const honorBefore = api.saveData.honor;
    api.G.earnedHonor = 777;
    api.finishRun(false);
    assert.strictEqual(api.saveData.honor, honorBefore, 'finishRun must be a no-op when already in result state');
    assert.strictEqual(api.G.earnedHonor, 777);
    api.G.earnedHonor = 0;
  }

  // 22. #15 client pause is forwarded to host; host handles pause_req
  {
    api.G.state = 'playing';
    const savedNet = { role: api.NET.role, connected: api.NET.connected, send: api.NET.send };
    const sent = [];
    api.NET.role = 'client'; api.NET.connected = true; api.NET.send = (o) => sent.push(o);
    api.togglePause();
    assert.strictEqual(api.G.state, 'playing', 'client must not pause locally');
    assert.ok(sent.some((m) => m.type === 'pause_req'), 'client must send pause_req to host');
    api.NET.role = 'host'; api.NET.connected = true;
    api.NET.handleHostReceive({ type: 'pause_req' });
    assert.strictEqual(api.G.state, 'paused', 'host must pause on pause_req');
    assert.ok(sent.some((m) => m.type === 'pause' && m.paused === true), 'host must broadcast pause to client');
    api.NET.handleHostReceive({ type: 'pause_req' });
    assert.strictEqual(api.G.state, 'playing', 'host must resume on second pause_req');
    api.NET.role = savedNet.role; api.NET.connected = savedNet.connected; api.NET.send = savedNet.send;
    api.G.state = 'playing';
  }

  // 23. #20 pendingRealKey replay after unlock, #22 offline PeerJS hint
  {
    api.audio.pendingRealKey = 'lobby_1';
    api.audio.currentRealKey = 'lobby_1';
    api.audio.unlock();
    assert.strictEqual(api.audio.pendingRealKey, null, 'unlock must consume pendingRealKey');
    assert.strictEqual(api.audio.currentRealKey, 'lobby_1', 'unlock must replay the pending track');
    const navBackup = Object.getOwnPropertyDescriptor(sandboxNavigator, 'onLine');
    Object.defineProperty(sandboxNavigator, 'onLine', { value: false, configurable: true });
    api.NET.hostRoom();
    assert.ok(mockDoc.getElementById('coopStatusText').textContent.includes('離線'), 'offline host-room attempt must show an offline hint');
    if (navBackup) Object.defineProperty(sandboxNavigator, 'onLine', navBackup); else delete sandboxNavigator.onLine;
  }

  // 24. v2.2.1 red lines re-check
  assert.strictEqual((readText('js/engine.js').match(/shadowBlur/g) || []).length, 0);
  assert.ok(readText('js/config.js').includes('366 / 384'), 'baseline ratio 366/384 must remain');
  assert.ok(readText('js/ui.js').includes('btnRogueConfirm'), 'roguelike confirm button must remain');


  // ================= v2.2.2 batch-2 regression tests =================

  // 25. #7 host snapshot includes bm, ob, ice-tomb, revive, egg timer & mech hint; client renders cleanly
  {
    resetBattleState();
    api.G.obstacles = api.generateStageObstacles(api.STAGES[0], 'campaign');
    const mockBoss = { key: 'wow_side_boss_ragnaros', name: '炎魔', x: 900, y: 545, atk: 120, maxHp: 5000, hp: 5000, dead: false, sigMech: api.BOSS_MECHANICS.wow_side_boss_ragnaros };
    api.triggerBossSignatureMechanic(mockBoss, 'defile');
    api.triggerBossSignatureMechanic(mockBoss, 'dark_glare');
    api.triggerBossSignatureMechanic(mockBoss, 'deep_breath');
    api.triggerBossSignatureMechanic(mockBoss, 'dual_flames');
    api.triggerBossSignatureMechanic(mockBoss, 'ice_tomb');
    api.triggerBossSignatureMechanic(mockBoss, 'iron_star');
    api.triggerBossSignatureMechanic(mockBoss, 'sons_of_flame');
    api.triggerBossSignatureMechanic(mockBoss, 'phoenix_egg');
    api.G.activeMechHint = '⚠️ 測試機制預警';
    api.G.activeMechHintTimer = 3.0;
    api.G.player.downed = true; api.G.player.reviveProg = 1.25; api.G.player.bleedoutTimer = 11.4;
    api.G.player2 = { slot: 2, def: api.HEROES[1], x: 640, y: 545, z: 0, vz: 0, facing: -1, hurtRecoverTimer: 0, stunTimer: 0, hp: 1000, maxHp: 1000, mp: 100, maxMp: 100, rage: 50, maxRage: 100, downed: false, reviveProg: 0, bleedoutTimer: 0, iceTombTimer: 2.5, iceTombHp: 2, cds: { wep2: 0, wep3: 0, wep4: 0 }, invuln: 0, hitFlash: 0, state: 'idle', stateTimer: 0, guardWindow: 0, dashAttackWindow: 0, comboReset: 0, legendaryTimer: 0, stridePhase: 0, gearBonuses: { atk: 0, hp: 0, crit: 0, spd: 0, critDmg: 0 }, rpgInfo: { lv: 1, atkAdd: 0, hpAdd: 0 } };
    const snap = api.buildHostSnapshot();
    assert.ok(Array.isArray(snap.ob) && snap.ob.length >= 4, 'snapshot must include 3D obstacles (ob)');
    assert.ok(Array.isArray(snap.bm) && snap.bm.length === 7, 'snapshot must include all 7 bossMech types (bm)');
    assert.strictEqual(snap.mh, '⚠️ 測試機制預警', 'snapshot must carry active mech hint (mh)');
    assert.strictEqual(snap.p1.dn, true);
    assert.strictEqual(snap.p1.rp, 1.25, 'snapshot must carry revive progress');
    assert.strictEqual(snap.p1.bt, 12, 'snapshot must carry bleedout timer');
    assert.strictEqual(snap.p2.it, 2.5, 'snapshot must carry ice tomb timer');
    assert.strictEqual(snap.p2.ih, 2, 'snapshot must carry ice tomb hp');
    const eggSnap = snap.en.find((e) => e.kd === 'mech_egg');
    assert.ok(eggSnap && typeof eggSnap.et === 'number' && eggSnap.et > 0, 'snapshot must carry phoenix egg countdown');
    // Render as client
    const savedNet = { role: api.NET.role, connected: api.NET.connected, remoteSnapshot: api.NET.remoteSnapshot };
    api.NET.role = 'client'; api.NET.connected = true; api.NET.remoteSnapshot = snap;
    api.render();
    api.updateClientHudDom(snap);
    const bmb = mockDoc.getElementById('bossMechBadge');
    if (bmb) assert.strictEqual(bmb.textContent, '⚠️ 測試機制預警', 'client HUD must sync bossMechBadge');
    api.NET.role = savedNet.role; api.NET.connected = savedNet.connected; api.NET.remoteSnapshot = savedNet.remoteSnapshot;
    api.G.obstacles = [];
  }

  // 26. #8 client receives resonance, renders banner/flash, and decrements timers to 0
  {
    resetBattleState();
    const savedNet = { role: api.NET.role, connected: api.NET.connected, remoteSnapshot: api.NET.remoteSnapshot, send: api.NET.send };
    api.NET.role = 'client'; api.NET.connected = true; api.NET.send = () => {};
    api.NET.remoteSnapshot = api.buildHostSnapshot();
    api.G.flashAlpha = 0; api.G.resonanceTimer = 0; api.G.resonanceBanner = '';
    api.NET.handleClientReceive({ type: 'resonance', p1Name: '聖騎士', p2Name: '索爾' });
    assert.ok(api.G.resonanceTimer > 2.0, 'client must start resonanceTimer on resonance packet');
    assert.ok(api.G.flashAlpha > 0.4, 'client must start flashAlpha on resonance packet');
    api.render();
    for (let i = 0; i < 60; i++) api.update(0.05);
    assert.strictEqual(api.G.flashAlpha, 0, 'client flashAlpha must decay to 0');
    assert.strictEqual(api.G.resonanceTimer, 0, 'client resonanceTimer must decay to 0');
    assert.strictEqual(api.G.resonanceBanner, '', 'client resonanceBanner must clear when timer ends');
    api.NET.role = savedNet.role; api.NET.connected = savedNet.connected; api.NET.remoteSnapshot = savedNet.remoteSnapshot; api.NET.send = savedNet.send;
  }

  // 27. #9 disconnect recovery: Host -> AI takeover (no wipe on AI bleedout); Client -> return to lobby
  {
    resetBattleState();
    const savedNet = { role: api.NET.role, connected: api.NET.connected, remoteSnapshot: api.NET.remoteSnapshot, send: api.NET.send };
    api.G.aiCoopSim = false;
    api.G.p2AiTakeover = false;
    api.G.player2 = { slot: 2, def: api.HEROES[1], x: 300, y: 545, z: 0, vz: 0, facing: 1, hurtRecoverTimer: 0, stunTimer: 0, hp: 1000, maxHp: 1000, mp: 100, maxMp: 100, rage: 0, maxRage: 100, downed: false, reviveProg: 0, bleedoutTimer: 0, iceTombTimer: 0, iceTombHp: 0, cds: { wep2: 0, wep3: 0, wep4: 0 }, invuln: 0, hitFlash: 0, state: 'idle', stateTimer: 0, guardWindow: 0, dashAttackWindow: 0, comboReset: 0, legendaryTimer: 0, stridePhase: 0, gearBonuses: { atk: 0, hp: 0, crit: 0, spd: 0, critDmg: 0 }, rpgInfo: { lv: 1, atkAdd: 0, hpAdd: 0 } };
    api.NET.role = 'host'; api.NET.connected = true; api.NET.send = () => {};
    api.NET._handleConnectionLost(true, '⚠️ 隊友已斷開連線');
    assert.strictEqual(api.NET.connected, false);
    assert.strictEqual(api.G.p2AiTakeover, true, 'host disconnect must hand P2 over to AI');
    assert.strictEqual(api.G.state, 'playing', 'host must stay in battle after P2 disconnects');
    // If taken-over P2 bleeds out while P1 is alive, P2 leaves instead of wiping the run
    api.G.player.downed = false; api.G.player.x = 900;
    api.G.player2.downed = true; api.G.player2.bleedoutTimer = 0.01; api.G.player2.reviveProg = 0;
    api.update(0.05);
    assert.strictEqual(api.G.state, 'playing', 'disconnected AI P2 bleedout must not wipe a living P1');
    assert.strictEqual(api.G.player2, null, 'disconnected AI P2 must be safely removed on bleedout');
    assert.strictEqual(api.G.p2AiTakeover, false);

    // Client disconnect returns safely to lobby
    api.G.state = 'playing';
    api.NET.role = 'client'; api.NET.connected = true; api.NET.remoteSnapshot = { camX: 0 };
    api.NET._handleConnectionLost(false, '⚠️ 隊友已斷開連線');
    assert.strictEqual(api.NET.connected, false);
    assert.strictEqual(api.NET.role, 'solo', 'client disconnect must reset role to solo');
    assert.strictEqual(api.NET.remoteSnapshot, null, 'client disconnect must clear remoteSnapshot');
    assert.strictEqual(api.G.state, 'lobby', 'client disconnect in battle must return to lobby');
    assert.strictEqual(mockDoc.getElementById('lobbyScreen').classList.contains('active'), true, 'lobby screen must be active after client disconnect');
    api.NET.role = savedNet.role; api.NET.connected = savedNet.connected; api.NET.remoteSnapshot = savedNet.remoteSnapshot; api.NET.send = savedNet.send;
  }

  // 28. #10 AI hazard avoidance vectors & dodge trigger
  {
    resetBattleState();
    const mkAi = (x, y) => ({ slot: 2, def: api.HEROES[1], x, y, z: 0, vz: 0, facing: 1, hurtRecoverTimer: 0, stunTimer: 0, hp: 1000, maxHp: 1000, mp: 100, maxMp: 100, rage: 0, maxRage: 100, downed: false, reviveProg: 0, bleedoutTimer: 0, iceTombTimer: 0, iceTombHp: 0, cds: { wep2: 0, wep3: 0, wep4: 0 }, invuln: 0, hitFlash: 0, state: 'idle', stateTimer: 0, guardWindow: 0, dashAttackWindow: 0, comboReset: 0, legendaryTimer: 0, stridePhase: 0, gearBonuses: { atk: 0, hp: 0, crit: 0, spd: 0, critDmg: 0 }, rpgInfo: { lv: 1, atkAdd: 0, hpAdd: 0 } });

    // (a) ground hazard red circle near warning expiry -> move away + dodge
    const ai1 = mkAi(520, 545);
    api.G.hazards = [{ x: 500, y: 545, radius: 90, timer: 0.2, maxTimer: 1.5, dmg: 100 }];
    const mvHz = api.updateAiCoopBuddy(ai1, 0.016);
    assert.ok(mvHz.ix > 0.5, 'AI must move away from hazard circle');
    assert.strictEqual(ai1.state, 'dodge', 'AI must dodge right before hazard detonates');

    // (b) defile pool -> steer outward
    resetBattleState();
    const ai2 = mkAi(500, 545);
    api.G.bossMechs = [{ type: 'defile', state: 'active', x: 540, y: 545, radius: 100, warnTimer: 0 }];
    const avDefile = api.computeAiHazardAvoidance(ai2);
    assert.ok(avDefile.active && avDefile.ix < -0.5, 'AI must steer away from defile pool');

    // (c) dark_glare laser -> perpendicular avoidance & dodge when active and close
    resetBattleState();
    const ai3 = mkAi(600, 545);
    api.G.bossMechs = [{ type: 'dark_glare', state: 'active', x: 900, y: 505, angle: Math.PI, length: 600, width: 32, warnTimer: 0 }];
    const avLaser = api.computeAiHazardAvoidance(ai3);
    assert.ok(avLaser.active && avLaser.wantDodge, 'AI must evade and dodge active dark_glare beam');

    // (d) deep_breath -> run toward green safe zone
    resetBattleState();
    const ai4 = mkAi(200, 545);
    api.G.bossMechs = [{ type: 'deep_breath', state: 'warn', safeX: 900, safeY: 545, safeR: 90, warnTimer: 0.4 }];
    const avSafe = api.computeAiHazardAvoidance(ai4);
    assert.ok(avSafe.active && avSafe.ix > 0.8 && avSafe.wantDodge, 'AI must sprint & dodge toward deep_breath safe zone');

    // (e) incoming enemy projectile -> sidestep + dodge
    resetBattleState();
    const ai5 = mkAi(500, 545);
    api.G.projectiles = [{ from: 'enemy', x: 420, y: 545, vx: 500, vy: 0, dmg: 80, life: 1.0 }];
    const avProj = api.computeAiHazardAvoidance(ai5);
    assert.ok(avProj.active && Math.abs(avProj.iy) > 0.5 && avProj.wantDodge, 'AI must sidestep and dodge incoming projectile');
  }

  // ================= v2.3 regression tests =================

  // 29. QR Code pure-JS matrix encoding (V2-V6) & Canvas rendering with quiet zone + zoom toggle
  {
    const payloads = [
      'https://a.io/?room=1234',
      'https://deathknight12344-collab.github.io/wow-azeroth-warriors/?room=4829',
      'https://deathknight12344-collab.github.io/wow-azeroth-warriors/?room=4829&openExternalBrowser=1',
      'https://deathknight12344-collab.github.io/wow-azeroth-warriors/?room=9999&openExternalBrowser=1&pad=0123456789abcdef012345678'
    ];
    for (const url of payloads) {
      const qr = api.encodeQrMatrix(url);
      assert.ok(qr.version >= 2 && qr.version <= 6, `QR version must be in 2..6 for len=${url.length}`);
      assert.strictEqual(qr.modules.length, qr.size, 'QR matrix must have size rows');
      assert.ok(qr.modules.every((row) => Array.isArray(row) && row.length === qr.size && row.every((c) => typeof c === 'boolean')), 'QR matrix must be a square 2D boolean matrix');
      // Verify top-left finder outer border is dark and inner 3x3 center is dark
      assert.strictEqual(qr.modules[0][0], true);
      assert.strictEqual(qr.modules[0][6], true);
      assert.strictEqual(qr.modules[6][0], true);
      assert.strictEqual(qr.modules[3][3], true);
      // Verify dark module at (size - 8, 8)
      assert.strictEqual(qr.modules[qr.size - 8][8], true);
    }

    const calls = [];
    const spyCanvas = {
      width: 220,
      height: 220,
      getContext() {
        return {
          fillStyle: '',
          fillRect(x, y, w, h) {
            calls.push({ fill: this.fillStyle, x, y, w, h });
          }
        };
      }
    };
    const drawRes = api.renderRoomQrToCanvas(spyCanvas, payloads[1]);
    assert.ok(drawRes && drawRes.quiet === 4, 'renderRoomQrToCanvas must use 4-module quiet zone');
    assert.strictEqual(calls[0].fill, '#ffffff', 'First draw must paint white background');
    assert.strictEqual(calls[0].x, 0);
    assert.strictEqual(calls[0].y, 0);
    assert.strictEqual(calls[0].w, drawRes.width);
    const darkRects = calls.slice(1);
    const expectedDark = drawRes.modules.reduce((acc, row) => acc + row.filter(Boolean).length, 0);
    assert.strictEqual(darkRects.length, expectedDark, 'Must paint one black rect per dark QR module');
    assert.ok(darkRects.every((r) => r.fill === '#000000' && r.x >= 4 * drawRes.scale && r.y >= 4 * drawRes.scale), 'All dark modules must stay inside 4-module quiet zone');

    // Verify QR zoom toggle wiring on #roomQrCanvas
    const qrWrap = mockDoc.getElementById('hostQrWrap');
    const qrCanvasEl = mockDoc.getElementById('roomQrCanvas');
    assert.ok(qrWrap && qrCanvasEl, 'hostQrWrap and roomQrCanvas must exist');
    assert.strictEqual(qrWrap.classList.contains('expanded'), false);
    qrCanvasEl.click();
    assert.strictEqual(qrWrap.classList.contains('expanded'), true, 'Clicking roomQrCanvas must expand QR container');
    qrCanvasEl.click();
    assert.strictEqual(qrWrap.classList.contains('expanded'), false, 'Clicking roomQrCanvas again must restore QR container');

    // Verify ICE_SERVERS and 10s timeout constant
    assert.ok(Array.isArray(api.ICE_SERVERS) && api.ICE_SERVERS.length >= 6, 'ICE_SERVERS must list STUN servers');
    assert.strictEqual(api.PEER_CONNECT_TIMEOUT_MS, 10000, 'PeerJS timeout must be 10 seconds');
  }

  // 30. Native Web Share invite fallback (no navigator.share) + share success/cancel + timeout hint text
  {
    const netSrc = readText('js/net.js');
    assert.ok(netSrc.includes('跨網 NAT 連線較慢，建議改連同一 Wi-Fi，或改用下方『零伺服器直連碼』'), 'net.js must include 10s NAT timeout diagnostic message');

    const origShare = sandboxNavigator.share;
    const origClipboard = sandboxNavigator.clipboard;
    let copied = '';
    sandboxNavigator.clipboard = { writeText: (t) => { copied = String(t); return Promise.resolve(); } };
    delete sandboxNavigator.share;
    api.NET.roomCode = '4829';

    const fbRes = await api.shareRoomInvite('4829');
    assert.strictEqual(fbRes.ok, true);
    assert.strictEqual(fbRes.method, 'clipboard', 'Must fall back to clipboard when navigator.share is unavailable');
    assert.ok(copied.includes('?room=4829'), 'Fallback clipboard must copy room invite URL');
    assert.strictEqual(mockDoc.getElementById('toastMsg').textContent, '已複製邀請網址，可直接貼到 LINE！');

    // navigator.share success path
    let sharedPayload = null;
    sandboxNavigator.share = async (data) => { sharedPayload = data; };
    const shRes = await api.shareRoomInvite('4829');
    assert.strictEqual(shRes.ok, true);
    assert.strictEqual(shRes.method, 'share');
    assert.strictEqual(sharedPayload.title, '魔獸經典團本：艾澤拉斯無雙');
    assert.ok(sharedPayload.text.includes('4829'));

    // navigator.share AbortError (user cancelled) must not throw
    sandboxNavigator.share = async () => { const err = new Error('cancelled'); err.name = 'AbortError'; throw err; };
    const cancelRes = await api.shareRoomInvite('4829');
    assert.strictEqual(cancelRes.ok, false);
    assert.strictEqual(cancelRes.method, 'cancelled');

    if (origShare === undefined) delete sandboxNavigator.share; else sandboxNavigator.share = origShare;
    sandboxNavigator.clipboard = origClipboard;
  }

  // 31. RPG Gear Lock protection (single salvage, one-key salvage, full-bag auto-salvage, save/legacy compatibility)
  {
    const bagBackup = api.saveData.bag.slice();
    const eqBackup = Object.assign({}, api.saveData.equipped);
    const stonesBackup = api.saveData.enhanceStones;

    const lockedCommon = api.generateGearItem({ stageId: 1, rarity: 'common', slot: 'weapon' });
    const unlockedCommon = api.generateGearItem({ stageId: 1, rarity: 'common', slot: 'helm' });
    assert.strictEqual(lockedCommon.locked, false, 'New gear must default to locked: false');
    api.saveData.bag = [lockedCommon, unlockedCommon];

    const t1 = api.toggleGearLock(lockedCommon.uid);
    assert.strictEqual(t1.ok, true);
    assert.strictEqual(t1.locked, true, 'toggleGearLock must lock gear');

    // Single salvage must reject locked gear
    const singleBlocked = api.salvageSingleGear(lockedCommon.uid);
    assert.strictEqual(singleBlocked.ok, false, 'salvageSingleGear must refuse locked gear');
    assert.ok(api.saveData.bag.some((it) => it.uid === lockedCommon.uid), 'Locked gear must remain in bag after single salvage attempt');

    // One-key salvage must skip locked gear and salvage unlocked low-rarity gear
    const batchRes = api.salvageLowRarityGear();
    assert.strictEqual(batchRes.count, 1, 'salvageLowRarityGear must salvage only unlocked low-rarity item');
    assert.ok(api.saveData.bag.some((it) => it.uid === lockedCommon.uid), 'Locked gear must survive one-key salvage');

    // Full-bag auto-salvage must skip locked low-rarity item
    api.saveData.bag = [];
    const weakLocked = api.generateGearItem({ stageId: 1, rarity: 'common', slot: 'weapon' });
    weakLocked.locked = true;
    api.saveData.bag.push(weakLocked);
    const weakUnlocked = api.generateGearItem({ stageId: 2, rarity: 'uncommon', slot: 'boots' });
    api.saveData.bag.push(weakUnlocked);
    while (api.saveData.bag.length < api.BAG_MAX_SIZE) {
      api.saveData.bag.push(api.generateGearItem({ stageId: 5, rarity: 'epic', slot: 'armor' }));
    }
    const incomingEpic = api.generateGearItem({ stageId: 6, rarity: 'epic', slot: 'helm' });
    const added = api.addGearToBag(incomingEpic);
    assert.strictEqual(added.uid, incomingEpic.uid);
    assert.ok(api.saveData.bag.some((it) => it.uid === weakLocked.uid), 'Locked weak gear must be skipped by full-bag auto-salvage');
    assert.ok(!api.saveData.bag.some((it) => it.uid === weakUnlocked.uid), 'Unlocked low-rarity gear should be evicted instead');

    // Legacy normalization compatibility
    const oldItem = api.normalizeGearItem({ uid: 'leg_1', rarity: 'rare', slot: 'weapon', stats: { atk: 10 } });
    assert.strictEqual(oldItem.locked, false, 'Legacy item without locked field must normalize to locked: false');
    const savedLocked = api.normalizeGearItem({ uid: 'leg_2', rarity: 'rare', slot: 'weapon', locked: true, stats: { atk: 10, armorPen: 5 } });
    assert.strictEqual(savedLocked.locked, true, 'Locked flag must persist through normalizeGearItem');
    assert.strictEqual(savedLocked.stats.armorPen, 5, 'armorPen must persist through normalizeGearItem');

    api.saveData.bag = bagBackup;
    api.saveData.equipped = eqBackup;
    api.saveData.enhanceStones = stonesBackup;
  }

  // 32. Gear Stat Comparison (empty slot vs equipped slot) & renderGearTab sanity
  {
    const eqBackup = Object.assign({}, api.saveData.equipped);
    const bagBackup = api.saveData.bag.slice();

    const baseWeapon = {
      uid: 'cmp_base', name: '基礎長劍', slot: 'weapon', rarity: 'rare', enhance: 0, locked: false, ilvl: 10,
      stats: { atk: 20, hp: 100, crit: 0.05, spd: 0, critDmg: 0.1, armorPen: 8 }
    };
    const newWeapon = {
      uid: 'cmp_new', name: '新式巨劍', slot: 'weapon', rarity: 'epic', enhance: 0, locked: true, ilvl: 15,
      stats: { atk: 32, hp: 60, crit: 0.05, spd: 10, critDmg: 0.1, armorPen: 12 }
    };

    // Empty slot: all non-zero stats must be positive (+N ▲)
    const emptyCmp = api.compareGearStats(newWeapon, null);
    assert.strictEqual(emptyCmp.isEmptySlot, true);
    assert.ok(emptyCmp.entries.length > 0 && emptyCmp.entries.every((e) => e.dir === 'up' && e.text.includes('+') && e.text.includes('▲')), 'Empty slot diff must mark all stats green +N ▲');

    // Equipped slot: mixed positive/negative, equal stats omitted
    const eqCmp = api.compareGearStats(newWeapon, baseWeapon);
    assert.strictEqual(eqCmp.isEmptySlot, false);
    assert.strictEqual(eqCmp.atk, 12);
    assert.strictEqual(eqCmp.hp, -40);
    assert.strictEqual(eqCmp.armorPen, 4);
    assert.strictEqual(eqCmp.spd, 10);
    assert.ok(eqCmp.entries.some((e) => e.key === 'atk' && e.dir === 'up' && e.text === 'ATK +12 ▲'));
    assert.ok(eqCmp.entries.some((e) => e.key === 'hp' && e.dir === 'down' && e.text === 'HP -40 ▼'));
    assert.ok(eqCmp.entries.some((e) => e.key === 'armorPen' && e.dir === 'up' && e.text === '破甲 +4 ▲'));
    assert.ok(!eqCmp.entries.some((e) => e.key === 'crit'), 'Equal stats must be omitted from diff entries');

    api.saveData.equipped.weapon = baseWeapon;
    api.saveData.bag = [newWeapon];
    api.renderGearTab();

    api.saveData.equipped = eqBackup;
    api.saveData.bag = bagBackup;
  }

  // ================= v2.4 regression tests =================

  // 33. Save Transfer Code (UTF-8 Base64 w/ Chinese gear name & title) + bad-code rejection
  {
    const snap = JSON.parse(JSON.stringify(api.saveData));
    api.saveData.honor = 1234;
    api.saveData.bestCombo = 128;
    api.saveData.bag = [{
      uid: 'cn_item_1', name: '審判・灰燼巨劍', slot: 'weapon', rarity: 'legendary',
      setId: 'judgement', ilvl: 95, enhance: 5, locked: true,
      stats: { atk: 120, hp: 50, crit: 0.12, spd: 8, critDmg: 0.25, armorPen: 15 }
    }];
    api.saveData.unlockedTitles = ['title_novice', 'title_combo100'];
    api.saveData.equippedTitle = 'title_combo100';

    const code = api.exportSaveTransferCode();
    assert.ok(code.startsWith('WOW24:'), 'Transfer code must start with WOW24: prefix');
    assert.ok(code.length > 40, 'Transfer code must be non-trivial length');

    // Mutate live save, then import exported code back
    api.saveData.honor = 0;
    api.saveData.bag = [];
    api.saveData.equippedTitle = '';
    const impOk = api.importSaveTransferCode(code);
    assert.strictEqual(impOk.ok, true, 'Valid transfer code must import successfully');
    assert.strictEqual(api.saveData.honor, 1234);
    assert.strictEqual(api.saveData.bag[0].name, '審判・灰燼巨劍', 'Chinese gear name must survive UTF-8 Base64 round-trip');
    assert.strictEqual(api.saveData.bag[0].locked, true);
    assert.strictEqual(api.saveData.equippedTitle, 'title_combo100');
    assert.strictEqual(api.getEquippedTitleDef().name, '百連無雙');

    // Bad codes must be rejected WITHOUT overwriting existing saveData
    const badInputs = [
      '',
      'short',
      'WRONG:abcd:AAAA',
      'WOW24:zz:AAAA',
      code.slice(0, -2) + 'XX',
      'WOW24:0000:not-valid-base64!!!'
    ];
    for (const bad of badInputs) {
      const res = api.importSaveTransferCode(bad);
      assert.strictEqual(res.ok, false, `Bad transfer code must fail: ${bad.slice(0, 20)}`);
      assert.ok(typeof res.error === 'string' && res.error.length > 0, 'Rejection must return error message');
    }
    assert.strictEqual(api.saveData.honor, 1234, 'Rejected import must NOT overwrite current honor');
    assert.strictEqual(api.saveData.bag.length, 1, 'Rejected import must NOT overwrite current bag');

    Object.keys(snap).forEach((k) => { api.saveData[k] = snap[k]; });
    sandbox.localStorage.setItem(api.STORAGE_KEY, JSON.stringify(snap));
  }

  // 34. Blacksmith Reforge (preserve enhance/locked/slot/setId/rarity, cancel vs apply) + Bag filter/sort
  {
    const snap = JSON.parse(JSON.stringify(api.saveData));
    api.saveData.enhanceStones = 100;
    api.saveData.honor = 1000;
    const eqWep = {
      uid: 'rf_eq_1', name: '血吼・戰斧', slot: 'weapon', rarity: 'epic', setId: 'gorehowl',
      ilvl: 50, enhance: 7, locked: true,
      stats: { atk: 40, hp: 0, crit: 0.04, spd: 0, critDmg: 0.1, armorPen: 0 }
    };
    const bagHelm = {
      uid: 'rf_bag_1', name: '聖光・頭盔', slot: 'helm', rarity: 'legendary', setId: 'judgement',
      ilvl: 60, enhance: 3, locked: true,
      stats: { atk: 12, hp: 200, crit: 0, spd: 0, critDmg: 0, armorPen: 0 }
    };
    const bagLow = api.generateGearItem({ stageId: 1, rarity: 'rare', slot: 'boots' });
    api.saveData.equipped.weapon = eqWep;
    api.saveData.bag = [bagHelm, bagLow];

    // Cancel reforge must leave original item untouched
    const origEqStats = JSON.stringify(eqWep.stats);
    const p1 = api.rollReforgePreview(eqWep);
    assert.strictEqual(p1.ok, true, 'rollReforgePreview must succeed on equipped item');
    assert.strictEqual(p1.preview.enhance, 7, 'Preview must keep enhance level');
    assert.strictEqual(p1.preview.locked, true, 'Preview must keep locked flag');
    assert.strictEqual(JSON.stringify(eqWep.stats), origEqStats, 'Rolling preview must not mutate original item before confirm');
    const c1 = api.applyReforge(eqWep.uid, false);
    assert.strictEqual(c1.ok, true);
    assert.strictEqual(c1.applied, false);
    assert.strictEqual(JSON.stringify(eqWep.stats), origEqStats, 'Canceling reforge must keep original stats');

    // Accept reforge on bag item must update stats while preserving enhance/locked/slot/setId/rarity
    const origBagStats = JSON.stringify(bagHelm.stats);
    const p2 = api.rollReforgePreview(bagHelm.uid);
    assert.strictEqual(p2.ok, true, 'rollReforgePreview must succeed on bag item');
    const a2 = api.applyReforge(bagHelm.uid, true);
    assert.strictEqual(a2.ok, true);
    assert.strictEqual(a2.applied, true);
    assert.strictEqual(bagHelm.enhance, 3, 'Applied reforge must keep enhance');
    assert.strictEqual(bagHelm.locked, true, 'Applied reforge must keep locked');
    assert.strictEqual(bagHelm.slot, 'helm', 'Applied reforge must keep slot');
    assert.strictEqual(bagHelm.setId, 'judgement', 'Applied reforge must keep setId');
    assert.strictEqual(bagHelm.rarity, 'legendary', 'Applied reforge must keep rarity');
    assert.notStrictEqual(JSON.stringify(bagHelm.stats), origBagStats, 'Applied reforge must update stats');

    // Bag filter & sort
    const legOnly = api.getFilteredSortedBag(api.saveData.bag, 'legendary', 'power');
    assert.strictEqual(legOnly.length, 1);
    assert.strictEqual(legOnly[0].rarity, 'legendary');
    const lowOnly = api.getFilteredSortedBag(api.saveData.bag, 'low', 'power');
    assert.strictEqual(lowOnly.length, 1);
    assert.strictEqual(lowOnly[0].rarity, 'rare');
    const bySlot = api.getFilteredSortedBag(api.saveData.bag, 'all', 'slot');
    assert.strictEqual(bySlot[0].slot, 'helm', 'Slot sort must order helm before boots');
    const byRarity = api.getFilteredSortedBag(api.saveData.bag, 'all', 'rarity');
    assert.strictEqual(byRarity[0].rarity, 'legendary', 'Rarity sort must order legendary first');

    api.renderGearTab();
    Object.keys(snap).forEach((k) => { api.saveData[k] = snap[k]; });
    sandbox.localStorage.setItem(api.STORAGE_KEY, JSON.stringify(snap));
  }

  // 35. 16 Boss Codex completeness, bossStats tracking, 8 Honor Titles unlock/equip & render
  {
    const snap = JSON.parse(JSON.stringify(api.saveData));
    assert.strictEqual(api.BOSS_CODEX.length, 16, 'BOSS_CODEX must contain all 16 bosses');
    assert.ok(api.BOSS_CODEX.every((b) => b.bossKey && b.mechName && b.counterTip), 'Every boss codex entry must have bossKey, mechName, counterTip');
    assert.strictEqual(api.HONOR_TITLES.length, 8, 'HONOR_TITLES must define 8 titles');

    api.saveData.bossStats = {};
    api.saveData.unlockedTitles = ['title_novice'];
    api.saveData.equippedTitle = '';
    api.recordBossKill('wow_side_boss_arthas', 42.5);
    assert.strictEqual(api.saveData.bossStats.wow_side_boss_arthas.kills, 1);
    assert.strictEqual(api.saveData.bossStats.wow_side_boss_arthas.bestSec, 42.5);
    assert.ok(api.saveData.unlockedTitles.includes('title_lichking'), 'Defeating Arthas must unlock 冰封王座征服者');
    api.recordBossKill('wow_side_boss_arthas', 31.2);
    assert.strictEqual(api.saveData.bossStats.wow_side_boss_arthas.kills, 2);
    assert.strictEqual(api.saveData.bossStats.wow_side_boss_arthas.bestSec, 31.2, 'bestSec must keep faster clear time');
    api.recordBossKill('wow_side_boss_arthas', 55.0);
    assert.strictEqual(api.saveData.bossStats.wow_side_boss_arthas.bestSec, 31.2, 'Slower kill must not overwrite bestSec');

    const eqRes = api.equipTitle('title_lichking');
    assert.strictEqual(eqRes.ok, true);
    assert.strictEqual(api.getEquippedTitleDef().id, 'title_lichking');
    const badEq = api.equipTitle('title_mythic');
    assert.strictEqual(badEq.ok, false, 'Locked title must not equip');

    api.renderCodexTab();
    api.G.state = 'playing';
    api.render();
    assert.strictEqual(api.equipTitle('').equippedTitle, '', 'Unequipping title must clear equippedTitle');

    Object.keys(snap).forEach((k) => { api.saveData[k] = snap[k]; });
    sandbox.localStorage.setItem(api.STORAGE_KEY, JSON.stringify(snap));
  }

  // 36. Local Hitstop / Shake decay to 0, excluded from network snapshot, settings toggle & touch CSS vars
  {
    resetBattleState();
    api.updateUserSettings({ impactFeedback: true, touchScale: 115, touchOpacity: 60 });
    assert.strictEqual(mockDoc.documentElement.style.getPropertyValue('--touch-scale'), '1.15', 'Touch scale slider must set --touch-scale CSS var');
    assert.strictEqual(mockDoc.documentElement.style.getPropertyValue('--touch-opacity'), '0.60', 'Touch opacity slider must set --touch-opacity CSS var');
    const storedSet = JSON.parse(sandbox.localStorage.getItem(api.SETTINGS_KEY));
    assert.strictEqual(storedSet.touchScale, 115);
    assert.strictEqual(storedSet.touchOpacity, 60);

    // Trigger via WALL SLAM!
    const pil = { id: 'hs_p', kind: 'pillar', solid: true, x: 700, y: 545, w: 74, d: 44, h: 138, hitFlash: 0 };
    const mob = { x: 700, y: 545, vx: 300, hp: 1000, maxHp: 1000, stunTimer: 0, wallSlamCd: 0, kind: 'mob', dead: false };
    assert.strictEqual(api.resolveObstacleCollision(mob, [pil], true).wallSlam, true);
    assert.ok(api.G.visualHitstop >= 0.030 && api.G.visualHitstop <= 0.055, 'visualHitstop must be clamped in 30..55ms');
    assert.ok(api.G.shakeAmp > 0, 'WALL SLAM must trigger camera shake');

    // Network snapshot must NOT include visualHitstop or shakeAmp
    const snapNet = api.buildHostSnapshot();
    assert.strictEqual('visualHitstop' in snapNet, false, 'Snapshot must not include visualHitstop');
    assert.strictEqual('shakeAmp' in snapNet, false, 'Snapshot must not include shakeAmp');

    // Decay cleanly to exact 0
    for (let i = 0; i < 30; i++) api.update(0.05);
    assert.strictEqual(api.G.visualHitstop, 0, 'visualHitstop must decay to 0');
    assert.strictEqual(api.G.shakeAmp, 0, 'shakeAmp must decay to 0');
    assert.strictEqual(api.G.shakeX, 0);
    assert.strictEqual(api.G.shakeY, 0);

    // Disabled setting must suppress hitstop & shake
    api.updateUserSettings({ impactFeedback: false });
    assert.strictEqual(api.triggerImpactFeedback(50, 9), false);
    assert.strictEqual(api.G.visualHitstop, 0);
    assert.strictEqual(api.G.shakeAmp, 0);

    api.updateUserSettings({ impactFeedback: true, touchScale: 100, touchOpacity: 85 });
  }

  // ================= v2.4.1 regression tests =================

  // 37. P1-1: Full bag blocks unequip + normalizeSaveObject preserves locked/enhanced/high-rarity items
  {
    const snap = JSON.parse(JSON.stringify(api.saveData));
    api.saveData.bag = Array.from({ length: api.BAG_MAX_SIZE }, (_, i) => ({
      uid: `full_${i}`, name: `普通裝備${i}`, slot: 'boots', rarity: 'common',
      setId: null, ilvl: 10, enhance: 0, locked: false,
      stats: { atk: 1, hp: 5, crit: 0, spd: 1, critDmg: 0, armorPen: 0 }
    }));
    const legWep = {
      uid: 'keep_leg_wep', name: '守護者之刃', slot: 'weapon', rarity: 'legendary',
      setId: 'judgement', ilvl: 80, enhance: 5, locked: true,
      stats: { atk: 90, hp: 0, crit: 0.08, spd: 0, critDmg: 0.2, armorPen: 10 }
    };
    api.saveData.equipped.weapon = legWep;
    assert.strictEqual(api.unequipGearSlot('weapon'), false, 'Unequipping into a full bag must be blocked');
    assert.strictEqual(api.saveData.equipped.weapon.uid, 'keep_leg_wep', 'Equipped item must stay equipped when blocked');
    assert.strictEqual(api.saveData.bag.length, api.BAG_MAX_SIZE, 'Bag length must remain at BAG_MAX_SIZE');

    const overflowBag = Array.from({ length: 62 }, (_, i) => ({
      uid: `ov_common_${i}`, name: `一般裝${i}`, slot: 'boots', rarity: 'common',
      setId: null, ilvl: 5, enhance: 0, locked: false,
      stats: { atk: 1, hp: 1, crit: 0, spd: 0, critDmg: 0, armorPen: 0 }
    }));
    overflowBag.push(
      {
        uid: 'ov_locked_tail', name: '鎖定普通裝', slot: 'helm', rarity: 'common',
        setId: null, ilvl: 5, enhance: 0, locked: true,
        stats: { atk: 1, hp: 1, crit: 0, spd: 0, critDmg: 0, armorPen: 0 }
      },
      {
        uid: 'ov_enh_tail', name: '強化優良裝', slot: 'gloves', rarity: 'uncommon',
        setId: null, ilvl: 10, enhance: 3, locked: false,
        stats: { atk: 5, hp: 5, crit: 0, spd: 0, critDmg: 0, armorPen: 0 }
      },
      {
        uid: 'ov_leg_tail', name: '傳說尾裝', slot: 'weapon', rarity: 'legendary',
        setId: null, ilvl: 60, enhance: 0, locked: false,
        stats: { atk: 50, hp: 0, crit: 0.05, spd: 0, critDmg: 0.1, armorPen: 0 }
      }
    );
    const norm = api.normalizeSaveObject({ bag: overflowBag }, snap);
    assert.strictEqual(norm.bag.length, api.BAG_MAX_SIZE, 'Normalized bag must be capped at BAG_MAX_SIZE');
    const keptUids = new Set(norm.bag.map((it) => it.uid));
    assert.ok(keptUids.has('ov_locked_tail'), 'Truncation must preserve locked item');
    assert.ok(keptUids.has('ov_enh_tail'), 'Truncation must preserve enhanced item');
    assert.ok(keptUids.has('ov_leg_tail'), 'Truncation must preserve legendary item');

    Object.keys(snap).forEach((k) => { api.saveData[k] = snap[k]; });
    sandbox.localStorage.setItem(api.STORAGE_KEY, JSON.stringify(snap));
  }

  // 38. P1-2: XSS sanitization on transfer import + HTML escaping in UI
  {
    const snap = JSON.parse(JSON.stringify(api.saveData));
    assert.strictEqual(
      api.escapeHtml('<script>"\'&'),
      '&lt;script&gt;&quot;&#39;&amp;',
      'escapeHtml must escape <, >, ", \', and &'
    );
    const payloadObj = {
      saveVersion: api.SAVE_VERSION,
      honor: 500,
      bag: [{
        uid: 'xss_1', name: '<img src=x onerror=alert(1)>測試劍', slot: 'weapon', rarity: 'epic',
        setId: null, ilvl: 40, enhance: 0, locked: false,
        stats: { atk: 30, hp: 0, crit: 0.02, spd: 0, critDmg: 0, armorPen: 0 }
      }],
      equipped: {
        weapon: {
          uid: 'xss_eq_1', name: '<svg onload=alert(1)>神兵', slot: 'weapon', rarity: 'legendary',
          setId: null, ilvl: 60, enhance: 0, locked: false,
          stats: { atk: 60, hp: 0, crit: 0.05, spd: 0, critDmg: 0, armorPen: 0 }
        },
        helm: null, armor: null, gloves: null, boots: null, trinket: null
      }
    };
    const jsonStr = JSON.stringify(payloadObj);
    let hash = 0x811c9dc5;
    for (let i = 0; i < jsonStr.length; i++) {
      hash ^= jsonStr.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    const chk = ((hash >>> 0) & 0xffff).toString(16).padStart(4, '0');
    const bytes = encodeURIComponent(jsonStr).replace(/%([0-9A-F]{2})/g, (_, p1) => String.fromCharCode(parseInt(p1, 16)));
    const code = `${api.TRANSFER_CODE_PREFIX}${chk}:${btoa(bytes)}`;
    const imp = api.importSaveTransferCode(code);
    assert.strictEqual(imp.ok, true, 'Forged checksum test payload should import through sanitizer');
    assert.ok(!api.saveData.bag[0].name.includes('<') && !api.saveData.bag[0].name.includes('>'), 'Bag item name must strip angle brackets');
    assert.ok(!api.saveData.equipped.weapon.name.includes('<') && !api.saveData.equipped.weapon.name.includes('>'), 'Equipped item name must strip angle brackets');
    api.renderGearTab();
    const bagHtml = mockDoc.getElementById('gearBagGrid').innerHTML || '';
    const leftHtml = mockDoc.getElementById('paperdollLeft').innerHTML || '';
    assert.ok(!bagHtml.includes('<img') && !bagHtml.includes('onerror='), 'gearBagGrid HTML must not contain injected img/onerror');
    assert.ok(!leftHtml.includes('<svg') && !leftHtml.includes('onload='), 'paperdollLeft HTML must not contain injected svg/onload');

    Object.keys(snap).forEach((k) => { api.saveData[k] = snap[k]; });
    sandbox.localStorage.setItem(api.STORAGE_KEY, JSON.stringify(snap));
  }

  // 39. P1-3: armorPen accumulation, power score, and real armorDmg effect
  {
    const snap = JSON.parse(JSON.stringify(api.saveData));
    const baseItem = {
      uid: 'ap_0', name: '基礎劍', slot: 'weapon', rarity: 'rare',
      setId: null, ilvl: 30, enhance: 0, locked: false,
      stats: { atk: 20, hp: 0, crit: 0, spd: 0, critDmg: 0, armorPen: 0 }
    };
    const penItem = {
      uid: 'ap_20', name: '破甲劍', slot: 'weapon', rarity: 'rare',
      setId: null, ilvl: 30, enhance: 0, locked: false,
      stats: { atk: 20, hp: 0, crit: 0, spd: 0, critDmg: 0, armorPen: 20 }
    };
    assert.ok(api.getGearPowerScore(penItem) > api.getGearPowerScore(baseItem), 'armorPen must increase gear power score');
    api.saveData.equipped.weapon = penItem;
    const bonuses = api.computeEquippedBonuses();
    assert.strictEqual(bonuses.armorPen, 20, 'computeEquippedBonuses must accumulate armorPen');

    const mkTarget = () => ({
      id: 't_ap', kind: 'elite', name: 'Test Armored', key: 'wow_side_mob_fel_orc',
      x: 500, y: 500, z: 0, vx: 0, vz: 0, hp: 5000, maxHp: 5000,
      armor: 500, maxArmor: 500, dead: false, hitFlash: 0, stunTimer: 0, weakTimer: 0
    });
    const prevStageGear = api.G.activeStageGear;
    const prevArmorMul = api.G.buffs.armorDmgMul;
    api.G.activeStageGear = [];
    api.G.buffs.armorDmgMul = 1;
    const e0 = mkTarget();
    const e25 = mkTarget();
    const p0 = Object.assign({}, api.G.player, { gearBonuses: { armorPen: 0 } });
    const p25 = Object.assign({}, api.G.player, { gearBonuses: { armorPen: 25 } });
    api.damageEnemy(e0, 10, false, false, false, 40, false, null, p0, false);
    api.damageEnemy(e25, 10, false, false, false, 40, false, null, p25, false);
    assert.ok(e25.armor < e0.armor, `armorPen:25 must strip more armor (${e25.armor}) than armorPen:0 (${e0.armor})`);
    api.G.activeStageGear = prevStageGear;
    api.G.buffs.armorDmgMul = prevArmorMul;

    Object.keys(snap).forEach((k) => { api.saveData[k] = snap[k]; });
    sandbox.localStorage.setItem(api.STORAGE_KEY, JSON.stringify(snap));
  }

  // 40. P2 checks: proto-pollution, upper caps, duplicate reforge guard, QR error fallback, localhost invite URL, shake reset
  {
    const snap = JSON.parse(JSON.stringify(api.saveData));
    const normEvil = api.normalizeSaveObject({
      difficulty: '__proto__',
      honor: 1e300,
      enhanceStones: 1e300,
      bossStats: { constructor: { kills: 5, bestSec: 1 } },
      heroRpg: { __proto__: { lv: 5, exp: 1 } }
    }, { difficulty: 'normal' });
    assert.strictEqual(normEvil.difficulty, 'normal', 'difficulty must reject __proto__');
    assert.strictEqual(Object.prototype.hasOwnProperty.call(normEvil.bossStats, 'constructor'), false, 'bossStats must reject constructor');
    assert.strictEqual(Object.getPrototypeOf(normEvil.heroRpg), Object.getPrototypeOf(normEvil), 'heroRpg prototype must remain Object.prototype');
    assert.ok(normEvil.honor <= 99999999 && normEvil.enhanceStones <= 9999999, 'honor/enhanceStones must be clamped to upper caps');

    // Duplicate reforge guard
    api.saveData.enhanceStones = 100;
    api.saveData.honor = 1000;
    const rfItem = {
      uid: 'rf_dup_1', name: '重鑄測試刀', slot: 'weapon', rarity: 'rare',
      setId: null, ilvl: 20, enhance: 0, locked: false,
      stats: { atk: 15, hp: 0, crit: 0, spd: 0, critDmg: 0, armorPen: 0 }
    };
    api.saveData.bag = [rfItem];
    assert.strictEqual(api.rollReforgePreview(rfItem.uid).ok, true);
    const stonesAfterFirst = api.saveData.enhanceStones;
    const dupRes = api.rollReforgePreview(rfItem.uid);
    assert.strictEqual(dupRes.ok, false, 'Second rollReforgePreview while preview pending must be rejected');
    assert.strictEqual(api.saveData.enhanceStones, stonesAfterFirst, 'Rejected duplicate reforge must not charge stones');
    api.applyReforge(rfItem.uid, false);

    // QR failure fallback
    const clearedCalls = [];
    const badCanvas = {
      width: 220, height: 220,
      getContext: () => ({
        fillStyle: '', font: '', textAlign: '',
        clearRect: (...a) => clearedCalls.push(a),
        fillRect: () => {},
        fillText: () => {}
      })
    };
    const qrFail = api.renderRoomQrToCanvas(badCanvas, 'x'.repeat(160));
    assert.strictEqual(qrFail, null, 'renderRoomQrToCanvas must return null on oversized payload');
    assert.ok(clearedCalls.length >= 1, 'renderRoomQrToCanvas must clear canvas on failure');

    // Localhost invite URL fallback
    const origLoc = { origin: sandbox.location.origin, pathname: sandbox.location.pathname };
    sandbox.location.origin = 'http://localhost:8080';
    sandbox.location.pathname = '/index.html';
    const localInvite = api.buildRoomInviteUrl('4829');
    assert.ok(localInvite.startsWith('https://deathknight12344-collab.github.io/wow-azeroth-warriors/'), 'localhost must fall back to DEFAULT_GH_PAGES_URL');
    sandbox.location.origin = origLoc.origin;
    sandbox.location.pathname = origLoc.pathname;

    // Shake reset via resetImpactFeedback and togglePause
    api.G.state = 'playing';
    api.G.shakeAmp = 8; api.G.shakeX = 5; api.G.shakeY = -4; api.G.visualHitstop = 0.04; api.G.hitstop = 0.04;
    api.resetImpactFeedback();
    assert.strictEqual(api.G.shakeAmp, 0);
    assert.strictEqual(api.G.shakeX, 0);
    assert.strictEqual(api.G.shakeY, 0);
    assert.strictEqual(api.G.hitstop, 0);
    api.G.shakeAmp = 7; api.G.shakeX = 3; api.G.shakeY = 2;
    api.togglePause();
    assert.strictEqual(api.G.state, 'paused');
    assert.strictEqual(api.G.shakeAmp, 0, 'togglePause must clear shakeAmp');
    assert.strictEqual(api.G.shakeX, 0, 'togglePause must clear shakeX');
    assert.strictEqual(api.G.shakeY, 0, 'togglePause must clear shakeY');
    api.G.state = 'lobby';

    Object.keys(snap).forEach((k) => { api.saveData[k] = snap[k]; });
    sandbox.localStorage.setItem(api.STORAGE_KEY, JSON.stringify(snap));
  }

  // 41. v2.4.2 regression: paperdoll real-flow DOM rendering/actions & background pack retry + 20-stage draw
  {
    const snap = JSON.parse(JSON.stringify(api.saveData));
    api.saveData.enhanceStones = 100;
    api.saveData.honor = 1000;
    const eqWeapon = {
      uid: 'pd_eq_w', name: '灰燼使者 <聖光>', slot: 'weapon', rarity: 'legendary',
      setId: 'set_judgement', ilvl: 60, enhance: 1, locked: false,
      stats: { atk: 45, hp: 50, crit: 0.05, spd: 5, critDmg: 0.15, armorPen: 12 }
    };
    const bagWeapon = {
      uid: 'pd_bag_w', name: '霜之哀傷 & 試煉', slot: 'weapon', rarity: 'epic',
      setId: 'set_frozen', ilvl: 55, enhance: 0, locked: false,
      stats: { atk: 38, hp: 40, crit: 0.04, spd: 0, critDmg: 0.12, armorPen: 8 }
    };
    api.saveData.equipped = { weapon: eqWeapon, helm: null, armor: null, gloves: null, boots: null, trinket: null };
    api.saveData.bag = [bagWeapon];
    api.renderGearTab();

    const pdLeft = sandbox.document.getElementById('paperdollLeft');
    const pdRight = sandbox.document.getElementById('paperdollRight');
    const pdCenter = sandbox.document.getElementById('paperdollCenter');
    const bagGrid = sandbox.document.getElementById('gearBagGrid');
    assert.strictEqual(pdLeft.children.length + pdRight.children.length, 6, 'Paperdoll must render all 6 gear slot cards');
    assert.ok(pdCenter.innerHTML.includes('<img '), 'Paperdoll center must render hero portrait <img>');
    assert.strictEqual(bagGrid.children.length, 1, 'Bag grid must render bag item card');
    assert.ok(!pdLeft.children[0].innerHTML.includes('&lt;div'), 'Slot card HTML tags must not be over-escaped');
    assert.ok(!pdLeft.children[0].innerHTML.includes('&lt;span'), 'Slot card span tags must not be over-escaped');
    assert.ok(pdLeft.children[0].innerHTML.includes('&lt;聖光&gt;'), 'User-controlled gear name angle brackets must be escaped');
    assert.ok(!bagGrid.children[0].innerHTML.includes('&lt;div'), 'Bag card HTML tags must not be over-escaped');
    assert.ok(bagGrid.children[0].innerHTML.includes('&amp;'), 'Bag card gear name ampersand must be escaped');

    // Lock, equip/swap, unequip, enhance, and reforge preview flows
    assert.strictEqual(api.toggleGearLock(eqWeapon.uid).locked, true);
    assert.strictEqual(api.toggleGearLock(eqWeapon.uid).locked, false);
    assert.strictEqual(api.equipGearItem(bagWeapon.uid), true);
    assert.strictEqual(api.saveData.equipped.weapon.uid, bagWeapon.uid, 'Equipping bag weapon must swap into weapon slot');
    assert.strictEqual(api.unequipGearSlot('weapon'), true);
    assert.strictEqual(api.saveData.equipped.weapon, null, 'Unequipping weapon slot must clear slot');
    assert.strictEqual(api.equipGearItem(eqWeapon.uid), true);
    assert.strictEqual(api.enhanceGearItem(eqWeapon.uid).ok, true, 'Enhance must succeed with sufficient resources');
    const rfRes = api.rollReforgePreview(eqWeapon.uid);
    assert.strictEqual(rfRes.ok, true, 'Reforge preview must succeed');
    api.renderGearTab();
    const inspEl = sandbox.document.getElementById('gearInspector');
    assert.ok(inspEl && !inspEl.innerHTML.includes('&lt;div'), 'Inspector HTML must not be over-escaped');
    api.applyReforge(eqWeapon.uid, false);

    // Background pack failure retry & no false tier1aDone/tier1bDone locking
    const origFetch = sandbox.fetch;
    const origTier1aDone = api.ASSETS_LOADER.tier1aDone;
    const origTier1bDone = api.ASSETS_LOADER.tier1bDone;
    const origLoaded = Object.assign({}, api.ASSETS_LOADER.loadedPacks);
    const origAssets = Object.assign({}, sandbox.window.GAME_ASSETS);

    const t1aFiles = api.ASSET_TIERS.tier1a.map(p => p.file);
    const t1bFiles = api.ASSET_TIERS.tier1b.map(p => p.file);
    t1aFiles.concat(t1bFiles).forEach(f => { delete api.ASSETS_LOADER.loadedPacks[f]; });
    api.ASSETS_LOADER.tier1aDone = false;
    api.ASSETS_LOADER.tier1bDone = false;
    api.ASSETS_LOADER._tier1aPromise = null;
    api.ASSETS_LOADER._tier1bPromise = null;
    api.STAGES.forEach(st => { delete sandbox.window.GAME_ASSETS[st.bg]; });

    // First attempt: simulate HTTP 500 & unexpected text/html response (keep event loop alive for retry backoff)
    sandbox.fetch = async (url) => {
      if (String(url).includes('pack_wow_raids_stages_hd.json')) {
        return { ok: true, status: 200, headers: { get: () => 'text/html; charset=utf-8' }, json: async () => ({}) };
      }
      return { ok: false, status: 500, headers: { get: () => 'text/plain' }, json: async () => ({}) };
    };
    const _retryKeepAlive = setTimeout(() => {}, 2000);
    let r1aFail, r1bFail;
    try {
      r1aFail = await api.ASSETS_LOADER.loadTier1A();
      r1bFail = await api.ASSETS_LOADER.loadTier1B(false);
    } finally {
      clearTimeout(_retryKeepAlive);
    }
    assert.strictEqual(r1aFail, false, 'loadTier1A must return false when pack fetch fails or returns HTML');
    assert.strictEqual(r1bFail, false, 'loadTier1B must return false when pack fetch fails');
    assert.strictEqual(api.ASSETS_LOADER.tier1aDone, false, 'tier1aDone must remain false after failed load');
    assert.strictEqual(api.ASSETS_LOADER.tier1bDone, false, 'tier1bDone must remain false after failed load');

    // Second attempt: simulate valid #43 and #45 packs containing all 20 stage backgrounds
    const allStageBgMap = {};
    api.STAGES.forEach(st => {
      allStageBgMap[st.bg] = { data_uri: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=' };
    });
    sandbox.fetch = async () => ({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json; charset=utf-8' },
      json: async () => ({ assets: allStageBgMap })
    });
    const r1aOk = await api.ASSETS_LOADER.loadTier1A();
    const r1bOk = await api.ASSETS_LOADER.loadTier1B(false);
    assert.strictEqual(r1aOk, true, 'loadTier1A must succeed on retry');
    assert.strictEqual(r1bOk, true, 'loadTier1B must succeed on retry');
    assert.strictEqual(api.ASSETS_LOADER.tier1aDone, true);
    assert.strictEqual(api.ASSETS_LOADER.tier1bDone, true);

    api.STAGES.forEach((st, idx) => {
      assert.ok(sandbox.window.GAME_ASSETS[st.bg], `Stage ${st.id} bg key ${st.bg} must be registered`);
      api.G.stageIdx = idx;
      api.G.camX = 0;
      api.G.state = 'playing';
      assert.doesNotThrow(() => api.render(), `render() must not throw for stage ${st.id} (${st.bg})`);
    });
    api.G.state = 'lobby';

    // Restore loader/fetch/save state
    sandbox.fetch = origFetch;
    api.ASSETS_LOADER.tier1aDone = origTier1aDone;
    api.ASSETS_LOADER.tier1bDone = origTier1bDone;
    api.ASSETS_LOADER.loadedPacks = origLoaded;
    sandbox.window.GAME_ASSETS = origAssets;
    Object.keys(snap).forEach((k) => { api.saveData[k] = snap[k]; });
    sandbox.localStorage.setItem(api.STORAGE_KEY, JSON.stringify(snap));
  }

  // 42. v2.4.3 regression: Stage 2 missing bg recovery in render(), Tier 1B preload chaining & portrait HUD CSS
  {
    const uiSrc = readText('js/ui.js');
    assert.ok(uiSrc.includes('ASSETS_LOADER.loadTier1B(false)'), 'bootApp() must chain silent loadTier1B(false) after loadTier1A()');

    const cssSrc = readText('css/style.css');
    const portraitIdx = cssSrc.indexOf('@media (orientation: portrait)');
    assert.ok(portraitIdx !== -1, 'css/style.css must define @media (orientation: portrait)');
    const portraitBlock = cssSrc.slice(portraitIdx, portraitIdx + 1000);
    assert.ok(portraitBlock.includes('#battleHud #statusPills'), 'Portrait CSS must style #battleHud #statusPills');
    assert.ok(portraitBlock.includes('position: relative'), 'Portrait CSS must place #battleHud #statusPills in relative flow');
    assert.ok(portraitBlock.includes('flex-direction: row'), 'Portrait CSS must lay out #battleHud #statusPills horizontally with wrap');

    // Stage 2 missing bg must trigger ensureStageAssets from render() (throttled to 2000ms)
    const origEnsure = api.ASSETS_LOADER.ensureStageAssets;
    const origAssets = Object.assign({}, sandbox.window.GAME_ASSETS);
    const origStageIdx = api.G.stageIdx;
    const origState = api.G.state;
    const origLastEnsure = api.G._lastBgEnsureMs;
    let ensureCalls = 0;
    let lastStageId = null;
    api.ASSETS_LOADER.ensureStageAssets = (st) => {
      ensureCalls++;
      lastStageId = st ? st.id : null;
      return Promise.resolve(true);
    };
    delete sandbox.window.GAME_ASSETS.bg_wow_onyxia_lair;
    api.G.stageIdx = 1; // Stage 2 (奧妮克希亞巢穴)
    api.G.state = 'playing';
    api.G._lastBgEnsureMs = 0;
    api.render();
    assert.strictEqual(ensureCalls, 1, 'render() must trigger ensureStageAssets when Stage 2 bg is missing');
    assert.strictEqual(lastStageId, 2, 'render() must pass Stage 2 definition to ensureStageAssets');
    api.render();
    assert.strictEqual(ensureCalls, 1, 'render() must throttle ensureStageAssets calls within 2000ms');

    // Restore
    api.ASSETS_LOADER.ensureStageAssets = origEnsure;
    sandbox.window.GAME_ASSETS = origAssets;
    api.G.stageIdx = origStageIdx;
    api.G.state = origState;
    api.G._lastBgEnsureMs = origLastEnsure;
  }

  // Clean up timers so Node exits cleanly
  api.audio._stopAllDecks();
  api.audio._stopWebAudioBgm();
  for (const id of activeIntervals) clearInterval(id);
  for (const id of activeTimeouts) clearTimeout(id);

  console.log('✅ Smoke tests passed (v2.4.3: Stage 2 bg Tier1B preload, fetchPack retry, render() recovery & portrait HUD non-overlap): 0 shadowBlur, PWA v2.4.3 SW/icons, 8/8 MP3s, ?room=4829, 16 boss mechanics, coop sync/revive/resonance/MVP!');
}

runSmoke().catch((err) => {
  console.error('❌ Smoke test failed:', err);
  process.exit(1);
});
