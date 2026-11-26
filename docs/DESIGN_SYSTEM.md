# AvtoPoisk Design System

## Visual direction

AvtoPoisk uses a daylight industrial catalog on desktop, mobile, and Telegram Mini App. Search, vehicle fitment, OEM codes, and prices take priority on the home page. The interface stays locked in light mode regardless of OS or Telegram theme (`color-scheme: light`).

## Color tokens

| Token | CSS Variable | Value | Use |
| --- | --- | --- | --- |
| Background | `--background` | `#F5F5F7` | Page canvas |
| Surface | `--surface` | `#FFFFFF` | Cards, panels, menus, and inputs |
| Foreground | `--foreground` | `#1D1D1F` | Primary text on light surfaces |
| Muted | `--muted` | `#86868B` | Secondary text and metadata |
| Border | `--border` | `#E5E5EA` | 1 px solid card and panel outlines |
| Border hover | `--border-hover` | `#D1D1D6` | Interactive card and input outlines on hover |
| Brand Accent | `--accent` | `#2F80ED` | Brand mark, primary CTAs, active tabs, focus rings |
| Accent Hover | `--accent-hover` | `#1F6FD0` | Primary button hover fill and text selection |
| Accent Soft | `--accent-soft` | `#EEF6FF` | Soft active states, subtle badges, selected highlights |
| Technical Dark | — | `#1D1D1F` | Vehicle selector panel, request banner, and footer |
| Success | `--success` | `#34C759` | Confirmed availability and verified status |
| Danger | `--danger` | `#FF3B30` | Errors, destructive actions, out-of-stock warnings |

Status colors describe data supplied by the API. Show an exact stock quantity only when the API provides one.

## Typography

- Headings and UI body text use the system sans stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`) via `--font-sans` / `--font-display`.
- Technical values (every OEM code, VIN, year, and UZS or USD price, including editable values, secondary prices, and result counts) use `JetBrains Mono` with `font-mono tabular-nums`.

## Layout, Shape, and Tailwind v3 Rules

- Use flat white cards with crisp `1px` borders (`border-[var(--border)]`) and subtle `shadow-sm` only when elevation is needed (never `shadow-xl` or `shadow-2xl`).
- Standardize corner radii to `4px–6px` (`rounded` or `rounded-md`) on cards, inputs, buttons, and modals. Avoid `rounded-3xl` / `rounded-t-3xl` and dark gaming gradients.
- Keep part/OEM search and vehicle selection directly accessible from the home page. Exclude decorative WebGL canvases.
- **Light-mode lock:** Do not add Tailwind `dark:` classes — the catalog and dashboards render exclusively in light mode (except dedicated dark surfaces like `#1D1D1F` technical panels and `/admin-login`).
- **Tailwind v3 compatibility:** This project runs Tailwind CSS v3.4 (`tailwindcss`). Only use valid Tailwind v3 utilities — never Tailwind v4 utilities like `shadow-xs`, `shadow-2xs`, or `outline-hidden`. Use `shadow-sm` / `outline-none` instead.
- **Notifications:** Never use native browser `alert()`, `confirm()`, or `prompt()`. Use `sonner` toasts and accessible custom confirmation dialogs.

## Interaction

- Inputs keep visible focus outlines (`focus-visible` with `var(--accent)`) and keyboard access.
- All loading spinners (`LoaderCircle`, `Loader2`, `RefreshCw`, border spinners) must include `animate-spin`, and loading skeleton cards must include `animate-pulse`, while respecting `prefers-reduced-motion`.
- Listing cards prioritize a single primary CTA (`var(--accent)` filled with white text) and secondary outline/ghost actions to keep card density compact.
