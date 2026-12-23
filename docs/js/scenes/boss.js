// Màn 3 "Cục Tẩy Khổng Lồ": trận boss kết hợp mọi kỹ năng.
// Cục tẩy đập xuống rồi cắm vào giấy. Hai người đứng hai bên để sợi chỉ vắt qua nó,
// cùng bấm nút kỹ năng gần như một lúc để "siết chỉ".
(function () {
  'use strict';
  const SCD = window.SCD;
  const C = SCD.C;
  const M = SCD.M;
  const Art = SCD.art;
  const P = SCD.phys;

  const AW = 1280; // bề rộng đấu trường
  const LEN = 440;
  const TILE = 80;
  const TILES = 15; // sàn từ x=40 tới 1240
  const EW = 220,
    EH = 130;
  const HOVER_Y = 250;
  const FLOOR = 600;
  const TIGHT_WIN = 0.6;
  const SINK = 40; // cục tẩy cắm sâu xuống giấy, chỉ nhô lên ~90px

  const STATIC = [
    { x: -200, y: -200, w: 240, h: 1100 }, // tường trái
    { x: 1240, y: -200, w: 240, h: 1100 }, // tường phải
    { x: 170, y: 440, w: 200, h: 20, k: 'shelf' },
    { x: 910, y: 440, w: 200, h: 20, k: 'shelf' },
  ];

  const PH = [
    null,
    { speed: 220, hover: 2.4, stuck: 3.4 },
    { speed: 280, hover: 2.0, stuck: 3.0 },
    { speed: 340, hover: 1.7, stuck: 2.6 },
  ];

  function phaseOf(hp) {
    return hp > 4 ? 1 : hp > 2 ? 2 : 3;
  }

  function fresh() {
    return {
      m: P.makeBody('minh', 300, FLOOR),
      t: P.makeBody('thu', 980, FLOOR),
      e: { x: 640, y: -200, st: 'enter', tm: 0, tgt: 0, hp: 6, vy: 0, shot: 0 },
      hearts: 6,
      waves: [],
      crumbs: [],
      wall: null,
      holes: new Array(TILES).fill(0),
      press: [-9, -9],
      time: 0,
      fail: 0,
      fin: 0,
      done: false,
      taut: 0,
      hits: 0,
    };
  }

  function eraserRect(e) {
    return { x: e.x - EW / 2, y: e.y - EH, w: EW, h: EH };
  }

  function solidsFor(state) {
    const list = STATIC.slice();
    for (let i = 0; i < TILES; i++) {
      if (state.holes[i] <= 0) list.push({ x: 40 + i * TILE, y: FLOOR, w: TILE, h: 200, k: 'floor' });
    }
    const e = state.e;
    if (e.st === 'stuck' || e.st === 'hurt') list.push(eraserRect(e));
    if (state.wall && state.wall.land && !state.wall.cut) list.push({ x: state.wall.x, y: -40, w: 34, h: 640 });
    return list;
  }

  function damage(state, b, fromX, src) {
    if (b.inv > 0 || state.fail > 0 || state.fin > 0) return;
    state.hearts--;
    b.inv = 1.3;
    b.vy = -480;
    b.vx = b.x < fromX ? -360 : 360;
    b.yvx = b.vx;
    b.lock = 0.25;
    b.g = 0;
    SCD.pushEvent(state, 'hurt', { x: b.x, y: b.y - 40, src: src || '' });
    if (state.hearts <= 0) {
      state.fail = 0.001;
      SCD.pushEvent(state, 'fail');
    }
  }

  function threadCrosses(state) {
    const m = state.m,
      t = state.t;
    const r = eraserRect(state.e);
    const ex = { x: r.x - 6, y: r.y - 6, w: r.w + 12, h: r.h + 12 };
    return M.segRect(m.x, m.y - 40, t.x, t.y - 40, ex);
  }

  const scene = {
    music: 'boss',
    create() {
      return fresh();
    },
    controls() {
      return 'platform';
    },
    update(state, inputs, dt) {
      const m = state.m,
        th = state.t,
        e = state.e;
      const im = inputs[0],
        it = inputs[1];
      state.time += dt;

      if (state.fin > 0) {
        state.fin += dt;
        e.y += 400 * dt;
        if (state.fin > 3) state.done = true;
        return;
      }
      if (state.fail > 0) {
        state.fail += dt;
        if (state.fail > 2.4) {
          const keep = { evn: state.evn, ev: state.ev };
          Object.assign(state, fresh(), keep);
          SCD.pushEvent(state, 'retry');
        }
        return;
      }

      // lỗ trên sàn hồi lại sau vài giây
      for (let i = 0; i < TILES; i++) if (state.holes[i] > 0) state.holes[i] = Math.max(0, state.holes[i] - dt);
      if (state.wall && !state.wall.land) {
        state.wall.y += 1400 * dt;
        if (state.wall.y >= 0) {
          state.wall.y = 0;
          state.wall.land = 1;
          SCD.pushEvent(state, 'wallLand', { x: state.wall.x });
        }
      }
      if (state.wall && state.wall.cut > 0) {
        state.wall.cut += dt * 1.6;
        if (state.wall.cut >= 1) state.wall = null;
      }

      const solids = solidsFor(state);
      const pmY = m.y,
        ptY = th.y,
        pmX = m.x,
        ptX = th.x;
      P.step(m, im, dt, solids, state);
      P.step(th, it, dt, solids, state);
      if (m.on === 'thu') m.x += th.x - ptX;
      if (th.on === 'minh') th.x += m.x - pmX;
      P.headStand(m, th, pmY);
      P.headStand(th, m, ptY);
      const tr = P.thread(m, th, LEN, im, it, dt);
      state.taut = tr.taut ? 1 : 0;
      P.depenetrate(m, solids);
      P.depenetrate(th, solids);

      // nút kỹ năng
      const stuck = e.st === 'stuck';
      const crosses = stuck && threadCrosses(state);
      if (im.sp) {
        state.press[0] = state.time;
        SCD.pushEvent(state, 'press', { w: 0 });
        if (m.cd <= 0 && state.wall && state.wall.land && !state.wall.cut) {
          const cx = state.wall.x + 17;
          if (Math.abs(cx - m.x) < 80) {
            state.wall.cut = 0.001;
            SCD.pushEvent(state, 'cut', { x: cx, y: m.y - 60 });
          }
        }
        m.cd = 0.25;
      }
      if (it.sp) {
        state.press[1] = state.time;
        SCD.pushEvent(state, 'press', { w: 1 });
        // không ở thế siết chỉ thì nút của Thư vẫn là giật chỉ (cứu Minh khi rơi)
        if (!crosses && th.cd <= 0 && th.g && Math.hypot(m.x - th.x, m.y - th.y) > 46) {
          th.cd = 0.55;
          P.yank(th, m);
          SCD.pushEvent(state, 'yank');
        }
      }
      if (
        crosses &&
        Math.abs(state.press[0] - state.press[1]) < TIGHT_WIN &&
        state.time - Math.max(state.press[0], state.press[1]) < 0.12
      ) {
        e.hp--;
        state.hits++;
        state.press = [-9, -9];
        e.st = 'hurt';
        e.tm = 0;
        SCD.pushEvent(state, 'tighten', { x: e.x, y: e.y - EH / 2 });
        if (e.hp <= 0) {
          e.st = 'dead';
          state.fin = 0.001;
          SCD.pushEvent(state, 'win');
          return;
        }
      }

      // rơi xuống lỗ
      for (const b of [m, th]) {
        if (b.y > 790) {
          state.hearts--;
          SCD.pushEvent(state, 'hurt', { x: b.x, y: 600, src: 'hole' });
          const shelf = b.x < 640 ? STATIC[2] : STATIC[3];
          Object.assign(b, P.makeBody(b.who, shelf.x + shelf.w / 2, shelf.y));
          b.inv = 1.3;
          if (state.hearts <= 0) {
            state.fail = 0.001;
            SCD.pushEvent(state, 'fail');
            return;
          }
        }
      }

      bossAI(state, dt);

      // sóng xung kích
      for (const w of state.waves) {
        w.x += w.dir * 540 * dt;
        for (const b of [m, th]) {
          if (b.g && Math.abs(b.y - FLOOR) < 4 && Math.abs(b.x - w.x) < 26) damage(state, b, w.x - w.dir * 50, 'wave');
        }
      }
      state.waves = state.waves.filter((w) => w.x > 40 && w.x < 1240);
      // vụn tẩy
      for (const c of state.crumbs) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 900 * dt;
        for (const b of [m, th]) {
          if (Math.abs(b.x - c.x) < 26 && c.y > b.y - P.BH && c.y < b.y) {
            damage(state, b, c.x, 'crumb');
            c.dead = 1;
          }
        }
        if (c.y > FLOOR) {
          c.dead = 1;
          SCD.pushEvent(state, 'crumb', { x: c.x });
        }
      }
      state.crumbs = state.crumbs.filter((c) => !c.dead);
    },

    render(ctx, state, rt) {
      const W = SCD.W,
        H = SCD.H;
      const t = rt.time;
      const e = state.e;
      const off = Math.round((W - AW) / 2);
      SCD.drainEvents(state, rt.ev, (ev) => {
        const A = SCD.audio;
        if (ev.type === 'jump') A.play('jump');
        else if (ev.type === 'slam') {
          A.play('slam');
          rt.shake = 0.45;
          Art.burst(ev.x, FLOOR, 30, C.paper, 340, 0.7);
        } else if (ev.type === 'tighten') {
          A.play('tighten');
          A.play('hit');
          rt.flash = 0.6;
          rt.glow = 0.8;
          Art.burst(ev.x, ev.y, 30, C.eraser, 380, 0.9);
        } else if (ev.type === 'hurt') {
          A.play('hurt');
          rt.shake = 0.2;
        } else if (ev.type === 'cut') {
          A.play('cut');
          Art.burst(ev.x, ev.y, 24, C.paper, 300, 0.8);
        } else if (ev.type === 'yank') {
          A.play('yank');
          rt.glow = 0.5;
        } else if (ev.type === 'press') {
          rt.press = rt.press || [0, 0];
          rt.press[ev.w] = 0.4;
        } else if (ev.type === 'win') A.play('win');
        else if (ev.type === 'erase') A.play('cut');
        else if (ev.type === 'crumb') Art.burst(ev.x, FLOOR, 4, C.eraser, 80, 0.3);
        else if (ev.type === 'wallLand') A.play('land');
      });
      rt.shake = Math.max(0, (rt.shake || 0) - rt.dt);
      rt.flash = Math.max(0, (rt.flash || 0) - rt.dt);
      rt.glow = Math.max(0, (rt.glow || 0) - rt.dt);
      rt.press = (rt.press || [0, 0]).map((p) => Math.max(0, p - rt.dt));

      ctx.save();
      if (rt.shake > 0) ctx.translate((Math.random() - 0.5) * 14 * rt.shake * 2, (Math.random() - 0.5) * 14 * rt.shake * 2);
      Art.roomBg(ctx, 600, t);
      ctx.translate(off, SCD.input.isTouch() ? -96 : 0);
      // tờ tranh của Bông làm nền đấu trường
      drawArenaPaper(ctx, state, t);
      // sàn
      for (let i = 0; i < TILES; i++) {
        const x = 40 + i * TILE;
        const hole = state.holes[i];
        if (hole > 0) {
          ctx.fillStyle = 'rgba(10,8,16,0.75)';
          ctx.fillRect(x, FLOOR, TILE, 220);
          if (hole < 0.8 && Math.sin(t * 20) > 0) {
            ctx.fillStyle = 'rgba(243,235,221,0.3)';
            ctx.fillRect(x, FLOOR, TILE, 10);
          }
          continue;
        }
        ctx.fillStyle = '#6e533f';
        ctx.fillRect(x, FLOOR, TILE, 220);
        ctx.fillStyle = C.paper;
        ctx.fillRect(x, FLOOR, TILE, 10);
        ctx.strokeStyle = 'rgba(42,41,51,0.25)';
        ctx.strokeRect(x + 0.5, FLOOR + 0.5, TILE - 1, 10);
      }
      for (const s of STATIC) {
        if (s.k === 'shelf') {
          ctx.fillStyle = '#e6d39a';
          ctx.fillRect(s.x, s.y, s.w, s.h);
          ctx.strokeStyle = C.ink;
          ctx.lineWidth = 1;
          for (let i = 0; i * 10 < s.w; i++) {
            ctx.beginPath();
            ctx.moveTo(s.x + i * 10 + 0.5, s.y);
            ctx.lineTo(s.x + i * 10 + 0.5, s.y + (i % 5 === 0 ? 9 : 5));
            ctx.stroke();
          }
        }
      }
      ctx.fillStyle = '#3a2e2a';
      ctx.fillRect(-200, -10, 240, 800);
      ctx.fillRect(1240, -10, 240, 800);
      // vách giấy rơi
      if (state.wall) Art.paperWall(ctx, state.wall.x, state.wall.y - 40, 34, 640, state.wall.cut, t);
      // bóng cục tẩy
      if (e.st === 'hover' || e.st === 'tele' || e.st === 'slam') {
        const k = e.st === 'tele' ? 0.6 + Math.sin(t * 30) * 0.2 : 0.35;
        ctx.fillStyle = 'rgba(10,8,16,' + k + ')';
        ctx.beginPath();
        ctx.ellipse(e.x, FLOOR + 2, (EW / 2) * (e.st === 'tele' ? 1 : 0.8), 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // sóng
      for (const w of state.waves) {
        ctx.fillStyle = 'rgba(243,235,221,0.8)';
        ctx.beginPath();
        ctx.moveTo(w.x - 22, FLOOR);
        ctx.quadraticCurveTo(w.x, FLOOR - 46, w.x + 22, FLOOR);
        ctx.fill();
      }
      // cục tẩy
      const ex = rt.sm('ex', e.x),
        ey = rt.sm('ey', e.y);
      drawEraser(ctx, ex, ey, e, t, rt.flash);
      // vụn
      for (const c of state.crumbs) {
        ctx.fillStyle = C.eraser;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = C.eraserDark;
        ctx.stroke();
      }
      // nhân vật
      const mx = rt.sm('mx', state.m.x),
        my = rt.sm('my', state.m.y);
      const tx = rt.sm('tx', state.t.x),
        ty = rt.sm('ty', state.t.y);
      const blink = (b) => b.inv > 0 && Math.sin(t * 30) > 0;
      if (!blink(state.m))
        Art.doll(ctx, 'minh', mx, my, { f: state.m.f, t, anim: P.animFor(state.m), expr: e.st === 'stuck' ? 'angry' : 'normal' });
      if (!blink(state.t))
        Art.doll(ctx, 'thu', tx, ty, {
          f: state.t.f,
          t: t + 0.7,
          anim: rt.glow > 0 ? 'pull' : P.animFor(state.t),
          expr: e.st === 'stuck' ? 'angry' : 'normal',
        });
      const wm = Art.wrist(mx, my, state.m.f),
        wt = Art.wrist(tx, ty, state.t.f);
      const crosses = e.st === 'stuck' && threadCrosses(state);
      Art.thread(ctx, wm.x, wm.y, wt.x, wt.y, crosses ? 0 : 30, t, crosses || rt.glow > 0 || state.taut);
      // chỉ báo bấm nút
      rt.press.forEach((p, i) => {
        if (p <= 0) return;
        const x = i === 0 ? mx : tx,
          y = (i === 0 ? my : ty) - 110;
        ctx.globalAlpha = p / 0.4;
        Art.icon(ctx, i === 0 ? 'cut' : 'yank', x, y, 14, i === 0 ? '#fbf7ef' : C.red);
        ctx.globalAlpha = 1;
      });
      Art.updateParticles(rt.dt);
      Art.drawParticles(ctx, 0, 0);
      ctx.restore();

      Art.grainOverlay(ctx, 0.05);
      Art.vignette(ctx, 0.35);
      // HUD
      Art.label(ctx, 'Chương 1 · Cục Tẩy Khổng Lồ', 24, 34, 20, '#fbf7ef', 'left');
      Art.hearts(ctx, 40, 76, state.hearts, 6);
      const bw = 420,
        bx = W / 2 - bw / 2;
      ctx.fillStyle = 'rgba(15,13,24,0.6)';
      Art.rr(ctx, bx - 4, 24, bw + 8, 24, 12);
      ctx.fill();
      ctx.fillStyle = C.eraser;
      Art.rr(ctx, bx, 28, (bw * Math.max(0, e.hp)) / 6, 16, 8);
      ctx.fill();
      Art.label(ctx, 'Cục Tẩy', W / 2, 64, 18, C.eraser);
      if (e.st === 'stuck') {
        const txt = crosses ? 'Chỉ đã vắt qua! Cùng bấm nút kỹ năng!' : 'Nó cắm xuống rồi! Đứng hai bên nó!';
        Art.label(ctx, txt, W / 2, 120, 26, crosses ? C.lamp : '#fbf7ef');
      }
      if (e.st === 'enter') Art.banner(ctx, 'Cục Tẩy Khổng Lồ', 'Nó xoá những gì người ta bỏ quên', Math.min(1, e.tm * 2));
      if (state.fail > 0) Art.banner(ctx, 'Bị tẩy sạch rồi...', 'Đứng dậy, thử lại nào', Math.min(1, state.fail * 2));
      if (state.fin > 0) Art.banner(ctx, 'Cục Tẩy đã bị trói!', 'Bức tranh của Bông hiện ra', Math.min(1, state.fin * 1.5));
    },
  };

  function bossAI(state, dt) {
    const e = state.e;
    const ph = PH[phaseOf(e.hp)];
    e.tm += dt;
    const target = e.tgt === 0 ? state.m : state.t;
    if (e.st === 'enter') {
      e.y = M.lerp(-200, HOVER_Y, M.easeOut(Math.min(1, e.tm / 1.8)));
      if (e.tm > 2.2) {
        e.st = 'hover';
        e.tm = 0;
      }
    } else if (e.st === 'hover') {
      e.y = HOVER_Y + Math.sin(state.time * 3) * 10;
      e.x = M.approach(e.x, M.clamp(target.x, 40 + EW / 2, 1240 - EW / 2), ph.speed * dt);
      // pha 2+: nhả vụn tẩy
      if (phaseOf(e.hp) >= 3) {
        e.shot -= dt;
        if (e.shot <= 0) {
          e.shot = 1.15;
          const other = e.tgt === 0 ? state.t : state.m;
          const T = 1.0;
          state.crumbs.push({ x: e.x, y: e.y, vx: (other.x - e.x) / T, vy: (other.y - 30 - e.y - 0.5 * 900 * T * T) / T });
          SCD.pushEvent(state, 'shoot');
        }
      }
      if (e.tm > ph.hover) {
        e.st = 'tele';
        e.tm = 0;
      }
    } else if (e.st === 'tele') {
      if (e.tm > 0.8) {
        e.st = 'slam';
        e.tm = 0;
        e.vy = 300;
      }
    } else if (e.st === 'slam') {
      e.vy += 4200 * dt;
      e.y += e.vy * dt;
      const r = eraserRect(e);
      for (const b of [state.m, state.t]) if (M.rectsOverlap(P.rect(b), r)) damage(state, b, e.x, 'slam');
      if (e.y >= FLOOR + SINK) {
        e.y = FLOOR + SINK;
        e.st = 'stuck';
        e.tm = 0;
        SCD.pushEvent(state, 'slam', { x: e.x });
        if (phaseOf(e.hp) >= 2) state.waves.push({ x: e.x - EW / 2 - 10, dir: -1 }, { x: e.x + EW / 2 + 10, dir: 1 });
        // đẩy người bị kẹt dưới cục tẩy sang hai bên
        for (const b of [state.m, state.t]) {
          if (M.rectsOverlap(P.rect(b), r)) b.x = b.x < e.x ? r.x - P.BW / 2 - 2 : r.x + r.w + P.BW / 2 + 2;
        }
        const phase = phaseOf(e.hp);
        if (phase >= 2 && !state.wall) {
          // vách giấy rơi xuống phía Thư: Minh phải cắt
          const side = state.t.x < e.x ? -1 : 1;
          const x = M.clamp(e.x + side * 280, 80, 1160);
          if (Math.abs(x - state.m.x) > 50 && Math.abs(x - state.t.x) > 50) state.wall = { x: x - 17, y: -640, land: 0, cut: 0 };
        }
        if (phase === 3) {
          // tẩy mất vài ô sàn
          const r2 = SCD.rng(Math.floor(state.time * 1000));
          let n = 0,
            tries = 0;
          while (n < 2 && tries++ < 20) {
            const i = Math.floor(r2() * TILES);
            const x = 40 + i * TILE + TILE / 2;
            if (Math.abs(x - e.x) < EW / 2 + 60) continue;
            if (state.holes[i] > 0) continue;
            state.holes[i] = 3.2;
            n++;
          }
          SCD.pushEvent(state, 'erase');
        }
      }
    } else if (e.st === 'stuck') {
      if (e.tm > ph.stuck) {
        e.st = 'rise';
        e.tm = 0;
      }
    } else if (e.st === 'hurt') {
      if (e.tm > 0.7) {
        e.st = 'rise';
        e.tm = 0;
      }
    } else if (e.st === 'rise') {
      e.y = M.lerp(FLOOR + SINK, HOVER_Y, M.easeOut(Math.min(1, e.tm / 0.6)));
      if (e.tm > 0.6) {
        e.st = 'hover';
        e.tm = 0;
        e.tgt = 1 - e.tgt;
      }
    }
  }

  function drawEraser(ctx, x, y, e, t, flash) {
    ctx.save();
    let sx = 1,
      sy = 1;
    if (e.st === 'tele') {
      x += Math.sin(t * 50) * 4;
    }
    if (e.st === 'stuck') {
      sx = 1.04;
      sy = 0.96;
    }
    if (e.st === 'hurt') {
      sx = 1 + Math.sin(t * 40) * 0.05;
    }
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    ctx.fillStyle = 'rgba(10,8,16,0.3)';
    Art.rr(ctx, -EW / 2 + 8, -EH + 8, EW, EH, 18);
    ctx.fill();
    ctx.fillStyle = flash > 0 && Math.sin(t * 40) > 0 ? '#fff' : C.eraser;
    Art.rr(ctx, -EW / 2, -EH, EW, EH, 18);
    ctx.fill();
    ctx.fillStyle = '#5d7aa8';
    ctx.fillRect(-EW / 2, -EH, 74, EH);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-EW / 2, -EH, EW, 10);
    ctx.strokeStyle = 'rgba(42,41,51,0.6)';
    ctx.lineWidth = 2;
    Art.rr(ctx, -EW / 2, -EH, EW, EH, 18);
    ctx.stroke();
    // mặt
    const angry = e.st !== 'hurt' && e.st !== 'dead';
    ctx.fillStyle = C.ink;
    for (const s of [-1, 1]) {
      const fx = 40 + s * 34;
      if (angry) {
        ctx.beginPath();
        ctx.ellipse(fx, -EH / 2, 9, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(fx + 3, -EH / 2 - 4, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C.ink;
        ctx.lineWidth = 5;
        ctx.strokeStyle = C.ink;
        ctx.beginPath();
        ctx.moveTo(fx - s * 14, -EH / 2 - 26);
        ctx.lineTo(fx + s * 12, -EH / 2 - 16);
        ctx.stroke();
      } else {
        ctx.lineWidth = 4;
        ctx.strokeStyle = C.ink;
        ctx.beginPath();
        ctx.moveTo(fx - 8, -EH / 2 - 8);
        ctx.lineTo(fx + 8, -EH / 2 + 8);
        ctx.moveTo(fx + 8, -EH / 2 - 8);
        ctx.lineTo(fx - 8, -EH / 2 + 8);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (angry) {
      ctx.moveTo(22, -24);
      ctx.quadraticCurveTo(40, -34, 58, -24);
    } else {
      ctx.ellipse(40, -26, 8, 6, 0, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawArenaPaper(ctx, state, t) {
    // bức tranh gia đình ghim trên tường: nét vẽ rõ dần khi Cục Tẩy yếu đi
    ctx.save();
    ctx.translate(640, 300);
    ctx.rotate(-0.02);
    ctx.fillStyle = 'rgba(10,8,16,0.3)';
    ctx.fillRect(-224, -116, 460, 236);
    ctx.fillStyle = '#efe7d6';
    ctx.fillRect(-230, -124, 460, 236);
    ctx.fillStyle = 'rgba(230,215,170,0.8)';
    ctx.fillRect(-250, -132, 60, 18);
    ctx.fillRect(190, -132, 60, 18);
    const vis = state.fin > 0 ? Math.min(1, 0.4 + state.fin) : 0.12 + (6 - state.e.hp) * 0.08;
    ctx.globalAlpha = vis;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    const fig = (x, h, col) => {
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.arc(x, 70 - h, 16, 0, Math.PI * 2);
      ctx.moveTo(x, 86 - h);
      ctx.lineTo(x, 70);
      ctx.moveTo(x - 10, 70);
      ctx.lineTo(x - 14, 96);
      ctx.moveTo(x + 10, 70);
      ctx.lineTo(x + 14, 96);
      ctx.stroke();
    };
    fig(-90, 130, '#3f5a8a');
    fig(0, 115, '#c97a86');
    fig(80, 80, '#6f9a5e');
    ctx.strokeStyle = '#5a5560';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-90, 10);
    ctx.lineTo(0, 20);
    ctx.lineTo(80, 30);
    ctx.stroke();
    ctx.fillStyle = '#efc85a';
    ctx.beginPath();
    ctx.arc(170, -70, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  scene.AW = AW;
  SCD.scenes = SCD.scenes || {};
  SCD.scenes.boss = scene;
})();
