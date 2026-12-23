// Màn 2 "Thuyền Giấy": co-op đồng thời. Mỗi người một mái chèo.
// Minh chèo mái trên (thuyền rẽ xuống), Thư chèo mái dưới (thuyền rẽ lên).
// Cùng chèo trong khoảnh khắc ngắn = "Đồng lòng": thuyền lao thẳng và nhanh.
(function () {
  'use strict';
  const SCD = window.SCD;
  const C = SCD.C;
  const M = SCD.M;
  const Art = SCD.art;

  const TOP = 172,
    BOT = 618;
  const FINISH = 9000;
  const SYNC_WIN = 0.4;

  // Đường đua sinh bằng seed cố định: hai máy giống hệt nhau
  const COURSE = (function () {
    const r = SCD.rng(42);
    const obs = [];
    const stars = [];
    let x = 1300;
    let lane = 0;
    while (x < FINISH - 300) {
      const p = x / FINISH;
      const gap = p < 0.35 ? 420 : p < 0.65 ? 300 : 250;
      lane = (lane + 1 + Math.floor(r() * 2)) % 3;
      const y = TOP + 70 + lane * ((BOT - TOP - 140) / 2) + (r() - 0.5) * 40;
      const roll = r();
      if (p < 0.35) {
        obs.push({ k: roll < 0.6 ? 'eraser' : 'clip', x, y, r: roll < 0.6 ? 40 : 30 });
      } else if (p < 0.65) {
        if (roll < 0.35) obs.push({ k: 'pencil', x, y, r: 26, len: 220 });
        else if (roll < 0.6) obs.push({ k: 'whirl', x, y, r: 95 });
        else obs.push({ k: 'eraser', x, y, r: 42 });
      } else {
        if (roll < 0.45)
          obs.push({ k: 'cap', x, y: (TOP + BOT) / 2, r: 30, amp: 150 + r() * 60, sp: 1.2 + r() * 0.9, ph: r() * 6 });
        else if (roll < 0.7) obs.push({ k: 'pencil', x, y, r: 26, len: 240 });
        else obs.push({ k: 'clip', x, y, r: 32 });
      }
      // sao giấy ở làn trống
      const sl = (lane + 1 + Math.floor(r() * 2)) % 3;
      stars.push({ x: x + gap * 0.5, y: TOP + 70 + sl * ((BOT - TOP - 140) / 2) });
      x += gap + r() * 80;
    }
    for (let i = 0; i < 5; i++) stars.unshift({ x: 500 + i * 140, y: (TOP + BOT) / 2 });
    return { obs, stars };
  })();

  function obsPos(o, time) {
    if (o.k === 'cap') return { x: o.x, y: o.y + Math.sin(time * o.sp + o.ph) * o.amp };
    return { x: o.x, y: o.y };
  }

  // Khoảng cách từ điểm tới vật cản (bút chì là đoạn thẳng)
  function obsDist(o, px, py, time) {
    const p = obsPos(o, time);
    if (o.k === 'pencil') {
      const x1 = p.x - o.len / 2,
        x2 = p.x + o.len / 2;
      const cx = M.clamp(px, x1, x2);
      return Math.hypot(px - cx, py - p.y);
    }
    return Math.hypot(px - p.x, py - p.y);
  }

  function fresh() {
    return {
      b: { x: 160, y: (TOP + BOT) / 2, a: 0, av: 0, v: 60 },
      hp: 3,
      inv: 0,
      time: 0,
      st: COURSE.stars.map(() => 0),
      ls: [-9, -9], // thời điểm chèo gần nhất của mỗi người
      cdw: [0, 0],
      sync: 0,
      fin: 0,
      fail: 0,
      done: false,
      stroke: [0, 0],
    };
  }

  const scene = {
    music: 'play',
    create() {
      return fresh();
    },
    controls() {
      return 'tap';
    },
    update(state, inputs, dt) {
      const b = state.b;
      state.time += dt;
      if (state.fin > 0) {
        state.fin += dt;
        b.x += 120 * dt;
        if (state.fin > 2.6) state.done = true;
        return;
      }
      if (state.fail > 0) {
        state.fail += dt;
        if (state.fail > 2.2) {
          const keep = { evn: state.evn, ev: state.ev };
          Object.assign(state, fresh(), keep);
          SCD.pushEvent(state, 'retry');
        }
        return;
      }
      state.inv = Math.max(0, state.inv - dt);
      state.stroke = state.stroke.map((s) => Math.max(0, s - dt));
      for (let i = 0; i < 2; i++) {
        state.cdw[i] = Math.max(0, state.cdw[i] - dt);
        if (inputs[i].jp && state.cdw[i] <= 0) {
          state.cdw[i] = 0.2;
          state.stroke[i] = 0.35;
          const other = 1 - i;
          const synced = state.time - state.ls[other] < SYNC_WIN;
          b.av += i === 0 ? 1.45 : -1.45;
          b.v += 70;
          if (synced) {
            b.v += 95;
            b.av *= 0.35;
            b.a *= 0.6;
            state.sync++;
            state.ls[other] = -9; // mỗi cặp chỉ tính một lần
            SCD.pushEvent(state, 'sync', { x: b.x, y: b.y });
          } else {
            state.ls[i] = state.time;
            SCD.pushEvent(state, 'paddle', { s: i });
          }
        }
      }
      // động lực học
      b.a += b.av * dt;
      b.av *= Math.exp(-3.2 * dt);
      b.a -= b.a * 0.55 * dt;
      b.a = M.clamp(b.a, -1.1, 1.1);
      b.v += (60 - b.v) * 0.75 * dt;
      b.v = Math.min(b.v, 440);
      b.x += (Math.cos(b.a) * b.v + 35) * dt;
      b.y += Math.sin(b.a) * b.v * dt;
      if (b.y < TOP) {
        b.y = TOP;
        b.a = Math.abs(b.a) * 0.4;
        b.v *= 0.75;
        SCD.pushEvent(state, 'bump');
      } else if (b.y > BOT) {
        b.y = BOT;
        b.a = -Math.abs(b.a) * 0.4;
        b.v *= 0.75;
        SCD.pushEvent(state, 'bump');
      }
      // vật cản
      for (const o of COURSE.obs) {
        if (Math.abs(o.x - b.x) > 400) continue;
        const d = obsDist(o, b.x, b.y, state.time);
        if (o.k === 'whirl') {
          if (d < o.r) {
            const p = obsPos(o, state.time);
            b.v *= 1 - 1.3 * dt;
            b.x += ((p.x - b.x) / (d || 1)) * 40 * dt;
            b.y += ((p.y - b.y) / (d || 1)) * 70 * dt;
            b.a += 0.9 * dt;
          }
          continue;
        }
        if (d < o.r + 24 && state.inv <= 0) {
          state.hp--;
          state.inv = 1.4;
          b.v *= 0.35;
          const p = obsPos(o, state.time);
          b.y += b.y < p.y ? -24 : 24;
          SCD.pushEvent(state, 'hit', { x: b.x, y: b.y });
          if (state.hp <= 0) {
            state.fail = 0.001;
            SCD.pushEvent(state, 'fail');
          }
        }
      }
      // sao giấy
      COURSE.stars.forEach((s, i) => {
        if (!state.st[i] && Math.hypot(s.x - b.x, s.y - b.y) < 46) {
          state.st[i] = 1;
          SCD.pushEvent(state, 'star', { x: s.x, y: s.y });
        }
      });
      if (b.x >= FINISH) {
        state.fin = 0.001;
        SCD.pushEvent(state, 'goal');
      }
    },

    render(ctx, state, rt) {
      const W = SCD.W,
        H = SCD.H;
      const t = rt.time;
      const b = state.b;
      const bx = rt.sm('bx', b.x),
        by = rt.sm('by', b.y);
      const ba = rt.sm('ba', b.a);
      rt.strokeA = rt.strokeA || [0, 0];

      SCD.drainEvents(state, rt.ev, (e) => {
        const A = SCD.audio;
        if (e.type === 'paddle') {
          A.play('paddle');
          rt.strokeA[e.s] = 1;
        } else if (e.type === 'sync') {
          A.play('sync');
          rt.strokeA[0] = rt.strokeA[1] = 1;
          rt.syncFlash = 0.6;
          Art.burst(e.x - 40, e.y, 14, 'rgba(243,235,221,0.9)', 200, 0.5);
        } else if (e.type === 'hit') {
          A.play('hurt');
          Art.burst(e.x, e.y, 16, C.paper, 220, 0.6);
          rt.shake = 0.3;
        } else if (e.type === 'star') {
          A.play('star');
          Art.burst(e.x, e.y, 10, C.gold, 180, 0.5);
        } else if (e.type === 'bump') A.play('land');
        else if (e.type === 'goal') A.play('win');
        else if (e.type === 'fail') A.play('hurt');
      });
      rt.strokeA = rt.strokeA.map((s) => Math.max(0, s - rt.dt * 3));
      rt.syncFlash = Math.max(0, (rt.syncFlash || 0) - rt.dt);
      rt.shake = Math.max(0, (rt.shake || 0) - rt.dt);

      const cam = Math.round(bx - W * 0.3);
      ctx.save();
      if (rt.shake > 0) ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
      drawRiver(ctx, cam, t);
      ctx.translate(-cam, 0);
      // vạch đích
      drawFinish(ctx, FINISH, t);
      // sao
      COURSE.stars.forEach((s, i) => {
        if (state.st[i] || s.x < cam - 50 || s.x > cam + W + 50) return;
        Art.icon(ctx, 'star', s.x, s.y + Math.sin(t * 3 + i) * 4, 16, C.gold);
      });
      // vật cản
      for (const o of COURSE.obs) {
        if (o.x < cam - 300 || o.x > cam + W + 300) continue;
        const p = obsPos(o, state.time);
        drawObstacle(ctx, o, p.x, p.y, t);
      }
      // thuyền
      const blink = state.inv > 0 && Math.sin(t * 30) > 0;
      if (!blink) drawBoat(ctx, bx, by, ba, t, rt.strokeA);
      Art.updateParticles(rt.dt);
      Art.drawParticles(ctx, 0, 0);
      ctx.restore();

      Art.grainOverlay(ctx, 0.05);
      Art.vignette(ctx, 0.3);
      // HUD
      Art.label(ctx, 'Chương 1 · Thuyền Giấy', 24, 34, 20, '#fbf7ef', 'left');
      Art.hearts(ctx, 40, 76, state.hp, 3);
      // thanh tiến độ: sợi chỉ đỏ
      const px0 = W / 2 - 220,
        pw = 440;
      ctx.strokeStyle = 'rgba(243,235,221,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px0, 36);
      ctx.lineTo(px0 + pw, 36);
      ctx.stroke();
      const k = M.clamp(b.x / FINISH, 0, 1);
      ctx.strokeStyle = C.red;
      ctx.beginPath();
      ctx.moveTo(px0, 36);
      ctx.lineTo(px0 + pw * k, 36);
      ctx.stroke();
      ctx.fillStyle = '#fbf7ef';
      ctx.beginPath();
      ctx.arc(px0 + pw * k, 36, 7, 0, Math.PI * 2);
      ctx.fill();
      const nStars = state.st.reduce((a, v) => a + v, 0);
      Art.icon(ctx, 'star', W - 120, 92, 14, C.gold);
      Art.label(ctx, nStars + '/' + COURSE.stars.length, W - 96, 92, 20, '#fbf7ef', 'left');
      if (state.sync > 0) Art.label(ctx, 'Đồng lòng × ' + state.sync, W - 30, 128, 18, C.lamp, 'right');
      if (rt.syncFlash > 0) Art.label(ctx, 'Đồng lòng!', W / 2, 140, 40 + rt.syncFlash * 20, C.lamp);
      // hướng dẫn đầu màn
      if (b.x < 1200 && state.fail === 0) {
        const me = rt.me;
        const lines =
          me === 0
            ? ['Bạn là Minh: chạm để chèo mái TRÊN', '(thuyền rẽ xuống)']
            : me === 1
              ? ['Bạn là Thư: chạm để chèo mái DƯỚI', '(thuyền rẽ lên)']
              : ['Minh (W) chèo mái trên · Thư (↑) chèo mái dưới', ''];
        Art.label(ctx, lines[0], W / 2, H - 92, 24, '#fbf7ef');
        if (lines[1]) Art.label(ctx, lines[1], W / 2, H - 60, 20, C.lamp);
        Art.label(ctx, 'Cùng chèo một lúc: thuyền đi thẳng và nhanh', W / 2, 96, 22, C.lamp);
      }
      if (state.fail > 0) Art.banner(ctx, 'Thuyền ướt sũng mất rồi', 'Thử lại nào...', Math.min(1, state.fail * 2));
      if (state.fin > 0)
        Art.banner(
          ctx,
          'Qua được biển mực!',
          'Đồng lòng ' + state.sync + ' lần · ' + nStars + ' sao giấy',
          Math.min(1, state.fin * 2),
        );
    },
  };

  function drawRiver(ctx, cam, t) {
    const W = SCD.W,
      H = SCD.H;
    // mặt bàn hai bên
    ctx.fillStyle = '#5e4636';
    ctx.fillRect(0, 0, W, H);
    // nước mực
    const g = ctx.createLinearGradient(0, TOP - 30, 0, BOT + 30);
    g.addColorStop(0, '#1e2742');
    g.addColorStop(0.5, '#27325a');
    g.addColorStop(1, '#1b2340');
    ctx.fillStyle = g;
    ctx.fillRect(0, TOP - 34, W, BOT - TOP + 68);
    // gợn sóng
    ctx.strokeStyle = 'rgba(200,210,240,0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const y = TOP + i * 52;
      ctx.beginPath();
      for (let x = -40; x < W + 40; x += 30) {
        const wx = x - ((cam * 0.9 + t * 30) % 60);
        const yy = y + Math.sin((wx + cam) * 0.02 + t * 2 + i) * 4;
        if (x === -40) ctx.moveTo(wx, yy);
        else ctx.lineTo(wx, yy);
      }
      ctx.stroke();
    }
    // bờ: gáy sách xếp hàng
    for (const side of [0, 1]) {
      const y0 = side === 0 ? 0 : BOT + 34;
      const h = side === 0 ? TOP - 34 : H - BOT - 34;
      const r = SCD.rng(side + 3);
      let x = -((cam * 1) % 900) - 900;
      const cols = ['#d9c6a7', '#c9a98a', '#b9c0b0', '#d4b2ad', '#bfc4d1', '#e9dcc4'];
      while (x < W + 60) {
        const w = 40 + Math.floor(r() * 60);
        ctx.fillStyle = cols[Math.floor(r() * cols.length)];
        ctx.fillRect(x, y0, w - 3, h);
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(x, side === 0 ? y0 + h - 8 : y0, w - 3, 8);
        x += w;
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, TOP - 34, W, 3);
    ctx.fillRect(0, BOT + 31, W, 3);
  }

  function drawBoat(ctx, x, y, a, t, strokeA) {
    ctx.save();
    ctx.translate(x, y);
    // bóng nước
    ctx.fillStyle = 'rgba(10,12,25,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 18, 70, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(a * 0.55);
    // mái chèo Minh (phía trên, xa)
    paddle(ctx, -6, -14, -1, strokeA[0], C.navy, t);
    // hai búp bê ngồi
    Art.doll(ctx, 'minh', -20, -4, { s: 0.55, f: 1, t, noShadow: true, anim: strokeA[0] > 0.3 ? 'pull' : 'idle' });
    Art.doll(ctx, 'thu', 22, 0, { s: 0.55, f: 1, t: t + 1, noShadow: true, anim: strokeA[1] > 0.3 ? 'pull' : 'idle' });
    // thân thuyền giấy
    ctx.fillStyle = '#f7f1e6';
    ctx.strokeStyle = 'rgba(42,41,51,0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-80, -6);
    ctx.lineTo(80, -6);
    ctx.lineTo(52, 22);
    ctx.lineTo(-52, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8dcc6';
    ctx.beginPath();
    ctx.moveTo(-80, -6);
    ctx.lineTo(-30, -6);
    ctx.lineTo(-52, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(80, -6);
    ctx.lineTo(30, -6);
    ctx.lineTo(52, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // sợi chỉ nối hai người
    const wa = Art.wrist(-20, -4, 1, 0.55),
      wb = Art.wrist(22, 0, 1, 0.55);
    Art.thread(ctx, wa.x, wa.y, wb.x, wb.y, 10, t, false);
    // mái chèo Thư (phía dưới, gần)
    paddle(ctx, 10, 20, 1, strokeA[1], C.rose, t);
    ctx.restore();
  }

  function paddle(ctx, x, y, side, k, col, t) {
    ctx.save();
    ctx.translate(x, y);
    const ang = side * (0.5 + Math.sin(k * Math.PI) * 0.7);
    ctx.rotate(ang);
    ctx.strokeStyle = '#a07e5a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, side * 46);
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(0, side * 52, 7, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawObstacle(ctx, o, x, y, t) {
    ctx.save();
    ctx.translate(x, y);
    if (o.k === 'eraser') {
      ctx.rotate(Math.sin(t + o.x) * 0.15);
      ctx.fillStyle = 'rgba(10,12,25,0.3)';
      Art.rr(ctx, -38, -22, 80, 52, 10);
      ctx.fill();
      ctx.fillStyle = C.eraser;
      Art.rr(ctx, -42, -30, 80, 52, 10);
      ctx.fill();
      ctx.fillStyle = '#5d7aa8';
      ctx.fillRect(-42, -30, 28, 52);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(-42, -30, 80, 6);
    } else if (o.k === 'clip') {
      ctx.rotate(0.6 + Math.sin(t * 0.8 + o.x) * 0.2);
      ctx.strokeStyle = '#b8bfc9';
      ctx.lineWidth = 5;
      Art.rr(ctx, -16, -36, 32, 72, 16);
      ctx.stroke();
      Art.rr(ctx, -8, -24, 16, 50, 8);
      ctx.stroke();
    } else if (o.k === 'pencil') {
      ctx.fillStyle = 'rgba(10,12,25,0.3)';
      ctx.fillRect(-o.len / 2 + 6, 6, o.len, 24);
      ctx.fillStyle = '#d6ac56';
      ctx.fillRect(-o.len / 2, -12, o.len - 40, 24);
      ctx.fillStyle = '#c29745';
      ctx.fillRect(-o.len / 2, -4, o.len - 40, 8);
      ctx.fillStyle = '#ead2a8';
      ctx.beginPath();
      ctx.moveTo(o.len / 2 - 40, -12);
      ctx.lineTo(o.len / 2, 0);
      ctx.lineTo(o.len / 2 - 40, 12);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.moveTo(o.len / 2 - 12, -4);
      ctx.lineTo(o.len / 2, 0);
      ctx.lineTo(o.len / 2 - 12, 4);
      ctx.fill();
      ctx.fillStyle = C.eraser;
      ctx.fillRect(-o.len / 2 - 18, -12, 18, 24);
    } else if (o.k === 'cap') {
      ctx.fillStyle = 'rgba(10,12,25,0.3)';
      Art.rr(ctx, -20, -30, 46, 70, 20);
      ctx.fill();
      ctx.fillStyle = C.navyDark;
      Art.rr(ctx, -24, -36, 46, 70, 20);
      ctx.fill();
      ctx.fillStyle = C.gold;
      ctx.fillRect(14, -30, 6, 50);
    } else if (o.k === 'whirl') {
      ctx.rotate(t * 2);
      ctx.strokeStyle = 'rgba(120,140,200,0.45)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 4; a += 0.2) {
          const r = 6 + a * 7;
          ctx.lineTo(Math.cos(a + i * 2.1) * r, Math.sin(a + i * 2.1) * r * 0.6);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawFinish(ctx, x, t) {
    ctx.save();
    ctx.strokeStyle = '#9aa0a8';
    ctx.lineWidth = 4;
    for (const y of [TOP - 40, BOT + 40]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 90);
      ctx.stroke();
    }
    // dải chỉ đỏ căng ngang làm vạch đích
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, TOP - 120);
    ctx.quadraticCurveTo(x + 10, (TOP + BOT) / 2 + Math.sin(t) * 10, x, BOT - 40);
    ctx.stroke();
    ctx.restore();
  }

  scene.COURSE = COURSE;
  scene.FINISH = FINISH;
  SCD.scenes = SCD.scenes || {};
  SCD.scenes.boat = scene;
})();
