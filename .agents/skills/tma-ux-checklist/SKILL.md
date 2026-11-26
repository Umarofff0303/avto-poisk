---
name: tma-ux-checklist
description: >-
  Telegram Mini App (TMA) and mobile WebView UX checklist for AvtoPoisk. Use whenever
  editing bottom navigation, fixed floating buttons, search bars, chat drawers, modals,
  viewport heights, Telegram links, or safe-area layouts.
---

# AvtoPoisk Telegram Mini App (TMA) UX Checklist

AvtoPoisk runs both as a mobile web app and inside Telegram Mini App (`window.Telegram.WebApp`) on Android, iOS, and Telegram Desktop. Always audit these rules before finishing UI changes:

## 1. Daylight Theme Lock Inside Dark Telegram Clients
- Keep `colorScheme: 'light'`, background `#F5F5F7`, surface `#FFFFFF`, primary `#2F80ED`, and `#1D1D1F` foreground regardless of `Telegram.WebApp.colorScheme === 'dark'`.
- `TelegramProvider` configures `setHeaderColor('#ffffff')`, `setBackgroundColor('#f4f5f7')`, and `setBottomBarColor('#ffffff')`.
- Never use Tailwind `dark:` utilities or dark-theme CSS media queries on surfaces, inputs, or modals.

## 2. Virtual Keyboard & `visualViewport` Safety
- Use `useMobileKeyboardOpen(isTma)` (implemented in `src/hooks/useMobileKeyboardOpen.ts`) so fixed bottom chrome (`.bottom-navigation` and closed `AvtoPoisk AI` trigger buttons) yields cleanly when an input, textarea, or select is focused on mobile or inside TMA.
- Never let a floating action button sit at `sm:bottom-6` when `.bottom-navigation` uses `md:hidden` (which keeps bottom nav visible up to `767px`) or stays visible inside TMA (`isTma`). Always clear bottom navigation (`bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))]`) and drop to `bottom-6` only on `md:` when `!isTma`.
- Use `--vvh` (synced to `visualViewport.height` / `Telegram.WebApp.viewportHeight`, defaulting to `100dvh`) instead of fixed `vh` heights for bottom sheets, modals, and `AiChatWidget` so virtual keyboards never clip headers or composers.
- On mobile textareas where unexpected auto-zoom degrades chat ergonomics (such as `AiChatWidget`), keep mobile font size `>= 16px` (`text-base sm:text-xs`).

## 3. Safe Area Insets (`viewportFit: 'cover'`)
- Top header (`MarketplaceShell`) applies `pt-[env(safe-area-inset-top)]` when `isTma` is true.
- `.bottom-navigation` applies `padding-bottom: env(safe-area-inset-bottom, 0px)`.
- Bottom composers (`AiChatWidget`) and footers must include `+env(safe-area-inset-bottom,0px)` clearance above iOS home indicators.

## 4. Navigation, External Links & Tap Targets
- Sync native Telegram `BackButton` in `TelegramProvider`: show on every sub-route (`pathname !== '/'`) and navigate via `router.back()` (or `/` fallback), hiding on `/`.
- Open external `https://t.me/...` links via `Telegram.WebApp.openTelegramLink(...)` when `isTma` is active so users stay smoothly inside Telegram.
- Seller Telegram inquiries MUST use `sellerTelegramLink(seller, title, oem, priceText)` so the seller receives pre-filled context (`[Part Title — Price]`), never a blank profile link.
- Minimum interactive control height on mobile/TMA is `36px–44px` (`h-9`/`h-10`/`h-11`).
- Keep horizontal overflow at `0` (`scrollWidth <= innerWidth + 1`) at `390×844` across all primary pages and overlays.

## 5. Automated Verification
Run static + live Playwright TMA checks:
```bash
node .agents/skills/design-system-enforcer/scripts/check-design-system.mjs
npx tsx .agents/skills/ui-visual-qa/scripts/visual-qa.ts
```
Verify in `visual-qa.ts` output that:
1. Focusing mobile search hides `.bottom-navigation` and floating `AvtoPoisk AI` trigger, and blurring restores both without overlap.
2. Opening `AvtoPoisk AI` at `390×844` keeps the entire drawer and send composer inside the viewport.
