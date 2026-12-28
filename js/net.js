'use strict';

// ================= PeerJS 雙人連線模組（v1.8 整併） =================
function copyTextSafe(txt) {
  if (!txt) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).catch(() => {});
      return true;
    }
  } catch (e) {}
  try {
    const ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch (e) {}
  return false;
}

// v2.3：集中管理 ICE 伺服器清單（STUN＋可選自訂 TURN 中繼擴充入口）
const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' }
  // 可選：若跨電信商 NAT 穿透受限，可於下方取消註解填入自訂 TURN 中繼伺服器：
  // {
  //   urls: 'turn:your-turn-server.example.com:3478',
  //   username: 'YOUR_TURN_USER',
  //   credential: 'YOUR_TURN_PASSWORD'
  // }
];

const ICE_CONFIG = {
  iceCandidatePoolSize: 4,
  iceServers: ICE_SERVERS
};

const PEER_CONNECT_TIMEOUT_MS = 10000;
const PEER_TIMEOUT_MSG = '跨網 NAT 連線較慢，建議改連同一 Wi-Fi，或改用下方『零伺服器直連碼』';

function switchCoopTab(tab) {
  const isDirect = (tab === 'direct');
  const bDir = document.getElementById('netTabDirectBtn');
  const bRm = document.getElementById('netTabRoomBtn');
  const pDir = document.getElementById('netDirectPanel');
  const pRm = document.getElementById('netRoomPanel');
  if (bDir) bDir.classList.toggle('btn-primary', isDirect);
  if (bRm) bRm.classList.toggle('btn-primary', !isDirect);
  if (pDir) pDir.style.display = isDirect ? '' : 'none';
  if (pRm) pRm.style.display = isDirect ? 'none' : '';
}

