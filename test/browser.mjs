// Test trên trình duyệt thật (Chromium headless):
//  1. Chụp màn hình từng cảnh, bắt lỗi JavaScript.
//  2. Hai "điện thoại" kết nối online P2P qua máy chủ ghép phòng chạy local.
// Cần: playwright và gói `peer` (npm i -D playwright peer), một web server phục vụ thư mục docs/:
//   npx http-server docs -p 8080 -c-1
//   node test/browser.mjs [thư-mục-ảnh]
// Biến môi trường: GAME_URL (mặc định http://localhost:8080/), PLAYWRIGHT_MODULE (đường dẫn module playwright).
import { createRequire } from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.GAME_URL || 'http://localhost:8080/';
const OUT = process.argv[2] || 'test-shots';
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
let failed = 0;
const report = (name, ok, detail) => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : ''));
  if (!ok) failed++;
};
const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const watch = (page, name) => {
  page.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|fonts\.g/.test(m.text())) errors.push(name + ': ' + m.text());
  });
};

// ---------- 1. Ảnh từng cảnh ----------
{
  const browser = await chromium.launch();
  const shots = [
    ['', 'title', {}],
    ['', 'title-phone', PHONE],
    ['?local=1&stage=0', 'prologue', {}],
    ['?local=1&stage=2', 'mg1-phone', PHONE],
    ['?local=1&stage=4', 'mg2', {}],
    ['?local=1&stage=6', 'mg3', {}],
    ['?local=1&stage=8', 'tug', {}],
    ['?local=1&stage=9', 'ending', {}],
  ];
  for (const [q, name, opts] of shots) {
    const ctx = await browser.newContext(Object.keys(opts).length ? opts : { viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    watch(page, name);
    await page.goto(base + q);
    await page.waitForTimeout(name === 'tug' ? 4500 : 2200);
    await page.screenshot({ path: `${OUT}/${name}.png` });
    await ctx.close();
  }
  await browser.close();
  report('Ảnh các cảnh', true, OUT + '/');
}

// ---------- 2. Online hai máy ----------
{
  const { PeerServer } = require('peer');
  const server = PeerServer({ port: 9000, path: '/', host: '127.0.0.1' });
  const q = '?peerhost=127.0.0.1&peerport=9000&peerpath=/';
  // mỗi "điện thoại" một trình duyệt riêng để cả hai đều chạy ở tiền cảnh
  const launch = () => chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const browsers = [];
  const phone = async (name) => {
    const b = await launch();
    browsers.push(b);
    const p = await (await b.newContext(PHONE)).newPage();
    watch(p, name);
    return p;
  };
  const W = { timeout: 15000, polling: 100 };
  const toScreen = (p, fn) =>
    p.evaluate((src) => {
      const v = window.SCD.view;
      const r = new Function('return ' + src)()();
      return { x: v.ox + r.x * v.scale, y: v.oy + r.y * v.scale };
    }, fn.toString());
  try {
    const host = await phone('host');
    await host.goto(base + q);
    await host.waitForTimeout(800);
    await host.tap('#btnHost');
    await host.waitForFunction(() => window.SCD.net.status === 'waiting', null, W);
    const code = await host.evaluate(() => window.SCD.net.code);
    const guest = await phone('guest');
    await guest.goto(base + q + '&room=' + code);
    await host.waitForFunction(() => window.SCD.net.connected, null, W);
    await guest.waitForFunction(() => window.SCD.net.connected, null, W);
    report('Kết nối bằng mã phòng', true, code);
    await host.waitForTimeout(400);
    report('Vai của khách', (await guest.textContent('#roleOut')).startsWith('Thư'));
    await host.tap('#btnSwap');
    await host.waitForTimeout(400);
    const swapped = await guest.textContent('#roleOut');
    await host.tap('#btnSwap');
    await host.waitForTimeout(400);
    report('Đổi vai đồng bộ', swapped.startsWith('Minh') && (await guest.textContent('#roleOut')).startsWith('Thư'));

    await host.selectOption('#stageSel', '1');
    await host.tap('#btnStart');
    await guest.waitForFunction(() => window.SCD.game.running, null, W);
    await guest.waitForTimeout(500);
    const sk = await toScreen(guest, () => {
      const r = window.SCD.scenes.cutscene.skipRect();
      return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    });
    await guest.touchscreen.tap(sk.x, sk.y);
    await host.waitForFunction(() => window.SCD.game.sceneId === 'platform', null, W);
    await guest.waitForFunction(() => window.SCD.game.sceneId === 'platform', null, W);
    report('Khách bấm "Bỏ qua" chuyển cảnh trên cả hai máy', true);

    const x0 = await host.evaluate(() => window.SCD.game.state.t.x);
    const btn = await toScreen(guest, () => window.SCD.input.buttons().find((b) => b.id === 'r'));
    const cdp = await guest.context().newCDPSession(guest);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: btn.x, y: btn.y, id: 1 }] });
    await guest.waitForTimeout(1200);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await guest.waitForTimeout(400);
    const x1 = await host.evaluate(() => window.SCD.game.state.t.x);
    const gx = await guest.evaluate(() => window.SCD.game.state.t.x);
    report('Khách điều khiển Thư bằng cảm ứng', x1 - x0 > 150 && Math.abs(gx - x1) < 40, `x ${x0.toFixed(0)} → ${x1.toFixed(0)}, máy khách thấy ${gx.toFixed(0)}`);

    const jb = await toScreen(host, () => window.SCD.input.buttons().find((b) => b.id === 'u'));
    await host.touchscreen.tap(jb.x, jb.y);
    await host.waitForTimeout(150);
    const my = await host.evaluate(() => window.SCD.game.state.m.y);
    report('Chủ phòng nhảy bằng cảm ứng', my < 590, 'y = ' + my.toFixed(0));
    report('Đo độ trễ', (await guest.evaluate(() => window.SCD.net.rtt)) > 0, (await guest.evaluate(() => window.SCD.net.rtt)) + 'ms (local)');
    await host.screenshot({ path: `${OUT}/online-host.png` });
    await guest.screenshot({ path: `${OUT}/online-guest.png` });

    await browsers[1].close();
    await host.waitForFunction(() => !window.SCD.net.connected, null, W);
    report('Khách rớt mạng: chủ phòng tạm dừng', await host.isVisible('#netOverlay'));
    const guest2 = await phone('guest2');
    await guest2.goto(base + q + '&room=' + code);
    await host.waitForFunction(() => window.SCD.net.connected, null, W);
    await guest2.waitForFunction(() => window.SCD.game.running && window.SCD.game.sceneId === 'platform', null, W);
    report('Khách vào lại giữa màn', !(await host.isVisible('#netOverlay')));
    const x2 = await host.evaluate(() => window.SCD.game.state.t.x);
    const btn2 = await toScreen(guest2, () => window.SCD.input.buttons().find((b) => b.id === 'l'));
    const cdp2 = await guest2.context().newCDPSession(guest2);
    await cdp2.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: btn2.x, y: btn2.y, id: 1 }] });
    await guest2.waitForTimeout(800);
    await cdp2.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await guest2.waitForTimeout(300);
    const x3 = await host.evaluate(() => window.SCD.game.state.t.x);
    report('Khách vào lại vẫn điều khiển được', x2 - x3 > 100, `x ${x2.toFixed(0)} → ${x3.toFixed(0)}`);
  } catch (e) {
    report('Online', false, e.message.split('\n')[0]);
  }
  for (const b of browsers) await b.close().catch(() => {});
  void server; // máy chủ ghép phòng tự dừng khi tiến trình kết thúc
}

report('Không có lỗi JavaScript', errors.length === 0, errors.join(' | '));
console.log(failed ? failed + ' FAILED' : 'ALL PASSED');
process.exit(failed ? 1 : 0);
