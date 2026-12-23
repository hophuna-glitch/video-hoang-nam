// Sợi Chỉ Đỏ — lõi chung: namespace, tiện ích, màn hình logic.
(function () {
  'use strict';

  const SCD = (window.SCD = window.SCD || {});

  SCD.VERSION = '0.1.0';
  SCD.H = 720; // chiều cao logic cố định
  SCD.W = 1280; // chiều rộng logic, tính lại theo tỉ lệ màn hình

  // Bảng màu: thế giới giấy trầm, chỉ sợi chỉ đỏ là bão hoà.
  SCD.C = {
    night: '#1d2130',
    night2: '#272c3e',
    wall: '#2a2f42',
    paper: '#f3ebdd',
    paper2: '#e6d9c3',
    paperShade: '#cdbca1',
    ink: '#2a2933',
    inkSoft: '#4a4856',
    navy: '#33425f',
    navyDark: '#232e45',
    rose: '#c98d8c',
    roseDark: '#a86b6c',
    sage: '#97a688',
    wood: '#7d5f47',
    woodDark: '#5e4636',
    lamp: '#f5dca6',
    gold: '#d9b36a',
    red: '#e0373d',
    redGlow: 'rgba(224,55,61,0.45)',
    skin: '#f6dccb',
    blush: 'rgba(230,120,120,0.45)',
    hairM: '#2b2730',
    hairT: '#3a2a2c',
    eraser: '#e4a9a3',
    eraserDark: '#c47f7a',
  };

  SCD.FONT_UI = '"Be Vietnam Pro", "Segoe UI", Roboto, Arial, sans-serif';
  SCD.FONT_TITLE = '"Playfair Display", Georgia, "Times New Roman", serif';

  // ---------- Toán ----------
  const M = (SCD.M = {
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    dist: (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay),
    sign: (v) => (v < 0 ? -1 : v > 0 ? 1 : 0),
    approach: (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target)),
    rectsOverlap: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    easeOut: (t) => 1 - Math.pow(1 - t, 3),
    easeInOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    // Đoạn thẳng (x1,y1)-(x2,y2) có cắt hình chữ nhật r không
    segRect(x1, y1, x2, y2, r) {
      let t0 = 0,
        t1 = 1;
      const dx = x2 - x1,
        dy = y2 - y1;
      const p = [-dx, dx, -dy, dy];
      const q = [x1 - r.x, r.x + r.w - x1, y1 - r.y, r.y + r.h - y1];
      for (let i = 0; i < 4; i++) {
        if (p[i] === 0) {
          if (q[i] < 0) return false;
        } else {
          const t = q[i] / p[i];
          if (p[i] < 0) {
            if (t > t1) return false;
            if (t > t0) t0 = t;
          } else {
            if (t < t0) return false;
            if (t < t1) t1 = t;
          }
        }
      }
      return true;
    },
  });

  // RNG có seed để màn chơi giống nhau trên hai máy
  SCD.rng = function (seed) {
    let s = seed >>> 0 || 1;
    return function () {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return ((s >>> 0) % 100000) / 100000;
    };
  };

  // Tham số URL
  SCD.params = new URLSearchParams(location.search);

  // ---------- Màn hình ----------
  const view = (SCD.view = {
    scale: 1,
    ox: 0,
    oy: 0,
    dpr: 1,
    cw: 0,
    ch: 0,
    portrait: false,
  });

  SCD.resize = function (canvas) {
    const cw = window.innerWidth;
    const ch = window.innerHeight;
    view.portrait = ch > cw * 1.05;
    const aspect = cw / ch;
    SCD.W = Math.round(M.clamp(SCD.H * aspect, 1024, 1720));
    view.scale = Math.min(cw / SCD.W, ch / SCD.H);
    view.ox = (cw - SCD.W * view.scale) / 2;
    view.oy = (ch - SCD.H * view.scale) / 2;
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.cw = cw;
    view.ch = ch;
    canvas.width = Math.round(cw * view.dpr);
    canvas.height = Math.round(ch * view.dpr);
    canvas.style.width = cw + 'px';
    canvas.style.height = ch + 'px';
  };

  SCD.toLogical = function (clientX, clientY) {
    return {
      x: (clientX - view.ox) / view.scale,
      y: (clientY - view.oy) / view.scale,
    };
  };

  // Hàng đợi sự kiện trong state (để cả hai máy cùng phát hiệu ứng/âm thanh)
  SCD.pushEvent = function (state, type, data) {
    state.evn = (state.evn || 0) + 1;
    state.ev = state.ev || [];
    state.ev.push(Object.assign({ id: state.evn, type }, data || {}));
    if (state.ev.length > 24) state.ev.splice(0, state.ev.length - 24);
  };

  // Đọc các sự kiện mới chưa xử lý ở phía render
  SCD.drainEvents = function (state, tracker, fn) {
    if (!state.ev) return;
    for (const e of state.ev) {
      if (e.id > tracker.last) {
        tracker.last = e.id;
        fn(e);
      }
    }
  };

  // Làm mượt vị trí khi hiển thị (máy khách nhận snapshot 30 lần/giây)
  SCD.smooth = function (obj, key, target, k) {
    const rk = '_r' + key;
    if (obj[rk] === undefined || Math.abs(obj[rk] - target) > 220) obj[rk] = target;
    else obj[rk] += (target - obj[rk]) * k;
    return obj[rk];
  };
})();
