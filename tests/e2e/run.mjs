import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const EXT = process.argv[2] || path.join(ROOT, 'extension');
const SITE = path.join(path.dirname(new URL(import.meta.url).pathname), 'site');
const OUT = process.env.VA_SHOTS_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'va-shots-'));
fs.mkdirSync(OUT, { recursive: true });
const EXE = process.env.CHROME_PATH || chromium.executablePath();

console.log(`Screenshots: ${OUT}`);
const server = http.createServer((req, res) => {
  const f = path.join(SITE, req.url === '/' ? 'index.html' : req.url);
  if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end(fs.readFileSync(f));
}).listen(5179, '127.0.0.1');

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };

const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'va-prof-'));
const ctx = await chromium.launchPersistentContext(userDir, {
  executablePath: EXE,
  headless: false,
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--headless=new', '--window-size=1400,900'],
  viewport: { width: 1400, height: 900 }
});
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://127.0.0.1:5179' });
const page = await ctx.newPage();
page.on('pageerror', e => console.log('PAGEERROR', e.message));
page.on('console', m => { if (m.type() === 'error' || /\[Vibe/.test(m.text())) console.log('CONSOLE', m.type(), m.text()); });
await page.goto('http://127.0.0.1:5179/');
await page.waitForSelector('#vibeannotater-root', { state: 'attached', timeout: 10000 });
await page.waitForTimeout(800);

const shadow = (sel) => page.locator(`#vibeannotater-root ${sel}`);
const label = async () => (await shadow('.vibe-hl-name').textContent().catch(() => '')) || '';
const center = async (sel) => { const b = await page.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };
const startInspect = async () => { await shadow('.vibe-tb-annotate').click(); await page.waitForTimeout(150); };
const isInspecting = () => shadow('.vibe-toolbar.is-annotating').count();
const log = () => page.evaluate(() => window.log.slice());

check('host is in top layer', await page.evaluate(() => document.getElementById('vibeannotater-root').matches(':popover-open')));

const [sw] = ctx.serviceWorkers().length ? ctx.serviceWorkers() : [await ctx.waitForEvent('serviceworker')];
check('extension loads with its pinned ID', new URL(sw.url()).host === 'jgdoclppmejkdiliagfpoknpgjoggkma', new URL(sw.url()).host);
await page.evaluate(() => {
  const root = document.getElementById('vibeannotater-root').shadowRoot;
  root.querySelector('.vibe-tb-annotate').click();
  root.querySelector('.vibe-tb-annotate').dispatchEvent(new MouseEvent('click', { bubbles: true }));
});
await page.waitForTimeout(200);
check('page-script clicks cannot drive the toolbar', (await isInspecting()) === 0);

// 1. Precision: pointer-events:none label inside button
await startInspect();
check('inspection started', (await isInspecting()) === 1);
await page.evaluate(() => {
  for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  window.log.length = 0;
});
await page.waitForTimeout(100);
check('page-script Escape cannot exit annotate mode', (await isInspecting()) === 1);
let p = await center('#iconBtn .label');
await page.mouse.move(p.x, p.y);
await page.waitForTimeout(100);
check('refines into pointer-events:none child', (await label()).startsWith('span.label'), await label());
await page.keyboard.press('ArrowUp');
await page.waitForTimeout(150);
check('ArrowUp selects parent button', (await label()).startsWith('button#iconBtn'), await label());
await page.keyboard.press('ArrowDown');
await page.waitForTimeout(150);
check('ArrowDown returns to child under cursor', (await label()).startsWith('span.label'), await label());

// 1b. Stretched ::after link covering a table row
p = await center('#statusCell');
await page.mouse.move(p.x, p.y);
await page.waitForTimeout(100);
check('stretched link overlay resolves to the cell under the cursor', (await label()).startsWith('td#statusCell'), await label());
await page.keyboard.press('ArrowUp');
await page.waitForTimeout(150);
check('ArrowUp from cell selects the whole row', (await label()).startsWith('tr#assetRow'), await label());
check('hover label shows parent hint', await shadow('.vibe-hl-up').isVisible());
p = await center('#assetLink');
await page.mouse.move(p.x, p.y);
await page.waitForTimeout(100);
check('link itself is still pickable', (await label()).startsWith('a#assetLink'), await label());

// 2. Late max-z-index chat widget
p = await center('#chatMsg');
await page.mouse.move(p.x, p.y);
await page.waitForTimeout(100);
check('hover inside max z-index chat widget', (await label()).startsWith('div#chatMsg'), await label());
await page.screenshot({ path: path.join(OUT, '1-chat-hover.png') });

// 3. Single annotation save
await page.mouse.click(p.x, p.y);
await shadow('.vibe-popover .vibe-textarea').waitFor({ timeout: 3000 });
await page.keyboard.type('Make the chat greeting friendlier');
await page.evaluate(() => {
  const ev = { key: 'Enter', metaKey: true, ctrlKey: true, bubbles: true, composed: true };
  document.dispatchEvent(new KeyboardEvent('keydown', ev));
  const ta = document.getElementById('vibeannotater-root').shadowRoot.querySelector('.vibe-popover .vibe-textarea');
  ta.dispatchEvent(new KeyboardEvent('keydown', ev));
});
await page.waitForTimeout(200);
check('page-script ⌘↩ cannot save the annotation', (await shadow('.vibe-popover .vibe-textarea').count()) === 1);
await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter');
await page.waitForTimeout(400);
check('single annotation saved (badge rendered)', (await shadow('.vibe-badge:not(.vibe-badge--member)').count()) >= 1);

// 4. Iframe shield
p = await center('#xframe');
await page.mouse.move(p.x - 40, p.y - 20);
await page.waitForTimeout(150);
await page.mouse.move(p.x, p.y);
await page.waitForTimeout(150);
check('hover over cross-origin iframe highlights it', (await label()).startsWith('iframe#xframe'), await label());

// 5. Ctrl-click multi-select + Enter
await page.keyboard.press('Escape');
await page.waitForTimeout(100);
if (!(await isInspecting())) await startInspect();
const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
for (const id of ['#c4', '#c5', '#c6']) {
  p = await center(id);
  await page.keyboard.down(mod);
  await page.mouse.click(p.x, p.y);
  await page.keyboard.up(mod);
  await page.waitForTimeout(150);
}
check('ctrl/cmd-click selected 3 elements', (await shadow('.vibe-sel-box:not(.vibe-sel-box--preview)').count()) === 3);
check('selection action bar shows count', /3 elements selected/.test(await shadow('.vibe-sel-count').textContent().catch(() => '')));
await page.keyboard.press('Enter');
await shadow('.vibe-popover--group').waitFor({ timeout: 3000 });
check('group popover lists 3 chips', (await shadow('.vibe-group-chip').count()) === 3);
await page.keyboard.type('Equalise card padding');
await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter');
await page.waitForTimeout(500);
check('group annotation saved with member pins', (await shadow('.vibe-badge--member').count()) === 2);

// 6. Box select
if (!(await isInspecting())) await startInspect();
await page.keyboard.press('b');
const b1 = (await center('#c1')).b, b3 = (await center('#c3')).b;
await page.mouse.move(b1.x - 8, b1.y - 8);
await page.mouse.down();
await page.mouse.move((b1.x + b3.x) / 2, b1.y + 20, { steps: 5 });
await page.mouse.move(b3.x + b3.width + 8, b3.y + b3.height + 8, { steps: 5 });
await page.waitForTimeout(150);
await page.screenshot({ path: path.join(OUT, '2-box-drawing.png') });
await page.mouse.up();
await shadow('.vibe-popover--group').waitFor({ timeout: 3000 });
const chips = await shadow('.vibe-group-chip code').allTextContents();
check('box select picks exactly the 3 enclosed cards', chips.length === 3 && chips.every(c => /div#c[123]/.test(c)), chips.join(', '));
await page.waitForTimeout(450); await page.screenshot({ path: path.join(OUT, '3-box-popover.png') });
await shadow('.vibe-popover--group .vibe-cancel-btn').click();
await page.waitForTimeout(100);
await page.keyboard.press('Escape');
await page.keyboard.press('v');

// 7. Lasso select
await page.keyboard.press('l');
const c2 = (await center('#c2')).b, c5 = (await center('#c5')).b;
const pts = [[c2.x - 10, c2.y - 10], [c2.x + c2.width + 10, c2.y - 10], [c5.x + c5.width + 10, c5.y + c5.height + 10], [c5.x - 10, c5.y + c5.height + 10]];
await page.mouse.move(...pts[0]);
await page.mouse.down();
for (const pt of pts.slice(1).concat([pts[0]])) await page.mouse.move(...pt, { steps: 6 });
await page.mouse.up();
await shadow('.vibe-popover--group').waitFor({ timeout: 3000 }).catch(() => {});
const lchips = await shadow('.vibe-group-chip code').allTextContents();
check('lasso selects c2 + c5 only', lchips.length === 2 && lchips.some(c => c.includes('c2')) && lchips.some(c => c.includes('c5')), lchips.join(', '));
await shadow('.vibe-popover--group .vibe-cancel-btn').click().catch(() => {});
await page.waitForTimeout(100);
await page.keyboard.press('Escape');
await page.keyboard.press('v');
await page.keyboard.press('Escape');
await page.waitForTimeout(100);

// 8. Focus-trap + outside-click modal
if (await isInspecting()) await shadow('.vibe-tb-annotate').click();
await page.click('#openTrap');
await page.waitForTimeout(100);
await startInspect();
let l = await log();
check('opening VibeAnnotater does not close outside-click modal', (await page.isVisible('#trapModal')) && !l.includes('trap-closed-outside'), l.join(','));
p = await center('#trapText');
await page.mouse.move(p.x, p.y);
await page.waitForTimeout(80);
await page.mouse.click(p.x, p.y);
await shadow('.vibe-popover .vibe-textarea').waitFor({ timeout: 3000 });
await page.keyboard.type('Trap text tweak');
const typed = await shadow('.vibe-popover .vibe-textarea').inputValue();
l = await log();
check('can type in popover over a focus-trapped modal', typed === 'Trap text tweak' && !l.includes('focus-stolen'), `value="${typed}" log=${l.join(',')}`);
await page.keyboard.press('Escape');
await page.waitForTimeout(100);
l = await log();
check('Escape in our popover does not reach page hotkeys', !l.includes('page-escape') && (await page.isVisible('#trapModal')), l.join(','));
await page.waitForTimeout(450); await page.screenshot({ path: path.join(OUT, '4-trap.png') });
if (await isInspecting()) await shadow('.vibe-tb-annotate').click();
await page.evaluate(() => { document.getElementById('trapModal').style.display = 'none'; });

// 9. Native modal dialog (top layer + inert)
await page.click('#openDialog');
await page.waitForTimeout(700);
check('host moved inside open modal dialog', await page.evaluate(() => document.getElementById('vibeannotater-root').parentElement.id === 'dlg'));
check('host re-promoted above modal (still :popover-open)', await page.evaluate(() => document.getElementById('vibeannotater-root').matches(':popover-open')));
await startInspect();
check('toolbar clickable while native modal is open', (await isInspecting()) === 1);
p = await center('#dlgText');
await page.mouse.move(p.x, p.y);
await page.waitForTimeout(100);
check('hover inside native modal dialog', (await label()).startsWith('p#dlgText'), await label());
await page.mouse.click(p.x, p.y);
await shadow('.vibe-popover .vibe-textarea').waitFor({ timeout: 3000 });
await page.keyboard.type('Dialog copy');
const dv = await shadow('.vibe-popover .vibe-textarea').inputValue();
check('can type into popover above native modal', dv === 'Dialog copy', dv);
await page.waitForTimeout(450); await page.screenshot({ path: path.join(OUT, '5-dialog.png') });
await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter');
await page.waitForTimeout(300);
check('dialog stayed open while annotating', await page.evaluate(() => document.getElementById('dlg').open));
await page.evaluate(() => document.getElementById('dlg').close());
await page.waitForTimeout(700);
check('host returns to <html> after dialog closes', await page.evaluate(() => document.getElementById('vibeannotater-root').parentElement === document.documentElement));

// 10. Copy prompt
if (await isInspecting()) await shadow('.vibe-tb-annotate').click();
await shadow('.vibe-tb-copy').click();
await page.waitForTimeout(300);
const clip = await page.evaluate(() => navigator.clipboard.readText());
fs.writeFileSync(path.join(OUT, 'prompt.md'), clip);
check('copied prompt has instructions + group targets', /UI change requests/.test(clip) && /applies to 3 elements/.test(clip) && /Targets:/.test(clip), clip.split('\n')[0]);

await page.screenshot({ path: path.join(OUT, '6-final.png') });

// 11. Annotations from every page: View all + Copy all across pages
await page.goto('http://127.0.0.1:5179/page2.html');
await page.waitForSelector('#vibeannotater-root', { state: 'attached', timeout: 10000 });
await page.waitForTimeout(1200);
const pill = Number(await shadow('.vibe-tb-viewall .vibe-toolbar-count').textContent().catch(() => '0'));
check('View all count includes annotations from other pages', pill >= 3, String(pill));
await shadow('.vibe-tb-viewall').click();
await shadow('.vibe-viewall .vibe-va-group').first().waitFor({ timeout: 3000 });
const routes = await shadow('.vibe-viewall .vibe-va-path').allTextContents();
check('View all lists the first page while on page 2', routes.includes('/'), routes.join(', '));
await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, '7-viewall.png') });
await shadow('.vibe-tb-viewall').click();

