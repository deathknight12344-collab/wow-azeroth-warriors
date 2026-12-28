'use strict';

// ================= 肉鴿三選一與星級結算 =================
function openRogueModal(context) {
  resetInputs();
  if (typeof resetImpactFeedback === 'function') resetImpactFeedback();
  G.state = 'rogue';
  G.rogueContext = context;
  G.roguePickedIdx = -1;
  G.rogueChoices = ROGUE_POOL.slice().sort(() => Math.random() - 0.5).slice(0, 3);
  const titleEl = document.getElementById('rogueTitle');
  const btnEl = document.getElementById('btnRogueConfirm');
  const skipBtn = document.getElementById('btnRogueSkipPrep');
  if (context === 'shrine') {
    if (titleEl) titleEl.textContent = '⛩️ 艾澤拉斯戰神祭壇！領取長廊戰術祝福';
    if (btnEl) btnEl.textContent = '✅ 確認領取祝福並繼續推進';
    if (skipBtn) skipBtn.style.display = 'none';
  } else {
    if (titleEl) titleEl.textContent = '🏆 魔王討伐成功！先選戰術強化再進整備營地';
    if (btnEl) btnEl.textContent = '✅ 確認裝備 → 進入軍需整備營地';
    if (skipBtn) skipBtn.style.display = 'inline-block';
  }
  renderRogueModal();
  document.getElementById('rogueModal').classList.add('active');
  audio.playSfx('sfx_loot_levelup');
}


function renderRogueModal() {
  const wrap = document.getElementById('rogueCards');
  const btn = document.getElementById('btnRogueConfirm');
  if (!wrap || !btn) return;
  wrap.innerHTML = '';
  G.rogueChoices.forEach((c, idx) => {
    const card = document.createElement('div');
    card.className = 'rogue-card' + (G.roguePickedIdx === idx ? ' selected' : '');
    const src = (window.GAME_ASSETS && window.GAME_ASSETS[c.icon]) || '';
    card.innerHTML = `<img src="${src}" alt="${c.name}"><div class="rogue-card-title">${c.name}</div><div class="rogue-card-desc">${c.desc}</div>`;
    card.addEventListener('click', () => { G.roguePickedIdx = idx; renderRogueModal(); });
    wrap.appendChild(card);
  });
  btn.disabled = (G.roguePickedIdx < 0);
}

function confirmRogueAndAdvance() {
  if (G.roguePickedIdx < 0) return;
  const picked = G.rogueChoices[G.roguePickedIdx];
  if (picked) {
    picked.apply(G.buffs);
    if (G.player) {
      const p = G.player;
      const gb = p.gearBonuses || computeEquippedBonuses();
      const rpg = p.rpgInfo || getHeroRpgInfo(p.def.id);
      const mLv = getHeroMasteryLv(p.def.id);
      const newMaxHp = Math.round((p.def.hp + rpg.hpAdd + gb.hp) * (1 + saveData.talents.t_hp * 0.10 + (mLv - 1) * 0.03 + (p.synergy ? p.synergy.hpBonus : 0) + (gb.hpPct || 0)) * G.buffs.hpMul);
      if (newMaxHp > p.maxHp) {
        p.hp += (newMaxHp - p.maxHp);
        p.maxHp = newMaxHp;
      }
      if (G.buffs.healNow) {
        p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * G.buffs.healNow));
        G.buffs.healNow = 0;
      }
      updateHudDom(true);
    }
    showToast(`✨ 已裝備：${picked.name}`);
  }
  document.getElementById('rogueModal').classList.remove('active');
  document.getElementById('merchantModal').classList.remove('active');
  if (G.rogueContext === 'shrine') {
    G.state = 'playing';
    if (G.mode === 'endless') spawnEndlessWave();
  } else {
    // 過關選完肉鴿後，先進入「戰間軍需整備營地」（v1.5）
    G.gold += Math.round(140 * getComboRankInfo(G.maxComboRun).honorMul);
    openPrepCamp();
  }
}


// ================= v1.5 戰間軍需整備營地邏輯 =================
function getNextStageDef() {
  if (G.mode === 'bossrush') return G.bossRushList[G.bossRushIdx + 1] || G.bossRushList[0];
  return STAGES[G.stageIdx + 1] || STAGES[0];
}

function openPrepCamp() {
  resetInputs();
  if (typeof resetImpactFeedback === 'function') resetImpactFeedback();
  G.state = 'prep';
  audio.playLobbyBgm();
  renderPrepCamp();
  document.getElementById('prepModal').classList.add('active');
}

function buyPrepItem(item) {
  if (G.gold < item.price) {
    showToast('🪙 團本金幣不足！');
    return;
  }
  if (!item.instant && G.nextStageGear.includes(item.id)) return;
  G.gold -= item.price;
  audio.playSfx('sfx_loot_levelup');
  if (item.instant) {
    if (G.player) {
      G.player.hp = G.player.maxHp;
      G.player.mp = G.player.maxMp;
    }
    showToast(`🍖 已享用【${item.name}】，生命與法力全滿！`);
  } else {
    G.nextStageGear.push(item.id);
    showToast(`✅ 已購買【${item.name}】，將於下一關生效！`);
  }
  renderPrepCamp();
}

function renderPrepCamp() {
  const nextSt = getNextStageDef();
  const infoEl = document.getElementById('prepNextInfo');
  if (infoEl) {
    infoEl.textContent = G.mode === 'bossrush'
      ? `下一場 Boss Rush：${nextSt.name}｜守關魔王：${nextSt.bossName}`
      : `下一關預告：第 ${nextSt.id} 關・${nextSt.name}｜守關魔王：${nextSt.bossName}`;
  }
  const gEl = document.getElementById('prepGoldText');
  if (gEl) gEl.textContent = G.gold;
  const hpEl = document.getElementById('prepHpInfo');
  if (hpEl && G.player) {
    hpEl.textContent = `❤️ ${G.player.def.name} 生命 ${Math.ceil(G.player.hp)}/${G.player.maxHp}`;
  }

  const renderList = (containerId, list) => {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    wrap.innerHTML = '';
    list.forEach(item => {
      const bought = !item.instant && G.nextStageGear.includes(item.id);
      const canAfford = G.gold >= item.price;
      const card = document.createElement('div');
      card.className = 'shop-card' + (bought ? ' bought' : '');
      const src = (window.GAME_ASSETS && window.GAME_ASSETS[item.icon]) || '';
      card.innerHTML = `
        <div class="shop-card-top">
          <img src="${src}" alt="${item.name}">
          <div>
            <div class="shop-card-name">${item.name}</div>
            <div style="font-size:11px;color:#ffd43b;font-weight:800;">🪙 ${item.price} G</div>
          </div>
        </div>
        <div class="shop-card-desc">${item.desc}</div>
        <button class="btn btn-sm ${(!bought && canAfford) ? 'btn-primary' : ''}" ${(bought || !canAfford) ? 'disabled' : ''}>
          ${bought ? '✅ 已裝備於下一關' : (canAfford ? `購買（${item.price} G）` : '金幣不足')}
        </button>
      `;
      card.querySelector('button').addEventListener('click', () => buyPrepItem(item));
      wrap.appendChild(card);
    });
  };
  renderList('shopWeapons', SHOP_WEAPONS);
  renderList('shopSkills', SHOP_SKILLS);

  const strip = document.getElementById('prepHeroStrip');
  if (strip) {
    strip.innerHTML = '';
    HEROES.forEach(h => {
      const chip = document.createElement('button');
      chip.className = 'prep-hero-chip' + (saveData.selectedHero === h.id ? ' selected' : '');
      chip.textContent = h.name;
      chip.addEventListener('click', () => {
        saveData.selectedHero = h.id;
        persistSave();
        if (G.player) {
          const ratio = G.player.hp / G.player.maxHp;
          G.player = createPlayer();
          G.player.hp = Math.max(100, Math.round(G.player.maxHp * ratio));
        }
        audio.playSfx('sfx_reload_mag');
        renderPrepCamp();
      });
      strip.appendChild(chip);
    });
  }

  const sumEl = document.getElementById('prepBoughtSummary');
  if (sumEl) {
    sumEl.textContent = G.nextStageGear.length > 0
      ? `已整備下一關裝備：${G.nextStageGear.length} 項`
      : '尚未購買下一關專屬裝備（保留金幣可累積至更深團本）';
  }
}

function launchNextStageFromPrep() {
  document.getElementById('prepModal').classList.remove('active');
  if (G.mode === 'endless') {
    applyActiveStageGear();
    G.state = 'playing';
    spawnEndlessWave();
    return;
  }
  if (G.mode === 'bossrush') G.bossRushIdx++;
  else G.stageIdx++;
  G.state = 'playing';
  initStage(true);
  if (NET.role === 'host' && NET.connected) {
    NET.send({ type: 'stage', stageIdx: G.stageIdx, mode: G.mode });
  }
}


// ================= 地精黑市商人／姿態切換／戰吼嘲諷／防卡關 =================
function openMerchantModal() {
  resetInputs();
  if (typeof resetImpactFeedback === 'function') resetImpactFeedback();
  G.state = 'merchant';
  G.merchantPickedIdx = -1;
  renderMerchantModal();
  document.getElementById('merchantModal').classList.add('active');
  audio.playSfx('sfx_loot_levelup');
}
function renderMerchantModal() {
  const hEl = document.getElementById('merchantHonor');
  if (hEl) hEl.textContent = saveData.honor + G.earnedHonor;
  const wrap = document.getElementById('merchantCards');
  const btn = document.getElementById('btnMerchantBuy');
  if (!wrap || !btn) return;
  wrap.innerHTML = '';
  const totalH = saveData.honor + G.earnedHonor;
  MERCHANT_ITEMS.forEach((it, idx) => {
    const card = document.createElement('div');
    card.className = 'rogue-card' + (G.merchantPickedIdx === idx ? ' selected' : '');
    const src = (window.GAME_ASSETS && window.GAME_ASSETS[it.icon]) || '';
    card.innerHTML = `
      <img src="${src}" alt="${it.name}">
      <div class="rogue-card-title">${it.name}</div>
      <div class="rogue-card-desc">${it.desc}<br><b style="color:#ffd43b;">價格：${it.cost} 軍功</b></div>
    `;
    card.addEventListener('click', () => { G.merchantPickedIdx = idx; renderMerchantModal(); });
    wrap.appendChild(card);
  });
  const sel = MERCHANT_ITEMS[G.merchantPickedIdx];
  btn.disabled = !sel || totalH < sel.cost;
}
function confirmMerchantBuy() {
  const sel = MERCHANT_ITEMS[G.merchantPickedIdx];
  if (!sel) return;
  if (saveData.honor + G.earnedHonor < sel.cost) { showToast('軍功不足！'); return; }
  if (G.earnedHonor >= sel.cost) G.earnedHonor -= sel.cost;
  else { const rem = sel.cost - G.earnedHonor; G.earnedHonor = 0; saveData.honor = Math.max(0, saveData.honor - rem); persistSave(); }
  sel.apply();
  document.getElementById('merchantModal').classList.remove('active');
  G.state = 'playing';
  showToast(`💰 已購買：${sel.name}！`);
  updateHudDom(true);
}
function skipMerchant() {
  document.getElementById('merchantModal').classList.remove('active');
  G.state = 'playing';
  showToast('⚡ 離開黑市，繼續向右推進 ➔');
}

// ================= 輸入系統（含長按蓄力重擊） ================= 
const keys = {};
const joy = { active: false, id: null, dx: 0, dy: 0 };
function resetInputs() {
  for (const k in keys) keys[k] = false;
  joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
  const knob = document.getElementById('joyKnob');
  if (knob) knob.style.transform = 'translate(0px, 0px)';
  if (G.player) { G.player.charging = false; G.player.chargeTime = 0; }
}
window.addEventListener('blur', resetInputs);
// v2.2.1：手機首次互動解鎖音訊——補上 touchstart／touchend／click（部分 iOS/Android 瀏覽器不把 pointerdown 視為有效手勢）；
// 不使用 once，持續到成功播放為止（unlock 內部對已解鎖狀態是冪等的）
['pointerdown', 'touchstart', 'touchend', 'click'].forEach((evt) => {
  window.addEventListener(evt, () => audio.unlock(), { passive: true });
});

