// Màn 1 "Sợi Dây Đầu Tiên": platformer co-op lần lượt.
// Minh: kéo cắt vách giấy. Thư: giật chỉ kéo Minh bay về phía mình.
(function () {
  'use strict';
  const SCD = window.SCD;
  const C = SCD.C;
  const M = SCD.M;
  const Art = SCD.art;
  const P = SCD.phys;

  const LEN = 440; // chiều dài sợi chỉ
  const LW = 4560;

  const LEVEL = {
    solids: [
      { x: 0, y: 600, w: 1600, h: 200, k: 'ground' },
      { x: 430, y: 530, w: 130, h: 70, k: 'book' },
      { x: 1600, y: 390, w: 820, h: 410, k: 'book' },
      { x: 2420, y: 600, w: 480, h: 200, k: 'ground' },
      { x: 2730, y: 380, w: 160, h: 22, k: 'ruler' },
      { x: 3175, y: 560, w: 125, h: 240, k: 'book' },
      { x: 3300, y: 600, w: 700, h: 200, k: 'ground' },
      { x: 4000, y: 300, w: 560, h: 500, k: 'book' },
    ],
    walls: [
      { x: 1180, y: -40, w: 34, h: 640 },
      { x: 3420, y: -40, w: 34, h: 640 },
    ],
    tacks: [
      { x: 720, y: 586, w: 70, h: 14 },
      { x: 2050, y: 376, w: 80, h: 14 },
    ],
    pit: { x: 2900, w: 275 },
    plate: { x: 3880, y: 592, w: 80, h: 8 },
    planks: [
      { x: 3700, y: 510, w: 100, h: 22 },
      { x: 3800, y: 420, w: 90, h: 22 },
      { x: 3890, y: 330, w: 90, h: 22 },
    ],
    cps: [
      { x: 120, y: 600 },
      { x: 1300, y: 600 },
      { x: 1700, y: 390 },
      { x: 2520, y: 600 },
      { x: 3250, y: 560 },
      { x: 3560, y: 600 },
    ],
    goal: { x: 4250, y: 120, w: 310, h: 182 },
    notes: [
      { x: 110, y: 300, w: 330, lines: ['◀ ▶ để đi · ⤒ để nhảy', 'Hai người chung một sợi chỉ.'] },
      { x: 560, y: 330, w: 250, lines: ['Cẩn thận ghim nhọn!'] },
      { x: 900, y: 280, w: 250, lines: ['Vách giấy chắn lối.', 'Minh: đứng sát rồi', 'bấm nút cây kéo.'] },
      {
        x: 1290,
        y: 230,
        w: 290,
        lines: ['Bậc cao quá!', 'Thư nhảy lên đầu Minh', 'để lên trước, rồi bấm', 'nút kéo chỉ lôi Minh lên.'],
      },
      {
        x: 2440,
        y: 200,
        w: 320,
        lines: [
          'Vực rộng, không nhảy qua được.',
          'Thư đứng lên đầu Minh',
          'để lên cây thước, lấy đà',
          'nhảy qua, rồi kéo Minh sang.',
        ],
      },
      {
        x: 3560,
        y: 170,
        w: 300,
        lines: ['Một người đứng lên nút,', 'bậc thang giấy sẽ bật ra.', 'Ai leo trước thì mới', 'kéo được người kia nhỉ?'],
      },
    ],
  };

  function solidsFor(state) {
    const list = LEVEL.solids.slice();
    LEVEL.walls.forEach((w, i) => {
      if (state.walls[i] === 0) list.push(w);
    });
    LEVEL.planks.forEach((p, i) => {
      if (state.pk[i]) list.push(p);
    });
    return list;
  }

  function spawn(state) {
    const cp = LEVEL.cps[state.cp];
    Object.assign(state.m, P.makeBody('minh', cp.x - 30, cp.y));
    Object.assign(state.t, P.makeBody('thu', cp.x + 30, cp.y));
  }

  function bodyOverlapsRect(b, r) {
    return M.rectsOverlap(P.rect(b), r);
  }

  const scene = {
    music: 'play',
    create() {
      const state = {
        m: P.makeBody('minh', 90, 600),
        t: P.makeBody('thu', 150, 600),
        walls: LEVEL.walls.map(() => 0),
        pk: LEVEL.planks.map(() => 0),
        plate: 0,
        cp: 0,
        resp: 0,
        time: 0,
        goalT: 0,
        fin: 0,
        taut: 0,
        hint: '',
        hintT: 0,
        done: false,
        deaths: 0,
      };
      return state;
    },
    controls() {
      return 'platform';
    },
    update(state, inputs, dt) {
      const m = state.m,
        th = state.t;
      const im = inputs[0],
        it = inputs[1];
      state.time += dt;
      state.hintT = Math.max(0, state.hintT - dt);

      // vách giấy đang rơi
      state.walls = state.walls.map((c) => (c > 0 && c < 1 ? Math.min(1, c + dt * 1.6) : c));

      if (state.fin > 0) {
        state.fin += dt;
        if (state.fin > 2.4) state.done = true;
        return;
      }
      if (state.resp > 0) {
        const before = state.resp;
        state.resp -= dt;
        if (before > 0.45 && state.resp <= 0.45) spawn(state);
        return;
      }

      // nút bấm + bậc thang
      const pressed = [m, th].some(
        (b) => b.g && Math.abs(b.y - 600) < 2 && b.x > LEVEL.plate.x - 6 && b.x < LEVEL.plate.x + LEVEL.plate.w + 6,
      );
      if (pressed !== !!state.plate) SCD.pushEvent(state, pressed ? 'plateOn' : 'plateOff');
      state.plate = pressed ? 1 : 0;
      LEVEL.planks.forEach((p, i) => {
        if (!pressed) state.pk[i] = 0;
        else if (!state.pk[i] && !bodyOverlapsRect(m, p) && !bodyOverlapsRect(th, p)) state.pk[i] = 1;
      });

      const solids = solidsFor(state);
      const pmY = m.y,
        ptY = th.y,
        pmX = m.x,
        ptX = th.x;
      P.step(m, im, dt, solids, state);
      P.step(th, it, dt, solids, state);
      // đứng trên đầu nhau thì đi theo người bên dưới
      if (m.on === 'thu') m.x += th.x - ptX;
      if (th.on === 'minh') th.x += m.x - pmX;
      P.headStand(m, th, pmY);
      P.headStand(th, m, ptY);
      const tr = P.thread(m, th, LEN, im, it, dt);
      state.taut = tr.taut ? 1 : 0;
      P.depenetrate(m, solids);
      P.depenetrate(th, solids);
      m.x = M.clamp(m.x, 20, LW - 20);
      th.x = M.clamp(th.x, 20, LW - 20);

      // kỹ năng Minh: cắt vách
      if (im.sp && m.cd <= 0) {
        m.cd = 0.3;
        SCD.pushEvent(state, 'snip', { x: m.x + m.f * 30, y: m.y - 40 });
        LEVEL.walls.forEach((w, i) => {
          if (state.walls[i] !== 0) return;
          const cx = w.x + w.w / 2;
          if (Math.abs(cx - m.x) < 90) {
            state.walls[i] = 0.001;
            SCD.pushEvent(state, 'cut', { x: cx, y: m.y - 60 });
          }
        });
      }
      // kỹ năng Thư: giật chỉ
      if (it.sp && th.cd <= 0) {
        if (!th.g) {
          state.hint = 'Thư phải đứng vững mới kéo được chỉ';
          state.hintT = 1.6;
        } else if (Math.hypot(m.x - th.x, m.y - th.y) < 46) {
          state.hint = 'Minh đang ở ngay cạnh rồi';
          state.hintT = 1.2;
        } else {
          th.cd = 0.55;
          P.yank(th, m);
          SCD.pushEvent(state, 'yank');
        }
      }

      // bẫy và rơi vực
      let dead = false;
      for (const b of [m, th]) {
        if (b.y > 780) dead = true;
        for (const tk of LEVEL.tacks) if (bodyOverlapsRect(b, tk)) dead = true;
      }
      if (dead) {
        state.resp = 0.9;
        state.deaths++;
        SCD.pushEvent(state, 'hurt');
        return;
      }

      // điểm hồi sinh
      const minX = Math.min(m.x, th.x);
      while (state.cp + 1 < LEVEL.cps.length && minX > LEVEL.cps[state.cp + 1].x && m.g && th.g) {
        state.cp++;
        SCD.pushEvent(state, 'cp', { x: LEVEL.cps[state.cp].x });
      }

      // đích
      const g = LEVEL.goal;
      if (bodyOverlapsRect(m, g) && bodyOverlapsRect(th, g)) {
        state.goalT += dt;
        if (state.goalT > 0.3) {
          state.fin = 0.001;
          SCD.pushEvent(state, 'goal');
        }
      } else state.goalT = 0;
    },

    render(ctx, state, rt) {
      const t = rt.time;
      const W = SCD.W;
      const mx = rt.sm('mx', state.m.x),
        my = rt.sm('my', state.m.y);
      const tx = rt.sm('tx', state.t.x),
        ty = rt.sm('ty', state.t.y);

      SCD.drainEvents(state, rt.ev, (e) => {
        const A = SCD.audio;
        if (e.type === 'jump') A.play('jump');
        else if (e.type === 'land') {
          Art.burst(e.x, e.y, 5, 'rgba(243,235,221,0.8)', 90, 0.35);
        } else if (e.type === 'cut') {
          A.play('cut');
          Art.burst(e.x, e.y, 26, C.paper, 320, 0.9);
        } else if (e.type === 'snip') {
          rt.snip = { x: e.x, y: e.y, t: 0.25 };
          A.play('blip');
        } else if (e.type === 'yank') {
          A.play('yank');
          rt.glow = 0.5;
        } else if (e.type === 'hurt') A.play('hurt');
        else if (e.type === 'cp') A.play('respawn');
        else if (e.type === 'plateOn') A.play('plate');
        else if (e.type === 'goal') A.play('win');
      });

      // camera theo trung điểm hai người
      const mid = (mx + tx) / 2;
      const target = M.clamp(mid - W / 2, 0, LW - W);
      rt.cam = rt.cam === undefined ? target : rt.cam + (target - rt.cam) * Math.min(1, rt.dt * 6);
      const cam = Math.round(rt.cam);

      Art.roomBg(ctx, cam, t);
      ctx.save();
      ctx.translate(-cam, SCD.input.isTouch() ? -96 : 0);

      // ghi chú
      for (const n of LEVEL.notes) {
        if (n.x + n.w < cam - 20 || n.x > cam + W + 20) continue;
        Art.note(ctx, n.x, n.y, n.w, n.lines, t);
      }
      // vực
      const pit = LEVEL.pit;
      const pg = ctx.createLinearGradient(0, 600, 0, 800);
      pg.addColorStop(0, 'rgba(10,8,16,0.2)');
      pg.addColorStop(1, 'rgba(10,8,16,0.85)');
      ctx.fillStyle = pg;
      ctx.fillRect(pit.x, 600, pit.w, 240);
      Art.tacks(ctx, pit.x + 6, 718, pit.w - 12);

      // khối đặc
      for (const s of LEVEL.solids) {
        if (s.x + s.w < cam - 10 || s.x > cam + W + 10) continue;
        if (s.k === 'ground') drawGround(ctx, s);
        else if (s.k === 'book') Art.bookBlock(ctx, s.x, s.y, s.w, s.h, s.x);
        else if (s.k === 'ruler') drawRuler(ctx, s);
      }
      // bậc thang pop-up
      rt.pk = rt.pk || LEVEL.planks.map(() => 0);
      LEVEL.planks.forEach((p, i) => {
        rt.pk[i] = M.approach(rt.pk[i], state.pk[i] ? 1 : 0, rt.dt * 6);
        drawPlank(ctx, p, rt.pk[i]);
      });
      // nút bấm
      drawPlate(ctx, LEVEL.plate, state.plate);
      // ghim
      for (const tk of LEVEL.tacks) Art.tacks(ctx, tk.x, tk.y + tk.h, tk.w);
      // cờ hồi sinh
      LEVEL.cps.forEach((cp, i) => {
        if (i === 0) return;
        drawFlag(ctx, cp.x, cp.y, i <= state.cp, t);
      });
      // vách giấy
      LEVEL.walls.forEach((w, i) => Art.paperWall(ctx, w.x, w.y, w.w, w.h, state.walls[i], t));
      // hạc giấy
      Art.crane(ctx, 4400, 220, 1.3, t, true);

      // nhân vật + sợi chỉ
      const mf = state.m.f,
        tf = state.t.f;
      const wm = Art.wrist(mx, my, mf),
        wt = Art.wrist(tx, ty, tf);
      const d = Math.hypot(tx - mx, ty - my);
      rt.glow = Math.max(0, (rt.glow || 0) - rt.dt);
      const show = !(state.resp > 0 && Math.sin(t * 24) < 0);
      if (show)
        Art.doll(ctx, 'minh', mx, my, {
          f: mf,
          t,
          anim: P.animFor(state.m),
          expr: state.m.lock > 0 ? 'surprised' : 'normal',
        });
      if (show)
        Art.doll(ctx, 'thu', tx, ty, {
          f: tf,
          t: t + 0.7,
          anim: rt.glow > 0 ? 'pull' : P.animFor(state.t),
          expr: rt.glow > 0 ? 'strain' : 'normal',
        });
      Art.thread(ctx, wm.x, wm.y, wt.x, wt.y, Math.max(0, LEN - d) * 0.25, t, state.taut || rt.glow > 0);
      // vệt cắt của kéo
      if (rt.snip && rt.snip.t > 0) {
        rt.snip.t -= rt.dt;
        ctx.save();
        ctx.globalAlpha = rt.snip.t / 0.25;
        ctx.strokeStyle = '#fbf7ef';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(rt.snip.x, rt.snip.y, 26, -0.9, 0.9);
        ctx.stroke();
        ctx.restore();
      }
      Art.updateParticles(rt.dt);
      Art.drawParticles(ctx, 0, 0);
      ctx.restore();

      Art.grainOverlay(ctx, 0.05);
      Art.vignette(ctx, 0.3);
      // HUD
      Art.label(ctx, 'Chương 1 · Sợi Dây Đầu Tiên', 24, 34, 20, '#fbf7ef', 'left');
      if (state.hintT > 0) Art.label(ctx, state.hint, W / 2, 110, 24, C.lamp);
      if (state.resp > 0) {
        ctx.fillStyle = 'rgba(15,13,24,' + Math.min(0.6, Math.sin((1 - state.resp / 0.9) * Math.PI) * 0.7) + ')';
        ctx.fillRect(0, 0, W, SCD.H);
      }
      if (state.fin > 0) Art.banner(ctx, 'Hai người đã tới hạc giấy', 'Chặng 1 hoàn thành', Math.min(1, state.fin * 2));
    },
  };

  function drawGround(ctx, s) {
    const g = ctx.createLinearGradient(0, s.y, 0, s.y + 120);
    g.addColorStop(0, '#7a5d46');
    g.addColorStop(1, '#4b392e');
    ctx.fillStyle = g;
    ctx.fillRect(s.x, s.y, s.w, s.h);
    // vân gỗ
    ctx.strokeStyle = 'rgba(40,28,20,0.25)';
    ctx.lineWidth = 2;
    for (let y = s.y + 26; y < s.y + s.h; y += 30) {
      ctx.beginPath();
      ctx.moveTo(s.x, y);
      for (let x = s.x; x <= s.x + s.w; x += 60) ctx.lineTo(x, y + Math.sin(x * 0.02 + y) * 3);
      ctx.stroke();
    }
    // tờ giấy trải trên bàn
    const r = SCD.rng(Math.floor(s.x));
    let x = s.x + 20;
    while (x < s.x + s.w - 80) {
      const w = 160 + r() * 140;
      ctx.fillStyle = r() > 0.5 ? '#efe5d3' : '#e8dcc6';
      ctx.fillRect(x, s.y, Math.min(w, s.x + s.w - x - 10), 8);
      x += w + 40 + r() * 80;
    }
    ctx.fillStyle = 'rgba(255,240,210,0.35)';
    ctx.fillRect(s.x, s.y, s.w, 2);
  }

  function drawRuler(ctx, s) {
    ctx.fillStyle = 'rgba(20,16,30,0.25)';
    ctx.fillRect(s.x + 6, s.y + 8, s.w, s.h);
    ctx.fillStyle = '#e6d39a';
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1;
    for (let i = 0; i * 10 < s.w; i++) {
      const x = s.x + i * 10 + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, s.y);
      ctx.lineTo(x, s.y + (i % 5 === 0 ? 10 : 5));
      ctx.stroke();
    }
    ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1);
  }

  function drawPlank(ctx, p, k) {
    if (k <= 0.01) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(243,235,221,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(p.x + p.w / 2, p.y + p.h);
    ctx.scale(1, M.easeOut(k));
    ctx.fillStyle = 'rgba(20,16,30,0.25)';
    ctx.fillRect(-p.w / 2 + 5, -p.h + 6, p.w, p.h);
    ctx.fillStyle = '#f1e6cf';
    ctx.fillRect(-p.w / 2, -p.h, p.w, p.h);
    // nếp gấp sách pop-up
    ctx.strokeStyle = 'rgba(42,41,51,0.4)';
    ctx.beginPath();
    ctx.moveTo(0, -p.h);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.strokeRect(-p.w / 2 + 0.5, -p.h + 0.5, p.w - 1, p.h - 1);
    ctx.restore();
  }

  function drawPlate(ctx, p, on) {
    const cx = p.x + p.w / 2;
    ctx.fillStyle = '#5e4636';
    ctx.beginPath();
    ctx.ellipse(cx, 600, p.w / 2 + 6, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = on ? '#b8944f' : C.gold;
    ctx.beginPath();
    ctx.ellipse(cx, on ? 598 : 592, p.w / 2, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!on) ctx.fillRect(p.x, 592, p.w, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(cx - 10, on ? 596 : 590, 12, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFlag(ctx, x, y, active, t) {
    ctx.strokeStyle = '#9aa0a8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 70);
    ctx.stroke();
    ctx.save();
    ctx.translate(x, y - 70);
    ctx.rotate(active ? t * 4 : 0);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = active ? (i % 2 ? C.paper : C.gold) : 'rgba(243,235,221,0.5)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(16, -4);
      ctx.lineTo(14, 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  scene.LEVEL = LEVEL;
  SCD.scenes = SCD.scenes || {};
  SCD.scenes.platform = scene;
})();
