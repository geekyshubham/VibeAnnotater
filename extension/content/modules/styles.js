// All VibeAnnotater CSS as a JS constant, loaded synchronously into the shadow root

var VIBE_STYLES = `
*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

:host {
  --v-surface: #f4f4f5;
  --v-surface-1: #ffffff;
  --v-surface-2: #f4f4f5;
  --v-text-primary: #18181b;
  --v-text-secondary: #52525b;
  --v-text-muted: #71717a;
  --v-outline: #18181b1a;
  --v-outline-highlight: #18181b2e;
  --v-accent: #d92d20;
  --v-on-accent: #ffffff;
  --v-accent-wash: #d92d2014;
  --v-ink: #18181b;
  --v-on-ink: #ffffff;
  --v-surface-hover: #18181b0d;
  --v-secondary-btn-bg: #18181b0a;
  --v-textarea-bg: #ffffff;
  --v-warning: #b54708;
  --v-on-warning: #ffffff;
  --v-warning-container: #f790091a;
  --v-on-warning-container: #93370c;
  --v-danger: #d92d20;
  --v-danger-hover: #d92d2012;
  --v-success: #15803d;
  --v-highlight: #2563eb;
  --v-highlight-wash: #2563eb14;
  --v-badge-bg: #d92d20;
  --v-tooltip-bg: #18181b;
  --v-tooltip-text: #fafafa;
  --v-tooltip-border: transparent;
  --v-shadow-sm: 0 1px 2px #18181b14;
  --v-shadow-md: 0 4px 16px #18181b14, 0 1px 3px #18181b0f;
  --v-shadow-lg: 0 12px 40px #18181b1f, 0 2px 6px #18181b0f;

  --v-font: system-ui, -apple-system, 'Segoe UI', sans-serif;
  --v-font-mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;

  --v-radius-xs: 4px;
  --v-radius-sm: 6px;
  --v-radius-md: 8px;
  --v-radius-lg: 12px;
  --v-radius-full: 9999px;

  --v-ease: cubic-bezier(0.2, 0, 0, 1);
  --v-fast: 120ms;
  --v-enter: 160ms;

  font-family: var(--v-font);
  font-size: 13px;
  line-height: 1.5;
  color: var(--v-text-primary);
  -webkit-font-smoothing: antialiased;
}

button { font: inherit; color: inherit; }
button:focus-visible,
input:focus-visible,
textarea:focus-visible {
  outline: 2px solid var(--v-highlight);
  outline-offset: 1px;
}

kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border-radius: var(--v-radius-xs);
  border: 1px solid var(--v-outline-highlight);
  border-bottom-width: 2px;
  background: var(--v-surface-1);
  color: var(--v-text-primary);
  font: 500 11px/1 var(--v-font);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

@keyframes vibe-fade-in {
  from { opacity: 0; transform: scale(0.98); }
  to   { opacity: 1; transform: scale(1); }
}
@keyframes vibe-slide-up {
  from { opacity: 0; transform: translateY(-4px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes vibe-slide-down {
  from { opacity: 0; transform: translateY(4px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes vibe-toast-in {
  from { opacity: 0; transform: translateY(-4px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes vibe-toast-out {
  from { opacity: 1; transform: translateY(0); }
  to   { opacity: 0; transform: translateY(-4px); }
}
@keyframes vibe-ring {
  0%   { box-shadow: 0 0 0 0 var(--v-highlight); }
  100% { box-shadow: 0 0 0 8px transparent; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 1ms !important; transition-duration: 1ms !important; }
}

/* ===== Inspection highlight (box model) ===== */
.vibe-inspect { position: fixed; inset: 0; pointer-events: none; z-index: 1; }
.vibe-inspect.is-hidden > :not(.vibe-frame-shield) { display: none; }

.vibe-highlight,
.vibe-hl-margin,
.vibe-hl-padding {
  position: fixed;
  top: 0;
  left: 0;
  pointer-events: none;
  will-change: transform, width, height;
}

.vibe-highlight {
  outline: 1.5px solid var(--v-highlight);
  outline-offset: -0.75px;
  background: var(--v-highlight-wash);
}

.vibe-hl-margin {
  border-style: solid;
  border-color: rgba(245, 158, 11, 0.22);
}

.vibe-hl-padding {
  border-style: solid;
  border-color: rgba(34, 197, 94, 0.22);
}

.vibe-hl-label {
  position: fixed;
  top: 0;
  left: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: min(520px, calc(100vw - 8px));
  height: 22px;
  padding: 0 8px;
  border-radius: var(--v-radius-sm);
  background: var(--v-tooltip-bg);
  border: 1px solid var(--v-tooltip-border);
  color: var(--v-tooltip-text);
  font: 500 11px/1 var(--v-font-mono);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: var(--v-shadow-md);
}
.vibe-hl-name { overflow: hidden; text-overflow: ellipsis; color: var(--v-tooltip-text); }
.vibe-hl-size { color: #a1a1aa; }
.vibe-hl-flags { color: #a1a1aa; font-family: var(--v-font); font-weight: 400; }
.vibe-hl-up { display: inline-flex; align-items: center; gap: 4px; padding-left: 8px; border-left: 1px solid #ffffff1f; color: #a1a1aa; font-family: var(--v-font); font-weight: 400; }
.vibe-hl-up kbd { min-width: 16px; height: 16px; font-size: 10px; border-color: #ffffff2e; background: #ffffff14; color: #fafafa; }

.vibe-frame-shield {
  position: fixed;
  top: 0;
  left: 0;
  pointer-events: auto;
  cursor: crosshair;
  background: transparent;
}

/* ===== Multi-selection: crop-mark corners are the signature ===== */
.vibe-sel-layer { position: fixed; inset: 0; pointer-events: none; z-index: 2; }

.vibe-sel-box {
  --c: var(--v-accent);
  position: fixed;
  top: 0;
  left: 0;
  border: 1px solid color-mix(in srgb, var(--v-accent) 55%, transparent);
  background:
    linear-gradient(var(--c), var(--c)) top left / 10px 2px no-repeat,
    linear-gradient(var(--c), var(--c)) top left / 2px 10px no-repeat,
    linear-gradient(var(--c), var(--c)) top right / 10px 2px no-repeat,
    linear-gradient(var(--c), var(--c)) top right / 2px 10px no-repeat,
    linear-gradient(var(--c), var(--c)) bottom left / 10px 2px no-repeat,
    linear-gradient(var(--c), var(--c)) bottom left / 2px 10px no-repeat,
    linear-gradient(var(--c), var(--c)) bottom right / 10px 2px no-repeat,
    linear-gradient(var(--c), var(--c)) bottom right / 2px 10px no-repeat,
    var(--v-accent-wash);
  pointer-events: none;
  will-change: transform, width, height;
}

.vibe-sel-box--preview {
  border-style: dashed;
  background: var(--v-accent-wash);
}

.vibe-sel-chip {
  position: absolute;
  top: -10px;
  left: -10px;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 10px 10px 10px 3px;
  background: var(--v-accent);
  color: var(--v-on-accent);
  box-shadow: 0 0 0 1.5px #fff, var(--v-shadow-sm);
  font: 600 11px/20px var(--v-font);
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.vibe-sel-bar {
  position: fixed;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 4px;
  height: 44px;
  padding: 0 6px 0 16px;
  border-radius: var(--v-radius-lg);
  background: var(--v-surface-1);
  border: 1px solid var(--v-outline);
  box-shadow: var(--v-shadow-lg);
  pointer-events: auto;
  font-size: 13px;
  color: var(--v-text-primary);
  animation: vibe-slide-down var(--v-enter) var(--v-ease);
}

.vibe-sel-count {
  margin-right: 8px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.vibe-sel-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: none;
  border-radius: var(--v-radius-md);
  background: transparent;
  color: var(--v-text-secondary);
  font: 500 13px var(--v-font);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color var(--v-fast) var(--v-ease), color var(--v-fast) var(--v-ease);
}
.vibe-sel-btn:hover { background: var(--v-surface-hover); color: var(--v-text-primary); }
.vibe-sel-btn--primary { background: var(--v-accent); color: var(--v-on-accent); }
.vibe-sel-btn--primary:hover { background: color-mix(in srgb, var(--v-accent) 88%, #000); color: var(--v-on-accent); }
.vibe-sel-btn--primary kbd {
  min-width: 16px;
  height: 16px;
  border-color: #ffffff59;
  background: transparent;
  color: inherit;
}

/* ===== Box / lasso drawing ===== */
.vibe-draw { position: fixed; inset: 0; pointer-events: none; z-index: 3; }
.vibe-draw-svg { position: absolute; inset: 0; overflow: visible; }
.vibe-draw-path {
  fill: var(--v-accent-wash);
  stroke: var(--v-accent);
  stroke-width: 1.5;
  stroke-dasharray: 4 3;
  vector-effect: non-scaling-stroke;
}
.vibe-draw-count {
  position: fixed;
  top: 0;
  left: 0;
  height: 22px;
  padding: 0 8px;
  border-radius: var(--v-radius-sm);
  background: var(--v-tooltip-bg);
  color: var(--v-tooltip-text);
  font: 500 11px/22px var(--v-font);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  box-shadow: var(--v-shadow-md);
}
.vibe-draw-count:empty { display: none; }

/* ===== Shortcut help ===== */
.vibe-help {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: min(440px, calc(100vw - 32px));
  max-height: calc(100vh - 32px);
  overflow: auto;
  padding: 20px;
  border-radius: var(--v-radius-lg);
  background: var(--v-surface-1);
  border: 1px solid var(--v-outline);
  box-shadow: var(--v-shadow-lg);
  pointer-events: auto;
  z-index: 20;
  font-size: 13px;
  animation: vibe-fade-in var(--v-enter) var(--v-ease);
}
.vibe-help-title { font-size: 15px; font-weight: 600; margin-bottom: 12px; }
.vibe-help-row {
  display: grid;
  grid-template-columns: 148px 1fr;
  align-items: center;
  gap: 12px;
  min-height: 32px;
  border-top: 1px solid var(--v-outline);
  color: var(--v-text-secondary);
}
.vibe-help-keys { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; color: var(--v-text-muted); font-size: 11px; }

/* ===== Toolbar selection tools ===== */
.vibe-toolbar-tools { display: none; align-items: center; gap: 2px; }
.vibe-toolbar.is-annotating .vibe-toolbar-tools { display: flex; }
.vibe-toolbar-tools .vibe-toolbar-btn.active {
  background: var(--v-surface-2);
  color: var(--v-text-primary);
  box-shadow: inset 0 0 0 1px var(--v-outline-highlight);
}
.vibe-toolbar-tools .vibe-tb-freeze.active {
  background: var(--v-highlight-wash);
  color: var(--v-highlight);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--v-highlight) 40%, transparent);
}

/* ===== Group (multi-element) annotations ===== */
.vibe-badge.vibe-badge--member {
  width: auto;
  min-width: 22px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px 9px 9px 3px;
  background: var(--v-surface-1);
  color: var(--v-badge-bg);
  box-shadow: inset 0 0 0 1.5px var(--v-badge-bg), var(--v-shadow-sm);
  font-size: 10px;
  transform: none;
}
.vibe-badge.vibe-badge--member:hover { transform: none; }

.vibe-popover--group .vibe-popover-title { justify-content: space-between; }
.vibe-group-title { font-size: 13px; font-weight: 600; color: var(--v-text-primary); font-variant-numeric: tabular-nums; }
.vibe-group-mode { font-size: 12px; color: var(--v-text-muted); }

.vibe-group-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  max-height: 116px;
  overflow: auto;
  padding: 0 16px 12px;
}

.vibe-group-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  height: 26px;
  padding: 0 2px 0 4px;
  border-radius: var(--v-radius-sm);
  background: var(--v-surface-2);
  border: 1px solid var(--v-outline);
  font-size: 11px;
}
.vibe-group-chip code {
  font: 11px var(--v-font-mono);
  color: var(--v-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 200px;
}
.vibe-group-chip.is-missing { opacity: 0.55; text-decoration: line-through; }
.vibe-group-idx {
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border-radius: 9px 9px 9px 2px;
  background: var(--v-accent);
  color: var(--v-on-accent);
  font: 600 10px/18px var(--v-font);
  font-variant-numeric: tabular-nums;
  text-align: center;
}
.vibe-group-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border: none;
  border-radius: var(--v-radius-xs);
  background: transparent;
  color: var(--v-text-muted);
  cursor: pointer;
  transition: background-color var(--v-fast) var(--v-ease), color var(--v-fast) var(--v-ease);
}
.vibe-group-remove svg { width: 12px; height: 12px; }
.vibe-group-remove:hover { background: var(--v-surface-hover); color: var(--v-text-primary); }

.vibe-copy-prompt-btn:hover { color: var(--v-text-primary); background: var(--v-surface-hover); }
.vibe-copy-prompt-btn.is-done { color: var(--v-success); }

/* ===== Inspection toast ===== */
.vibe-toast {
  position: fixed;
  top: 16px;
  left: 0;
  right: 0;
  width: fit-content;
  margin: 0 auto;
  max-width: min(560px, calc(100vw - 32px));
  padding: 10px 16px;
  border-radius: var(--v-radius-lg);
  background: var(--v-tooltip-bg);
  border: 1px solid var(--v-tooltip-border);
  color: var(--v-tooltip-text);
  box-shadow: var(--v-shadow-lg);
  font-size: 13px;
  font-weight: 500;
  text-align: center;
  pointer-events: none;
  animation: vibe-toast-in var(--v-enter) var(--v-ease) forwards;
  z-index: 10;
}
.vibe-toast--anchored {
  right: auto;
  margin: 0;
  max-width: min(400px, calc(100vw - 32px));
  text-align: left;
}
.vibe-toast.vibe-toast--anchored .sub { justify-content: flex-start; }
.vibe-toast--out { animation: vibe-toast-out var(--v-enter) var(--v-ease) forwards; }
.vibe-toast p { margin: 0; }
.vibe-toast .sub {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px 12px;
  margin-top: 6px;
  font-size: 12px;
  font-weight: 400;
  color: #a1a1aa;
}
.vibe-toast-hint { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.vibe-toast kbd {
  min-width: 16px;
  height: 16px;
  font-size: 10px;
  border-color: #ffffff2e;
  background: #ffffff14;
  color: #fafafa;
}

/* ===== Badges: comment pins with one sharp corner pointing at the target ===== */
.vibe-badge {
  position: fixed;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 11px 11px 11px 3px;
  background: var(--v-badge-bg);
  color: #fff;
  box-shadow: 0 0 0 1.5px #fff, var(--v-shadow-md);
  font: 600 11px/1 var(--v-font);
  font-variant-numeric: tabular-nums;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  cursor: pointer;
  z-index: 5;
  transform: translateX(-50%);
  transition: box-shadow var(--v-fast) var(--v-ease);
  user-select: none;
}

.vibe-badge:hover {
  box-shadow: 0 0 0 1.5px #fff, 0 0 0 4px color-mix(in srgb, var(--v-badge-bg) 30%, transparent), var(--v-shadow-md);
}

.vibe-badge.targeted {
  animation: vibe-ring 0.8s var(--v-ease) 2;
}

.vibe-badge-tooltip {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  max-width: 260px;
  padding: 6px 10px;
  border-radius: var(--v-radius-md);
  background: var(--v-tooltip-bg);
  border: 1px solid var(--v-tooltip-border);
  color: var(--v-tooltip-text);
  box-shadow: var(--v-shadow-md);
  font: 400 12px/1.4 var(--v-font);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity var(--v-fast) var(--v-ease), visibility var(--v-fast);
  z-index: 20;
}

.vibe-badge:hover .vibe-badge-tooltip {
  opacity: 1;
  visibility: visible;
}

/* ===== Annotation popover ===== */
.vibe-popover-anchor {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: auto;
  z-index: 10;
  cursor: default !important;
}

.vibe-popover {
  position: relative;
  pointer-events: auto;
  width: 344px;
  background: var(--v-surface-1);
  border: 1px solid var(--v-outline);
  border-radius: var(--v-radius-lg);
  box-shadow: var(--v-shadow-lg);
  animation: vibe-slide-up var(--v-enter) var(--v-ease) forwards;
  overflow: visible;
  cursor: default !important;
}

.vibe-popover.dragging { user-select: none; }

.vibe-drag-handle {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 44px;
  cursor: grab;
}
.vibe-drag-handle:active { cursor: grabbing; }

.vibe-popover-title {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 12px 0 16px;
  font-size: 12px;
  font-weight: 400;
  color: var(--v-text-muted);
  pointer-events: none;
}
.vibe-popover-title > * { pointer-events: none; }
.vibe-popover-title > button { pointer-events: auto; }
.vibe-popover-title code {
  display: inline-block;
  max-width: 220px;
  margin-left: 4px;
  padding: 2px 6px;
  border-radius: var(--v-radius-xs);
  background: var(--v-surface-2);
  font: 500 12px var(--v-font-mono);
  color: var(--v-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.vibe-tab-bar {
  display: flex;
  gap: 2px;
  margin: 0 16px 8px;
  padding: 2px;
  border-radius: var(--v-radius-md);
  background: var(--v-surface-2);
  overflow-x: auto;
  scrollbar-width: none;
}
.vibe-tab-bar::-webkit-scrollbar { display: none; }
.vibe-tab {
  flex: 1;
  height: 26px;
  padding: 0 8px;
  background: none;
  border: none;
  border-radius: var(--v-radius-sm);
  color: var(--v-text-secondary);
  font: 500 12px var(--v-font);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color var(--v-fast) var(--v-ease), color var(--v-fast) var(--v-ease);
}
.vibe-tab:hover { color: var(--v-text-primary); }
.vibe-tab.active {
  color: var(--v-text-primary);
  background: var(--v-surface-1);
  box-shadow: var(--v-shadow-sm), inset 0 0 0 1px var(--v-outline);
}

.vibe-tab-panel { padding-top: 4px; }

.vibe-raw-css {
  width: 100%;
  min-height: 120px;
  max-height: 200px;
  resize: vertical;
  font-family: var(--v-font-mono);
  font-size: 11px;
  line-height: 1.6;
  color: var(--v-text-primary);
  background: var(--v-surface-2);
  border: 1px solid var(--v-outline);
  border-radius: var(--v-radius-md);
  padding: 8px 12px;
  outline: none;
  white-space: pre;
  overflow-x: auto;
  tab-size: 2;
}
.vibe-raw-css:focus { border-color: var(--v-highlight); }

.vibe-design-toolbar {
  padding: 4px 16px 12px;
  border-bottom: 1px solid var(--v-outline);
}

.vibe-design-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.vibe-design-row + .vibe-design-row { margin-top: 6px; }

.vibe-design-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--v-text-muted);
  flex-shrink: 0;
}

.vibe-design-icon svg { width: 14px; height: 14px; }

.vibe-stepper {
  display: flex;
  align-items: center;
  height: 28px;
  border: 1px solid var(--v-outline);
  border-radius: var(--v-radius-sm);
  background: var(--v-textarea-bg);
  transition: border-color var(--v-fast) var(--v-ease);
}
.vibe-stepper:focus-within { border-color: var(--v-highlight); }

.vibe-stepper-input {
  width: 40px;
  height: 26px;
  text-align: center;
  border: none;
  background: none;
  font-family: var(--v-font-mono);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--v-text-primary);
  outline: none;
  -moz-appearance: textfield;
  padding: 0;
}

.vibe-stepper-unit {
  font-family: var(--v-font-mono);
  font-size: 10px;
  color: var(--v-text-secondary);
  padding: 0 5px 0 0;
  user-select: none;
}

.vibe-content-row { align-items: flex-start; }
.vibe-content-icon { padding-top: 4px; }
.vibe-content-input {
  flex: 1;
  min-height: 26px;
  max-height: calc(11px * 1.5 * 8 + 10px);
  border: 1px solid var(--v-outline);
  border-radius: var(--v-radius-sm);
  background: var(--v-textarea-bg);
  font-family: var(--v-font-mono);
  font-size: 11px;
  line-height: 1.5;
  color: var(--v-text-primary);
  padding: 3px 6px;
  outline: none;
  box-sizing: border-box;
  min-width: 0;
  resize: none;
  overflow-y: auto;
}
.vibe-content-input:focus { border-color: var(--v-accent); }

.vibe-align-group {
  display: flex;
  border: 1px solid var(--v-outline);
  border-radius: var(--v-radius-sm);
  overflow: hidden;
}

.vibe-align-btn {
  width: 26px;
  height: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  border-right: 1px solid var(--v-outline);
  color: var(--v-text-secondary);
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
  padding: 0;
}

.vibe-align-btn:last-child {
  border-right: none;
}

.vibe-align-btn:hover {
  background: var(--v-surface-hover);
}

.vibe-align-btn.active {
  background: var(--v-surface-hover);
  color: var(--v-text-primary);
}

.vibe-align-btn svg {
  width: 12px;
  height: 12px;
}

.vibe-design-reset {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin-left: auto;
  padding: 0;
  border: none;
  border-radius: var(--v-radius-sm);
  background: none;
  color: var(--v-text-secondary);
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, visibility 0s;
  visibility: hidden;
}

.vibe-design-reset:hover {
  color: var(--v-text-primary);
  background: var(--v-surface-hover);
}

.vibe-toggle-group { display:flex; border:1px solid var(--v-outline); border-radius:var(--v-radius-sm); overflow:hidden; }
.vibe-toggle-btn { height: 26px; padding:0 6px; background:none; border:none; border-right:1px solid var(--v-outline); color:var(--v-text-secondary); cursor:pointer; font-family:var(--v-font); font-size:11px; font-weight:500; transition:background .15s,color .15s; display:flex; align-items:center; justify-content:center; }
.vibe-toggle-btn:last-child { border-right:none; }
.vibe-toggle-btn:hover { background:var(--v-surface-hover); }
.vibe-toggle-btn.active { background:var(--v-surface-hover); color:var(--v-text-primary); }
.vibe-toggle-btn svg { width:12px; height:12px; }

.vibe-split-btn { width: 26px; height: 26px; display:flex; align-items:center; justify-content:center; background:none; border:1px solid var(--v-outline); border-radius:var(--v-radius-sm); color:var(--v-text-secondary); cursor:pointer; margin-left:auto; flex-shrink:0; padding:0; }
.vibe-split-btn:hover { background:var(--v-surface-hover); color:var(--v-text-primary); }
.vibe-split-btn.active { background:var(--v-surface-hover); color:var(--v-text-primary); }

.vibe-stepper-sm { flex:1; min-width:0; }
.vibe-stepper-sm .vibe-stepper-input, .vibe-stepper-sm .vibe-stepper-text { width:100%; }

.vibe-sizing-row { display:flex; align-items:center; gap:10px; }
.vibe-sizing-row + .vibe-sizing-row { margin-top:5px; }
.vibe-sizing-pair { display:flex; align-items:center; gap:4px; flex:1; min-width:0; }

.vibe-stepper-text { width:56px; height: 26px; text-align:center; border:none; background:none; font-family:var(--v-font-mono); font-size:11px; color:var(--v-text-primary); outline:none; padding:0; }

.vibe-section-header { display:flex; align-items:center; justify-content:space-between; margin-top:6px; margin-bottom:3px; }
.vibe-section-header:first-child { margin-top:0; }
.vibe-section-label { font-family:var(--v-font); font-size:11px; font-weight:500; color:var(--v-text-secondary); }

.vibe-stepper-grow { flex:1; min-width:0; }
.vibe-stepper-grow .vibe-stepper-text { width:100%; }

.vibe-flex-options { margin-top:6px; }
.vibe-grid-options { margin-top:6px; }

.vibe-prop-spacer { width:8px; flex-shrink:0; }

.vibe-spacing-row { display:flex; align-items:center; gap:5px; }
.vibe-spacing-row + .vibe-spacing-row { margin-top:5px; }
.vibe-spacing-inputs { flex:1; min-width:0; display:flex; align-items:center; gap:5px; }

.vibe-flow-group { width:100%; }
.vibe-flow-group .vibe-toggle-btn { flex:1; padding:0 6px; height:24px; }
.vibe-flow-group .vibe-toggle-btn svg { width:14px; height:14px; }

.vibe-layout-split { display:flex; gap:12px; align-items:flex-start; margin-top:6px; }
.vibe-layout-left { flex:1; min-width:0; }
.vibe-layout-right { flex:1; min-width:0; display:flex; flex-direction:column; gap:4px; }
.vibe-gap-row { margin-top:4px; align-items:center; }
.vibe-gap-label { font-family:var(--v-font); font-size:11px; color:var(--v-text-secondary); white-space:nowrap; flex-shrink:0; margin-right:4px; }
.vibe-gap-input-row .vibe-stepper-input { flex:1; width:auto; }
.vibe-gap-input-row.disabled { opacity:0.35; pointer-events:none; }

.vibe-check-label { display:flex; align-items:center; gap:6px; cursor:pointer; font-family:var(--v-font); font-size:11px; color:var(--v-text-secondary); white-space:nowrap; user-select:none; padding:4px 0; }
.vibe-check-label input[type="checkbox"] { appearance:none; -webkit-appearance:none; width:14px; height:14px; margin:0; border:1.5px solid var(--v-text-secondary); border-radius:3px; background:none; cursor:pointer; flex-shrink:0; position:relative; transition:background .12s, border-color .12s; }
.vibe-check-label input[type="checkbox"]:checked { background:var(--v-accent); border-color:var(--v-accent); }
.vibe-check-label input[type="checkbox"]:checked::after { content:''; position:absolute; left:3.5px; top:1px; width:4px; height:7px; border:solid var(--v-on-accent); border-width:0 1.5px 1.5px 0; transform:rotate(45deg); }

.vibe-align-matrix { display:grid; grid-template-columns:repeat(3,1fr); gap:2px; border:1px solid var(--v-outline); border-radius:var(--v-radius-sm); overflow:hidden; background:var(--v-textarea-bg); padding:3px; width:100%; }
.vibe-matrix-cell { height:18px; display:flex; align-items:center; justify-content:center; background:none; border:none; border-radius:3px; cursor:pointer; padding:0; transition:background .12s; }
.vibe-matrix-cell:hover { background:var(--v-surface-hover); }
.vibe-matrix-cell.active { background:var(--v-surface-hover); }
.vibe-matrix-dot { width:4px; height:4px; border-radius:50%; background:var(--v-text-secondary); opacity:0.5; transition:transform .12s, background-color .12s; }
.vibe-matrix-cell.active .vibe-matrix-dot { background:var(--v-accent); opacity:1; transform:scale(1.4); }

.vibe-design-icon-label { display:flex; align-items:center; justify-content:center; color:var(--v-text-secondary); font-family:var(--v-font-mono); font-size:10px; font-weight:600; width:12px; flex-shrink:0; }
.vibe-design-icon-label-wide { width:auto; }

.vibe-color-row { display:flex; align-items:center; gap:6px; }
.vibe-color-swatch { width:20px; height:20px; border-radius:4px; border:1px solid var(--v-outline); cursor:pointer; padding:0; flex-shrink:0; position:relative; }
.vibe-color-swatch:hover { border-color:var(--v-outline-highlight); }
.vibe-color-input { width:70px; height: 26px; border:1px solid var(--v-outline); border-radius:var(--v-radius-sm); background:var(--v-textarea-bg); font-family:var(--v-font-mono); font-size:10px; color:var(--v-text-primary); padding:0 6px; outline:none; }
.vibe-color-input:focus { border-color:var(--v-accent); }
.vibe-color-input-inline { width:58px; }

.vibe-color-palette { position:absolute; bottom:calc(100% + 4px); left:0; background:var(--v-surface); border:1px solid var(--v-outline); border-radius:var(--v-radius-sm); padding:6px; display:grid; grid-template-columns:repeat(auto-fill,22px); gap:4px; z-index:10; box-shadow:0 4px 12px rgba(0,0,0,.12); min-width:120px; max-width:240px; }
.vibe-color-palette-swatch { width: 26px; height: 26px; border-radius:4px; border:1px solid var(--v-outline); cursor:pointer; padding:0; transition:transform .1s; }
.vibe-color-palette-swatch:hover { border-color:var(--v-outline-highlight); }
.vibe-color-palette-swatch.active { outline:2px solid var(--v-accent); outline-offset:1px; }
.vibe-color-palette-empty { font-size:11px; color:var(--v-text-secondary); padding:4px; grid-column:1/-1; }

.vibe-warning {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 8px 14px;
  padding: 8px 10px;
  background: var(--v-warning-container);
  border-radius: 6px;
  font-size: 12px;
  color: var(--v-on-warning-container);
}

.vibe-warning svg {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}


.vibe-warning {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 8px 16px 0;
  padding: 8px 12px;
  background: var(--v-warning-container);
  border-radius: var(--v-radius-md);
  font-size: 12px;
  color: var(--v-on-warning-container);
}
.vibe-warning svg { width: 16px; height: 16px; flex-shrink: 0; }

/* ===== Comment field ===== */
.vibe-popover-body { padding: 0 16px 12px; }
.vibe-design-toolbar:not([style*="none"]) ~ .vibe-popover-body { padding-top: 12px; }

.vibe-input-wrap { position: relative; }

.vibe-textarea {
  display: block;
  width: 100%;
  min-height: 88px;
  padding: 10px 12px 28px;
  border: 1px solid var(--v-outline-highlight);
  border-radius: var(--v-radius-md);
  background: var(--v-textarea-bg);
  color: var(--v-text-primary);
  font: 400 14px/1.45 var(--v-font);
  resize: vertical;
  transition: border-color var(--v-fast) var(--v-ease), box-shadow var(--v-fast) var(--v-ease);
}
.vibe-textarea:focus,
.vibe-textarea:focus-visible {
  outline: none;
  border-color: var(--v-highlight);
  box-shadow: 0 0 0 3px var(--v-highlight-wash);
}
.vibe-textarea::placeholder { color: var(--v-text-muted); }

.vibe-kbd-hint {
  position: absolute;
  bottom: 8px;
  right: 10px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--v-text-muted);
  pointer-events: none;
}
.vibe-kbd-hint kbd { min-width: 16px; height: 16px; font-size: 10px; color: var(--v-text-secondary); }

.vibe-popover-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 12px 12px 16px;
}
.vibe-footer-left { display: flex; align-items: center; gap: 2px; min-width: 0; }
.vibe-footer-left .vibe-btn-icon:first-child { margin-left: -6px; }
.vibe-footer-right { display: flex; align-items: center; gap: 4px; }
.vibe-viewport-info {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 4px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--v-text-muted);
  white-space: nowrap;
}
.vibe-viewport-info svg { width: 14px; height: 14px; flex-shrink: 0; }

/* ===== Buttons ===== */
.vibe-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 14px;
  border-radius: var(--v-radius-md);
  font: 500 13px var(--v-font);
  cursor: pointer;
  border: none;
  transition: background-color var(--v-fast) var(--v-ease), color var(--v-fast) var(--v-ease), transform var(--v-fast) var(--v-ease);
  user-select: none;
  white-space: nowrap;
}
.vibe-btn:active:not(:disabled) { transform: scale(0.98); }
.vibe-btn svg { width: 16px; height: 16px; }

.vibe-btn-primary { background: var(--v-ink); color: var(--v-on-ink); }
.vibe-btn-primary:hover { background: color-mix(in srgb, var(--v-ink) 86%, var(--v-surface-1)); }
.vibe-btn-primary:disabled {
  background: var(--v-secondary-btn-bg);
  color: var(--v-text-muted);
  cursor: not-allowed;
}

.vibe-btn-secondary { background: transparent; color: var(--v-text-secondary); }
.vibe-btn-secondary:hover { background: var(--v-surface-hover); color: var(--v-text-primary); }

.vibe-btn-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: var(--v-radius-md);
  background: transparent;
  color: var(--v-text-muted);
  cursor: pointer;
  transition: background-color var(--v-fast) var(--v-ease), color var(--v-fast) var(--v-ease);
}
.vibe-btn-icon svg { width: 16px; height: 16px; }
.vibe-btn-icon:hover { color: var(--v-danger); background: var(--v-danger-hover); }

/* ===== Floating toolbar ===== */
.vibe-toolbar {
  position: fixed;
  top: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  gap: 2px;
  height: 44px;
  padding: 0 4px;
  background: var(--v-surface-1);
  border: 1px solid var(--v-outline);
  border-radius: var(--v-radius-lg);
  box-shadow: var(--v-shadow-md);
  pointer-events: auto;
  z-index: 50;
  user-select: none;
  cursor: default;
}

.vibe-toolbar.dragging { cursor: grabbing; box-shadow: var(--v-shadow-lg); }
.vibe-toolbar.dragging .vibe-toolbar-drag-handle { cursor: grabbing; }

.vibe-toolbar-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: var(--v-radius-md);
  border: none;
  background: transparent;
  color: var(--v-text-secondary);
  cursor: pointer;
  transition: background-color var(--v-fast) var(--v-ease), color var(--v-fast) var(--v-ease);
}
.vibe-toolbar-btn:hover { background: var(--v-surface-hover); color: var(--v-text-primary); }
.vibe-toolbar-btn svg { width: 18px; height: 18px; stroke-width: 1.75; }

.vibe-toolbar-btn.vibe-tb-annotate.active { background: var(--v-accent); color: var(--v-on-accent); }
.vibe-toolbar-btn.vibe-tb-annotate.active:hover { background: color-mix(in srgb, var(--v-accent) 88%, #000); }
.vibe-toolbar-btn.vibe-tb-annotate.active svg { fill: currentColor; }

.vibe-toolbar-btn:disabled { opacity: 0.35; cursor: not-allowed; }
.vibe-toolbar-btn:disabled:hover { background: transparent; color: var(--v-text-secondary); }

.vibe-toolbar-divider {
  width: 1px;
  height: 20px;
  margin: 0 4px;
  background: var(--v-outline);
}

.vibe-toolbar-drag-handle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 34px;
  cursor: grab;
}
.vibe-toolbar-drag-handle::after {
  content: '';
  width: 6px;
  height: 14px;
  background: radial-gradient(circle, var(--v-text-muted) 1px, transparent 1.4px) 0 0 / 3px 4.66px;
  opacity: 0.7;
  transition: opacity var(--v-fast) var(--v-ease);
}
.vibe-toolbar-drag-handle:hover::after { opacity: 1; }
.vibe-toolbar-drag-handle:active { cursor: grabbing; }

.vibe-status-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.vibe-status-dot.online  { background: var(--v-success); box-shadow: 0 0 0 3px color-mix(in srgb, var(--v-success) 18%, transparent); }
.vibe-status-dot.offline { background: var(--v-text-muted); }

.vibe-toolbar-inner { display: flex; align-items: center; gap: 2px; }

.vibe-toolbar.collapsed { padding: 0 4px; }
.vibe-toolbar.collapsed .vibe-tb-collapse { overflow: hidden; }
.vibe-toolbar.collapsed .vibe-tb-collapse img { width: 24px; height: 24px; border-radius: var(--v-radius-sm); }
.vibe-toolbar.collapsed .vibe-toolbar-inner { display: none; }

.vibe-toolbar-count {
  position: absolute;
  top: 1px;
  right: 1px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px 8px 8px 2px;
  background: var(--v-accent);
  color: var(--v-on-accent);
  box-shadow: 0 0 0 1.5px var(--v-surface-1);
  font: 600 10px/16px var(--v-font);
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.vibe-toolbar-tip {
  position: absolute;
  top: calc(100% + 10px);
  left: 50%;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 8px;
  border-radius: var(--v-radius-sm);
  background: var(--v-tooltip-bg);
  border: 1px solid var(--v-tooltip-border);
  color: var(--v-tooltip-text);
  box-shadow: var(--v-shadow-md);
  font: 500 12px/1 var(--v-font);
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transform: translate(-50%, -2px);
  transition: opacity var(--v-fast) var(--v-ease), transform var(--v-fast) var(--v-ease), visibility var(--v-fast);
}
.vibe-toolbar-tip kbd {
  min-width: 16px;
  height: 16px;
  font-size: 10px;
  border-color: #ffffff2e;
  background: #ffffff14;
  color: inherit;
}
.vibe-toolbar:has(.vibe-settings-dropdown) .vibe-toolbar-tip { display: none; }
.vibe-toolbar-btn:hover .vibe-toolbar-tip {
  opacity: 1;
  visibility: visible;
  transform: translate(-50%, 0);
  transition-delay: 300ms;
}

/* ===== View all panel (every page on this site) ===== */
.vibe-toolbar-btn.vibe-tb-viewall.active { background: var(--v-surface-hover); color: var(--v-text-primary); }

.vibe-settings-dropdown.vibe-viewall { width: 360px; }
.vibe-viewall .vibe-theme-btn:disabled { opacity: 0.35; cursor: not-allowed; background: none; }
.vibe-viewall .vibe-va-delete-all:not(:disabled):hover { color: var(--v-danger); background: var(--v-danger-hover); }
.vibe-viewall .vibe-theme-btn.is-done { color: var(--v-success); }

/* Two classes so it beats the later .vibe-settings-body rule */
.vibe-viewall .vibe-va-body { padding: 4px 0; max-height: var(--va-list-max, min(460px, calc(100vh - 140px))); }

.vibe-va-group + .vibe-va-group { border-top: 1px solid var(--v-outline); margin-top: 4px; padding-top: 4px; }

.vibe-va-group-head {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 36px;
  padding: 0 8px 0 10px;
}

.vibe-va-route {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  height: 26px;
  padding: 0 6px;
  border: none;
  border-radius: var(--v-radius-sm);
  background: none;
  color: var(--v-text-secondary);
  font: 500 12px var(--v-font-mono);
  cursor: pointer;
  transition: background-color var(--v-fast) var(--v-ease), color var(--v-fast) var(--v-ease);
}
.vibe-va-route:not(:disabled):hover { background: var(--v-surface-hover); color: var(--v-text-primary); }
.vibe-va-route:disabled { cursor: default; color: var(--v-text-primary); }
.vibe-va-route svg { width: 12px; height: 12px; flex-shrink: 0; opacity: 0.7; }
.vibe-va-path { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.vibe-va-here {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: var(--v-radius-full);
  background: var(--v-accent-wash);
  color: color-mix(in srgb, var(--v-accent) 72%, var(--v-text-primary));
  font: 600 10px/16px var(--v-font);
}

.vibe-va-count {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--v-secondary-btn-bg);
  color: var(--v-text-muted);
  font: 600 10px/18px var(--v-font);
  font-variant-numeric: tabular-nums;
  text-align: center;
  margin-right: auto;
}

.vibe-va-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: var(--v-radius-sm);
  background: none;
  color: var(--v-text-muted);
  cursor: pointer;
  opacity: 0;
  transition: opacity var(--v-fast) var(--v-ease), color var(--v-fast) var(--v-ease), background-color var(--v-fast) var(--v-ease);
}
.vibe-va-icon svg { width: 13px; height: 13px; stroke-width: 1.75; }
.vibe-va-icon:hover { background: var(--v-surface-hover); color: var(--v-text-primary); }
.vibe-va-icon.vibe-va-del:hover, .vibe-va-icon.vibe-va-clear:hover { color: var(--v-danger); background: var(--v-danger-hover); }
.vibe-va-icon.is-done { color: var(--v-success); opacity: 1; }
.vibe-va-group-head:hover .vibe-va-icon,
.vibe-va-card:hover .vibe-va-icon,
.vibe-va-icon:focus-visible,
.vibe-va-card:focus-within .vibe-va-icon { opacity: 1; }

.vibe-va-card {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 4px;
  padding: 7px 8px 7px 12px;
  border-radius: var(--v-radius-md);
  cursor: pointer;
  transition: background-color var(--v-fast) var(--v-ease);
}
.vibe-va-card:hover { background: var(--v-surface-hover); }

.vibe-va-card-body { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0; }
.vibe-va-open {
  display: flex;
  flex: 1;
  min-width: 0;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.vibe-va-open:focus-visible { outline: 2px solid var(--v-highlight); outline-offset: 4px; border-radius: var(--v-radius-sm); }

.vibe-va-comment {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 13px;
  line-height: 1.4;
  color: var(--v-text-primary);
  overflow-wrap: anywhere;
}
.vibe-va-comment.empty { color: var(--v-text-muted); font-style: italic; }

.vibe-va-meta { display: flex; align-items: center; gap: 8px; min-width: 0; }
.vibe-va-selector {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: 400 11px/1.4 var(--v-font-mono);
  color: var(--v-text-muted);
}
.vibe-va-changes { flex-shrink: 0; font-size: 11px; color: var(--v-highlight); }

.vibe-va-empty {
  padding: 28px 24px;
  text-align: center;
  font-size: 13px;
  line-height: 1.5;
  color: var(--v-text-muted);
}
.vibe-va-empty strong { color: var(--v-text-primary); font-weight: 600; }

/* View all cards that were just copied */
.vibe-va-card.just-copied { animation: vibe-va-copied 1.8s var(--v-ease); }
@keyframes vibe-va-copied {
  0%, 45% { background: var(--v-accent-wash); }
  100% { background: transparent; }
}

/* ===== Copied preview (what went into the prompt) ===== */
.vibe-settings-dropdown.vibe-copied { width: 340px; }
.vibe-copied .vibe-cp-body { padding: 4px 0 6px; max-height: var(--va-list-max, 320px); }
.vibe-cp-check { display: inline-flex; align-self: center; color: var(--v-success); }
.vibe-cp-check svg { width: 14px; height: 14px; stroke-width: 2.5; }

.vibe-cp-page {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 8px 14px 2px;
  font: 500 11px var(--v-font-mono);
  color: var(--v-text-secondary);
}

.vibe-cp-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 0 4px;
  padding: 7px 10px;
  border-radius: var(--v-radius-md);
  transition: background-color var(--v-fast) var(--v-ease);
}
.vibe-cp-row[role="button"] { cursor: pointer; }
.vibe-cp-row[role="button"]:hover { background: var(--v-surface-hover); }
.vibe-cp-row:focus-visible { outline: 2px solid var(--v-highlight); outline-offset: -2px; }

.vibe-cp-num {
  flex-shrink: 0;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 10px;
  background: var(--v-accent-wash);
  color: color-mix(in srgb, var(--v-accent) 72%, var(--v-text-primary));
  font: 600 11px/20px var(--v-font);
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.vibe-cp-main { display: flex; flex-direction: column; gap: 3px; flex: 1; min-width: 0; }
.vibe-cp-el { display: flex; align-items: center; gap: 6px; min-width: 0; }
.vibe-cp-el code {
  flex-shrink: 0;
  max-width: 62%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 1px 6px;
  border-radius: var(--v-radius-sm);
  background: var(--v-secondary-btn-bg);
  color: var(--v-text-primary);
  font: 500 11px/16px var(--v-font-mono);
}
.vibe-cp-extra { flex-shrink: 0; font: 600 10px var(--v-font); color: var(--v-text-muted); }
.vibe-cp-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  color: var(--v-text-muted);
}
.vibe-cp-comment {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  line-height: 1.4;
  color: var(--v-text-secondary);
}
.vibe-cp-comment.empty { color: var(--v-text-muted); font-style: italic; }

/* Shown when the extension was reloaded under an open page */
.vibe-reload-notice {
  position: fixed;
  top: 16px;
  left: 50%;
  z-index: 400;
  display: flex;
  align-items: center;
  gap: 14px;
  width: max-content;
  max-width: min(560px, calc(100vw - 32px));
  padding: 12px 12px 12px 16px;
  transform: translateX(-50%);
  background: var(--v-surface-1);
  border: 1px solid var(--v-outline);
  border-radius: var(--v-radius-lg);
  box-shadow: var(--v-shadow-lg);
  font-size: 13px;
  line-height: 1.45;
  color: var(--v-text-secondary);
  pointer-events: auto;
}
.vibe-reload-text strong { color: var(--v-text-primary); font-weight: 600; }
.vibe-reload-btn { flex-shrink: 0; }

/* Box drawn over copied elements (in our layer, so the page's own styles are untouched) */
.vibe-flash-box {
  position: fixed;
  z-index: 1;
  border: 2px solid #d97757;
  border-radius: 4px;
  pointer-events: none;
  animation: vibe-flash-box 1.8s var(--v-ease) forwards;
}
@keyframes vibe-flash-box {
  0%, 70% { opacity: 1; }
  100% { opacity: 0; }
}

/* ===== Hover peek: thumbnail + details beside a View all card or copied row ===== */
.vibe-peek {
  position: fixed;
  z-index: 200;
  width: 300px;
  background: var(--v-surface-1);
  border: 1px solid var(--v-outline);
  border-radius: var(--v-radius-lg);
  box-shadow: var(--v-shadow-lg);
  overflow: hidden;
  pointer-events: none;
  opacity: 0;
  transform: translateY(3px);
  transition: opacity var(--v-fast) var(--v-ease), transform var(--v-fast) var(--v-ease);
}
.vibe-peek.open { opacity: 1; transform: none; }

.vibe-peek-shot {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 96px;
  padding: 12px;
  background:
    repeating-conic-gradient(var(--v-surface-2) 0 25%, var(--v-surface-1) 0 50%) 0 0 / 14px 14px;
  border-bottom: 1px solid var(--v-outline);
}
.vibe-peek-shot img {
  display: block;
  max-width: 100%;
  max-height: 180px;
  border-radius: var(--v-radius-sm);
  box-shadow: 0 0 0 1px var(--v-outline), var(--v-shadow-sm);
}
.vibe-peek-empty {
  max-width: 220px;
  padding: 6px 10px;
  border-radius: var(--v-radius-sm);
  background: var(--v-surface-1);
  font-size: 12px;
  line-height: 1.45;
  text-align: center;
  color: var(--v-text-muted);
}

.vibe-peek-info { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px 12px; }
.vibe-peek-el { display: flex; align-items: center; gap: 6px; min-width: 0; }
.vibe-peek-el code {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 1px 6px;
  border-radius: var(--v-radius-sm);
  background: var(--v-secondary-btn-bg);
  color: var(--v-text-primary);
  font: 500 11px/16px var(--v-font-mono);
}
.vibe-peek-text,
.vibe-peek-meta {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  color: var(--v-text-muted);
}
.vibe-peek-meta { font-family: var(--v-font-mono); }
.vibe-peek-comment {
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
  white-space: pre-line;
  font-size: 13px;
  line-height: 1.45;
  color: var(--v-text-primary);
}
.vibe-peek-comment.empty { color: var(--v-text-muted); font-style: italic; }

@media (prefers-reduced-motion: reduce) {
  .vibe-va-card.just-copied { animation: none; background: var(--v-accent-wash); }
  .vibe-peek { transition: none; transform: none; }
}

/* ===== Settings dropdown ===== */
.vibe-settings-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: 296px;
  background: var(--v-surface-1);
  border: 1px solid var(--v-outline);
  border-radius: var(--v-radius-lg);
  box-shadow: var(--v-shadow-lg);
  animation: vibe-slide-up var(--v-enter) var(--v-ease) forwards;
  overflow: hidden;
  pointer-events: auto;
  z-index: 100;
}
.vibe-settings-dropdown.above {
  top: auto;
  bottom: calc(100% + 8px);
  animation-name: vibe-slide-down;
}

.vibe-settings-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 48px;
  padding: 0 8px 0 16px;
  border-bottom: 1px solid var(--v-outline);
}
.vibe-settings-header > div:first-child { display: flex; align-items: baseline; gap: 8px; min-width: 0; }

.vibe-settings-title {
  font: 500 12px var(--v-font-mono);
  color: var(--v-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-settings-version {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--v-text-muted);
  font-weight: 400;
  white-space: nowrap;
}

.vibe-settings-header-right { display: flex; align-items: center; gap: 4px; }

.vibe-theme-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  background: none;
  border: none;
  border-radius: var(--v-radius-md);
  color: var(--v-text-secondary);
  cursor: pointer;
  transition: color var(--v-fast) var(--v-ease), background-color var(--v-fast) var(--v-ease);
}
.vibe-theme-btn:hover { color: var(--v-text-primary); background: var(--v-surface-hover); }
.vibe-theme-btn svg { width: 16px; height: 16px; stroke-width: 1.75; }

.vibe-settings-body {
  padding: 4px;
  max-height: 440px;
  overflow-y: auto;
}

.vibe-settings-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 40px;
  padding: 4px 12px;
  border-radius: var(--v-radius-md);
  font-size: 13px;
  color: var(--v-text-primary);
}

.vibe-settings-item-left { display: flex; align-items: center; gap: 10px; }
.vibe-settings-item-left svg { width: 16px; height: 16px; stroke-width: 1.75; color: var(--v-text-muted); flex-shrink: 0; }
.vibe-settings-item-left > div > div { color: var(--v-text-muted) !important; font-size: 12px !important; }

.vibe-settings-link {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 40px;
  padding: 4px 12px;
  border: none;
  border-radius: var(--v-radius-md);
  background: none;
  font: 400 13px var(--v-font);
  color: var(--v-text-primary);
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition: background-color var(--v-fast) var(--v-ease);
}
.vibe-settings-link:hover { background: var(--v-surface-hover); }
.vibe-settings-link svg { width: 16px; height: 16px; stroke-width: 1.75; color: var(--v-text-muted); flex-shrink: 0; }

.vibe-settings-separator { height: 1px; margin: 4px 8px; background: var(--v-outline); }

.vibe-color-dot {
  width: 18px;
  height: 18px;
  padding: 0;
  border-radius: 9px 9px 9px 2px;
  border: none;
  box-shadow: inset 0 0 0 1px var(--v-outline-highlight);
  cursor: pointer;
  transition: box-shadow var(--v-fast) var(--v-ease);
}
.vibe-color-dot:hover { box-shadow: 0 0 0 2px var(--v-surface-1), 0 0 0 3px var(--v-outline-highlight); }
.vibe-color-dot.active { box-shadow: 0 0 0 2px var(--v-surface-1), 0 0 0 3.5px var(--v-text-primary); }

/* ===== Get started guide ===== */
.vibe-guide { padding: 8px 12px 12px; }
.vibe-guide-section { margin-bottom: 16px; }
.vibe-guide-section:last-child { margin-bottom: 0; }
.vibe-guide-label { font-size: 13px; font-weight: 600; color: var(--v-text-primary); margin-bottom: 6px; }
.vibe-guide-text { font-size: 12px; color: var(--v-text-secondary); line-height: 1.5; margin: 0 0 8px; }
.vibe-guide-text strong { color: var(--v-text-primary); font-weight: 500; }
.vibe-guide-cmd {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 4px 0 10px;
  margin-bottom: 6px;
  background: var(--v-surface-2);
  border: 1px solid var(--v-outline);
  border-radius: var(--v-radius-md);
}
.vibe-guide-cmd code {
  flex: 1;
  font: 11px var(--v-font-mono);
  color: var(--v-text-primary);
  overflow-x: auto;
  white-space: nowrap;
  scrollbar-width: none;
}
.vibe-guide-copy {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  padding: 0;
  background: none;
  border: none;
  border-radius: var(--v-radius-sm);
  color: var(--v-text-muted);
  cursor: pointer;
}
.vibe-guide-copy:hover { color: var(--v-text-primary); background: var(--v-surface-hover); }
.vibe-guide-tabs {
  display: flex;
  gap: 2px;
  padding: 2px;
  margin-bottom: 8px;
  border-radius: var(--v-radius-md);
  background: var(--v-surface-2);
  flex-wrap: wrap;
}
.vibe-guide-tab {
  flex: 1;
  height: 24px;
  padding: 0 8px;
  border-radius: var(--v-radius-sm);
  border: none;
  background: none;
  color: var(--v-text-secondary);
  font: 500 12px var(--v-font);
  cursor: pointer;
}
.vibe-guide-tab:hover { color: var(--v-text-primary); }
.vibe-guide-tab.active {
  background: var(--v-surface-1);
  color: var(--v-text-primary);
  box-shadow: var(--v-shadow-sm), inset 0 0 0 1px var(--v-outline);
}
.vibe-guide-panel { display: none; }
.vibe-guide-panel.active { display: block; }

/* ===== Switch ===== */
.vibe-toggle {
  position: relative;
  flex-shrink: 0;
  width: 32px;
  height: 20px;
  padding: 0;
  border: none;
  border-radius: 10px;
  background: var(--v-outline-highlight);
  cursor: pointer;
  transition: background-color var(--v-enter) var(--v-ease);
}
.vibe-toggle.on { background: var(--v-ink); }
.vibe-toggle::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px #00000033;
  transition: transform var(--v-enter) var(--v-ease);
}
.vibe-toggle.on::after { transform: translateX(12px); background: var(--v-surface-1); }

.vibe-shortcut-btn {
  min-width: 48px;
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--v-outline-highlight);
  border-bottom-width: 2px;
  border-radius: var(--v-radius-sm);
  background: var(--v-surface-1);
  font: 500 12px var(--v-font);
  color: var(--v-text-primary);
  text-align: center;
  cursor: pointer;
  transition: border-color var(--v-fast) var(--v-ease), color var(--v-fast) var(--v-ease);
}
.vibe-shortcut-btn:hover { border-color: var(--v-text-muted); }
.vibe-shortcut-btn.recording { border-color: var(--v-highlight); color: var(--v-highlight); }

/* ===== Target highlight (element being annotated) ===== */
.vibe-target-highlight {
  position: fixed;
  pointer-events: none;
  border: 1.5px solid var(--v-highlight);
  border-radius: 2px;
  background: var(--v-highlight-wash);
  z-index: 2;
  transition: transform var(--v-fast) var(--v-ease), opacity var(--v-fast) var(--v-ease);
}

/* ===== Confirm dialog ===== */
.vibe-confirm-backdrop {
  position: fixed;
  inset: 0;
  background: #09090b59;
  pointer-events: auto;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: vibe-fade-in var(--v-enter) var(--v-ease);
}

.vibe-confirm {
  width: 340px;
  padding: 20px;
  background: var(--v-surface-1);
  border: 1px solid var(--v-outline);
  border-radius: var(--v-radius-lg);
  box-shadow: var(--v-shadow-lg);
}
.vibe-confirm-title { font-size: 15px; font-weight: 600; color: var(--v-text-primary); margin-bottom: 4px; }
.vibe-confirm-msg { font-size: 13px; color: var(--v-text-secondary); margin-bottom: 20px; }
.vibe-confirm-actions { display: flex; justify-content: flex-end; gap: 8px; }

.vibe-btn-danger { background: var(--v-danger); color: #fff; }
.vibe-btn-danger:hover { background: color-mix(in srgb, var(--v-danger) 88%, #000); }
`;
