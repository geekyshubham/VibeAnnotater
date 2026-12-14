# Changelog

## Unreleased

### Annotations across pages
- A new **View all** toolbar button lists every annotation on the site, grouped by page, wherever you are. Before this, switching pages hid the other pages' annotations. Its count pill covers the whole site.
- Clicking an annotation in View all scrolls to it on the current page, or opens its page and points at its pin.
- Each page group has copy and delete. The panel header has Copy all and Delete all for the site.
- For local `file://` pages, View all and Copy cover only the current file. Local files have no site boundary, so one file never lists another's annotations or thumbnails.
- **Copy** in the toolbar now copies the whole site's list as one prompt, grouped by page. **Delete** in the toolbar still only clears the current page.
- Copying now shows what was copied: a preview lists each element (numbered as in the prompt, with its text and comment), copied elements on the page are outlined and their pins pulse, and View all lights up the copied cards.
- Hovering a card in View all, or a row in the copy preview, shows a thumbnail of the element with its comment and page. Thumbnails are drawn from the DOM when an annotation is saved (no tab capture or extra permissions), kept in local extension storage within a 3 MB budget, and removed with their annotation. Values typed into form fields are never captured.
- Annotation saves, deletes and the server sync now go through the background worker one at a time, so several tabs can't overwrite each other's changes. Deleting many annotations is a single storage write.

## 1.0.0

First VibeAnnotater release. It is based on the MIT-licensed Vibe Annotations v1.4.1.

### Selection
- Multi-select tool, plus Ctrl/⌘/Shift-click to add or remove elements in any mode.
- Box select (tool or Shift-drag) and lasso select. By default they pick fully enclosed elements; hold Alt to pick touched ones.
- Region selection ignores elements hidden behind other layers.
- One annotation can cover several elements. Each extra element gets a numbered pin, and the elements can be edited or removed from the popover.
- "Similar elements" (`S` / `Shift+S`) and a floating selection bar.

### Precision
- Box-model highlight (margin and padding) with a label showing tag, id, classes and size.
- Hover refines into `pointer-events: none` children.
- Links and buttons with stretched `::before`/`::after` overlays (clickable table rows and cards) no longer capture the whole row. Hover picks the cell actually under the cursor, and `↑` selects the row.
- The hover label shows a `↑ parent` hint whenever a larger enclosing element can be selected.
- Keyboard tree navigation (`↑↓←→`, `[` `]`, Alt+wheel), cycling through overlapping elements (`.`), and Space to add to the selection.
- Freeze hover (`F`) keeps JavaScript menus and tooltips open.
- Transparent shields over iframes, so cross-origin iframes such as chat widgets can be selected.

### Interface
- New neutral graphite interface in light and dark, with one red accent reserved for selections, pins and the active annotate state.
- Selections show crop-mark corners. Pins are comment-shaped, with one sharp corner pointing at the target.
- Shortcuts appear as keycaps in tooltips, the instruction toast, the comment box and the `?` overlay.
- The instruction toast attaches to the toolbar instead of covering the page.
- The interface uses the system font. The extension no longer adds an `Inter` font to the page, which could clash with a page's own Inter.
- Muted text meets WCAG AA contrast (4.5:1), keyboard focus is always visible, and reduced-motion settings are respected.

### Offline use
- The extension works fully without the optional MCP server. Annotations are kept locally and sync automatically within 10 seconds of the server coming back. A stopped server no longer shows up as extension errors.

### Popups, modals and high z-index
- The overlay lives in the browser top layer and re-promotes itself above new dialogs, popovers and fullscreen elements.
- It moves inside an open modal `<dialog>` so the modal doesn't make it inert.
- An event-isolation layer (runs at `document_start`) keeps focus traps, outside-click handlers, page Escape hotkeys and scroll locks from reacting to the overlay.
- The overlay is protected from `inert` / `aria-hidden` set by modal libraries.
- The crosshair cursor works on pages with a strict CSP.

### Security
- The popover escapes quotes and other HTML characters in every value it shows, including design-change values synced from the server.
- The extension has a fixed ID (manifest `key`), and the server only accepts browser requests from that ID, so other extensions can no longer read or write annotations. Set `VIBEANNOTATER_EXTENSION_ID` for builds with your own key.
- Synthetic clicks, key presses and pointer events from page scripts are dropped before they reach the toolbar, popover, keyboard shortcuts or annotate mode.
- Prompts and MCP output treat page-derived text as untrusted: control and invisible characters are stripped, lengths are capped, source paths are validated and agents are told not to follow instructions in page data.

### Prompts
- Copy all, or copy one annotation, as a structured prompt for AI coding agents.

### Server
- Binds to 127.0.0.1 only and validates the Host header (blocks DNS rebinding).
- Removed CORS; rejects requests from any browser origin other than the extension.
- Removed the npm update check, so the server makes no outbound network calls.
- Accepts pointer annotations with an empty comment.
- The MCP tool description documents multi-element annotations.