window.addEventListener('keydown', (e) => {
  audio.unlock();
  const k = e.key.toLowerCase();
  if (keys[k]) return;
  keys[k] = true;
  if (G.state === 'playing' && (G.player || (NET.role === 'client' && NET.connected))) {
    if (k === 'j') {
      if (NET.role === 'client' && NET.connected) triggerPlayerAction('wep1');
      else if (G.player) { G.player.charging = true; G.player.chargeTime = 0; }
    }
    else if (k === 'k') triggerPlayerAction('wep2');
    else if (k === 'o' || k === 'e') triggerPlayerAction('wep3');
    else if (k === 'h') triggerPlayerAction('guard');
    else if (k === 'l' || k === ' ') { e.preventDefault(); triggerPlayerAction('dodge'); }
    else if (k === 'u') triggerPlayerAction('wep4');
    else if (k === 'i') triggerPlayerAction('ally');
    else if (k === 'q') toggleStance();
    else if (k === 't') triggerTaunt();
    else if (k === 'escape') togglePause();
  }
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = false;
  if (k === 'j' && G.state === 'playing' && G.player && G.player.charging) {
    const held = G.player.chargeTime;
    G.player.charging = false;
    G.player.chargeTime = 0;
    triggerPlayerAction(held >= 0.42 ? 'charged' : 'normal');
  }
});

function setupTouchControls() {
  const joyZone = document.getElementById('joyZone');
  const joyKnob = document.getElementById('joyKnob');
  if (joyZone && joyKnob) {
    const updateJoy = (cx0, cy0) => {
      const rect = joyZone.getBoundingClientRect();
      const baseW = joyZone.offsetWidth || 136;
      const actualScale = (rect.width > 0 && baseW > 0)
        ? (rect.width / baseW)
        : ((typeof userSettings !== 'undefined' && userSettings.touchScale) ? (userSettings.touchScale / 100) : 1);
      const invScale = actualScale > 0 ? (1 / actualScale) : 1;
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2, maxR = rect.width * 0.36;
      let dx = cx0 - cx, dy = cy0 - cy;
      const dist = Math.hypot(dx, dy);
      if (maxR > 0 && dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      joy.dx = maxR > 0 ? (dx / maxR) : 0; joy.dy = maxR > 0 ? (dy / maxR) : 0;
      joyKnob.style.transform = `translate(${(dx * invScale).toFixed(2)}px, ${(dy * invScale).toFixed(2)}px)`;
    };
    const resetJoy = () => { joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0; joyKnob.style.transform = 'translate(0px, 0px)'; };
    joyZone.addEventListener('pointerdown', (e) => { e.preventDefault(); joy.active = true; joy.id = e.pointerId; if (joyZone.setPointerCapture) joyZone.setPointerCapture(e.pointerId); updateJoy(e.clientX, e.clientY); });
    joyZone.addEventListener('pointermove', (e) => { if (!joy.active || e.pointerId !== joy.id) return; e.preventDefault(); updateJoy(e.clientX, e.clientY); });
    const endJoy = (e) => { if (joy.id !== null && e.pointerId !== joy.id) return; resetJoy(); };
    joyZone.addEventListener('pointerup', endJoy);
    joyZone.addEventListener('pointercancel', endJoy);
  }

  const btnWep1 = document.getElementById('btnWep1');
  if (btnWep1) {
    btnWep1.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (NET.role === 'client' && NET.connected) { triggerPlayerAction('wep1'); return; }
      if (G.player) { G.player.charging = true; G.player.chargeTime = 0; }
    });
    const releaseWep1 = (e) => {
      e.preventDefault();
      if (G.player && G.player.charging) {
        const held = G.player.chargeTime;
        G.player.charging = false; G.player.chargeTime = 0;
        triggerPlayerAction(held >= 0.42 ? 'charged' : 'wep1');
      }
    };
    btnWep1.addEventListener('pointerup', releaseWep1);
    btnWep1.addEventListener('pointercancel', releaseWep1);
  }

  const bindPad = (id, act) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerPlayerAction(act); });
  };
  bindPad('btnWep2', 'wep2');
  bindPad('btnWep3', 'wep3');
  bindPad('btnWep4', 'wep4');
  bindPad('btnDodge', 'dodge');
  bindPad('btnGuard', 'guard');
  bindPad('btnAlly', 'ally');
}


function updateClientHudDom(s) {
  if (!s) return;
  const p2 = s.p2;
  const p1 = s.p1;
  const myUnit = p2 || p1;
  if (myUnit) {
    const myDef = HEROES.find(h => h.id === myUnit.id) || HEROES[0];
    const av = document.getElementById('hudAvatar');
    if (av && myDef) av.src = (myDef.portrait && window.GAME_ASSETS && window.GAME_ASSETS[myDef.portrait]) ? window.GAME_ASSETS[myDef.portrait] : (window.GAME_ASSETS && window.GAME_ASSETS[myDef.id + '_idle'] || '');
    const nm = document.getElementById('hudHeroName');
    if (nm && myDef) nm.textContent = (p2 ? 'P2 ' : 'P1 ') + myDef.name;
    const hpText = document.getElementById('hudHpText');
    if (hpText) hpText.textContent = myUnit.dn ? '倒地待救' : `${myUnit.hp}/${myUnit.mhp}`;
    const bHp = document.getElementById('barHp');
    if (bHp) bHp.style.width = `${Math.max(0, (myUnit.hp / Math.max(1, myUnit.mhp)) * 100)}%`;
    const bMp = document.getElementById('barMp');
    if (bMp && myUnit.mmp) bMp.style.width = `${Math.max(0, (myUnit.mp / myUnit.mmp) * 100)}%`;
    const bRage = document.getElementById('barRage');
    if (bRage && myUnit.mrg) bRage.style.width = `${Math.max(0, (myUnit.rg / myUnit.mrg) * 100)}%`;

    const setCdBtn = (btnId, cdId, cdVal, lblId, lblText) => {
      const btn = document.getElementById(btnId);
      const ov = document.getElementById(cdId);
      const lb = lblId ? document.getElementById(lblId) : null;
      if (lb && lblText) lb.textContent = lblText;
      if (btn) btn.classList.toggle('cooling', cdVal > 0);
      if (ov) ov.textContent = cdVal > 0 ? `${cdVal.toFixed(1)}s` : '';
    };
    const cds = myUnit.cds || { wep2: 0, wep3: 0, wep4: 0 };
    const l1 = document.getElementById('lblWep1');
    if (l1 && myDef) l1.textContent = (myDef.w1 && myDef.w1.name ? myDef.w1.name.slice(0, 4) : '主武') + ' J';
    setCdBtn('btnWep2', 'cdWep2', cds.wep2 || 0, 'lblWep2', ((myDef && myDef.w2 && myDef.w2.name) ? myDef.w2.name.slice(0, 4) : '次武') + ' K');
    setCdBtn('btnWep3', 'cdWep3', cds.wep3 || 0, 'lblWep3', ((myDef && myDef.w3 && myDef.w3.name) ? myDef.w3.name.slice(0, 4) : '重招') + ' O');
    const ultReady = (cds.wep4 <= 0) || (myUnit.rg >= (myUnit.mrg || 100));
    setCdBtn('btnWep4', 'cdWep4', ultReady ? 0 : (cds.wep4 || 0), 'lblWep4', ((myDef && myDef.w4 && myDef.w4.name) ? myDef.w4.name.slice(0, 4) : '大絕') + ' U');
    const btnWep4 = document.getElementById('btnWep4');
    if (btnWep4) btnWep4.classList.toggle('ready', ultReady);
  }
  // 在副血條顯示房主 P1 狀態
  const p2Hud = document.getElementById('p2Hud');
  if (p2Hud && p1) {
    p2Hud.classList.add('active');
    const p1Def = HEROES.find(h => h.id === p1.id) || HEROES[0];
    const av2 = document.getElementById('hudAvatarP2');
    if (av2 && p1Def) av2.src = (p1Def.portrait && window.GAME_ASSETS && window.GAME_ASSETS[p1Def.portrait]) ? window.GAME_ASSETS[p1Def.portrait] : (window.GAME_ASSETS && window.GAME_ASSETS[p1Def.id + '_idle'] || '');
    const nm2 = document.getElementById('hudHeroNameP2');
    if (nm2 && p1Def) nm2.textContent = 'P1 房主 ' + p1Def.name;
    const hp2 = document.getElementById('hudHpTextP2');
    if (hp2) hp2.textContent = p1.dn ? '倒地待救' : `${p1.hp}/${p1.mhp}`;
    const bHp2 = document.getElementById('barHpP2');
    if (bHp2) bHp2.style.width = `${Math.max(0, (p1.hp / Math.max(1, p1.mhp)) * 100)}%`;
  }
  const csb = document.getElementById('coopScaleBadge');
  if (csb) csb.classList.add('active');
  const st = currentStageDef();
  const stTitle = document.getElementById('hudStageTitle');
  if (stTitle && st) stTitle.textContent = `第 ${st.id} 關｜${st.name}（雙人連線）`;
  const wInfo = document.getElementById('hudWaveInfo');
  if (wInfo) wInfo.textContent = `區域 ${Math.min(8, (s.waveIndex || 0) + 1)}/8｜餘敵 ${(s.en || []).length}｜🪙 ${s.gold || 0}G｜擊殺 ${s.kills || 0}`;

  const boss = (s.en || []).find(e => e.kd === 'boss');
  const bossHud = document.getElementById('bossHud');
  if (bossHud) {
    if (boss) {
      bossHud.classList.add('active');
      const pTag = boss.ph >= 3 ? '【P3 終焉】' : (boss.ph === 2 ? '【P2 狂暴】' : '【P1】');
      const bn = document.getElementById('bossName');
      if (bn) bn.textContent = `${boss.nm} ${pTag}`;
      const bh = document.getElementById('bossHpText');
      if (bh) bh.textContent = `${boss.hp} / ${boss.mhp}`;
      const bf = document.getElementById('bossHpFill');
      if (bf) bf.style.width = `${Math.max(0, (boss.hp / Math.max(1, boss.mhp)) * 100)}%`;
      const ba = document.getElementById('bossArmorFill');
      if (ba) ba.style.width = `${Math.max(0, (boss.ar / Math.max(1, boss.mar || 1)) * 100)}%`;
    } else {
      bossHud.classList.remove('active');
    }
  }
  const cw = document.getElementById('comboWrap');
  if (cw) {
    cw.classList.toggle('active', (s.combo || 0) >= 2);
    if ((s.combo || 0) >= 2) {
      const cc = document.getElementById('comboCount');
      if (cc) cc.textContent = `${s.combo} HIT!`;
    }
  }
  const bmb = document.getElementById('bossMechBadge');
  if (bmb) {
    const showMech = !!s.mh;
    bmb.classList.toggle('active', showMech);
    if (showMech) bmb.textContent = s.mh;
  }
}


