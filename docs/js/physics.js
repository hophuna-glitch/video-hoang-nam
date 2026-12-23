// Vật lý platformer dùng chung cho màn 1 và màn boss.
(function () {
  'use strict';
  const SCD = window.SCD;
  const M = SCD.M;

  const P = (SCD.phys = {
    GRAV: 2200,
    SPEED: 300,
    JUMP: 820,
    MAXFALL: 1250,
    BW: 36,
    BH: 78,
  });

  P.makeBody = function (who, x, y) {
    return {
      who,
      x,
      y,
      vx: 0,
      vy: 0,
      f: who === 'minh' ? 1 : -1,
      g: 0, // grounded
      coy: 0,
      jbuf: 0,
      lock: 0, // thời gian bị kéo bay, không tự điều khiển
      yvx: 0,
      cd: 0, // hồi chiêu kỹ năng
      inv: 0, // bất tử sau khi trúng đòn
      anim: 'idle',
      on: null, // đang đứng trên đầu ai
    };
  };

  P.rect = function (b) {
    return { x: b.x - P.BW / 2, y: b.y - P.BH, w: P.BW, h: P.BH };
  };

  function overlap(b, s) {
    return b.x - P.BW / 2 < s.x + s.w && b.x + P.BW / 2 > s.x && b.y - P.BH < s.y + s.h && b.y > s.y;
  }

  // Một bước di chuyển, va chạm với danh sách khối đặc
  P.step = function (b, inp, dt, solids, state) {
    const wasG = b.g;
    if (b.lock > 0) {
      b.lock -= dt;
      b.vx = b.yvx;
    } else {
      const dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
      const target = dir * P.SPEED;
      const acc = b.g ? 3400 : 2200;
      b.vx = M.approach(b.vx, target, acc * dt);
      if (dir) b.f = dir;
    }
    if (inp.jp) b.jbuf = 0.13;
    else b.jbuf -= dt;
    if (b.g) b.coy = 0.1;
    else b.coy -= dt;
    if (b.jbuf > 0 && b.coy > 0 && b.lock <= 0) {
      b.vy = -P.JUMP;
      b.jbuf = 0;
      b.coy = 0;
      b.g = 0;
      b.on = null;
      if (state) SCD.pushEvent(state, 'jump', { w: b.who });
    }
    // thả nút sớm thì nhảy thấp
    if (!inp.u && b.vy < -280 && b.lock <= 0) b.vy += P.GRAV * dt * 1.4;
    b.vy = Math.min(b.vy + P.GRAV * dt, P.MAXFALL);

    const dist = Math.max(Math.abs(b.vx), Math.abs(b.vy)) * dt;
    const n = Math.max(1, Math.ceil(dist / 10));
    const sdt = dt / n;
    b.g = 0;
    for (let i = 0; i < n; i++) {
      // trục X
      b.x += b.vx * sdt;
      for (const s of solids) {
        if (s.off || !overlap(b, s)) continue;
        if (b.vx > 0) b.x = s.x - P.BW / 2;
        else if (b.vx < 0) b.x = s.x + s.w + P.BW / 2;
        else {
          // bị đẩy vào trong khối: đẩy ra phía gần nhất
          const cx = s.x + s.w / 2;
          b.x = b.x < cx ? s.x - P.BW / 2 : s.x + s.w + P.BW / 2;
        }
        if (b.lock <= 0) b.vx = 0;
      }
      // trục Y
      b.y += b.vy * sdt;
      for (const s of solids) {
        if (s.off || !overlap(b, s)) continue;
        if (b.vy >= 0) {
          b.y = s.y;
          b.vy = 0;
          b.g = 1;
        } else {
          // corner correction: chỉ chạm mép trần vài pixel thì trượt ra, không cụng đầu
          const ol = b.x + P.BW / 2 - s.x;
          const or = s.x + s.w - (b.x - P.BW / 2);
          if (ol < 16) {
            b.x -= ol + 0.01;
            continue;
          }
          if (or < 16) {
            b.x += or + 0.01;
            continue;
          }
          b.y = s.y + s.h + P.BH;
          b.vy = 0;
        }
      }
    }
    if (b.g && !wasG && state) SCD.pushEvent(state, 'land', { w: b.who, x: b.x, y: b.y });
    if (b.g && b.lock > 0) b.lock = 0;
    b.cd = Math.max(0, b.cd - dt);
    b.inv = Math.max(0, b.inv - dt);
  };

  // Đứng lên đầu người kia (gọi sau khi cả hai đã bước)
  P.headStand = function (a, other, prevY) {
    const top = other.y - P.BH;
    if (a.vy >= 0 && prevY <= top + 4 && a.y >= top && Math.abs(a.x - other.x) < P.BW * 0.85) {
      a.y = top;
      a.vy = 0;
      if (!a.g) a.landedHead = true;
      a.g = 1;
      a.on = other.who;
      a.coy = 0.1;
    } else if (a.on === other.who && !(Math.abs(a.x - other.x) < P.BW * 0.85 && Math.abs(a.y - top) < 6)) {
      a.on = null;
    }
  };

  // Ràng buộc sợi chỉ: khoảng cách tối đa len giữa hai người
  // Người đứng trên đất làm điểm neo cho người đang lơ lửng.
  P.thread = function (a, b, len, inpA, inpB, dt) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 0.0001;
    if (d <= len) return { taut: false, slack: len - d };
    const nx = dx / d,
      ny = dy / d;
    const excess = d - len;
    let wa, wb;
    if (a.g && !b.g) {
      wa = 0;
      wb = 1;
    } else if (b.g && !a.g) {
      wa = 1;
      wb = 0;
    } else {
      wa = 0.5;
      wb = 0.5;
    }
    a.x += nx * excess * wa;
    a.y += ny * excess * wa;
    b.x -= nx * excess * wb;
    b.y -= ny * excess * wb;
    const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (rv > 0) {
      a.vx += nx * rv * wa;
      a.vy += ny * rv * wa;
      b.vx -= nx * rv * wb;
      b.vy -= ny * rv * wb;
    }
    // Người đứng đất bị kéo trượt dần về phía người đang treo, trừ khi cố bước ngược lại
    const drag = 70 * dt;
    if (a.g && !b.g && b.lock <= 0) {
      const away = (inpA.r && nx < 0) || (inpA.l && nx > 0);
      if (!away) a.x += M.sign(nx) * drag;
    } else if (b.g && !a.g && a.lock <= 0) {
      const away = (inpB.r && nx > 0) || (inpB.l && nx < 0);
      if (!away) b.x -= M.sign(nx) * drag;
    }
    return { taut: true, slack: 0 };
  };

  // Đẩy ra khỏi khối đặc sau khi bị sợi chỉ kéo
  P.depenetrate = function (b, solids) {
    for (const s of solids) {
      if (s.off || !overlap(b, s)) continue;
      const pushUp = b.y - s.y;
      const pushDown = s.y + s.h - (b.y - P.BH);
      const pushL = b.x + P.BW / 2 - s.x;
      const pushR = s.x + s.w - (b.x - P.BW / 2);
      const m = Math.min(pushUp, pushDown, pushL, pushR);
      if (m === pushUp) {
        b.y = s.y;
        if (b.vy > 0) b.vy = 0;
        b.g = 1;
      } else if (m === pushDown) {
        b.y = s.y + s.h + P.BH;
        if (b.vy < 0) b.vy = 0;
      } else if (m === pushL) b.x = s.x - P.BW / 2;
      else b.x = s.x + s.w + P.BW / 2;
    }
  };

  // Thư giật chỉ: Minh bay theo quỹ đạo parabol tới chỗ Thư
  P.yank = function (puller, target) {
    // đáp xuống cạnh người kéo, không rơi trúng đầu
    const side = Math.sign(target.x - puller.x) || -puller.f || 1;
    const dx = puller.x + side * 44 - target.x;
    const dy = puller.y - 8 - target.y;
    const d = Math.hypot(dx, dy);
    const T = 0.55 + d / 2000;
    let vx = dx / T;
    let vy = (dy - 0.5 * P.GRAV * T * T) / T;
    vy = Math.max(vy, -1350);
    vx = M.clamp(vx, -700, 700);
    target.vx = vx;
    target.yvx = vx;
    target.vy = vy;
    target.lock = T * 0.92;
    target.g = 0;
    target.on = null;
    target.coy = 0;
  };

  P.animFor = function (b, t) {
    if (b.lock > 0) return 'fall';
    if (!b.g) return b.vy < 0 ? 'jump' : 'fall';
    if (Math.abs(b.vx) > 30) return 'run';
    return 'idle';
  };
})();
