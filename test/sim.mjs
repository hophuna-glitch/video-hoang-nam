// Mô phỏng không cần trình duyệt: bot tự chơi từng màn bằng chính logic game
// để chắc màn nào cũng qua được. Chạy: node test/sim.mjs
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../docs/js/', import.meta.url).pathname;
const sandbox = {
  location: { search: '' },
  document: { createElement: () => ({ getContext: () => ({}) }) },
  performance,
  console,
  URLSearchParams,
  setTimeout,
  setInterval,
  clearInterval,
};
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const f of [
  'core.js',
  'physics.js',
  'story.js',
  'scenes/cutscene.js',
  'scenes/platform.js',
  'scenes/boat.js',
  'scenes/boss.js',
  'scenes/tug.js',
]) {
  vm.runInContext(fs.readFileSync(root + f, 'utf8'), sandbox, { filename: f });
}
const SCD = sandbox.SCD;
const DT = 1 / 60;
let failed = 0;

function inp(o) {
  return Object.assign({ l: 0, r: 0, u: 0, s: 0, jp: 0, sp: 0, ap: 0, kp: 0 }, o || {});
}
function go(b, x, tol = 5) {
  return { l: b.x > x + tol ? 1 : 0, r: b.x < x - tol ? 1 : 0 };
}
function report(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : ''));
  if (!ok) failed++;
}