const NET = {
  ICE_SERVERS,
  role: 'solo', // 'solo' | 'host' | 'client'
  transport: 'none', // 'none' | 'peerjs' | 'webrtc'
  peer: null,
  conn: null,
  rtcPc: null,
  rtcDc: null,
  bc: null,
  roomCode: '',
  connected: false,
  p2HeroId: 'hero_dk',
  p2Input: { ix: 0, iy: 0 },
  lastSyncTime: 0,
  lastInputSendTime: 0,
  lastSentIx: 0,
  lastSentIy: 0,
  connectTimer: null,
  remoteSnapshot: null,
  pingTimer: null,
  lastPingSent: 0,
  pingMs: 0,

  isCoopActive() {
    return (this.role === 'host' && this.connected) || (this.role === 'client' && this.connected) || G.aiCoopSim;
  },

  updateStatusUi(msg, color) {
    const el = document.getElementById('coopStatusText');
    if (el) { el.textContent = msg; el.style.color = color || 'var(--muted)'; }
    const leaveBtn = document.getElementById('btnLeaveCoop');
    if (leaveBtn) leaveBtn.style.display = (this.role !== 'solo' || this.peer || this.rtcPc) ? 'inline-block' : 'none';
    const pb = document.getElementById('coopPingBadge');
    if (pb) {
      pb.style.display = this.connected ? 'inline-block' : 'none';
      if (this.connected) pb.textContent = `📶 ${this.pingMs > 0 ? this.pingMs + ' ms' : '已直連'}`;
    }
  },

  _clearTimers() {
    if (this.pingTimer) { clearInterval(this.pingTimer); this.pingTimer = null; }
    if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
  },
  _ensurePeerJs(onReady, onFail) {
    if (typeof window.Peer !== 'undefined') { onReady(); return; }
    const urls = [
      'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
      'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'
    ];
    let idx = 0;
    const tryNext = () => {
      if (typeof window.Peer !== 'undefined') { onReady(); return; }
      if (idx >= urls.length) { onFail(); return; }
      const s = document.createElement('script');
      s.src = urls[idx++];
      s.async = true;
      s.onload = () => { if (typeof window.Peer !== 'undefined') onReady(); else tryNext(); };
      s.onerror = () => tryNext();
      document.head.appendChild(s);
    };
    tryNext();
  },

  _startHeartbeat() {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => {
      if (!this.connected) return;
      this.lastPingSent = Date.now();
      this.send({ type: 'ping', t: this.lastPingSent });
    }, 2500);
  },

  _startPeerTimeout() {
    if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
    this.connectTimer = setTimeout(() => {
      if (!this.connected && this.transport === 'peerjs') {
        this.updateStatusUi(PEER_TIMEOUT_MSG, '#fbbf24');
      }
    }, PEER_CONNECT_TIMEOUT_MS);
  },

  disconnect(silent) {
    this._clearTimers();
    try { if (this.conn) this.conn.close(); } catch (e) {}
    try { if (this.peer) this.peer.destroy(); } catch (e) {}
    try { if (this.rtcDc) this.rtcDc.close(); } catch (e) {}
    try { if (this.rtcPc) this.rtcPc.close(); } catch (e) {}
    try { if (this.bc) this.bc.close(); } catch (e) {}
    this.role = 'solo';
    this.transport = 'none';
    this.peer = null;
    this.conn = null;
    this.rtcPc = null;
    this.rtcDc = null;
    this.bc = null;
    this.connected = false;
    this.roomCode = '';
    this.remoteSnapshot = null;
    this.pingMs = 0;
    const rc = document.getElementById('hostRoomCode');
    if (rc) rc.textContent = '尚未建立房間';
    const cp = document.getElementById('btnCopyRoom');
    if (cp) cp.disabled = true;
    const sh = document.getElementById('btnShareRoom');
    if (sh) sh.disabled = true;
    const qrWrap = document.getElementById('hostQrWrap');
    if (qrWrap) {
      qrWrap.style.display = 'none';
      if (qrWrap.classList) qrWrap.classList.remove('expanded');
    }
    if (!silent) {
      this.updateStatusUi('目前模式：單人闖關（未連線）', 'var(--muted)');
      if (typeof renderLobby === 'function') renderLobby();
    }
  },

  // v2.2.2：統一斷線收尾入口（防重入：先清 connected/timers/p2Input 再委派 handleCoopDisconnect）
  _handleConnectionLost(isHost, reasonMsg) {
    const wasConnected = this.connected;
    const prevRole = this.role;
    this.connected = false;
    this._clearTimers();
    this.p2Input = { ix: 0, iy: 0 };
    if (reasonMsg) this.updateStatusUi(reasonMsg, '#ff8787');
    if (wasConnected) {
      const hostSide = (typeof isHost === 'boolean') ? isHost : (prevRole === 'host');
      if (typeof handleCoopDisconnect === 'function') handleCoopDisconnect(hostSide);
    }
  },

  _onPeerChannelOpen(isHost) {
    this._clearTimers();
    this.connected = true;
    this._startHeartbeat();
    if (isHost) {
      this.updateStatusUi(`🎉 P2 隊友已連線（${this.transport === 'webrtc' ? '零伺服器直連' : '房號 ' + this.roomCode}）！按右下角「⚔️ 開始出征」同步開戰！`, '#8ce99a');
      showToast('🎉 P2 隊友已連入！可隨時開戰！');
      this.send({ type: 'welcome', stage: saveData.selectedStage, hero: saveData.selectedHero, diff: saveData.difficulty });
    } else {
      this.updateStatusUi(`✅ 已連上房主（${this.transport === 'webrtc' ? '零伺服器直連' : '房號 ' + this.roomCode}）！等待房主按「⚔️ 開始出征」…`, '#8ce99a');
      showToast('✅ 已連上房主！');
      this.send({ type: 'hello', hero: saveData.selectedHero });
    }
    if (typeof renderLobby === 'function') renderLobby();
  },

  // ================= Track 1: 零伺服器直連碼（完全比照 SITE-19 v8.6） =================
  _encodeSignal(prefix, obj) {
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return prefix + b64;
  },
  _decodeSignal(prefix, str) {
    const raw = String(str || '');
    const re = new RegExp(prefix.replace('-', '\\-') + '[A-Za-z0-9_\\-\\s]+');
    const m = raw.match(re);
    const clean = (m ? m[0] : raw).trim().replace(/\s+/g, '');
    if (!clean.startsWith(prefix)) return null;
    try {
      let b64 = clean.slice(prefix.length).replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      return JSON.parse(decodeURIComponent(escape(atob(b64))));
    } catch (e) { return null; }
  },
  _waitIceComplete(pc, timeoutMs) {
    return new Promise((resolve) => {
      if (pc.iceGatheringState === 'complete') { resolve(); return; }
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      const timer = setTimeout(finish, timeoutMs || 4500);
      pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(timer); finish(); } };
      pc.onicecandidate = (e) => { if (!e.candidate) { clearTimeout(timer); finish(); } };
    });
  },
  startLocalTabCoop() {
    if (typeof BroadcastChannel === 'undefined') {
      this.updateStatusUi('❌ 此瀏覽器不支援本機雙分頁通道。', '#ff8787');
      return;
    }
    this.disconnect(true);
    const bc = new BroadcastChannel('wow-azeroth-coop-v12');
    this.bc = bc;
    this.transport = 'local';
    this.role = 'host';
    this.roomCode = 'LOCAL';
    this.updateStatusUi('🧪 本機雙分頁測試已啟動！請在同瀏覽器再開一個分頁並按「🧪 本機雙分頁測試」即可自動配對…', '#ffe066');
    bc.onmessage = (ev) => {
      const d = ev.data;
      if (!d || typeof d !== 'object') return;
      if (d.type === 'bc_seek' && this.role === 'host' && !this.connected) {
        bc.postMessage({ type: 'bc_ack' });
        this._onPeerChannelOpen(true);
        return;
      }
      if (d.type === 'bc_ack' && !this.connected) {
        this.role = 'client';
        this._onPeerChannelOpen(false);
        return;
      }
      if (this.role === 'host') this.handleHostReceive(d);
      else if (this.role === 'client') this.handleClientReceive(d);
    };
    bc.postMessage({ type: 'bc_seek' });
    showToast('🧪 本機雙分頁通道已開啟！');
  },
  _setupRtcChannel(dc, isHost) {
    this.rtcDc = dc;
    dc.onopen = () => this._onPeerChannelOpen(isHost);
    dc.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (isHost) this.handleHostReceive(data);
        else this.handleClientReceive(data);
      } catch (e) {}
    };
    dc.onclose = () => {
      this._handleConnectionLost(isHost, '⚠️ 雙機直連已斷開');
    };
  },
  async rtcCreateOffer() {
    if (typeof RTCPeerConnection === 'undefined') { this.updateStatusUi('❌ 此瀏覽器不支援 WebRTC 點對點連線。', '#ff8787'); return; }
    this.disconnect(true);
    this.role = 'host';
    this.transport = 'webrtc';
    this.updateStatusUi('⏳ 正在產生零伺服器邀請碼（約 2 秒）…', '#7dd3fc');
    try {
      const pc = new RTCPeerConnection(ICE_CONFIG);
      this.rtcPc = pc;
      const dc = pc.createDataChannel('wow-arcade-coop', { ordered: true });
      this._setupRtcChannel(dc, true);
      pc.oniceconnectionstatechange = () => {
        if (this.connected && (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'closed')) {
          this._handleConnectionLost(true, '⚠️ 雙機直連已中斷');
        } else if (pc.iceConnectionState === 'failed') {
          this.updateStatusUi('❌ NAT 穿透失敗，建議兩台手機連同一個 Wi-Fi 或開熱點再試！', '#ff8787');
        }
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await this._waitIceComplete(pc, 4500);
      const code = this._encodeSignal('WOWO-', { sdp: pc.localDescription.sdp, type: pc.localDescription.type });
      const ta = document.getElementById('rtcOfferOut');
      if (ta) ta.value = code;
      copyTextSafe(code);
      this.updateStatusUi('✅ 邀請碼（WOWO-）已產生並自動複製！請傳給隊友貼上，再將回應碼貼入下方！', '#69db7c');
      showToast('📋 已產生並複製邀請碼！');
    } catch (e) {
      this.updateStatusUi('❌ 產生邀請碼失敗：' + (e && e.message ? e.message : '未知錯誤'), '#ff8787');
    }
  },
  async rtcAcceptOffer(offerText) {
    const offerObj = this._decodeSignal('WOWO-', offerText);
    if (!offerObj || !offerObj.sdp) {
      this.updateStatusUi('⚠️ 邀請碼格式不正確，請確認完整複製以 WOWO- 開頭的字串！', '#ff8787');
      showToast('⚠️ 請貼上完整的 WOWO- 邀請碼！');
      return;
    }
    if (typeof RTCPeerConnection === 'undefined') { this.updateStatusUi('❌ 此瀏覽器不支援 WebRTC 點對點連線。', '#ff8787'); return; }
    this.disconnect(true);
    this.role = 'client';
    this.transport = 'webrtc';
    this.updateStatusUi('⏳ 正在解析邀請碼並產生回應碼（約 2 秒）…', '#7dd3fc');
    try {
      const pc = new RTCPeerConnection(ICE_CONFIG);
      this.rtcPc = pc;
      pc.ondatachannel = (ev) => this._setupRtcChannel(ev.channel, false);
      pc.oniceconnectionstatechange = () => {
        if (this.connected && (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'closed')) {
          this._handleConnectionLost(false, '⚠️ 雙機直連已中斷');
        } else if (pc.iceConnectionState === 'failed') {
          this.updateStatusUi('❌ NAT 穿透失敗，建議兩台手機連同一個 Wi-Fi 或開熱點再試！', '#ff8787');
        }
      };
      const Desc = (typeof RTCSessionDescription !== 'undefined') ? RTCSessionDescription : (x => x);
      await pc.setRemoteDescription(new Desc(offerObj));
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
      await this._waitIceComplete(pc, 4500);
      const code = this._encodeSignal('WOWA-', { sdp: pc.localDescription.sdp, type: pc.localDescription.type });
      const ta = document.getElementById('rtcAnswerOut');
      if (ta) ta.value = code;
      copyTextSafe(code);
      this.updateStatusUi('✅ 回應碼（WOWA-）已產生並自動複製！傳回給房主按「完成配對」即直連成功！', '#69db7c');
      showToast('📋 已複製回應碼，快傳回給房主！');
    } catch (e) {
      this.updateStatusUi('❌ 解析邀請碼失敗，請確認邀請碼未截斷。', '#ff8787');
    }
  },
  async rtcAcceptAnswer(answerText) {
    if (!this.rtcPc || this.role !== 'host') {
      this.updateStatusUi('⚠️ 請先按「1. 產生邀請碼」再貼入隊友的回應碼！', '#ff8787');
      return;
    }
    const ansObj = this._decodeSignal('WOWA-', answerText);
    if (!ansObj || !ansObj.sdp) {
      this.updateStatusUi('⚠️ 回應碼格式不正確，請確認完整複製以 WOWA- 開頭的字串！', '#ff8787');
      showToast('⚠️ 請貼上完整的 WOWA- 回應碼！');
      return;
    }
    this.updateStatusUi('⏳ 正在建立雙機點對點直連…', '#7dd3fc');
    try {
      const Desc = (typeof RTCSessionDescription !== 'undefined') ? RTCSessionDescription : (x => x);
      await this.rtcPc.setRemoteDescription(new Desc(ansObj));
    } catch (e) {
      this.updateStatusUi('❌ 配對失敗，請雙方重新產生一次邀請碼。', '#ff8787');
    }
  },

  // ================= Track 2: 4 碼數字房號（PeerJS，完全比照 SITE-19 v8.6） =================
  _bindPeerConn(conn, isHost) {
    this.conn = conn;
    conn.on('open', () => this._onPeerChannelOpen(isHost));
    conn.on('data', (data) => {
      if (isHost) this.handleHostReceive(data);
      else this.handleClientReceive(data);
    });
    conn.on('close', () => {
      this._handleConnectionLost(isHost, '⚠️ 隊友已斷開連線');
    });
    conn.on('error', () => {
      this.updateStatusUi('⚠️ 房號連線異常，建議改用「📋 零伺服器直連碼」分頁！', '#ff8787');
    });
  },
  // v2.2.1：房號模式依賴外部 PeerJS（跨域 CDN，Service Worker 不快取），離線時明確提示改用直連碼／本機雙分頁
  _isOffline() {
    return (typeof navigator !== 'undefined' && navigator.onLine === false);
  },
  _notifyOfflineRoom() {
    this.updateStatusUi('📴 目前離線：「4 碼房號」需要網路與 PeerJS 模組，請連線後再試，或改用「📋 零伺服器直連碼」（同 Wi-Fi 可離線）／「🧪 本機雙分頁測試」', '#fbbf24');
    showToast('📴 離線中：房號連線不可用，請改用直連碼或本機雙分頁測試');
    if (typeof switchCoopTab === 'function') switchCoopTab('direct');
  },
  hostRoom() {
    if (this._isOffline()) { this._notifyOfflineRoom(); return; }
    if (typeof window.Peer === 'undefined') {
      this.updateStatusUi('⏳ 正在載入 PeerJS 房號模組…', '#7dd3fc');
      this._ensurePeerJs(() => this.hostRoom(), () => {
        this.updateStatusUi('⚠️ 無法載入房號模組（可能被網路阻擋），已自動切換至「📋 零伺服器直連碼」！', '#ff8787');
        switchCoopTab('direct');
      });
      return;
    }
    this.disconnect(true);
    const code = String(1000 + Math.floor(Math.random() * 9000));
    this.role = 'host';
    this.transport = 'peerjs';
    this.roomCode = code;
    this.updateStatusUi('⏳ 正在建立合作房間 ' + code + '…', '#7dd3fc');
    this._startPeerTimeout();
    try {
      const peer = new window.Peer('wow-ar-' + code, { debug: 0, secure: true, config: ICE_CONFIG });
      this.peer = peer;
      peer.on('open', () => {
        if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
        const rc = document.getElementById('hostRoomCode');
        if (rc) rc.textContent = `房號：${code}`;
        const cp = document.getElementById('btnCopyRoom');
        if (cp) cp.disabled = false;
        const sh = document.getElementById('btnShareRoom');
        if (sh) sh.disabled = false;
        const qrWrap = document.getElementById('hostQrWrap');
        if (qrWrap) {
          qrWrap.style.display = 'flex';
          if (qrWrap.classList) qrWrap.classList.remove('expanded');
        }
        const qrTag = document.getElementById('hostQrRoomTag');
        if (qrTag) qrTag.textContent = `房號 ${code}`;
        const qrHint = document.getElementById('hostQrHint');
        if (qrHint) qrHint.textContent = '同桌好友直接用手機相機掃描即可一鍵進房';
        const qrCanvas = document.getElementById('roomQrCanvas');
        if (qrCanvas && typeof renderRoomQrToCanvas === 'function') {
          try { renderRoomQrToCanvas(qrCanvas, buildRoomInviteUrl(code)); } catch (e) {}
        }
        this.updateStatusUi(`📡 房間 ${code} 已建立！請隊友掃碼或輸入 ${code} 加入`, '#ffe066');
        showToast(`📡 房間 ${code} 已建立！`);
      });
      peer.on('connection', (conn) => {
        this._startPeerTimeout();
        this._bindPeerConn(conn, true);
      });
      peer.on('error', (err) => {
        if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
        const t = err && err.type ? err.type : 'server-error';
        this.updateStatusUi(`❌ 房號伺服器被阻擋或忙碌（${t}），請改用「📋 零伺服器直連碼」！`, '#ff8787');
      });
    } catch (e) {
      if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
      this.updateStatusUi('❌ 無法連接房號伺服器，請改用「📋 零伺服器直連碼」！', '#ff8787');
    }
  },
  joinRoom(rawCode) {
    const code = String(rawCode || '').replace(/\D/g, '').slice(0, 4);
    if (code.length < 4) {
      this.updateStatusUi('⚠️ 請輸入完整的 4 碼數字房號！', '#ff8787');
      showToast('⚠️ 請輸入 4 碼數字房號！');
      return;
    }
    if (this._isOffline()) { this._notifyOfflineRoom(); return; }
    if (typeof window.Peer === 'undefined') {
      this.updateStatusUi('⏳ 正在載入 PeerJS 房號模組…', '#7dd3fc');
      this._ensurePeerJs(() => this.joinRoom(code), () => {
        this.updateStatusUi('⚠️ 無法載入房號模組（可能被網路阻擋），已自動切換至「📋 零伺服器直連碼」！', '#ff8787');
        switchCoopTab('direct');
      });
      return;
    }
    this.disconnect(true);
    this.role = 'client';
    this.transport = 'peerjs';
    this.roomCode = code;
    this.updateStatusUi('⏳ 正在連線至房間 ' + code + '…', '#7dd3fc');
    this._startPeerTimeout();
    try {
      const peer = new window.Peer(undefined, { debug: 0, secure: true, config: ICE_CONFIG });
      this.peer = peer;
      peer.on('open', () => {
        const conn = peer.connect('wow-ar-' + code, { reliable: true });
        this._bindPeerConn(conn, false);
      });
      peer.on('error', (err) => {
        if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
        const t = err && err.type ? err.type : 'server-error';
        this.updateStatusUi(`❌ 找不到房間 ${code}（${t}），建議改用「📋 零伺服器直連碼」！`, '#ff8787');
      });
    } catch (e) {
      if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
      this.updateStatusUi('❌ 無法連線房號伺服器，請改用「📋 零伺服器直連碼」！', '#ff8787');
    }
  },

  send(obj) {
    if (!this.connected) return;
    try {
      if (this.bc) { this.bc.postMessage(obj); return; }
      if (this.rtcDc && this.rtcDc.readyState === 'open') { this.rtcDc.send(JSON.stringify(obj)); return; }
      if (this.conn && this.conn.open) { this.conn.send(obj); return; }
    } catch (e) {}
  },

  handleHostReceive(d) {
    if (!d || typeof d !== 'object') return;
    if (d.type === 'ping') { this.send({ type: 'pong', t: d.t }); return; }
    if (d.type === 'pong') {
      this.pingMs = Math.max(1, Math.round((Date.now() - (d.t || this.lastPingSent)) / 2));
      const pb = document.getElementById('coopPingBadge');
      if (pb && this.connected) pb.textContent = `📶 ${this.pingMs} ms`;
      return;
    }
    if (d.type === 'hello' && HEROES.some(h => h.id === d.hero)) {
      this.p2HeroId = d.hero;
      showToast(`P2 隊友選擇了 ${HEROES.find(h => h.id === d.hero).name}`);
    } else if (d.type === 'input') {
      this.p2Input.ix = Number(d.ix) || 0;
      this.p2Input.iy = Number(d.iy) || 0;
    } else if (d.type === 'pause_req') {
      // v2.2.1：Client 暫停／繼續請求交由 Host 統一處理（避免 Client 本地暫停而 Host 繼續跑）
      if (G.state === 'playing' || G.state === 'paused') togglePause();
    } else if (d.type === 'act' && G.player2) {
      triggerHeroAction(G.player2, d.act);
    }
  },

  handleClientReceive(d) {
    if (!d || typeof d !== 'object') return;
    if (d.type === 'ping') { this.send({ type: 'pong', t: d.t }); return; }
    if (d.type === 'pong') {
      this.pingMs = Math.max(1, Math.round((Date.now() - (d.t || this.lastPingSent)) / 2));
      const pb = document.getElementById('coopPingBadge');
      if (pb && this.connected) pb.textContent = `📶 ${this.pingMs} ms`;
      return;
    }
    if (d.type === 'welcome') {
      this.send({ type: 'hello', hero: saveData.selectedHero });
    } else if (d.type === 'start' || d.type === 'stage') {
      G.stageIdx = d.stageIdx || 0;
      G.mode = d.mode || 'campaign';
      document.getElementById('lobbyScreen').classList.remove('active');
      document.getElementById('resultModal').classList.remove('active');
      document.getElementById('pauseModal').classList.remove('active');
      document.getElementById('rogueModal').classList.remove('active');
      document.getElementById('prepModal').classList.remove('active');
      document.getElementById('battleHud').classList.add('active');
      document.getElementById('touchControls').classList.add('active');
      G.state = 'playing';
      const st = currentStageDef();
      const stTitle = document.getElementById('hudStageTitle');
      if (stTitle && st) stTitle.textContent = `第 ${st.id} 關｜${st.name}（雙人連線）`;
      audio.playRealBgm(st ? (st.realBgm || 'raid_general') : 'raid_general', st ? st.bgm : 'bgm_08_wow_march');
    } else if (d.type === 'snap') {
      this.remoteSnapshot = d.s;
      if (typeof d.s.stIdx === 'number' && d.s.stIdx !== G.stageIdx) G.stageIdx = d.s.stIdx;
      if (typeof updateClientHudDom === 'function') updateClientHudDom(d.s);
    } else if (d.type === 'pause') {
      if (d.paused && typeof resetImpactFeedback === 'function') resetImpactFeedback();
      G.state = d.paused ? 'paused' : 'playing';
      const pm = document.getElementById('pauseModal');
      if (pm) pm.classList.toggle('active', !!d.paused);
    } else if (d.type === 'result') {
      if (typeof resetImpactFeedback === 'function') resetImpactFeedback();
      G.state = 'result';
      const title = document.getElementById('resultTitle');
      const stats = document.getElementById('resultStats');
      if (title) title.textContent = d.victory ? '🏆 雙人合作通關！艾澤拉斯傳奇稱霸！' : '💀 雙人小隊倒下了！';
      if (stats && d.summary) stats.innerHTML = d.summary;
      const rm = document.getElementById('resultModal');
      if (rm) rm.classList.add('active');
    } else if (d.type === 'lobby') {
      returnToLobby(true);
    } else if (d.type === 'toast') {
      showToast(d.msg);
    } else if (d.type === 'sfx') {
      audio.playSfx(d.id);
    } else if (d.type === 'bgm') {
      audio.playBgm(d.id);
    } else if (d.type === 'resonance') {
      G.resonanceTimer = 2.6;
      G.resonanceBanner = `⚡ 艾澤拉斯共鳴：${d.p1Name || 'P1'} × ${d.p2Name || 'P2'}！⚡`;
      G.flashAlpha = 0.55;
      G.flashColor = '#ffe066';
      audio.playSfx('sfx_explosion');
      audio.playSfx('sfx_multikill');
      showToast('⚡ 雙人合體無雙【艾澤拉斯共鳴】發動！');
    }
  }
};

