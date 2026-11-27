// Multi-element selection state + rendering (outlines, numbered chips, action bar, preview boxes).
// All visuals live in the shadow root and track their targets every animation frame.

var VibeSelection = (() => {
  let items = [];
  let boxes = new Map();
  let previewEls = [];
  let previewBoxes = [];
  let layer = null;
  let bar = null;
  let barHidden = false;
  let rafId = null;

  function init() {
    VibeEvents.on('inspection:stopped', clear);
    VibeEvents.on('annotation:saved', clear);
  }

  function ensureLayer() {
    const root = VibeShadowHost.getRoot();
    if (!root) return null;
    if (!layer || !layer.isConnected) {
      layer = document.createElement('div');
      layer.className = 'vibe-sel-layer';
      root.appendChild(layer);
    }
    return layer;
  }

  // --- State ---

  function get() { return items.slice(); }
  function count() { return items.length; }
  function has(el) { return items.includes(el); }

  function add(el) {
    if (!el || has(el)) return;
    items = items.filter(i => !VibePicker.contains(i, el) && !VibePicker.contains(el, i));
    items.push(el);
    changed();
  }

  function addAll(els) {
    for (const el of els) {
      if (!el || has(el)) continue;
      if (items.some(i => VibePicker.contains(i, el) || VibePicker.contains(el, i))) continue;
      items.push(el);
    }
    changed();
  }

  function remove(el) {
    if (!has(el)) return;
    items = items.filter(i => i !== el);
    changed();
  }

  function toggle(el) {
    if (has(el)) remove(el); else add(el);
  }

  function set(els) {
    items = [];
    addAll(els || []);
  }

  function clear() {
    if (!items.length && !previewEls.length) return;
    items = [];
    previewEls = [];
    changed();
  }

  function changed() {
    render();
    VibeEvents.emit('selection:changed', { count: items.length });
  }

  // --- Rendering ---

  function render() {
    const l = ensureLayer();
    if (!l) return;

    for (const [el, box] of boxes) {
      if (!items.includes(el)) { box.remove(); boxes.delete(el); }
    }
    items.forEach((el, i) => {
      let box = boxes.get(el);
      if (!box) {
        box = document.createElement('div');
        box.className = 'vibe-sel-box';
        box.innerHTML = '<span class="vibe-sel-chip"></span>';
        l.appendChild(box);
        boxes.set(el, box);
      }
      box.firstChild.textContent = String(i + 1);
    });

    previewBoxes.forEach(b => b.remove());
    previewBoxes = previewEls.filter(el => !items.includes(el)).map(() => {
      const b = document.createElement('div');
      b.className = 'vibe-sel-box vibe-sel-box--preview';
      l.appendChild(b);
      return b;
    });

    renderBar();
    position();
    if ((items.length || previewEls.length) && !rafId) loop();
    if (!items.length && !previewEls.length) stopLoop();
  }

  function place(box, el) {
    if (!el.isConnected) { box.style.display = 'none'; return; }
    const r = el.getBoundingClientRect();
    box.style.display = '';
    box.style.transform = `translate(${r.left - 1}px, ${r.top - 1}px)`;
    box.style.width = `${r.width + 2}px`;
    box.style.height = `${r.height + 2}px`;
  }

  function position() {
    for (const [el, box] of boxes) place(box, el);
    const pending = previewEls.filter(el => !items.includes(el));
    pending.forEach((el, i) => previewBoxes[i] && place(previewBoxes[i], el));
  }

  function loop() {
    const tick = () => {
      position();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

  function setPreview(els) {
    previewEls = els || [];
    render();
  }

  // --- Action bar ---

  function renderBar() {
    const l = ensureLayer();
    if (!l) return;
    if (!items.length || barHidden) {
      if (bar) { bar.remove(); bar = null; }
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'vibe-sel-bar';
      bar.innerHTML = `
        <span class="vibe-sel-count"></span>
        <button type="button" class="vibe-sel-btn vibe-sel-similar" title="Add elements that look like the last one (S, or Shift+S for the whole page)">Add similar</button>
        <button type="button" class="vibe-sel-btn vibe-sel-clear" title="Clear selection (Esc)">Clear</button>
        <button type="button" class="vibe-sel-btn vibe-sel-btn--primary vibe-sel-annotate" title="Annotate selection (Enter)">Annotate <kbd>↵</kbd></button>
      `;
      bar.querySelector('.vibe-sel-clear').addEventListener('click', clear);
      bar.querySelector('.vibe-sel-similar').addEventListener('click', (e) => {
        const last = items[items.length - 1];
        if (last) addAll(VibePicker.similarTo(last, { documentWide: e.shiftKey }));
      });
      bar.querySelector('.vibe-sel-annotate').addEventListener('click', (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        VibeEvents.emit('selection:annotate', { clientX: r.left + r.width / 2, clientY: r.top });
      });
      l.appendChild(bar);
    }
    bar.querySelector('.vibe-sel-count').textContent =
      `${items.length} element${items.length === 1 ? '' : 's'} selected`;
  }

  function setBarHidden(hidden) {
    barHidden = hidden;
    renderBar();
  }

  return { init, get, count, has, add, addAll, remove, toggle, set, clear, setPreview, setBarHidden };
})();
