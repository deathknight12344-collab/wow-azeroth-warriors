'use strict';

// ================= v2.0 兩段式非同步素材載入器 =================
window.GAME_ASSETS = window.GAME_ASSETS || {};

const IMG_CACHE = {};

function getImg(key) {
  if (!key) return null;
  const src = window.GAME_ASSETS && window.GAME_ASSETS[key];
  if (typeof src !== 'string' || !src) return null;
  const cached = IMG_CACHE[key];
  if (cached) {
    if (cached.complete && cached.naturalWidth === 0 && !cached._retried && typeof src === 'string' && src && typeof Image !== 'undefined') {
      const retryImg = new Image();
      retryImg._retried = true;
      retryImg.src = src;
      IMG_CACHE[key] = retryImg;
      return retryImg;
    }
    return cached;
  }
  if (typeof src !== 'string' || !src) return null;
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.src = src;
  IMG_CACHE[key] = img;
  return img;
}

function preloadAllAssets() {
  if (!window.GAME_ASSETS) return;
  Object.keys(window.GAME_ASSETS).forEach((k) => getImg(k));
}

function _extractDataUri(val) {
  if (typeof val === 'string' && val.length > 0) return val;
  if (val && typeof val === 'object') {
    if (typeof val.data_uri === 'string' && val.data_uri) return val.data_uri;
    if (typeof val.data_url === 'string' && val.data_url) return val.data_url;
    if (typeof val.src === 'string' && val.src) return val.src;
  }
  return null;
}

function _registerAssetKey(key, uri, updatedKeys) {
  if (!key || !uri) return;
  window.GAME_ASSETS[key] = uri;
  const cached = IMG_CACHE[key];
  if (cached && (!cached.src || cached.src !== uri || (cached.complete && cached.naturalWidth === 0))) {
    delete IMG_CACHE[key];
  }
  updatedKeys.push(key);
}

function unpackPackToGameAssets(packData) {
  const updatedKeys = [];
  if (!packData || typeof packData !== 'object') return updatedKeys;

  // 1. Nested entity sections: heroes / bosses / mobs / items (相容原 GAME_ASSETS 鍵值)
  const sections = ['heroes', 'bosses', 'mobs', 'items'];
  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    const group = packData[sec];
    if (!group || typeof group !== 'object') continue;
    Object.keys(group).forEach((entityKey) => {
      const entry = group[entityKey];
      const directUri = _extractDataUri(entry);
      if (directUri) {
        _registerAssetKey(entityKey, directUri, updatedKeys);
      }
      if (entry && typeof entry === 'object' && entry.frames && typeof entry.frames === 'object') {
        Object.keys(entry.frames).forEach((frameName) => {
          const frameUri = _extractDataUri(entry.frames[frameName]);
          if (frameUri) {
            _registerAssetKey(entityKey + '_' + frameName, frameUri, updatedKeys);
          }
        });
      }
    });
  }

  // 2. Pack assets map (#23, #42, #43, #45)
  if (packData.assets && typeof packData.assets === 'object') {
    Object.keys(packData.assets).forEach((assetKey) => {
      const uri = _extractDataUri(packData.assets[assetKey]);
      if (uri) _registerAssetKey(assetKey, uri, updatedKeys);
    });
  }

  // 3. Flat top-level data URIs (#34, #35)
  Object.keys(packData).forEach((k) => {
    const v = packData[k];
    if (typeof v === 'string' && v.startsWith('data:image/')) {
      _registerAssetKey(k, v, updatedKeys);
    }
  });

  // 預載至 Image 快取
  updatedKeys.forEach((k) => getImg(k));
  return updatedKeys;
}