if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && NET.peer && NET.peer.disconnected && !NET.peer.destroyed) {
      try { NET.peer.reconnect(); } catch (e) {}
    }
  });
}

function getCoopScale() {
  return NET.isCoopActive()
    ? { mobCountMul: 2.2, mobHpMul: 1.5, bossHpMul: 3.0, bossArmorMul: 2.4, atkMul: 1.32, honorMul: 1.5 }
    : { mobCountMul: 1.0, mobHpMul: 1.0, bossHpMul: 1.0, bossArmorMul: 1.0, atkMul: 1.0, honorMul: 1.0 };
}


// ================= v2.0 LINE 一鍵直連邀請網址與 ?room=XXXX 自動偵測 =================
const DEFAULT_GH_PAGES_URL = 'https://deathknight12344-collab.github.io/wow-azeroth-warriors/';

function _isLocalOrPrivateHost(host) {
  const h = String(host || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (h === 'localhost' || h === '::1' || h === '0.0.0.0' || h.endsWith('.local')) return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) return true;
  const m172 = h.match(/^172\.(\d{1,3})\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function buildRoomInviteUrl(code) {
  const cleanCode = String(code || '').replace(/\D/g, '').slice(0, 4);
  let base = DEFAULT_GH_PAGES_URL;
  try {
    if (typeof location !== 'undefined' && location.origin && /^https?:/i.test(location.origin)) {
      let host = location.hostname || '';
      if (!host) {
        try {
          host = new URL(location.origin).hostname;
        } catch (err) {
          const hm = String(location.origin).match(/^https?:\/\/([^/:?#]+)/i);
          host = hm ? hm[1] : '';
        }
      }
      if (!_isLocalOrPrivateHost(host)) {
        base = location.origin + (location.pathname || '/');
      }
    }
  } catch (e) {}
  if (!cleanCode) return base + '?openExternalBrowser=1';
  return base + '?room=' + encodeURIComponent(cleanCode) + '&openExternalBrowser=1';
}

NET.checkUrlRoomParam = function () {
  try {
    if (typeof location === 'undefined' || !location.search) return null;
    const params = new URLSearchParams(location.search);
    const raw = params.get('room');
    if (!raw) return null;
    const code = String(raw).replace(/\D/g, '').slice(0, 4);
    if (code.length < 4) return null;

    // 切換至「雙人連線合作」分頁與「4 碼數字房號」子分頁
    if (typeof document !== 'undefined') {
      document.querySelectorAll('.tab-btn').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-tab') === 'coop');
      });
      document.querySelectorAll('.tab-panel').forEach((p) => {
        p.classList.toggle('active', p.id === 'tab-coop');
      });
      switchCoopTab('room');

      const inp = document.getElementById('inputJoinCode');
      if (inp) inp.value = code;

      const badge = document.getElementById('inviteModalRoomCode');
      if (badge) badge.textContent = code;

      const modal = document.getElementById('roomInviteModal');
      if (modal) modal.classList.add('active');
    }
    this.updateStatusUi('📡 已從邀請連結自動填入房號 ' + code + '，點擊「一鍵直連加入房間」即可入房！', '#ffe066');
    return code;
  } catch (e) {
    return null;
  }
};

// ================= v2.3 零外部依賴純 JS QR Code 編碼器（Byte 模式 / EC-L / Version 2~6） =================
const QR_VERSIONS = [
  { version: 2, size: 25, totalData: 34, ecPerBlock: 10, blocks: 1, align: [6, 18] },
  { version: 3, size: 29, totalData: 55, ecPerBlock: 15, blocks: 1, align: [6, 22] },
  { version: 4, size: 33, totalData: 80, ecPerBlock: 20, blocks: 1, align: [6, 26] },
  { version: 5, size: 37, totalData: 108, ecPerBlock: 26, blocks: 1, align: [6, 30] },
  { version: 6, size: 41, totalData: 136, ecPerBlock: 18, blocks: 2, align: [6, 34] }
];

const QR_GF_EXP = new Uint8Array(512);
const QR_GF_LOG = new Uint8Array(256);
(function initQrGf() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    QR_GF_EXP[i] = x;
    QR_GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) QR_GF_EXP[i] = QR_GF_EXP[i - 255];
})();

function qrGfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return QR_GF_EXP[QR_GF_LOG[a] + QR_GF_LOG[b]];
}

