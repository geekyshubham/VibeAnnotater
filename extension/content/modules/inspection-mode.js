// Inspection mode: precision hover, keyboard DOM navigation, click / Ctrl-click multi-select,
// box + lasso region selection, iframe shields and hover-freeze.
// Visual feedback lives in the shadow root; the host DOM is never mutated for display.

var VibeInspectionMode = (() => {
  const TOOLS = ['pick', 'multi', 'box', 'lasso'];
  const TOOL_KEYS = { v: 'pick', m: 'multi', b: 'box', l: 'lasso' };
  const DRAG_THRESHOLD = 4;
  const MOD = navigator.platform.toUpperCase().includes('MAC') ? '⌘' : 'Ctrl';
  const FREEZE_TYPES = [
    'pointerover', 'pointerout', 'pointerenter', 'pointerleave', 'mouseover', 'mouseout',
    'mouseenter', 'mouseleave', 'mousemove', 'blur', 'focusout', 'visibilitychange'
  ];
  const SWALLOW_TYPES = ['mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'touchstart', 'touchend', 'dragstart', 'selectstart'];
  const HOVER_SWALLOW_TYPES = ['mouseover', 'mouseout'];

  let active = false;
  let listening = false;
  let tool = 'pick';
  let frozen = false;

  let hoverTarget = null;
  let focusTarget = null;
  let pointer = { x: -1, y: -1 };
  let stackCycle = { x: -1, y: -1, list: [], i: 0 };

  let overlay = null;
  let toastEl = null;
  let hintTimer = null;
  let cursorSheet = null;
  let cursorStyleEl = null;
  let rafId = null;

  let gesture = null;
  let drawEl = null;
  let previewTimer = null;

  let shields = new Map();
  let shieldTimer = null;
  let unlistenKey = null;

  function init() {
    VibeEvents.on('inspection:start', start);
    VibeEvents.on('inspection:stop', stop);
    VibeEvents.on('inspection:setTool', ({ tool: t }) => setTool(t));
    VibeEvents.on('inspection:toggleFreeze', () => setFrozen(!frozen));
    VibeEvents.on('selection:annotate', ({ clientX, clientY } = {}) => annotateSelection(clientX, clientY, 'multi'));
    VibeAPI.getSelectionTool().then(t => { if (TOOLS.includes(t)) tool = t; });
  }

  // --- Lifecycle ---

  function start() {
    if (active) return;
    const root = VibeShadowHost.getRoot();
    if (!root) return;
    active = true;
    VibeShadowHost.promote();

    overlay = buildOverlay(root);
    showToast(root, toolHint(tool), [
      [[MOD, 'Click'], 'add to selection'],
      [['Shift', 'Drag'], 'box select'],
      [['?'], 'all shortcuts'],
      [['Esc'], 'exit']
    ]);

    attach();
    applyCursor();
    VibeEvents.emit('inspection:started', { tool, frozen });
  }

  function stop() {
    if (!active) return;
    cancelGesture();
    detach();
    active = false;
    setFrozen(false, true);
    hoverTarget = focusTarget = null;
    stopRAF();
    if (overlay) { overlay.root.remove(); overlay = null; }
    if (toastEl) { toastEl.remove(); toastEl = null; }
    removeCursor();
    VibeEvents.emit('inspection:stopped');
  }

  function isActive() { return active; }
  function getTool() { return tool; }
  function isFrozen() { return frozen; }

  function attach() {
    if (listening) return;
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    for (const t of SWALLOW_TYPES) window.addEventListener(t, swallow, true);
    for (const t of HOVER_SWALLOW_TYPES) document.addEventListener(t, swallowHover, true);
    unlistenKey = VibeEventGuard.listen('keydown', onKeyDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    shieldTimer = setInterval(syncShields, 400);
    syncShields();
    listening = true;
    if (overlay) overlay.root.style.display = '';
    startRAF();
  }

  function detach() {
    if (!listening) return;
    window.removeEventListener('pointermove', onPointerMove, true);
    window.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('pointerup', onPointerUp, true);
    window.removeEventListener('wheel', onWheel, { capture: true });
    for (const t of SWALLOW_TYPES) window.removeEventListener(t, swallow, true);
    for (const t of HOVER_SWALLOW_TYPES) document.removeEventListener(t, swallowHover, true);
    if (unlistenKey) { unlistenKey(); unlistenKey = null; }
    window.removeEventListener('keydown', onKeyDown, true);
    clearInterval(shieldTimer); shieldTimer = null;
    clearShields();
    listening = false;
  }

  // Popover open: stop listening but keep mode active
  function tempDisable() {
    cancelGesture();
    detach();
    stopRAF();
    if (overlay) overlay.root.style.display = 'none';
    hoverTarget = focusTarget = null;
  }

  function reEnable() {
    if (!active || listening) return;
    attach();
  }

  // --- Tool + freeze ---

  function setTool(t) {
    if (!TOOLS.includes(t) || t === tool) return;
    tool = t;
    VibeAPI.saveSelectionTool(t);
    applyCursor();
    if (active) {
      const root = VibeShadowHost.getRoot();
      if (root) showToast(root, toolHint(t), toolSub(t));
    }
    VibeEvents.emit('inspection:toolChanged', { tool });
  }

  function toolHint(t) {
    return {
      pick: 'Click an element to annotate it',
      multi: 'Click elements to add or remove them',
      box: 'Drag a box around the elements you want',
      lasso: 'Draw a loop around the elements you want'
    }[t];
  }

  function toolSub(t) {
    if (t === 'pick') return [[[MOD, 'Click'], 'add to selection']];
    if (t === 'multi') return [[['Enter'], 'annotate selection']];
    return [[['Alt'], 'include partly covered elements']];
  }

  function freezeHandler(e) {
    if (VibePicker.isOurs(e.target)) return;
    e.stopImmediatePropagation();
  }

  function setFrozen(on, silent) {
    if (on === frozen) return;
    frozen = on;
    for (const t of FREEZE_TYPES) {
      const target = t === 'visibilitychange' ? document : window;
      if (on) target.addEventListener(t, freezeHandler, true);
      else target.removeEventListener(t, freezeHandler, true);
    }
    if (!silent) {
      const root = VibeShadowHost.getRoot();
      if (root && active) showToast(root, on
        ? 'Hover frozen, so menus opened by JavaScript stay open'
        : 'Hover unfrozen', on ? [[['F'], 'unfreeze']] : null);
      VibeEvents.emit('inspection:freezeChanged', { frozen });
    }
  }

  // --- Event handlers ---

  function eventFromPage(e) {
    return !VibePicker.isOurs(e.composedPath ? e.composedPath()[0] : e.target);
  }

  function swallow(e) {
    if (!eventFromPage(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  function swallowHover(e) {
    if (!eventFromPage(e)) return;
    e.stopPropagation();
  }

  function onPointerMove(e) {
    if (!VibeEventGuard.isAllowed(e)) return;
    if (gesture) { onGestureMove(e); return; }
    if (!eventFromPage(e)) return;
    handleHover(e.clientX, e.clientY);
    if (frozen) e.stopImmediatePropagation();
  }

  function handleHover(x, y) {
    pointer = { x, y };
    const t = VibePicker.resolveAt(x, y);
    if (t === hoverTarget) return;
    hoverTarget = t;
    focusTarget = t;
  }

  function onPointerDown(e) {
    if (!VibeEventGuard.isAllowed(e)) return;
    if (!eventFromPage(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.button !== 0) return;
    beginGesture(e.clientX, e.clientY, e);
  }

  function onPointerUp(e) {
    if (!VibeEventGuard.isAllowed(e)) return;
    if (gesture) onGestureUp(e);
  }

  function onWheel(e) {
    if (!VibeEventGuard.isAllowed(e)) return;
    if (!e.altKey || !focusTarget) return;
    if (!eventFromPage(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    navigate(e.deltaY < 0 ? 'up' : 'down');
  }

  function isEditable(node) {
    if (!node || node.nodeType !== 1) return false;
    const tag = node.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || node.isContentEditable;
  }

  function onKeyDown(e) {
    if (!VibeEventGuard.isAllowed(e)) return;
    if (!listening || e.__vibeHandled) return;
    const origin = e.composedPath ? e.composedPath()[0] : e.target;
    if (isEditable(origin)) return;

    const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
    let handled = true;
    const key = e.key;

    if (key === 'Escape') {
      if (gesture && gesture.drawing) cancelGesture();
      else if (VibeSelection.count()) VibeSelection.clear();
      else stop();
    } else if (key === 'ArrowUp' || (key === '[' && plain)) navigate('up');
    else if (key === 'ArrowDown' || (key === ']' && plain)) navigate('down');
    else if (key === 'ArrowLeft') navigate('prev');
    else if (key === 'ArrowRight') navigate('next');
    else if (key === '.' && plain) cycleStack();
    else if (key === ' ' && plain) { if (focusTarget) VibeSelection.toggle(focusTarget); }
    else if (key === 'Enter') {
      const r = focusTarget ? focusTarget.getBoundingClientRect() : null;
      const x = r ? r.left + r.width / 2 : pointer.x, y = r ? r.bottom : pointer.y;
      if (VibeSelection.count()) annotateSelection(x, y, 'multi');
      else if (focusTarget) annotateSingle(focusTarget, x, y);
    } else if ((key === 's' || key === 'S') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const base = focusTarget || VibeSelection.get().slice(-1)[0];
      if (base) VibeSelection.addAll(VibePicker.similarTo(base, { documentWide: e.shiftKey }));
    } else if (plain && TOOL_KEYS[key.toLowerCase()] && key.length === 1 && !e.shiftKey) {
      setTool(TOOL_KEYS[key.toLowerCase()]);
    } else if (plain && (key === 'f' || key === 'F')) setFrozen(!frozen);
    else if (key === '?') showHelp();
    else handled = false;

    if (handled) {
      e.__vibeHandled = true;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }

  // --- Keyboard navigation ---

  function navigate(dir) {
    const base = focusTarget || hoverTarget;
    if (!base) return;
    let next = null;
    if (dir === 'up') next = VibePicker.parentOf(base);
    else if (dir === 'down') {
      const kids = VibePicker.childrenOf(base);
      next = kids.find(k => {
        const r = k.getBoundingClientRect();
        return pointer.x >= r.left && pointer.x <= r.right && pointer.y >= r.top && pointer.y <= r.bottom;
      }) || kids[0] || null;
    } else if (dir === 'prev') next = VibePicker.siblingOf(base, -1);
    else if (dir === 'next') next = VibePicker.siblingOf(base, 1);
    if (next) {
      focusTarget = next;
      ensureVisible(next);
    }
  }

  function ensureVisible(el) {
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) el.scrollIntoView({ block: 'nearest' });
  }

  // Cycle through every element stacked under the pointer (overlapping layers, overlays)
  function cycleStack() {
    const { x, y } = pointer;
    if (x < 0) return;
    if (stackCycle.x !== x || stackCycle.y !== y || !stackCycle.list.length) {
      stackCycle = { x, y, list: VibePicker.stackAt(x, y), i: 0 };
    }
    if (!stackCycle.list.length) return;
    stackCycle.i = (stackCycle.i + 1) % stackCycle.list.length;
    focusTarget = stackCycle.list[stackCycle.i];
  }

  // --- Gestures (click vs. box/lasso drawing) ---

  function beginGesture(x, y, e) {
    gesture = {
      startX: x, startY: y, x, y,
      target: focusTarget && containsPoint(focusTarget, x, y) ? focusTarget : VibePicker.resolveAt(x, y),
      additive: e.ctrlKey || e.metaKey || e.shiftKey,
      touch: e.altKey,
      drawMode: tool === 'lasso' ? 'lasso' : (tool === 'box' || e.shiftKey ? 'box' : null),
      drawing: false,
      points: [[x, y]],
      candidates: null
    };
    window.addEventListener('pointercancel', cancelGesture, true);
  }

  function containsPoint(el, x, y) {
    const r = el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  function onGestureMove(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
    const g = gesture;
    g.x = e.clientX; g.y = e.clientY;
    g.touch = e.altKey;
    if (!g.drawing) {
      const moved = Math.abs(g.x - g.startX) > DRAG_THRESHOLD || Math.abs(g.y - g.startY) > DRAG_THRESHOLD;
      if (!moved) return;
      if (!g.drawMode) g.drawMode = g.additive ? 'box' : null;
      if (!g.drawMode) return;
      g.drawing = true;
      g.candidates = VibePicker.collectCandidates();
      startDrawVisual();
    }
    if (g.drawMode === 'lasso') {
      const last = g.points[g.points.length - 1];
      if (Math.hypot(last[0] - g.x, last[1] - g.y) > 3) g.points.push([g.x, g.y]);
    }
    updateDrawVisual();
    schedulePreview();
  }

  function onGestureUp(e) {
    const g = gesture;
    if (!g) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    endGesture();

    if (g.drawing) {
      finishRegion(g, e.ctrlKey || e.metaKey || e.shiftKey || g.additive);
      return;
    }
    finishClick(g, e.clientX, e.clientY);
  }

  function endGesture() {
    window.removeEventListener('pointercancel', cancelGesture, true);
    clearTimeout(previewTimer);
    if (drawEl) { drawEl.remove(); drawEl = null; }
    VibeSelection.setPreview([]);
    gesture = null;
  }

  function cancelGesture() {
    if (!gesture) return;
    endGesture();
  }

  function finishClick(g, x, y) {
    const t = g.target;
    if (!t) return;
    if (g.additive || tool === 'multi') {
      VibeSelection.toggle(t);
      return;
    }
    if (VibeSelection.count()) {
      VibeSelection.add(t);
      annotateSelection(x, y, 'multi');
      return;
    }
    annotateSingle(t, x, y);
  }

  function shapeOf(g) {
    if (g.drawMode === 'lasso' && g.points.length > 2) return { type: 'lasso', points: g.points.concat([[g.x, g.y]]) };
    const left = Math.min(g.startX, g.x), top = Math.min(g.startY, g.y);
    const right = Math.max(g.startX, g.x), bottom = Math.max(g.startY, g.y);
    return { type: 'box', rect: { left, top, right, bottom, width: right - left, height: bottom - top } };
  }

  function regionBounds(shape) {
    if (shape.type === 'box') return shape.rect;
    const xs = shape.points.map(p => p[0]), ys = shape.points.map(p => p[1]);
    const left = Math.min(...xs), top = Math.min(...ys), right = Math.max(...xs), bottom = Math.max(...ys);
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  function finishRegion(g, additive) {
    const shape = shapeOf(g);
    const result = VibePicker.selectRegion(shape, { touch: g.touch, candidates: g.candidates });
    const root = VibeShadowHost.getRoot();

    if (!result.elements.length) {
      if (root) showToast(root, 'Nothing is fully inside that area', [[['Alt'], 'while drawing to include elements it touches']]);
      return;
    }
    if (result.truncated && root) {
      showToast(root, `Selected the first ${result.elements.length} of ${result.total} elements`, 'Draw a smaller area, or release Alt to keep only outer elements');
    }

    if (additive || tool === 'multi') {
      VibeSelection.addAll(result.elements);
      return;
    }
    VibeSelection.set(result.elements);
    const b = regionBounds(shape);
    const region = {
      shape: shape.type,
      x: Math.round(b.left + window.scrollX), y: Math.round(b.top + window.scrollY),
      width: Math.round(b.width), height: Math.round(b.height)
    };
    annotateSelection(b.left + b.width / 2, b.bottom, shape.type, region);
  }

  function schedulePreview() {
    if (previewTimer) return;
    previewTimer = setTimeout(() => {
      previewTimer = null;
      if (!gesture || !gesture.drawing) return;
      const res = VibePicker.selectRegion(shapeOf(gesture), {
        touch: gesture.touch, candidates: gesture.candidates, checkOcclusion: false
      });
      VibeSelection.setPreview(res.elements);
      if (drawEl) drawEl.dataset.count = String(res.total);
      if (drawEl) drawEl.querySelector('.vibe-draw-count').textContent =
        `${res.total} element${res.total === 1 ? '' : 's'}${gesture.touch ? ', including touched' : ''}`;
    }, 70);
  }

  function startDrawVisual() {
    const root = VibeShadowHost.getRoot();
    if (!root) return;
    drawEl = document.createElement('div');
    drawEl.className = 'vibe-draw';
    drawEl.innerHTML = `
      <svg class="vibe-draw-svg" width="100%" height="100%"><path class="vibe-draw-path"/></svg>
      <span class="vibe-draw-count"></span>
    `;
    root.appendChild(drawEl);
  }

  function updateDrawVisual() {
    if (!drawEl || !gesture) return;
    const shape = shapeOf(gesture);
    const path = drawEl.querySelector('.vibe-draw-path');
    let d;
    if (shape.type === 'box') {
      const r = shape.rect;
      d = `M${r.left},${r.top}H${r.right}V${r.bottom}H${r.left}Z`;
    } else {
      d = 'M' + shape.points.map(p => p.join(',')).join('L') + 'Z';
    }
    path.setAttribute('d', d);
    const label = drawEl.querySelector('.vibe-draw-count');
    label.style.transform = `translate(${gesture.x + 12}px, ${gesture.y + 12}px)`;
  }

  // --- Emitting selections ---

  function annotateSingle(el, x, y) {
    if (!el) return;
    tempDisable();
    VibeEvents.emit('inspection:elementClicked', { element: el, clientX: x, clientY: y });
  }

  function annotateSelection(x, y, mode, region) {
    const els = VibeSelection.get().filter(el => el.isConnected);
    if (!els.length) return;
    if (els.length === 1) {
      VibeSelection.clear();
      annotateSingle(els[0], x, y);
      return;
    }
    tempDisable();
    VibeEvents.emit('inspection:groupSelected', { elements: els, clientX: x, clientY: y, mode, region: region || null });
  }

  // --- Iframe shields: cross-origin frames swallow pointer events, so cover them while inspecting ---

  function syncShields() {
    const root = VibeShadowHost.getRoot();
    if (!root || !listening) return;
    const frames = new Set();
    document.querySelectorAll('iframe, frame, embed, object').forEach(f => {
      if (VibePicker.isOurs(f) || !VibePicker.hasBox(f)) return;
      try { if (getComputedStyle(f).pointerEvents === 'none') return; } catch { return; }
      frames.add(f);
    });
    for (const [f, s] of shields) {
      if (!frames.has(f)) { s.remove(); shields.delete(f); }
    }
    for (const f of frames) {
      if (shields.has(f)) continue;
      const s = document.createElement('div');
      s.className = 'vibe-frame-shield';
      s.addEventListener('pointermove', (e) => {
        if (gesture) return;
        handleHover(e.clientX, e.clientY);
      });
      s.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (e.button !== 0) return;
        handleHover(e.clientX, e.clientY);
        beginGesture(e.clientX, e.clientY, e);
      });
      (overlay ? overlay.root : root).appendChild(s);
      shields.set(f, s);
    }
  }

  function clearShields() {
    for (const s of shields.values()) s.remove();
    shields.clear();
  }

  function positionShields() {
    for (const [f, s] of shields) {
      if (!f.isConnected) { s.style.display = 'none'; continue; }
      const r = f.getBoundingClientRect();
      s.style.display = gesture && gesture.drawing ? 'none' : '';
      s.style.transform = `translate(${r.left}px, ${r.top}px)`;
      s.style.width = `${r.width}px`;
      s.style.height = `${r.height}px`;
    }
  }

  // --- Visuals ---

  function buildOverlay(root) {
    const wrap = document.createElement('div');
    wrap.className = 'vibe-inspect';
    wrap.innerHTML = `
      <div class="vibe-hl-margin"></div>
      <div class="vibe-hl-padding"></div>
      <div class="vibe-highlight"></div>
      <div class="vibe-hl-label"><span class="vibe-hl-name"></span><span class="vibe-hl-size"></span><span class="vibe-hl-flags"></span><span class="vibe-hl-up"><kbd>↑</kbd> parent</span></div>
    `;
    root.appendChild(wrap);
    return {
      root: wrap,
      margin: wrap.querySelector('.vibe-hl-margin'),
      padding: wrap.querySelector('.vibe-hl-padding'),
      box: wrap.querySelector('.vibe-highlight'),
      label: wrap.querySelector('.vibe-hl-label'),
      name: wrap.querySelector('.vibe-hl-name'),
      size: wrap.querySelector('.vibe-hl-size'),
      flags: wrap.querySelector('.vibe-hl-flags'),
      up: wrap.querySelector('.vibe-hl-up')
    };
  }

  function startRAF() {
    if (rafId) return;
    const tick = () => {
      renderHighlight();
      positionShields();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }

  function stopRAF() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

  function renderHighlight() {
    if (!overlay) return;
    const el = focusTarget;
    const hidden = !el || !el.isConnected || (gesture && gesture.drawing);
    overlay.root.classList.toggle('is-hidden', !!hidden);
    if (hidden) return;

    const { rect: r, margin: m, padding: p, border: b } = VibePicker.boxModel(el);
    setBox(overlay.box, r.left, r.top, r.width, r.height);

    setBox(overlay.margin, r.left - m.l, r.top - m.t, r.width + m.l + m.r, r.height + m.t + m.b);
    overlay.margin.style.borderWidth = `${Math.max(0, m.t)}px ${Math.max(0, m.r)}px ${Math.max(0, m.b)}px ${Math.max(0, m.l)}px`;

    setBox(overlay.padding, r.left + b.l, r.top + b.t, r.width - b.l - b.r, r.height - b.t - b.b);
    overlay.padding.style.borderWidth = `${p.t}px ${p.r}px ${p.b}px ${p.l}px`;

    const name = VibePicker.describe(el);
    if (overlay.name.textContent !== name) overlay.name.textContent = name;
    overlay.size.textContent = `${Math.round(r.width)} × ${Math.round(r.height)}`;

    const flags = [];
    if (focusTarget !== hoverTarget) flags.push('refined');
    if (VibeShadowDOMUtils.isInShadowDOM(el)) flags.push('shadow');
    if (VibePicker.isFrame(el)) flags.push(VibePicker.frameInfo(el)?.sameOrigin ? 'iframe' : 'cross-origin iframe');
    if (VibeSelection.has(el)) flags.push('selected');
    if (frozen) flags.push('frozen');
    overlay.flags.textContent = flags.length ? flags.join(' · ') : '';
    overlay.flags.style.display = flags.length ? '' : 'none';
    overlay.up.style.display = VibePicker.parentOf(el) ? '' : 'none';

    const lw = overlay.label.offsetWidth, lh = overlay.label.offsetHeight;
    let ly = r.top - lh - 6;
    if (ly < 4) ly = r.bottom + 6;
    if (ly + lh > window.innerHeight - 4) ly = Math.max(4, r.top + 4);
    const lx = Math.max(4, Math.min(r.left, window.innerWidth - lw - 4));
    overlay.label.style.transform = `translate(${lx}px, ${ly}px)`;
  }

  function setBox(node, x, y, w, h) {
    node.style.transform = `translate(${x}px, ${y}px)`;
    node.style.width = `${Math.max(0, w)}px`;
    node.style.height = `${Math.max(0, h)}px`;
  }

  function showToast(root, text, sub) {
    if (toastEl) toastEl.remove();
    clearTimeout(hintTimer);
    toastEl = document.createElement('div');
    toastEl.className = 'vibe-toast';
    toastEl.setAttribute('role', 'status');
    const p = document.createElement('p');
    p.textContent = text;
    toastEl.appendChild(p);
    if (sub) {
      const s = document.createElement('p');
      s.className = 'sub';
      if (Array.isArray(sub)) {
        for (const [keys, label] of sub) {
          const hint = document.createElement('span');
          hint.className = 'vibe-toast-hint';
          hint.append(...keyNodes(keys), ' ' + label);
          s.appendChild(hint);
        }
      } else {
        s.textContent = sub;
      }
      toastEl.appendChild(s);
    }
    root.appendChild(toastEl);
    placeToast(root, toastEl);
    const el = toastEl;
    hintTimer = setTimeout(() => {
      el.classList.add('vibe-toast--out');
      setTimeout(() => { el.remove(); if (toastEl === el) toastEl = null; }, 250);
    }, 3500);
  }

  function placeToast(root, el) {
    const bar = root.querySelector('.vibe-toolbar');
    if (!bar) return;
    el.classList.add('vibe-toast--anchored');
    const r = bar.getBoundingClientRect();
    const w = el.offsetWidth, h = el.offsetHeight;
    const below = r.top < window.innerHeight / 2;
    const top = below ? r.bottom + 8 : r.top - h - 8;
    const left = Math.max(16, Math.min(r.right - w, window.innerWidth - w - 16));
    el.style.top = `${Math.max(8, top)}px`;
    el.style.left = `${left}px`;
  }

  function keyNodes(keys) {
    return keys.map(k => {
      const kbd = document.createElement('kbd');
      kbd.textContent = k;
      return kbd;
    });
  }

  function showHelp() {
    const root = VibeShadowHost.getRoot();
    if (!root) return;
    const existing = root.querySelector('.vibe-help');
    if (existing) { existing.remove(); return; }
    const rows = [
      [['Click'], 'Annotate the element'],
      [[MOD, 'Click'], 'Add to or remove from the selection'],
      [['Shift', 'Drag'], 'Box select with any tool'],
      [['Alt'], 'While drawing, include touched elements'],
      [['↑'], 'Parent element'],
      [['↓'], 'Child under the pointer'],
      [['←', '→'], 'Previous or next sibling'],
      [['Alt', 'Wheel'], 'Walk up or down the tree'],
      [['.'], 'Cycle through overlapping elements'],
      [['Space'], 'Add the highlighted element'],
      [['S'], 'Add similar siblings'],
      [['Shift', 'S'], 'Add similar elements on the page'],
      [['Enter'], 'Annotate the highlight or selection'],
      [['V', 'M', 'B', 'L'], 'Pick, multi-select, box, lasso'],
      [['F'], 'Freeze hover to keep menus open'],
      [['Esc'], 'Clear the selection, then exit']
    ];
    const box = document.createElement('div');
    box.className = 'vibe-help';
    const title = document.createElement('div');
    title.className = 'vibe-help-title';
    title.textContent = 'Keyboard shortcuts';
    box.appendChild(title);
    for (const [keys, v] of rows) {
      const row = document.createElement('div');
      row.className = 'vibe-help-row';
      const keyCell = document.createElement('span');
      keyCell.className = 'vibe-help-keys';
      keyCell.append(...keyNodes(keys));
      const span = document.createElement('span');
      span.textContent = v;
      row.append(keyCell, span);
      box.appendChild(row);
    }
    box.addEventListener('click', () => box.remove());
    root.appendChild(box);
  }

  // Constructed stylesheet bypasses page CSP that would block an injected <style>
  function applyCursor() {
    removeCursor();
    if (!active) return;
    const css = `*, *::before, *::after { cursor: crosshair !important; }`;
    try {
      cursorSheet = new CSSStyleSheet();
      cursorSheet.replaceSync(css);
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, cursorSheet];
    } catch {
      cursorSheet = null;
      cursorStyleEl = document.createElement('style');
      cursorStyleEl.setAttribute('data-vibe-cursor', '');
      cursorStyleEl.textContent = css;
      (document.head || document.documentElement).appendChild(cursorStyleEl);
    }
  }

  function removeCursor() {
    if (cursorSheet) {
      try { document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== cursorSheet); } catch { /* ignore */ }
      cursorSheet = null;
    }
    if (cursorStyleEl) { cursorStyleEl.remove(); cursorStyleEl = null; }
  }

  return {
    init, start, stop, isActive, tempDisable, reEnable,
    setTool, getTool, isFrozen, setFrozen
  };
})();
