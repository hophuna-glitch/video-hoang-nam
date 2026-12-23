// Đồ hoạ vẽ bằng code: nhân vật búp bê giấy kiểu chibi anime, bối cảnh, UI.
(function () {
  'use strict';
  const SCD = window.SCD;
  const C = SCD.C;
  const M = SCD.M;

  const Art = (SCD.art = {});

  // ---------- Chất giấy ----------
  let grain = null;
  Art.grainPattern = function (ctx) {
    if (grain) return grain;
    const c = document.createElement('canvas');
    c.width = c.height = 192;
    const g = c.getContext('2d');
    const img = g.createImageData(192, 192);
    const r = SCD.rng(7);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 128 + (r() - 0.5) * 120;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // sợi giấy
    g.globalAlpha = 0.18;
    g.strokeStyle = '#000';
    for (let i = 0; i < 40; i++) {
      g.beginPath();
      const x = r() * 192,
        y = r() * 192;
      g.moveTo(x, y);
      g.quadraticCurveTo(x + r() * 30 - 15, y + r() * 30 - 15, x + r() * 40 - 20, y + r() * 40 - 20);
      g.stroke();
    }
    grain = ctx.createPattern(c, 'repeat');
    return grain;
  };

  Art.grainOverlay = function (ctx, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha || 0.05;
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = Art.grainPattern(ctx);
    ctx.fillRect(0, 0, SCD.W, SCD.H);
    ctx.restore();
  };

  Art.vignette = function (ctx, strength) {
    const g = ctx.createRadialGradient(SCD.W / 2, SCD.H / 2, SCD.H * 0.35, SCD.W / 2, SCD.H / 2, SCD.W * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(10,8,20,' + (strength || 0.45) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SCD.W, SCD.H);
  };

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  Art.rr = rr;

  // ---------- Nhân vật ----------
  // who: 'minh' | 'thu' | 'bong' | 'ongto'
  // o: { f: hướng (1|-1), s: tỉ lệ, anim: 'idle'|'run'|'jump'|'fall'|'pull'|'hurt',
  //      t: thời gian, expr: biểu cảm, alpha }
  const OUTLINE = '#fbf7ef';
  const LINE = 'rgba(42,41,51,0.85)';

  Art.doll = function (ctx, who, x, y, o) {
    o = o || {};
    const s = o.s || 1;
    const f = o.f || 1;
    const t = o.t || 0;
    const anim = o.anim || 'idle';
    const expr = o.expr || 'normal';
    ctx.save();
    ctx.translate(x, y);
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    // bóng đổ dưới chân
    if (!o.noShadow) {
      ctx.fillStyle = 'rgba(20,16,30,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 2 * s, 22 * s, 5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.scale(s * f, s);
    // nhịp thở / chạy
    let bob = 0,
      legA = 0,
      armA = 0,
      squash = 1;
    if (anim === 'idle') bob = Math.sin(t * 3) * 1.2;
    if (anim === 'run') {
      legA = Math.sin(t * 16) * 0.7;
      armA = -legA;
      bob = Math.abs(Math.sin(t * 16)) * -3;
    }
    if (anim === 'jump') {
      legA = 0.5;
      armA = -1.6;
    }
    if (anim === 'fall') {
      legA = -0.3;
      armA = -2.4;
    }
    if (anim === 'pull') {
      armA = -1.2;
      bob = Math.sin(t * 20) * 1;
    }
    if (anim === 'hurt') {
      armA = -2.8;
      squash = 0.92;
    }
    ctx.translate(0, bob);
    ctx.scale(1, squash);
    // giấy hơi nghiêng theo thời gian cho cảm giác búp bê
    if (!o.still) ctx.rotate(Math.sin(t * 2.1 + (who === 'thu' ? 1 : 0)) * 0.02);

    const pal = PAL[who] || PAL.minh;
    for (let pass = 0; pass < 2; pass++) {
      drawBody(ctx, who, pal, pass, legA, armA, t, o);
    }
    drawFace(ctx, who, pal, expr, t, o);
    ctx.restore();
  };

  const PAL = {
    minh: { top: C.navy, topDark: C.navyDark, bottom: '#3b3a44', hair: C.hairM, eye: '#3a4a6b' },
    thu: { top: C.rose, topDark: C.roseDark, bottom: C.rose, hair: C.hairT, eye: '#6b3f3a' },
    bong: { top: C.sage, topDark: '#7a8a6c', bottom: C.sage, hair: '#2e2626', eye: '#4a3a2a' },
    ongto: { top: '#7a3b3f', topDark: '#5b2a2e', bottom: '#7a3b3f', hair: '#f4f1ea', eye: '#3a3030' },
  };

  function shape(ctx, pass, fill, path) {
    path();
    if (pass === 0) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = 7;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      ctx.fillStyle = OUTLINE;
      ctx.fill();
    } else {
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = LINE;
      ctx.stroke();
    }
  }

  function drawBody(ctx, who, pal, pass, legA, armA, t, o) {
    const child = who === 'bong';
    const old = who === 'ongto';
    // tóc sau (vẽ trước tiên để nằm dưới thân và tay)
    {
      const hy = child ? -56 : -66;
      const hr = child ? 22 : 25;
      if (who === 'thu') {
        shape(ctx, pass, pal.hair, () => {
          ctx.beginPath();
          ctx.moveTo(-hr - 1, hy);
          ctx.quadraticCurveTo(-hr - 6, hy + 30, -hr + 2, hy + 40);
          ctx.lineTo(hr - 2, hy + 40);
          ctx.quadraticCurveTo(hr + 6, hy + 30, hr + 1, hy);
          ctx.arc(0, hy, hr + 1, 0, Math.PI, true);
          ctx.closePath();
        });
      }
    }
    // chân
    const legLen = child ? 12 : 16;
    for (const side of [-1, 1]) {
      const a = legA * side;
      ctx.save();
      ctx.translate(side * 5, -legLen);
      ctx.rotate(a * 0.5);
      shape(ctx, pass, who === 'minh' ? '#3b3a44' : C.skin, () => rr(ctx, -3.5, 0, 7, legLen, 3));
      shape(ctx, pass, C.ink, () => rr(ctx, -4.5, legLen - 3, 9, 4, 2));
      ctx.restore();
    }
    // thân
    const top = child ? -38 : -46;
    if (who === 'minh') {
      shape(ctx, pass, pal.top, () => {
        ctx.beginPath();
        ctx.moveTo(-13, top);
        ctx.lineTo(13, top);
        ctx.lineTo(15, -14);
        ctx.lineTo(-15, -14);
        ctx.closePath();
      });
      if (pass === 1) {
        // cổ áo sơ mi
        ctx.fillStyle = C.paper;
        ctx.beginPath();
        ctx.moveTo(-6, top);
        ctx.lineTo(0, top + 7);
        ctx.lineTo(6, top);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(-15, -20, 30, 6);
      }
    } else if (old) {
      shape(ctx, pass, pal.top, () => {
        ctx.beginPath();
        ctx.moveTo(-12, top);
        ctx.lineTo(12, top);
        ctx.lineTo(19, -6);
        ctx.lineTo(-19, -6);
        ctx.closePath();
      });
      if (pass === 1) {
        ctx.strokeStyle = C.gold;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-18, -10);
        ctx.lineTo(18, -10);
        ctx.stroke();
      }
    } else {
      // váy chữ A
      shape(ctx, pass, pal.top, () => {
        ctx.beginPath();
        ctx.moveTo(-10, top);
        ctx.lineTo(10, top);
        ctx.quadraticCurveTo(13, top + 18, 21, child ? -10 : -12);
        ctx.quadraticCurveTo(0, child ? -6 : -8, -21, child ? -10 : -12);
        ctx.quadraticCurveTo(-13, top + 18, -10, top);
        ctx.closePath();
      });
      if (pass === 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-14, top + 22);
        ctx.quadraticCurveTo(0, top + 26, 14, top + 22);
        ctx.stroke();
      }
    }
    // tay
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 12, top + 4);
      const a = side === 1 ? armA : -armA * 0.6;
      ctx.rotate(side * 0.35 + a * 0.6 * (side === 1 ? 1 : -1));
      shape(ctx, pass, pal.top, () => rr(ctx, -3.5, 0, 7, 15, 3));
      shape(ctx, pass, C.skin, () => {
        ctx.beginPath();
        ctx.arc(0, 16, 3.6, 0, Math.PI * 2);
      });
      ctx.restore();
    }
    const hy = child ? -56 : -66;
    const hr = child ? 22 : 25;
    if (child) {
      // hai bím tóc
      for (const side of [-1, 1]) {
        shape(ctx, pass, pal.hair, () => {
          ctx.beginPath();
          ctx.ellipse(side * (hr + 4), hy + 8, 6, 10, side * 0.3, 0, Math.PI * 2);
        });
      }
    }
    // đầu
    shape(ctx, pass, C.skin, () => {
      ctx.beginPath();
      ctx.ellipse(0, hy, hr, hr * 0.96, 0, 0, Math.PI * 2);
    });
    // tóc trước
    if (who === 'minh') {
      shape(ctx, pass, pal.hair, () => {
        ctx.beginPath();
        ctx.moveTo(-hr - 1, hy + 4);
        ctx.quadraticCurveTo(-hr - 2, hy - hr - 4, 2, hy - hr - 3);
        ctx.quadraticCurveTo(hr + 4, hy - hr, hr + 1, hy + 2);
        ctx.lineTo(hr - 4, hy - 6);
        ctx.lineTo(hr - 10, hy + 1);
        ctx.lineTo(hr - 14, hy - 9);
        ctx.lineTo(4, hy - 2);
        ctx.lineTo(0, hy - 11);
        ctx.lineTo(-8, hy - 3);
        ctx.lineTo(-12, hy - 10);
        ctx.lineTo(-hr + 3, hy - 2);
        ctx.closePath();
      });
    } else if (who === 'thu' || child) {
      shape(ctx, pass, pal.hair, () => {
        ctx.beginPath();
        ctx.moveTo(-hr - 1, hy + 8);
        ctx.quadraticCurveTo(-hr - 2, hy - hr - 3, 0, hy - hr - 2);
        ctx.quadraticCurveTo(hr + 2, hy - hr - 3, hr + 1, hy + 8);
        ctx.quadraticCurveTo(hr - 6, hy - 6, 6, hy - 9);
        ctx.quadraticCurveTo(2, hy - 3, -4, hy - 8);
        ctx.quadraticCurveTo(-hr + 4, hy - 4, -hr - 1, hy + 8);
        ctx.closePath();
      });
      if (pass === 1 && who === 'thu') {
        ctx.fillStyle = C.gold;
        rr(ctx, hr - 12, hy - hr + 6, 9, 4, 2);
        ctx.fill();
      }
    } else if (old) {
      // tóc bạc, búi
      shape(ctx, pass, pal.hair, () => {
        ctx.beginPath();
        ctx.arc(0, hy - hr - 2, 8, 0, Math.PI * 2);
      });
      shape(ctx, pass, pal.hair, () => {
        ctx.beginPath();
        ctx.moveTo(-hr - 1, hy + 2);
        ctx.quadraticCurveTo(-hr, hy - hr - 2, 0, hy - hr);
        ctx.quadraticCurveTo(hr, hy - hr - 2, hr + 1, hy + 2);
        ctx.quadraticCurveTo(hr - 8, hy - 12, 0, hy - 13);
        ctx.quadraticCurveTo(-hr + 8, hy - 12, -hr - 1, hy + 2);
        ctx.closePath();
      });
      // râu dài
      shape(ctx, pass, pal.hair, () => {
        ctx.beginPath();
        ctx.moveTo(-14, hy + 8);
        ctx.quadraticCurveTo(-12, hy + 40, 0, hy + 52 + Math.sin(t * 3) * 2);
        ctx.quadraticCurveTo(12, hy + 40, 14, hy + 8);
        ctx.quadraticCurveTo(0, hy + 16, -14, hy + 8);
        ctx.closePath();
      });
    }
  }

  function drawFace(ctx, who, pal, expr, t, o) {
    const child = who === 'bong';
    const hy = child ? -56 : -66;
    const ey = hy + 3;
    const ex = child ? 8 : 9;
    const blink = !o.noBlink && (Math.sin(t * 1.3 + (who === 'thu' ? 2 : 0)) > 0.985 || expr === 'closed');
    ctx.save();
    // má hồng
    ctx.fillStyle = C.blush;
    ctx.beginPath();
    ctx.ellipse(-ex - 5, ey + 10, 5, 2.6, 0, 0, Math.PI * 2);
    ctx.ellipse(ex + 5, ey + 10, 5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (who === 'ongto') {
      // mắt cười híp
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * ex, ey + 1, 4, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
      // lông mày bạc
      ctx.strokeStyle = '#e9e5dc';
      ctx.lineWidth = 3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * (ex - 5), ey - 7);
        ctx.lineTo(side * (ex + 6), ey - 5);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    for (const side of [-1, 1]) {
      const x = side * ex;
      if (blink || expr === 'happy') {
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        if (expr === 'happy') ctx.arc(x, ey + 2, 4.5, Math.PI * 1.1, Math.PI * 1.9);
        else {
          ctx.moveTo(x - 5, ey + 1);
          ctx.quadraticCurveTo(x, ey + 3, x + 5, ey + 1);
        }
        ctx.stroke();
        continue;
      }
      const big = expr === 'surprised' ? 0.8 : 1;
      // tròng trắng
      ctx.fillStyle = '#fffdf8';
      ctx.beginPath();
      ctx.ellipse(x, ey, 5.2, 6.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // mống mắt
      const g = ctx.createLinearGradient(0, ey - 6, 0, ey + 6);
      g.addColorStop(0, '#1d1b24');
      g.addColorStop(1, pal.eye);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x + 0.6, ey + 0.8, 4.2 * big, 5.6 * big, 0, 0, Math.PI * 2);
      ctx.fill();
      // điểm sáng
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x + 2, ey - 2, 1.7, 0, Math.PI * 2);
      ctx.arc(x - 1.4, ey + 2.6, 0.9, 0, Math.PI * 2);
      ctx.fill();
      // mi trên
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x - 6, ey - 5);
      ctx.quadraticCurveTo(x, ey - 9, x + 6.5, ey - 5.5);
      ctx.stroke();
      if (who === 'thu') {
        ctx.beginPath();
        ctx.moveTo(x + side * 5.5, ey - 6);
        ctx.lineTo(x + side * 8, ey - 8);
        ctx.stroke();
      }
    }
    // lông mày
    ctx.strokeStyle = 'rgba(40,35,45,0.85)';
    ctx.lineWidth = child ? 1.1 : 1.6;
    for (const side of [-1, 1]) {
      const x = side * ex;
      ctx.beginPath();
      if (expr === 'angry') {
        ctx.moveTo(x - side * 5, ey - 9);
        ctx.lineTo(x + side * 5, ey - 13);
      } else if (expr === 'sad' || expr === 'worried') {
        ctx.moveTo(x - side * 5, ey - 13);
        ctx.lineTo(x + side * 5, ey - 10);
      } else {
        ctx.moveTo(x - 5, ey - 12);
        ctx.quadraticCurveTo(x, ey - 14, x + 5, ey - 12);
      }
      ctx.stroke();
    }
    // miệng
    ctx.strokeStyle = C.ink;
    ctx.fillStyle = '#b4565a';
    ctx.lineWidth = 1.6;
    const my = ey + 13;
    ctx.beginPath();
    if (expr === 'surprised' || expr === 'shout') {
      ctx.ellipse(0, my, 3, expr === 'shout' ? 4.5 : 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (expr === 'happy' || expr === 'smile') {
      ctx.arc(0, my - 2, 4, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (expr === 'angry' || expr === 'sad' || expr === 'worried') {
      ctx.arc(0, my + 3, 3.5, 1.2 * Math.PI, 1.8 * Math.PI);
      ctx.stroke();
    } else if (expr === 'strain') {
      ctx.moveTo(-4, my);
      ctx.lineTo(4, my);
      ctx.stroke();
    } else {
      ctx.moveTo(-2.5, my);
      ctx.quadraticCurveTo(0, my + 1.5, 2.5, my);
      ctx.stroke();
    }
    // nước mắt
    if (expr === 'sad' || expr === 'cry') {
      ctx.fillStyle = 'rgba(160,200,235,0.9)';
      const ty = ey + 6 + ((t * 18) % 12);
      ctx.beginPath();
      ctx.ellipse(-ex - 2, ty, 1.6, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // giọt mồ hôi khi gồng
    if (expr === 'strain') {
      ctx.fillStyle = 'rgba(170,210,240,0.95)';
      ctx.beginPath();
      ctx.ellipse(ex + 14, hy - 10, 2.4, 3.8, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Cổ tay nối chỉ (toạ độ tương đối so với chân)
  Art.wrist = function (x, y, f, s) {
    s = s || 1;
    return { x: x + f * 13 * s, y: y - 30 * s };
  };

  // ---------- Sợi chỉ đỏ ----------
  Art.thread = function (ctx, x1, y1, x2, y2, slack, t, glow) {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 + Math.max(0, slack) * 0.55 + Math.sin(t * 2) * Math.min(4, slack * 0.05);
    ctx.save();
    ctx.lineCap = 'round';
    if (glow) {
      ctx.strokeStyle = C.redGlow;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my, x2, y2);
      ctx.stroke();
    }
    ctx.strokeStyle = C.red;
    ctx.lineWidth = glow ? 3.2 : 2.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();
    // nút thắt hai đầu
    ctx.fillStyle = C.red;
    ctx.beginPath();
    ctx.arc(x1, y1, 3, 0, Math.PI * 2);
    ctx.arc(x2, y2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // ---------- Bối cảnh: căn phòng đêm nhìn từ mặt bàn ----------
  Art.roomBg = function (ctx, camX, t, opts) {
    opts = opts || {};
    const W = SCD.W,
      H = SCD.H;
    // tường
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#20253a');
    g.addColorStop(1, '#2c2f43');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // ánh đèn bàn
    const lx = W * 0.72 - ((camX * 0.05) % W);
    const lg = ctx.createRadialGradient(lx, 60, 10, lx, 220, 760);
    lg.addColorStop(0, 'rgba(245,220,166,0.55)');
    lg.addColorStop(0.45, 'rgba(245,220,166,0.14)');
    lg.addColorStop(1, 'rgba(245,220,166,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);
    // cửa sổ + trăng (lớp xa nhất)
    const wx = 160 - camX * 0.08;
    const wrapW = 2400;
    for (let k = -1; k < 3; k++) {
      const x = ((((wx + k * wrapW) % (wrapW * 2)) + wrapW * 2) % (wrapW * 2)) - wrapW;
      if (x > W + 50 || x < -400) continue;
      ctx.fillStyle = '#151a2a';
      rr(ctx, x, 70, 300, 230, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(240,232,210,0.9)';
      ctx.beginPath();
      ctx.arc(x + 210, 130, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#151a2a';
      ctx.beginPath();
      ctx.arc(x + 222, 122, 27, 0, Math.PI * 2);
      ctx.fill();
      // khung cửa
      ctx.strokeStyle = '#3a3f55';
      ctx.lineWidth = 8;
      rr(ctx, x, 70, 300, 230, 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 150, 70);
      ctx.lineTo(x + 150, 300);
      ctx.moveTo(x, 185);
      ctx.lineTo(x + 300, 185);
      ctx.stroke();
      // ánh đèn thành phố
      const r = SCD.rng(k + 11);
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = 'rgba(245,215,150,' + (0.3 + r() * 0.4) + ')';
        ctx.fillRect(x + 10 + r() * 280, 250 + r() * 40, 3, 3);
      }
    }
    // giá sách mờ (lớp giữa)
    const sx = -camX * 0.25;
    const rb = SCD.rng(3);
    const books = [];
    for (let i = 0; i < 40; i++) books.push({ w: 26 + rb() * 30, h: 140 + rb() * 120, c: rb() });
    let bx = (sx % 1400) - 1400;
    let i = 0;
    while (bx < W + 40) {
      const b = books[i % books.length];
      const col = b.c < 0.33 ? '#3a3550' : b.c < 0.66 ? '#33404f' : '#43384a';
      ctx.fillStyle = col;
      ctx.fillRect(bx, 470 - b.h, b.w, b.h);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(bx + 4, 470 - b.h + 14, b.w - 8, 4);
      bx += b.w + 2;
      i++;
      if (i % 9 === 0) bx += 160;
    }
    // mặt bàn gỗ phía xa
    ctx.fillStyle = '#4a3a33';
    ctx.fillRect(0, 470, W, H - 470);
    ctx.fillStyle = 'rgba(245,220,166,0.08)';
    ctx.fillRect(0, 470, W, 6);
  };

  // Khối sách làm nền đứng (platform)
  Art.bookBlock = function (ctx, x, y, w, h, seed) {
    const r = SCD.rng(seed || Math.floor(x * 7 + y));
    const cols = ['#e9dcc4', '#d9c6a7', '#c9a98a', '#b9c0b0', '#d4b2ad', '#bfc4d1'];
    // vẽ thành các cuốn sách nằm chồng nhau
    let yy = y;
    while (yy < y + h) {
      const bh = Math.min(16 + Math.floor(r() * 14), y + h - yy);
      const inset = Math.floor(r() * 8);
      ctx.fillStyle = cols[Math.floor(r() * cols.length)];
      ctx.fillRect(x + inset * (r() > 0.5 ? 1 : 0), yy, w - inset, bh);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, yy + bh - 2, w, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x + 6, yy + 3, Math.min(40, w - 12), 2);
      yy += bh;
    }
    ctx.strokeStyle = 'rgba(42,41,51,0.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    // mép trên sáng
    ctx.fillStyle = 'rgba(255,248,230,0.6)';
    ctx.fillRect(x, y, w, 3);
  };

  // Tấm giấy treo (vách có thể cắt)
  Art.paperWall = function (ctx, x, y, w, h, cut, t) {
    if (cut >= 1) return;
    ctx.save();
    if (cut > 0) {
      // rơi làm đôi
      const k = M.easeOut(cut);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(x + w / 2 + side * k * 30, y + h / 2 + k * 260);
        ctx.rotate(side * k * 0.9);
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = C.paper;
        ctx.fillRect(side < 0 ? -w / 2 : 0, -h / 2, w / 2, h);
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    const sway = Math.sin(t * 1.6 + x) * 2;
    ctx.fillStyle = 'rgba(20,16,30,0.25)';
    ctx.fillRect(x + 8, y, w, h);
    ctx.fillStyle = C.paper;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w + sway, y + h);
    ctx.lineTo(x + sway, y + h);
    ctx.closePath();
    ctx.fill();
    // dòng kẻ vở
    ctx.strokeStyle = 'rgba(120,140,190,0.35)';
    ctx.lineWidth = 1;
    for (let yy = y + 24; yy < y + h; yy += 22) {
      ctx.beginPath();
      ctx.moveTo(x + 2, yy);
      ctx.lineTo(x + w - 2 + sway * ((yy - y) / h), yy);
      ctx.stroke();
    }
    // đường cắt gợi ý
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(42,41,51,0.45)';
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 10);
    ctx.lineTo(x + w / 2 + sway, y + h - 6);
    ctx.stroke();
    ctx.setLineDash([]);
    // biểu tượng kéo
    Art.icon(ctx, 'cut', x + w / 2 + sway * 0.5, y + h - 60, 14, C.inkSoft);
    ctx.restore();
  };

  // Hàng đinh ghim (bẫy)
  Art.tacks = function (ctx, x, y, w) {
    const n = Math.max(1, Math.floor(w / 22));
    const step = w / n;
    for (let i = 0; i < n; i++) {
      const cx = x + step * (i + 0.5);
      ctx.fillStyle = '#9aa0a8';
      ctx.beginPath();
      ctx.moveTo(cx - 2, y);
      ctx.lineTo(cx, y - 16);
      ctx.lineTo(cx + 2, y);
      ctx.fill();
      ctx.fillStyle = i % 2 ? '#c7a85c' : '#8fa0b5';
      ctx.beginPath();
      ctx.ellipse(cx, y - 1, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  // Hạc giấy (đích)
  Art.crane = function (ctx, x, y, s, t, glow) {
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 2) * 6);
    ctx.scale(s, s);
    if (glow) {
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 90);
      g.addColorStop(0, 'rgba(245,220,166,0.6)');
      g.addColorStop(1, 'rgba(245,220,166,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 90, 0, Math.PI * 2);
      ctx.fill();
    }
    const flap = Math.sin(t * 4) * 0.25;
    ctx.fillStyle = '#f7f1e6';
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1.2;
    // thân
    ctx.beginPath();
    ctx.moveTo(-40, 6);
    ctx.lineTo(0, 16);
    ctx.lineTo(44, 4);
    ctx.lineTo(0, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // cánh
    ctx.save();
    ctx.rotate(-flap);
    ctx.fillStyle = '#efe5d3';
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(-30, -44);
    ctx.lineTo(14, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // cổ + đầu
    ctx.beginPath();
    ctx.moveTo(30, 6);
    ctx.lineTo(52, -26);
    ctx.lineTo(60, -24);
    ctx.lineTo(40, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // đuôi
    ctx.beginPath();
    ctx.moveTo(-30, 8);
    ctx.lineTo(-58, -22);
    ctx.lineTo(-20, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // chấm đỏ trên đầu (hạc đầu đỏ)
    ctx.fillStyle = C.red;
    ctx.beginPath();
    ctx.arc(57, -25, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Biển gợi ý bằng giấy note
  Art.note = function (ctx, x, y, w, lines, t, tint) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(x) * 0.03);
    const h = 20 + lines.length * 24;
    ctx.fillStyle = 'rgba(20,16,30,0.25)';
    ctx.fillRect(5, 6, w, h);
    ctx.fillStyle = tint || '#efe2b8';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, 0, w, 10);
    ctx.fillStyle = C.ink;
    ctx.font = '600 17px ' + SCD.FONT_UI;
    ctx.textBaseline = 'top';
    lines.forEach((ln, i) => ctx.fillText(ln, 12, 14 + i * 24));
    ctx.restore();
  };

  // ---------- Biểu tượng ----------
  Art.icon = function (ctx, name, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color || C.ink;
    ctx.fillStyle = color || C.ink;
    ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (name === 'left' || name === 'right') {
      if (name === 'left') ctx.scale(-1, 1);
      ctx.beginPath();
      ctx.moveTo(-r * 0.35, -r * 0.55);
      ctx.lineTo(r * 0.45, 0);
      ctx.lineTo(-r * 0.35, r * 0.55);
      ctx.closePath();
      ctx.fill();
    } else if (name === 'jump') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, r * 0.25);
      ctx.lineTo(0, -r * 0.4);
      ctx.lineTo(r * 0.55, r * 0.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, r * 0.6);
      ctx.lineTo(r * 0.55, r * 0.6);
      ctx.stroke();
    } else if (name === 'cut') {
      // cây kéo
      ctx.beginPath();
      ctx.arc(-r * 0.45, r * 0.45, r * 0.25, 0, Math.PI * 2);
      ctx.arc(r * 0.45, r * 0.45, r * 0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, r * 0.25);
      ctx.lineTo(r * 0.35, -r * 0.7);
      ctx.moveTo(r * 0.3, r * 0.25);
      ctx.lineTo(-r * 0.35, -r * 0.7);
      ctx.stroke();
    } else if (name === 'yank') {
      // móc kéo chỉ
      ctx.strokeStyle = C.red;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.5, Math.PI * 0.2, Math.PI * 1.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.55, -r * 0.05);
      ctx.lineTo(r * 0.3, -r * 0.45);
      ctx.lineTo(r * 0.05, -r * 0.05);
      ctx.stroke();
    } else if (name === 'heart') {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.7);
      ctx.bezierCurveTo(-r * 1.2, -r * 0.1, -r * 0.5, -r * 0.9, 0, -r * 0.3);
      ctx.bezierCurveTo(r * 0.5, -r * 0.9, r * 1.2, -r * 0.1, 0, r * 0.7);
      ctx.fill();
    } else if (name === 'star') {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 ? r * 0.42 : r;
        ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  // ---------- Nút cảm ứng ----------
  Art.touchButtons = function (ctx, buttons, held, skillIcon) {
    for (const b of buttons) {
      const on = held[b.id];
      ctx.save();
      ctx.globalAlpha = on ? 0.85 : 0.5;
      ctx.fillStyle = on ? 'rgba(243,235,221,0.95)' : 'rgba(243,235,221,0.55)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = b.id === 's' ? C.red : 'rgba(42,41,51,0.5)';
      ctx.stroke();
      ctx.globalAlpha = 0.9;
      const icon = b.id === 'l' ? 'left' : b.id === 'r' ? 'right' : b.id === 'u' ? 'jump' : skillIcon;
      Art.icon(ctx, icon, b.x, b.y, b.r * 0.55, C.ink);
      ctx.restore();
    }
  };

  // ---------- Hộp thoại ----------
  Art.wrapText = function (ctx, text, maxW) {
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  };

  Art.dialogBox = function (ctx, name, nameColor, text, shown, t, side) {
    const W = SCD.W,
      H = SCD.H;
    const bw = Math.min(980, W - 80);
    const bx = (W - bw) / 2;
    const bh = 150;
    const by = H - bh - 30;
    ctx.save();
    ctx.fillStyle = 'rgba(15,13,24,0.35)';
    rr(ctx, bx + 6, by + 8, bw, bh, 14);
    ctx.fill();
    ctx.fillStyle = 'rgba(243,235,221,0.97)';
    rr(ctx, bx, by, bw, bh, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(42,41,51,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (name) {
      ctx.font = '700 20px ' + SCD.FONT_UI;
      const nw = ctx.measureText(name).width + 36;
      const nx = side === 'right' ? bx + bw - nw - 28 : bx + 28;
      ctx.fillStyle = nameColor || C.ink;
      rr(ctx, nx, by - 18, nw, 38, 10);
      ctx.fill();
      ctx.fillStyle = '#fbf7ef';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, nx + 18, by + 1);
    }
    ctx.fillStyle = C.ink;
    ctx.font = '500 25px ' + SCD.FONT_UI;
    ctx.textBaseline = 'top';
    const lines = Art.wrapText(ctx, text.slice(0, shown), bw - 70);
    lines.slice(0, 3).forEach((ln, i) => ctx.fillText(ln, bx + 36, by + 36 + i * 34));
    if (shown >= text.length) {
      ctx.fillStyle = C.red;
      const a = Math.sin(t * 5) * 3;
      ctx.beginPath();
      ctx.moveTo(bx + bw - 40, by + bh - 30 + a);
      ctx.lineTo(bx + bw - 28, by + bh - 30 + a);
      ctx.lineTo(bx + bw - 34, by + bh - 22 + a);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  Art.banner = function (ctx, text, sub, alpha) {
    const W = SCD.W,
      H = SCD.H;
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.fillStyle = 'rgba(15,13,24,0.55)';
    ctx.fillRect(0, H / 2 - 70, W, 140);
    ctx.fillStyle = '#fbf7ef';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 700 52px ' + SCD.FONT_TITLE;
    ctx.fillText(text, W / 2, H / 2 - (sub ? 14 : 0));
    if (sub) {
      ctx.font = '500 22px ' + SCD.FONT_UI;
      ctx.fillStyle = C.lamp;
      ctx.fillText(sub, W / 2, H / 2 + 36);
    }
    ctx.restore();
  };

  Art.hearts = function (ctx, x, y, n, max) {
    for (let i = 0; i < max; i++) {
      Art.icon(ctx, 'heart', x + i * 34, y, 13, i < n ? C.red : 'rgba(243,235,221,0.35)');
    }
  };

  // Chữ có viền để đọc được trên mọi nền
  Art.label = function (ctx, text, x, y, size, color, align) {
    ctx.save();
    ctx.font = '700 ' + size + 'px ' + SCD.FONT_UI;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(20,16,30,0.75)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color || '#fbf7ef';
    ctx.fillText(text, x, y);
    ctx.restore();
  };

  // ---------- Hạt hiệu ứng (chỉ hiển thị) ----------
  Art.particles = [];
  Art.burst = function (x, y, n, color, speed, life) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (speed || 200) * (0.4 + Math.random() * 0.8);
      Art.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 80,
        life: life || 0.7,
        max: life || 0.7,
        c: color || C.paper,
        r: 2 + Math.random() * 4,
        rot: Math.random() * 6,
      });
    }
  };
  Art.updateParticles = function (dt) {
    for (const p of Art.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 600 * dt;
      p.life -= dt;
      p.rot += dt * 6;
    }
    Art.particles = Art.particles.filter((p) => p.life > 0);
  };
  Art.drawParticles = function (ctx, camX, camY) {
    for (const p of Art.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.translate(p.x - (camX || 0), p.y - (camY || 0));
      ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
      ctx.restore();
    }
  };
})();