function qrRsGenPoly(ecCount) {
  let poly = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = QR_GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= qrGfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function qrRsComputeEc(dataBytes, ecCount) {
  const gen = qrRsGenPoly(ecCount);
  const rem = new Array(ecCount).fill(0);
  for (let i = 0; i < dataBytes.length; i++) {
    const factor = dataBytes[i] ^ rem.shift();
    rem.push(0);
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        rem[j] ^= qrGfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

function qrStringToBytes(str) {
  const text = String(str || '');
  if (typeof TextEncoder !== 'undefined') {
    return Array.from(new TextEncoder().encode(text));
  }
  const utf8 = unescape(encodeURIComponent(text));
  const out = new Array(utf8.length);
  for (let i = 0; i < utf8.length; i++) out[i] = utf8.charCodeAt(i) & 0xff;
  return out;
}

function qrBuildCodewords(bytes, spec) {
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  // Mode 0100 (Byte), 8-bit length (valid for V1..V9)
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
  const maxBits = spec.totalData * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < termLen; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    data.push(b);
  }
  const padBytes = [0xec, 0x11];
  let pi = 0;
  while (data.length < spec.totalData) {
    data.push(padBytes[pi & 1]);
    pi++;
  }

  // Split into equal blocks (V2-V5: 1 block, V6 EC-L: 2 blocks of 68 bytes)
  const blockSize = Math.floor(spec.totalData / spec.blocks);
  const dataBlocks = [];
  const ecBlocks = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = data.slice(b * blockSize, (b + 1) * blockSize);
    dataBlocks.push(slice);
    ecBlocks.push(qrRsComputeEc(slice, spec.ecPerBlock));
  }

  const interleaved = [];
  for (let i = 0; i < blockSize; i++) {
    for (let b = 0; b < spec.blocks; b++) interleaved.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) interleaved.push(ecBlocks[b][i]);
  }
  return interleaved;
}

