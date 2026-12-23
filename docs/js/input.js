// Điều khiển cục bộ: cảm ứng đa điểm + bàn phím.
// Mỗi trạng thái input gồm nút đang giữ (l, r, u, s) và bộ đếm lần bấm
// (jc, sc, ac) để không mất cú bấm nhanh khi gửi qua mạng.
(function () {
  'use strict';
  const SCD = window.SCD;

  function blank() {
    return { l: 0, r: 0, u: 0, s: 0, jc: 0, sc: 0, ac: 0, kc: 0 };
  }

  const I = (SCD.input = {
    layout: 'none', // 'platform' | 'tap' | 'cutscene' | 'none'
    local: false, // chơi 2 người trên 1 bàn phím
    skillIcon: 'cut', // 'cut' | 'yank'
    states: [blank(), blank()],
    pointers: new Map(), // pointerId -> buttonId
    keys: new Set(),
    touchSeen: false,
  });

  // Vị trí nút cảm ứng theo bố cục, toạ độ logic
  I.buttons = function () {
    const W = SCD.W,
      H = SCD.H;
    if (I.layout !== 'platform') return [];
    return [
      { id: 'l', x: 104, y: H - 92, r: 60 },
      { id: 'r', x: 246, y: H - 92, r: 60 },
      { id: 's', x: W - 262, y: H - 82, r: 56 },
      { id: 'u', x: W - 112, y: H - 118, r: 70 },
    ];
  };

  function hit(x, y) {
    let best = null,
      bestD = 1e9;
    for (const b of I.buttons()) {
      const d = Math.hypot(x - b.x, y - b.y);
      if (d < b.r * 1.35 && d < bestD) {
        best = b.id;
        bestD = d;
      }
    }
    // Nửa trái màn hình ngoài nút: coi như vùng di chuyển
    if (!best && I.layout === 'platform' && x < SCD.W * 0.32 && y > SCD.H * 0.45) {
      best = x < 175 ? 'l' : 'r';
    }
    return best;
  }

  function recomputeTouchHeld() {
    const st = I.states[0];
    const held = { l: 0, r: 0, u: 0, s: 0 };
    for (const id of I.pointers.values()) if (id && id in held) held[id] = 1;
    I.touchHeld = held;
    st.l = held.l || keyHeld(0, 'l') ? 1 : 0;
    st.r = held.r || keyHeld(0, 'r') ? 1 : 0;
    st.u = held.u || keyHeld(0, 'u') ? 1 : 0;
    st.s = held.s || keyHeld(0, 's') ? 1 : 0;
  }
  I.touchHeld = { l: 0, r: 0, u: 0, s: 0 };

  I.attach = function (canvas) {
    canvas.addEventListener('pointerdown', (e) => {
      SCD.audio.unlock();
      if (e.pointerType === 'touch') I.touchSeen = true;
      const p = SCD.toLogical(e.clientX, e.clientY);
      const st = I.states[0];
      if (I.layout === 'platform') {
        const id = hit(p.x, p.y);
        I.pointers.set(e.pointerId, id);
        if (id === 'u') st.jc++;
        if (id === 's') st.sc++;
        if (!id) st.ac++;
      } else if (I.layout === 'tap') {
        I.pointers.set(e.pointerId, 'u');
        st.jc++;
        st.ac++;
      } else {
        I.pointers.set(e.pointerId, null);
        st.ac++;
      }
      recomputeTouchHeld();
      if (SCD.onCanvasTap) SCD.onCanvasTap(p.x, p.y);
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!I.pointers.has(e.pointerId) || I.layout !== 'platform') return;
      const prev = I.pointers.get(e.pointerId);
      // Chỉ cho trượt giữa hai nút di chuyển
      if (prev === 'l' || prev === 'r') {
        const p = SCD.toLogical(e.clientX, e.clientY);
        const id = hit(p.x, p.y);
        if (id === 'l' || id === 'r') I.pointers.set(e.pointerId, id);
        recomputeTouchHeld();
      }
    });
    const end = (e) => {
      I.pointers.delete(e.pointerId);
      recomputeTouchHeld();
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', end);

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      SCD.audio.unlock();
      if (I.keys.has(e.code)) return;
      I.keys.add(e.code);
      if (e.code === 'Escape') I.states[0].kc++;
      onKey(e.code, true);
      if (KEY_ALL.has(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      I.keys.delete(e.code);
      onKey(e.code, false);
    });
    window.addEventListener('blur', () => {
      I.keys.clear();
      I.pointers.clear();
      for (const st of I.states) Object.assign(st, { l: 0, r: 0, u: 0, s: 0 });
    });
  };

  // Bàn phím: chế độ online thì mọi phím đều điều khiển nhân vật của máy này.
  const MAP_P1 = { KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 's', KeyF: 's', Space: 'u' };
  const MAP_P2 = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 's', Slash: 's', Enter: 'a' };
  const KEY_ALL = new Set([...Object.keys(MAP_P1), ...Object.keys(MAP_P2)]);

  function keyHeld(idx, act) {
    if (I.local) {
      const map = idx === 0 ? MAP_P1 : MAP_P2;
      for (const k in map) if (map[k] === act && I.keys.has(k)) return true;
      return false;
    }
    for (const map of [MAP_P1, MAP_P2]) for (const k in map) if (map[k] === act && I.keys.has(k)) return true;
    return false;
  }

  function onKey(code, down) {
    let idx = 0,
      act = null;
    if (code in MAP_P1) act = MAP_P1[code];
    else if (code in MAP_P2) {
      act = MAP_P2[code];
      if (I.local) idx = 1;
    }
    if (!act) return;
    const st = I.states[idx];
    if (down) {
      if (act === 'u') {
        st.jc++;
        st.ac++;
      } else if (act === 's') st.sc++;
      else if (act === 'a') st.ac++;
      if (I.layout === 'tap' && (act === 's' || act === 'l' || act === 'r')) st.jc++;
    }
    for (let i = 0; i < 2; i++) {
      const s = I.states[i];
      const th = i === 0 ? I.touchHeld : { l: 0, r: 0, u: 0, s: 0 };
      s.l = th.l || keyHeld(i, 'l') ? 1 : 0;
      s.r = th.r || keyHeld(i, 'r') ? 1 : 0;
      s.u = th.u || keyHeld(i, 'u') ? 1 : 0;
      s.s = th.s || keyHeld(i, 's') ? 1 : 0;
    }
  }

  // Thiết bị cảm ứng: dời khung chơi lên để nút bấm không che nhân vật
  I.isTouch = function () {
    return I.touchSeen || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
  };

  I.get = function (idx) {
    return I.states[idx || 0];
  };

  I.snapshot = function (idx) {
    const s = I.states[idx || 0];
    return { l: s.l, r: s.r, u: s.u, s: s.s, jc: s.jc, sc: s.sc, ac: s.ac, kc: s.kc };
  };
})();
