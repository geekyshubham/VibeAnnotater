// VibeAnnotater Background Service Worker

const EARLY_CONTENT_SCRIPTS = ["content/modules/event-guard.js"];
const CONTENT_SCRIPTS = [
  "content/modules/event-bus.js",
  "content/modules/styles.js",
  "content/modules/shadow-host.js",
  "content/modules/theme-manager.js",
  "content/modules/api-bridge.js",
  "content/modules/shadow-dom-utils.js",
  "content/modules/element-context.js",
  "content/modules/element-picker.js",
  "content/modules/prompt-format.js",
  "content/modules/selection.js",
  "content/modules/badge-manager.js",
  "content/modules/inspection-mode.js",
  "content/modules/annotation-popover.js",
  "content/modules/thumbnail.js",
  "content/modules/floating-toolbar.js",
  "content/content.js"
];

class VibeAnnotaterBackground {
  constructor() {
    this.apiServerUrl = 'http://127.0.0.1:3856'; // Updated to match external server
    this.apiConnected = false;
    // Annotation and thumbnail writes are read-modify-write on shared keys. Every tab's
    // content script asks this worker to do them, and they run here one at a time, so
    // concurrent saves and deletes from several tabs can't overwrite each other.
    this.storageQueue = Promise.resolve();
    this.init();
  }

  init() {

    // Set up event listeners
    this.setupInstallListener();
    this.setupMessageListener();
    this.setupTabListener();
    this.setupStorageListener();

    // Re-register content scripts for user-enabled sites
    this.restoreEnabledSites();

    // Start API server connection monitoring
    this.startAPIConnectionMonitoring();
  }

  setupInstallListener() {
    chrome.runtime.onInstalled.addListener((details) => {
        
      if (details.reason === 'install') {
        this.handleFirstInstall();
      } else if (details.reason === 'update') {
        this.handleUpdate(details.previousVersion);
      }
    });
  }

  async handleFirstInstall() {
    
    // Initialize storage with empty annotations array
    try {
      await chrome.storage.local.set({
        annotations: [],
        settings: {
          version: '0.1.0',
          firstInstall: Date.now(),
          apiEnabled: false
        }
      });
      
    } catch (error) {
      console.error('Error setting up initial storage:', error);
    }
  }

  async handleUpdate(previousVersion) {
    
    // Handle any migration logic here
    try {
      const currentVersion = chrome.runtime.getManifest().version;
      
      // Store update info for popup to display
      await chrome.storage.local.set({
        updateInfo: {
          hasUpdate: true,
          previousVersion,
          currentVersion,
          timestamp: Date.now(),
          changelog: this.getChangelogForVersion(currentVersion),
          releaseUrl: null
        }
      });
      
      // Set badge to notify user
      chrome.action.setBadgeText({ text: 'NEW' });
      chrome.action.setBadgeBackgroundColor({ color: '#d97757' }); // Vibe orange
      
      // Also update settings
      const result = await chrome.storage.local.get(['settings']);
      const settings = result.settings || {};
      
      settings.lastUpdate = Date.now();
      settings.previousVersion = previousVersion;
      
      await chrome.storage.local.set({ settings });
      
    } catch (error) {
      console.error('Error during update migration:', error);
    }
  }

  serial(fn) {
    const run = this.storageQueue.then(fn, fn);
    this.storageQueue = run.catch(() => {});
    return run;
  }

