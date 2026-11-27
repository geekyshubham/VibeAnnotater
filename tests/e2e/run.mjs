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
await ctx.close();
server.close();
const failed = results.filter(r => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
