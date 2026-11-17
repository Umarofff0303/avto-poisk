# AvtoPoisk Design System

## Visual direction

AvtoPoisk uses a precision automotive and industrial interface: dense information, clear alignment, quiet surfaces, and small soft sage signals for important actions. The interface is dark by default and keeps listing data easy to scan on desktop and mobile.

## Color tokens

| Token | Value | Use |
| --- | --- | --- |
| Background | `#090C0A` | Page canvas |
| Surface | `#141915` | Search panels, cards, menus |
| Surface raised | `#1A211C` | Inputs and nested controls |
| Foreground | `#F4F4F5` | Primary text |
| Muted | `#A1A1AA` | Secondary text |
| Border | `rgba(255, 255, 255, 0.08)` | Default dividers and outlines |
| Border hover | `rgba(181, 214, 129, 0.4)` | Interactive hover outline |
| Sage | `#B5D681` | Primary actions and focused state |
| Light sage | `#C5DE9B` | Small interactive highlights |
| In stock | `#10B981` | Confirmed availability only |
| Order based | `#3B82F6` | Order based availability only |

Sage is reserved for the primary search and request actions. Status colors only describe data the API actually provides. Listing records currently do not include a stock quantity, so the interface must not imply an exact warehouse count.

## Typography

- Display headings use Space Grotesk with `letter-spacing: -0.03em`.
- OEM and VIN codes, prices, counts, and other measurements use JetBrains Mono or tabular numerals.
- Body text uses a neutral system sans stack for quick scanning.

## Layout and components

- Use thin borders instead of large shadows. Cards use the surface token and gain a sage border on hover.
- The home search is the primary hero: part/OEM search, vehicle model selection, and VIN decoding are available immediately.
- Home content uses an asymmetric 12-column bento layout. Market metrics reflect the current search response, not hard-coded inventory claims.
- Listing results are compact supply cards. Show seller/region, compatible models, condition, OEM code, both stored prices, and direct actions when those fields exist.
- Responsive layouts collapse to one column without hiding search or seller actions.

## Interaction

- Inputs keep visible focus outlines and keyboard access.
- Tabs use a short position/opacity transition; cards lift only slightly on hover.
- Loading placeholders use low-contrast pulsing surfaces and preserve the result layout.
- Honor `prefers-reduced-motion` for non-essential transitions.

## Motion dependency note

The requested Motion/Framer Motion package is not present in the project. Package registry access was unavailable in this workspace, so the home-page interactions use CSS transitions and reduced-motion-aware keyframes without adding an unresolved dependency. Replace these transitions with Motion `layoutId` animations after the package can be installed.

## Home components

The home page uses local adaptations of Magic UI Bento Grid, Number Ticker, Shiny Button and Animated List. The registry components require `motion`; the CLI cannot run in the current environment because pnpm is not installed and npm registry access is unavailable. Local adaptations use CSS and requestAnimationFrame, respect reduced motion and do not require a new package.
