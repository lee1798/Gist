// Records a guided walkthrough of the app (browser preview) as a series of frames plus a captions list.
// Usage: node web/demo-video.cjs <A|B|C>      then: python3 web/assemble-video.py web/video/partA
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs');

const part = process.argv[2];
const OUT = `web/video/part${part}`;
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const base = 'file://' + process.cwd() + '/web/dist/index.html';

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'light' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // ---- frame capture (screencast): only changed frames are delivered, each with a timestamp
  const client = await ctx.newCDPSession(page);
  const frames = [];
  let n = 0;
  client.on('Page.screencastFrame', (f) => {
    const file = `${OUT}/f${String(n++).padStart(6, '0')}.jpg`;
    fs.writeFileSync(file, Buffer.from(f.data, 'base64'));
    frames.push({ file, t: f.metadata.timestamp });
    client.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await client.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });

  const captions = [];
  const cap = (text) => captions.push({ t: Date.now() / 1000, text });
  const pause = (ms) => page.waitForTimeout(ms);
  const btn = (name) => (name && name.exact !== undefined ? page.getByRole('button', name) : page.getByRole('button', { name }));

  const ripple = (x, y) =>
    page.evaluate(([x, y]) => {
      const d = document.createElement('div');
      d.style.cssText = `position:fixed;left:${x - 22}px;top:${y - 22}px;width:44px;height:44px;border-radius:50%;border:3px solid #E8588A;background:rgba(232,88,138,.25);z-index:2147483647;pointer-events:none`;
      document.body.appendChild(d);
      d.animate([{ transform: 'scale(.4)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => d.remove();
    }, [x, y]);

  const tap = async (loc) => {
    const l = loc.last();
    const b = await l.boundingBox();
    if (b) await ripple(b.x + b.width / 2, b.y + b.height / 2);
    await pause(260);
    await l.click();
    await pause(450);
  };
  const hold = async (loc, ms = 800) => {
    const b = await loc.last().boundingBox();
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    await ripple(x, y);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await pause(ms);
    await page.mouse.up();
    await pause(500);
  };
  const type = async (label, text) => {
    const f = page.getByLabel(label, { exact: true }).last();
    await f.click();
    await f.pressSequentially(text, { delay: 70 });
    await pause(300);
  };
  const showControls = async () => {
    if (await page.getByRole('button', { name: 'Settings' }).count()) return;
    const r = await page.evaluate(() => {
      for (const el of [...document.querySelectorAll('div[dir=auto]')].filter((e) => e.children.length > 3)) {
        const b = el.getBoundingClientRect();
        if (b.top < 100 || b.bottom > 760) continue;
        const x = b.right - 12, y = b.bottom - 8;
        if (document.elementFromPoint(x, y) === el) return { x, y };
      }
      return null;
    });
    if (r) { await page.mouse.click(r.x, r.y); await pause(400); }
  };
  const closeOverlay = () => page.getByLabel('Close', { exact: true }).last().click({ position: { x: 195, y: 40 }, force: true });
  const goToLibraryAsGuest = async () => {
    await page.goto(base);
    await pause(1200);
    await page.getByRole('button', { name: 'Continue without account' }).last().click();
    await pause(700);
  };

  try {
    if (part === 'A') {
      await page.goto(base); await pause(1000);
      cap('Welcome to Gist. Signing in is optional.'); await pause(2200);
      cap('Sign in checks your email and password'); await tap(btn('Sign in to sync')); await tap(btn('Sign in')); await pause(1800);
      cap('Create an account to back up your words'); await tap(page.getByRole('link', { name: 'Create account' })); await pause(600);
      await type('Email', 'lufna@example.com'); await type('Password', 'secret123'); await tap(btn('Create account')); await pause(1200);
      cap('Library: continue reading and your books'); await pause(2400);
      cap('Add a book'); await tap(btn('Add book')); await pause(1600);
      cap('Import from your phone'); await tap(btn(/Import from phone/)); await pause(1800);
      cap('Press and hold a book for more options'); await hold(btn(/Letters from Galle/)); await pause(1800);
      await page.keyboard.press('Escape'); await pause(500);
      cap('Search your books, saved words and notes'); await tap(btn('Search books')); await type('Search your library', 'har'); await pause(2400);
      await tap(btn('Cancel search')); cap('End of part 1'); await pause(900);
    }

    if (part === 'B') {
      await goToLibraryAsGuest();
      cap('Open a book'); await tap(btn(/Continue reading/)); await pause(2000);
      cap('Settings: theme, font, size and brightness'); await tap(btn('Settings')); await pause(1500);
      await tap(page.getByRole('radio', { name: 'Sepia theme' })); await pause(1000);
      cap('Text alignment: Justify leaves gaps between words'); await tap(page.getByRole('radio', { name: 'Justify' })); await pause(1800);
      cap('Left alignment keeps the spacing even'); await tap(page.getByRole('radio', { name: 'Left' })); await pause(1500);
      cap('Choose a reading font'); await tap(btn(/^Font,/)); await pause(1200); await tap(page.getByRole('radio', { name: 'Merriweather' })); await pause(1500); await tap(btn('Back')); await pause(900);
      cap('Tap any word to see its Tamil meaning'); await tap(page.getByText('coast', { exact: true })); await pause(2600);
      cap('Save it to your flashcards'); await tap(btn('Save to flashcards')); await pause(1600);
      await closeOverlay(); await pause(600);
      cap('Press and hold a word for more options'); await hold(page.getByText('regret.', { exact: true })); await pause(2000);
      cap('Add a note to a highlight'); await tap(btn({ name: 'Note', exact: true })); await pause(600);
      await type('Note', 'A word to remember'); await pause(500); await tap(btn('Save')); await pause(1800);
      cap('Contents'); await showControls(); await tap(btn('Contents')); await pause(1600); await tap(btn(/Chapter 4/)); await pause(1800);
      cap('Search inside the book'); await tap(btn('Search')); await type('Search in this book', 'regret'); await pause(1800); await tap(btn(/Result in/)); await pause(1400);
      cap('Your bookmarks, highlights and words'); await showControls(); await tap(btn('Notes')); await pause(1400);
      await tap(page.getByRole('tab', { name: 'Highlights' })); await pause(2000);
      await tap(page.getByRole('tab', { name: 'Words' })); await pause(2000);
      cap('End of part 2'); await pause(700);
    }

    if (part === 'C') {
      await goToLibraryAsGuest();
      cap('Flashcards: the words due today'); await tap(page.getByRole('tab', { name: /Cards/ })); await pause(2400);
      cap('Review: tap to see the answer'); await tap(btn('Start review')); await pause(1200); await tap(btn('Show answer')); await pause(1800);
      cap('Rate how well you remembered it'); await tap(btn(/^Good/)); await pause(500);
      for (let i = 0; i < 4; i++) {
        if (await page.getByText('All done for today').count()) break;
        await tap(btn('Show answer')); await pause(900); await tap(btn(i % 2 ? /^Easy/ : /^Hard/)); await pause(400);
      }
      cap('All done for today'); await pause(2400); await tap(btn('Back to cards')); await pause(900);
      cap('Scan a printed page'); await tap(page.getByRole('tab', { name: /Scan/ })); await pause(1800);
      await tap(btn('Allow camera')); await pause(1500);
      cap('Take a photo, then tap a word'); await tap(btn('Take photo')); await pause(2200);
      await tap(page.getByText('harbour', { exact: true })); await pause(2600);
      await page.getByLabel('Close', { exact: true }).last().click({ position: { x: 195, y: 40 }, force: true }).catch(() => {}); await pause(600);
      await tap(btn('Retake')); await pause(900); await tap(btn('Close')); await pause(900);
      cap('Account and appearance'); await tap(page.getByRole('tab', { name: /Account/ })); await pause(2000);
      await tap(btn(/^Appearance/)); await pause(900);
      cap('Dark mode'); await tap(btn(/^Appearance/)); await pause(2200);
      await tap(page.getByRole('tab', { name: /Library/ })); await pause(1800);
      await tap(btn(/Continue reading/)); await pause(2400);
      cap('End'); await pause(900);
    }
  } catch (e) {
    console.log('STOPPED EARLY:', e.message.split('\n')[0]);
  }

  await pause(500);
  await client.send('Page.stopScreencast').catch(() => {});
  const end = Date.now() / 1000;
  fs.writeFileSync(`${OUT}/frames.json`, JSON.stringify({ frames, captions, end }));
  console.log(`part ${part}: ${frames.length} frames, ${captions.length} captions, ${(end - frames[0].t).toFixed(1)} s, page errors: ${JSON.stringify(errors.slice(0, 3))}`);
  await browser.close();
})();
