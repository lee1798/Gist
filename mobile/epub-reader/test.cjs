const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs');
(async () => {
  const b64 = fs.readFileSync(__dirname + '/test.epub').toString('base64');
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => { window.__msgs = []; window.ReactNativeWebView = { postMessage: (m) => window.__msgs.push(JSON.parse(m)) }; });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto('file://' + __dirname + '/reader.html');
  const send = (m) => page.evaluate((x) => window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(x) })), m);
  const msgs = () => page.evaluate(() => window.__msgs);
  const settings = { fontFamily: 'Lora, Georgia, serif', fontSize: 21, lineHeight: 1.7, margin: 28, align: 'left', color: '#2A1630', bg: '#F7F0F4', insetTop: 24, insetBottom: 24 };
  await page.waitForFunction(() => window.__msgs.some(m => m.type === 'ready'));
  await send({ type: 'load', data: b64, settings });
  await page.waitForFunction(() => window.__msgs.some(m => m.type === 'loaded' || m.type === 'error'), null, { timeout: 20000 });
  let m = await msgs();
  console.log('loaded msg:', JSON.stringify(m.find(x => x.type === 'loaded' || x.type === 'error')).slice(0, 300));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: __dirname + '/epub-1-pages.png' });
  // tap on a word in the iframe
  const pos = await page.evaluate(() => {
    const f = document.querySelector('iframe'); const d = f.contentDocument; const fr = f.getBoundingClientRect();
    const walker = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT);
    let n; while ((n = walker.nextNode())) { const i = n.textContent.indexOf('harbour'); if (i >= 0) { const r = d.createRange(); r.setStart(n, i); r.setEnd(n, i + 7); const q = r.getClientRects()[0]; if (q && q.left > 0 && q.left < 330 && q.top >= 0 && q.top < 800) return { x: fr.left + q.left + q.width / 2, y: fr.top + q.top + q.height / 2 }; } }
    return null;
  });
  console.log('word position', JSON.stringify(pos));
  if (pos) { await page.mouse.click(pos.x, pos.y); await page.waitForTimeout(600); }
  m = await msgs();
  console.log('word msg:', JSON.stringify(m.filter(x => x.type === 'word')));
  await page.screenshot({ path: __dirname + '/epub-2-word.png' });
  // next page by tapping right edge
  const before = (await msgs()).filter(x => x.type === 'relocated').length;
  await page.mouse.click(376, 400); await page.waitForTimeout(900);
  m = await msgs();
  console.log('relocated events before/after right tap:', before, m.filter(x => x.type === 'relocated').length, 'last:', JSON.stringify(m.filter(x => x.type === 'relocated').slice(-1)).slice(0, 200));
  console.log('tap msgs:', JSON.stringify(m.filter(x => x.type === 'tap')));
  await page.mouse.click(8, 400); await page.waitForTimeout(900);
  m = await msgs();
  console.log('after left-margin tap, relocated count:', m.filter(x => x.type === 'relocated').length, 'taps:', JSON.stringify(m.filter(x => x.type === 'tap').map(x => x.zone)));
  // settings: dark + justify + bigger
  await send({ type: 'settings', settings: { color: '#F5E9FA', bg: '#170D1C', align: 'justify', fontSize: 24, margin: 20, highlight: '#E8588A' } });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: __dirname + '/epub-3-dark-justify.png' });
  console.log('page errors:', errs.slice(0, 3), 'error msgs:', JSON.stringify((await msgs()).filter(x => x.type === 'error')));
  await browser.close();
})().catch(e => { console.error('FAILED', e.message.split('\n').slice(0, 5).join('\n')); process.exit(1); });
