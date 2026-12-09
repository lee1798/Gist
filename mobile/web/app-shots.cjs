const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const base = 'file://' + process.cwd() + '/web/dist/index.html';
const log = [];
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const newPage = async (scheme, hash = '') => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await ctx.newPage();
    page.setDefaultTimeout(4000);
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') page.errors.push('console: ' + m.text().slice(0, 140)); });
    await page.goto(base + hash);
    await page.waitForTimeout(1200);
    return page;
  };
  const shot = async (page, name) => { await page.waitForTimeout(450); await page.screenshot({ path: `web/app/${name}.png` }); log.push('shot ' + name); };
  const btn = (page, name) => (name && name.exact !== undefined ? page.getByRole('button', name) : page.getByRole('button', { name }));
  const click = async (page, loc) => { await loc.last().click(); await page.waitForTimeout(350); };
  const hold = async (page, loc, ms = 800) => { const b = await loc.last().boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up(); await page.waitForTimeout(400); };
  const step = async (name, fn) => { try { await fn(); log.push('ok   ' + name); } catch (e) { log.push('FAIL ' + name + ': ' + e.message.split('\n').slice(0, 4).join(' | ')); } require('fs').writeFileSync('web/app/log-' + (process.argv[2] || 'all') + '.txt', log.join('\n')); };

  const want = (n) => !process.argv[2] || process.argv[2] === n;
  let p;
  if (want('1')) {
  p = await newPage('light');
  await step('welcome', async () => { await shot(p, '01-welcome'); });
  await step('sign in errors', async () => { await click(p, btn(p, 'Sign in to sync')); await click(p, btn(p, 'Sign in')); await shot(p, '02-signin-errors'); });
  await step('forgot', async () => { await click(p, p.getByRole('link', { name: 'Forgot password?' })); await p.getByLabel('Email', { exact: true }).last().fill('you@example.com'); await click(p, btn(p, 'Send reset link')); await p.waitForTimeout(700); await shot(p, '03-forgot-sent'); });
  await step('create account', async () => { await click(p, p.getByRole('link', { name: 'Back to sign in' })); await click(p, p.getByRole('link', { name: 'Create account' })); await shot(p, '04-create-account'); });
  await step('sign up', async () => { await p.getByLabel('Email', { exact: true }).last().fill('lufna@example.com'); await p.getByLabel('Password', { exact: true }).last().fill('secret123'); await click(p, btn(p, 'Create account')); await p.waitForTimeout(900); await shot(p, '05-library-signed-in'); });

  // ---------- Library ----------
  await step('add sheet', async () => { await click(p, btn(p, 'Add book')); await shot(p, '06-add-book'); await click(p, btn(p, /Import from phone/)); await shot(p, '07-library-after-import'); });
  await step('book options', async () => { await hold(p, btn(p, /Letters from Galle/)); await shot(p, '08-book-options'); await click(p, btn(p, 'Book details')); await shot(p, '09-book-details'); await click(p, btn(p, 'Back')); await p.keyboard.press('Escape'); await p.waitForTimeout(400); });
  await step('library search', async () => { await click(p, btn(p, 'Search books')); await p.getByLabel('Search your library', { exact: true }).last().fill('har'); await shot(p, '10-library-search'); await click(p, btn(p, 'Cancel search')); });

  }
  if (want('2')) {
  p = await newPage('light');
  await click(p, btn(p, 'Continue without account')); await p.waitForTimeout(500);
  const showControls = async () => {
    if (await p.getByRole('button', { name: 'Settings' }).count()) return;
    const r = await p.evaluate(() => {
      const cands = [...document.querySelectorAll('div[dir=auto]')].filter((e) => e.children.length > 3);
      for (const el of cands) {
        const b = el.getBoundingClientRect();
        if (b.top < 100 || b.bottom > 760) continue;
        const x = b.right - 12, y = b.bottom - 8;
        if (document.elementFromPoint(x, y) === el) return { x, y };
      }
      return null;
    });
    if (!r) throw new Error('no blank spot found to tap');
    await p.mouse.click(r.x, r.y); await p.waitForTimeout(350);
  };
  await step('open reader', async () => { await click(p, btn(p, /Continue reading/)); await p.waitForTimeout(500); await shot(p, '11-reader-controls'); });
  await step('contents', async () => { await click(p, btn(p, 'Contents')); await shot(p, '12-contents'); await click(p, btn(p, /Chapter 4/)); await p.waitForTimeout(500); await shot(p, '13-reader-after-contents'); });
  await step('search in book', async () => { await click(p, btn(p, 'Search')); await p.getByLabel('Search in this book', { exact: true }).last().fill('regret'); await shot(p, '14-search-in-book'); await click(p, btn(p, /Result in/)); await p.waitForTimeout(500); });
  await step('bookmark', async () => { await showControls(); await click(p, btn(p, 'Add bookmark')); await p.waitForTimeout(300); await shot(p, '14b-bookmarked'); });
  await step('selection toolbar', async () => { await hold(p, p.getByText('regret.', { exact: true })); await shot(p, '15-selection-toolbar'); });
  await step('note sheet', async () => { await click(p, btn(p, { name: 'Note', exact: true })); await p.getByLabel('Note', { exact: true }).last().fill('Remember this word'); await shot(p, '16-note-sheet'); await click(p, btn(p, 'Save')); await p.waitForTimeout(400); await shot(p, '17-reader-highlighted'); });
  await step('translate sheet', async () => { await click(p, p.getByText('coast', { exact: true })); await p.waitForTimeout(1300); await shot(p, '18-translate'); await click(p, btn(p, 'Save to flashcards')); await p.waitForTimeout(300); await shot(p, '18b-saved'); await p.getByLabel('Close', { exact: true }).last().click({ position: { x: 195, y: 40 }, force: true }); await p.waitForTimeout(300); });
  await step('settings + font picker', async () => { await showControls(); await click(p, btn(p, 'Settings')); await shot(p, '19-reader-settings'); await click(p, btn(p, /^Font,/)); await click(p, p.getByRole('radio', { name: 'Merriweather' })); await shot(p, '20-font-picker'); await click(p, btn(p, 'Back')); });
  await step('notes', async () => { await showControls(); await click(p, btn(p, 'Notes')); await shot(p, '21-notes-bookmarks'); await click(p, p.getByRole('tab', { name: 'Highlights' })); await shot(p, '22-notes-highlights'); await click(p, p.getByRole('tab', { name: 'Words' })); await shot(p, '23-notes-words'); });
  }
  if (want('3')) {
  p = await newPage('light');
  await click(p, btn(p, 'Sign in to sync')); await p.getByLabel('Email', { exact: true }).last().fill('lufna@example.com'); await p.getByLabel('Password', { exact: true }).last().fill('secret123'); await click(p, btn(p, 'Sign in')); await p.waitForTimeout(900);
  await step('account', async () => { await click(p, p.getByRole('tab', { name: /Account/ })); await shot(p, '24-account-signed-in'); });
  await step('scan permission', async () => { await click(p, p.getByRole('tab', { name: /Scan/ })); await p.waitForTimeout(500); await shot(p, '25-camera-permission'); });
  await step('camera', async () => { await click(p, btn(p, 'Allow camera')); await shot(p, '26-camera'); });
  await step('scan result', async () => { await click(p, btn(p, 'Take photo')); await p.waitForTimeout(1200); await shot(p, '27-scan-result'); await click(p, p.getByText('harbour', { exact: true })); await p.waitForTimeout(1300); await shot(p, '28-scan-translate'); });
  await step('scan error', async () => { await p.evaluate(() => { window.__scanBlank = true; }); await click(p, btn(p, 'Retake')); await click(p, btn(p, 'Take photo')); await p.waitForTimeout(1200); await shot(p, '29-scan-error'); });
  log.push('errors (light run): ' + JSON.stringify(p.errors.slice(0, 4)));

  }
  if (want('4')) {
  p = await newPage('light', '#offline');
  await step('offline banner', async () => { await click(p, btn(p, 'Continue without account')); await p.waitForTimeout(500); await shot(p, '30-library-offline'); });
  await step('account guest', async () => { await click(p, p.getByRole('tab', { name: /Account/ })); await shot(p, '31-account-guest'); });
  p = await newPage('light', '#syncfailed');
  await step('sync failed', async () => { await click(p, btn(p, 'Continue without account')); await p.waitForTimeout(500); await shot(p, '32-library-sync-failed'); });

  // ---------- Dark ----------
  p = await newPage('dark');
  await step('dark flow', async () => {
    await click(p, btn(p, 'Continue without account')); await p.waitForTimeout(500); await shot(p, 'd1-library');
    await click(p, btn(p, /Continue reading/)); await p.waitForTimeout(400); await shot(p, 'd2-reader');
    await hold(p, p.getByText('regret.', { exact: true })); await shot(p, 'd3-toolbar');
    await click(p, btn(p, 'Note')); await shot(p, 'd4-note-sheet'); await click(p, btn(p, 'Cancel'));
    await click(p, p.getByText('harbour,', { exact: true })); await p.waitForTimeout(1300); await shot(p, 'd5-translate');
  });
  log.push('errors (dark run): ' + JSON.stringify(p.errors.slice(0, 4)));
  }
  await browser.close();
  console.log(log.join('\n'));
})().catch((e) => { console.log(log.join('\n')); console.error('FATAL', e.message.split('\n').slice(0, 5).join('\n')); process.exit(1); });
