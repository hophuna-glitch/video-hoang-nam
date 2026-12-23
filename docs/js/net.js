// Kết nối online P2P qua PeerJS (WebRTC). Máy tạo phòng là "host":
// chạy toàn bộ mô phỏng; máy vào phòng là "guest": gửi điều khiển,
// nhận trạng thái và vẽ lại.
(function () {
  'use strict';
  const SCD = window.SCD;

  const PREFIX = 'soichido-v1-';
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

  const N = (SCD.net = {
    role: null, // 'host' | 'guest' | 'local'
    peer: null,
    conn: null,
    code: null,
    connected: false,
    rtt: 0,
    status: 'idle',
    onMessage: null,
    onStatus: null,
    _pingTimer: null,
    _lastRecv: 0,
  });

  function setStatus(s, detail) {
    N.status = s;
    if (N.onStatus) N.onStatus(s, detail);
  }

  function peerOptions() {
    const p = SCD.params;
    const opt = { debug: 1 };
    if (p.get('peerhost')) {
      opt.host = p.get('peerhost');
      opt.port = Number(p.get('peerport') || 9000);
      opt.path = p.get('peerpath') || '/';
      opt.secure = p.get('peersecure') === '1';
    }
    // Cho phép gắn TURN riêng sau này qua window.SCD_ICE
    if (window.SCD_ICE) opt.config = { iceServers: window.SCD_ICE };
    return opt;
  }

  function randomCode() {
    let s = '';
    for (let i = 0; i < 4; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)];
    return s;
  }

  N.normalizeCode = function (c) {
    return String(c || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4);
  };

  function wire(conn) {
    if (N.conn && N.conn !== conn) {
      try {
        N.conn.close();
      } catch (e) {}
    }
    N.conn = conn;
    conn.on('open', () => {
      N.connected = true;
      N._lastRecv = performance.now();
      setStatus('connected');
      startPing();
    });
    conn.on('data', (msg) => {
      N._lastRecv = performance.now();
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'ping') {
        N.send({ t: 'pong', ts: msg.ts });
        return;
      }
      if (msg.t === 'pong') {
        N.rtt = Math.round(performance.now() - msg.ts);
        return;
      }
      if (N.onMessage) N.onMessage(msg);
    });
    const lost = () => {
      if (N.conn !== conn) return;
      N.connected = false;
      setStatus(N.role === 'host' ? 'waiting' : 'lost');
    };
    conn.on('close', lost);
    conn.on('error', lost);
  }

  function startPing() {
    clearInterval(N._pingTimer);
    N._pingTimer = setInterval(() => {
      if (!N.connected) return;
      N.send({ t: 'ping', ts: performance.now() });
      // 6 giây không nhận gì: coi như rớt mạng
      if (performance.now() - N._lastRecv > 6000) {
        N.connected = false;
        setStatus(N.role === 'host' ? 'waiting' : 'lost');
      }
    }, 1000);
  }

  N.available = function () {
    return typeof window.Peer === 'function';
  };

  N.host = function () {
    if (!N.available()) {
      setStatus('error', 'Không tải được thư viện kết nối.');
      return;
    }
    N.role = 'host';
    const code = randomCode();
    N.code = code;
    setStatus('creating');
    const peer = new window.Peer(PREFIX + code, peerOptions());
    N.peer = peer;
    peer.on('open', () => setStatus('waiting'));
    peer.on('connection', (conn) => wire(conn));
    peer.on('disconnected', () => {
      // Mất kết nối tới máy chủ ghép nối: thử nối lại để khách vào lại được
      try {
        peer.reconnect();
      } catch (e) {}
    });
    peer.on('error', (err) => {
      if (err && err.type === 'unavailable-id') {
        peer.destroy();
        N.host();
        return;
      }
      if (err && (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error')) {
        setStatus('error', 'Không kết nối được máy chủ ghép phòng. Kiểm tra mạng rồi thử lại.');
        return;
      }
      if (!N.connected) setStatus('error', 'Lỗi kết nối: ' + ((err && err.type) || 'không rõ'));
    });
  };

  N.join = function (code) {
    if (!N.available()) {
      setStatus('error', 'Không tải được thư viện kết nối.');
      return;
    }
    code = N.normalizeCode(code);
    if (code.length !== 4) {
      setStatus('error', 'Mã phòng gồm 4 ký tự.');
      return;
    }
    N.role = 'guest';
    N.code = code;
    setStatus('joining');
    const start = () => {
      const conn = N.peer.connect(PREFIX + code, { serialization: 'json', reliable: false });
      wire(conn);
      // Nếu 12 giây vẫn chưa mở được kênh: báo lỗi
      setTimeout(() => {
        if (N.conn === conn && !N.connected && N.status === 'joining') {
          setStatus('error', 'Không vào được phòng. Mạng 4G đôi khi chặn kết nối trực tiếp — thử bắt Wi-Fi hoặc thử lại.');
        }
      }, 12000);
    };
    if (N.peer && !N.peer.destroyed && N.peer.open) {
      start();
      return;
    }
    if (N.peer) N.peer.destroy();
    N.peer = new window.Peer(peerOptions());
    N.peer.on('open', start);
    N.peer.on('error', (err) => {
      if (err && err.type === 'peer-unavailable') setStatus('error', 'Không tìm thấy phòng ' + code + '. Kiểm tra lại mã.');
      else if (!N.connected) setStatus('error', 'Lỗi kết nối: ' + ((err && err.type) || 'không rõ'));
    });
  };

  N.rejoin = function () {
    if (N.role === 'guest' && N.code) N.join(N.code);
  };

  N.local = function () {
    N.role = 'local';
    N.connected = true;
    setStatus('local');
  };

  N.send = function (obj) {
    if (N.conn && N.conn.open) {
      try {
        N.conn.send(obj);
      } catch (e) {}
    }
  };

  N.leave = function () {
    clearInterval(N._pingTimer);
    try {
      if (N.conn) N.conn.close();
    } catch (e) {}
    try {
      if (N.peer) N.peer.destroy();
    } catch (e) {}
    N.conn = null;
    N.peer = null;
    N.connected = false;
    N.role = null;
    N.code = null;
    setStatus('idle');
  };

  N.shareLink = function () {
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    const keep = ['peerhost', 'peerport', 'peerpath', 'peersecure'];
    const q = new URLSearchParams();
    for (const k of keep) if (SCD.params.get(k)) q.set(k, SCD.params.get(k));
    q.set('room', N.code);
    return u.toString() + '?' + q.toString();
  };
})();
