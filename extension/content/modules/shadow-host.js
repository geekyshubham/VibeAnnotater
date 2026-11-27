// Creates and manages the shadow DOM host for all VibeAnnotater UI.
// The host lives in the browser top layer (popover="manual") so it paints above any z-index,
// is re-promoted whenever the page opens a dialog/popover/fullscreen element, and is moved
// inside the topmost modal <dialog> so the page's modal never makes our UI inert.

var VibeShadowHost = (() => {
  let hostEl = null;
  let shadowRoot = null;
  let topLayerObserver = null;
  let hostAttrObserver = null;
  let promoteQueued = false;
  let lastSignature = '';
  let watchdog = null;

  const supportsPopover = typeof HTMLElement !== 'undefined' &&
    Object.prototype.hasOwnProperty.call(HTMLElement.prototype, 'popover');

  const HOST_CSS = `
    position: fixed !important;
    inset: 0 !important;
    top: 0 !important;
    left: 0 !important;
    width: 100vw !important;
    height: 100vh !important;
    max-width: none !important;
    max-height: none !important;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    background: transparent !important;
    color: inherit !important;
    pointer-events: none !important;
    z-index: 2147483647 !important;
    overflow: visible !important;
    transform: none !important;
    filter: none !important;
    contain: none !important;
  `;

  function init() {
    if (hostEl) return shadowRoot;

    hostEl = document.createElement('div');
    hostEl.id = 'vibeannotater-root';
    hostEl.style.cssText = HOST_CSS;
    if (supportsPopover) hostEl.setAttribute('popover', 'manual');

    shadowRoot = hostEl.attachShadow({ mode: 'open' });
    VibeEventGuard.guardRoot(shadowRoot);

    const styleEl = document.createElement('style');
    styleEl.textContent = VIBE_STYLES;
    shadowRoot.appendChild(styleEl);

    document.documentElement.appendChild(hostEl);
    VibeEventGuard.setHost(hostEl);
    showInTopLayer();

    // Bubble-phase containment kept as a second line of defence for events the guard lets through
    for (const type of ['pointerdown', 'mousedown', 'click', 'focusin', 'focusout']) {
      hostEl.addEventListener(type, (e) => e.stopPropagation());
    }

    watchTopLayer();
    protectHost();

    return shadowRoot;
  }

  // --- Top layer management ---

  function showInTopLayer() {
    if (!supportsPopover || !hostEl || !hostEl.isConnected) return;
    try {
      if (!hostEl.matches(':popover-open')) hostEl.showPopover();
    } catch { /* not connected or blocked */ }
  }

  function topModal() {
    let modals = [];
    try { modals = Array.from(document.querySelectorAll('dialog:modal')); } catch { /* :modal unsupported */ }
    const open = modals.filter(d => d.isConnected && !hostEl.contains(d));
    return open.length ? open[open.length - 1] : null;
  }

  function topLayerSignature() {
    const parts = [];
    try {
      document.querySelectorAll('dialog[open], :popover-open').forEach(el => {
        if (el !== hostEl) parts.push(el.tagName + (el.id || '') + (el.matches(':modal') ? 'M' : ''));
      });
    } catch { /* selector unsupported */ }
    if (document.fullscreenElement) parts.push('FS');
    return parts.join('|');
  }

  function promote() {
    promoteQueued = false;
    if (!hostEl) return;

    const modal = topModal();
    const desiredParent = modal || document.documentElement;
    const active = shadowRoot.activeElement;

    if (hostEl.parentNode !== desiredParent) {
      desiredParent.appendChild(hostEl);
    }

    if (supportsPopover) {
      try {
        if (hostEl.matches(':popover-open')) hostEl.hidePopover();
        hostEl.showPopover();
      } catch { /* ignore */ }
    } else if (hostEl.parentNode.lastElementChild !== hostEl) {
      hostEl.parentNode.appendChild(hostEl);
    }

    if (active && active.isConnected && shadowRoot.activeElement !== active) {
      try { active.focus({ preventScroll: true }); } catch { /* ignore */ }
    }
    lastSignature = topLayerSignature();
  }

  function queuePromote() {
    if (promoteQueued) return;
    promoteQueued = true;
    queueMicrotask(promote);
  }

  function checkTopLayer() {
    if (!hostEl || !hostEl.isConnected) {
      if (hostEl) { document.documentElement.appendChild(hostEl); queuePromote(); }
      return;
    }
    const sig = topLayerSignature();
    const parent = hostEl.parentNode;
    const parentIsClosedDialog = parent && parent.tagName === 'DIALOG' && !parent.open;
    if (sig !== lastSignature || parentIsClosedDialog) queuePromote();
    else if (!competingTail()) return;
    else queuePromote();
  }

  // Non-top-layer fallback: something appended after us with the same max z-index
  function competingTail() {
    if (supportsPopover) return false;
    return hostEl.parentNode && hostEl.parentNode.lastElementChild !== hostEl;
  }

  function onToggle(e) {
    if (e.target === hostEl) return;
    queuePromote();
  }

  function watchTopLayer() {
    document.addEventListener('toggle', onToggle, true);
    document.addEventListener('close', onToggle, true);
    document.addEventListener('fullscreenchange', queuePromote, true);

    topLayerObserver = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'attributes' && r.target !== hostEl) { checkTopLayer(); return; }
        if (r.type === 'childList' && r.removedNodes.length) {
          for (const n of r.removedNodes) {
            if (n === hostEl || (n.contains && n.contains(hostEl))) { checkTopLayer(); return; }
          }
        }
      }
      if (competingTail()) queuePromote();
    });
    topLayerObserver.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open', 'popover']
    });

    // Safety net for top-layer changes that produce no observable mutation (e.g. showPopover())
    watchdog = setInterval(checkTopLayer, 500);
  }

  // Modal libraries mark siblings of their dialog as inert/aria-hidden; never let that hit our host
  function protectHost() {
    hostAttrObserver = new MutationObserver(() => {
      if (!hostEl) return;
      if (hostEl.hasAttribute('inert')) hostEl.removeAttribute('inert');
      if (hostEl.getAttribute('aria-hidden') === 'true') hostEl.removeAttribute('aria-hidden');
      if (supportsPopover && hostEl.getAttribute('popover') !== 'manual') hostEl.setAttribute('popover', 'manual');
    });
    hostAttrObserver.observe(hostEl, { attributes: true, attributeFilter: ['inert', 'aria-hidden', 'popover', 'style'] });
  }

  function getRoot() {
    return shadowRoot;
  }

  function getHost() {
    return hostEl;
  }

  function destroy() {
    if (topLayerObserver) { topLayerObserver.disconnect(); topLayerObserver = null; }
    if (hostAttrObserver) { hostAttrObserver.disconnect(); hostAttrObserver = null; }
    if (watchdog) { clearInterval(watchdog); watchdog = null; }
    document.removeEventListener('toggle', onToggle, true);
    document.removeEventListener('close', onToggle, true);
    document.removeEventListener('fullscreenchange', queuePromote, true);
    if (hostEl && hostEl.parentNode) {
      hostEl.parentNode.removeChild(hostEl);
    }
    hostEl = null;
    shadowRoot = null;
  }

  function hide() {
    if (hostEl) hostEl.style.setProperty('display', 'none', 'important');
    VibeAPI.saveOverlayHidden(true);
  }

  function show() {
    if (hostEl) hostEl.style.removeProperty('display');
    queuePromote();
    VibeAPI.saveOverlayHidden(false);
  }

  function isVisible() {
    return hostEl && hostEl.style.display !== 'none';
  }

  function toggle() {
    if (isVisible()) { hide(); } else { show(); }
  }

  return { init, getRoot, getHost, destroy, hide, show, isVisible, toggle, promote: queuePromote };
})();