// ---------- Màn 1 ----------
function testPlatform() {
  const sc = SCD.scenes.platform;
  const st = sc.create();
  const m = st.m,
    t = st.t;
  let frame = 0;
  const log = [];
  // Bot đi tới x, tự nhảy khi bị chặn hoặc gặp ghim
  function walker(b, x, hazards) {
    const mv = go(b, x, 6);
    let jp = 0;
    const dir = mv.r ? 1 : mv.l ? -1 : 0;
    if (dir && b.g) {
      if (Math.abs(b.vx) < 5 && frame % 20 === 0) jp = 1;
      for (const h of hazards) {
        const ahead = dir > 0 ? h.x - b.x : b.x - (h.x + h.w);
        if (ahead > 0 && ahead < 45) jp = 1;
      }
    }
    return inp(Object.assign(mv, { jp, u: jp || !b.g ? 1 : 0 }));
  }
  const tacks = sc.LEVEL.tacks;
  const phases = [
    [
      'đi tới vách giấy',
      () => [walker(m, 1100, tacks), walker(t, 1040, tacks)],
      () => Math.abs(m.x - 1100) < 8 && Math.abs(t.x - 1040) < 8 && m.g && t.g,
    ],
    ['Minh tới sát vách', () => [walker(m, 1160, []), inp()], () => m.x > 1150 && m.g],
    ['Minh cắt vách', () => [inp({ sp: frame % 30 === 0 ? 1 : 0 }), inp()], () => st.walls[0] > 0],
    ['tới chân bậc cao', () => [walker(m, 1590, []), walker(t, 1480, [])], () => m.x > 1575 && m.g && Math.abs(t.x - 1480) < 8],
    ['Thư nhảy lên đầu Minh', () => [inp(), inp({ r: 1, u: 1, jp: t.g && t.on !== 'minh' ? 1 : 0 })], () => t.on === 'minh'],
    [
      'Thư lên bậc cao',
      () => [inp(), inp({ r: 1, u: 1, jp: t.on === 'minh' ? 1 : 0 })],
      () => t.g && Math.abs(t.y - 390) < 1 && t.x > 1620,
    ],
    ['Thư đứng vững', () => [inp(), walker(t, 1700, [])], () => Math.abs(t.x - 1700) < 8 && t.g],
    ['Thư kéo Minh lên', () => [inp(), inp({ sp: frame % 40 === 0 ? 1 : 0 })], () => m.g && Math.abs(m.y - 390) < 1],
    ['qua ghim trên bậc', () => [walker(m, 2300, tacks), walker(t, 2360, tacks)], () => m.x > 2290 && t.x > 2350],
    [
      'xuống đất, Minh làm bậc',
      () => [walker(m, 2700, tacks), walker(t, 2600, tacks)],
      () => Math.abs(m.x - 2700) < 8 && Math.abs(t.x - 2600) < 8 && m.g && t.g,
    ],
    [
      'Thư lên đầu Minh (2)',
      () => [inp(), inp({ r: t.x < 2700 ? 1 : 0, u: 1, jp: t.g && t.on !== 'minh' ? 1 : 0 })],
      () => t.on === 'minh',
    ],
    ['Thư lên cây thước', () => [inp(), inp({ r: 1, u: 1, jp: t.on === 'minh' ? 1 : 0 })], () => t.g && Math.abs(t.y - 380) < 1],
    [
      'Thư chờ ở đầu thước',
      () => [walker(m, 2905, []), walker(t, 2810, [])],
      () => Math.abs(m.x - 2905) < 6 && m.g && Math.abs(t.x - 2810) < 8,
    ],
    [
      'Thư nhảy qua vực',
      () => [inp(), inp({ r: 1, u: 1, jp: t.g && t.x > 2880 && t.y < 381 ? 1 : 0 })],
      () => t.g && t.x > 3160 && Math.abs(t.y - 560) < 1,
    ],
    ['Thư đứng lại', () => [inp(), walker(t, 3210, [])], () => Math.abs(t.x - 3210) < 8 && t.g],
    [
      'Thư kéo Minh qua vực',
      () => [inp(), inp({ sp: frame % 40 === 0 ? 1 : 0 })],
      () => m.g && m.x > 3160 && Math.abs(m.y - 560) < 1,
    ],
    ['tới vách giấy 2', () => [walker(m, 3375, []), walker(t, 3300, [])], () => Math.abs(m.x - 3375) < 8 && m.g],
    ['Minh cắt vách 2', () => [inp({ sp: frame % 30 === 0 ? 1 : 0 }), inp()], () => st.walls[1] > 0],
    ['Minh đứng lên nút', () => [walker(m, 3920, []), walker(t, 3640, [])], () => st.plate === 1 && Math.abs(t.x - 3640) < 8],
    [
      'Thư leo bậc pop-up',
      () => [walker(m, 3920, []), inp({ r: t.x < 4040 ? 1 : 0, u: 1, jp: t.g ? 1 : 0 })],
      () => t.g && Math.abs(t.y - 300) < 1 && t.x > 4030,
    ],
    ['Thư kéo Minh lên đỉnh', () => [inp(), inp({ sp: frame % 40 === 0 ? 1 : 0 })], () => m.g && Math.abs(m.y - 300) < 1],
    ['tới hạc giấy', () => [walker(m, 4380, []), walker(t, 4440, [])], () => st.fin > 0 || st.done],
  ];
  let pi = 0,
    pf = 0;
  let deathsBefore = 0;
  while (pi < phases.length && frame < 60 * 240) {
    const [name, ctl, done] = phases[pi];
    const [a, b] = ctl();
    sc.update(st, [a, b], DT);
    frame++;
    pf++;
    if (st.deaths > deathsBefore) {
      log.push(
        'chết ở pha "' +
          name +
          '" (m ' +
          m.x.toFixed(0) +
          ',' +
          m.y.toFixed(0) +
          ' t ' +
          t.x.toFixed(0) +
          ',' +
          t.y.toFixed(0) +
          ')',
      );
      deathsBefore = st.deaths;
    }
    if (st.resp > 0) continue;
    if (done()) {
      pi++;
      pf = 0;
    } else if (pf > 60 * 20) {
      report(
        'Màn 1',
        false,
        'kẹt ở pha "' +
          name +
          '" m=(' +
          m.x.toFixed(0) +
          ',' +
          m.y.toFixed(0) +
          ') t=(' +
          t.x.toFixed(0) +
          ',' +
          t.y.toFixed(0) +
          ') ' +
          log.join('; '),
      );
      return;
    }
  }
  report(
    'Màn 1 (platformer)',
    pi === phases.length,
    (frame / 60).toFixed(1) + 's mô phỏng, chết ' + st.deaths + ' lần' + (log.length ? ' · ' + log.join('; ') : ''),
  );
}

