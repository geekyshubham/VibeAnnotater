// Wraps all chrome.runtime.sendMessage and chrome.storage calls
// Single interface for data operations used by all modules

var VibeAPI = (() => {
  const SERVER_URL = 'http://127.0.0.1:3856';
  let statusCache = null;
  let statusCacheTime = 0;
  const CACHE_TTL = 2000;

  function isFileProtocol() {
    return window.location.protocol === 'file:';
  }

  // --- Server status ---

  async function checkServerStatus() {
    const now = Date.now();
    if (statusCache && (now - statusCacheTime) < CACHE_TTL) return statusCache;

    let status;

    // Always via the service worker: the server rejects page-origin requests
    status = await _checkViaBg();

    statusCache = status;
    statusCacheTime = now;
    return status;
  }

  async function _checkViaBg() {
    try {
      const r = await chrome.runtime.sendMessage({ action: 'checkMCPStatus' });
      return { connected: !!(r && r.success && r.status && r.status.connected) };
    } catch {
      return { connected: false };
    }
  }

  function clearStatusCache() {
    statusCache = null;
    statusCacheTime = 0;
  }

  // --- Annotations CRUD ---

  async function loadAnnotations() {
    try {
      const result = await chrome.storage.local.get(['annotations']);
      const all = result.annotations || [];
      return all.filter(a => a.url === window.location.href);
    } catch {
      return [];
    }
  }

  // True when url belongs to the same site as this page. file:// pages (and sandboxed
  // documents) all share the opaque "null" origin and have no real site boundary: any local
  // HTML file (a download, say) could otherwise list other files' annotations and pictures
  // through our open shadow root. So for those, the "site" is just this exact page.
  function isSameSite(url) {
    let u;
    try { u = new URL(url); } catch { return false; }
    const here = window.location;
    if (u.protocol !== here.protocol) return false;
    if (here.protocol === 'file:' || here.origin === 'null' || u.origin === 'null') return u.href === here.href;
    return u.origin === here.origin;
  }

  // Every annotation on this site, across all pages and routes
  async function loadSiteAnnotations() {
    try {
      const result = await chrome.storage.local.get(['annotations']);
      const all = result.annotations || [];
      return all.filter(a => isSameSite(a.url));
    } catch {
      return [];
    }
  }

  // This tab's id, used to keep per-tab state in extension storage
  async function getTabId() {
    try {
      const r = await chrome.runtime.sendMessage({ action: 'getTabId' });
      return r && r.success && typeof r.tabId === 'number' ? r.tabId : null;
    } catch {
      return null;
    }
  }

  // After the extension is reloaded or replaced ("Load unpacked" again, an update), content
  // scripts already running in open tabs are orphaned: every chrome.* call throws "Extension
  // context invalidated". Detect that once, tell the UI (it asks for a page reload), and fail
  // writes cleanly instead of throwing, so the caller can keep the user's unsaved text.
  let orphaned = false;
  function contextAlive() {
    if (!orphaned) {
      let id = null;
      try { id = chrome.runtime && chrome.runtime.id; } catch { /* invalidated */ }
      if (!id) {
        orphaned = true;
        try { VibeEvents.emit('extension:invalidated'); } catch { /* ignore */ }
      }
    }
    return !orphaned;
  }

  // A write goes through the background worker. Direct storage is the fallback only while the
  // extension is alive: in an orphaned script it would throw too. Resolves to true or false.
  async function write(label, message, fallback) {
    if (!contextAlive()) return false;
    try {
      const r = await chrome.runtime.sendMessage(message);
      if (!r || !r.success) throw new Error(r?.error || `${label} failed`);
      return true;
    } catch (e) {
      if (!contextAlive()) return false;
      console.warn(`${label} bg failed, using storage fallback`, e);
      try {
        await fallback();
        return true;
      } catch (err) {
        contextAlive();
        console.warn(`${label} fallback failed`, err);
        return false;
      }
    }
  }

  function saveAnnotation(annotation) {
    return write('saveAnnotation', { action: 'saveAnnotation', annotation }, async () => {
      const result = await chrome.storage.local.get(['annotations']);
      const all = result.annotations || [];
      all.push(annotation);
      await chrome.storage.local.set({ annotations: all });
    });
  }

  function updateAnnotation(id, updates) {
    return write('updateAnnotation', { action: 'updateAnnotation', id, updates }, async () => {
      const result = await chrome.storage.local.get(['annotations']);
      const all = result.annotations || [];
      const idx = all.findIndex(a => a.id === id);
      if (idx !== -1) {
        all[idx] = { ...all[idx], ...updates };
        await chrome.storage.local.set({ annotations: all });
      }
    });
  }

  // Deletes several annotations in one storage write
  function deleteAnnotations(ids) {
    if (!ids || !ids.length) return Promise.resolve(true);
    return write('deleteAnnotations', { action: 'deleteAnnotations', ids }, async () => {
      const want = new Set(ids);
      const result = await chrome.storage.local.get(['annotations']);
      await chrome.storage.local.set({ annotations: (result.annotations || []).filter(a => !want.has(a.id)) });
    });
  }

  // Stores a hover-preview picture; the background drops it if the annotation is gone
  async function saveThumbnail(id, thumb) {
    if (!contextAlive()) return false;
    try {
      const r = await chrome.runtime.sendMessage({ action: 'saveThumbnail', id, thumb });
      return !!(r && r.success && r.saved);
    } catch {
      return false;
    }
  }

  function deleteAnnotation(id) {
    return write('deleteAnnotation', { action: 'deleteAnnotation', id }, async () => {
      const result = await chrome.storage.local.get(['annotations']);
      await chrome.storage.local.set({ annotations: (result.annotations || []).filter(a => a.id !== id) });
    });
  }

  // --- Storage listeners ---

  function onAnnotationsChanged(cb) {
    chrome.storage.onChanged.addListener((changes, ns) => {
      if (ns === 'local' && changes.annotations) {
        cb(changes.annotations.newValue || []);
      }
    });
  }

  // --- Settings ---

  async function getScreenshotEnabled() {
    try {
      const r = await chrome.storage.local.get(['screenshotEnabled']);
      return r.screenshotEnabled !== undefined ? r.screenshotEnabled : true;
    } catch {
      return true;
    }
  }

  async function saveScreenshotEnabled(enabled) {
    try {
      await chrome.storage.local.set({ screenshotEnabled: enabled });
    } catch { /* ignore */ }
  }

  async function getToolbarPosition() {
    try {
      const r = await chrome.storage.local.get(['vibeToolbarPos']);
      return r.vibeToolbarPos || null;
    } catch {
      return null;
    }
  }

  async function saveToolbarPosition(pos) {
    try {
      await chrome.storage.local.set({ vibeToolbarPos: pos });
    } catch { /* ignore */ }
  }

  async function getToolbarCollapsed() {
    try {
      const r = await chrome.storage.local.get(['vibeToolbarCollapsed']);
      return !!r.vibeToolbarCollapsed;
    } catch {
      return false;
    }
  }

  async function saveToolbarCollapsed(collapsed) {
    try {
      await chrome.storage.local.set({ vibeToolbarCollapsed: collapsed });
    } catch { /* ignore */ }
  }

  async function getClearOnCopy() {
    try {
      const r = await chrome.storage.local.get(['vibeClearOnCopy']);
      return !!r.vibeClearOnCopy;
    } catch {
      return false;
    }
  }

  async function saveClearOnCopy(enabled) {
    try {
      await chrome.storage.local.set({ vibeClearOnCopy: enabled });
    } catch { /* ignore */ }
  }

  async function getBadgeColor() {
    try {
      const r = await chrome.storage.local.get(['vibeBadgeColor']);
      return r.vibeBadgeColor || '#d92d20';
    } catch {
      return '#d92d20';
    }
  }

  async function saveBadgeColor(color) {
    try {
      await chrome.storage.local.set({ vibeBadgeColor: color });
    } catch { /* ignore */ }
  }

  async function getOverlayHidden() {
    try {
      const r = await chrome.storage.local.get(['vibeOverlayHidden']);
      return !!r.vibeOverlayHidden;
    } catch {
      return false;
    }
  }

  async function saveOverlayHidden(hidden) {
    try {
      await chrome.storage.local.set({ vibeOverlayHidden: hidden });
    } catch { /* ignore */ }
  }

  async function getSkipDeleteConfirm() {
    try {
      const r = await chrome.storage.local.get(['vibeSkipDeleteConfirm']);
      return !!r.vibeSkipDeleteConfirm;
    } catch {
      return false;
    }
  }

  async function saveSkipDeleteConfirm(skip) {
    try {
      await chrome.storage.local.set({ vibeSkipDeleteConfirm: skip });
    } catch { /* ignore */ }
  }

  async function getCustomShortcut() {
    try {
      const r = await chrome.storage.local.get(['vibeCustomShortcut']);
      return r.vibeCustomShortcut || null;
    } catch {
      return null;
    }
  }

  async function saveCustomShortcut(shortcut) {
    try {
      await chrome.storage.local.set({ vibeCustomShortcut: shortcut });
    } catch { /* ignore */ }
  }

  async function getSelectionTool() {
    try {
      const r = await chrome.storage.local.get(['vibeSelectionTool']);
      return r.vibeSelectionTool || 'pick';
    } catch {
      return 'pick';
    }
  }

  async function saveSelectionTool(tool) {
    try {
      await chrome.storage.local.set({ vibeSelectionTool: tool });
    } catch { /* ignore */ }
  }

  return {
    checkServerStatus,
    clearStatusCache,
    isFileProtocol,
    loadAnnotations,
    loadSiteAnnotations,
    deleteAnnotations,
    saveThumbnail,
    contextAlive,
    isSameSite,
    getTabId,
    saveAnnotation,
    updateAnnotation,
    deleteAnnotation,
    onAnnotationsChanged,
    getScreenshotEnabled,
    saveScreenshotEnabled,
    getToolbarPosition,
    saveToolbarPosition,
    getToolbarCollapsed,
    saveToolbarCollapsed,
    getClearOnCopy,
    saveClearOnCopy,
    getBadgeColor,
    saveBadgeColor,
    getOverlayHidden,
    saveOverlayHidden,
    getSkipDeleteConfirm,
    saveSkipDeleteConfirm,
    getCustomShortcut,
    saveCustomShortcut,
    getSelectionTool,
    saveSelectionTool
  };
})();