await startInspect();
p = await center('#p2panel');
await page.mouse.click(p.x, p.y);
await shadow('.vibe-popover .vibe-textarea').waitFor({ timeout: 3000 });
await page.keyboard.type('Make the pricing panel wider');
await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter');
await page.waitForTimeout(500);
if (await isInspecting()) await shadow('.vibe-tb-annotate').click();
await page.waitForTimeout(300);
await shadow('.vibe-tb-copy').click();
await page.waitForTimeout(300);
const clipAll = await page.evaluate(() => navigator.clipboard.readText());
fs.writeFileSync(path.join(OUT, 'prompt-all-pages.md'), clipAll);
check('Copy all includes every page', /across 2 pages/.test(clipAll) && /## Page: \/page2\.html/.test(clipAll) && /## Page: \/\n/.test(clipAll) && /Make the chat greeting friendlier/.test(clipAll) && /Make the pricing panel wider/.test(clipAll), clipAll.split('\n').slice(0, 2).join(' | '));

// Copy shows what went in: a preview card listing each element, and this page's pins pulse
const promptCount = (clipAll.match(/^### \d+\./gm) || []).length;
const previewRows = await shadow('.vibe-copied .vibe-cp-row').count();
const previewEls = await shadow('.vibe-copied .vibe-cp-el code').allTextContents();
check('copy preview lists every copied element', previewRows === promptCount && previewEls.includes('div#p2panel'), `${previewRows} rows / ${promptCount} requests: ${previewEls.join(', ')}`);
check('copied pins on this page pulse', (await shadow('.vibe-badge.targeted').count()) >= 1);
check('copied elements get a box drawn in our layer', (await shadow('.vibe-flash-box').count()) >= 1);
await page.screenshot({ path: path.join(OUT, '7b-copied-preview.png') });

// Hovering a copied row peeks at it: a thumbnail (captured live here, stored for other pages) + details
const peekSrc = () => shadow('.vibe-peek .vibe-peek-shot img').getAttribute('src', { timeout: 4000 }).catch(() => '');
await shadow('.vibe-copied .vibe-cp-row').filter({ hasText: 'div#p2panel' }).hover();
const herePeek = await peekSrc();
const peekDecoded = await page.waitForFunction(() => {
  const img = document.getElementById('vibeannotater-root').shadowRoot.querySelector('.vibe-peek img');
  return !!img && img.complete && img.naturalWidth > 0;
}, null, { timeout: 4000 }).then(() => true, () => false);
check('the thumbnail decodes to a real image', peekDecoded);
await page.screenshot({ path: path.join(OUT, '7c-peek-this-page.png') });
check('hovering a copied row on this page shows its thumbnail', herePeek.startsWith('data:image/webp'), herePeek.slice(0, 30));
await shadow('.vibe-copied .vibe-cp-row').filter({ hasText: 'div#chatMsg' }).hover();
await page.waitForFunction(() => /chatMsg/.test(document.getElementById('vibeannotater-root').shadowRoot.querySelector('.vibe-peek')?.textContent || ''), null, { timeout: 4000 }).catch(() => {});
const otherPeek = await peekSrc();
await page.screenshot({ path: path.join(OUT, '7d-peek-other-page.png') });
check('hovering a row from another page shows its stored thumbnail', otherPeek.startsWith('data:image/webp') && otherPeek !== herePeek, otherPeek.slice(0, 30));

await shadow('.vibe-tb-viewall').click();
check('opening View all closes the copy preview', (await shadow('.vibe-copied').count()) === 0);
await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, '8-viewall-2-pages.png') });
await shadow('.vibe-viewall .vibe-va-group.current .vibe-va-copy-page').click();
await page.waitForTimeout(100);
check('copy-page button shows its checkmark', (await shadow('.vibe-viewall .vibe-va-group.current .vibe-va-copy-page.is-done').count()) === 1);
check('copying in View all lights up the copied cards', (await shadow('.vibe-viewall .vibe-va-group.current .vibe-va-card.just-copied').count()) >= 1 && (await shadow('.vibe-viewall .vibe-va-group:not(.current) .vibe-va-card.just-copied').count()) === 0);
await shadow('.vibe-viewall .vibe-va-group:not(.current) .vibe-va-card').first().click();
await page.waitForURL('http://127.0.0.1:5179/', { timeout: 5000 }).catch(() => {});
check('clicking a card from another page opens that page', page.url() === 'http://127.0.0.1:5179/', page.url());
await page.waitForSelector('#vibeannotater-root', { state: 'attached', timeout: 10000 });
const pointed = await shadow('.vibe-badge.targeted').first().waitFor({ timeout: 6000 }).then(() => true, () => false);
check('the opened page points at the chosen pin', pointed);