// Kiểm tra từng ràng buộc thiết kế: không ai qua được một mình
function testPlatformConstraints() {
  const P = SCD.phys;
  const L = SCD.scenes.platform.LEVEL;
  const jumpH = (P.JUMP * P.JUMP) / (2 * P.GRAV);
  const tUp = P.JUMP / P.GRAV;
  const air = (drop) => tUp + Math.sqrt((2 * (jumpH + drop)) / P.GRAV); // thời gian bay khi đáp thấp hơn drop px
  const shelf = L.solids.find((s) => s.k === 'ruler');
  const far = L.solids.find((s) => s.x === L.pit.x + L.pit.w);
  const checks = [
    ['một mình không lên được bậc 210px', jumpH < 210],
    ['đứng trên đầu nhau thì lên được bậc', jumpH + P.BH > 210 + 8],
    ['từ đất không nhảy lên được cây thước', 600 - jumpH > shelf.y],
    ['đứng trên đầu nhau lên được cây thước', 600 - P.BH - jumpH < shelf.y - 6],
    ['từ đất không nhảy qua được vực', P.SPEED * air(far.y - 600) + P.BW < L.pit.w - 10],
    ['từ cây thước nhảy qua được vực', P.SPEED * air(far.y - shelf.y) + P.BW > far.x - (shelf.x + shelf.w) + 15],
  ];
  const bad = checks.filter((c) => !c[1]).map((c) => c[0]);
  report('Ràng buộc thiết kế màn 1', !bad.length, bad.length ? 'sai: ' + bad.join(', ') : checks.length + ' điều kiện đúng');
}

// ---------- Màn 2 ----------
function testBoat() {
  const sc = SCD.scenes.boat;
  const st = sc.create();
  const C = sc.COURSE;
  const lanes = [242, 395, 548];
  let frame = 0;
  let nextStroke = 0;
  let hits = 0;
  let lastHp = st.hp;
  let retries = 0;
  while (!st.done && frame < 60 * 400) {
    const b = st.b;
    // chọn làn an toàn nhất trong 600px phía trước
    let best = lanes[1],
      bestScore = -1e9;
    for (const ly of lanes) {
      let score = -Math.abs(ly - b.y) * 0.3;
      for (const o of C.obs) {
        const dx = o.x - b.x;
        if (dx < -60 || dx > 650) continue;
        const oy = o.k === 'cap' ? o.y + Math.sin(st.time * o.sp + o.ph) * o.amp : o.y;
        const half = o.k === 'pencil' ? o.len / 2 : 0;
        if (o.x + half < b.x - 40) continue;
        const d = Math.abs(oy - ly);
        if (d < o.r + 60) score -= 1000 / (1 + Math.max(0, dx - half) / 200);
      }
      if (score > bestScore) {
        bestScore = score;
        best = ly;
      }
    }
    const ins = [inp(), inp()];
    const err = best - b.y;
    if (frame >= nextStroke) {
      if (err > 30 && b.a < 0.5) ins[0].jp = 1;
      else if (err < -30 && b.a > -0.5) ins[1].jp = 1;
      else {
        if (b.a > 0.12) ins[1].jp = 1;
        else if (b.a < -0.12) ins[0].jp = 1;
        else ins[0].jp = ins[1].jp = 1;
      }
      nextStroke = frame + 16;
    }
    sc.update(st, ins, DT);
    if (st.hp < lastHp) hits++;
    if (st.hp > lastHp) retries++;
    lastHp = st.hp;
    frame++;
  }
  report(
    'Màn 2 (thuyền)',
    st.done,
    (frame / 60).toFixed(1) +
      's, va chạm ' +
      hits +
      ', chơi lại ' +
      retries +
      ', đồng lòng ' +
      st.sync +
      ', sao ' +
      st.st.reduce((a, v) => a + v, 0) +
      '/' +
      C.stars.length,
  );
}

