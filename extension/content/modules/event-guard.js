// Event isolation between the VibeAnnotater UI and the host page.
// Loaded at document_start so its window-capture listeners run before page listeners.
// Page dialogs, chat widgets and popovers commonly close on "outside" pointerdown/click/focus
// or trap focus; events from our shadow UI are stopped at window and replayed inside the shadow root.

var VibeEventGuard = (() => {
  const ISOLATED_TYPES = [
    'pointerdown', 'mousedown', 'click', 'dblclick', 'auxclick', 'contextmenu',
    'touchstart', 'focusin', 'focusout', 'keydown', 'keyup', 'keypress', 'input',
    'paste', 'copy', 'cut'
  ];
  const STOP_ONLY_TYPES = ['wheel', 'touchmove'];

  const INIT_KEYS = [
    'bubbles', 'cancelable', 'view', 'detail', 'screenX', 'screenY', 'clientX', 'clientY',
    'ctrlKey', 'shiftKey', 'altKey', 'metaKey', 'button', 'buttons', 'relatedTarget',
    'pointerId', 'width', 'height', 'pressure', 'tangentialPressure', 'tiltX', 'tiltY', 'twist',
    'pointerType', 'isPrimary', 'key', 'code', 'location', 'repeat', 'isComposing',
    'data', 'inputType', 'touches', 'targetTouches', 'changedTouches', 'movementX', 'movementY',
    'clipboardData'
  ];

  let host = null;
  const replaying = new WeakSet();
  const own = new WeakSet();

  function setHost(el) {
    host = el;
  }

  function pathIncludesHost(e) {
    if (!host) return false;
    const path = e.composedPath ? e.composedPath() : [];
    return path.includes(host);
  }

  // A replayed MouseEvent "click" would re-run activation behavior (double checkbox toggle),
  // so clicks are replayed as plain Events carrying the mouse fields.
  function cloneClick(e) {
    const clone = new Event('click', { bubbles: true, cancelable: e.cancelable, composed: false });
    const props = {};
    for (const key of ['clientX', 'clientY', 'screenX', 'screenY', 'button', 'buttons', 'detail',
      'ctrlKey', 'shiftKey', 'altKey', 'metaKey', 'pointerType']) {
      if (key in e) props[key] = { value: e[key] };
    }
    Object.defineProperties(clone, props);
    return clone;
  }

  function cloneEvent(e) {
    if (e.type === 'click') return cloneClick(e);
    const init = { composed: false };
    for (const key of INIT_KEYS) {
      if (key in e) init[key] = e[key];
    }
    try {
      return new e.constructor(e.type, init);
    } catch {
      return new Event(e.type, { bubbles: e.bubbles, cancelable: e.cancelable, composed: false });
    }
  }

  function allowed(e) {
    return e.isTrusted || replaying.has(e) || own.has(e);
  }

  function drop(e) {
    e.stopImmediatePropagation();
    if (e.cancelable) e.preventDefault();
  }

  // Page scripts can reach an open shadow root; only real user input and our own events drive the UI
  function guardRoot(root) {
    for (const type of ISOLATED_TYPES) {
      root.addEventListener(type, (e) => { if (!allowed(e)) drop(e); }, true);
    }
  }

  function click(el) {
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true });
    own.add(ev);
    return el.dispatchEvent(ev);
  }

  function dispatch(el, ev) {
    own.add(ev);
    return el.dispatchEvent(ev);
  }

  function onIsolated(e) {
    if (replaying.has(e)) return;

    if (e.type === 'focusout' && host && e.relatedTarget === host) {
      e.stopImmediatePropagation();
      return;
    }
    if (!pathIncludesHost(e)) return;
    if (!allowed(e)) { drop(e); return; }

    const target = e.composedPath()[0];
    e.stopImmediatePropagation();
    if (!target || target === host || typeof target.dispatchEvent !== 'function') return;

    const clone = cloneEvent(e);
    replaying.add(clone);
    target.dispatchEvent(clone);
    if (clone.defaultPrevented && e.cancelable) e.preventDefault();
  }

  function onStopOnly(e) {
    if (pathIncludesHost(e)) e.stopImmediatePropagation();
  }

  for (const type of ISOLATED_TYPES) {
    window.addEventListener(type, onIsolated, true);
  }
  for (const type of STOP_ONLY_TYPES) {
    window.addEventListener(type, onStopOnly, { capture: true, passive: true });
  }

  // Our UI events never reach document, so module-level "global" listeners
  // must also listen on the shadow root. Returns an unsubscribe function.
  function listen(type, fn, options) {
    const root = host && host.shadowRoot;
    const guarded = (e) => { if (allowed(e)) fn(e); };
    document.addEventListener(type, guarded, options);
    if (root) root.addEventListener(type, guarded, options);
    return () => {
      document.removeEventListener(type, guarded, options);
      if (root) root.removeEventListener(type, guarded, options);
    };
  }

  return { setHost, listen, guardRoot, click, dispatch, isAllowed: allowed, ISOLATED_TYPES };
})();
