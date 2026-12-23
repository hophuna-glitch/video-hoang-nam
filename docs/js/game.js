// Điều phối: vòng lặp, chuyển cảnh theo mạch truyện, đồng bộ online, phòng chờ.
(function () {
  'use strict';
  const SCD = window.SCD;
  const Art = SCD.art;
  const N = SCD.net;
  const I = SCD.input;
  const C = SCD.C;

  // Mạch chương 1
  const FLOW = [
    { scene: 'cutscene', script: 'prologue' },
    { scene: 'cutscene', script: 'ch1intro' },
    { scene: 'platform' },
    { scene: 'cutscene', script: 'inter1' },
    { scene: 'boat' },
    { scene: 'cutscene', script: 'inter2' },
    { scene: 'boss' },
    { scene: 'cutscene', script: 'inter3' },
    { scene: 'tug' },
    { scene: 'cutscene', script: 'ending' },
  ];
  const STAGES = [
    { label: 'Từ đầu (mở đầu)', idx: 0 },
    { label: 'Màn 1 · Sợi Dây Đầu Tiên', idx: 1 },
    { label: 'Màn 2 · Thuyền Giấy', idx: 3 },
    { label: 'Màn 3 · Cục Tẩy Khổng Lồ', idx: 5 },
    { label: 'Mini-game · Kéo Co', idx: 7 },
  ];
  const STEP = 1 / 60;

  const G = (SCD.game = {
    running: false,
    sceneId: null,
    sceneSeq: 0,
    state: null,
    flowIdx: 0,
    rt: null,
    hostRole: 0, // vai của máy chủ phòng: 0 Minh, 1 Thư
    myIdx: 0, // vai của máy này; -1 = chơi 1 máy
    memory: { loser: -1 },
    last: [{}, {}],
    remoteIn: { l: 0, r: 0, u: 0, s: 0, jc: 0, sc: 0, ac: 0, kc: 0 },
    tick: 0,
    acc: 0,
    stN: 0,
    lastStN: 0,
    inN: 0,
    lastInN: 0,
    finished: false,
  });

  const $ = (id) => document.getElementById(id);
  let canvas, ctx;

  function scene() {
    return SCD.scenes[G.sceneId];
  }

  function newRt(state) {
    const rt = {
      time: 0,
      dt: 0,
      ev: { last: 0 },
      exprs: {},
      me: G.myIdx,
      memo: {},
    };
    // máy khách vào giữa chừng: bỏ qua sự kiện cũ
    if (N.role === 'guest' && state && state.evn && state.ev && state.ev.length && state.ev[0].id > 1) rt.ev.last = state.evn;
    rt.sm = function (key, v) {
      if (N.role !== 'guest') return v;
      return SCD.smooth(rt.memo, key, v, 1 - Math.exp(-rt.dt * 18));
    };
    Art.particles = [];
    return rt;
  }

  function enterFlow(idx) {
    G.flowIdx = idx;
    const f = FLOW[idx];
    G.sceneId = f.scene;
    G.state = scene().create({ script: f.script, v: G.memory.loser });
    G.sceneSeq++;
    G.rt = newRt(G.state);
    SCD.audio.music(scene().music);
    syncLayout();
  }

  // ---------- Máy chủ / chơi 1 máy ----------
  function hostStart(idx) {
    G.running = true;
    G.finished = false;
    G.memory.loser = -1;
    G.last = [{}, {}];
    enterFlow(idx);
    showLobby(false);
    sendState(true);
    keepAwake();
  }

  function edge(idx, cur) {
    const last = G.last[idx];
    const out = {
      l: cur.l,
      r: cur.r,
      u: cur.u,
      s: cur.s,
      jp: last.jc !== undefined && cur.jc !== last.jc,
      sp: last.sc !== undefined && cur.sc !== last.sc,
      ap: last.ac !== undefined && cur.ac !== last.ac,
      kp: last.kc !== undefined && cur.kc !== last.kc,
    };
    G.last[idx] = { jc: cur.jc, sc: cur.sc, ac: cur.ac, kc: cur.kc };
    return out;
  }

  function gatherInputs() {
    let a, b;
    if (N.role === 'local') {
      a = I.snapshot(0);
      b = I.snapshot(1);
    } else {
      const mine = I.snapshot(0);
      const other = G.remoteIn;
      if (G.hostRole === 0) {
        a = mine;
        b = other;
      } else {
        a = other;
        b = mine;
      }
    }
    return [edge(0, a), edge(1, b)];
  }

  function hostTick() {
    const inputs = gatherInputs();
    scene().update(G.state, inputs, STEP);
    if (G.state.done) {
      if (G.sceneId === 'tug') G.memory.loser = G.state.loser;
      if (G.flowIdx + 1 < FLOW.length) enterFlow(G.flowIdx + 1);
      else {
        finishChapter();
        return;
      }
    }
    G.tick++;
    if (G.tick % 2 === 0) sendState(false);
  }

  function sendState() {
    if (N.role !== 'host' || !N.connected) return;
    N.send({ t: 'st', n: ++G.stN, sq: G.sceneSeq, sc: G.sceneId, fi: G.flowIdx, d: G.state });
  }

  function finishChapter() {
    G.running = false;
    G.finished = true;
    SCD.audio.music('calm');
    if (N.role === 'host') N.send({ t: 'end', n: ++G.stN });
    syncLayout();
    showLobby(true);
    setStatusText('Hết chương 1. Cảm ơn hai bạn đã chơi cùng nhau!');
  }

  // ---------- Máy khách ----------
  function onMessage(msg) {
    if (N.role === 'host') {
      if (msg.t === 'in') {
        if (msg.n <= G.lastInN && msg.n > G.lastInN - 1000) return;
        G.lastInN = msg.n;
        G.remoteIn = msg.i;
      } else if (msg.t === 'hello') {
        sendLobby();
        if (G.running) sendState(true);
      }
      return;
    }
    if (N.role !== 'guest') return;
    if (msg.t === 'st') {
      if (msg.n <= G.lastStN && msg.n > G.lastStN - 1000) return;
      G.lastStN = msg.n;
      const fresh = msg.sq !== G.sceneSeq || !G.running;
      G.sceneId = msg.sc;
      G.flowIdx = msg.fi;
      G.state = msg.d;
      if (fresh) {
        G.sceneSeq = msg.sq;
        G.running = true;
        G.finished = false;
        G.rt = newRt(G.state);
        SCD.audio.music(scene().music);
        showLobby(false);
        keepAwake();
      }
      syncLayout();
    } else if (msg.t === 'lobby') {
      G.hostRole = msg.hostRole;
      G.myIdx = 1 - msg.hostRole;
      renderRoom();
    } else if (msg.t === 'end') {
      G.running = false;
      G.finished = true;
      SCD.audio.music('calm');
      syncLayout();
      showLobby(true);
      setStatusText('Hết chương 1. Cảm ơn hai bạn đã chơi cùng nhau!');
    }
  }

  function guestSendInput() {
    if (N.role !== 'guest' || !N.connected) return;
    N.send({ t: 'in', n: ++G.inN, i: I.snapshot(0) });
  }

  function sendLobby() {
    if (N.role === 'host') N.send({ t: 'lobby', hostRole: G.hostRole });
  }

  // ---------- Giao diện phòng chờ ----------
  function showLobby(on) {
    $('lobby').hidden = !on;
    $('hudBtns').hidden = on;
    if (on) {
      $('menuMain').hidden = !!N.role;
      $('menuRoom').hidden = !N.role;
      renderRoom();
    }
  }

  function setStatusText(t) {
    $('status').textContent = t;
  }

  function renderRoom() {
    const local = N.role === 'local';
    const host = N.role === 'host';
    $('codeBox').hidden = local;
    $('codeOut').textContent = N.code || '----';
    $('btnCopy').hidden = !host;
    $('btnSwap').hidden = !host;
    $('stageWrap').hidden = !(host || local);
    $('btnStart').hidden = !(host || local);
    $('btnStart').disabled = !(local || (host && N.connected));
    $('btnStart').textContent = G.finished ? 'Chơi lại' : 'Bắt đầu';
    $('roleRow').hidden = local;
    const role = G.myIdx === 1 ? 'Thư · váy hồng' : 'Minh · áo xanh';
    $('roleOut').textContent = role;
    $('roleOut').className = G.myIdx === 1 ? 'thu' : 'minh';
    if (local) {
      $('keysHelp').hidden = false;
    } else $('keysHelp').hidden = true;
  }

  function statusText(s, detail) {
    switch (s) {
      case 'creating':
        return 'Đang tạo phòng...';
      case 'waiting':
        return G.running
          ? 'Bạn chơi cùng mất kết nối. Đang chờ vào lại...'
          : 'Đang chờ người chơi thứ hai. Gửi mã hoặc link mời cho họ.';
      case 'joining':
        return 'Đang vào phòng ' + N.code + '...';
      case 'connected':
        return N.role === 'host' ? 'Đã kết nối! Chọn vai rồi bấm Bắt đầu.' : 'Đã vào phòng. Chờ chủ phòng bắt đầu...';
      case 'lost':
        return 'Mất kết nối với chủ phòng.';
      case 'local':
        return 'Chế độ một máy: hai người chung bàn phím.';
      case 'error':
        return detail || 'Có lỗi kết nối.';
      default:
        return '';
    }
  }

  function onStatus(s, detail) {
    setStatusText(statusText(s, detail));
    if (s === 'connected') {
      // kết nối mới: bộ đếm gói tin và nút bấm của phía bên kia bắt đầu lại từ đầu
      if (N.role === 'guest') {
        G.lastStN = 0;
        N.send({ t: 'hello', v: SCD.VERSION });
      } else {
        G.lastInN = 0;
        G.last[1 - G.hostRole] = {};
        G.remoteIn = { l: 0, r: 0, u: 0, s: 0, jc: 0, sc: 0, ac: 0, kc: 0 };
        sendLobby();
      }
      $('netOverlay').hidden = true;
      SCD.audio.play('sync');
    }
    if (s === 'error' && N.role === 'guest' && !G.running) {
      // quay lại màn hình chính để nhập mã khác
      $('menuMain').hidden = false;
      $('menuRoom').hidden = true;
      $('mainStatus').textContent = detail || 'Có lỗi kết nối.';
      N.role = null;
    }
    if (G.running && (s === 'waiting' || s === 'lost')) {
      $('netOverlay').hidden = false;
      $('netMsg').textContent =
        s === 'waiting'
          ? 'Bạn chơi cùng mất kết nối. Game tạm dừng, chờ họ vào lại phòng ' + N.code + '.'
          : 'Mất kết nối với chủ phòng.';
      $('btnRejoin').hidden = s !== 'lost';
    }
    if (s === 'error' && G.running && N.role === 'guest') {
      $('netOverlay').hidden = false;
      $('netMsg').textContent = detail || 'Lỗi kết nối.';
      $('btnRejoin').hidden = false;
    }
    renderRoom();
  }

  function bindUI() {
    const sel = $('stageSel');
    STAGES.forEach((s) => {
      const o = document.createElement('option');
      o.value = s.idx;
      o.textContent = s.label;
      sel.appendChild(o);
    });
    $('btnHost').onclick = () => {
      SCD.audio.unlock();
      G.hostRole = 0;
      G.myIdx = 0;
      N.host();
      showLobby(true);
    };
    const join = () => {
      SCD.audio.unlock();
      const code = N.normalizeCode($('codeIn').value);
      if (code.length !== 4) {
        $('mainStatus').textContent = 'Mã phòng gồm 4 ký tự.';
        return;
      }
      $('mainStatus').textContent = '';
      G.myIdx = 1;
      N.join(code);
      showLobby(true);
    };
    $('btnJoin').onclick = join;
    $('codeIn').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') join();
    });
    $('codeIn').addEventListener('input', () => {
      $('codeIn').value = N.normalizeCode($('codeIn').value);
    });
    $('btnLocal').onclick = () => {
      SCD.audio.unlock();
      I.local = true;
      G.myIdx = -1;
      N.local();
      showLobby(true);
    };
    $('btnCopy').onclick = async () => {
      const link = N.shareLink();
      try {
        await navigator.clipboard.writeText(link);
        $('btnCopy').textContent = 'Đã sao chép link!';
      } catch (e) {
        $('linkOut').hidden = false;
        $('linkOut').value = link;
        $('linkOut').select();
        $('btnCopy').textContent = 'Sao chép link ở ô bên dưới';
      }
      setTimeout(() => ($('btnCopy').textContent = 'Sao chép link mời'), 2500);
      if (navigator.share && I.touchSeen) {
        navigator.share({ title: 'Sợi Chỉ Đỏ', text: 'Vào chơi cùng mình nhé! Mã phòng: ' + N.code, url: link }).catch(() => {});
      }
    };
    $('btnSwap').onclick = () => {
      G.hostRole = 1 - G.hostRole;
      G.myIdx = G.hostRole;
      sendLobby();
      renderRoom();
      SCD.audio.play('click');
    };
    $('btnStart').onclick = () => {
      SCD.audio.unlock();
      tryFullscreen();
      hostStart(Number($('stageSel').value) || 0);
    };
    $('btnLeave').onclick = () => {
      leaveToMenu();
    };
    $('btnRejoin').onclick = () => {
      $('netMsg').textContent = 'Đang vào lại...';
      N.rejoin();
    };
    $('btnMute').onclick = () => {
      SCD.audio.unlock();
      SCD.audio.setMuted(!SCD.audio.muted);
      $('btnMute').classList.toggle('off', SCD.audio.muted);
    };
    $('btnFs').onclick = () => tryFullscreen(true);
    let quitArm = 0;
    $('btnQuit').onclick = () => {
      if (performance.now() - quitArm < 2500) {
        leaveToMenu();
        return;
      }
      quitArm = performance.now();
      $('btnQuit').classList.add('armed');
      setTimeout(() => $('btnQuit').classList.remove('armed'), 2500);
    };
  }

  function leaveToMenu() {
    G.running = false;
    G.finished = false;
    N.leave();
    I.local = false;
    G.myIdx = 0;
    $('netOverlay').hidden = true;
    SCD.audio.music('calm');
    syncLayout();
    $('lobby').hidden = false;
    $('hudBtns').hidden = true;
    $('menuMain').hidden = false;
    $('menuRoom').hidden = true;
    $('mainStatus').textContent = '';
  }

  function tryFullscreen(toggle) {
    const el = document.documentElement;
    try {
      if (document.fullscreenElement) {
        if (toggle) document.exitFullscreen();
        return;
      }
      if (!I.touchSeen && !toggle) return;
      const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : null;
      if (p && p.then)
        p.then(() => {
          if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
        }).catch(() => {});
    } catch (e) {}
  }

  let wakeLock = null;
  function keepAwake() {
    try {
      if (navigator.wakeLock && !wakeLock)
        navigator.wakeLock
          .request('screen')
          .then((w) => {
            wakeLock = w;
            w.addEventListener('release', () => (wakeLock = null));
          })
          .catch(() => {});
    } catch (e) {}
  }

  function syncLayout() {
    document.body.classList.toggle('playing', G.running);
    I.layout = G.running && scene() ? scene().controls(G.state) : 'none';
    I.skillIcon = G.myIdx === 1 ? 'yank' : 'cut';
  }

  // ---------- Vẽ ----------
  function renderTitle(t) {
    Art.roomBg(ctx, t * 14, t);
    const W = SCD.W,
      H = SCD.H;
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 600, W, H - 600);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, 600, W, 4);
    const ax = W * 0.7,
      bx = W * 0.84;
    Art.doll(ctx, 'minh', ax, 600, { s: 2.3, f: 1, t, expr: 'normal' });
    Art.doll(ctx, 'thu', bx, 600, { s: 2.3, f: -1, t: t + 1, expr: 'smile' });
    const wa = Art.wrist(ax, 600, 1, 2.3),
      wb = Art.wrist(bx, 600, -1, 2.3);
    Art.thread(ctx, wa.x, wa.y, wb.x, wb.y, 60, t, true);
    Art.crane(ctx, W * 0.77, 250, 1.1, t, true);
    Art.grainOverlay(ctx, 0.06);
    Art.vignette(ctx, 0.4);
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - (frame.last || now)) / 1000);
    frame.last = now;
    frame.t = (frame.t || 0) + dt;

    // mô phỏng
    if (G.running && N.role !== 'guest') {
      const paused = N.role === 'host' && !N.connected;
      if (!paused) {
        G.acc += dt;
        let n = 0;
        while (G.acc >= STEP && n < 6) {
          G.acc -= STEP;
          hostTick();
          n++;
          if (!G.running) break;
        }
      }
    }
    if (N.role === 'guest') {
      frame.inT = (frame.inT || 0) + dt;
      if (frame.inT > 0.033) {
        frame.inT = 0;
        guestSendInput();
      }
    }

    // vẽ
    const v = SCD.view;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0f0e15';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const k = v.dpr * v.scale;
    ctx.setTransform(k, 0, 0, k, v.dpr * v.ox, v.dpr * v.oy);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, SCD.W, SCD.H);
    ctx.clip();
    if (G.running && G.state && scene()) {
      G.rt.dt = dt;
      G.rt.time += dt;
      G.rt.me = G.myIdx;
      scene().render(ctx, G.state, G.rt);
      if (I.layout === 'platform' && (I.touchSeen || 'ontouchstart' in window)) {
        Art.touchButtons(ctx, I.buttons(), I.touchHeld, I.skillIcon);
      }
      // vai + độ trễ
      if (N.role === 'host' || N.role === 'guest') {
        const who = G.myIdx === 1 ? 'Thư' : 'Minh';
        Art.label(
          ctx,
          'Bạn: ' + who + (N.rtt ? ' · ' + N.rtt + 'ms' : ''),
          SCD.W - 20,
          SCD.H - 20,
          15,
          G.myIdx === 1 ? '#f0c4c3' : '#c5d0e6',
          'right',
        );
      }
      if (N.role === 'host' && !N.connected) {
        ctx.fillStyle = 'rgba(15,13,24,0.55)';
        ctx.fillRect(0, 0, SCD.W, SCD.H);
      }
    } else {
      renderTitle(frame.t);
    }
    ctx.restore();
    requestAnimationFrame(frame);
  }

  // ---------- Khởi động ----------
  function boot() {
    canvas = $('game');
    ctx = canvas.getContext('2d');
    SCD.resize(canvas);
    window.addEventListener('resize', () => SCD.resize(canvas));
    window.addEventListener('orientationchange', () => setTimeout(() => SCD.resize(canvas), 200));
    I.attach(canvas);
    SCD.onCanvasTap = (x, y) => {
      if (!G.running) return;
      const sc = scene();
      if (sc && sc.canSkip && sc.skipRect) {
        const r = sc.skipRect();
        if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) I.states[0].kc++;
      }
      if (N.role === 'guest' && I.touchSeen && !frame.fsTried) {
        frame.fsTried = true;
        tryFullscreen();
      }
    };
    N.onMessage = onMessage;
    N.onStatus = onStatus;
    bindUI();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && G.running) keepAwake();
    });

    const p = SCD.params;
    const room = N.normalizeCode(p.get('room'));
    if (room.length === 4) {
      $('codeIn').value = room;
      G.myIdx = 1;
      N.join(room);
      showLobby(true);
    }
    if (p.get('local') === '1') {
      I.local = true;
      G.myIdx = -1;
      N.local();
      if (p.get('stage') !== null) hostStart(Number(p.get('stage')) || 0);
      else showLobby(true);
    }
    if (!N.available()) $('mainStatus').textContent = 'Không tải được thư viện kết nối, chỉ chơi được chế độ một máy.';
    requestAnimationFrame(frame);
  }

  // Đợi font tải (tối đa 1,5 giây) để chữ tiếng Việt hiển thị đẹp trên canvas
  function start() {
    const go = () => {
      if (start.done) return;
      start.done = true;
      boot();
    };
    if (document.fonts && document.fonts.load) {
      Promise.all([
        document.fonts.load('500 20px "Be Vietnam Pro"'),
        document.fonts.load('700 20px "Be Vietnam Pro"'),
        document.fonts.load('italic 700 40px "Playfair Display"'),
      ]).then(go, go);
      setTimeout(go, 1500);
    } else go();
  }

  G.FLOW = FLOW;
  G.hostStart = hostStart;
  G.enterFlow = enterFlow;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