// 12. View all ignores page-script clicks
await page.waitForTimeout(500);
await shadow('.vibe-tb-viewall').click();
await shadow('.vibe-viewall').waitFor({ timeout: 3000 });
await page.waitForTimeout(50);
await page.evaluate(() => { document.body.click(); document.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
await page.waitForTimeout(150);
check('page-script clicks cannot close View all', (await shadow('.vibe-viewall').count()) === 1);

// 13. Deleting one card on this page removes its pin right away
const pins = () => shadow('.vibe-badge:not(.vibe-badge--member)').count();
const pinsBefore = await pins();
await shadow('.vibe-viewall .vibe-va-group.current .vibe-va-card .vibe-va-del').first().click();
await page.waitForTimeout(400);
const pinsAfter = await pins();
check('deleting one card in View all removes its pin', pinsBefore > 1 && pinsAfter === pinsBefore - 1, `${pinsBefore} -> ${pinsAfter}`);
await shadow('.vibe-tb-viewall').click();

// 14. Toolbar Delete clears only this page
await shadow('.vibe-tb-delete').click();
await shadow('.vibe-confirm-yes').click({ timeout: 3000 }).catch(() => {});
await page.waitForTimeout(500);
const left = Number(await shadow('.vibe-tb-viewall .vibe-toolbar-count').textContent().catch(() => '0'));
check('toolbar Delete keeps other pages\' annotations', (await pins()) === 0 && left === 1, `pins=${await pins()} site=${left}`);

// 15. Hash routes: opening a card whose page differs only by #hash still points at its pin
await page.goto('http://127.0.0.1:5179/page2.html#details');
await page.waitForSelector('#vibeannotater-root', { state: 'attached', timeout: 10000 });
await page.waitForTimeout(1000);
await startInspect();
p = await center('#p2title');
await page.mouse.click(p.x, p.y);
await shadow('.vibe-popover .vibe-textarea').waitFor({ timeout: 3000 });
await page.keyboard.type('Rename the heading');
await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter');
await page.waitForTimeout(500);
if (await isInspecting()) await shadow('.vibe-tb-annotate').click();
await page.goto('http://127.0.0.1:5179/page2.html');
await page.waitForSelector('#vibeannotater-root', { state: 'attached', timeout: 10000 });
await page.waitForTimeout(1000);
await shadow('.vibe-tb-viewall').click();
await shadow('.vibe-viewall .vibe-va-group:not(.current) .vibe-va-card').first().click();
const hashPointed = await shadow('.vibe-badge.targeted').first().waitFor({ timeout: 6000 }).then(() => true, () => false);
check('hash-only navigation from View all points at the pin', page.url().endsWith('#details') && hashPointed, page.url());

// 16. Page scripts can't drive View all, even through controls they detach from our shadow root
const storedCount = () => sw.evaluate(async () => (await chrome.storage.local.get(['annotations'])).annotations.length);
await page.waitForTimeout(800);
await shadow('.vibe-tb-viewall').click();
await shadow('.vibe-viewall .vibe-va-card').first().waitFor({ timeout: 3000 });
const before = await storedCount();
await page.evaluate(() => {
  const root = document.getElementById('vibeannotater-root').shadowRoot;
  const card = root.querySelector('.vibe-viewall .vibe-va-card');
  card.dispatchEvent(new MouseEvent('mouseenter'));
  card.querySelector('.vibe-va-open').dispatchEvent(new FocusEvent('focus'));
});
await page.waitForTimeout(600);
check('synthetic hover/focus opens no preview', (await shadow('.vibe-peek').count()) === 0);
await page.evaluate(() => {
  const root = document.getElementById('vibeannotater-root').shadowRoot;
  const card = root.querySelector('.vibe-viewall .vibe-va-card');
  const del = card.querySelector('.vibe-va-del');
  del.remove();
  del.click();
  const all = root.querySelector('.vibe-va-delete-all');
  all.remove();
  all.click();
});
await page.waitForTimeout(700);
check('detached controls clicked by page script delete nothing', (await storedCount()) === before && (await shadow('.vibe-confirm-backdrop').count()) === 0, `${before} -> ${await storedCount()}`);

// 17. Delete all on the site (other page's annotation first in the list): pins go and stay gone,
// one storage write, and the pictures are removed with them
await shadow('.vibe-tb-viewall').click();
await shadow('.vibe-tb-viewall').click();
await shadow('.vibe-viewall .vibe-va-delete-all').click();
await shadow('.vibe-confirm-yes').click({ timeout: 3000 }).catch(() => {});
await page.waitForTimeout(250);
const pinsSoon = await pins();
await page.waitForTimeout(900);
const leftKeys = await sw.evaluate(async () => {
  const all = await chrome.storage.local.get(null);
  const origin = 'http://127.0.0.1:5179';
  return {
    annotations: (all.annotations || []).filter(a => a.url.startsWith(origin)).length,
    thumbs: Object.keys(all).filter(k => k.startsWith('vibeThumb:')).length + Object.keys(all.vibeThumbIndex || {}).length
  };
});
check('Delete all on the site clears pins for good', pinsSoon === 0 && (await pins()) === 0 && leftKeys.annotations === 0, `pins ${pinsSoon}/${await pins()} stored ${leftKeys.annotations}`);
check('deleted annotations take their thumbnails with them', leftKeys.thumbs === 0, String(leftKeys.thumbs));

// 18. The extension is reloaded (e.g. Load unpacked again) while this page stays open: the old
// content script is orphaned. Saving must not throw or lose the comment; it asks for a reload.
await sw.evaluate(() => { setTimeout(() => chrome.runtime.reload(), 50); }).catch(() => {});
await page.waitForTimeout(1500);
await startInspect();
p = await center('#p2panel');
await page.mouse.click(p.x, p.y);
await shadow('.vibe-popover .vibe-textarea').waitFor({ timeout: 3000 });
await page.keyboard.type('Unsaved after reload');
await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter');
await page.waitForTimeout(600);
const kept = await shadow('.vibe-popover .vibe-textarea').inputValue().catch(() => '');
const notice = await shadow('.vibe-reload-notice').count();
await page.screenshot({ path: path.join(OUT, '9-reload-notice.png') });
check('after an extension reload, saving keeps the comment and asks for a page reload', notice === 1 && kept === 'Unsaved after reload', `notice=${notice} kept="${kept}"`);
await ctx.close();
server.close();
const failed = results.filter(r => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