  setupMessageListener() {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      
      switch (request.action) {
        case 'getAnnotations':
          this.getAnnotations(request.url)
            .then(annotations => sendResponse({ success: true, annotations }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          break;
          
        case 'saveAnnotation':
          this.saveAnnotation(request.annotation)
            .then(() => sendResponse({ success: true }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          break;
          
        case 'deleteAnnotation':
          this.deleteAnnotation(request.id)
            .then(() => sendResponse({ success: true }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          break;
          
        case 'updateAnnotation':
          this.updateAnnotation(request.id, request.updates)
            .then(() => sendResponse({ success: true }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          break;
          
        case 'exportAnnotations':
          this.exportAnnotations(request.format)
            .then(data => sendResponse({ success: true, data }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          break;
          
        case 'checkMCPStatus':
          this.checkAPIConnectionStatus()
            .then(status => sendResponse({ success: true, status }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          break;
          
        case 'enableSite':
          this.enableSite(request.originPattern, request.tabId)
            .then(() => sendResponse({ success: true }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          break;

        case 'openPopupWithFocus':
          this.openPopupWithFocus(request.annotationId)
            .then(() => sendResponse({ success: true }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          break;
          
        case 'deleteAnnotations':
          this.deleteAnnotations(request.ids)
            .then(() => sendResponse({ success: true }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          break;

        case 'saveThumbnail':
          this.saveThumbnail(request.id, request.thumb)
            .then(saved => sendResponse({ success: true, saved }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          break;

        case 'getTabId':
          sendResponse({ success: true, tabId: sender.tab ? sender.tab.id : null });
          break;

        case 'forceMCPSync':
          this.forceAPISync()
            .then(result => sendResponse({ success: true, ...result }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          break;
          
        default:
          sendResponse({ success: false, error: 'Unknown action' });
      }
      
      return true; // Keep the message channel open for async response
    });
  }

  setupTabListener() {
    // Update badge when switching tabs
    chrome.tabs.onActivated.addListener(async (activeInfo) => {
      try {
        const tab = await chrome.tabs.get(activeInfo.tabId);
        if (await this.isSupportedUrl(tab.url)) {
          await this.updateBadge(tab.id, tab.url);
        } else {
          await this.clearBadge(tab.id);
        }
      } catch (error) {
        console.error('Error updating badge on tab activation:', error);
      }
    });

    // A pending "open this annotation" target dies with its tab
    chrome.tabs.onRemoved.addListener((tabId) => {
      chrome.storage.local.remove(`vibePendingTarget:${tabId}`).catch(() => {});
    });

    // Update badge when URL changes
    chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
      if (changeInfo.status === 'complete' && tab.url) {
        if (await this.isSupportedUrl(tab.url)) {
          await this.updateBadge(tabId, tab.url);
        } else {
          await this.clearBadge(tabId);
        }
      }
    });
  }

  setupStorageListener() {
    // Listen for storage changes to sync data
    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace === 'local' && changes.annotations) {
        this.onAnnotationsChanged(changes.annotations.newValue || []);
        this.pruneThumbnails().catch(() => {});
      }
    });
  }

  async onAnnotationsChanged(annotations) {
    // Update badges for all localhost tabs
    try {
      
      const tabs = await chrome.tabs.query({});
      const supportedTabs = [];
      for (const tab of tabs) {
        if (await this.isSupportedUrl(tab.url)) supportedTabs.push(tab);
      }

      for (const tab of supportedTabs) {
        // Use direct local storage update for immediate response
        await this.updateBadgeFromLocalStorage(tab.id, tab.url);
      }

      // Sync annotations to API server (in background)
      if (this.apiConnected) {
        this.syncAnnotationsToAPI(annotations).catch(() => {}); // Pending data is retried on reconnect.
      } else {
        await chrome.storage.local.set({ apiSyncPending: true });
      }
      
      
    } catch (error) {
      console.error('Error updating badges after storage change:', error);
    }
  }

  async syncAnnotationsToAPI(annotations) {
    try {
      if (!this.apiConnected) throw new Error('MCP server is offline; annotations are saved locally');
      
      // Use the new sync endpoint to replace all annotations
      const response = await fetch(`${this.apiServerUrl}/api/annotations/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ annotations })
      });
      
      if (!response.ok) {
        throw new Error(`API sync error: ${response.status}`);
      }
      
      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to sync annotations');
      }
      
      await chrome.storage.local.set({
        apiSyncPending: false,
        apiSyncError: null,
        apiLastSync: Date.now(),
        apiSyncCount: annotations.length
      });
      
      
    } catch (error) {
      this.apiConnected = false;
      console.info('API sync pending; annotations are saved locally:', error.message);
      
      await chrome.storage.local.set({
        apiSyncPending: true,
        apiSyncError: error.message,
        apiLastSync: Date.now()
      });
      
      throw error;
    }
  }

  async getAnnotations(url = null) {
    // Local storage works without the optional server and includes unsynced edits.
    if (!this.apiConnected) {
      const { annotations = [] } = await chrome.storage.local.get(['annotations']);
      return url ? annotations.filter(annotation => annotation.url === url) : annotations;
    }
    try {
      // Get annotations from API server
      let apiUrl = `${this.apiServerUrl}/api/annotations`;
      if (url) {
        apiUrl += `?url=${encodeURIComponent(url)}`;
      }
      
      
      const response = await fetch(apiUrl);
      
      if (!response.ok) {
        throw new Error(`API server error: ${response.status}`);
      }
      
      const result = await response.json();
      const annotations = result.annotations || [];
      
      
      return annotations;
    } catch (error) {
      this.apiConnected = false;
      console.info('API unavailable; reading annotations from local storage:', error.message);
      // Fallback to local storage if API fails
      const result = await chrome.storage.local.get(['annotations']);
      const annotations = result.annotations || [];
      
      
      if (url) {
        const filtered = annotations.filter(annotation => {
          const match = annotation.url === url;
          return match;
        });
        return filtered;
      }
      
      return annotations;
    }
  }

  async saveAnnotation(annotation) {
    try {
      // Save to local storage first
      await this.serial(async () => {
        const result = await chrome.storage.local.get(['annotations']);
        const annotations = result.annotations || [];

        const existingIndex = annotations.findIndex(a => a.id === annotation.id);
        if (existingIndex >= 0) {
          annotations[existingIndex] = annotation;
        } else {
          annotations.push(annotation);
        }

        await chrome.storage.local.set({ annotations });
      });
      
      // Also save to API server
      await this.saveAnnotationToAPI(annotation);
      
      
      // Force badge update for all tabs with this URL
      await this.updateBadgeForUrl(annotation.url);
      
    } catch (error) {
      console.error('Error saving annotation:', error);
      throw error;
    }
  }

  async saveAnnotationToAPI(annotation) {
    if (!this.apiConnected) return; // The storage listener retains the pending sync.
    try {
      const response = await fetch(`${this.apiServerUrl}/api/annotations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(annotation)
      });
      
      if (!response.ok) {
        throw new Error(`API server error: ${response.status}`);
      }
      
      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to save annotation to API');
      }
      
      
    } catch (error) {
      this.apiConnected = false;
      await chrome.storage.local.set({ apiSyncPending: true, apiSyncError: error.message });
      console.info('API unavailable; annotation saved locally:', error.message);
      // Don't throw - local storage save succeeded
    }
  }

  async deleteAnnotation(id) {
    try {
      const annotations = await this.serial(async () => {
        const result = await chrome.storage.local.get(['annotations', 'deletedAnnotationIds']);
        const all = result.annotations || [];
        const deletedIds = result.deletedAnnotationIds || [];

        // Track deletion so sync doesn't resurrect it from server
        if (!deletedIds.includes(id)) deletedIds.push(id);

        await chrome.storage.local.set({
          annotations: all.filter(annotation => annotation.id !== id),
          deletedAnnotationIds: deletedIds
        });
        return all;
      });

      // Also delete from API server
      try {
        if (this.apiConnected) await this.deleteAnnotationFromAPI(id);
      } catch (apiError) {
        console.info('API unavailable; annotation deleted locally:', apiError.message);
        // Don't throw - local deletion succeeded
      }

      // Find the deleted annotation's URL to update badge
      const deletedAnnotation = annotations.find(a => a.id === id);
      if (deletedAnnotation) {
        await this.updateBadgeForUrl(deletedAnnotation.url);
      }

      // Update badges for all localhost tabs
      await this.updateAllBadges();

    } catch (error) {
      console.error('Error deleting annotation:', error);
      throw error;
    }
  }

  // Deletes several annotations in one storage write (one change event for every tab)
  async deleteAnnotations(ids) {
    const want = new Set((Array.isArray(ids) ? ids : []).filter(id => typeof id === 'string' || typeof id === 'number'));
    if (!want.size) return;
    const removed = await this.serial(async () => {
      const result = await chrome.storage.local.get(['annotations', 'deletedAnnotationIds']);
      const all = result.annotations || [];
      const tombstones = new Set(result.deletedAnnotationIds || []);
      for (const id of want) tombstones.add(id);
      await chrome.storage.local.set({
        annotations: all.filter(a => !want.has(a.id)),
        deletedAnnotationIds: [...tombstones]
      });
      return all.filter(a => want.has(a.id));
    });

    if (this.apiConnected) {
      for (const a of removed) {
        try { await this.deleteAnnotationFromAPI(a.id); } catch { break; } // the next sync retries
      }
    }
    for (const url of new Set(removed.map(a => a.url))) await this.updateBadgeForUrl(url);
    await this.updateAllBadges();
  }

  // --- Thumbnails (hover previews) ---
  // One key per picture (vibeThumb:<id>) plus a small index, all written here under the queue.
  // Kept under a byte budget so pictures never crowd annotations out of storage.

  static THUMB_MAX_COUNT = 150;
  static THUMB_MAX_BYTES = 3 * 1024 * 1024;
  static THUMB_MAX_ONE = 400 * 1024;

  async saveThumbnail(id, thumb) {
    if ((typeof id !== 'string' && typeof id !== 'number') || !thumb || typeof thumb.src !== 'string') return false;
    const src = thumb.src;
    if (src.length > VibeAnnotaterBackground.THUMB_MAX_ONE || !/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(src)) return false;
    const w = Math.max(1, Math.min(2000, Math.round(Number(thumb.w) || 0)));
    const h = Math.max(1, Math.min(2000, Math.round(Number(thumb.h) || 0)));
    const key = `vibeThumb:${id}`;

    return this.serial(async () => {
      const r = await chrome.storage.local.get(['annotations', 'vibeThumbIndex']);
      // A capture that finishes after its annotation was deleted is dropped, not stored
      if (!(r.annotations || []).some(a => String(a.id) === String(id))) return false;
      const index = r.vibeThumbIndex && typeof r.vibeThumbIndex === 'object' ? r.vibeThumbIndex : {};
      index[id] = { at: Date.now(), bytes: src.length };

      const evict = (maxCount, maxBytes) => {
        const ids = Object.keys(index).sort((a, b) => index[a].at - index[b].at);
        let bytes = ids.reduce((n, k) => n + (index[k].bytes || 0), 0);
        const gone = [];
        while (ids.length && (ids.length > maxCount || bytes > maxBytes) && ids[0] !== String(id)) {
          const k = ids.shift();
          bytes -= index[k].bytes || 0;
          delete index[k];
          gone.push(`vibeThumb:${k}`);
        }
        return gone;
      };

      let gone = evict(VibeAnnotaterBackground.THUMB_MAX_COUNT, VibeAnnotaterBackground.THUMB_MAX_BYTES);
      try {
        if (gone.length) await chrome.storage.local.remove(gone);
        await chrome.storage.local.set({ [key]: { src, w, h, at: index[id].at }, vibeThumbIndex: index });
      } catch {
        // Out of quota: free half of the pictures and try once more
        gone = evict(Math.floor(Object.keys(index).length / 2), VibeAnnotaterBackground.THUMB_MAX_BYTES / 2);
        try {
          if (gone.length) await chrome.storage.local.remove(gone);
          await chrome.storage.local.set({ [key]: { src, w, h, at: index[id].at }, vibeThumbIndex: index });
        } catch {
          return false;
        }
      }
      return true;
    });
  }

  // Drops pictures whose annotation is gone (any path: View all, popover, MCP sync)
  async pruneThumbnails() {
    await this.serial(async () => {
      const r = await chrome.storage.local.get(['annotations', 'vibeThumbIndex']);
      const index = r.vibeThumbIndex && typeof r.vibeThumbIndex === 'object' ? r.vibeThumbIndex : {};
      const live = new Set((r.annotations || []).map(a => String(a.id)));
      const stale = Object.keys(index).filter(id => !live.has(id));
      if (!stale.length) return;
      for (const id of stale) delete index[id];
      await chrome.storage.local.remove(stale.map(id => `vibeThumb:${id}`));
      await chrome.storage.local.set({ vibeThumbIndex: index });
    });
  }

  async deleteAnnotationFromAPI(id) {
    try {
      const response = await fetch(`${this.apiServerUrl}/api/annotations/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      
      if (!response.ok) {
        throw new Error(`API delete error: ${response.status}`);
      }
      
      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to delete annotation from API');
      }
      
      console.log('[Background] Annotation deleted from API:', id);
    } catch (error) {
      this.apiConnected = false;
      await chrome.storage.local.set({ apiSyncPending: true, apiSyncError: error.message });
      throw error;
    }
  }

  async updateAnnotation(id, updates) {
    try {
      const { annotations, annotationIndex } = await this.serial(async () => {
        const result = await chrome.storage.local.get(['annotations']);
        const list = result.annotations || [];

        const index = list.findIndex(annotation => annotation.id === id);
        if (index === -1) {
          throw new Error('Annotation not found');
        }

        // Update the annotation
        list[index] = {
          ...list[index],
          ...updates,
          updated_at: new Date().toISOString()
        };

        await chrome.storage.local.set({ annotations: list });
        return { annotations: list, annotationIndex: index };
      });
      
      
      // Force badge update for this annotation's URL
      await this.updateBadgeForUrl(annotations[annotationIndex].url);
      
    } catch (error) {
      console.error('Error updating annotation:', error);
      throw error;
    }
  }

  async exportAnnotations(format = 'json') {
    try {
      const annotations = await this.getAnnotations();
      
      switch (format) {
        case 'json':
          return JSON.stringify(annotations, null, 2);
          
        case 'csv':
          return this.annotationsToCSV(annotations);
          
        case 'mcp':
          return this.annotationsToMCP(annotations);
          
        default:
          throw new Error('Unsupported export format');
      }
    } catch (error) {
      console.error('Error exporting annotations:', error);
      throw error;
    }
  }

  annotationsToCSV(annotations) {
    const headers = ['ID', 'URL', 'Comment', 'Status', 'Element', 'Created', 'Updated'];
    const rows = annotations.map(annotation => [
      annotation.id,
      annotation.url,
      `"${annotation.comment.replace(/"/g, '""')}"`,
      annotation.status,
      annotation.selector,
      annotation.created_at,
      annotation.updated_at
    ]);
    
    return [headers, ...rows].map(row => row.join(',')).join('\n');
  }

  annotationsToMCP(annotations) {
    // Format for MCP server consumption
    return {
      version: '1.0',
      exported_at: new Date().toISOString(),
      total_annotations: annotations.length,
      annotations: annotations.map(annotation => ({
        ...annotation,
        // Add any MCP-specific formatting here
        mcp_ready: true
      }))
    };
  }

  async updateBadge(tabId, url) {
    try {
      const annotations = await this.getAnnotations(url);
      const pendingCount = annotations.filter(a => a.status === 'pending').length;
      
      
      if (pendingCount > 0) {
        await chrome.action.setBadgeText({
          tabId: tabId,
          text: pendingCount.toString()
        });
        
        // Set badge color based on server status
        const badgeColor = this.apiConnected ? '#10b981' : '#FF7A00'; // Green if online, orange if offline
        await chrome.action.setBadgeBackgroundColor({
          tabId: tabId,
          color: badgeColor
        });
        
        await chrome.action.setTitle({
          tabId: tabId,
          title: `VibeAnnotater - ${pendingCount} pending annotation${pendingCount === 1 ? '' : 's'}`
        });
      } else {
        await this.clearBadge(tabId);
      }
    } catch (error) {
      console.error('Error updating badge:', error);
    }
  }

  // Direct badge update from local storage (bypasses API)
  async updateBadgeFromLocalStorage(tabId, url) {
    try {
      const result = await chrome.storage.local.get(['annotations']);
      const annotations = result.annotations || [];
      const urlAnnotations = annotations.filter(a => a.url === url);
      const pendingCount = urlAnnotations.filter(a => a.status === 'pending').length;
      
      
      if (pendingCount > 0) {
        await chrome.action.setBadgeText({
          tabId: tabId,
          text: pendingCount.toString()
        });
        
        // Set badge color based on server status
        const badgeColor = this.apiConnected ? '#10b981' : '#FF7A00'; // Green if online, orange if offline
        await chrome.action.setBadgeBackgroundColor({
          tabId: tabId,
          color: badgeColor
        });
        
        await chrome.action.setTitle({
          tabId: tabId,
          title: `VibeAnnotater - ${pendingCount} pending annotation${pendingCount === 1 ? '' : 's'}`
        });
      } else {
        await this.clearBadge(tabId);
      }
    } catch (error) {
      console.error('Error updating badge from local storage:', error);
    }
  }

  async clearBadge(tabId) {
    try {
      await chrome.action.setBadgeText({ tabId: tabId, text: '' });
      await chrome.action.setTitle({ 
        tabId: tabId, 
        title: 'VibeAnnotater' 
      });
    } catch (error) {
      console.error('Error clearing badge:', error);
    }
  }

  async updateBadgeForUrl(url) {
    try {
      const tabs = await chrome.tabs.query({ url: url });
      for (const tab of tabs) {
        // Use direct local storage update for immediate response
        await this.updateBadgeFromLocalStorage(tab.id, url);
      }
    } catch (error) {
      console.error('Error updating badge for URL:', url, error);
    }
  }

  async updateAllBadges() {
    try {
      const tabs = await chrome.tabs.query({});
      for (const tab of tabs) {
        if (await this.isSupportedUrl(tab.url)) {
          await this.updateBadge(tab.id, tab.url);
        }
      }
    } catch (error) {
      console.error('Error updating all badges:', error);
    }
  }

  async checkAPIConnectionStatus() {
    try {
      const response = await fetch(`${this.apiServerUrl}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(5000) // 5 second timeout
      });
      
      if (response.ok) {
        const data = await response.json();
        this.apiConnected = true;
        
        // Check version compatibility
        const extensionVersion = chrome.runtime.getManifest().version;
        let versionCompatible = true;
        let compatibilityMessage = null;
        
        if (data.minExtensionVersion) {
          const extensionParts = extensionVersion.split('.').map(Number);
          const minParts = data.minExtensionVersion.split('.').map(Number);
          
          for (let i = 0; i < 3; i++) {
            if ((extensionParts[i] || 0) < (minParts[i] || 0)) {
              versionCompatible = false;
              compatibilityMessage = `Extension update required. Minimum version: ${data.minExtensionVersion}`;
              break;
            }
            if ((extensionParts[i] || 0) > (minParts[i] || 0)) {
              break;
            }
          }
        }
        
        return {
          connected: true,
          server_url: this.apiServerUrl,
          server_version: data.version,
          server_status: data.status,
          version_compatible: versionCompatible,
          compatibility_message: compatibilityMessage,
          last_check: new Date().toISOString()
        };
      } else {
        this.apiConnected = false;
        return {
          connected: false,
          server_url: this.apiServerUrl,
          error: `Server returned ${response.status}`,
          last_check: new Date().toISOString()
        };
      }
    } catch (error) {
      this.apiConnected = false;
      return {
        connected: false,
        server_url: this.apiServerUrl,
        error: error.message,
        last_check: new Date().toISOString()
      };
    }
  }

  startAPIConnectionMonitoring() {
    // Check connection immediately
    this.checkAPIConnectionStatus().then(() => {
      // Update all badges after initial check
      this.updateAllBadges();
    });
    
    // Check connection every 10 seconds and update badges
    setInterval(async () => {
      const wasConnected = this.apiConnected;
      await this.checkAPIConnectionStatus();
      
      // Update badges when connection status changes
      if (wasConnected !== this.apiConnected) {
        await this.updateAllBadges();
      }
      
      // If server is online, smart sync annotations (bidirectional with conflict resolution)
      if (this.apiConnected) {
        await this.smartSyncAnnotations();
      }
    }, 10000);
  }

  async smartSyncAnnotations() {
    try {
      // Get server annotations first: the local read-merge-write below runs in the storage
      // queue, so a save or delete from a tab can't land between the read and the write
      const response = await fetch(`${this.apiServerUrl}/api/annotations`);
      if (!response.ok) return; // Skip sync on server error

      const serverResult = await response.json();
      const serverAnnotations = serverResult.annotations || [];

      const outcome = await this.serial(async () => {
      // Get local state
      const localResult = await chrome.storage.local.get(['annotations', 'deletedAnnotationIds']);
      const localAnnotations = localResult.annotations || [];
      const deletedIds = new Set(localResult.deletedAnnotationIds || []);

      // Build lookup maps
      const localMap = new Map(localAnnotations.map(a => [a.id, a]));
      const serverMap = new Map(serverAnnotations.map(a => [a.id, a]));
      const allIds = new Set([...localMap.keys(), ...serverMap.keys()]);

      const merged = [];
      let changed = false;

      for (const id of allIds) {
        // Skip anything the user explicitly deleted locally
        if (deletedIds.has(id)) {
          // If server still has it, we'll push the deletion below
          if (serverMap.has(id)) changed = true;
          continue;
        }

        const local = localMap.get(id);
        const server = serverMap.get(id);

        if (local && server) {
          // Both have it — most recent updated_at wins
          const lt = new Date(local.updated_at || local.created_at || 0).getTime();
          const st = new Date(server.updated_at || server.created_at || 0).getTime();
          if (st > lt) {
            merged.push(server);
            changed = true;
          } else {
            merged.push(local);
            if (lt > st) changed = true; // local is newer, need to push
          }
        } else if (local && !server) {
          // Local-only: new annotation created offline, push to server
          merged.push(local);
          changed = true;
        } else if (!local && server) {
          // Server-only: new annotation from MCP/Claude, pull to local
          merged.push(server);
          changed = true;
        }
      }

      if (!changed) {
        await chrome.storage.local.set({ apiSyncPending: false, apiSyncError: null });
        return null;
      }

      // Persist merged result locally
      await chrome.storage.local.set({
        annotations: merged,
        lastServerSync: Date.now()
      });
      return { merged, deletedIds, serverMap };
      });
      if (!outcome) return;
      const { merged, deletedIds, serverMap } = outcome;

      // Push merged result to server (full sync replace)
      await this.syncAnnotationsToAPI(merged);

      // Delete server-side tombstoned annotations
      for (const id of deletedIds) {
        if (serverMap.has(id)) {
          this.deleteAnnotationFromAPI(id).catch(() => {});
        }
      }

      // Prune tombstones: only keep IDs that the server still had
      // (others are already gone from both sides)
      // Tombstones added since the merge (a delete during this sync) are kept too.
      await this.serial(async () => {
        const now = (await chrome.storage.local.get(['deletedAnnotationIds'])).deletedAnnotationIds || [];
        const activeTombstones = now.filter(id => serverMap.has(id) || !deletedIds.has(id));
        await chrome.storage.local.set({ deletedAnnotationIds: activeTombstones });
      });

      console.log(`[Vibe] Sync complete — merged: ${merged.length} annotations`);

      // Update badges
      await this.updateAllBadges();

      // Notify content scripts to refresh
      try {
        const tabs = await chrome.tabs.query({});
        for (const tab of tabs) {
          if (await this.isSupportedUrl(tab.url)) {
            chrome.tabs.sendMessage(tab.id, { action: 'annotationsUpdated' }).catch(() => {});
          }
        }
      } catch { /* ignore */ }

    } catch (error) {
      this.apiConnected = false;
      await chrome.storage.local.set({ apiSyncPending: true, apiSyncError: error.message });
      console.info('API sync pending; annotations are saved locally:', error.message);
    }
  }


  isLocalhostUrl(url) {
    if (!url) return false;

    try {
      const urlObj = new URL(url);

      // Check localhost URLs
      if (urlObj.hostname === 'localhost' ||
          urlObj.hostname === '127.0.0.1' ||
          urlObj.hostname === '0.0.0.0') {
        return true;
      }

      // Check .local, .test, .localhost development domains
      if (urlObj.hostname.endsWith('.local') ||
          urlObj.hostname.endsWith('.test') ||
          urlObj.hostname.endsWith('.localhost')) {
        return true;
      }

      // Check file URLs - only allow HTML files
      if (urlObj.protocol === 'file:') {
        const path = urlObj.pathname.toLowerCase();
        const htmlExtensions = ['.html', '.htm'];

        // Allow .html/.htm files or files with no extension
        return htmlExtensions.some(ext => path.endsWith(ext)) ||
               (!path.includes('.') || path.endsWith('/'));
      }

      return false;
    } catch {
      return false;
    }
  }

  async isEnabledSite(url) {
    if (!url) return false;
    try {
      const origin = new URL(url).origin + '/*';
      const result = await chrome.storage.local.get(['vibeEnabledSites']);
      const sites = result.vibeEnabledSites || [];
      return sites.includes(origin);
    } catch {
      return false;
    }
  }

  async isSupportedUrl(url) {
    return this.isLocalhostUrl(url) || await this.isEnabledSite(url);
  }

  async restoreEnabledSites() {
    try {
      const result = await chrome.storage.local.get(['vibeEnabledSites']);
      const sites = result.vibeEnabledSites || [];
      for (const originPattern of sites) {
        // Only register if permission is still granted
        const has = await chrome.permissions.contains({ origins: [originPattern] });
        if (has) {
          await this.enableSite(originPattern, null);
        }
      }
    } catch (err) {
      console.error('Error restoring enabled sites:', err);
    }
  }

  async enableSite(originPattern, tabId) {
    // Register dynamic content scripts for this origin
    const scriptId = 'vibe-' + originPattern.replace(/[^a-zA-Z0-9]/g, '_');

    try {
      // Unregister first in case it already exists
      await chrome.scripting.unregisterContentScripts({ ids: [scriptId] }).catch(() => {});

      await chrome.scripting.unregisterContentScripts({ ids: [scriptId + '_early'] }).catch(() => {});

      await chrome.scripting.registerContentScripts([
        {
          id: scriptId + '_early',
          matches: [originPattern],
          js: EARLY_CONTENT_SCRIPTS,
          runAt: 'document_start',
          persistAcrossSessions: true
        },
        {
          id: scriptId,
          matches: [originPattern],
          js: CONTENT_SCRIPTS,
          runAt: 'document_idle',
          persistAcrossSessions: true
        }
      ]);
    } catch (err) {
      console.error('Failed to register content scripts:', err);
    }

    // Reload the tab so scripts inject cleanly
    if (tabId) {
      await chrome.tabs.reload(tabId);
    }
  }

  async openPopupWithFocus(annotationId) {
    try {
      // Since we can't programmatically open the popup in MV3,
      // we'll just store the focused annotation ID for when the popup is opened
      
      // The focusedAnnotationId is already stored by the content script
      // This method exists mainly for completeness and potential future use
      return true;
    } catch (error) {
      console.error('Error handling popup focus request:', error);
      throw error;
    }
  }

  async forceAPISync() {
    try {
      const status = await this.checkAPIConnectionStatus();
      if (!status.connected) throw new Error('MCP server is offline; annotations are saved locally');
      // Get all annotations from storage
      const result = await chrome.storage.local.get(['annotations']);
      const annotations = result.annotations || [];
      
      // Force sync to API
      await this.syncAnnotationsToAPI(annotations);
      
      
      return {
        count: annotations.length,
        message: `Synced ${annotations.length} annotations to API server`
      };
      
    } catch (error) {
      throw error;
    }
  }

  // Utility function for generating IDs
  generateId() {
    return 'vibe_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  getChangelogForVersion(version) {
    // Real changelog mapping for actual versions
    const changelogs = {
      '1.0.0': [
        'Initial release of VibeAnnotater',
        'Visual annotation system for localhost development',
        'MCP integration for AI coding agents',
        'Light/dark theme support with system preference detection'
      ],
      '1.0.1': [
        'Added Chrome Web Store download link',
        'Enhanced documentation for local file support (file:// URLs)',
        'Added step-by-step instructions for enabling local file access',
        'Improved error messages for file access permissions',
        'Backwards compatible with current server version'
      ],
      '1.0.2': [
        'Added support for .local, .test, and .localhost development domains',
        'WordPress development compatibility (*.local domains)',
        'Laravel Valet compatibility (*.test domains)',
        'Custom localhost setups (*.localhost domains)',
        'Expanded local development environment support'
      ],
      '1.0.3': [
        'Added HTTPS support for localhost development servers',
        'Support for https://localhost (Vite, Next.js, CRA with SSL)',
        'Support for https://127.0.0.1 and https://0.0.0.0',
        'HTTP transport now recommended over SSE for better stability',
        'Updated all setup instructions to promote HTTP transport first',
        'Compatible with mkcert and other local SSL setups'
      ],
      '1.1.0': [
        'Rich clipboard copy format with full element context for AI agents',
        'Floating toolbar with enhanced settings and improved UX'
      ],
      '1.2.0': [
        'Keyboard shortcut (Cmd+Shift+V / Ctrl+Shift+V) to toggle annotation mode',
        'Release notes opened automatically on extension update',
        'Clipboard copy now nudges AI agents with actionable instruction',
        'Badge color picker with 5 colors in toolbar settings',
        'Provisional pin shown immediately on element click',
        'Badges positioned at click point relative to element',
        'Popover anchored to cursor position for accurate placement',
        'Shadow DOM event containment prevents framework interference'
      ]
    };
    
    return changelogs[version] || ['Various improvements and bug fixes'];
  }
}

// Initialize the background service worker
const bg = new VibeAnnotaterBackground();

// Keyboard shortcut commands (chrome.commands)
chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command === 'toggle-annotate' && tab?.id && await bg.isSupportedUrl(tab.url)) {
    try {
      await chrome.tabs.sendMessage(tab.id, { action: 'toggleAnnotate' });
    } catch { /* Content script not loaded */ }
  }
});

// No onClicked handler — popup.html handles all interaction
