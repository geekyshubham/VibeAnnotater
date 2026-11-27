// Applies --v-* theme tokens on the shadow host
// Reads preference from chrome.storage, listens for system + storage changes

var VibeThemeManager = (() => {
  const themes = {
    light: {
      'v-surface': '#f4f4f5',
      'v-surface-1': '#ffffff',
      'v-surface-2': '#f4f4f5',
      'v-text-primary': '#18181b',
      'v-text-secondary': '#52525b',
      'v-text-muted': '#71717a',
      'v-outline': '#18181b1a',
      'v-outline-highlight': '#18181b2e',
      'v-accent': '#d92d20',
      'v-on-accent': '#ffffff',
      'v-accent-wash': '#d92d2014',
      'v-ink': '#18181b',
      'v-on-ink': '#ffffff',
      'v-surface-hover': '#18181b0d',
      'v-secondary-btn-bg': '#18181b0a',
      'v-textarea-bg': '#ffffff',
      'v-warning-container': '#f790091a',
      'v-on-warning-container': '#93370c',
      'v-danger': '#d92d20',
      'v-danger-hover': '#d92d2012',
      'v-success': '#15803d',
      'v-highlight': '#2563eb',
      'v-highlight-wash': '#2563eb14',
      'v-tooltip-bg': '#18181b',
      'v-tooltip-text': '#fafafa',
      'v-tooltip-border': 'transparent',
      'v-shadow-sm': '0 1px 2px #18181b14',
      'v-shadow-md': '0 4px 16px #18181b14, 0 1px 3px #18181b0f',
      'v-shadow-lg': '0 12px 40px #18181b1f, 0 2px 6px #18181b0f'
    },
    dark: {
      'v-surface': '#111113',
      'v-surface-1': '#1c1c1f',
      'v-surface-2': '#26262a',
      'v-text-primary': '#ededef',
      'v-text-secondary': '#a1a1aa',
      'v-text-muted': '#8b8b94',
      'v-outline': '#ffffff14',
      'v-outline-highlight': '#ffffff26',
      'v-accent': '#d92d20',
      'v-on-accent': '#ffffff',
      'v-accent-wash': '#d92d2029',
      'v-ink': '#ededef',
      'v-on-ink': '#18181b',
      'v-surface-hover': '#ffffff0f',
      'v-secondary-btn-bg': '#ffffff0a',
      'v-textarea-bg': '#141416',
      'v-warning-container': '#f7900914',
      'v-on-warning-container': '#fdb022',
      'v-danger': '#f2555a',
      'v-danger-hover': '#f2555a1a',
      'v-success': '#4ade80',
      'v-highlight': '#4c8dff',
      'v-highlight-wash': '#4c8dff1f',
      'v-tooltip-bg': '#0e0e10',
      'v-tooltip-text': '#fafafa',
      'v-tooltip-border': '#ffffff1f',
      'v-shadow-sm': '0 1px 2px #00000066',
      'v-shadow-md': '0 4px 16px #00000059, 0 1px 3px #00000040',
      'v-shadow-lg': '0 16px 48px #00000080, 0 2px 8px #00000059'
    }
  };

  let preference = 'system';

  function getEffective() {
    if (preference === 'system') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return preference;
  }

  function apply() {
    const root = VibeShadowHost.getRoot();
    if (!root) return;

    const host = root.host;
    const tokens = themes[getEffective()];
    for (const [key, value] of Object.entries(tokens)) {
      host.style.setProperty(`--${key}`, value);
    }

    VibeEvents.emit('theme:changed', getEffective());
  }

  async function init() {
    // Load preference
    try {
      const result = await chrome.storage.local.get(['themePreference']);
      preference = result.themePreference || 'system';
    } catch (e) {
      preference = 'system';
    }

    apply();

    // Listen for storage changes (user changes theme in popup)
    chrome.storage.onChanged.addListener((changes, ns) => {
      if (ns === 'local' && changes.themePreference) {
        preference = changes.themePreference.newValue || 'system';
        apply();
      }
    });

    // Listen for system theme changes
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (preference === 'system') apply();
    });
  }

  function getPreference() {
    return preference;
  }

  async function setPreference(pref) {
    preference = pref;
    await chrome.storage.local.set({ themePreference: pref });
    apply();
  }

  return { init, apply, getEffective, getPreference, setPreference };
})();
