// Precision element picking: hit testing that ignores our UI, pierces open shadow roots,
// refines into pointer-events:none children, keyboard DOM traversal, occlusion checks,
// and box/lasso region resolution.

var VibePicker = (() => {
  const SKIP_TAGS = new Set([
    'HTML', 'HEAD', 'BODY', 'SCRIPT', 'STYLE', 'LINK', 'META', 'TITLE', 'TEMPLATE',
    'NOSCRIPT', 'BASE', 'SOURCE', 'TRACK', 'PARAM', 'COL', 'COLGROUP', 'BR', 'WBR'
  ]);
  const FRAME_TAGS = new Set(['IFRAME', 'FRAME', 'EMBED', 'OBJECT']);

  function host() {
    return VibeShadowHost.getHost();
  }

  function isOurs(el) {
    const h = host();
    if (!el || !(el instanceof Node)) return false;
    return !!h && (el === h || h.contains(el) || (el.getRootNode && el.getRootNode().host === h));
  }

  function hasBox(el) {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function isSelectable(el) {
    return !!el && el.nodeType === Node.ELEMENT_NODE && el.isConnected &&
      !SKIP_TAGS.has(el.tagName) && !isOurs(el);
  }

  function isInsideSvg(el) {
    return el instanceof SVGElement && el.tagName.toLowerCase() !== 'svg';
  }

  function isFrame(el) {
    return !!el && FRAME_TAGS.has(el.tagName);
  }

  // --- Tree helpers (cross shadow boundaries, flatten display:contents) ---

  function parentOf(el) {
    let p = VibeShadowDOMUtils.getParentElement(el);
    while (p && !hasBox(p) && !SKIP_TAGS.has(p.tagName)) {
      p = VibeShadowDOMUtils.getParentElement(p);
    }
    return p && isSelectable(p) ? p : null;
  }

  function childrenOf(el) {
    const raw = [];
    if (el.shadowRoot) raw.push(...el.shadowRoot.children);
    raw.push(...el.children);
    const out = [];
    for (const c of raw) {
      if (!isSelectable(c)) continue;
      if (!hasBox(c)) {
        let display = '';
        try { display = getComputedStyle(c).display; } catch { /* detached */ }
        if (display === 'contents') out.push(...childrenOf(c));
        continue;
      }
      out.push(c);
    }
    return out;
  }

  function siblingOf(el, dir) {
    const parent = VibeShadowDOMUtils.getParentElement(el);
    if (!parent) return null;
    const sibs = childrenOf(parent);
    const i = sibs.indexOf(el);
    if (i === -1) return null;
    return sibs[i + dir] || null;
  }

  function contains(ancestor, el) {
    let cur = el;
    while (cur) {
      if (cur === ancestor) return true;
      cur = VibeShadowDOMUtils.getParentElement(cur);
    }
    return false;
  }

  // --- Hit testing ---

  // Ordered top→bottom, excluding our own UI and piercing open shadow roots
  function stackAt(x, y) {
    const out = [];
    const seen = new Set();
    let list = [];
    try { list = document.elementsFromPoint(x, y); } catch { return out; }
    for (const el of list) {
      if (!isSelectable(el)) continue;
      if (el.shadowRoot) {
        let inner = [];
        try { inner = el.shadowRoot.elementsFromPoint(x, y); } catch { /* ignore */ }
        for (const i of inner) {
          if (i !== el && isSelectable(i) && !seen.has(i) && contains(el, i)) { seen.add(i); out.push(i); }
        }
      }
      if (!seen.has(el)) { seen.add(el); out.push(el); }
    }
    return out;
  }

  function topElementAt(x, y) {
    let list = [];
    try { list = document.elementsFromPoint(x, y); } catch { return null; }
    let el = list.find(e => !isOurs(e)) || null;
    let depth = 0;
    while (el && el.shadowRoot && depth < 12) {
      let next = null;
      try { next = el.shadowRoot.elementFromPoint(x, y); } catch { /* ignore */ }
      if (!next || next === el || isOurs(next)) break;
      el = next;
      depth++;
    }
    return el && isSelectable(el) ? geometricHit(el, x, y) : null;
  }

  function pointIn(r, x, y) {
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  function boxContains(el, x, y) {
    const rects = el.getClientRects();
    for (const r of rects) if (pointIn(r, x, y)) return true;
    return !rects.length && pointIn(el.getBoundingClientRect(), x, y);
  }

  // A hit outside the element's own box comes from a stretched ::before/::after or overflow; use the real container
  function geometricHit(el, x, y) {
    let cur = el;
    while (cur && !boxContains(cur, x, y)) {
      const p = VibeShadowDOMUtils.getParentElement(cur);
      if (!p || !isSelectable(p)) return el;
      cur = p;
    }
    return cur || el;
  }

  function isVisibleStyle(el) {
    try {
      const s = getComputedStyle(el);
      return s.visibility !== 'hidden' && s.display !== 'none';
    } catch { return false; }
  }

  // Descend into children that geometrically contain the point but were skipped by
  // hit testing (pointer-events:none icons, labels, overlays). Stops at <svg>.
  function refine(el, x, y) {
    let cur = el;
    for (let i = 0; i < 16 && cur; i++) {
      if (cur.tagName.toLowerCase() === 'svg' || isInsideSvg(cur) || isFrame(cur)) break;
      const kids = childrenOf(cur);
      let next = null;
      for (let k = kids.length - 1; k >= 0; k--) {
        const c = kids[k];
        if (pointIn(c.getBoundingClientRect(), x, y) && isVisibleStyle(c)) { next = c; break; }
      }
      if (!next) break;
      cur = next;
    }
    return cur;
  }

  function resolveAt(x, y) {
    const top = topElementAt(x, y);
    if (!top) return null;
    return refine(top, x, y);
  }

  // Element is visible at (x,y) unless an unrelated element is painted on top of it
  function visibleAt(el, x, y) {
    const top = topElementAt(x, y);
    if (!top) return false;
    return top === el || contains(el, top) || contains(top, el);
  }

  function isUnoccluded(el, r) {
    r = r || el.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const pts = [
      [r.left + r.width / 2, r.top + r.height / 2],
      [r.left + r.width * 0.2, r.top + r.height * 0.2],
      [r.right - r.width * 0.2, r.top + r.height * 0.2],
      [r.left + r.width * 0.2, r.bottom - r.height * 0.2],
      [r.right - r.width * 0.2, r.bottom - r.height * 0.2]
    ].filter(([x, y]) => x >= 0 && y >= 0 && x < vw && y < vh);
    if (!pts.length) return false;
    return pts.some(([x, y]) => visibleAt(el, x, y));
  }

  // --- Region selection ---

  function collectCandidates() {
    const out = [];
    const walk = (root) => {
      let all;
      try { all = root.querySelectorAll('*'); } catch { return; }
      for (const el of all) {
        if (el.shadowRoot) walk(el.shadowRoot);
        if (!isSelectable(el) || isInsideSvg(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        if (r.bottom < 0 || r.right < 0 || r.top > window.innerHeight || r.left > window.innerWidth) continue;
        out.push({ el, r });
      }
    };
    if (document.body) walk(document.body);
    return out;
  }

  function pointInPolygon(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if (((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }

  function corners(r) {
    return [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]];
  }

  function shapeTest(shape, touch) {
    const TOL = 2;
    if (shape.type === 'box') {
      const b = shape.rect;
      if (touch) {
        return r => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
      }
      return r => r.left >= b.left - TOL && r.right <= b.right + TOL && r.top >= b.top - TOL && r.bottom <= b.bottom + TOL;
    }
    const poly = shape.points;
    if (touch) {
      return r => corners(r).some(([x, y]) => pointInPolygon(x, y, poly)) ||
        pointInPolygon(r.left + r.width / 2, r.top + r.height / 2, poly) ||
        poly.some(([x, y]) => pointIn(r, x, y));
    }
    return r => corners(r).every(([x, y]) => pointInPolygon(x, y, poly));
  }

  // enclose mode → outermost fully-enclosed elements; touch mode → innermost touched elements
  function selectRegion(shape, { touch = false, candidates = null, checkOcclusion = true, limit = 60 } = {}) {
    const test = shapeTest(shape, touch);
    let hits = (candidates || collectCandidates()).filter(c => test(c.r));
    if (checkOcclusion) hits = hits.filter(c => isUnoccluded(c.el, c.r));

    const set = new Set(hits.map(h => h.el));
    let kept;
    if (touch) {
      const hasHitDescendant = new Set();
      for (const el of set) {
        let p = VibeShadowDOMUtils.getParentElement(el);
        while (p) {
          if (set.has(p)) hasHitDescendant.add(p);
          p = VibeShadowDOMUtils.getParentElement(p);
        }
      }
      kept = hits.filter(h => !hasHitDescendant.has(h.el));
    } else {
      kept = hits.filter(h => {
        let p = VibeShadowDOMUtils.getParentElement(h.el);
        while (p) {
          if (set.has(p)) return false;
          p = VibeShadowDOMUtils.getParentElement(p);
        }
        return true;
      });
    }

    kept.sort((a, b) => (Math.abs(a.r.top - b.r.top) > 4 ? a.r.top - b.r.top : a.r.left - b.r.left));
    const truncated = kept.length > limit;
    return { elements: kept.slice(0, limit).map(k => k.el), truncated, total: kept.length };
  }

  // Elements that look like the given one (same tag + same class list)
  function similarTo(el, { documentWide = false } = {}) {
    const sig = (e) => e.tagName + '|' + Array.from(e.classList).sort().join(' ');
    const target = sig(el);
    if (!documentWide) {
      const parent = VibeShadowDOMUtils.getParentElement(el);
      if (!parent) return [el];
      return childrenOf(parent).filter(c => sig(c) === target);
    }
    const root = el.getRootNode();
    let pool = [];
    try {
      const sel = el.tagName.toLowerCase() + Array.from(el.classList).map(c => '.' + CSS.escape(c)).join('');
      pool = Array.from(root.querySelectorAll(sel));
    } catch { pool = [el]; }
    return pool.filter(e => sig(e) === target && hasBox(e) && isSelectable(e));
  }

  // --- Description ---

  function describe(el) {
    if (!el) return '';
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    const cls = Array.from(el.classList).slice(0, 3);
    if (cls.length) s += '.' + cls.join('.');
    if (el.classList.length > 3) s += '…';
    return s.length > 60 ? s.slice(0, 59) + '…' : s;
  }

  function boxModel(el) {
    const r = el.getBoundingClientRect();
    let s;
    try { s = getComputedStyle(el); } catch { s = null; }
    const px = (v) => parseFloat(v) || 0;
    const m = s ? { t: px(s.marginTop), r: px(s.marginRight), b: px(s.marginBottom), l: px(s.marginLeft) } : { t: 0, r: 0, b: 0, l: 0 };
    const p = s ? { t: px(s.paddingTop), r: px(s.paddingRight), b: px(s.paddingBottom), l: px(s.paddingLeft) } : { t: 0, r: 0, b: 0, l: 0 };
    const bw = s ? { t: px(s.borderTopWidth), r: px(s.borderRightWidth), b: px(s.borderBottomWidth), l: px(s.borderLeftWidth) } : { t: 0, r: 0, b: 0, l: 0 };
    return { rect: r, margin: m, padding: p, border: bw };
  }

  function frameInfo(el) {
    if (!isFrame(el)) return null;
    let sameOrigin = false;
    try { sameOrigin = !!el.contentDocument; } catch { sameOrigin = false; }
    return { src: el.getAttribute('src') || el.getAttribute('data') || '', sameOrigin };
  }

  return {
    isSelectable, isOurs, isFrame, hasBox, parentOf, childrenOf, siblingOf, contains,
    stackAt, topElementAt, refine, resolveAt, isUnoccluded,
    collectCandidates, selectRegion, similarTo, describe, boxModel, frameInfo
  };
})();
