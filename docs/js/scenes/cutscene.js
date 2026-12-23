// Cảnh kể chuyện: khung tranh + hộp thoại chữ chạy. Ai chạm cũng sang câu tiếp.
(function () {
  'use strict';
  const SCD = window.SCD;
  const C = SCD.C;
  const Art = SCD.art;
  const M = SCD.M;

  const CPS = 40; // ký tự mỗi giây

  function panels(state) {
    const s = SCD.story[state.script];
    return typeof s === 'function' ? s(state.v) : s;
  }

  const scene = {
    music: 'calm',
    create(params) {
      return { script: params.script, v: params.v, p: 0, l: 0, t: 0, done: false };
    },
    controls() {
      return 'cutscene';
    },
    canSkip: true,
    update(state, inputs, dt) {
      const ps = panels(state);
      const panel = ps[state.p];
      const line = panel.lines[state.l];
      state.t += dt;
      const full = line.text.length / CPS;
      const adv = inputs.some((i) => i.ap);
      const isCard = panel.bg === 'card';
      if (inputs.some((i) => i.kp)) {
        state.done = true;
        return;
      }
      let next = false;
      if (isCard) {
        if (state.t > 3.2 || (adv && state.t > 0.8)) next = true;
      } else if (adv && state.t > 0.15) {
        if (state.t < full) state.t = full + 0.01;
        else next = true;
      }
      if (next) {
        state.t = 0;
        state.l++;
        if (state.l >= panel.lines.length) {
          state.l = 0;
          state.p++;
          if (state.p >= ps.length) {
            state.p = ps.length - 1;
            state.l = panel.lines.length - 1;
            state.done = true;
          }
        }
        SCD.pushEvent(state, 'line');
      }
    },
    render(ctx, state, rt) {
      const ps = panels(state);
      const panel = ps[Math.min(state.p, ps.length - 1)];
      const line = panel.lines[Math.min(state.l, panel.lines.length - 1)];
      const t = rt.time;
      SCD.drainEvents(state, rt.ev, (e) => {
        if (e.type === 'line') SCD.audio.play('click');
      });
      if (rt.lastPanel !== state.p) {
        rt.lastPanel = state.p;
        rt.panelT = 0;
      }
      rt.panelT = (rt.panelT || 0) + rt.dt;
      const bgFn = BG[panel.bg] || BG.desk;
      bgFn(ctx, t, panel, rt);

      // dàn nhân vật
      const pos = [];
      (panel.cast || []).forEach((c, i) => {
        const x = c.x * SCD.W;
        let y = c.y * SCD.H;
        if (c.float) y += Math.sin(t * 1.8) * 10;
        const speaking = line.who === c.who;
        const expr = speaking && line.expr ? line.expr : rt.exprs[c.who] || c.expr || 'normal';
        if (speaking && line.expr) rt.exprs[c.who] = line.expr;
        if (c.float) drawCloud(ctx, x, y + 6, c.s);
        Art.doll(ctx, c.who, x, y, {
          s: c.s * (speaking ? 1.03 : 1),
          f: c.f,
          t: t + i,
          expr,
          anim: speaking ? 'idle' : 'idle',
          noShadow: c.float,
        });
        if (c.who === 'ongto') drawThreadBall(ctx, x + 22 * c.s * c.f, y - 34 * c.s, c.s, t);
        pos.push({ x, y, s: c.s, f: c.f });
      });
      if (panel.thread && pos.length >= 2) {
        const a = pos[panel.thread[0]],
          b = pos[panel.thread[1]];
        const wa = Art.wrist(a.x, a.y, a.f, a.s);
        const wb = Art.wrist(b.x, b.y, b.f, b.s);
        Art.thread(ctx, wa.x, wa.y, wb.x, wb.y, 70, t, !!panel.glow);
      }
      if (panel.card) {
        drawCard(ctx, panel.card, rt.panelT);
      }
      Art.grainOverlay(ctx, 0.06);
      Art.vignette(ctx, 0.35);

      // hộp thoại
      if (line.text) {
        const shown = Math.floor(state.t * CPS);
        const sp = line.who ? SCD.SPEAKERS[line.who] : null;
        const castEntry = (panel.cast || []).find((c) => c.who === line.who);
        const side = castEntry && castEntry.x > 0.55 ? 'right' : 'left';
        Art.dialogBox(ctx, sp ? sp.name : null, sp ? sp.color : null, line.text, shown, t, side);
        if (shown < line.text.length && Math.floor(shown / 2) !== rt.blipN) {
          rt.blipN = Math.floor(shown / 2);
          SCD.audio.play('blip');
        }
      }
      // nút bỏ qua
      ctx.save();
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = 'rgba(243,235,221,0.16)';
      Art.rr(ctx, 24, 24, 140, 46, 23);
      ctx.fill();
      ctx.fillStyle = '#fbf7ef';
      ctx.font = '600 19px ' + SCD.FONT_UI;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Bỏ qua  ›', 94, 48);
      ctx.restore();
    },
    skipRect() {
      return { x: 0, y: 0, w: 200, h: 96 };
    },
  };

  function drawCloud(ctx, x, y, s) {
    ctx.save();
    ctx.fillStyle = 'rgba(243,235,221,0.9)';
    ctx.beginPath();
    ctx.ellipse(x, y, 34 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 18 * s, y - 4 * s, 16 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 16 * s, y - 5 * s, 18 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawThreadBall(ctx, x, y, s, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#b8292f';
    ctx.beginPath();
    ctx.arc(0, 0, 7 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 1.2 * s;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, 7 * s, 3 * s, i * 0.8 + t * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
    // sợi chỉ thả lơ lửng
    ctx.beginPath();
    ctx.moveTo(0, 6 * s);
    ctx.bezierCurveTo(10 * s, 30 * s, -12 * s, 50 * s, 6 * s + Math.sin(t * 2) * 4, 70 * s);
    ctx.stroke();
    ctx.restore();
  }

  function drawCard(ctx, card, pt) {
    const W = SCD.W,
      H = SCD.H;
    ctx.save();
    const a = M.clamp(pt / 0.8, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#fbf7ef';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '500 26px ' + SCD.FONT_UI;
    ctx.fillStyle = C.lamp;
    ctx.fillText(card[0], W / 2, H / 2 - 64);
    ctx.font = 'italic 700 64px ' + SCD.FONT_TITLE;
    ctx.fillStyle = '#fbf7ef';
    ctx.fillText(card[1], W / 2, H / 2 + 6);
    // sợi chỉ đỏ chạy ngang
    const k = M.easeInOut(M.clamp(pt / 1.6, 0, 1));
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const x0 = W / 2 - 260,
      x1 = W / 2 - 260 + 520 * k;
    ctx.moveTo(x0, H / 2 + 70);
    for (let x = x0; x <= x1; x += 8) ctx.lineTo(x, H / 2 + 70 + Math.sin(x * 0.03) * 4);
    ctx.stroke();
    ctx.restore();
  }

  // ---------- Bối cảnh ----------
  const BG = {};

  BG.card = function (ctx) {
    ctx.fillStyle = '#16141e';
    ctx.fillRect(0, 0, SCD.W, SCD.H);
  };

  BG.apartment = function (ctx, t) {
    const W = SCD.W,
      H = SCD.H;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#171b2a');
    g.addColorStop(1, '#221f2c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // cửa sổ lớn nhìn ra cảng
    const wx = W * 0.5 - 300,
      wy = 40,
      ww = 600,
      wh = 290;
    const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
    sky.addColorStop(0, '#1d2742');
    sky.addColorStop(1, '#3a3550');
    ctx.fillStyle = sky;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.fillStyle = 'rgba(240,232,210,0.95)';
    ctx.beginPath();
    ctx.arc(wx + ww * 0.75, wy + 80, 34, 0, Math.PI * 2);
    ctx.fill();
    // cần cẩu cảng
    ctx.strokeStyle = '#0f1220';
    ctx.fillStyle = '#0f1220';
    ctx.lineWidth = 5;
    for (const cx of [wx + 120, wx + 250, wx + 520]) {
      ctx.beginPath();
      ctx.moveTo(cx, wy + wh);
      ctx.lineTo(cx, wy + 170);
      ctx.lineTo(cx + 90, wy + 170);
      ctx.moveTo(cx - 30, wy + 170);
      ctx.lineTo(cx, wy + 150);
      ctx.lineTo(cx + 60, wy + 170);
      ctx.stroke();
    }
    // nhà cao tầng
    const r = SCD.rng(21);
    ctx.save();
    ctx.beginPath();
    ctx.rect(wx, wy, ww, wh);
    ctx.clip();
    let bx = wx;
    while (bx < wx + ww) {
      const bw = 30 + r() * 50,
        bh = 50 + r() * 110;
      ctx.fillStyle = '#121626';
      ctx.fillRect(bx, wy + wh - bh, bw, bh);
      for (let i = 0; i < 6; i++) {
        if (r() > 0.55) {
          ctx.fillStyle = 'rgba(245,215,150,0.55)';
          ctx.fillRect(bx + 4 + r() * (bw - 10), wy + wh - bh + 8 + r() * (bh - 16), 3, 4);
        }
      }
      bx += bw + 4;
    }
    ctx.restore();
    ctx.strokeStyle = '#2d2a3a';
    ctx.lineWidth = 14;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(wx + ww / 2, wy);
    ctx.lineTo(wx + ww / 2, wy + wh);
    ctx.stroke();
    // đèn thả
    const lx = W / 2;
    ctx.strokeStyle = '#0c0d14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, 250);
    ctx.stroke();
    const lg = ctx.createRadialGradient(lx, 270, 10, lx, 380, 520);
    lg.addColorStop(0, 'rgba(245,220,166,0.5)');
    lg.addColorStop(1, 'rgba(245,220,166,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#d9b36a';
    ctx.beginPath();
    ctx.moveTo(lx - 40, 280);
    ctx.lineTo(lx + 40, 280);
    ctx.lineTo(lx + 18, 248);
    ctx.lineTo(lx - 18, 248);
    ctx.closePath();
    ctx.fill();
    // bàn ăn
    ctx.fillStyle = '#3b2c27';
    ctx.fillRect(W / 2 - 300, 420, 600, 22);
    ctx.fillRect(W / 2 - 280, 442, 16, 160);
    ctx.fillRect(W / 2 + 264, 442, 16, 160);
    // hai bóng người quay lưng vào nhau
    silhouette(ctx, W / 2 - 360, 600, 1, t);
    silhouette(ctx, W / 2 + 360, 600, -1, t + 1);
    // cửa hé, bóng nhỏ
    ctx.fillStyle = '#0d0e15';
    ctx.fillRect(W - 150, 150, 120, 450);
    ctx.fillStyle = 'rgba(245,220,166,0.35)';
    ctx.fillRect(W - 150, 150, 12, 450);
    ctx.fillStyle = '#0a0b10';
    ctx.beginPath();
    ctx.arc(W - 118, 420, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(W - 132, 434, 28, 70);
  };

  function silhouette(ctx, x, y, f, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(f, 1);
    ctx.fillStyle = '#0e0f17';
    // ghế
    ctx.fillRect(-60, -170, 14, 170);
    ctx.fillRect(-60, -70, 90, 12);
    // người ngồi, cúi đầu, quay ra ngoài
    ctx.beginPath();
    ctx.ellipse(-28, -200 + Math.sin(t) * 1.5, 26, 30, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-56, -170);
    ctx.quadraticCurveTo(-60, -90, -40, -64);
    ctx.lineTo(30, -64);
    ctx.lineTo(30, -40);
    ctx.lineTo(40, 0);
    ctx.lineTo(20, 0);
    ctx.lineTo(10, -40);
    ctx.lineTo(-30, -40);
    ctx.quadraticCurveTo(-10, -120, -6, -170);
    ctx.closePath();
    ctx.fill();
    // viền sáng từ đèn
    ctx.strokeStyle = 'rgba(245,220,166,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-28, -200, 26, 30, -0.2, -0.6, 0.9);
    ctx.stroke();
    ctx.restore();
  }

  BG.bongroom = function (ctx, t) {
    const W = SCD.W,
      H = SCD.H;
    ctx.fillStyle = '#2a2a3d';
    ctx.fillRect(0, 0, W, H);
    // cửa sổ có trăng
    ctx.fillStyle = '#1b2036';
    Art.rr(ctx, W * 0.55, 50, 380, 280, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(240,232,210,0.95)';
    ctx.beginPath();
    ctx.arc(W * 0.55 + 270, 130, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3d4058';
    ctx.lineWidth = 10;
    Art.rr(ctx, W * 0.55, 50, 380, 280, 8);
    ctx.stroke();
    // ánh đèn bàn ấm
    const lg = ctx.createRadialGradient(W * 0.25, 120, 10, W * 0.4, 380, 700);
    lg.addColorStop(0, 'rgba(245,220,166,0.6)');
    lg.addColorStop(1, 'rgba(245,220,166,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);
    // mặt bàn
    ctx.fillStyle = '#7d5f47';
    ctx.fillRect(0, 420, W, H - 420);
    ctx.fillStyle = 'rgba(255,240,210,0.15)';
    ctx.fillRect(0, 420, W, 6);
    // tờ giấy + hai búp bê nhỏ buộc chỉ
    ctx.fillStyle = C.paper;
    ctx.save();
    ctx.translate(W * 0.66, 470);
    ctx.rotate(-0.05);
    ctx.fillRect(-170, -40, 340, 110);
    ctx.restore();
    const ax = W * 0.6,
      bx = W * 0.72,
      fy = 500;
    Art.doll(ctx, 'minh', ax, fy, { s: 1.15, f: 1, t, expr: 'closed', still: true });
    Art.doll(ctx, 'thu', bx, fy, { s: 1.15, f: -1, t, expr: 'closed', still: true });
    const wa = Art.wrist(ax, fy, 1, 1.15),
      wb = Art.wrist(bx, fy, -1, 1.15);
    Art.thread(ctx, wa.x, wa.y, wb.x, wb.y, 30, t, true);
    // cây kéo trên bàn
    ctx.save();
    ctx.translate(W * 0.88, 480);
    ctx.rotate(0.5);
    Art.icon(ctx, 'cut', 0, 0, 40, '#8a8f99');
    ctx.restore();
  };

  BG.moon = function (ctx, t) {
    const W = SCD.W,
      H = SCD.H;
    ctx.fillStyle = '#141a30';
    ctx.fillRect(0, 0, W, H);
    const mg = ctx.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.42, 520);
    mg.addColorStop(0, 'rgba(250,240,215,0.95)');
    mg.addColorStop(0.35, 'rgba(250,240,215,0.35)');
    mg.addColorStop(1, 'rgba(250,240,215,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(252,246,230,0.95)';
    ctx.beginPath();
    ctx.arc(W / 2, H * 0.42, 170, 0, Math.PI * 2);
    ctx.fill();
    // các sợi chỉ đỏ bay
    ctx.strokeStyle = 'rgba(224,55,61,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 14) {
        const y = H * 0.2 + i * 110 + Math.sin(x * 0.006 + t * 0.8 + i) * 50;
        if (x === -20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // lấp lánh
    const r = SCD.rng(5);
    for (let i = 0; i < 60; i++) {
      const a = 0.3 + 0.7 * Math.abs(Math.sin(t * 2 + i));
      ctx.fillStyle = 'rgba(245,220,166,' + a + ')';
      ctx.fillRect(r() * W, r() * H, 2, 2);
    }
  };

  BG.desk = function (ctx, t, panel) {
    Art.roomBg(ctx, 0, t);
    const W = SCD.W,
      H = SCD.H;
    // bút chì khổng lồ phía sau
    ctx.save();
    ctx.translate(W * 0.18, 470);
    ctx.rotate(-0.12);
    ctx.fillStyle = '#c9a35e';
    ctx.fillRect(-60, -20, 520, 40);
    ctx.fillStyle = '#e4c9a0';
    ctx.beginPath();
    ctx.moveTo(460, -20);
    ctx.lineTo(540, 0);
    ctx.lineTo(460, 20);
    ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.moveTo(515, -6);
    ctx.lineTo(540, 0);
    ctx.lineTo(515, 6);
    ctx.fill();
    ctx.fillStyle = C.eraser;
    ctx.fillRect(-100, -20, 40, 40);
    ctx.restore();
    // tờ giấy dưới chân
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 520, W, H - 520);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, 520, W, 4);
    ctx.strokeStyle = 'rgba(120,140,190,0.3)';
    ctx.lineWidth = 1;
    for (let y = 550; y < H; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    if (panel && panel.crane) Art.crane(ctx, W * 0.16, 420, 1.2, t, true);
  };

  BG.eraser = function (ctx, t, panel, rt) {
    BG.desk(ctx, t, panel);
    const W = SCD.W;
    const k = M.easeOut(M.clamp((rt.panelT || 0) / 1.2, 0, 1));
    ctx.save();
    ctx.translate(W * 0.5 + Math.sin(t * 30) * (1 - k) * 6, -260 + 330 * k);
    ctx.fillStyle = 'rgba(20,10,20,0.35)';
    ctx.fillRect(-330, 20, 660, 300);
    ctx.fillStyle = C.eraser;
    Art.rr(ctx, -320, 0, 640, 300, 30);
    ctx.fill();
    ctx.fillStyle = '#5d7aa8';
    ctx.fillRect(-320, 0, 220, 300);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(-320, 0, 640, 18);
    // mắt giận
    ctx.fillStyle = C.ink;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(70 + s * 70, 200, 18, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = C.ink;
      ctx.beginPath();
      ctx.moveTo(70 + s * 30, 160);
      ctx.lineTo(70 + s * 110, 140);
      ctx.stroke();
    }
    ctx.restore();
  };

  BG.drawing = function (ctx, t) {
    const W = SCD.W,
      H = SCD.H;
    ctx.fillStyle = '#2a2a3d';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2 - 50);
    ctx.rotate(-0.02);
    ctx.fillStyle = '#f7f1e4';
    ctx.fillRect(-440, -250, 880, 500);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-440, 250, 880, 8);
    const r = SCD.rng(9);
    const crayon = (pts, col, w) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = w || 5;
      ctx.lineCap = 'round';
      for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        pts.forEach((p, i) => {
          const x = p[0] + (r() - 0.5) * 3,
            y = p[1] + (r() - 0.5) * 3;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
    };
    // mặt trời
    ctx.fillStyle = '#efc85a';
    ctx.beginPath();
    ctx.arc(300, -160, 50, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      crayon(
        [
          [300 + Math.cos(a) * 62, -160 + Math.sin(a) * 62],
          [300 + Math.cos(a) * 92, -160 + Math.sin(a) * 92],
        ],
        '#e2b13d',
        5,
      );
    }
    // ngôi nhà
    crayon(
      [
        [-360, 120],
        [-360, -20],
        [-260, -110],
        [-160, -20],
        [-160, 120],
        [-360, 120],
      ],
      '#b0705a',
      6,
    );
    crayon(
      [
        [-290, 120],
        [-290, 50],
        [-240, 50],
        [-240, 120],
      ],
      '#7d5f47',
      5,
    );
    // ba người nắm tay
    const fig = (x, h, col, dress) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, 150 - h, 22, 0, Math.PI * 2);
      ctx.stroke();
      if (dress)
        crayon(
          [
            [x, 172 - h],
            [x - 26, 170],
            [x + 26, 170],
            [x, 172 - h],
          ],
          col,
          5,
        );
      else
        crayon(
          [
            [x, 172 - h],
            [x, 170 - h * 0.35],
          ],
          col,
          5,
        );
      crayon(
        [
          [x - 10, 170],
          [x - 14, 210],
        ],
        col,
        5,
      );
      crayon(
        [
          [x + 10, 170],
          [x + 14, 210],
        ],
        col,
        5,
      );
      return 172 - h + 30;
    };
    const ay = fig(-20, 170, '#3f5a8a', false);
    fig(110, 150, '#c97a86', true);
    fig(230, 100, '#6f9a5e', true);
    crayon(
      [
        [-60, ay + 10],
        [-20, ay + 30],
        [110, ay + 30],
        [230, ay + 60],
        [270, ay + 70],
      ],
      '#5a5560',
      4,
    );
    // chữ
    ctx.fillStyle = '#c0392b';
    ctx.font = '700 40px "Comic Sans MS", ' + SCD.FONT_UI;
    ctx.textAlign = 'center';
    ctx.fillText('GIA ĐÌNH CON', 40, -190);
    ctx.restore();
  };

  BG.end = function (ctx, t, panel) {
    BG.desk(ctx, t, panel);
    const W = SCD.W,
      H = SCD.H;
    const lg = ctx.createRadialGradient(W / 2, H * 0.6, 20, W / 2, H * 0.6, 520);
    lg.addColorStop(0, 'rgba(245,220,166,0.4)');
    lg.addColorStop(1, 'rgba(245,220,166,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      const x = (i * 97 + t * 20 * ((i % 3) + 1)) % W;
      const y = 180 + ((i * 53) % 360) + Math.sin(t + i) * 20;
      ctx.fillStyle = 'rgba(245,220,166,' + (0.3 + 0.5 * Math.abs(Math.sin(t * 1.5 + i))) + ')';
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  SCD.scenes = SCD.scenes || {};
  SCD.scenes.cutscene = scene;
})();
