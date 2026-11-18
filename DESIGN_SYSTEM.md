# AvtoPoisk Design System

## Visual direction

AvtoPoisk uses a daylight industrial catalog on desktop, mobile, and Telegram Mini App. Search, vehicle fitment, OEM codes, and prices take priority on the home page. The project rules define the palette, technical typography, and 4–6 px corner radii. [Daylight catalog rules](AGENTS.md#kunduzgi-katalog-dizayni)

## Color tokens

| Token | Value | Use |
| --- | --- | --- |
| Background | `#F4F5F7` | Page canvas |
| Surface | `#FFFFFF` | Cards, panels, menus, and inputs |
| Foreground | `#0F172A` | Primary text on light surfaces |
| Muted | `#475569` | Secondary text on light surfaces |
| Border | `#E2E8F0` | 1 px solid card and panel outlines |
| Border hover | `#CBD5E1` | Interactive card outline on hover |
| Safety Orange | `#EA580C` | Brand accent and primary buttons with bold white text |
| Safety Orange hover | `#C2410C` | Primary button hover fill |
| Deep Slate Steel | `#0F172A` | Vehicle selector bar and banners with white text and white input surfaces |
| In stock | `#10B981` | Confirmed availability only |
| Order based | `#3B82F6` | Order based availability only |

Status colors describe data supplied by the API. Show an exact stock quantity only when the API provides one.

## Typography

- Display headings use Space Grotesk with `letter-spacing: -0.03em`.
- Apply `font-mono tabular-nums` to every OEM code, VIN, year, and UZS or USD price, including editable values and secondary prices. Use tabular numerals for counts and measurements.
- Body text uses a neutral system sans stack for quick scanning.

## Layout and components

- Use flat white cards with crisp borders. Use `rounded` or `rounded-md` on cards, inputs, and controls.
- Keep part/OEM search and vehicle selection directly accessible from the home page. Exclude decorative WebGL canvases, large blurred shadows, and dark gaming gradients.
- Base result counts and market metrics on the current search response.
- Listing results are compact supply cards. Show seller/region, compatible models, condition, OEM code, both stored prices, and direct actions when those fields exist.
- Responsive layouts collapse to one column without hiding search or seller actions.

## Interaction

- Inputs keep visible focus outlines and keyboard access.
- Keep tab transitions brief and use the border hover color to identify interactive cards.
- Loading placeholders use low-contrast pulsing surfaces and preserve the result layout.
- Honor `prefers-reduced-motion` for non-essential transitions.
