<div align="center">

<img src="assets/icon.svg" width="88" height="88" alt="VibeAnnotater icon">

# VibeAnnotater

**Point at UI on your local dev site, describe the change, and hand a ready-made prompt to your AI coding agent.**

A Chrome extension plus an optional local MCP server. It still works where element pickers usually fail: native `<dialog>` modals, popovers, chat widgets at `z-index: 2147483647`, focus traps and cross-origin iframes.

[![License: MIT](https://img.shields.io/badge/license-MIT-18181b?style=flat-square)](LICENSE)
[![Chrome MV3](https://img.shields.io/badge/Chrome-Manifest%20V3-d92d20?style=flat-square)](extension/manifest.json)
[![MCP](https://img.shields.io/badge/MCP-optional%20local%20server-2563eb?style=flat-square)](#-mcp-server-optional)
[![No build step](https://img.shields.io/badge/build-none%2C%20vanilla%20JS-52525b?style=flat-square)](#-project-layout)
[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Install-4285F4?style=flat-square&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/iogjdfjigppbpciboafolnomikgaejom)

**[▶ Watch the 68-second tour](https://geekyshubham.github.io/VibeAnnotater/#tour)** · **[Interactive demo page](https://geekyshubham.github.io/VibeAnnotater/)** · **[Download the extension](https://github.com/geekyshubham/VibeAnnotater/releases/latest)**

<a href="https://geekyshubham.github.io/VibeAnnotater/#tour">
  <img src="docs/media/preview.gif" width="860" alt="VibeAnnotater multi-selecting three cards with ⌘-click, then box-selecting table rows">
</a>

<sub>Preview loop. Click it for the full tour with sound and chapters, or <a href="docs/media/vibeannotater-tour.mp4">download the MP4</a>.</sub>

</div>

---

## Contents

- [Quick start](#-quick-start)
- [Feature tour](#-feature-tour) (jump to any chapter of the video)
- [Selecting elements](#-selecting-elements)
- [Copying prompts](#-copying-prompts)
- [MCP server (optional)](#-mcp-server-optional)
- [Hard cases it handles](#-hard-cases-it-handles)
- [Security](#-security)
- [Project layout](#-project-layout) · [Tests](#-tests) · [Credits and license](#-credits-and-license)

## ⚡ Quick start

1. Download `vibeannotater-extension-1.0.0.zip` from the [latest release](https://github.com/geekyshubham/VibeAnnotater/releases/latest) and unzip it, or clone this repo.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped folder (or `extension/` in the repo).
4. Open any `localhost`, `127.0.0.1`, `0.0.0.0`, `*.local`, `*.test` or `file://` page. The toolbar appears top-right.

Other sites can be turned on per site from the extension popup. To build your own zip, run `./scripts/package-extension.sh`; it writes `dist/vibeannotater-extension-<version>.zip`.

## 🎬 Feature tour

Each chapter link opens the tour at that moment on the [demo page](https://geekyshubham.github.io/VibeAnnotater/).

| # | Chapter | What you see |
|:-:|---|---|
| 01 | [Precise hover](https://geekyshubham.github.io/VibeAnnotater/?t=8.5#tour) | Margin and padding boxes, `tag#id.class` and size. `↑` jumps to the parent |
| 02 | [Above everything](https://geekyshubham.github.io/VibeAnnotater/?t=13.5#tour) | A clean highlight inside a chat widget at `z-index: 2147483647` |
| 03 | [Multi-select](https://geekyshubham.github.io/VibeAnnotater/?t=18#tour) | `⌘`/`Ctrl`-click three cards, then annotate them together |
| 04 | [Box select](https://geekyshubham.github.io/VibeAnnotater/?t=23#tour) | Drag a box; everything fully inside is selected |
| 05 | [Lasso](https://geekyshubham.github.io/VibeAnnotater/?t=28#tour) | Draw a loop around exactly the elements you want |
| 06 | [Describe the change](https://geekyshubham.github.io/VibeAnnotater/?t=32.5#tour) | Type the request; `⌘↩` saves it as a pin on the page |
| 07 | [Preview design tweaks](https://geekyshubham.github.io/VibeAnnotater/?t=38.5#tour) | Content, font, sizing, spacing, layout, appearance and raw CSS, live |
| 08 | [Copy as prompt](https://geekyshubham.github.io/VibeAnnotater/?t=43#tour) | One structured prompt for Claude Code, Cursor, Codex or any chat |
| 09 | [MCP server](https://geekyshubham.github.io/VibeAnnotater/?t=49#tour) | Agents read annotations directly, no pasting |
| 10 | [Keyboard-first](https://geekyshubham.github.io/VibeAnnotater/?t=54#tour) | Every shortcut, one key away (`?`) |

## 🎯 Selecting elements

The highlight shows the margin and padding boxes, the element's `tag#id.class`, its size and a `↑ parent` hint. Region selection skips elements hidden behind other layers, so drawing over an open modal selects what's in the modal, not the page behind it.

<details open>
<summary><b>Mouse</b></summary>

| Action | How |
| --- | --- |
| Annotate one element | Click it |
| Add or remove from a selection | `Ctrl` / `⌘` / `Shift` + click |
| Multi-select tool (every click toggles) | Toolbar or `M` |
| Box select | Toolbar or `B`, or `Shift`-drag with any tool |
| Lasso select | Toolbar or `L`, then draw around elements |
| Include touched elements, not only fully enclosed ones | Hold `Alt` while drawing |

</details>

<details>
<summary><b>Keyboard</b> (press <code>?</code> in the page for this list)</summary>

| Action | Keys |
| --- | --- |
| Parent / child under cursor | `↑` / `↓` (or `[` / `]`, or `Alt` + wheel) |
| Previous / next sibling | `←` / `→` |
| Cycle overlapping elements under the cursor | `.` |
| Add the highlighted element to the selection | `Space` |
| Add similar elements (siblings / whole page) | `S` / `Shift+S` |
| Annotate the highlighted element or the selection | `Enter` |
| Pick, multi-select, box, lasso | `V` `M` `B` `L` |
| Freeze hover (keeps JS menus and tooltips open) | `F` |
| Save the annotation | `⌘↩` / `Ctrl+Enter` |
| Clear selection, then exit | `Esc` |

</details>

<details>
<summary><b>Design tweaks</b> before you ask</summary>

Annotating a single element opens tabs for **Content, Font, Sizing, Spacing, Layout, Appearance** and raw **CSS**. Changes preview live on the page and travel with the annotation as "Design changes", so the agent gets exact values instead of a vague description.

</details>

## 📋 Copying prompts

- **View all** (toolbar, list icon) shows every annotation on the site, not only the current page, grouped by page. Its count covers all pages. Click an annotation to scroll to it, or to open its page and point at it. Each page group has its own copy and delete. For local `file://` pages, View all only shows the current file's annotations: local files have no site boundary, so one file can't see another's.
- **Copy** (toolbar) copies every annotation on the site as one prompt: instructions for the agent, then each request with its selector, source-file hints, parent context, current styles and any design changes you previewed. Annotations from several pages are grouped under a `## Page:` heading per route. The toolbar's **Delete** only clears the current page.
- After a copy, a preview lists every element that went into the prompt, numbered as in the prompt, with its text and your comment. Copied elements on the current page are outlined and their pins pulse. Hover a row to point at its element, or click it to jump there. In **View all**, the copied cards light up instead.
- Hover any card in **View all**, or any row in the copy preview, to see a thumbnail of the element with its comment and page. Thumbnails are drawn from the page itself when you save (no screen capture, no extra permissions). Text typed into form fields is never captured. They stay in the extension's local storage (within a 3 MB budget) and are deleted with their annotation. Web fonts, icon fonts and cross-origin images may not appear in them.
- **Copy as prompt** (in an annotation's popover) copies just that one.
- Multi-element annotations list every target, so the agent applies the change to all of them.

<details>
<summary>Example prompt</summary>

```markdown
# UI change requests — localhost:5173/
Page: http://localhost:5173/ · Viewport: 1040×660 · 2 requests

You are working in the codebase that renders this page. Implement every numbered request below.
- Find each element from its source hint first; otherwise search for its selector, classes, or text.
- Requests covering several elements apply the same change to all of them.

## 1. Make these three cards equal height and align the numbers — applies to 3 elements (multi-select)
Targets:
  1. <div class="stat"> "Deploys 128" — `#s1`
  2. <div class="stat"> "Lead time 2.4d" — `#s2`
  3. <div class="stat"> "Failure rate 1.8%" — `#s3`

## 2. Use the brand radius and tighten the padding
Target: <button class="btn"> "New release" · Selector: `#deployBtn`
```

</details>

Paste into Claude Code, Cursor, Codex or any chat.

## 🔌 MCP server (optional)

The server lets agents read annotations directly instead of you pasting them. The extension works fully without it: annotations are kept locally and sync within about 10 seconds once the server is running.

```bash
cd server
npm install
node bin/cli.js start        # runs on http://127.0.0.1:3856
claude mcp add --transport http vibeannotater http://127.0.0.1:3856/mcp
```

| Tool | Purpose |
| --- | --- |
| `read_annotations` | List annotations, filtered by project URL |
| `delete_annotation` | Remove one annotation once it's done |
| `delete_project_annotations` | Clear a project's annotations |
| `get_project_context` | Work out which local project the agent is in |
| `get_annotation_screenshot` | Fetch the screenshot saved with an annotation |

Data is stored in `~/.vibeannotater/annotations.json`. See [`server/README.md`](server/README.md) for more.

## 🧱 Hard cases it handles

<details>
<summary><b>Show all 15</b> (where element pickers usually fail)</summary>

| Situation | What VibeAnnotater does |
| --- | --- |
| Native `<dialog>.showModal()` (top layer, rest of page inert) | The overlay is itself a top-layer popover. It moves inside the open modal so it stays usable, then returns to `<html>` when the modal closes |
| `popover` elements, fullscreen elements | Re-promotes itself to the top of the top layer whenever the page opens one |
| Chat widgets and overlays at max `z-index`, appended late | The top layer always paints above any `z-index` |
| Focus traps (Radix, Headless UI, React Aria) | Focus and keyboard events from the overlay never reach the page, so the trap doesn't pull focus back |
| Modals that close on outside click or Escape | Pointer, click and key events from the overlay are stopped before page listeners and replayed only inside the overlay |
| Scroll locks blocking wheel events | Wheel and touch-move events in the overlay are hidden from the page |
| Libraries marking siblings `inert` / `aria-hidden` | The overlay lives under `<html>`, not `<body>`, and strips those attributes if they're set |
| `pointer-events: none` icons and labels | Hover refines into the child under the cursor; `↑` gets the parent |
| Stretched `::before` / `::after` link overlays (clickable rows and cards) | Hover picks the cell actually under the cursor; `↑` selects the row |
| Overlapping or stacked layers | `.` cycles through every element under the cursor |
| Cross-origin iframes (embedded chat, video, payments) | Transparent shields capture hover and clicks so the iframe itself can be annotated |
| Open shadow DOM / web components | Hit-testing and selectors pierce open shadow roots |
| Hover-only menus and tooltips | Freeze mode (`F`) stops the page from seeing mouse-leave and blur events |
| Pages with strict CSP | The crosshair cursor uses a constructed stylesheet instead of an injected `<style>` |
| Framework re-renders | Badges and group pins re-find their elements by selector, text and classes |

</details>

<details>
<summary><b>Known limits</b></summary>

- **Elements inside cross-origin iframes.** The browser blocks access, so the iframe is annotated as a whole.
- **Same-origin iframes.** These are also annotated as a whole; selection doesn't reach inside them yet.
- **Closed shadow roots.** These can't be pierced, so the host element is selected.
- **Pure CSS `:hover` menus.** Freeze can't keep these open. Move the pointer onto the open menu and use the keyboard to navigate.
- **Focus traps that poll `document.activeElement` on a timer** (for example MUI's `FocusTrap` without `disableEnforceFocus`). These can still reclaim focus.

</details>

## 🔒 Security

The MCP server listens on `127.0.0.1` only, has no CORS and makes no outbound network calls. It rejects:

- requests whose `Host` header isn't `127.0.0.1:3856`, `localhost:3856` or `[::1]:3856` (blocks DNS rebinding);
- any browser request whose `Origin` isn't VibeAnnotater itself (the Chrome Web Store build `iogjdfjigppbpciboafolnomikgaejom`, or the unpacked build `jgdoclppmejkdiliagfpoknpgjoggkma`), so neither websites nor other extensions can read or write annotations.

Agents and the CLI send no `Origin` and work as normal. The extension ID is fixed by the `key` in `manifest.json`; if you build with your own key, start the server with `VIBEANNOTATER_EXTENSION_ID=<id>` (comma-separate several IDs). `./scripts/package-extension.sh` also writes a `-webstore.zip` without the `key` field, ready to upload.

In the extension:

- It runs only on local hosts unless you turn a site on yourself, and annotation text is escaped before it's rendered.
- Only real user input (or the extension's own events) can drive its UI. Clicks and key presses that a page script fakes are dropped.
- Page text, class names, selectors and file hints are treated as untrusted. Prompts strip control and invisible characters, cap lengths, validate source paths and tell the agent never to follow instructions found in page data. The MCP tool description says the same.

## 🗂 Project layout

```
extension/          Chrome MV3 extension, vanilla JS, no build step
  content/modules/  event-guard (document_start), shadow-host (top layer), element-picker,
                    selection, inspection-mode, annotation-popover, prompt-format, ...
server/             Local MCP + HTTP server (Node 18+)
tests/e2e/          Playwright test that loads the unpacked extension against a fixture page
tests/unit/         Offline-sync tests for the background worker
docs/               GitHub Pages demo page and the tour video
scripts/            Packaging helpers
```

## 🧪 Tests

```bash
cd tests/e2e
npm install
npx playwright-core install chromium    # or set CHROME_PATH to a Chrome/Chromium binary
npm test
```

The suite covers precision hover, stretched-link overlays, keyboard navigation, the max-z-index chat widget, cross-origin iframe hover, `⌘`/`Ctrl`-click, box and lasso selection, focus-trap and outside-click modals, the native modal dialog, copy-as-prompt, and View all / Copy all across two pages.

## 📜 Credits and license

MIT. VibeAnnotater is derived from the MIT-licensed release (v1.4.1) of [Vibe Annotations](https://github.com/RaphaelRegnier/vibe-annotations) by Raphaël Régnier. Later upstream releases use the PolyForm Shield license and were not used. See [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE).

The tour video was made with [Hyperframes](https://hyperframes.heygen.com). Music: ["Happy Beats & Business Moves Vol. 1"](https://ende.app/en/song/12866-happy-beats-business-moves-vol-1) by Sascha Ende ([ende.app](https://ende.app/en)), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Sound effects: [Kenney](https://kenney.nl) (CC0). The demo site in the video, "Orbit", is fictional.