// ================= DOM HUD 節流更新（90ms） =================
function updateHudDom(force) {
  const now = performance.now();
  if (!force && now - G.lastHudTime < 90) return;
  G.lastHudTime = now;
  if (!G.player) return;

  const p = G.player;
  const hNm = document.getElementById('hudHeroName');
  if (hNm) {
    const rLv = p.rpgInfo ? p.rpgInfo.lv : getHeroRpgInfo(p.def.id).lv;
    hNm.textContent = `${p.def.name} Lv.${rLv}`;
  }
  const hpText = document.getElementById('hudHpText');
  if (hpText) hpText.textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;
  const bHp = document.getElementById('barHp');
  if (bHp) bHp.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
  const bMp = document.getElementById('barMp');
  if (bMp) bMp.style.width = `${Math.max(0, (p.mp / p.maxMp) * 100)}%`;
  const bRage = document.getElementById('barRage');
  if (bRage) bRage.style.width = `${Math.max(0, (p.rage / p.maxRage) * 100)}%`;

  // 更新 P2 HUD 與雙人 3.5× 徽章
  const p2Hud = document.getElementById('p2Hud');
  if (p2Hud) {
    p2Hud.classList.toggle('active', !!G.player2);
    if (G.player2) {
      const hp2 = document.getElementById('hudHpTextP2');
      if (hp2) hp2.textContent = G.player2.downed ? '倒地待救' : `${Math.ceil(G.player2.hp)}/${G.player2.maxHp}`;
      const bHp2 = document.getElementById('barHpP2');
      if (bHp2) bHp2.style.width = `${Math.max(0, (G.player2.hp / G.player2.maxHp) * 100)}%`;
    }
  }
  const csb = document.getElementById('coopScaleBadge');
  if (csb) csb.classList.toggle('active', NET.isCoopActive());

  // 更新四段冷卻武技按鈕與倒數遮罩
  const setCdBtn = (btnId, cdId, cdVal, lblId, lblText) => {
    const btn = document.getElementById(btnId);
    const ov = document.getElementById(cdId);
    const lb = lblId ? document.getElementById(lblId) : null;
    if (lb && lblText) lb.textContent = lblText;
    if (btn) btn.classList.toggle('cooling', cdVal > 0);
    if (ov) ov.textContent = cdVal > 0 ? `${cdVal.toFixed(1)}s` : '';
  };
  const l1 = document.getElementById('lblWep1');
  if (l1) l1.textContent = (p.def.w1 && p.def.w1.name ? p.def.w1.name.slice(0, 4) : '主武') + ' J';
  setCdBtn('btnWep2', 'cdWep2', p.cds ? p.cds.wep2 : 0, 'lblWep2', ((p.def.w2 && p.def.w2.name) ? p.def.w2.name.slice(0, 4) : '次武') + ' K');
  setCdBtn('btnWep3', 'cdWep3', p.cds ? p.cds.wep3 : 0, 'lblWep3', ((p.def.w3 && p.def.w3.name) ? p.def.w3.name.slice(0, 4) : '重招') + ' O');
  const ultReady = (p.cds && p.cds.wep4 <= 0) || (p.rage >= p.maxRage);
  setCdBtn('btnWep4', 'cdWep4', ultReady ? 0 : (p.cds ? p.cds.wep4 : 0), 'lblWep4', ((p.def.w4 && p.def.w4.name) ? p.def.w4.name.slice(0, 4) : '大絕') + ' U');
  const btnWep4 = document.getElementById('btnWep4');
  if (btnWep4) btnWep4.classList.toggle('ready', ultReady);
  setCdBtn('btnAlly', 'cdAlly', G.allyCd, null, null);

  const liveDps = Math.round(G.totalDamage / Math.max(1, G.runSeconds));
  const wInfo = document.getElementById('hudWaveInfo');
  if (wInfo) {
    wInfo.textContent = G.mode === 'endless'
      ? `無盡第 ${G.endlessWave} 波｜餘敵 ${G.enemies.length}｜🪙 ${G.gold}G｜DPS ${liveDps}`
      : `區域 ${Math.min(8, G.waveIndex + 1)}/8｜餘敵 ${G.enemies.length}｜🪙 ${G.gold}G｜軍功 +${G.earnedHonor}`;
  }
  const plb = document.getElementById('prepLoadoutBadge');
  if (plb) {
    plb.classList.toggle('active', G.activeStageGear.length > 0);
    if (G.activeStageGear.length > 0) plb.textContent = `🎒 整備強化 ×${G.activeStageGear.length}`;
  }
  const bt = document.getElementById('btnTaunt');
  if (bt) bt.textContent = G.tauntCd > 0 ? `⏳${Math.ceil(G.tauntCd)}` : '📢';
  const qb = document.getElementById('questBadge');
  if (qb && G.runQuest) {
    qb.classList.add('active');
    const doneCnt = Array.isArray(G.battleQuests) ? G.battleQuests.filter(q => q.done).length : (G.runQuestDone ? 1 : 0);
    const totalCnt = Array.isArray(G.battleQuests) && G.battleQuests.length ? G.battleQuests.length : 1;
    qb.textContent = G.runQuestDone ? `✅ 懸賞全部達成 (${doneCnt}/${totalCnt})` : `📜 懸賞進度 ${doneCnt}/${totalCnt}`;
  }
  const qtPanel = document.getElementById('questTrackerPanel');
  if (qtPanel) {
    const hasQ = Array.isArray(G.battleQuests) && G.battleQuests.length > 0;
    qtPanel.classList.toggle('active', hasQ);
    if (hasQ) {
      qtPanel.innerHTML = `<div class="quest-tracker-title">📜 冒險者懸賞（獎勵史詩／傳說箱）</div>` +
        G.battleQuests.map(q => `<div class="quest-item${q.done ? ' done' : ''}"><span>${q.done ? '✅' : '☐'} ${q.label}</span><span>${q.done ? '完成' : q.prog()}</span></div>`).join('');
    }
  }
  const bnb = document.getElementById('bannerBadge');
  if (bnb) bnb.classList.toggle('active', G.banners.some(bn => Math.hypot(p.x - bn.x, p.y - bn.y) < 165));
  const bmb = document.getElementById('bossMechBadge');
  if (bmb) {
    const showMech = !!(G.activeMechHint && G.activeMechHintTimer > 0);
    bmb.classList.toggle('active', showMech);
    if (showMech) bmb.textContent = G.activeMechHint;
  }

  const boss = G.enemies.find(e => e.kind === 'boss');
  const bossHud = document.getElementById('bossHud');
  if (bossHud) {
    if (boss) {
      bossHud.classList.add('active');
      const ph = boss.phase || 1;
      const pTag = ph >= 3 ? '【P3 終焉】' : (ph === 2 ? '【P2 狂暴】' : '【P1】');
      const barsLeft = boss.barHp ? Math.max(1, Math.ceil(boss.hp / boss.barHp)) : 1;
      const barRem = boss.barHp ? (boss.hp - (barsLeft - 1) * boss.barHp) : boss.hp;
      const barPct = boss.barHp ? Math.max(0, Math.min(100, (barRem / boss.barHp) * 100)) : 0;
      const barColors = {
        3: 'linear-gradient(90deg, #6741d9, #ae3ec9)',
        2: 'linear-gradient(90deg, #d9480f, #ff922b)',
        1: 'linear-gradient(90deg, #a61111, #ff4747)'
      };
      document.getElementById('bossName').textContent = `💀 ${boss.name} ${pTag}`;
      const bb = document.getElementById('bossBarsBadge');
      if (bb) bb.textContent = `×${barsLeft}`;
      document.getElementById('bossHpText').textContent = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
      const fill = document.getElementById('bossHpFill');
      const under = document.getElementById('bossHpUnder');
      if (fill) { fill.style.width = `${barPct}%`; fill.style.background = barColors[barsLeft] || barColors[1]; }
      if (under) { under.style.background = barsLeft > 1 ? barColors[barsLeft - 1] : 'transparent'; }
      document.getElementById('bossArmorFill').style.width = `${boss.maxArmor > 0 ? Math.max(0, (boss.armor / boss.maxArmor) * 100) : 0}%`;
    } else bossHud.classList.remove('active');
  }

  const cw = document.getElementById('comboWrap');
  if (cw) {
    cw.classList.toggle('active', G.combo >= 2);
    const rk = getComboRankInfo(G.combo);
    const cr = document.getElementById('comboRank'), cc = document.getElementById('comboCount');
    if (cr) { cr.textContent = rk.rank; cr.style.color = rk.color; }
    if (cc) cc.textContent = `${G.combo} HIT!`;
  }

  const ab = document.getElementById('affixBadge');
  if (ab) { ab.classList.toggle('active', !!G.activeAffix); if (G.activeAffix) ab.textContent = `🌀 詞綴：${G.activeAffix.name}`; }
  const lb = document.getElementById('legendaryBadge');
  if (lb) { lb.classList.toggle('active', !!p.legendary); if (p.legendary) lb.textContent = `👑 ${p.legendary.name}：${p.legendaryTimer.toFixed(1)}s`; }
  const fb = document.getElementById('feverBadge'), fBorder = document.getElementById('feverBorder');
  if (fb) { fb.classList.toggle('active', G.feverTimer > 0); if (G.feverTimer > 0) fb.textContent = `🔥 嗜血狂熱：${G.feverTimer.toFixed(1)}s`; }
  if (fBorder) fBorder.classList.toggle('active', G.feverTimer > 0);
  const bb = document.getElementById('bountyBadge');
  if (bb) { bb.classList.toggle('active', G.bountyActive); if (G.bountyActive) bb.textContent = `🎯 懸賞領主限時：${Math.max(0, G.bountyTimer).toFixed(1)}s`; }

  const go = document.getElementById('goArrow');
  if (go) go.classList.toggle('active', !G.waveLocked && !G.bossSpawned && G.state === 'playing' && G.mode === 'campaign');
}

// ================= v2.1 RPG 6 格紙娃娃、鐵匠鋪強化與背包介面 =================
let selectedGearUid = null;
let gearBagFilter = 'all';
let gearBagSort = 'power';

