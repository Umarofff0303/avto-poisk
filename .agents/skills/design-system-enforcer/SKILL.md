---
name: design-system-enforcer
description: >-
  Validate AvtoPoisk Next.js and Tailwind CSS UI files against the daylight catalog
  design tokens, Tailwind v3 compatibility, spinner animations, light-mode lock,
  and toast/modal rules. Use after editing any UI component or page.
---

# AvtoPoisk Design System Enforcer

Run the automated UI static audit whenever you add or edit components, pages, or styles in `src/`.

## Steps

1. Run the design-system check script from the repository root:
   ```bash
   node .agents/skills/design-system-enforcer/scripts/check-design-system.mjs
   ```
2. Review any reported violations by rule:
   - **Tailwind v4 utilities (`shadow-xs`, `shadow-2xs`, `outline-hidden`, `backdrop-blur-xs`, `aspect-4/3`, `aspect-16/10`, `z-1000`)**: Replace with Tailwind v3 equivalents (`shadow-sm`, `outline-none`, `backdrop-blur-sm`, `aspect-[4/3]`, `aspect-[16/10]`, `z-[1000]`).
   - **Forbidden heavy shadows & shapes (`shadow-xl`, `shadow-2xl`, `rounded-3xl`, `rounded-t-3xl`)**: Use flat borders (`border-[var(--border)]`) with at most `shadow-sm`/`shadow-md` and `rounded`/`rounded-md` (4–6 px radii).
   - **Dark-mode overrides (`dark:`)**: Remove all `dark:` classes; AvtoPoisk stays locked in light mode (`#F5F5F7` canvas, `#FFFFFF` cards, `#1D1D1F` text).
   - **Native blocking dialogs (`alert(`, `confirm(`, `prompt(`)**: Replace with `toast` from `sonner` and `ConfirmDialog` from `@/components/ui/ConfirmDialog`.
   - **Inconsistent brand accents (`#007AFF`, `#0062CC`, `#EA580C`, `#C2410C`, `orange-400`, `text-zinc-950`)**: Use `--accent` (`#2F80ED`), `--accent-hover` (`#1F6FD0`), `--accent-soft` (`#EEF6FF`), and `text-white` on primary buttons.
   - **Static spinners (`LoaderCircle`, `Loader2`, `border-t-transparent`)**: Ensure `animate-spin` is present on every loading indicator.
3. Re-run `node .agents/skills/design-system-enforcer/scripts/check-design-system.mjs` until it exits with code `0`.
4. Also run `npx tsc --noEmit && npm run lint` to confirm TypeScript and ESLint pass.