function qrComputeFormatBits(maskIdx) {
  // EC Level L = 01
  const data = (0b01 << 3) | (maskIdx & 7);
  let d = data << 10;
  const gen = 0x537;
  for (let i = 14; i >= 10; i--) {
    if ((d >>> i) & 1) d ^= gen << (i - 10);
  }
  return ((data << 10) | d) ^ 0x5412;
}

function qrApplyFormatBits(modules, size, maskIdx) {
  const fmt = qrComputeFormatBits(maskIdx);
  const bit = (idx) => Boolean((fmt >>> idx) & 1);
  // Top-left around finder pattern
  for (let i = 0; i <= 5; i++) modules[8][i] = bit(14 - i);
  modules[8][7] = bit(8);
  modules[8][8] = bit(7);
  modules[7][8] = bit(6);
  for (let i = 9; i <= 14; i++) modules[14 - i][8] = bit(14 - i);
  // Bottom-left and top-right copies
  for (let i = 0; i <= 6; i++) modules[size - 1 - i][8] = bit(14 - i);
  for (let i = 7; i <= 14; i++) modules[8][size - 15 + i] = bit(14 - i);
}

function qrMaskBit(maskIdx, r, c) {
  switch (maskIdx) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function qrPenaltyScore(modules, size) {
  let score = 0;
  // Rule 1: 5+ consecutive same-color modules in rows/cols
  const runPenalty = (isRow) => {
    for (let i = 0; i < size; i++) {
      let prev = isRow ? modules[i][0] : modules[0][i];
      let run = 1;
      for (let j = 1; j < size; j++) {
        const cur = isRow ? modules[i][j] : modules[j][i];
        if (cur === prev) {
          run++;
        } else {
          if (run >= 5) score += 3 + (run - 5);
          prev = cur;
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
  };
  runPenalty(true);
  runPenalty(false);

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        score += 3;
      }
    }
  }

  // Rule 3: finder-like 1:1:3:1:1 patterns
  const finderA = [true, false, true, true, true, false, true, false, false, false, false];
  const finderB = [false, false, false, false, true, false, true, true, true, false, true];
  const checkSeq = (isRow) => {
    for (let i = 0; i < size; i++) {
      for (let j = 0; j <= size - 11; j++) {
        let matchA = true;
        let matchB = true;
        for (let k = 0; k < 11; k++) {
          const val = isRow ? modules[i][j + k] : modules[j + k][i];
          if (val !== finderA[k]) matchA = false;
          if (val !== finderB[k]) matchB = false;
          if (!matchA && !matchB) break;
        }
        if (matchA || matchB) score += 40;
      }
    }
  };
  checkSeq(true);
  checkSeq(false);

  // Rule 4: dark module ratio balance
  let dark = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) dark++;
    }
  }
  const total = size * size;
  const pct = (dark * 100) / total;
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return score;
}

