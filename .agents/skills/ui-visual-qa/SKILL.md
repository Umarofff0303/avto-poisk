---
name: ui-visual-qa
description: >-
  Verify AvtoPoisk UI rendering in headless Chromium across desktop (1440x900) and
  mobile/Telegram Mini App (390x844) viewports, capturing screenshots and checking
  horizontal overflow, real catalog rendering, TMA keyboard/focus behavior, console/page
  errors, broken images, and light-mode lock. Use after visual, layout, or responsive UI changes.
---

# AvtoPoisk Visual & Responsive QA

Run Playwright visual verification against the local Next.js app after layout, CSS, or component edits.

## Prerequisites

- Ensure the database or app server can run locally (`npm run dev` on `http://127.0.0.1:3000`, or let the script reuse an already running server).
- Set `E2E_CHROME_PATH` if Chrome is not at `/usr/bin/google-chrome`.
- Local dev/test middleware accepts `x-visual-qa: 1` only on loopback hosts when `NODE_ENV !== 'production'` so `/` renders live catalog listings in Playwright without disabling production bot protection.

## Steps

1. Run the visual QA script (optionally pass `--url=http://127.0.0.1:3000` and `--out=/tmp/avtopoisk-visual-qa`):
   ```bash
   npx tsx .agents/skills/ui-visual-qa/scripts/visual-qa.ts
   ```
2. What the script verifies on `/`, `/garage`, `/parts-list`, `/login`, and `/requests`:
   - Zero uncaught browser `pageerror` exceptions and zero HTTP `>= 500` responses.
   - Real catalog rendering on `/` (not blocked by `SCRAPER_BLOCKED`).
   - Zero horizontal overflow (`scrollWidth <= innerWidth + 1`) on both `1440×900` (desktop) and `390×844` (mobile / TMA).
   - Emulated `colorScheme: 'dark'` still keeps `body` background at daylight `#F5F5F7` (`rgb(245, 245, 247)`).
   - TMA/mobile focus QA on `390×844`: verifies `AvtoPoisk AI` clears `.bottom-navigation`, focusing mobile search hides bottom chrome cleanly, blurring restores it, and the opened AI drawer fits inside the viewport.
   - Visible `<img>` elements load cleanly (`naturalWidth > 0`).
   - Captures PNG screenshots (`desktop-*.png`, `mobile-*.png`) in the output directory.
3. Inspect the saved screenshots directly using `read_file` to verify alignment, contrast, button hierarchy, and mobile bottom-bar clearance.
