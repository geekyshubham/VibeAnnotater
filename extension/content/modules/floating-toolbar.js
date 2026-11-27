// Floating pill toolbar — always visible, bottom-right by default
// Draggable, collapsible, position persisted to storage
// Settings dropdown with theme toggle, MCP status, clear-on-copy

var VibeToolbar = (() => {
  let toolbarEl = null;
  let settingsDropdown = null;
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
    chevronRight: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>'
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

    // Listen for events
    VibeEvents.on('inspection:started', () => { isAnnotating = true; updateUI(); });
    VibeEvents.on('inspection:stopped', () => { isAnnotating = false; updateUI(); });
    VibeEvents.on('inspection:toolChanged', updateUI);
    VibeEvents.on('inspection:freezeChanged', updateUI);
    VibeEvents.on('badges:rendered', ({ total }) => { annotationCount = total; updateUI(); });
    VibeEvents.on('annotations:cleared', () => { annotationCount = 0; updateUI(); });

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
        <button class="vibe-toolbar-btn vibe-tb-copy" aria-label="Copy all annotations as a prompt" disabled>
          ${ICONS.copy}
          <span class="vibe-toolbar-tip">Copy as prompt</span>
        </button>
        <button class="vibe-toolbar-btn vibe-tb-delete" aria-label="Delete all annotations" disabled>
          ${ICONS.trash}
          <span class="vibe-toolbar-tip">Delete all</span>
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

    // Copy all
    toolbarEl.querySelector('.vibe-tb-copy').addEventListener('click', async () => {
      const annotations = await VibeAPI.loadAnnotations();
      if (!annotations.length) return;
      const copied = await VibePrompt.copy(VibePrompt.formatAll(annotations));
      if (!copied) return;
      showCopyFeedback();

      // Clear on copy if setting is enabled
      if (clearOnCopy) {
        // Reset count immediately so UI stays consistent
        annotationCount = 0;
        VibeEvents.emit('annotations:cleared', { count: annotations.length });
        for (const a of annotations) {
          await VibeAPI.deleteAnnotation(a.id);
        }
      }
    });

    // Delete all
    toolbarEl.querySelector('.vibe-tb-delete').addEventListener('click', async () => {
      const root = VibeShadowHost.getRoot();
      if (!root) return;

      const skip = await VibeAPI.getSkipDeleteConfirm();
      if (!skip) {
        const confirmed = await showDeleteConfirm(root);
        if (!confirmed) return;
      }

      const annotations = await VibeAPI.loadAnnotations();
      annotationCount = 0;
      VibeEvents.emit('annotations:cleared', { count: annotations.length });
      for (const a of annotations) {
        await VibeAPI.deleteAnnotation(a.id);
      }
    });

    // Settings
    toolbarEl.querySelector('.vibe-tb-settings').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSettings();
    });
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

    // Enable/disable copy + delete, badge on copy
    const copyBtn = toolbarEl.querySelector('.vibe-tb-copy');
    const deleteBtn = toolbarEl.querySelector('.vibe-tb-delete');
    if (copyBtn) {
      copyBtn.disabled = annotationCount === 0;
      copyBtn.innerHTML = ICONS.copy +
        (annotationCount > 0 ? `<span class="vibe-toolbar-count">${annotationCount}</span>` : '') +
        '<span class="vibe-toolbar-tip">Copy as prompt</span>';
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
    btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" style="color:var(--v-success)"><polyline points="20 6 9 17 4 12"/></svg>';
    setTimeout(() => { updateUI(); }, 1200);
  }

  // --- Drag ---

  function setupDrag() {
    let isDragging = false;
    let didDrag = false;
    let startX, startY, startLeft, startTop;
    const DRAG_THRESHOLD = 4;

    toolbarEl.addEventListener('mousedown', (e) => {
      if (e.target.closest('.vibe-toolbar-btn') && !e.target.closest('.vibe-tb-collapse')) return;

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

  function showDeleteConfirm(root) {
    return new Promise(resolve => {
      const backdrop = document.createElement('div');
      backdrop.className = 'vibe-confirm-backdrop';
      backdrop.innerHTML = `
        <div class="vibe-confirm">
          <div class="vibe-confirm-title">Delete all annotations?</div>
          <div class="vibe-confirm-msg">All annotations on this page will be permanently deleted.</div>
          <label class="vibe-confirm-skip" style="display:flex;align-items:center;gap:6px;margin:8px 0 4px;font-size:12px;color:var(--v-text-secondary,#6b7280);cursor:pointer;user-select:none;">
            <input type="checkbox" class="vibe-confirm-skip-cb" style="margin:0;">
            Don't ask again
          </label>
          <div class="vibe-confirm-actions">
            <button class="vibe-btn vibe-btn-secondary vibe-confirm-no">Cancel</button>
            <button class="vibe-btn vibe-btn-danger vibe-confirm-yes">Delete All</button>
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