const ASSETS_LOADER = {
  loadedPacks: {},
  inflight: {},
  tier0Done: false,
  tier1aDone: false,
  tier1bDone: false,
  _tier1aPromise: null,
  _tier1bPromise: null,

  fetchPack(packDef) {
    if (!packDef || !packDef.file) return Promise.resolve(false);
    if (this.loadedPacks[packDef.file]) return Promise.resolve(true);
    if (this.inflight[packDef.file]) return this.inflight[packDef.file];

    const url = ASSETS_BASE + '/packs/' + packDef.file + '?v=' + ASSET_VER;
    const doFetch = () => (typeof fetch === 'function' ? fetch(url) : Promise.reject(new Error('fetch unavailable')))
      .then((res) => {
        if (!res || !res.ok) {
          throw new Error('HTTP ' + (res ? res.status : 'ERR') + ' for ' + packDef.file);
        }
        const ct = (res.headers && typeof res.headers.get === 'function')
          ? String(res.headers.get('content-type') || '').toLowerCase()
          : '';
        if (ct.includes('text/html')) {
          throw new Error('Unexpected HTML response for ' + packDef.file);
        }
        return res.json();
      })
      .then((json) => {
        const keys = unpackPackToGameAssets(json);
        if (!keys.length) {
          throw new Error('Empty pack for ' + packDef.file);
        }
        this.loadedPacks[packDef.file] = true;
        delete this.inflight[packDef.file];
        return true;
      });

    const p = doFetch()
      .catch(() => new Promise((resolve) => setTimeout(resolve, 120)).then(doFetch))
      .catch(() => {
        delete this.inflight[packDef.file];
        return false;
      });

    this.inflight[packDef.file] = p;
    return p;
  },

  loadTier0(onProgress) {
    const list = (ASSET_TIERS && ASSET_TIERS.tier0) ? ASSET_TIERS.tier0 : [];
    const total = list.length;
    let done = 0;
    if (typeof onProgress === 'function') {
      try { onProgress(0, total, list[0] || null); } catch (e) {}
    }
    return Promise.all(
      list.map((packDef) =>
        this.fetchPack(packDef).then((ok) => {
          done++;
          if (typeof onProgress === 'function') {
            try { onProgress(done, total, packDef, ok); } catch (e) {}
          }
          return ok;
        })
      )
    ).then((results) => {
      this.tier0Done = true;
      return results;
    });
  },

  loadTier1A() {
    if (this.tier1aDone) return Promise.resolve(true);
    if (this._tier1aPromise) return this._tier1aPromise;
    const list = (ASSET_TIERS && ASSET_TIERS.tier1a) ? ASSET_TIERS.tier1a : [];
    this._tier1aPromise = Promise.all(list.map((packDef) => this.fetchPack(packDef))).then((results) => {
      const allOk = results.length > 0 && results.every(Boolean);
      this.tier1aDone = allOk;
      this._tier1aPromise = null;
      return allOk;
    });
    return this._tier1aPromise;
  },

  loadTier1B(showNotice) {
    if (this.tier1bDone) return Promise.resolve(true);
    if (this._tier1bPromise) return this._tier1bPromise;
    const list = (ASSET_TIERS && ASSET_TIERS.tier1b) ? ASSET_TIERS.tier1b : [];
    if (showNotice && typeof showToast === 'function') {
      showToast('📦 正在按需載入擴充團本與十大魔王素材…');
    }
    this._tier1bPromise = Promise.all(list.map((packDef) => this.fetchPack(packDef))).then((results) => {
      const allOk = results.length > 0 && results.every(Boolean);
      this.tier1bDone = allOk;
      this._tier1bPromise = null;
      if (showNotice && typeof showToast === 'function') {
        showToast(allOk ? '✅ 擴充團本與十大魔王素材載入完成！' : '⚠️ 部分擴充素材載入失敗，進關時將自動重試');
      }
      return allOk;
    });
    return this._tier1bPromise;
  },

  ensureStageAssets(st, mode) {
    const tasks = [];
    const missingBg = !!(st && st.bg && (!window.GAME_ASSETS || !window.GAME_ASSETS[st.bg]));
    if (missingBg) {
      if (this.tier1aDone) {
        this.tier1aDone = false;
        delete this.loadedPacks['pack_wow_raids_stages_hd.json'];
      }
      if (this.tier1bDone) {
        this.tier1bDone = false;
        delete this.loadedPacks['pack_wow_raids_exp_stages_hd.json'];
      }
    }
    if (!this.tier1aDone) tasks.push(this.loadTier1A());
    const needsTier1B = (mode === 'bossrush') ||
      (st && st.id >= 11) ||
      missingBg ||
      (st && st.boss && (!window.GAME_ASSETS || !window.GAME_ASSETS[st.boss + '_idle']));
    if (needsTier1B && !this.tier1bDone) {
      tasks.push(this.loadTier1B(true));
    }
    if (!tasks.length) return Promise.resolve(true);
    return Promise.all(tasks).then(() => {
      if (typeof G !== 'undefined' && G.state === 'playing' && typeof updateHudDom === 'function') {
        try {
          const av = document.getElementById('hudAvatar');
          if (av && G.player && G.player.def) {
            const h = G.player.def;
            av.src = (h.portrait && window.GAME_ASSETS[h.portrait]) ? window.GAME_ASSETS[h.portrait] : (window.GAME_ASSETS[h.id + '_idle'] || '');
          }
          const av2 = document.getElementById('hudAvatarP2');
          if (av2 && G.player2 && G.player2.def) {
            const h2 = G.player2.def;
            av2.src = (h2.portrait && window.GAME_ASSETS[h2.portrait]) ? window.GAME_ASSETS[h2.portrait] : (window.GAME_ASSETS[h2.id + '_idle'] || '');
          }
        } catch (e) {}
      }
      return true;
    });
  }
};

// Offscreen radial foot shadow (no dynamic blur)
const shadowCanvas = (typeof document !== 'undefined' && document.createElement) ? document.createElement('canvas') : null;
const sCtx = shadowCanvas ? shadowCanvas.getContext('2d') : null;
if (shadowCanvas && sCtx) {
  shadowCanvas.width = 160;
  shadowCanvas.height = 50;
  const grad = sCtx.createRadialGradient(80, 25, 8, 80, 25, 76);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = grad;
  sCtx.beginPath();
  sCtx.ellipse(80, 25, 76, 22, 0, 0, Math.PI * 2);
  sCtx.fill();
}