// ---------- Màn 3 ----------
function testBoss() {
  const sc = SCD.scenes.boss;
  const st = sc.create();
  let frame = 0;
  let fails = 0;
  let wasFail = false;
  while (!st.done && frame < 60 * 600) {
    const m = st.m,
      t = st.t,
      e = st.e;
    const ins = [inp(), inp()];
    const bodies = [m, t];
    for (let i = 0; i < 2; i++) {
      const b = bodies[i];
      let tx;
      const away = b.x < e.x ? -1 : 1;
      if (e.st === 'stuck') tx = e.x + (i === 0 ? -1 : 1) * 160;
      else if (e.st === 'tele' || e.st === 'slam') tx = Math.abs(b.x - e.x) < 170 ? b.x + away * 200 : b.x;
      else if (e.st === 'hover' && Math.abs(b.x - e.x) < 180) tx = b.x + away * 200;
      else tx = 640 + (i === 0 ? -1 : 1) * 300;
      // né vụn tẩy: đoán điểm rơi
      for (const c of st.crumbs) {
        const yT = b.y - 40;
        const disc = c.vy * c.vy + 2 * 900 * (yT - c.y);
        if (disc < 0) continue;
        const tt = (-c.vy + Math.sqrt(disc)) / 900;
        const px = c.x + c.vx * tt;
        if (tt < 0.7 && Math.abs(px - b.x) < 50) tx = b.x + (b.x < px ? -120 : 120);
      }
      if (tx < 80 || tx > 1200) tx = b.x < 640 ? b.x + 220 : b.x - 220;
      tx = Math.max(70, Math.min(1210, tx));
      // không đứng trên lỗ sàn
      const mv = go(b, tx, 8);
      Object.assign(ins[i], mv);
      // nhảy tránh sóng, vụn, lỗ
      let jump = false;
      for (const w of st.waves) {
        const towards = (w.dir > 0 && w.x < b.x) || (w.dir < 0 && w.x > b.x);
        if (towards && Math.abs(w.x - b.x) < 90) jump = true;
      }
      const tile = Math.floor((b.x - 40 + (mv.r ? 40 : mv.l ? -40 : 0)) / 80);
      if (tile >= 0 && tile < 15 && st.holes[tile] > 0) jump = true;
      if (Math.abs(b.vx) < 5 && (mv.l || mv.r) && frame % 15 === 0) jump = true;
      if (jump && b.g) {
        ins[i].jp = 1;
        ins[i].u = 1;
      } else if (!b.g) ins[i].u = 1;
      // Minh cắt vách nếu gần
      if (i === 0 && st.wall && st.wall.land && Math.abs(st.wall.x + 17 - b.x) < 70 && frame % 10 === 0) ins[0].sp = 1;
    }
    // siết chỉ: cả hai bấm cùng lúc khi đã đứng hai bên
    if (e.st === 'stuck' && m.x < e.x - 110 && t.x > e.x + 110 && frame % 12 === 0) {
      ins[0].sp = 1;
      ins[1].sp = 1;
    }
    sc.update(st, ins, DT);
    if (st.fail > 0 && !wasFail) fails++;
    wasFail = st.fail > 0;
    frame++;
  }
  report('Màn 3 (boss)', st.done, (frame / 60).toFixed(1) + 's, thua ' + fails + ' lần, trúng boss ' + st.hits);
}

// ---------- Kéo co ----------
function testTug() {
  const sc = SCD.scenes.tug;
  const st = sc.create();
  let frame = 0;
  while (!st.done && frame < 60 * 40) {
    const ins = [inp({ jp: frame % 5 === 0 ? 1 : 0 }), inp({ jp: frame % 7 === 0 ? 1 : 0 })];
    sc.update(st, ins, DT);
    frame++;
  }
  report(
    'Kéo co',
    st.done && st.loser === 1,
    'người thua: ' + (st.loser === 0 ? 'Minh' : 'Thư') + ', vị trí ' + st.pos.toFixed(0),
  );
}

// ---------- Cảnh thoại ----------
function testCutscenes() {
  const sc = SCD.scenes.cutscene;
  for (const script of ['prologue', 'ch1intro', 'inter1', 'inter2', 'inter3', 'ending']) {
    for (const v of script === 'ending' ? [0, 1] : [undefined]) {
      const st = sc.create({ script, v });
      let frame = 0;
      while (!st.done && frame < 60 * 300) {
        sc.update(st, [inp({ ap: frame % 20 === 0 ? 1 : 0 }), inp()], DT);
        frame++;
      }
      report('Thoại ' + script + (v !== undefined ? ' (thua: ' + v + ')' : ''), st.done);
    }
  }
}

testPlatformConstraints();
testPlatform();
testBoat();
testBoss();
testTug();
testCutscenes();
console.log(failed ? failed + ' FAILED' : 'ALL PASSED');
process.exit(failed ? 1 : 0);