function renderGearTab() {
  const curH = HEROES.find(h => h.id === saveData.selectedHero) || HEROES[0];
  const rpg = getHeroRpgInfo(curH.id);
  const bonuses = computeEquippedBonuses();

  const stonesEl = document.getElementById('gearStonesCount');
  if (stonesEl) stonesEl.textContent = saveData.enhanceStones || 0;
  const honorEl = document.getElementById('gearHonorCount');
  if (honorEl) honorEl.textContent = saveData.honor || 0;
  const bagCntEl = document.getElementById('gearBagCount');
  if (bagCntEl) bagCntEl.textContent = `${(saveData.bag || []).length}/${typeof BAG_MAX_SIZE !== 'undefined' ? BAG_MAX_SIZE : 60}`;

  const rpgBar = document.getElementById('gearHeroRpgBar');
  if (rpgBar) {
    const pct = rpg.nextExp > 0 ? Math.min(100, Math.round((rpg.exp / rpg.nextExp) * 100)) : 100;
    rpgBar.innerHTML = `
      <div class="gear-rpg-row">
        <span style="color:${curH.color};">${curH.name}・Lv.${rpg.lv}/60</span>
        <span style="font-size:11px;color:var(--text);">等級加成 +${rpg.hpAdd} HP / +${rpg.atkAdd} ATK</span>
        <span style="font-size:10px;color:var(--muted);">${rpg.nextExp > 0 ? `${rpg.exp}/${rpg.nextExp} EXP` : 'MAX'}</span>
      </div>
      <div class="rpg-exp-track"><div class="rpg-exp-fill" style="width:${pct}%;"></div></div>
    `;
  }

  const formatStatShort = (item) => {
    const s = getGearEffectiveStats(item);
    const parts = [];
    if (s.atk) parts.push(`ATK+${s.atk}`);
    if (s.hp) parts.push(`HP+${s.hp}`);
    if (s.crit) parts.push(`暴擊+${Math.round(s.crit * 100)}%`);
    if (s.armorPen) parts.push(`破甲+${s.armorPen}`);
    if (s.spd) parts.push(`速+${s.spd}`);
    if (s.critDmg) parts.push(`暴傷+${Math.round(s.critDmg * 100)}%`);
    return parts.join(' ');
  };

  const formatGearDiffHtml = (item, ref) => {
    const cmp = compareGearStats(item, ref);
    if (!cmp.entries || cmp.entries.length === 0) {
      return '<span class="stat-diff-same">屬性持平</span>';
    }
    return cmp.entries.map(e => (
      `<span class="${e.dir === 'up' ? 'stat-diff-up' : 'stat-diff-down'}">${e.text}</span>`
    )).join('');
  };

  const _esc = (typeof escapeHtml === 'function')
    ? escapeHtml
    : (s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));

  const renderSlotCol = (containerId, side) => {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    wrap.innerHTML = '';
    GEAR_SLOTS.filter(s => s.side === side).forEach(s => {
      const item = saveData.equipped && saveData.equipped[s.id];
      const card = document.createElement('div');
      card.className = 'gear-slot-card' + (item && selectedGearUid === item.uid ? ' selected' : '') + (item && item.locked ? ' is-locked' : '');
      if (item) {
        const rMeta = GEAR_RARITIES[item.rarity] || GEAR_RARITIES.common;
        card.style.borderColor = rMeta.color;
        const setTag = item.setId && GEAR_SETS[item.setId] ? ` [${GEAR_SETS[item.setId].name.slice(0, 2)}]` : '';
        card.innerHTML = `
          <div class="gear-slot-label"><span>${s.icon} ${s.name}</span><span style="color:${rMeta.color};">${rMeta.name}</span></div>
          <div class="gear-slot-name" style="color:${rMeta.color};">${item.locked ? '🔒 ' : ''}${_esc(item.name)}${item.enhance ? ` +${item.enhance}` : ''}${setTag}</div>
          <div class="gear-slot-stat">${formatStatShort(item)}</div>
        `;
        const lockBtn = document.createElement('button');
        lockBtn.className = 'gear-lock-btn' + (item.locked ? ' locked' : '');
        lockBtn.textContent = item.locked ? '🔒' : '🔓';
        lockBtn.title = item.locked ? '已鎖定（點擊解鎖）' : '未鎖定（點擊鎖定保護）';
        lockBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const res = toggleGearLock(item.uid);
          if (res.ok) {
            showToast(res.locked ? `🔒 已鎖定【${item.name}】` : `🔓 已解鎖【${item.name}】`);
            renderGearTab();
          }
        });
        card.appendChild(lockBtn);
        card.addEventListener('click', () => {
          selectedGearUid = item.uid;
          renderGearTab();
        });
      } else {
        card.innerHTML = `
          <div class="gear-slot-label"><span>${s.icon} ${s.name}</span><span>空槽</span></div>
          <div class="gear-slot-stat" style="color:var(--muted);">尚未穿戴</div>
        `;
      }
      wrap.appendChild(card);
    });
  };
  renderSlotCol('paperdollLeft', 'left');
  renderSlotCol('paperdollRight', 'right');

  const centerEl = document.getElementById('paperdollCenter');
  if (centerEl) {
    const hasPort = !!(curH.portrait && window.GAME_ASSETS && window.GAME_ASSETS[curH.portrait]);
    const imgSrc = hasPort ? window.GAME_ASSETS[curH.portrait] : ((window.GAME_ASSETS && window.GAME_ASSETS[curH.id + '_idle']) || '');
    const totalAtk = curH.atk + rpg.atkAdd + bonuses.atk;
    const totalHp = Math.round((curH.hp + rpg.hpAdd + bonuses.hp) * (1 + (bonuses.hpPct || 0)));
    const totalCrit = Math.round((curH.crit + bonuses.crit) * 100);
    const totalSpd = curH.spd + bonuses.spd;
    const auraTag = bonuses.highestRarity === 'legendary'
      ? '<div style="font-size:10px;color:#fb923c;font-weight:900;">✨ 戰場腳底：傳說烈焰光環</div>'
      : (bonuses.highestRarity === 'epic'
        ? '<div style="font-size:10px;color:#c084fc;font-weight:900;">✨ 戰場腳底：史詩秘法光環</div>'
        : '<div style="font-size:10px;color:var(--muted);">穿戴史詩/傳說裝備開啟戰場光環</div>');
    const setsHtml = Object.values(GEAR_SETS).map(st => {
      const cnt = (bonuses.setCounts && bonuses.setCounts[st.id]) || 0;
      const is2 = cnt >= 2;
      const is4 = cnt >= 4;
      return `<div class="set-badge-item${is2 ? ' active' : ''}">${st.name} (${cnt}/4)：2件${st.twoPcDesc}｜4件${st.fourPcDesc}${is4 ? ' ✅' : (is2 ? ' (2件啟動)' : '')}</div>`;
    }).join('');
    centerEl.innerHTML = `
      <div class="paperdoll-portrait" style="border-color:${bonuses.highestRarity ? GEAR_RARITIES[bonuses.highestRarity].color : curH.color};">
        <img src="${imgSrc}" alt="${curH.name}">
      </div>
      <div style="font-weight:900;font-size:14px;color:${curH.color};">${curH.name} Lv.${rpg.lv}</div>
      <div style="font-size:11px;color:#ffe066;font-weight:800;">⚔️ 裝備戰力：${bonuses.totalPower}</div>
      ${auraTag}
      <div class="paperdoll-stats">
        <span>ATK：<b>${totalAtk}</b></span>
        <span>HP：<b>${totalHp}</b></span>
        <span>暴擊：<b>${totalCrit}%</b></span>
        <span>移速：<b>${totalSpd}</b></span>
      </div>
      <div class="set-badge-row">${setsHtml}</div>
    `;
  }

  const inspEl = document.getElementById('gearInspector');
  if (inspEl) {
    const found = selectedGearUid ? findGearByUid(selectedGearUid) : null;
    if (!found || !found.item) {
      inspEl.innerHTML = '<div style="font-size:12px;color:var(--muted);">點選上方 6 格紙娃娃裝備槽或下方背包裝備，即可檢視屬性比對、穿戴替換、鎖定保護、鐵匠鋪強化（+1～+10）或分解換強化石。</div>';
    } else {
      const item = found.item;
      const rMeta = GEAR_RARITIES[item.rarity] || GEAR_RARITIES.common;
      const cost = getEnhanceCost(item);
      const isMax = (item.enhance || 0) >= 10;
      const setLabel = item.setId && GEAR_SETS[item.setId] ? `｜套裝：${GEAR_SETS[item.setId].name}` : '';
      const eqRef = (!found.isEquipped && saveData.equipped) ? saveData.equipped[item.slot] : null;
      const cmpBlock = !found.isEquipped
        ? `<div class="stat-diff-row"><span style="color:var(--muted);">比對${eqRef ? `【${_esc(eqRef.name)}】` : '（目前空槽）'}：</span>${formatGearDiffHtml(item, eqRef)}</div>`
        : '';
      inspEl.innerHTML = '';
      const infoDiv = document.createElement('div');
      infoDiv.innerHTML = `
        <div style="font-size:13px;font-weight:900;color:${rMeta.color};">${item.locked ? '🔒 ' : ''}${rMeta.name}・${_esc(item.name)}${item.enhance ? ` +${item.enhance}` : ''} <span style="font-size:11px;color:var(--muted);">iLv.${item.ilvl}${setLabel}</span></div>
        <div style="font-size:11px;color:var(--text);margin-top:2px;">${formatStatShort(item)}｜戰力 <b>${getGearPowerScore(item)}</b></div>
        ${cmpBlock}
      `;
      const actDiv = document.createElement('div');
      actDiv.className = 'gear-inspector-actions';

      const btnLock = document.createElement('button');
      btnLock.className = 'btn btn-sm gear-lock-btn' + (item.locked ? ' locked' : '');
      btnLock.textContent = item.locked ? '🔒 已鎖定' : '🔓 鎖定';
      btnLock.addEventListener('click', () => {
        const res = toggleGearLock(item.uid);
        if (res.ok) {
          showToast(res.locked ? `🔒 已鎖定【${item.name}】，不會被分解！` : `🔓 已解鎖【${item.name}】`);
          renderGearTab();
        }
      });
      actDiv.appendChild(btnLock);

      if (!found.isEquipped) {
        const btnEq = document.createElement('button');
        btnEq.className = 'btn btn-sm btn-primary';
        btnEq.textContent = '✅ 穿戴／替換';
        btnEq.addEventListener('click', () => {
          if (equipGearItem(item.uid)) {
            audio.playSfx('sfx_reload_mag');
            showToast(`已穿戴【${item.name}】`);
            renderLobby();
          }
        });
        actDiv.appendChild(btnEq);
      } else {
        const btnUn = document.createElement('button');
        btnUn.className = 'btn btn-sm';
        btnUn.textContent = '↩️ 卸下';
        btnUn.addEventListener('click', () => {
          if (unequipGearSlot(found.slot)) {
            showToast(`已卸下【${item.name}】`);
            renderLobby();
          }
        });
        actDiv.appendChild(btnUn);
      }

      const btnEnh = document.createElement('button');
      btnEnh.className = 'btn btn-sm';
      btnEnh.disabled = isMax || (saveData.enhanceStones || 0) < cost.stones || (saveData.honor || 0) < cost.honor;
      btnEnh.textContent = isMax
        ? '🔨 已滿級 +10'
        : `🔨 強化 +${(item.enhance || 0) + 1} (${cost.stones}石 / ${cost.honor}軍功)`;
      btnEnh.addEventListener('click', () => {
        const r = enhanceGearItem(item.uid);
        if (r.ok) {
          audio.playSfx('sfx_loot_levelup');
          showToast(`🔨 強化成功！【${r.item.name}】升至 +${r.item.enhance}！`);
          renderLobby();
        } else {
          showToast(r.reason);
        }
      });
      actDiv.appendChild(btnEnh);

      const refCost = getReforgeCost(item);
      const pendingRef = getPendingReforge(item.uid);
      const hasPendingRef = !!(pendingRef && pendingRef.preview);
      const btnReforge = document.createElement('button');
      btnReforge.className = 'btn btn-sm';
      btnReforge.disabled = hasPendingRef || (saveData.enhanceStones || 0) < refCost.stones || (saveData.honor || 0) < refCost.honor;
      btnReforge.textContent = hasPendingRef
        ? '🎲 請先確認下方重鑄預覽'
        : `🔥 洗詞條 (${refCost.stones}石 / ${refCost.honor}軍功｜取消或重整不退費)`;
      btnReforge.title = '重鑄擲骰即扣費，取消保留原詞條或重整頁面皆不退費';
      btnReforge.addEventListener('click', () => {
        const res = rollReforgePreview(item.uid);
        if (res.ok) {
          audio.playSfx('sfx_reload_mag');
          showToast(`🎲 已產生【${item.name}】新詞條預覽，請選擇套用或保留！`);
          renderLobby();
        } else {
          showToast(res.reason);
        }
      });
      actDiv.appendChild(btnReforge);

      if (!found.isEquipped) {
        const btnSal = document.createElement('button');
        btnSal.className = 'btn btn-sm btn-danger';
        btnSal.disabled = !!item.locked;
        btnSal.textContent = item.locked
          ? '🔒 已鎖定（不可分解）'
          : `♻️ 分解 (+${rMeta.salvageStones + (item.enhance || 0) * 3}石)`;
        btnSal.addEventListener('click', () => {
          const r = salvageSingleGear(item.uid);
          if (r.ok) {
            selectedGearUid = null;
            showToast(`♻️ 已分解獲得 ${r.stones} 顆強化石`);
            renderLobby();
          } else if (r.reason) {
            showToast(r.reason);
          }
        });
        actDiv.appendChild(btnSal);
      }

      inspEl.appendChild(infoDiv);
      inspEl.appendChild(actDiv);

      if (hasPendingRef) {
        const refBox = document.createElement('div');
        refBox.className = 'reforge-preview-box';
        refBox.innerHTML = `
          <div style="font-size:12px;font-weight:900;color:#d8b4fe;">🎲 鐵匠鋪重鑄預覽（取消或重整不退費；保留 +${item.enhance || 0} 強化、部位、套裝與${item.locked ? '鎖定' : '未鎖定'}狀態）</div>
          <div class="reforge-compare-grid">
            <div class="reforge-col"><b style="color:var(--muted);">原詞條：</b><br>${formatStatShort(item)}<br><span style="color:var(--muted);">戰力 ${getGearPowerScore(item)}</span></div>
            <div class="reforge-col"><b style="color:#d8b4fe;">新詞條預覽：</b><br>${formatStatShort(pendingRef.preview)}<br><span style="color:#ffe066;">戰力 ${getGearPowerScore(pendingRef.preview)}</span></div>
          </div>
          <div class="stat-diff-row"><span style="color:var(--muted);">變化：</span>${formatGearDiffHtml(pendingRef.preview, item)}</div>
        `;
        const refBtns = document.createElement('div');
        refBtns.style.display = 'flex';
        refBtns.style.gap = '8px';
        refBtns.style.flexWrap = 'wrap';

        const btnAcceptRef = document.createElement('button');
        btnAcceptRef.className = 'btn btn-sm btn-primary';
        btnAcceptRef.textContent = '✅ 套用新詞條';
        btnAcceptRef.addEventListener('click', () => {
          const r = applyReforge(item.uid, true);
          if (r.ok && r.applied) {
            audio.playSfx('sfx_loot_levelup');
            showToast(`✨ 已套用新詞條至【${item.name}】！`);
          }
          renderLobby();
        });

        const btnKeepRef = document.createElement('button');
        btnKeepRef.className = 'btn btn-sm';
        btnKeepRef.textContent = '↩️ 保留原詞條';
        btnKeepRef.addEventListener('click', () => {
          applyReforge(item.uid, false);
          showToast(`已保留【${item.name}】原詞條`);
          renderLobby();
        });

        refBtns.appendChild(btnAcceptRef);
        refBtns.appendChild(btnKeepRef);
        refBox.appendChild(refBtns);
        inspEl.appendChild(refBox);
      }
    }
  }

  document.querySelectorAll('.gear-filter-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-filter') === gearBagFilter);
  });
  document.querySelectorAll('.gear-sort-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-sort') === gearBagSort);
  });

  const bagWrap = document.getElementById('gearBagGrid');
  if (bagWrap) {
    bagWrap.innerHTML = '';
    const sorted = getFilteredSortedBag(saveData.bag, gearBagFilter, gearBagSort);
    if (bagCntEl) {
      const totalBag = (saveData.bag || []).length;
      const maxBag = typeof BAG_MAX_SIZE !== 'undefined' ? BAG_MAX_SIZE : 60;
      bagCntEl.textContent = gearBagFilter === 'all' ? `${totalBag}/${maxBag}` : `顯示 ${sorted.length} / ${totalBag}/${maxBag}`;
    }
    if (sorted.length === 0) {
      bagWrap.innerHTML = gearBagFilter === 'all'
        ? '<div style="font-size:12px;color:var(--muted);padding:8px;">背包目前空空的，出征擊殺敵人、菁英、魔王與開啟寶箱即可掉落發光裝備光柱！</div>'
        : '<div style="font-size:12px;color:var(--muted);padding:8px;">目前篩選條件下沒有裝備。</div>';
    } else {
      sorted.forEach(item => {
        const rMeta = GEAR_RARITIES[item.rarity] || GEAR_RARITIES.common;
        const slotMeta = GEAR_SLOTS.find(s => s.id === item.slot) || GEAR_SLOTS[0];
        const eqRef = saveData.equipped ? saveData.equipped[item.slot] : null;
        const card = document.createElement('div');
        card.className = 'gear-item-card' + (selectedGearUid === item.uid ? ' selected' : '') + (item.locked ? ' is-locked' : '');
        card.style.borderColor = rMeta.color;
        card.innerHTML = `
          <div class="gear-bag-card-top">
            <span>${slotMeta.icon} ${slotMeta.name}</span>
            <span style="color:${rMeta.color};font-weight:800;">${rMeta.name}</span>
          </div>
          <div style="font-size:12px;font-weight:900;color:${rMeta.color};">${item.locked ? '🔒 ' : ''}${_esc(item.name)}${item.enhance ? ` +${item.enhance}` : ''}</div>
          <div style="font-size:10px;color:var(--text);">${formatStatShort(item)}</div>
          <div class="stat-diff-row">${formatGearDiffHtml(item, eqRef)}</div>
        `;
        const bagActs = document.createElement('div');
        bagActs.className = 'gear-bag-actions';

        const lockBtn = document.createElement('button');
        lockBtn.className = 'gear-lock-btn' + (item.locked ? ' locked' : '');
        lockBtn.textContent = item.locked ? '🔒' : '🔓';
        lockBtn.title = item.locked ? '已鎖定（點擊解鎖）' : '未鎖定（點擊鎖定保護）';
        lockBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const res = toggleGearLock(item.uid);
          if (res.ok) {
            showToast(res.locked ? `🔒 已鎖定【${item.name}】` : `🔓 已解鎖【${item.name}】`);
            renderGearTab();
          }
        });

        const quickBtn = document.createElement('button');
        quickBtn.className = 'btn btn-sm btn-primary';
        quickBtn.textContent = '穿戴';
        quickBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (equipGearItem(item.uid)) {
            selectedGearUid = item.uid;
            audio.playSfx('sfx_reload_mag');
            showToast(`已穿戴【${item.name}】`);
            renderLobby();
          }
        });

        bagActs.appendChild(quickBtn);
        bagActs.appendChild(lockBtn);
        card.appendChild(bagActs);
        card.addEventListener('click', () => {
          selectedGearUid = item.uid;
          renderGearTab();
        });
        bagWrap.appendChild(card);
      });
    }
  }
}

