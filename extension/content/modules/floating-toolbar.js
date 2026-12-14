// Floating pill toolbar — always visible, bottom-right by default
// Draggable, collapsible, position persisted to storage
// Settings dropdown with theme toggle, MCP status, clear-on-copy

var VibeToolbar = (() => {
  let toolbarEl = null;
  let settingsDropdown = null;
  let viewAllPanel = null;
  let siteAnnotations = [];
  let siteRefreshTimer = null;
  let viewAllOutsideTimer = null;
  let viewAllOutsideOff = null;
  // Ids being deleted right now, kept out of refreshes so they don't flash back mid-delete
  const pendingDeleteIds = new Set();

  // The shadow root is open, so a page script can reach our controls, even detach one and call
  // .click() on it, which no capture guard sees. Handlers that act on annotations therefore
  // check the event itself: only real input or events we dispatched ourselves get through.
  const guard = (fn) => (e) => {
    if (e && !VibeEventGuard.isAllowed(e)) return;
    return fn(e);
  };
  // "What did I just copy": the preview card, and View all cards lit up after a copy
  let copyPreview = null;
  let copyPreviewTimer = null;
  let copyPreviewOutsideTimer = null;
  let copyPreviewOutsideOff = null;
  let justCopied = null;
  let justCopiedTimer = null;
  let activeRecordingCleanup = null;
  let isAnnotating = false;
  let isCollapsed = false;
  let serverOnline = false;
  let annotationCount = 0;
  let clearOnCopy = false;
  let screenshotEnabled = true;
  let badgeColor = '#4b5563';

  const BADGE_COLORS = ['#d92d20', '#18181b', '#2563eb', '#15803d', '#7c3aed'];

  const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
  const defaultShortcutHint = isMac ? '\u2318\u21E7,' : 'Ctrl+Shift+,';
  let shortcutHint = defaultShortcutHint;
  let customShortcut = null;

  const ICONS = {
    annotate: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>',
    stop: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="12" height="12" rx="1"/></svg>',
    copy: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    trash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
    settings: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    toolPick: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l7.07 17 2.51-7.39L21 11.07z"/></svg>',
    toolMulti: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/><path d="M17 3v6M14 6h6"/></svg>',
    toolBox: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="3 3"><rect x="3" y="4" width="18" height="16" rx="1"/></svg>',
    toolLasso: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17c-2.5-1.2-4-3.1-4-5.3C3 7.4 7 4 12 4s9 3.4 9 7.7-4 7.6-9 7.6c-1 0-2-.1-2.9-.4"/><circle cx="8" cy="18" r="1.6"/><path d="M8 19.6c0 1.2-.6 2-1.6 2.4"/></svg>',
    freeze: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M4.9 6l14.2 12M19.1 6 4.9 18"/><path d="m9 4 3 2 3-2M9 20l3-2 3 2"/></svg>',
    collapse: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>',
    // Vibe logo — actual icon (set dynamically in buildToolbar)
    logo: '',
    eyeOff: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M1 1l22 22"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/></svg>',
    // Theme icons
    sun: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>',
    moon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    system: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
    // Links
    github: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/></svg>',
    server: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>',
    camera: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
    keyboard: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/></svg>',
    newspaper: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/></svg>',
    palette: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r="0.5" fill="currentColor"/><circle cx="17.5" cy="10.5" r="0.5" fill="currentColor"/><circle cx="8.5" cy="7.5" r="0.5" fill="currentColor"/><circle cx="6.5" cy="12" r="0.5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.5-.7 1.5-1.5 0-.4-.1-.7-.4-1-.3-.3-.4-.7-.4-1 0-.8.7-1.5 1.5-1.5H16c3.3 0 6-2.7 6-6 0-5.5-4.5-10-10-10z"/></svg>',
    rocket: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>',
    back: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    clipboard: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    check: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    chevronRight: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>',
    list: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    arrowUpRight: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M7 7h10v10"/></svg>',
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>'
  };

  const THEME_ICONS = { light: ICONS.sun, dark: ICONS.moon, system: ICONS.system };
  const THEME_CYCLE = ['light', 'dark', 'system'];

  async function init() {
    const root = VibeShadowHost.getRoot();
    if (!root) return;

    isCollapsed = await VibeAPI.getToolbarCollapsed();
    clearOnCopy = await VibeAPI.getClearOnCopy();
    screenshotEnabled = await VibeAPI.getScreenshotEnabled();
    badgeColor = await VibeAPI.getBadgeColor();
    applyBadgeColor(badgeColor);
    customShortcut = await VibeAPI.getCustomShortcut();
    if (customShortcut) shortcutHint = formatShortcut(customShortcut);
    await refreshServerStatus();

    buildToolbar(root);
    await restorePosition();
    await refreshSiteAnnotations();
    resumePendingTarget();

    // Listen for events
    VibeEvents.on('inspection:started', () => { isAnnotating = true; updateUI(); });
    VibeEvents.on('inspection:stopped', () => { isAnnotating = false; updateUI(); });
    VibeEvents.on('inspection:toolChanged', updateUI);
    VibeEvents.on('inspection:freezeChanged', updateUI);
    VibeEvents.on('badges:rendered', ({ total }) => { annotationCount = total; updateUI(); scheduleSiteRefresh(); });
    VibeEvents.on('annotations:cleared', () => { annotationCount = 0; updateUI(); scheduleSiteRefresh(); });
    // Annotations on other pages (or other tabs) change storage too
    VibeAPI.onAnnotationsChanged(scheduleSiteRefresh);
    VibeEvents.on('extension:invalidated', showReloadNotice);
    window.addEventListener('resize', hidePeek);

    // Periodic server status check
    setInterval(refreshServerStatus, 10000);
  }

  function buildToolbar(root) {
    const logoUrl = chrome.runtime.getURL('assets/icons/icon-hq.png');
    ICONS.logo = `<img src="${logoUrl}" style="pointer-events:none;">`;

    toolbarEl = document.createElement('div');
    toolbarEl.className = 'vibe-toolbar' + (isCollapsed ? ' collapsed' : '');

    toolbarEl.innerHTML = `
      <button class="vibe-toolbar-btn vibe-tb-collapse" title="${isCollapsed ? 'Expand' : 'Collapse'}">
        ${isCollapsed ? ICONS.logo : ICONS.collapse}
        <span class="vibe-toolbar-tip">${isCollapsed ? 'Expand' : 'Collapse'}</span>
      </button>
      <div class="vibe-toolbar-inner">
        <div class="vibe-toolbar-divider"></div>
        <button class="vibe-toolbar-btn vibe-tb-annotate" aria-label="Annotate">
          ${ICONS.annotate}
          <span class="vibe-toolbar-tip">Annotate</span>
        </button>
        <div class="vibe-toolbar-tools" role="group" aria-label="Selection tools">
          <button class="vibe-toolbar-btn vibe-tb-tool" data-tool="pick" aria-label="Pick">${ICONS.toolPick}<span class="vibe-toolbar-tip">Pick <kbd>V</kbd></span></button>
          <button class="vibe-toolbar-btn vibe-tb-tool" data-tool="multi" aria-label="Multi-select">${ICONS.toolMulti}<span class="vibe-toolbar-tip">Multi-select <kbd>M</kbd></span></button>
          <button class="vibe-toolbar-btn vibe-tb-tool" data-tool="box" aria-label="Box select">${ICONS.toolBox}<span class="vibe-toolbar-tip">Box select <kbd>B</kbd></span></button>
          <button class="vibe-toolbar-btn vibe-tb-tool" data-tool="lasso" aria-label="Lasso select">${ICONS.toolLasso}<span class="vibe-toolbar-tip">Lasso <kbd>L</kbd></span></button>
          <button class="vibe-toolbar-btn vibe-tb-freeze" aria-label="Freeze hover">${ICONS.freeze}<span class="vibe-toolbar-tip">Freeze hover <kbd>F</kbd></span></button>
          <div class="vibe-toolbar-divider"></div>
        </div>
        <button class="vibe-toolbar-btn vibe-tb-viewall" aria-label="View all annotations on this site" aria-haspopup="dialog" aria-expanded="false">
          ${ICONS.list}
          <span class="vibe-toolbar-tip">View all</span>
        </button>
        <button class="vibe-toolbar-btn vibe-tb-copy" aria-label="Copy every annotation on this site as a prompt" disabled>
          ${ICONS.copy}
          <span class="vibe-toolbar-tip">Copy all as prompt</span>
        </button>
        <button class="vibe-toolbar-btn vibe-tb-delete" aria-label="Delete all annotations on this page" disabled>
          ${ICONS.trash}
          <span class="vibe-toolbar-tip">Delete all on this page</span>
        </button>
        <div class="vibe-toolbar-drag-handle" aria-hidden="true"></div>
        <button class="vibe-toolbar-btn vibe-tb-settings" aria-label="Settings">
          ${ICONS.settings}
          <span class="vibe-toolbar-tip">Settings</span>
        </button>
      </div>
    `;

    root.appendChild(toolbarEl);
    wireButtons();
    setupDrag();
    updateUI();
  }

  function wireButtons() {
    // Collapse/expand
    toolbarEl.querySelector('.vibe-tb-collapse').addEventListener('click', toggleCollapse);

    // Annotate toggle
    toolbarEl.querySelector('.vibe-tb-annotate').addEventListener('click', () => {
      if (isAnnotating) {
        VibeEvents.emit('inspection:stop');
      } else {
        VibeEvents.emit('inspection:start');
      }
    });

    // Selection tools
    toolbarEl.querySelectorAll('.vibe-tb-tool').forEach(btn => {
      btn.addEventListener('click', () => {
        VibeEvents.emit('inspection:setTool', { tool: btn.dataset.tool });
        btn.blur();
      });
    });
    toolbarEl.querySelector('.vibe-tb-freeze').addEventListener('click', (e) => {
      VibeEvents.emit('inspection:toggleFreeze');
      e.currentTarget.blur();
    });

    // View all (every page on this site)
    toolbarEl.querySelector('.vibe-tb-viewall').addEventListener('click', guard((e) => {
      e.stopPropagation();
      toggleViewAll();
    }));

    // Copy all: every annotation on this site, grouped by page
    toolbarEl.querySelector('.vibe-tb-copy').addEventListener('click', guard(async () => {
      if (await copyAnnotations(await VibeAPI.loadSiteAnnotations())) showCopyFeedback();
    }));

    // Delete all on this page: exactly the annotations the dialog was about
    toolbarEl.querySelector('.vibe-tb-delete').addEventListener('click', guard(async () => {
      const root = VibeShadowHost.getRoot();
      if (!root) return;
      const annotations = await VibeAPI.loadAnnotations();
      if (!annotations.length) return;

      const skip = await VibeAPI.getSkipDeleteConfirm();
      if (!skip) {
        const confirmed = await showDeleteConfirm(root, {
          title: 'Delete all on this page?',
          msg: 'All annotations on this page will be permanently deleted. Annotations on other pages are kept.'
        });
        if (!confirmed) return;
      }
      await deleteAnnotations(annotations);
    }));

    // Settings
    toolbarEl.querySelector('.vibe-tb-settings').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSettings();
    });
  }

  // Copies annotations as one prompt and shows what went in: pins on this page pulse and
  // their elements outline, and View all lights up the copied cards (or, when View all is
  // closed or the copy clears them, a preview card lists each copied element).
  // With "Clear after copy" on, deletes what was copied.
  async function copyAnnotations(list) {
    if (!list || !list.length) return false;
    const snapshot = list.slice();
    const copied = await VibePrompt.copy(VibePrompt.formatAll(snapshot));
    if (!copied) return false;
    const ids = snapshot.map(a => a.id);
    let thumbsRead = null;
    if (viewAllPanel && !clearOnCopy) {
      markJustCopied(ids);
    } else {
      closeViewAll();
      thumbsRead = showCopyPreview(snapshot, clearOnCopy);
    }
    if (!clearOnCopy) VibeBadgeManager.flash(ids);
    if (clearOnCopy) {
      // The preview keeps their pictures; read them before deleting drops them from storage
      await thumbsRead;
      await deleteAnnotations(snapshot);
    }
    return true;
  }

  // Lights up the copied cards in place, so focus and the clicked button stay put
  function markJustCopied(ids) {
    justCopied = new Set(ids.map(String));
    clearTimeout(justCopiedTimer);
    viewAllPanel?.querySelectorAll('.vibe-va-card').forEach(card => {
      card.classList.remove('just-copied');
      if (justCopied.has(card.dataset.id)) {
        void card.offsetWidth; // restart the highlight
        card.classList.add('just-copied');
      }
    });
    justCopiedTimer = setTimeout(() => {
      justCopied = null;
      viewAllPanel?.querySelectorAll('.vibe-va-card.just-copied').forEach(c => c.classList.remove('just-copied'));
    }, 1800);
  }

  // --- Copied preview ---

  // A short element label for a preview: tag#id or tag.class, its text, and a member count
  function elementPreview(a) {
    const members = Array.isArray(a.elements) && a.elements.length > 1 ? a.elements : null;
    const ec = (members ? members[0] : a.element_context) || {};
    const tag = ec.tag || 'element';
    const selector = members ? members[0].selector : a.selector;
    const last = String(selector || '').trim().split(/[\s>+~]+/).pop() || '';
    const id = /#([A-Za-z][\w-]*)/.exec(last)?.[1];
    const cls = (ec.classes || []).filter(c => typeof c === 'string').slice(0, 2);
    let label = tag + (id ? '#' + id : cls.length ? '.' + cls.join('.') : '');
    if (label.length > 40) label = label.slice(0, 40) + '…';
    const text = String(ec.text || '').replace(/\s+/g, ' ').trim();
    return {
      label,
      extra: members ? members.length - 1 : 0,
      text: text.length > 48 ? text.slice(0, 48) + '…' : text
    };
  }

  // Returns a promise that resolves once the copied annotations' pictures have been read
  function showCopyPreview(list, cleared) {
    closeCopyPreview();
    closeSettings();
    const pages = VibePrompt.ordered(list);
    const byId = new Map(list.map(a => [String(a.id), a]));
    const here = window.location.href;
    const total = list.length;

    const rows = pages.map(p => {
      const head = pages.length > 1
        ? `<div class="vibe-cp-page"><span class="vibe-va-path">${escapeHTML(routeLabel(p.url))}</span>${p.url === here ? '<span class="vibe-va-here">This page</span>' : ''}</div>`
        : '';
      return head + p.items.map(({ annotation: a, n }) => {
        const { label, extra, text } = elementPreview(a);
        const comment = (a.comment || '').trim().split('\n')[0];
        // Cleared rows can't be opened, but stay focusable so the keyboard can still peek
        const attrs = cleared
          ? 'tabindex="0"'
          : `role="button" tabindex="0" title="${a.url === here ? 'Show this element' : 'Open its page'}"`;
        return `
          <div class="vibe-cp-row" data-id="${escapeAttr(String(a.id))}" data-n="${n}" ${attrs}>
            <span class="vibe-cp-num" title="Request ${n} in the prompt">${n}</span>
            <div class="vibe-cp-main">
              <div class="vibe-cp-el">
                <code>${escapeHTML(label)}</code>${extra ? `<span class="vibe-cp-extra">+${extra}</span>` : ''}
                ${text ? `<span class="vibe-cp-text">“${escapeHTML(text)}”</span>` : ''}
              </div>
              <div class="vibe-cp-comment${comment ? '' : ' empty'}">${escapeHTML(comment || 'No comment')}</div>
            </div>
          </div>`;
      }).join('');
    }).join('');

    const rect = toolbarEl.getBoundingClientRect();
    const inLowerHalf = rect.top > window.innerHeight / 2;
    const room = inLowerHalf ? rect.top : window.innerHeight - rect.bottom;
    copyPreview = document.createElement('div');
    copyPreview.className = 'vibe-settings-dropdown vibe-copied' + (inLowerHalf ? ' above' : '');
    copyPreview.setAttribute('role', 'status');
    copyPreview.setAttribute('aria-label', `Copied ${total} request${total === 1 ? '' : 's'}`);
    copyPreview.style.setProperty('--va-list-max', `${Math.max(120, Math.min(320, Math.round(room - 90)))}px`);
    const meta = [];
    if (pages.length > 1) meta.push(`${pages.length} pages`);
    if (cleared) meta.push('cleared from list');
    copyPreview.innerHTML = `
      <div class="vibe-settings-header">
        <div>
          <span class="vibe-cp-check">${ICONS.check}</span>
          <span class="vibe-settings-title">Copied ${total} request${total === 1 ? '' : 's'}</span>
          <span class="vibe-settings-version">${escapeHTML(meta.join(' · '))}</span>
        </div>
        <button class="vibe-theme-btn vibe-cp-close" type="button" aria-label="Close">${ICONS.close}</button>
      </div>
      <div class="vibe-settings-body vibe-cp-body">${rows}</div>
    `;
    copyPreview.addEventListener('click', (e) => e.stopPropagation());
    toolbarEl.appendChild(copyPreview);
    const panel = copyPreview;

    panel.querySelector('.vibe-cp-close').addEventListener('click', guard(closeCopyPreview));
    panel.querySelector('.vibe-cp-body').addEventListener('scroll', hidePeek, { passive: true });
    panel.addEventListener('keydown', guard((e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (peekEl) { hidePeek(); return; }
      closeCopyPreview();
      toolbarEl.querySelector('.vibe-tb-copy')?.focus();
    }));

    // Read the pictures now: "Clear after copy" deletes the annotations (and pictures) next
    const thumbs = Promise.all(list.map(async a => [String(a.id), await VibeThumb.get(a.id)]))
      .then(entries => new Map(entries.filter(([, t]) => t)));
    panel.querySelectorAll('.vibe-cp-row').forEach(row => {
      const a = byId.get(row.dataset.id);
      if (a) attachPeek(row, a, { n: +row.dataset.n, live: !cleared, thumbs });
    });
    panel.querySelectorAll('.vibe-cp-row[role="button"]').forEach(row => {
      const a = byId.get(row.dataset.id);
      if (!a) return;
      const go = () => { closeCopyPreview(); focusAnnotation(a); };
      row.addEventListener('click', guard(go));
      row.addEventListener('keydown', guard((e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
      }));
      // Hovering a row points at its element when it is on this page
      if (a.url === here) row.addEventListener('mouseenter', guard(() => VibeBadgeManager.flash([a.id])));
    });

    // Stays while hovered or focused; otherwise fades out on its own
    const busy = () => panel.matches(':hover') || panel.contains(VibeShadowHost.getRoot()?.activeElement);
    const arm = (ms) => {
      clearTimeout(copyPreviewTimer);
      copyPreviewTimer = setTimeout(() => { if (copyPreview === panel && !busy()) closeCopyPreview(); }, ms);
    };
    panel.addEventListener('mouseenter', guard(() => clearTimeout(copyPreviewTimer)));
    panel.addEventListener('focusin', guard(() => clearTimeout(copyPreviewTimer)));
    panel.addEventListener('mouseleave', guard(() => arm(2500)));
    panel.addEventListener('focusout', guard((e) => { if (!panel.contains(e.relatedTarget)) arm(2500); }));
    arm(7000);

    copyPreviewOutsideTimer = setTimeout(() => {
      copyPreviewOutsideTimer = null;
      copyPreviewOutsideOff = VibeEventGuard.listen('click', (e) => {
        const t = e.composedPath ? e.composedPath()[0] : e.target;
        if (copyPreview && t && t.nodeType === 1 && copyPreview.contains(t)) return;
        closeCopyPreview();
      });
    }, 0);
    return thumbs;
  }

  // --- Hover peek: a thumbnail and the details of one annotation ---

  let peekEl = null;
  let peekTimer = null;
  let peekToken = 0;
  let peekOwner = null;

  // opts.n: request number in the prompt; opts.live: annotation still exists (may be captured);
  // opts.thumbs: promise of a Map of pictures read before a "Clear after copy" deleted them.
  // hoverEl gets the mouse handlers, focusEl the keyboard ones (the card vs its open button).
  function attachPeek(hoverEl, a, opts = {}, focusEl = hoverEl) {
    const show = guard(() => {
      clearTimeout(peekTimer);
      peekTimer = setTimeout(() => showPeek(hoverEl, focusEl, a, opts), 200);
    });
    const hide = guard(hidePeek);
    hoverEl.addEventListener('mouseenter', show);
    hoverEl.addEventListener('mouseleave', hide);
    hoverEl.addEventListener('mousedown', hide);
    focusEl.addEventListener('focus', show);
    focusEl.addEventListener('blur', hide);
  }

  async function findThumb(a, opts) {
    const id = String(a.id);
    if (opts.thumbs) {
      const early = (await opts.thumbs).get(id);
      if (early) return early;
    }
    const stored = await VibeThumb.get(id);
    if (stored) return stored;
    // None stored yet (an older annotation): capture it now if its element is on this page
    if (opts.live !== false && a.url === window.location.href) return VibeThumb.captureAnnotation(a);
    return null;
  }

  async function showPeek(anchor, describedEl, a, opts) {
    const root = VibeShadowHost.getRoot();
    if (!root || !anchor.isConnected) return;
    const token = ++peekToken;
    if (!peekEl) {
      peekEl = document.createElement('div');
      peekEl.className = 'vibe-peek';
      peekEl.id = 'vibe-peek';
      peekEl.setAttribute('role', 'tooltip');
      root.appendChild(peekEl);
    }
    const { label, extra, text } = elementPreview(a);
    const comment = (a.comment || '').trim();
    const changes = a.pending_changes ? Object.keys(a.pending_changes).length : 0;
    const meta = [routeLabel(a.url)];
    if (changes) meta.push(`${changes} design change${changes === 1 ? '' : 's'}`);
    peekEl.innerHTML = `
      <div class="vibe-peek-shot"><div class="vibe-peek-empty">Loading preview…</div></div>
      <div class="vibe-peek-info">
        <div class="vibe-peek-el">
          ${opts.n ? `<span class="vibe-cp-num">${opts.n}</span>` : ''}
          <code>${escapeHTML(label)}</code>${extra ? `<span class="vibe-cp-extra">+${extra} more</span>` : ''}
        </div>
        ${text ? `<div class="vibe-peek-text">“${escapeHTML(text)}”</div>` : ''}
        <div class="vibe-peek-comment${comment ? '' : ' empty'}">${escapeHTML(comment || 'No comment')}</div>
        <div class="vibe-peek-meta">${escapeHTML(meta.join(' · '))}</div>
      </div>`;
    if (!positionPeek(anchor)) return;
    peekEl.classList.add('open');
    peekOwner = describedEl;
    describedEl.setAttribute('aria-describedby', 'vibe-peek');

    const thumb = await findThumb(a, opts);
    if (token !== peekToken || !peekEl) return;
    const shot = peekEl.querySelector('.vibe-peek-shot');
    if (thumb) {
      const img = document.createElement('img');
      img.alt = `Preview of ${label}`;
      img.src = thumb.src; // always a data:image/ URL (checked by VibeThumb)
      img.addEventListener('load', () => { if (token === peekToken) positionPeek(anchor); }, { once: true });
      shot.replaceChildren(img);
    } else {
      shot.firstElementChild.textContent = a.url === window.location.href
        ? 'No preview: this element is not on the page right now.'
        : 'No preview yet. It is captured the next time you open this page.';
    }
    positionPeek(anchor);
  }

  // Beside the panel (left, else right), level with the row. On a narrow window it goes above
  // or below the panel instead, and if there is no room anywhere it stays hidden rather than
  // covering the list. Returns false when hidden.
  function positionPeek(anchor) {
    if (!peekEl || !anchor.isConnected) return false;
    const panel = anchor.closest('.vibe-settings-dropdown') || anchor;
    const pr = panel.getBoundingClientRect();
    const rr = anchor.getBoundingClientRect();
    const w = peekEl.offsetWidth;
    const h = peekEl.offsetHeight;
    const gap = 10;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left;
    let top;
    if (pr.left - gap - 8 >= w) {
      left = pr.left - gap - w;
    } else if (vw - pr.right - gap - 8 >= w) {
      left = pr.right + gap;
    }
    if (left !== undefined) {
      top = Math.max(8, Math.min(rr.top - 8, vh - h - 8));
    } else {
      left = Math.max(8, Math.min(pr.right - w, vw - w - 8));
      if (vh - pr.bottom - gap - 8 >= h) top = pr.bottom + gap;
      else if (pr.top - gap - 8 >= h) top = pr.top - gap - h;
      else { hidePeek(); return false; }
    }
    peekEl.style.left = `${left}px`;
    peekEl.style.top = `${top}px`;
    return true;
  }

  function hidePeek() {
    clearTimeout(peekTimer);
    peekToken++;
    if (peekOwner) { peekOwner.removeAttribute('aria-describedby'); peekOwner = null; }
    if (peekEl) { peekEl.remove(); peekEl = null; }
  }

  function closeCopyPreview() {
    hidePeek();
    clearTimeout(copyPreviewTimer);
    clearTimeout(copyPreviewOutsideTimer);
    copyPreviewTimer = copyPreviewOutsideTimer = null;
    if (copyPreviewOutsideOff) { copyPreviewOutsideOff(); copyPreviewOutsideOff = null; }
    if (copyPreview) { copyPreview.remove(); copyPreview = null; }
  }

  // Deletes annotations from any page. Ones on this page clear their pins right away;
  // the rest just leave storage.
  async function deleteAnnotations(list) {
    if (!VibeAPI.contextAlive()) return; // extension reloaded under this page: the banner asks for a reload
    const here = window.location.href;
    const ids = new Set(list.map(a => a.id));
    const onPage = list.filter(a => a.url === here);
    for (const id of ids) pendingDeleteIds.add(id);
    siteAnnotations = siteAnnotations.filter(a => !ids.has(a.id));
    // This page's pins go (and their previewed styles revert) right away. The delete below is
    // one storage write, so content.js skips exactly one storage event for it.
    if (onPage.length) VibeEvents.emit('annotations:removed', { annotations: onPage });
    updateUI();
    if (viewAllPanel) renderViewAll();
    try {
      await VibeAPI.deleteAnnotations([...ids]);
    } finally {
      for (const id of ids) pendingDeleteIds.delete(id);
      scheduleSiteRefresh();
    }
  }

  function scheduleSiteRefresh() {
    clearTimeout(siteRefreshTimer);
    siteRefreshTimer = setTimeout(refreshSiteAnnotations, 120);
  }

  // Refreshes run on every pin render, so View all re-renders only when the list really changed
  // (a re-render would close an open preview and move focus for nothing)
  let siteSignature = '';
  async function refreshSiteAnnotations() {
    const all = await VibeAPI.loadSiteAnnotations();
    siteAnnotations = pendingDeleteIds.size ? all.filter(a => !pendingDeleteIds.has(a.id)) : all;
    const sig = JSON.stringify(siteAnnotations.map(a => [a.id, a.url, a.updated_at, a.comment]));
    const changed = sig !== siteSignature;
    siteSignature = sig;
    updateUI();
    if (viewAllPanel && (changed || !viewAllPanel.firstChild)) renderViewAll();
  }

  // The extension was reloaded or replaced while this page stayed open, so this copy of
  // VibeAnnotater can no longer save. Say so plainly, instead of failing silently.
  function showReloadNotice() {
    const root = VibeShadowHost.getRoot();
    if (!root || root.querySelector('.vibe-reload-notice')) return;
    closeViewAll();
    closeCopyPreview();
    closeSettings();
    const el = document.createElement('div');
    el.className = 'vibe-reload-notice';
    el.setAttribute('role', 'alert');
    el.innerHTML = `
      <div class="vibe-reload-text">
        <strong>VibeAnnotater was updated.</strong>
        Reload this page to keep annotating. Copy any comment you haven't saved first.
      </div>
      <button class="vibe-btn vibe-btn-primary vibe-reload-btn" type="button">Reload page</button>`;
    el.querySelector('.vibe-reload-btn').addEventListener('click', guard(() => window.location.reload()));
    root.appendChild(el);
  }

  // --- View all panel ---

  function toggleViewAll() {
    if (viewAllPanel) closeViewAll();
    else openViewAll();
  }

  function openViewAll() {
    closeSettings();
    closeCopyPreview();
    closeViewAll();
    const rect = toolbarEl.getBoundingClientRect();
    const inLowerHalf = rect.top > window.innerHeight / 2;
    // Fit the list in the room between the toolbar and the viewport edge it opens toward
    const room = inLowerHalf ? rect.top : window.innerHeight - rect.bottom;
    const listMax = Math.max(140, Math.min(460, Math.round(room - 90)));
    viewAllPanel = document.createElement('div');
    viewAllPanel.className = 'vibe-settings-dropdown vibe-viewall' + (inLowerHalf ? ' above' : '');
    viewAllPanel.setAttribute('role', 'dialog');
    viewAllPanel.setAttribute('aria-label', `All annotations on ${siteLabel()}`);
    viewAllPanel.style.setProperty('--va-list-max', `${listMax}px`);
    viewAllPanel.addEventListener('click', (e) => e.stopPropagation());
    viewAllPanel.addEventListener('keydown', guard((e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (peekEl) { hidePeek(); return; }
      closeViewAll();
      toolbarEl.querySelector('.vibe-tb-viewall')?.focus();
    }));
    toolbarEl.appendChild(viewAllPanel);
    const btn = toolbarEl.querySelector('.vibe-tb-viewall');
    btn?.classList.add('active');
    btn?.setAttribute('aria-expanded', 'true');
    renderViewAll();
    refreshSiteAnnotations();
    // Next tick, so the click that opened the panel doesn't close it. Guarded listener:
    // ignores synthetic page clicks and also hears clicks inside our own UI.
    viewAllOutsideTimer = setTimeout(() => {
      viewAllOutsideTimer = null;
      viewAllOutsideOff = VibeEventGuard.listen('click', onViewAllOutsideClick);
    }, 0);
  }

  function closeViewAll() {
    hidePeek();
    clearTimeout(viewAllOutsideTimer);
    viewAllOutsideTimer = null;
    if (viewAllOutsideOff) { viewAllOutsideOff(); viewAllOutsideOff = null; }
    if (viewAllPanel) {
      viewAllPanel.remove();
      viewAllPanel = null;
    }
    const btn = toolbarEl?.querySelector('.vibe-tb-viewall');
    btn?.classList.remove('active');
    btn?.setAttribute('aria-expanded', 'false');
  }

  function onViewAllOutsideClick(e) {
    if (!viewAllPanel) return;
    const t = e.composedPath ? e.composedPath()[0] : e.target;
    if (t && t.nodeType === 1) {
      if (viewAllPanel.contains(t)) return;
      // Its own button toggles it; a delete confirm opened from it must not close it
      if (t.closest('.vibe-tb-viewall, .vibe-confirm-backdrop')) return;
    }
    closeViewAll();
  }

  // Pages on this site that have annotations: this page first, then by first annotation
  function siteGroups() {
    const here = window.location.href;
    const sorted = siteAnnotations.slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const map = new Map();
    for (const a of sorted) {
      if (!map.has(a.url)) map.set(a.url, []);
      map.get(a.url).push(a);
    }
    const groups = [...map.entries()].map(([url, items]) => ({ url, items, current: url === here }));
    groups.sort((a, b) => (b.current ? 1 : 0) - (a.current ? 1 : 0));
    return groups;
  }

  function routeLabel(url) {
    try {
      const u = new URL(url);
      return (u.pathname || '/') + u.search + u.hash;
    } catch {
      return url;
    }
  }

  function siteLabel() {
    return window.location.protocol === 'file:' ? 'Local files' : window.location.host;
  }

  // Where keyboard focus is inside the panel, as a selector that still matches after a re-render
  const FOCUS_CLASSES = ['vibe-va-open', 'vibe-va-del', 'vibe-va-route', 'vibe-va-copy-page', 'vibe-va-clear', 'vibe-va-copy-all', 'vibe-va-delete-all'];
  function focusSelector() {
    const active = VibeShadowHost.getRoot()?.activeElement;
    if (!active || !viewAllPanel || !viewAllPanel.contains(active)) return null;
    const cls = FOCUS_CLASSES.find(c => active.classList.contains(c));
    if (!cls) return null;
    const card = active.closest('.vibe-va-card');
    const group = active.closest('.vibe-va-group');
    if (card) return `.vibe-va-card[data-id="${CSS.escape(card.dataset.id)}"] .${cls}`;
    if (group) return `.vibe-va-group[data-url="${CSS.escape(group.dataset.url)}"] .${cls}`;
    return `.${cls}`;
  }

  function renderViewAll() {
    if (!viewAllPanel) return;
    hidePeek();
    const refocus = focusSelector();
    const groups = siteGroups();
    const total = siteAnnotations.length;
    const scrollTop = viewAllPanel.querySelector('.vibe-settings-body')?.scrollTop || 0;

    const summary = total
      ? `${total} · ${groups.length} page${groups.length === 1 ? '' : 's'}`
      : '';

    const groupHTML = groups.map((g, gi) => {
      const cards = g.items.map((a, ai) => {
        const comment = (a.comment || '').trim();
        const members = Array.isArray(a.elements) && a.elements.length > 1 ? a.elements.length : 0;
        const target = members ? `${members} elements` : (a.selector || a.element_context?.tag || 'element');
        const changes = a.pending_changes ? Object.keys(a.pending_changes).length : 0;
        const lit = justCopied && justCopied.has(String(a.id)) ? ' just-copied' : '';
        // Open and Delete are sibling buttons (no button inside a button)
        return `
          <div class="vibe-va-card${lit}" data-id="${escapeAttr(String(a.id))}" data-g="${gi}" data-a="${ai}">
            <button class="vibe-va-open" type="button" title="${g.current ? 'Show on page' : 'Open this page'}">
              <span class="vibe-va-card-body">
                <span class="vibe-va-comment${comment ? '' : ' empty'}">${escapeHTML(comment || 'No comment')}</span>
                <span class="vibe-va-meta">
                  <span class="vibe-va-selector">${escapeHTML(target)}</span>
                  ${changes ? `<span class="vibe-va-changes">${changes} design change${changes === 1 ? '' : 's'}</span>` : ''}
                </span>
              </span>
            </button>
            <button class="vibe-va-icon vibe-va-del" type="button" aria-label="Delete annotation" title="Delete">${ICONS.trash}</button>
          </div>`;
      }).join('');
      return `
        <div class="vibe-va-group${g.current ? ' current' : ''}" data-url="${escapeAttr(g.url)}">
          <div class="vibe-va-group-head">
            <button class="vibe-va-route" type="button" data-g="${gi}" ${g.current ? 'disabled' : `title="Open ${escapeAttr(g.url)}"`}>
              <span class="vibe-va-path">${escapeHTML(routeLabel(g.url))}</span>
              ${g.current ? '<span class="vibe-va-here">This page</span>' : ICONS.arrowUpRight}
            </button>
            <span class="vibe-va-count">${g.items.length}</span>
            <button class="vibe-va-icon vibe-va-copy-page" type="button" data-g="${gi}" aria-label="Copy this page's annotations" title="Copy this page">${ICONS.copy}</button>
            <button class="vibe-va-icon vibe-va-clear" type="button" data-g="${gi}" aria-label="Delete this page's annotations" title="Delete this page's annotations">${ICONS.trash}</button>
          </div>
          ${cards}
        </div>`;
    }).join('');

    viewAllPanel.innerHTML = `
      <div class="vibe-settings-header">
        <div>
          <span class="vibe-settings-title">${escapeHTML(siteLabel())}</span>
          <span class="vibe-settings-version">${escapeHTML(summary)}</span>
        </div>
        <div class="vibe-settings-header-right">
          <button class="vibe-theme-btn vibe-va-copy-all" type="button" aria-label="Copy all as prompt" title="Copy all as prompt" ${total ? '' : 'disabled'}>${ICONS.copy}</button>
          <button class="vibe-theme-btn vibe-va-delete-all" type="button" aria-label="Delete every annotation on this site" title="Delete all on this site" ${total ? '' : 'disabled'}>${ICONS.trash}</button>
        </div>
      </div>
      <div class="vibe-settings-body vibe-va-body">
        ${total ? groupHTML : `<div class="vibe-va-empty">No annotations on ${escapeHTML(siteLabel())} yet. Click <strong>Annotate</strong>, then click anything on the page.</div>`}
      </div>
    `;
    const body = viewAllPanel.querySelector('.vibe-settings-body');
    if (body) body.scrollTop = scrollTop;
    wireViewAll(groups);
    if (refocus) viewAllPanel.querySelector(refocus)?.focus({ preventScroll: true });
  }

  function wireViewAll(groups) {
    const panel = viewAllPanel;
    const flash = (btn) => {
      btn.innerHTML = ICONS.check;
      btn.classList.add('is-done');
      setTimeout(() => { if (btn.isConnected) { btn.innerHTML = ICONS.copy; btn.classList.remove('is-done'); } }, 1200);
    };
    const on = (el, type, fn) => el && el.addEventListener(type, guard(fn));

    on(panel.querySelector('.vibe-va-copy-all'), 'click', async (e) => {
      const btn = e.currentTarget;
      if (await copyAnnotations(siteAnnotations.slice())) { flash(btn); showCopyFeedback(); }
    });

    on(panel.querySelector('.vibe-va-delete-all'), 'click', async () => {
      const root = VibeShadowHost.getRoot();
      if (!root) return;
      // Delete exactly what the dialog describes, not whatever arrives while it is open
      const list = siteAnnotations.slice();
      if (!list.length) return;
      const pages = new Set(list.map(a => a.url)).size;
      if (!(await VibeAPI.getSkipDeleteConfirm())) {
        const ok = await showDeleteConfirm(root, {
          title: 'Delete every annotation on this site?',
          msg: `${list.length === 1 ? 'The only annotation' : `All ${list.length} annotations`} across ${pages} page${pages === 1 ? '' : 's'} on ${siteLabel()} will be permanently deleted.`,
          confirm: list.length === 1 ? 'Delete' : 'Delete all'
        });
        if (!ok) return;
      }
      await deleteAnnotations(list);
    });

    panel.querySelectorAll('.vibe-va-route').forEach(btn => {
      on(btn, 'click', () => openPage(groups[+btn.dataset.g].url));
    });

    panel.querySelectorAll('.vibe-va-copy-page').forEach(btn => {
      on(btn, 'click', async () => {
        if (await copyAnnotations(groups[+btn.dataset.g].items)) flash(btn);
      });
    });

    panel.querySelectorAll('.vibe-va-clear').forEach(btn => {
      on(btn, 'click', async () => {
        const g = groups[+btn.dataset.g];
        const root = VibeShadowHost.getRoot();
        if (!root) return;
        if (!(await VibeAPI.getSkipDeleteConfirm())) {
          const ok = await showDeleteConfirm(root, {
            title: `Delete annotations on ${routeLabel(g.url)}?`,
            msg: `${g.items.length} annotation${g.items.length === 1 ? '' : 's'} on this page will be permanently deleted.`,
            confirm: g.items.length === 1 ? 'Delete' : 'Delete all'
          });
          if (!ok) return;
        }
        await deleteAnnotations(g.items);
      });
    });

    panel.querySelector('.vibe-va-body')?.addEventListener('scroll', hidePeek, { passive: true });
    panel.querySelectorAll('.vibe-va-card').forEach(card => {
      const a = groups[+card.dataset.g].items[+card.dataset.a];
      const open = card.querySelector('.vibe-va-open');
      attachPeek(card, a, {}, open);
      on(open, 'click', () => focusAnnotation(a));
      on(card.querySelector('.vibe-va-del'), 'click', (e) => {
        e.stopPropagation();
        deleteAnnotations([a]);
      });
    });
  }

  // On this page: scroll to the pin. On another page: open it, then point at the pin there.
  function focusAnnotation(a) {
    if (a.url === window.location.href) {
      if (VibeBadgeManager.hasBadge(a.id)) VibeBadgeManager.targetBadge(a.id);
      else VibeBadgeManager.highlightElement(a);
      return;
    }
    openPage(a.url, a.id);
  }

  // Pending targets are kept per tab, so two tabs opening annotations don't collide
  async function pendingTargetKey() {
    const tabId = await VibeAPI.getTabId();
    return tabId === null ? null : `vibePendingTarget:${tabId}`;
  }

  async function openPage(url, targetId) {
    let dest;
    try { dest = new URL(url); } catch { return; }
    // Only pages on this site: annotation URLs are data, never a way off-site
    if (!/^(https?|file):$/.test(dest.protocol) || !VibeAPI.isSameSite(dest.href)) return;
    // A hash-only change keeps this document, so init (and its resume) won't run again
    const sameDocument = dest.href.split('#')[0] === window.location.href.split('#')[0];
    if (targetId) {
      const key = await pendingTargetKey();
      if (key) {
        try { await chrome.storage.local.set({ [key]: { id: targetId, url: dest.href, at: Date.now() } }); } catch { /* ignore */ }
      }
    }
    closeViewAll();
    window.location.assign(dest.href);
    if (sameDocument && targetId) resumePendingTarget();
  }

  // After opening a page from View all, point at the chosen pin once it renders
  async function resumePendingTarget() {
    const key = await pendingTargetKey();
    if (!key) return;
    let pending;
    try { pending = (await chrome.storage.local.get([key]))[key]; } catch { return; }
    if (!pending) return;
    const fresh = Date.now() - pending.at < 30000;
    if (!fresh || pending.url !== window.location.href) {
      if (!fresh) chrome.storage.local.remove(key).catch(() => {});
      return;
    }
    chrome.storage.local.remove(key).catch(() => {});
    const tryTarget = () => {
      if (!VibeBadgeManager.hasBadge(pending.id)) return false;
      VibeEvents.off('badges:rendered', tryTarget);
      VibeBadgeManager.targetBadge(pending.id);
      return true;
    };
    if (!tryTarget()) {
      VibeEvents.on('badges:rendered', tryTarget);
      setTimeout(() => VibeEvents.off('badges:rendered', tryTarget), 15000);
    }
  }

  // --- Settings dropdown ---

  function toggleSettings() {
    if (settingsDropdown) {
      closeSettings();
    } else {
      openSettings();
    }
  }

  function openSettings() {
    closeSettings();
    closeViewAll();
    closeCopyPreview();

    const version = chrome.runtime.getManifest().version;
    const currentTheme = VibeThemeManager.getPreference();
    const themeIcon = THEME_ICONS[currentTheme] || THEME_ICONS.system;
    const route = window.location.pathname;

    settingsDropdown = document.createElement('div');
    const rect = toolbarEl.getBoundingClientRect();
    const inLowerHalf = rect.top > window.innerHeight / 2;
    settingsDropdown.className = 'vibe-settings-dropdown' + (inLowerHalf ? ' above' : '');

    settingsDropdown.innerHTML = `
      <div class="vibe-settings-header">
        <div>
          <span class="vibe-settings-title">${escapeHTML(route)}</span>
          <span class="vibe-settings-version">v${escapeHTML(version)}</span>
        </div>
        <div class="vibe-settings-header-right">
          <button class="vibe-theme-btn" title="${capitalize(currentTheme)} theme">
            ${themeIcon}
          </button>
        </div>
      </div>
      <div class="vibe-settings-body">
        <button class="vibe-settings-link vibe-get-started-btn" type="button">
          ${ICONS.rocket}
          <span>Get started</span>
          <span style="margin-left:auto;color:var(--v-text-secondary);">${ICONS.chevronRight}</span>
        </button>
        <div class="vibe-settings-separator"></div>
        <div class="vibe-settings-item">
          <div class="vibe-settings-item-left">
            ${ICONS.server}
            <span>MCP server</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="vibe-status-dot ${serverOnline ? 'online' : 'offline'}"></span>
            <span class="vibe-status-text" style="font-size:12px;color:var(--v-text-muted);">${serverOnline ? 'Connected' : 'Not running'}</span>
          </div>
        </div>
        <div class="vibe-settings-separator"></div>
        <div class="vibe-settings-item">
          <div class="vibe-settings-item-left">
            ${ICONS.palette}
            <span>Pin color</span>
          </div>
          <div class="vibe-color-picker" style="display:flex;gap:6px;">
            ${BADGE_COLORS.map(c => `<button class="vibe-color-dot${c === badgeColor ? ' active' : ''}" data-color="${c}" style="background:${c};" type="button"></button>`).join('')}
          </div>
        </div>
        <div class="vibe-settings-item">
          <div class="vibe-settings-item-left">
            ${ICONS.copy}
            <span>Clear after copy</span>
          </div>
          <button class="vibe-toggle vibe-clear-on-copy-toggle ${clearOnCopy ? 'on' : ''}" type="button"></button>
        </div>
        <div class="vibe-settings-item">
          <div class="vibe-settings-item-left">
            ${ICONS.camera}
            <div>
              <span>Screenshots</span>
              <div style="font-size:11px;color:var(--v-text-secondary);margin-top:1px;">Sent to agents through the MCP server only</div>
            </div>
          </div>
          <button class="vibe-toggle vibe-screenshot-toggle ${screenshotEnabled ? 'on' : ''}" type="button"></button>
        </div>
        <div class="vibe-settings-item">
          <div class="vibe-settings-item-left">
            ${ICONS.keyboard}
            <span>Shortcut</span>
          </div>
          <button class="vibe-shortcut-btn" type="button">${escapeHTML(shortcutHint)}</button>
        </div>
        <div class="vibe-settings-separator"></div>
        <button class="vibe-settings-link vibe-close-overlay" type="button">
          ${ICONS.eyeOff}
          <span>Hide on this page</span>
        </button>
      </div>
    `;

    toolbarEl.appendChild(settingsDropdown);

    // Theme toggle
    settingsDropdown.querySelector('.vibe-theme-btn').addEventListener('click', () => {
      const current = VibeThemeManager.getPreference();
      const idx = THEME_CYCLE.indexOf(current);
      const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
      VibeThemeManager.setPreference(next);

      // Update icon
      const btn = settingsDropdown.querySelector('.vibe-theme-btn');
      btn.innerHTML = THEME_ICONS[next];
      btn.title = `${capitalize(next)} theme`;
    });

    // Clear on copy toggle
    settingsDropdown.querySelector('.vibe-clear-on-copy-toggle').addEventListener('click', async (e) => {
      clearOnCopy = !clearOnCopy;
      e.currentTarget.classList.toggle('on', clearOnCopy);
      await VibeAPI.saveClearOnCopy(clearOnCopy);
    });

    // Screenshot toggle
    settingsDropdown.querySelector('.vibe-screenshot-toggle').addEventListener('click', async (e) => {
      screenshotEnabled = !screenshotEnabled;
      e.currentTarget.classList.toggle('on', screenshotEnabled);
      await VibeAPI.saveScreenshotEnabled(screenshotEnabled);
    });

    // Shortcut key recorder
    const shortcutBtn = settingsDropdown.querySelector('.vibe-shortcut-btn');
    let recording = false;
    shortcutBtn.addEventListener('click', () => {
      if (recording) {
        // Cancel recording
        recording = false;
        shortcutBtn.textContent = shortcutHint;
        shortcutBtn.classList.remove('recording');
        return;
      }
      recording = true;
      shortcutBtn.textContent = 'Press keys\u2026';
      shortcutBtn.classList.add('recording');

      function onKey(e) {
        // Ignore lone modifier keys
        if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();

        const sc = {
          key: e.key,
          ctrlKey: e.ctrlKey,
          metaKey: e.metaKey,
          shiftKey: e.shiftKey,
          altKey: e.altKey
        };

        customShortcut = sc;
        shortcutHint = formatShortcut(sc);
        shortcutBtn.textContent = shortcutHint;
        shortcutBtn.classList.remove('recording');
        recording = false;
        if (activeRecordingCleanup) activeRecordingCleanup();
        activeRecordingCleanup = null;
        VibeAPI.saveCustomShortcut(sc);
      }

      activeRecordingCleanup = VibeEventGuard.listen('keydown', onKey, true);
    });

    // Badge color picker
    settingsDropdown.querySelectorAll('.vibe-color-dot').forEach(dot => {
      dot.addEventListener('click', async () => {
        badgeColor = dot.dataset.color;
        settingsDropdown.querySelectorAll('.vibe-color-dot').forEach(d => d.classList.remove('active'));
        dot.classList.add('active');
        applyBadgeColor(badgeColor);
        await VibeAPI.saveBadgeColor(badgeColor);
      });
    });

    // Get started
    settingsDropdown.querySelector('.vibe-get-started-btn').addEventListener('click', () => {
      showGetStarted();
    });

    // Close overlay
    settingsDropdown.querySelector('.vibe-close-overlay').addEventListener('click', () => {
      closeSettings();
      VibeShadowHost.hide();
    });

    // Prevent clicks inside dropdown from triggering outside-click close
    settingsDropdown.addEventListener('click', (e) => {
      e.stopPropagation();
    });

    // Close on outside click (next tick to avoid immediate close)
    setTimeout(() => {
      document.addEventListener('click', onOutsideClick);
    }, 0);
  }

  function showGetStarted() {
    if (!settingsDropdown) return;
    const header = settingsDropdown.querySelector('.vibe-settings-header');
    const body = settingsDropdown.querySelector('.vibe-settings-body');
    if (!header || !body) return;

    // Replace header with back navigation
    header.innerHTML = `
      <button class="vibe-guide-back-btn" type="button" style="display:flex;align-items:center;gap:6px;background:none;border:none;cursor:pointer;color:var(--v-text-secondary);font-family:var(--v-font);font-size:13px;padding:0;">
        ${ICONS.back}
        <span style="color:var(--v-text-primary);font-weight:600;">Get started</span>
      </button>
    `;

    // Replace body with guide content
    body.innerHTML = `
      <div class="vibe-guide">
        <div class="vibe-guide-section">
          <div class="vibe-guide-label">1. Start the server</div>
          <div class="vibe-guide-cmd" data-cmd="cd vibeannotater/server &amp;&amp; npm install">
            <code>cd vibeannotater/server &amp;&amp; npm install</code>
            <button class="vibe-guide-copy" type="button">${ICONS.clipboard}</button>
          </div>
          <div class="vibe-guide-cmd" data-cmd="node bin/cli.js start">
            <code>node bin/cli.js start</code>
            <button class="vibe-guide-copy" type="button">${ICONS.clipboard}</button>
          </div>
        </div>

        <div class="vibe-guide-section">
          <div class="vibe-guide-label">2. Annotate</div>
          <p class="vibe-guide-text">Click an element, ${isMac ? '⌘' : 'Ctrl'}-click several, or Shift-drag a box around a group, then describe the change. Press <strong>?</strong> while annotating for all shortcuts. Toggle with <strong>${shortcutHint}</strong>.</p>
        </div>

        <div class="vibe-guide-section">
          <div class="vibe-guide-label">3. Copy to your agent</div>
          <p class="vibe-guide-text">Hit <strong>Copy</strong> in the toolbar to get a ready-to-paste prompt for Claude Code, Cursor, Codex or any AI chat.</p>
        </div>

        <div class="vibe-guide-section">
          <div class="vibe-guide-label">4. Install MCP server <span style="font-weight:400;color:var(--v-text-secondary);">(optional)</span></div>
          <p class="vibe-guide-text">Recommended for power-use when annotating multiple pages or projects. Your agent fetches annotations automatically.</p>
          <div class="vibe-guide-tabs">
            <button class="vibe-guide-tab active" data-tab="claude">Claude Code</button>
            <button class="vibe-guide-tab" data-tab="cursor">Cursor</button>
            <button class="vibe-guide-tab" data-tab="windsurf">Windsurf</button>
            <button class="vibe-guide-tab" data-tab="codex">Codex</button>
            <button class="vibe-guide-tab" data-tab="openclaw">OpenClaw</button>
          </div>
          <div class="vibe-guide-panel active" data-panel="claude">
            <div class="vibe-guide-cmd" data-cmd="claude mcp add --transport http vibeannotater http://127.0.0.1:3856/mcp">
              <code>claude mcp add --transport http vibeannotater http://127.0.0.1:3856/mcp</code>
              <button class="vibe-guide-copy" type="button">${ICONS.clipboard}</button>
            </div>
          </div>
          <div class="vibe-guide-panel" data-panel="cursor">
            <p class="vibe-guide-text">Add to <strong>.cursor/mcp.json</strong>:</p>
            <div class="vibe-guide-cmd" data-cmd='{"mcpServers":{"vibeannotater":{"url":"http://127.0.0.1:3856/mcp"}}}'>
              <code>{"mcpServers":{"vibeannotater":{"url":"http://127.0.0.1:3856/mcp"}}}</code>
              <button class="vibe-guide-copy" type="button">${ICONS.clipboard}</button>
            </div>
          </div>
          <div class="vibe-guide-panel" data-panel="windsurf">
            <p class="vibe-guide-text">Add to Windsurf MCP settings:</p>
            <div class="vibe-guide-cmd" data-cmd='{"mcpServers":{"vibeannotater":{"serverUrl":"http://127.0.0.1:3856/mcp"}}}'>
              <code>{"mcpServers":{"vibeannotater":{"serverUrl":"http://127.0.0.1:3856/mcp"}}}</code>
              <button class="vibe-guide-copy" type="button">${ICONS.clipboard}</button>
            </div>
          </div>
          <div class="vibe-guide-panel" data-panel="codex">
            <p class="vibe-guide-text">Add to <strong>~/.codex/config.toml</strong>:</p>
            <div class="vibe-guide-cmd" data-cmd="[mcp_servers.vibeannotater]&#10;url = &quot;http://127.0.0.1:3856/mcp&quot;">
              <code>[mcp_servers.vibeannotater] url = "..."</code>
              <button class="vibe-guide-copy" type="button">${ICONS.clipboard}</button>
            </div>
          </div>
          <div class="vibe-guide-panel" data-panel="openclaw">
            <p class="vibe-guide-text">Add to <strong>~/.openclaw/openclaw.json</strong>:</p>
            <div class="vibe-guide-cmd" data-cmd='{"mcpServers":{"vibeannotater":{"url":"http://127.0.0.1:3856/mcp"}}}'>
              <code>{"mcpServers":{"vibeannotater":{"url":"http://127.0.0.1:3856/mcp"}}}</code>
              <button class="vibe-guide-copy" type="button">${ICONS.clipboard}</button>
            </div>
          </div>
        </div>
      </div>
    `;

    // Back button — restores full settings
    header.querySelector('.vibe-guide-back-btn').addEventListener('click', () => {
      closeSettings();
      openSettings();
    });

    // Tab switching
    body.querySelectorAll('.vibe-guide-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        body.querySelectorAll('.vibe-guide-tab').forEach(t => t.classList.remove('active'));
        body.querySelectorAll('.vibe-guide-panel').forEach(p => p.classList.remove('active'));
        tab.classList.add('active');
        body.querySelector(`[data-panel="${tab.dataset.tab}"]`).classList.add('active');
      });
    });

    // Copy buttons
    body.querySelectorAll('.vibe-guide-copy').forEach(btn => {
      btn.addEventListener('click', async () => {
        const cmd = btn.closest('.vibe-guide-cmd').dataset.cmd;
        await navigator.clipboard.writeText(cmd);
        btn.innerHTML = ICONS.check;
        setTimeout(() => { btn.innerHTML = ICONS.clipboard; }, 1500);
      });
    });
  }

  function closeSettings() {
    if (activeRecordingCleanup) { activeRecordingCleanup(); activeRecordingCleanup = null; }
    if (settingsDropdown) {
      settingsDropdown.remove();
      settingsDropdown = null;
    }
    document.removeEventListener('click', onOutsideClick);
  }

  function onOutsideClick(e) {
    if (settingsDropdown && !settingsDropdown.contains(e.target) && !e.target.closest('.vibe-tb-settings')) {
      closeSettings();
    }
  }

  function toggleCollapse() {
    isCollapsed = !isCollapsed;
    toolbarEl.classList.toggle('collapsed', isCollapsed);
    closeSettings();
    closeViewAll();
    closeCopyPreview();

    const btn = toolbarEl.querySelector('.vibe-tb-collapse');
    btn.innerHTML = (isCollapsed ? ICONS.logo : ICONS.collapse) +
      `<span class="vibe-toolbar-tip">${isCollapsed ? 'Expand' : 'Collapse'}</span>`;
    btn.title = isCollapsed ? 'Expand' : 'Collapse';

    VibeAPI.saveToolbarCollapsed(isCollapsed);
  }

  function updateUI() {
    if (!toolbarEl) return;

    // Annotate button active state
    const annotateBtn = toolbarEl.querySelector('.vibe-tb-annotate');
    if (annotateBtn) {
      annotateBtn.classList.toggle('active', isAnnotating);
      annotateBtn.innerHTML = (isAnnotating ? ICONS.stop : ICONS.annotate) +
        `<span class="vibe-toolbar-tip">${isAnnotating ? 'Stop annotating' : 'Annotate'} ${keycaps(shortcutHint)}</span>`;
    }

    // Site-wide count lives on View all; Copy covers every page, Delete only this one
    const siteCount = siteAnnotations.length;
    const pageTotal = new Set(siteAnnotations.map(a => a.url)).size;
    const viewAllBtn = toolbarEl.querySelector('.vibe-tb-viewall');
    if (viewAllBtn) {
      viewAllBtn.innerHTML = ICONS.list +
        (siteCount > 0 ? `<span class="vibe-toolbar-count">${siteCount}</span>` : '') +
        `<span class="vibe-toolbar-tip">View all${pageTotal > 1 ? ` · ${pageTotal} pages` : ''}</span>`;
    }
    const copyBtn = toolbarEl.querySelector('.vibe-tb-copy');
    const deleteBtn = toolbarEl.querySelector('.vibe-tb-delete');
    if (copyBtn && !copyBtn.classList.contains('is-done')) {
      copyBtn.disabled = siteCount === 0;
      copyBtn.innerHTML = ICONS.copy +
        `<span class="vibe-toolbar-tip">${pageTotal > 1 ? `Copy all · ${pageTotal} pages` : 'Copy all as prompt'}</span>`;
    }
    if (deleteBtn) deleteBtn.disabled = annotationCount === 0;

    toolbarEl.classList.toggle('is-annotating', isAnnotating);
    const tool = VibeInspectionMode.getTool();
    toolbarEl.querySelectorAll('.vibe-tb-tool').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
      btn.setAttribute('aria-pressed', String(btn.dataset.tool === tool));
    });
    const freezeBtn = toolbarEl.querySelector('.vibe-tb-freeze');
    if (freezeBtn) {
      const frozen = VibeInspectionMode.isFrozen();
      freezeBtn.classList.toggle('active', frozen);
      freezeBtn.setAttribute('aria-pressed', String(frozen));
    }
  }

  async function refreshServerStatus() {
    if (!VibeAPI.contextAlive()) return; // shows the reload notice once, then stops polling work
    const status = await VibeAPI.checkServerStatus();
    const changed = serverOnline !== status.connected;
    serverOnline = status.connected;
    if (changed) {
      updateUI();
      // Update settings dropdown if open
      if (settingsDropdown) {
        const dot = settingsDropdown.querySelector('.vibe-status-dot');
        if (dot) dot.className = `vibe-status-dot ${serverOnline ? 'online' : 'offline'}`;
        const text = settingsDropdown.querySelector('.vibe-status-text');
        if (text) text.textContent = serverOnline ? 'Connected' : 'Not running';
      }
    }
  }

  function showCopyFeedback() {
    const btn = toolbarEl.querySelector('.vibe-tb-copy');
    if (!btn) return;
    btn.classList.add('is-done');
    btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" style="color:var(--v-success)"><polyline points="20 6 9 17 4 12"/></svg>';
    setTimeout(() => { btn.classList.remove('is-done'); updateUI(); }, 1200);
  }

  // --- Drag ---

  function setupDrag() {
    let isDragging = false;
    let didDrag = false;
    let startX, startY, startLeft, startTop;
    const DRAG_THRESHOLD = 4;

    toolbarEl.addEventListener('mousedown', (e) => {
      if (e.target.closest('.vibe-toolbar-btn') && !e.target.closest('.vibe-tb-collapse')) return;
      // Panels hang off the toolbar: scrolling or clicking in them must not drag it
      if (e.target.closest('.vibe-settings-dropdown')) return;
      hidePeek();

      isDragging = true;
      didDrag = false;
      toolbarEl.classList.add('dragging');
      const rect = toolbarEl.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      startLeft = rect.left;
      startTop = rect.top;

      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (!didDrag && (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD)) {
        didDrag = true;
      }

      const newRight = window.innerWidth - (startLeft + toolbarEl.offsetWidth) - dx;
      const newTop = startTop + dy;

      const clampedRight = Math.max(8, Math.min(newRight, window.innerWidth - toolbarEl.offsetWidth - 8));
      const clampedTop = Math.max(8, Math.min(newTop, window.innerHeight - toolbarEl.offsetHeight - 8));

      toolbarEl.style.right = `${clampedRight}px`;
      toolbarEl.style.top = `${clampedTop}px`;
    });

    document.addEventListener('mouseup', () => {
      if (!isDragging) return;
      isDragging = false;
      toolbarEl.classList.remove('dragging');

      if (didDrag) {
        VibeAPI.saveToolbarPosition({
          right: toolbarEl.style.right,
          top: toolbarEl.style.top
        });
      }
    });

    // Suppress click on collapse button if it was actually a drag
    toolbarEl.querySelector('.vibe-tb-collapse').addEventListener('click', (e) => {
      if (didDrag) {
        e.stopImmediatePropagation();
        didDrag = false;
      }
    }, true);
  }

  async function restorePosition() {
    const pos = await VibeAPI.getToolbarPosition();
    if (pos && toolbarEl) {
      toolbarEl.style.right = pos.right;
      toolbarEl.style.top = pos.top;
    }
  }

  // --- Delete confirm ---

  function showDeleteConfirm(root, text = {}) {
    return new Promise(resolve => {
      const backdrop = document.createElement('div');
      backdrop.className = 'vibe-confirm-backdrop';
      backdrop.innerHTML = `
        <div class="vibe-confirm">
          <div class="vibe-confirm-title">${escapeHTML(text.title || 'Delete all annotations?')}</div>
          <div class="vibe-confirm-msg">${escapeHTML(text.msg || 'All annotations on this page will be permanently deleted.')}</div>
          <label class="vibe-confirm-skip" style="display:flex;align-items:center;gap:6px;margin:8px 0 4px;font-size:12px;color:var(--v-text-secondary,#6b7280);cursor:pointer;user-select:none;">
            <input type="checkbox" class="vibe-confirm-skip-cb" style="margin:0;">
            Don't ask again
          </label>
          <div class="vibe-confirm-actions">
            <button class="vibe-btn vibe-btn-secondary vibe-confirm-no">Cancel</button>
            <button class="vibe-btn vibe-btn-danger vibe-confirm-yes">${escapeHTML(text.confirm || 'Delete All')}</button>
          </div>
        </div>
      `;
      root.appendChild(backdrop);

      backdrop.querySelector('.vibe-confirm-no').addEventListener('click', () => { backdrop.remove(); resolve(false); });
      backdrop.querySelector('.vibe-confirm-yes').addEventListener('click', () => {
        const skipCb = backdrop.querySelector('.vibe-confirm-skip-cb');
        if (skipCb && skipCb.checked) {
          VibeAPI.saveSkipDeleteConfirm(true);
        }
        backdrop.remove();
        resolve(true);
      });
      backdrop.addEventListener('click', (e) => { if (e.target === backdrop) { backdrop.remove(); resolve(false); } });
    });
  }

  // --- Helpers ---

  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function escapeAttr(str) {
    return escapeHTML(str).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function keycaps(hint) {
    const keys = hint.length > 1 && hint.includes('+')
      ? hint.split('+')
      : (hint.match(/[\u2303\u2318\u2325\u21E7]|[^\u2303\u2318\u2325\u21E7]+/g) || [hint]);
    return keys.map(k => `<kbd>${escapeHTML(k)}</kbd>`).join('');
  }

  function formatShortcut(sc) {
    const parts = [];
    if (sc.ctrlKey) parts.push(isMac ? '\u2303' : 'Ctrl');
    if (sc.metaKey) parts.push(isMac ? '\u2318' : 'Win');
    if (sc.altKey) parts.push(isMac ? '\u2325' : 'Alt');
    if (sc.shiftKey) parts.push(isMac ? '\u21E7' : 'Shift');
    // Friendly key name
    const keyMap = { ',': ',', '.': '.', '/': '/', ' ': 'Space', ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192' };
    const keyLabel = keyMap[sc.key] || (sc.key.length === 1 ? sc.key.toUpperCase() : sc.key);
    parts.push(keyLabel);
    return isMac ? parts.join('') : parts.join('+');
  }

  // --- Clipboard format ---

  function applyBadgeColor(color) {
    const root = VibeShadowHost.getRoot();
    if (root) root.host.style.setProperty('--v-badge-bg', color);
  }

  return { init };
})();
