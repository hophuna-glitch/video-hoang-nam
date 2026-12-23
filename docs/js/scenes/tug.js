// Mini-game đối kháng "Kéo Co Chỉ Đỏ": chạm thật nhanh, chạm đúng "nhịp vàng" để kéo mạnh gấp ba.
(function () {
  'use strict';
  const SCD = window.SCD;
  const C = SCD.C;
  const M = SCD.M;
  const Art = SCD.art;

  const GOAL = 100;
  const ROUND = 20;

  function ringPhase(time, i) {
    return (time * 0.85 + i * 0.37) % 1;
  }
  function isGolden(ph) {
    return Math.abs(ph - 0.75) < 0.07;
  }

  const scene = {
    music: 'play',
    create() {
      return { pos: 0, time: 0, ph: 'count', cnt: 3.2, end: 0, loser: -1, done: false, taps: [0, 0], gold: [0, 0], last: [0, 0] };
    },
    controls() {
      return 'tap';
    },
    update(state, inputs, dt) {
      if (state.ph === 'count') {
        state.cnt -= dt;
        if (state.cnt <= 0) {
          state.ph = 'play';
          SCD.pushEvent(state, 'go');
        }
        return;
      }
      if (state.ph === 'end') {
        state.end += dt;
        if (state.end > 2.8) state.done = true;
        return;
      }
      state.time += dt;
      for (let i = 0; i < 2; i++) {
        if (!inputs[i].jp || state.time - state.last[i] < 0.055) continue;
        state.last[i] = state.time;
        state.taps[i]++;
        const golden = isGolden(ringPhase(state.time, i));
        const amt = golden ? 6.5 : 2.1;
        if (golden) {
          state.gold[i]++;
          SCD.pushEvent(state, 'golden', { w: i });
        } else SCD.pushEvent(state, 'pull', { w: i });
        // Minh kéo về bên trái (âm), Thư kéo về bên phải (dương)
        state.pos += i === 0 ? -amt : amt;
      }
      if (Math.abs(state.pos) >= GOAL || state.time >= ROUND) {
        state.ph = 'end';
        const p = state.pos === 0 ? (state.taps[0] >= state.taps[1] ? -1 : 1) : state.pos;
        state.loser = p < 0 ? 1 : 0;
        SCD.pushEvent(state, 'end');
      }
    },
    render(ctx, state, rt) {
      const W = SCD.W,
        H = SCD.H;
      const t = rt.time;
      SCD.drainEvents(state, rt.ev, (e) => {
        const A = SCD.audio;
        if (e.type === 'pull') A.play('pull');
        else if (e.type === 'golden') {
          A.play('golden');
          rt.goldFx = rt.goldFx || [0, 0];
          rt.goldFx[e.w] = 0.5;
        } else if (e.type === 'go') A.play('sync');
        else if (e.type === 'end') A.play('win');
      });
      rt.goldFx = (rt.goldFx || [0, 0]).map((v) => Math.max(0, v - rt.dt));

      Art.roomBg(ctx, 300, t);
      // mặt giấy
      ctx.fillStyle = C.paper;
      ctx.fillRect(0, 560, W, H - 560);
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, 560, W, 4);
      const pos = rt.sm('pos', state.pos);
      const cx = W / 2;
      const shift = pos * 1.6;
      // vạch thắng
      for (const s of [-1, 1]) {
        const x = cx + s * GOAL * 1.6;
        ctx.strokeStyle = s < 0 ? C.navy : C.roseDark;
        ctx.setLineDash([10, 8]);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, 520);
        ctx.lineTo(x, 700);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = 'rgba(42,41,51,0.35)';
      ctx.beginPath();
      ctx.moveTo(cx, 540);
      ctx.lineTo(cx, 700);
      ctx.stroke();

      const mX = cx - 330 + shift,
        tX = cx + 330 + shift;
      const fy = 600;
      const playing = state.ph === 'play';
      const loser = state.loser;
      Art.doll(ctx, 'minh', mX, fy, {
        s: 2,
        f: 1,
        t,
        anim: playing ? 'pull' : 'idle',
        expr: state.ph === 'end' ? (loser === 0 ? 'sad' : 'happy') : playing ? 'strain' : 'angry',
      });
      Art.doll(ctx, 'thu', tX, fy, {
        s: 2,
        f: -1,
        t: t + 1,
        anim: playing ? 'pull' : 'idle',
        expr: state.ph === 'end' ? (loser === 1 ? 'sad' : 'happy') : playing ? 'strain' : 'angry',
      });
      const wm = Art.wrist(mX, fy, 1, 2),
        wt = Art.wrist(tX, fy, -1, 2);
      Art.thread(ctx, wm.x, wm.y, wt.x, wt.y, 0, t, true);
      // nút thắt giữa
      const kx = cx + shift;
      const ky = (wm.y + wt.y) / 2;
      ctx.fillStyle = C.red;
      ctx.beginPath();
      ctx.arc(kx, ky, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbf7ef';
      ctx.beginPath();
      ctx.arc(kx - 3, ky - 3, 3, 0, Math.PI * 2);
      ctx.fill();
      // vòng nhịp vàng
      if (playing) {
        for (let i = 0; i < 2; i++) {
          const x = i === 0 ? mX : tX;
          const y = 290;
          const ph = ringPhase(state.time, i);
          ctx.strokeStyle = C.gold;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(x, y, 34, 0, Math.PI * 2);
          ctx.stroke();
          const r = 90 - ph * 75;
          ctx.strokeStyle = isGolden(ph) ? C.lamp : 'rgba(243,235,221,0.7)';
          ctx.lineWidth = isGolden(ph) ? 7 : 3;
          ctx.beginPath();
          ctx.arc(x, y, Math.max(8, r), 0, Math.PI * 2);
          ctx.stroke();
          if (rt.goldFx[i] > 0) Art.label(ctx, '×3!', x, y - 70, 30 + rt.goldFx[i] * 20, C.lamp);
        }
      }
      Art.grainOverlay(ctx, 0.05);
      Art.vignette(ctx, 0.3);
      Art.label(ctx, 'Mini-game · Kéo Co Chỉ Đỏ', 24, 34, 20, '#fbf7ef', 'left');
      if (state.ph === 'count') {
        const n = Math.ceil(state.cnt - 0.2);
        Art.label(ctx, n > 0 ? String(n) : 'Kéo!', W / 2, 200, 90, C.lamp);
        Art.label(ctx, 'Chạm liên tục để kéo · chạm đúng lúc vòng sáng khớp vòng vàng: kéo ×3', W / 2, 300, 22, '#fbf7ef');
        Art.label(ctx, 'Ai thua phải xin lỗi trước!', W / 2, 340, 22, C.lamp);
      } else if (playing) {
        Art.label(ctx, Math.max(0, Math.ceil(ROUND - state.time)) + 's', W / 2, 90, 34, '#fbf7ef');
      } else {
        const win = state.loser === 0 ? 'Thư' : 'Minh';
        Art.banner(ctx, win + ' thắng!', 'Người thua... chuẩn bị xin lỗi nhé', Math.min(1, state.end * 2));
      }
    },
  };

  SCD.scenes = SCD.scenes || {};
  SCD.scenes.tug = scene;
})();
