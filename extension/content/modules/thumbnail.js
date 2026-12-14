// Small picture of an annotated element, for hover previews in View all and the copy preview.
//
// Tab capture would need the <all_urls> or activeTab permission, so instead the element is
// redrawn from the DOM: a copy with its computed styles inlined goes into an SVG
// <foreignObject>, which is drawn to a canvas and saved as a WebP data URL. The copy keeps
// only text, inline styles and image pixels (no scripts, links, attributes or typed form
// values), and an SVG drawn as an image can't run scripts or load anything, so a stored
// thumbnail is always a plain picture. Web fonts, pseudo-element icons and cross-origin images
// may not show.
//
// Pictures are stored by the background worker (one key per annotation, under a byte budget)
// and removed when their annotation is deleted. They never leave the browser.

var VibeThumb = (() => {
  const OUT_W = 560;          // canvas pixels (shown at half size, so sharp on retina)
  const OUT_H = 360;
  const MAX_NODES = 600;      // elements and text nodes; bigger elements are cut off, not frozen
  const MAX_TEXT = 20000;     // characters of text copied
  const MAX_SRC_H = 1600;     // tall elements are cropped to their top
  const SKIP = new Set(['script', 'style', 'link', 'meta', 'noscript', 'template', 'object', 'embed', 'head', 'title', 'base']);
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SAFE_SVG_ATTR = /^(d|points|x\d?|y\d?|cx|cy|r|rx|ry|width|height|viewBox|transform|fill-rule|clip-rule|fill-opacity|stroke-width|stroke-linecap|stroke-linejoin|stroke-dasharray|stroke-opacity|opacity|preserveAspectRatio|offset|stop-color|stop-opacity|gradientUnits|gradientTransform|text-anchor|dominant-baseline|font-size|font-weight)$/;

  // --- Rendering ---

  // Every url() in the value must be an inline image or a same-document #reference
  function safeValue(v) {
    const urls = v.match(/url\(([^)]*)\)/gi);
    if (!urls) return true;
    return urls.every(u => /^url\(\s*["']?(data:image\/(png|jpeg|webp|gif|svg\+xml)[;,]|#)/i.test(u));
  }

  function styleText(cs) {
    let s = '';
    for (let i = 0; i < cs.length; i++) {
      const name = cs[i];
      // Custom properties are already resolved into real ones; cursor, transitions and
      // animations don't matter in a still picture
      if (name.startsWith('--') || name === 'cursor' || name.startsWith('transition') || name.startsWith('animation')) continue;
      const v = cs.getPropertyValue(name);
      if (!v || !safeValue(v)) continue;
      s += `${name}:${v};`;
    }
    return s;
  }

  // Pixels of an <img> or <canvas>, downscaled to what the thumbnail can show
  function pixels(source, srcW, srcH, boxW) {
    try {
      if (!srcW || !srcH) return null;
      const scale = Math.min(1, (2 * Math.max(boxW, 1)) / srcW, (OUT_W * 2) / srcW, (OUT_H * 2) / srcH);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(srcW * scale));
      c.height = Math.max(1, Math.round(srcH * scale));
      c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
      return c.toDataURL('image/webp', 0.8); // throws for cross-origin pixels
    } catch {
      return null;
    }
  }

  function pseudo(el, which, budget) {
    const cs = getComputedStyle(el, which);
    const content = cs.getPropertyValue('content');
    if (!content || content === 'none' || content === 'normal') return null;
    budget.left--;
    const m = /^"(.*)"$/s.exec(content);
    const span = document.createElement('span');
    span.setAttribute('style', styleText(cs));
    if (m) span.textContent = m[1].replace(/\\"/g, '"').slice(0, 200);
    return span;
  }

  function copyChildren(node, out, budget) {
    for (const child of node.childNodes) {
      if (budget.left <= 0) break;
      const c = copyNode(child, budget);
      if (c) out.appendChild(c);
    }
  }

  function copyNode(node, budget) {
    if (budget.left <= 0) return null;
    if (node.nodeType === Node.TEXT_NODE) {
      if (budget.text <= 0) return null;
      budget.left--;
      const text = node.nodeValue.slice(0, budget.text);
      budget.text -= text.length;
      return document.createTextNode(text);
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const tag = node.localName;
    if (SKIP.has(tag) || node.id === 'vibeannotater-root') return null;
    budget.left--;

    const cs = getComputedStyle(node);
    if (cs.display === 'none') return null;
    const rect = node.getBoundingClientRect();

    if (node.namespaceURI === SVG_NS) {
      const out = document.createElementNS(SVG_NS, tag === 'use' || tag === 'image' || tag === 'foreignObject' ? 'g' : tag);
      for (const attr of node.attributes) {
        if (SAFE_SVG_ATTR.test(attr.name)) out.setAttribute(attr.name, attr.value);
      }
      if (tag === 'svg') {
        out.setAttribute('width', rect.width);
        out.setAttribute('height', rect.height);
      }
      const paint = (v) => (safeValue(v) ? v : 'none');
      out.setAttribute('style', `fill:${paint(cs.fill)};stroke:${paint(cs.stroke)};stroke-width:${cs.strokeWidth};color:${cs.color};opacity:${cs.opacity}`);
      copyChildren(node, out, budget);
      return out;
    }

    let out;
    let leaf = false;
    if (tag === 'img' || tag === 'canvas') {
      const src = tag === 'img'
        ? (node.complete ? pixels(node, node.naturalWidth, node.naturalHeight, rect.width) : null)
        : pixels(node, node.width, node.height, rect.width);
      out = document.createElement(src ? 'img' : 'div');
      if (src) out.setAttribute('src', src);
      leaf = true;
    } else if (tag === 'video' || tag === 'iframe' || tag === 'audio') {
      out = document.createElement('div');
      leaf = true;
    } else if (tag === 'input' || tag === 'textarea' || tag === 'select') {
      // Typed values (tokens, codes, personal details) are never copied: only the
      // placeholder, or the chosen option's label for a select
      out = document.createElement('div');
      const text = tag === 'select' ? (node.selectedOptions[0]?.textContent || '') : (node.placeholder || '');
      if (node.type !== 'checkbox' && node.type !== 'radio') out.textContent = text.slice(0, 200);
      leaf = true;
    } else {
      out = document.createElement(/^[a-z][a-z0-9]*$/.test(tag) ? tag : 'div');
    }

    let style = styleText(cs);
    if (tag === 'video' || tag === 'iframe' || tag === 'audio') style += 'background:#e5e7eb;';
    if (tag === 'img' || tag === 'canvas' || tag === 'video' || tag === 'iframe') style += `width:${rect.width}px;height:${rect.height}px;`;
    out.setAttribute('style', style);

    if (!leaf) {
      const before = pseudo(node, '::before', budget);
      if (before) out.appendChild(before);
      copyChildren(node, out, budget);
      const after = budget.left > 0 ? pseudo(node, '::after', budget) : null;
      if (after) out.appendChild(after);
    }
    return out;
  }

  // First non-transparent background behind the element, so the thumbnail isn't see-through
  function backdrop(el) {
    for (let n = el; n && n.nodeType === Node.ELEMENT_NODE; n = n.parentElement) {
      const bg = getComputedStyle(n).backgroundColor;
      if (bg && bg !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(bg)) return bg;
    }
    return '#ffffff';
  }

  async function render(el) {
    if (!el || !el.isConnected) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return null;
    const w = Math.ceil(rect.width);
    const h = Math.ceil(Math.min(rect.height, MAX_SRC_H, w * 2));

    const copy = copyNode(el, { left: MAX_NODES, text: MAX_TEXT });
    if (!copy) return null;
    copy.style.margin = '0';
    copy.style.position = 'relative';
    copy.style.inset = 'auto';
    copy.style.transform = 'none';

    const frame = document.createElement('div');
    frame.setAttribute('style', `width:${w}px;height:${h}px;overflow:hidden;background:${backdrop(el)};`);
    frame.appendChild(copy);
    const xhtml = new XMLSerializer().serializeToString(frame);
    const svg = `<svg xmlns="${SVG_NS}" width="${w}" height="${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">${xhtml}</foreignObject></svg>`;

    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();

    const scale = Math.min(OUT_W / w, OUT_H / h, 2);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);
    return { src: canvas.toDataURL('image/webp', 0.8), w: canvas.width, h: canvas.height };
  }

  async function capture(el) {
    try { return await render(el); } catch { return null; }
  }

  // --- Storage (read here, written by the background worker) ---

  const cache = new Map();     // id -> thumb | null
  const loading = new Map();   // id -> in-flight read

  function valid(t) {
    return t && typeof t.src === 'string' && t.src.startsWith('data:image/') ? t : null;
  }

  function get(id) {
    id = String(id);
    if (cache.has(id)) return Promise.resolve(cache.get(id));
    if (loading.has(id)) return loading.get(id);
    const key = `vibeThumb:${id}`;
    let read;
    try { read = chrome.storage.local.get([key]); } catch { read = Promise.reject(); } // orphaned context throws synchronously
    const p = read
      .then(r => valid(r[key]), () => null)
      .then(t => { cache.set(id, t); loading.delete(id); return t; });
    loading.set(id, p);
    return p;
  }

  // Captures an annotation's element as it looks right now and stores it.
  // expectUrl: skip if the page has moved on (SPA route change) since the capture was asked for.
  async function captureAnnotation(annotation, element, expectUrl = annotation.url) {
    if (window.location.href !== expectUrl) return null;
    const el = element && element.isConnected ? element : VibeElementContext.findElementBySelector(annotation);
    const thumb = await capture(el);
    if (!thumb || window.location.href !== expectUrl) return null;
    const id = String(annotation.id);
    if (await VibeAPI.saveThumbnail(id, thumb)) cache.set(id, { ...thumb, at: Date.now() });
    return thumb;
  }

  // Annotations on this page without a picture (e.g. made before thumbnails existed) get one
  // while the browser is idle, so they have a preview from other pages too
  let backfillTimer = null;
  let backfillRun = 0;
  function backfill(list) {
    clearTimeout(backfillTimer);
    const run = ++backfillRun;
    const url = window.location.href;
    backfillTimer = setTimeout(async () => {
      let index = {};
      try { index = (await chrome.storage.local.get(['vibeThumbIndex'])).vibeThumbIndex || {}; } catch { return; }
      const missing = (list || []).filter(a => a.url === url && !index[String(a.id)]).slice(0, 12);
      const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 50));
      for (const a of missing) {
        await new Promise(r => idle(r, { timeout: 1000 }));
        if (run !== backfillRun) return; // a newer render (or route) replaced this one
        await captureAnnotation(a, null, url);
      }
    }, 1500);
  }

  function init() {
    VibeEvents.on('annotations:render', backfill);
    // Fresh picture on save and after edits: the element then shows any previewed design changes
    VibeEvents.on('annotation:saved', ({ annotation, element }) => {
      setTimeout(() => captureAnnotation(annotation, element), 60);
    });
    VibeEvents.on('annotation:updated', ({ id }) => {
      setTimeout(() => {
        const found = VibeBadgeManager.getEntry(id);
        if (found) captureAnnotation(found.annotation, found.targetElement);
      }, 120);
    });
    chrome.storage.onChanged.addListener((changes, ns) => {
      if (ns !== 'local') return;
      for (const [key, change] of Object.entries(changes)) {
        if (key.startsWith('vibeThumb:')) cache.set(key.slice(10), valid(change.newValue) || null);
      }
    });
  }

  return { init, capture, captureAnnotation, get };
})();