function encodeQrMatrix(text) {
  const bytes = qrStringToBytes(text);
  const spec = QR_VERSIONS.find((v) => bytes.length <= v.totalData - 2);
  if (!spec) {
    throw new Error('QR payload too long for Version 2~6 EC-L: ' + bytes.length + ' bytes');
  }

  const size = spec.size;
  const modules = Array.from({ length: size }, () => new Array(size).fill(false));
  const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));

  const setFunc = (r, c, val) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    modules[r][c] = Boolean(val);
    isFunc[r][c] = true;
  };

  // Finder patterns + 1-module white separator
  const placeFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isDark = inOuter && (
          dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
          (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
        );
        setFunc(r, c, isDark);
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment patterns
  const alignCoords = spec.align;
  for (let i = 0; i < alignCoords.length; i++) {
    for (let j = 0; j < alignCoords.length; j++) {
      const ar = alignCoords[i];
      const ac = alignCoords[j];
      if (isFunc[ar][ac]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(ar + dr, ac + dc, dist === 2 || dist === 0);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i <= size - 9; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Dark module
  setFunc(size - 8, 8, true);

  // Reserve format info strips
  for (let i = 0; i <= 8; i++) {
    if (!isFunc[8][i]) setFunc(8, i, false);
    if (!isFunc[i][8]) setFunc(i, 8, false);
  }
  for (let i = 0; i <= 7; i++) {
    if (!isFunc[8][size - 1 - i]) setFunc(8, size - 1 - i, false);
    if (i < 7 && !isFunc[size - 1 - i][8]) setFunc(size - 1 - i, 8, false);
  }

  // Zigzag placement of codewords
  const codewords = qrBuildCodewords(bytes, spec);
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? (size - 1 - step) : step;
      for (let k = 0; k < 2; k++) {
        const c = right - k;
        if (isFunc[r][c]) continue;
        let bit = false;
        if (bitIdx < totalBits) {
          bit = Boolean((codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1);
          bitIdx++;
        }
        modules[r][c] = bit;
      }
    }
    upward = !upward;
  }

  // Select mask 0..7 with lowest penalty
  let bestMask = 0;
  let bestScore = Infinity;
  let bestModules = modules;
  for (let mask = 0; mask < 8; mask++) {
    const candidate = modules.map((row, r) => row.map((val, c) => (
      isFunc[r][c] ? val : (val !== qrMaskBit(mask, r, c))
    )));
    qrApplyFormatBits(candidate, size, mask);
    const sc = qrPenaltyScore(candidate, size);
    if (sc < bestScore) {
      bestScore = sc;
      bestMask = mask;
      bestModules = candidate;
    }
  }

  return { version: spec.version, size, mask: bestMask, modules: bestModules };
}

function renderRoomQrToCanvas(canvas, url) {
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const fallbackDim = Math.max(180, Number(canvas.width) || 220);
  let qr;
  try {
    qr = encodeQrMatrix(url);
  } catch (err) {
    canvas.width = fallbackDim;
    canvas.height = fallbackDim;
    if (typeof ctx.clearRect === 'function') ctx.clearRect(0, 0, fallbackDim, fallbackDim);
    ctx.fillStyle = '#181c28';
    ctx.fillRect(0, 0, fallbackDim, fallbackDim);
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    if (typeof ctx.fillText === 'function') {
      ctx.fillText('QR 無法產生', fallbackDim / 2, fallbackDim / 2 - 10);
      ctx.fillStyle = '#dee2e6';
      ctx.font = '12px sans-serif';
      ctx.fillText('請改用 4 碼房號或複製連結', fallbackDim / 2, fallbackDim / 2 + 16);
    }
    if (typeof document !== 'undefined' && document.getElementById) {
      const hint = document.getElementById('hostQrHint');
      if (hint) hint.textContent = 'QR Code 產生失敗（網址過長），請改用 4 碼房號或複製連結邀請';
    }
    return null;
  }
  const quiet = 4;
  const totalModules = qr.size + quiet * 2;
  const targetPx = fallbackDim;
  const scale = Math.max(2, Math.floor(targetPx / totalModules));
  const dim = totalModules * scale;
  canvas.width = dim;
  canvas.height = dim;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, dim, dim);
  ctx.fillStyle = '#000000';
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (qr.modules[r][c]) {
        ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
  }
  return { version: qr.version, size: qr.size, quiet, scale, width: dim, height: dim, modules: qr.modules };
}
