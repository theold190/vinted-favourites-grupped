# Vinted Favourites

A Chrome Manifest V3 extension that present your Vinted Spain favourites groupped by seller. It is using the session already signed in to Chrome.

This extension was vibe-coded by GitHub Copilot.

## Install in Chrome

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked** and select this project folder.
4. Sign in to `www.vinted.es` in Chrome, reload the open Vinted tab once, then open the extension from the toolbar.

The extension only runs on `https://www.vinted.es/`. It uses the existing Chrome session to follow the Vinted favourites API's `next_page_token` pagination until all pages are loaded; credentials are not copied or stored by the extension. The popup lists each seller login and the number of favourite items from the complete list. If a page request fails, the popup reports an error instead of showing a partial count.

Items marked `is_closed: true` (already sold/closed) are excluded from seller favourite counts, item-title lists, and price totals.

The extension icon is built from the editable Swift drawing in `tools/render_icon.swift`. On macOS, regenerate the PNG sizes with `swift tools/render_icon.swift icons`.

## Validation

Run `node --check popup.js && node --check content.js` to check JavaScript syntax. The extension has no build step or external dependencies.