// ================= 大廳 UI 渲染 =================
function renderLobby() {
  document.getElementById('lobbyHonor').textContent = saveData.honor;
  document.getElementById('lobbyBestCombo').textContent = saveData.bestCombo;
  document.getElementById('btnPickMain').classList.toggle('btn-primary', G.pickMode === 'main');
  document.getElementById('btnPickPartner').classList.toggle('btn-primary', G.pickMode === 'partner');

  const hg = document.getElementById('heroGrid');
  hg.innerHTML = '';
  HEROES.forEach(h => {
    const isMain = (saveData.selectedHero === h.id);
    const isPartner = (saveData.partnerHero === h.id);
    const card = document.createElement('div');
    card.className = 'hero-card' + (isMain ? ' selected' : (isPartner ? ' partner' : ''));
    const hasPort = !!(h.portrait && window.GAME_ASSETS && window.GAME_ASSETS[h.portrait]);
    const imgSrc = hasPort ? window.GAME_ASSETS[h.portrait] : (window.GAME_ASSETS && window.GAME_ASSETS[h.id + '_idle'] || '');
    const badge = isMain ? '<span class="hero-badge">主戰</span>' : (isPartner ? '<span class="hero-badge ally-b">援護</span>' : '');
    const rpgLv = getHeroRpgInfo(h.id).lv;
    card.innerHTML = `
      ${badge}
      <div class="hero-portrait-wrap" style="border-color:${h.color};">
        <img src="${imgSrc}" class="${hasPort ? '' : 'sprite-crop'}" alt="${h.name}">
      </div>
      <div class="hero-name" style="color:${h.color};">${h.name}</div>
      <div class="hero-role">${h.title}</div>
      <div class="hero-stats">HP ${h.hp}｜ATK ${h.atk}｜${h.isRanged ? '遠程' : '近戰'}｜Lv.${rpgLv}</div>
    `;
    card.addEventListener('click', () => {
      if (G.pickMode === 'main') {
        if (saveData.partnerHero === h.id) saveData.partnerHero = saveData.selectedHero;
        saveData.selectedHero = h.id;
      } else {
        if (saveData.selectedHero === h.id) saveData.selectedHero = saveData.partnerHero;
        saveData.partnerHero = h.id;
      }
      persistSave();
      if (NET.role === 'client' && NET.connected) {
        NET.send({ type: 'hello', hero: saveData.selectedHero });
      }
      audio.playSfx('sfx_reload_mag');
      renderLobby();
    });
    hg.appendChild(card);
  });

  const curH = HEROES.find(h => h.id === saveData.selectedHero) || HEROES[0];
  const curP = HEROES.find(h => h.id === saveData.partnerHero) || HEROES[1];
  const syn = getSynergy(curH, curP);
  document.getElementById('heroDetailBar').innerHTML = `
    <div>
      <b style="color:${curH.color};font-size:13px;">主戰：${curH.name}</b> ＋ <b style="color:#da77f2;font-size:13px;">援護：${curP.name}</b>
      <span style="font-size:12px;color:#69db7c;margin-left:8px;">✨【${syn.name}】${syn.desc}</span>
      <div style="font-size:11px;color:var(--muted);margin-top:2px;">🛡️ 被動【${curH.passiveName}】：${curH.passiveDesc} ｜ ✨ 戰技【${curH.skillName}】｜ 🔥 無雙【${curH.ultName}】</div>
    </div>
  `;

  // 傳說飾品列（遊戲性 #12）
  const tb = document.getElementById('trinketBar');
  tb.innerHTML = '<div style="font-size:12px;font-weight:900;color:var(--gold);">💍 傳說飾品：</div><div class="trinket-row" id="trinketBtns"></div>';
  const trRow = tb.querySelector('#trinketBtns') || tb;
  TRINKETS.forEach(tr => {
    const b = document.createElement('button');
    b.className = 'btn btn-sm' + (saveData.selectedTrinket === tr.id ? ' btn-primary' : '');
    b.textContent = `${tr.name}（${tr.desc}）`;
    b.addEventListener('click', () => { saveData.selectedTrinket = tr.id; persistSave(); renderLobby(); });
    trRow.appendChild(b);
  });

  const sg = document.getElementById('stageGrid');
  sg.innerHTML = '';
  STAGES.forEach(st => {
    const c = document.createElement('div');
    const stars = saveData.stars[st.id] || 0;
    const starStr = stars > 0 ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '';
    c.className = 'stage-card' + (saveData.selectedStage === st.id ? ' selected' : '');
    c.innerHTML = `
      <div class="stage-num"><span>第 ${st.id} 關</span><span style="color:#ffe066;">${starStr}</span></div>
      <div class="stage-title">${st.name}</div>
      <div class="stage-boss">${st.boss ? '💀 ' : '⚔️ '}${st.bossName}</div>
    `;
    c.addEventListener('click', () => { saveData.selectedStage = st.id; G.mode = 'campaign'; persistSave(); if ((st.id >= 11 || (st.bg && (!window.GAME_ASSETS || !window.GAME_ASSETS[st.bg]))) && typeof ASSETS_LOADER !== 'undefined') ASSETS_LOADER.loadTier1B(true); renderLobby(); });
    sg.appendChild(c);
  });

  document.querySelectorAll('.diff-btn').forEach(b => b.classList.toggle('btn-primary', b.getAttribute('data-diff') === saveData.difficulty));
  const btnAff = document.getElementById('btnToggleAffix');
  btnAff.classList.toggle('on', saveData.affixEnabled);
  btnAff.textContent = saveData.affixEnabled ? '🌀 大秘境詞綴：開' : '🌀 大秘境詞綴：關';
  document.getElementById('btnModeCampaign').classList.toggle('btn-primary', G.mode === 'campaign');
  document.getElementById('btnModeBossRush').classList.toggle('btn-primary', G.mode === 'bossrush');
  document.getElementById('btnModeEndless').classList.toggle('btn-primary', G.mode === 'endless');

  const tg = document.getElementById('talentGrid');
  tg.innerHTML = '';
  TALENTS.forEach(t => {
    const lv = saveData.talents[t.id] || 0, cost = t.baseCost + lv * 90, maxed = lv >= t.max;
    const card = document.createElement('div');
    card.className = 'talent-card';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-weight:900;color:var(--gold);"><span>${t.name}</span><span>Lv.${lv}/${t.max}</span></div>
      <div style="font-size:12px;color:var(--muted);">${t.desc}</div>
      <button class="btn btn-sm ${(!maxed && saveData.honor >= cost) ? 'btn-primary' : ''}" ${maxed || saveData.honor < cost ? 'disabled' : ''}>
        ${maxed ? '已達滿級' : `升級（消耗 ${cost} 軍功）`}
      </button>
    `;
    card.querySelector('button').addEventListener('click', () => {
      if (lv >= t.max || saveData.honor < cost) return;
      saveData.honor -= cost; saveData.talents[t.id] = lv + 1; persistSave();
      audio.playSfx('sfx_loot_levelup'); renderLobby();
    });
    tg.appendChild(card);
  });

  const curSt = STAGES.find(s => s.id === saveData.selectedStage) || STAGES[0];
  document.getElementById('selectedSummary').textContent =
    G.mode === 'bossrush' ? `${curH.name}｜Boss Rush` : (G.mode === 'endless' ? `${curH.name}｜無盡潮水` : `${curH.name}｜第 ${curSt.id} 關・${curSt.name}`);
  renderGearTab();
  renderCodexTab();
}

// ================= v2.4 手感／觸控設定、榮耀稱號與 16 魔王攻略圖鑑 =================
function applyTouchSettingsToDom() {
  const sScale = (typeof userSettings !== 'undefined' && userSettings.touchScale) ? userSettings.touchScale : 100;
  const sOpacity = (typeof userSettings !== 'undefined' && userSettings.touchOpacity) ? userSettings.touchOpacity : 85;
  const scaleCss = (sScale / 100).toFixed(2);
  const opacityCss = (sOpacity / 100).toFixed(2);
  if (document.documentElement && document.documentElement.style && document.documentElement.style.setProperty) {
    document.documentElement.style.setProperty('--touch-scale', scaleCss);
    document.documentElement.style.setProperty('--touch-opacity', opacityCss);
  }
  const tc = document.getElementById('touchControls');
  if (tc && tc.style && tc.style.setProperty) {
    tc.style.setProperty('--touch-scale', scaleCss);
    tc.style.setProperty('--touch-opacity', opacityCss);
  }
  const btnImpact = document.getElementById('btnToggleImpact');
  if (btnImpact) {
    const on = (typeof userSettings === 'undefined') ? true : !!userSettings.impactFeedback;
    btnImpact.classList.toggle('on', on);
    btnImpact.textContent = on ? '💥 打擊頓幀與震動：開' : '💥 打擊頓幀與震動：關';
  }
  const slScale = document.getElementById('sliderTouchScale');
  if (slScale) slScale.value = String(sScale);
  const lblScale = document.getElementById('lblTouchScale');
  if (lblScale) lblScale.textContent = `${sScale}%`;
  const slOp = document.getElementById('sliderTouchOpacity');
  if (slOp) slOp.value = String(sOpacity);
  const lblOp = document.getElementById('lblTouchOpacity');
  if (lblOp) lblOp.textContent = `${sOpacity}%`;
}

function renderCodexTab() {
  applyTouchSettingsToDom();
  const eqDef = getEquippedTitleDef();
  const sumEl = document.getElementById('equippedTitleSummary');
  if (sumEl) {
    sumEl.textContent = eqDef ? `目前佩戴：👑 ${eqDef.name}` : '目前佩戴：未佩戴';
    if (eqDef) sumEl.style.color = eqDef.color;
    else sumEl.style.color = 'var(--muted)';
  }
  const titleWrap = document.getElementById('titleGrid');
  if (titleWrap) {
    titleWrap.innerHTML = '';
    const unlocked = Array.isArray(saveData.unlockedTitles) ? saveData.unlockedTitles : ['title_novice'];
    HONOR_TITLES.forEach(t => {
      const isUnlocked = unlocked.includes(t.id);
      const isEquipped = (saveData.equippedTitle === t.id && isUnlocked);
      const card = document.createElement('div');
      card.className = 'title-card' + (isEquipped ? ' equipped' : (isUnlocked ? ' unlocked' : ' locked'));
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <span style="font-weight:900;font-size:12px;color:${isUnlocked ? t.color : 'var(--muted)'};">${isEquipped ? '👑 ' : ''}${t.name}</span>
          <span style="font-size:10px;color:${isEquipped ? '#ffe066' : (isUnlocked ? '#8ce99a' : 'var(--muted)')};">${isEquipped ? '佩戴中' : (isUnlocked ? '點擊佩戴' : '未解鎖')}</span>
        </div>
        <div style="font-size:10px;color:var(--muted);line-height:1.35;">${t.desc}</div>
      `;
      if (isUnlocked) {
        card.addEventListener('click', () => {
          if (isEquipped) {
            equipTitle('');
            showToast('已卸下榮耀稱號');
          } else {
            equipTitle(t.id);
            audio.playSfx('sfx_loot_levelup');
            showToast(`👑 已佩戴稱號：【${t.name}】`);
          }
          renderLobby();
        });
      }
      titleWrap.appendChild(card);
    });
  }

  const codexWrap = document.getElementById('bossCodexGrid');
  const progEl = document.getElementById('bossCodexProgress');
  if (codexWrap) {
    codexWrap.innerHTML = '';
    const stats = (saveData.bossStats && typeof saveData.bossStats === 'object') ? saveData.bossStats : {};
    let defeatedCount = 0;
    BOSS_CODEX.forEach(b => {
      const rec = stats[b.bossKey] || { kills: 0, bestSec: 0 };
      const defeated = (rec.kills || 0) > 0;
      if (defeated) defeatedCount++;
      const card = document.createElement('div');
      card.className = 'boss-codex-card' + (defeated ? ' defeated' : '');
      const bestText = rec.bestSec > 0 ? `${rec.bestSec.toFixed(1)}s` : '尚無紀錄';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <span style="font-weight:900;color:${b.color};">第 ${b.stageId} 關・${b.bossName}</span>
          <span style="font-size:10px;color:${defeated ? '#69db7c' : 'var(--muted)'};">${defeated ? `討伐 ${rec.kills} 次` : '未討伐'}</span>
        </div>
        <div style="color:#ffe066;font-weight:800;">招牌機制：${b.mechName}</div>
        <div style="color:var(--text);">反制口訣：${b.counterTip}</div>
        <div style="color:var(--muted);font-size:10px;">最快紀錄：${bestText}｜關卡：${b.stageName}</div>
      `;
      codexWrap.appendChild(card);
    });
    if (progEl) progEl.textContent = `已討伐 ${defeatedCount}/${BOSS_CODEX.length}`;
  }
}

function startGame(keepCurrentStage) {
  if (NET.role === 'client' && NET.connected) {
    showToast('已加入雙人房間，請等待房主 P1 點擊「開始出征」！');
    return;
  }
  resetInputs();
  if (!keepCurrentStage) {
    G.stageIdx = Math.max(0, saveData.selectedStage - 1);
    G.bossRushIdx = 0;
    G.endlessWave = 1;
  }
  G.combo = 0;
  G.comboTimer = 0;
  G.multiKill = 0;
  G.multiKillTimer = 0;
  G.feverTimer = 0;
  G.kills = 0;
  G.maxComboRun = 0;
  G.earnedHonor = 0;
  G.gold = 0;
  G.nextStageGear = [];
  G.activeStageGear = [];
  G.totalDamage = 0;
  G.runSeconds = 0;
  G.armorBreaks = 0;
  G.perfectCount = 0;
  G.achievements = {};
  resetBuffs();
  document.getElementById('lobbyScreen').classList.remove('active');
  document.getElementById('resultModal').classList.remove('active');
  document.getElementById('pauseModal').classList.remove('active');
  document.getElementById('battleHud').classList.add('active');
  document.getElementById('touchControls').classList.add('active');
  G.state = 'playing';
  initStage(false);
  if (NET.role === 'host' && NET.connected) {
    NET.send({ type: 'start', stageIdx: G.stageIdx, mode: G.mode });
  }
}

function retryCurrentStage() {
  startGame(true);
}

function returnToLobby(fromRemote) {
  resetInputs();
  if (typeof resetImpactFeedback === 'function') resetImpactFeedback();
  if (typeof clearRunCheckpoint === 'function') clearRunCheckpoint();
  if (fromRemote !== true && NET.role === 'host' && NET.connected) {
    NET.send({ type: 'lobby' });
  }
  G.combo = 0; G.comboTimer = 0; G.multiKill = 0; G.multiKillTimer = 0; G.feverTimer = 0;
  G.p2AiTakeover = false;
  G.state = 'lobby';
  document.getElementById('battleHud').classList.remove('active');
  document.getElementById('touchControls').classList.remove('active');
  document.getElementById('pauseModal').classList.remove('active');
  document.getElementById('resultModal').classList.remove('active');
  document.getElementById('rogueModal').classList.remove('active');
  document.getElementById('prepModal').classList.remove('active');
  document.getElementById('lobbyScreen').classList.add('active');
  audio.playLobbyBgm();
  renderLobby();
}

function togglePause() {
  // v2.2.1：連線 Client 不可只暫停自己（Host 會繼續跑），改為向 Host 發送暫停／繼續請求
  if (NET.role === 'client' && NET.connected && (G.state === 'playing' || G.state === 'paused')) {
    NET.send({ type: 'pause_req' });
    showToast('⏸️ 已向 Host 發送暫停／繼續請求');
    return;
  }
  if (G.state === 'playing') {
    resetInputs();
    if (typeof resetImpactFeedback === 'function') resetImpactFeedback();
    G.state = 'paused';
    const dps = Math.round(G.totalDamage / Math.max(1, G.runSeconds));
    const box = document.getElementById('pauseDpsBox');
    if (box) box.textContent = `📊 本場 DPS：${dps.toLocaleString()}｜總傷害：${G.totalDamage.toLocaleString()}｜破甲：${G.armorBreaks}｜撞牆：${G.wallSlamsRun || 0}｜彈反/閃避：${G.perfectCount}`;
    const pqBox = document.getElementById('pauseQuestBox');
    if (pqBox) {
      if (Array.isArray(G.battleQuests) && G.battleQuests.length > 0) {
        pqBox.innerHTML = `<div class="pause-quest-title">📜 冒險者懸賞任務（達成即領史詩／傳說裝備寶箱＋軍功）</div>` +
          G.battleQuests.map(q => `<div style="display:flex;justify-content:space-between;color:${q.done ? '#69db7c' : 'var(--text)'};"><span>${q.done ? '✅' : '☐'} ${q.label}</span><span>${q.done ? '已領獎' : `${q.prog()}（+${q.rewardHonor}軍功）`}</span></div>`).join('');
      } else {
        pqBox.innerHTML = '<div class="pause-quest-title">📜 冒險者懸賞任務：尚未生成</div>';
      }
    }
    document.getElementById('pauseModal').classList.add('active');
    if (NET.role === 'host' && NET.connected) NET.send({ type: 'pause', paused: true });
  } else if (G.state === 'paused') {
    G.state = 'playing';
    document.getElementById('pauseModal').classList.remove('active');
    if (NET.role === 'host' && NET.connected) NET.send({ type: 'pause', paused: false });
  }
}

function bindEvents() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-tab');
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + target));
      if (target === 'gear' && typeof renderGearTab === 'function') renderGearTab();
      else if (target === 'codex' && typeof renderCodexTab === 'function') renderCodexTab();
    });
  });
  document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const d = btn.getAttribute('data-diff');
      if (DIFFICULTIES[d]) { saveData.difficulty = d; persistSave(); renderLobby(); }
    });
  });
  document.getElementById('btnPickMain').addEventListener('click', () => { G.pickMode = 'main'; renderLobby(); });
  document.getElementById('btnPickPartner').addEventListener('click', () => { G.pickMode = 'partner'; renderLobby(); });
  document.getElementById('btnToggleAffix').addEventListener('click', () => { saveData.affixEnabled = !saveData.affixEnabled; persistSave(); renderLobby(); });
  document.getElementById('btnModeCampaign').addEventListener('click', () => { G.mode = 'campaign'; renderLobby(); });
  document.getElementById('btnModeBossRush').addEventListener('click', () => { G.mode = 'bossrush'; if (typeof ASSETS_LOADER !== 'undefined') ASSETS_LOADER.loadTier1B(true); renderLobby(); });
  document.getElementById('btnModeEndless').addEventListener('click', () => { G.mode = 'endless'; renderLobby(); });

  const btnQaBoss = document.getElementById('btnQaBoss');
  btnQaBoss.addEventListener('click', () => { G.qaBossJump = !G.qaBossJump; btnQaBoss.classList.toggle('on', G.qaBossJump); btnQaBoss.textContent = G.qaBossJump ? '⚡ 滿怒直達魔王：開' : '⚡ 滿怒直達魔王'; });
  const btnQaGod = document.getElementById('btnQaGod');
  btnQaGod.addEventListener('click', () => { G.qaGod = !G.qaGod; btnQaGod.classList.toggle('on', G.qaGod); btnQaGod.textContent = G.qaGod ? '🛡️ 無敵測試：開' : '🛡️ 無敵測試：關'; });
  const btnQaSpeed = document.getElementById('btnQaSpeed');
  btnQaSpeed.addEventListener('click', () => { G.qaSpeed = !G.qaSpeed; btnQaSpeed.classList.toggle('on', G.qaSpeed); btnQaSpeed.textContent = G.qaSpeed ? '⏩ 1.5x 加速：開' : '⏩ 1.5x 加速：關'; });

  document.getElementById('btnStartGame').addEventListener('click', () => startGame(false));
  document.getElementById('btnBgmNextLobby').addEventListener('click', () => audio.nextJukebox());
  document.getElementById('btnBgmNextBattle').addEventListener('click', () => audio.nextJukebox());
  document.getElementById('btnMuteLobby').addEventListener('click', () => audio.toggleMute());
  document.getElementById('btnMuteBattle').addEventListener('click', () => audio.toggleMute());
  document.getElementById('btnPause').addEventListener('click', togglePause);
  document.getElementById('btnResume').addEventListener('click', togglePause);
  document.getElementById('btnBackLobby').addEventListener('click', returnToLobby);
  document.getElementById('btnRogueConfirm').addEventListener('click', confirmRogueAndAdvance);
  document.getElementById('btnPrepLaunch').addEventListener('click', launchNextStageFromPrep);
  document.getElementById('btnRogueSkipPrep').addEventListener('click', () => {
    document.getElementById('rogueModal').classList.remove('active');
    G.gold += Math.round(140 * getComboRankInfo(G.maxComboRun).honorMul);
    openPrepCamp();
  });
  document.getElementById('btnPrepToLobby').addEventListener('click', () => {
    returnToLobby();
    showToast('🏰 已帶回軍功並進入主整備大廳！下一關已解鎖就緒');
  });

  document.getElementById('btnPauseBoss').addEventListener('click', () => {
    togglePause();
    if (G.mode === 'endless') { showToast('⚠️ 無盡模式每 3 波自動降臨魔王'); return; }
    if (G.bossSpawned && G.enemies.some(e => e.kind === 'boss' && !e.dead)) { showToast('⚠️ 魔王已在場上！'); return; }
    jumpDirectToBoss();
  });
  document.getElementById('btnPauseNext').addEventListener('click', () => {
    togglePause();
    if (G.mode === 'bossrush' && G.bossRushIdx < G.bossRushList.length - 1) { G.bossRushIdx++; initStage(true); }
    else if (G.mode === 'campaign' && G.stageIdx < STAGES.length - 1) { G.stageIdx++; initStage(true); }
    else { showToast('⚠️ 已達最後一關或無盡模式無法跳關'); }
  });
  document.getElementById('btnPauseGod').addEventListener('click', () => { G.qaGod = !G.qaGod; showToast(G.qaGod ? '🛡️ 無敵測試已開啟' : '🛡️ 無敵測試已關閉'); });
  document.getElementById('btnStance').addEventListener('click', toggleStance);
  document.getElementById('btnTaunt').addEventListener('click', triggerTaunt);
  document.getElementById('btnMerchantBuy').addEventListener('click', confirmMerchantBuy);
  document.getElementById('btnMerchantSkip').addEventListener('click', skipMerchant);
  document.getElementById('btnPauseUnstuck').addEventListener('click', () => { togglePause(); rescueStuckEnemies(); });
  document.getElementById('btnPauseHeal').addEventListener('click', () => {
    if (G.player) { G.player.hp = G.player.maxHp; G.player.mp = G.player.maxMp; G.player.rage = G.player.maxRage; updateHudDom(true); showToast('🍖 已補滿血魔與無雙！'); }
  });

  document.getElementById('btnRetryStage').addEventListener('click', retryCurrentStage);
  document.getElementById('btnResultLobby').addEventListener('click', returnToLobby);
  const btnHost = document.getElementById('btnHostCreate');
  if (btnHost) btnHost.addEventListener('click', () => NET.hostRoom());
  const btnCopy = document.getElementById('btnCopyRoom');
  if (btnCopy) btnCopy.addEventListener('click', () => {
    if (!NET.roomCode) return;
    const inviteUrl = (typeof buildRoomInviteUrl === 'function') ? buildRoomInviteUrl(NET.roomCode) : NET.roomCode;
    copyTextSafe(inviteUrl);
    showToast(`📋 已複製雙人邀請連結（房號 ${NET.roomCode}）！`);
  });
  const btnShareRoom = document.getElementById('btnShareRoom');
  if (btnShareRoom) btnShareRoom.addEventListener('click', () => {
    shareRoomInvite(NET.roomCode);
  });
  const roomQrCanvas = document.getElementById('roomQrCanvas');
  if (roomQrCanvas) roomQrCanvas.addEventListener('click', () => {
    const qrWrap = document.getElementById('hostQrWrap');
    const qrHint = document.getElementById('hostQrHint');
    if (!qrWrap) return;
    const expanded = qrWrap.classList.toggle('expanded');
    if (qrHint) qrHint.textContent = expanded ? '點擊 QR Code 還原大小' : '同桌好友直接用手機相機掃描即可一鍵進房';
  });
  const bTabDir = document.getElementById('netTabDirectBtn');
  if (bTabDir) bTabDir.addEventListener('click', () => switchCoopTab('direct'));
  const bTabRm = document.getElementById('netTabRoomBtn');
  if (bTabRm) bTabRm.addEventListener('click', () => switchCoopTab('room'));
  const btnRtcOffer = document.getElementById('btnRtcCreateOffer');
  if (btnRtcOffer) btnRtcOffer.addEventListener('click', () => NET.rtcCreateOffer());
  const btnRtcCopyOffer = document.getElementById('btnRtcCopyOffer');
  if (btnRtcCopyOffer) btnRtcCopyOffer.addEventListener('click', () => {
    const ta = document.getElementById('rtcOfferOut');
    if (ta && ta.value) { copyTextSafe(ta.value); showToast('📋 已複製邀請碼！快傳給隊友貼上！'); }
    else showToast('請先按「1. 產生邀請碼」');
  });
  const btnRtcCopyAnswer = document.getElementById('btnRtcCopyAnswer');
  if (btnRtcCopyAnswer) btnRtcCopyAnswer.addEventListener('click', () => {
    const ta = document.getElementById('rtcAnswerOut');
    if (ta && ta.value) { copyTextSafe(ta.value); showToast('📋 已複製回應碼！快傳回給房主！'); }
    else showToast('請先產生回應碼');
  });
  const btnRtcAccOffer = document.getElementById('btnRtcAcceptOffer');
  if (btnRtcAccOffer) btnRtcAccOffer.addEventListener('click', () => {
    const ta = document.getElementById('rtcOfferIn');
    NET.rtcAcceptOffer(ta ? ta.value : '');
  });
  const btnRtcAccAns = document.getElementById('btnRtcAcceptAnswer');
  if (btnRtcAccAns) btnRtcAccAns.addEventListener('click', () => {
    const ta = document.getElementById('rtcAnswerIn');
    NET.rtcAcceptAnswer(ta ? ta.value : '');
  });
  const btnJoin = document.getElementById('btnJoinRoom');
  if (btnJoin) btnJoin.addEventListener('click', () => {
    const inp = document.getElementById('inputJoinCode');
    NET.joinRoom(inp ? inp.value : '');
  });
  const btnLeave = document.getElementById('btnLeaveCoop');
  if (btnLeave) btnLeave.addEventListener('click', () => NET.disconnect());
  const btnAiCoop = document.getElementById('btnAiCoopToggle');
  if (btnAiCoop) btnAiCoop.addEventListener('click', () => {
    G.aiCoopSim = !G.aiCoopSim;
    btnAiCoop.classList.toggle('on', G.aiCoopSim);
    btnAiCoop.textContent = G.aiCoopSim ? '🤖 單人模擬雙打（AI 隊友常駐＋3.5× 雙打難度）：開' : '🤖 單人模擬雙打（AI 隊友常駐＋3.5× 雙打難度）：關';
    showToast(G.aiCoopSim ? '🤖 已啟用 AI 雙打模式（3.5× 難度倍增）！' : '已切回單人模式');
    renderLobby();
  });
  setupTouchControls();
  const btnLocalTab = document.getElementById('btnLocalTabCoop');
  if (btnLocalTab) btnLocalTab.addEventListener('click', () => NET.startLocalTabCoop());
  const btnFsL = document.getElementById('btnFullscreenLobby');
  const btnFsB = document.getElementById('btnFullscreenBattle');
  if (btnFsL) btnFsL.addEventListener('click', toggleFullscreen);
  if (btnFsB) btnFsB.addEventListener('click', toggleFullscreen);
  const btnShare = document.getElementById('btnShareGuide');
  const shareModal = document.getElementById('shareModal');
  const btnCloseShare = document.getElementById('btnCloseShareModal');
  const btnCopyShare = document.getElementById('btnCopyShareUrl');
  if (btnShare && shareModal) btnShare.addEventListener('click', () => shareModal.classList.add('active'));
  if (btnCloseShare && shareModal) btnCloseShare.addEventListener('click', () => shareModal.classList.remove('active'));
  if (btnCopyShare) {
    btnCopyShare.addEventListener('click', () => {
      const href = (typeof location !== 'undefined' && location.href && /^https?:/i.test(location.href))
        ? (location.href.includes('openExternalBrowser=1') ? location.href : location.href + (location.href.includes('?') ? '&' : '?') + 'openExternalBrowser=1')
        : 'https://deathknight12344-collab.github.io/wow-azeroth-warriors/?openExternalBrowser=1';
      copyTextSafe(href);
      showToast('📋 已複製 LINE 外部瀏覽器分享連結！');
    });
  }
  const btnResume = document.getElementById('btnResumeRun');
  const btnDiscard = document.getElementById('btnDiscardRun');
  if (btnResume) btnResume.addEventListener('click', () => restoreRunCheckpoint());
  if (btnDiscard) btnDiscard.addEventListener('click', () => { clearRunCheckpoint(); updateResumeBanner(); showToast('已清除中斷存檔'); });
  const btnInviteJoin = document.getElementById('btnInviteOneClickJoin');
  const btnInviteClose = document.getElementById('btnInviteModalClose');
  const inviteModal = document.getElementById('roomInviteModal');
  if (btnInviteJoin) {
    btnInviteJoin.addEventListener('click', () => {
      if (inviteModal) inviteModal.classList.remove('active');
      audio.unlock();
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-tab') === 'coop'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-coop'));
      switchCoopTab('room');
      const inp = document.getElementById('inputJoinCode');
      const code = inp ? inp.value : '';
      if (code) NET.joinRoom(code);
    });
  }
  if (btnInviteClose) {
    btnInviteClose.addEventListener('click', () => {
      if (inviteModal) inviteModal.classList.remove('active');
    });
  }
  const btnAutoEq = document.getElementById('btnAutoEquip');
  if (btnAutoEq) {
    btnAutoEq.addEventListener('click', () => {
      const changed = autoEquipBestGear();
      if (changed > 0) {
        audio.playSfx('sfx_loot_levelup');
        showToast(`⚡ 已一鍵換上 ${changed} 件最強裝備！`);
      } else {
        showToast('✅ 目前已穿戴最強裝備！');
      }
      renderLobby();
    });
  }
  const btnSalLow = document.getElementById('btnSalvageLow');
  if (btnSalLow) {
    btnSalLow.addEventListener('click', () => {
      const cands = (saveData.bag || []).filter(it => isLowRarityGear(it) && !(it.enhance > 0) && !it.locked);
      const keptEnh = (saveData.bag || []).filter(it => isLowRarityGear(it) && it.enhance > 0).length;
      const keptLocked = (saveData.bag || []).filter(it => isLowRarityGear(it) && it.locked && !(it.enhance > 0)).length;
      if (cands.length === 0) {
        const extra = [];
        if (keptEnh > 0) extra.push(`${keptEnh} 件已強化`);
        if (keptLocked > 0) extra.push(`${keptLocked} 件已鎖定`);
        showToast(extra.length > 0 ? `背包內無可分解的未強化／未鎖定藍白綠裝（已保留 ${extra.join('、')}）` : '背包內無可分解的藍白綠裝（已保留史詩／傳說）');
        return;
      }
      const okGo = (typeof confirm === 'function') ? confirm(`♻️ 確定要分解 ${cands.length} 件未強化且未鎖定的藍／白／綠裝嗎？\n（史詩／傳說、已強化 +N 與已鎖定 🔒 裝備不會被分解，此動作無法復原）`) : true;
      if (!okGo) return;
      const res = salvageLowRarityGear();
      if (res.count > 0) {
        audio.playSfx('sfx_reload_mag');
        selectedGearUid = null;
        showToast(`♻️ 已分解 ${res.count} 件藍白綠裝，獲得 ${res.stones} 顆強化石！`);
      } else {
        showToast('背包內無可分解的藍白綠裝（已保留史詩／傳說／已鎖定）');
      }
      renderLobby();
    });
  }

  // v2.4 背包篩選與排序
  document.querySelectorAll('.gear-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      gearBagFilter = btn.getAttribute('data-filter') || 'all';
      renderGearTab();
    });
  });
  document.querySelectorAll('.gear-sort-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      gearBagSort = btn.getAttribute('data-sort') || 'power';
      renderGearTab();
    });
  });

  // v2.4 手感頓幀震動開關與手機觸控滑桿
  const btnToggleImpact = document.getElementById('btnToggleImpact');
  if (btnToggleImpact) {
    btnToggleImpact.addEventListener('click', () => {
      updateUserSettings({ impactFeedback: !userSettings.impactFeedback });
      showToast(userSettings.impactFeedback ? '💥 已開啟打擊頓幀與鏡頭震動' : '已關閉打擊頓幀與鏡頭震動');
    });
  }
  const slScale = document.getElementById('sliderTouchScale');
  if (slScale) {
    const onScale = () => updateUserSettings({ touchScale: Number(slScale.value) });
    slScale.addEventListener('input', onScale);
    slScale.addEventListener('change', onScale);
  }
  const slOp = document.getElementById('sliderTouchOpacity');
  if (slOp) {
    const onOp = () => updateUserSettings({ touchOpacity: Number(slOp.value) });
    slOp.addEventListener('input', onOp);
    slOp.addEventListener('change', onOp);
  }
  const btnResetSet = document.getElementById('btnResetSettings');
  if (btnResetSet) {
    btnResetSet.addEventListener('click', () => {
      updateUserSettings({ impactFeedback: true, touchScale: 100, touchOpacity: 85 });
      showToast('↺ 已還原手感與觸控預設值');
    });
  }

  // v2.4 跨機存檔轉移碼
  const btnExportSave = document.getElementById('btnExportSaveCode');
  if (btnExportSave) {
    btnExportSave.addEventListener('click', () => {
      const code = exportSaveTransferCode();
      const outEl = document.getElementById('saveTransferOut');
      if (outEl) outEl.value = code;
      copyTextSafe(code);
      showToast('💾 已產生並複製 WOW24: 存檔轉移碼！');
    });
  }
  const btnImportSave = document.getElementById('btnImportSaveCode');
  if (btnImportSave) {
    btnImportSave.addEventListener('click', () => {
      const inEl = document.getElementById('saveTransferIn');
      const code = inEl ? inEl.value.trim() : '';
      if (!code) {
        showToast('請先貼上 WOW24: 存檔轉移碼');
        return;
      }
      const okGo = (typeof confirm === 'function')
        ? confirm('💾 確定要以貼上的存檔轉移碼覆蓋目前存檔嗎？\n（建議先備份目前存檔碼，匯入失敗不會覆蓋原存檔）')
        : true;
      if (!okGo) return;
      const res = importSaveTransferCode(code);
      if (res.ok) {
        if (inEl) inEl.value = '';
        audio.playSfx('sfx_loot_levelup');
        renderLobby();
        showToast('✅ 存檔還原成功！已同步更新所有進度與裝備！');
      } else {
        showToast(`❌ 匯入失敗：${res.error}`);
      }
    });
  }

  // v2.4 卸下榮耀稱號
  const btnUnequipTitle = document.getElementById('btnUnequipTitle');
  if (btnUnequipTitle) {
    btnUnequipTitle.addEventListener('click', () => {
      equipTitle('');
      renderLobby();
      showToast('已卸下榮耀稱號');
    });
  }
}

async function shareRoomInvite(code) {
  const roomCode = String(code || (typeof NET !== 'undefined' ? NET.roomCode : '') || '').replace(/\D/g, '').slice(0, 4);
  const inviteUrl = (typeof buildRoomInviteUrl === 'function') ? buildRoomInviteUrl(roomCode) : '';
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: '魔獸經典團本：艾澤拉斯無雙',
        text: `快來一起打團本！房號：${roomCode}`,
        url: inviteUrl
      });
      return { ok: true, method: 'share', url: inviteUrl };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { ok: false, method: 'cancelled', url: inviteUrl };
      }
      copyTextSafe(inviteUrl);
      showToast('已複製邀請網址，可直接貼到 LINE！');
      return { ok: true, method: 'clipboard_fallback', url: inviteUrl };
    }
  }
  copyTextSafe(inviteUrl);
  showToast('已複製邀請網址，可直接貼到 LINE！');
  return { ok: true, method: 'clipboard', url: inviteUrl };
}


function updateFullscreenButtons() {
  const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement);
  const bL = document.getElementById('btnFullscreenLobby');
  const bB = document.getElementById('btnFullscreenBattle');
  if (bL) bL.textContent = isFs ? '🗗 退出全螢幕' : '⛶ 全螢幕';
  if (bB) bB.textContent = isFs ? '🗗' : '⛶';
}

async function toggleFullscreen() {
  const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement);
  try {
    if (!isFs) {
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
      if (req) {
        await req.call(el);
        if (screen && screen.orientation && screen.orientation.lock) {
          screen.orientation.lock('landscape').catch(() => {});
        }
        updateFullscreenButtons();
        showToast('⛶ 已進入全螢幕橫屏模式！');
        return;
      }
    } else {
      const ex = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      if (ex) {
        await ex.call(document);
        updateFullscreenButtons();
        return;
      }
    }
  } catch (e) {}
  showToast('📱 此瀏覽器限制全螢幕：iPhone 請點「分享 → 加入主畫面」；LINE 請點右上「以外部瀏覽器開啟」！');
}


function updateResumeBanner() {
  const banner = document.getElementById('resumeBanner');
  const txt = document.getElementById('resumeBannerText');
  if (!banner) return;
  const ck = loadRunCheckpoint();
  if (ck) {
    const st = STAGES[Math.min(STAGES.length - 1, Math.max(0, ck.stageIdx || 0))];
    if (txt) txt.textContent = `⚡ 偵測到中斷戰局：第 ${st.id} 關・${st.name}（區域 ${Math.min(8, (ck.waveIndex || 0) + 1)}/8｜擊殺 ${ck.kills || 0}），點擊無縫接關！`;
    banner.classList.add('active');
  } else {
    banner.classList.remove('active');
  }
}


// ================= v2.0 兩段式啟動流程與全域驗收介面 =================
async function bootApp() {
  loadSave();
  loadSettings();
  applyTouchSettingsToDom();
  bindEvents();

  const loadScreen = document.getElementById('assetLoadingScreen');
  const barFill = document.getElementById('loadingBarFill');
  const statusTxt = document.getElementById('loadingStatusText');
  const detailTxt = document.getElementById('loadingDetailText');

  if (typeof ASSETS_LOADER !== 'undefined' && typeof ASSETS_LOADER.loadTier0 === 'function') {
    await ASSETS_LOADER.loadTier0((done, total, pack) => {
      const pct = total > 0 ? Math.round((done / total) * 100) : 100;
      if (barFill) barFill.style.width = pct + '%';
      if (statusTxt) statusTxt.textContent = '正在載入艾澤拉斯核心素材… ' + pct + '%';
      if (detailTxt && pack) {
        detailTxt.textContent = '已就緒 ' + done + '/' + total + '｜' + pack.id + ' ' + pack.label;
      }
    });
  }

  if (loadScreen) loadScreen.classList.remove('active');
  const lobby = document.getElementById('lobbyScreen');
  if (lobby && G.state === 'lobby') lobby.classList.add('active');

  renderLobby();
  updateResumeBanner();

  // Tier 1A 大廳背景靜默預載，完成後接續靜默預載 Tier 1B（含第 2 關奧妮克希亞巢穴等 #45 團本長景）
  if (typeof ASSETS_LOADER !== 'undefined' && typeof ASSETS_LOADER.loadTier1A === 'function') {
    ASSETS_LOADER.loadTier1A().then(() => {
      if (G.state === 'lobby') renderLobby();
      if (typeof ASSETS_LOADER.loadTier1B === 'function') {
        ASSETS_LOADER.loadTier1B(false).catch(() => {});
      }
    }).catch(() => {});
  }

  // LINE 一鍵直連入房 ?room=XXXX 偵測
  if (typeof NET !== 'undefined' && typeof NET.checkUrlRoomParam === 'function') {
    NET.checkUrlRoomParam();
  }

  // 啟動大廳真實雙曲輪播（自動處理瀏覽器自動播放限制）
  if (typeof audio !== 'undefined' && typeof audio.playLobbyBgm === 'function') {
    audio.playLobbyBgm();
  }

  const _bootCk = loadRunCheckpoint();
  if (_bootCk && _bootCk.autoResume && (Date.now() - _bootCk.ts) <= 8000) {
    restoreRunCheckpoint();
  }
  if (typeof rafId !== 'undefined' && rafId) cancelAnimationFrame(rafId);
  if (typeof requestAnimationFrame === 'function' && typeof loop === 'function') {
    rafId = requestAnimationFrame(loop);
  }
}

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('load', () => { bootApp(); });
}

if (typeof window !== 'undefined') {
  window.__WOW_ARCADE__ = {
    BUILD_VERSION, ASSET_VER, ASSETS_BASE, ASSET_TIERS, BGM_MP3_MAP, ASSETS_LOADER,
    HEROES, STAGES, ROGUE_POOL, NET, switchCoopTab, buildRoomInviteUrl,
    damageEnemy, CUSTOM_WOW_TRACKS, JUKEBOX_IDS, REAL_JUKEBOX_IDS, LOBBY_BGM_KEYS,
    G, saveData, startGame, retryCurrentStage, returnToLobby, spawnWave, spawnEndlessWave,
    triggerPlayerAction, triggerAllyStrike, jumpDirectToBoss, executePlayerStrike,
    onStageCleared, openRogueModal, renderRogueModal, confirmRogueAndAdvance,
    openPrepCamp, buyPrepItem, launchNextStageFromPrep, SHOP_WEAPONS, SHOP_SKILLS,
    openMerchantModal, confirmMerchantBuy, skipMerchant,
    toggleStance, triggerTaunt, rescueStuckEnemies, resetInputs, audio,
    WAVE_TRIGGERS, SKILL_CDS, getCoopScale, triggerHeroAction, updateAiCoopBuddy,
    renderLobby, update, render, updateHudDom, bootApp,
    RUN_CKPT_KEY, saveRunCheckpoint, loadRunCheckpoint, clearRunCheckpoint, restoreRunCheckpoint,
    GEAR_RARITIES, GEAR_SLOTS, GEAR_SETS, RARITY_ORDER, ADVENTURER_QUEST_POOL,
    generateGearItem, rollLootRarity, addGearToBag, equipGearItem, unequipGearSlot,
    autoEquipBestGear, enhanceGearItem, getEnhanceCost, salvageSingleGear, salvageLowRarityGear,
    computeEquippedBonuses, getGearEffectiveStats, getGearPowerScore,
    getHeroRpgInfo, grantHeroRpgExp, generateBattleQuests,
    generateStageObstacles, resolveObstacleCollision, spawnGearDrop, renderGearTab,
    BOSS_MECHANICS, triggerBossSignatureMechanic, triggerAzerothResonance,
    computeCoopMvp, buildCoopMvpHtml, triggerRandomCorridorEncounter, damageCaptiveCage,
    // v2.2.1
    isPointInSolidObstacle, findFreeSpawnSpot, loadSave, normalizeGearItem, STORAGE_KEY, SAVE_VERSION,
    finishRun, togglePause, isLowRarityGear, BAG_MAX_SIZE,
    // v2.2.2
    buildHostSnapshot, updateClientHudDom, handleCoopDisconnect, computeAiHazardAvoidance, drawResonanceAndFlashOverlay,
    // v2.3
    ICE_SERVERS, PEER_CONNECT_TIMEOUT_MS, encodeQrMatrix, renderRoomQrToCanvas,
    shareRoomInvite, toggleGearLock, compareGearStats,
    // v2.4
    TRANSFER_CODE_PREFIX, exportSaveTransferCode, importSaveTransferCode, normalizeSaveObject,
    getReforgeCost, rollReforgePreview, applyReforge, getPendingReforge, getFilteredSortedBag,
    BOSS_CODEX, HONOR_TITLES, recordBossKill, checkAndUnlockTitles, equipTitle, getEquippedTitleDef,
    renderCodexTab, SETTINGS_KEY, userSettings, loadSettings, saveSettings, updateUserSettings,
    applyTouchSettingsToDom, triggerImpactFeedback, decayImpactFeedback,
    // v2.4.1 / v2.4.2
    escapeHtml: typeof escapeHtml === 'function' ? escapeHtml : undefined,
    sanitizeGearName: typeof sanitizeGearName === 'function' ? sanitizeGearName : undefined,
    resetImpactFeedback: typeof resetImpactFeedback === 'function' ? resetImpactFeedback : undefined
  };
}
