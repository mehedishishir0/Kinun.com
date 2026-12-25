# AGENTS.md: Veloce Market UI rules

You are coding a multi-vendor marketplace for Bangladesh. This file is the only source of truth for design. Follow it exactly.

## Strict rules
1. Do NOT add any design that is not defined here or in a design screen/component I give you: no extra sections, colors, gradients, shadows, icons, animations, illustrations or placeholder marketing text.
2. Do NOT change colors, fonts, sizes, spacing or layout to "improve" them.
3. Use only the tokens below, defined once as CSS variables / Tailwind theme. No hard-coded hex values in components.
4. If something is missing or unclear, STOP and ask me. Do not guess.
5. Reuse existing components before creating new ones. Change only the files the task needs.

## Colors
60% ivory/white, 30% navy, 10% gold. Text on gold is always navy. Success and error colors are only for stock, success, sale and error states.

```yaml
colors:
  primary: "#0F172A"
  on-primary: "#FFFFFF"
  primary-hover: "#1E293B"
  primary-container: "#E2E8F0"
  on-primary-container: "#0F172A"
  secondary: "#0F172A"
  on-secondary: "#FFFFFF"
  accent: "#C8A24A"
  on-accent: "#0F172A"
  accent-container: "#F5EEDB"
  on-accent-container: "#0F172A"
  background: "#FAF8F5"
  on-background: "#1F2937"
  surface: "#FFFFFF"
  on-surface: "#1F2937"
  surface-subtle: "#F3EFE8"
  on-surface-muted: "#4B5563"
  border: "#E7E2D8"
  border-strong: "#D1C9BA"
  success: "#15803D"
  success-text: "#14532D"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  error: "#B91C1C"
  error-text: "#7F1D1D"
  error-container: "#FEE2E2"
  on-error-container: "#7F1D1D"
```

Page canvas is `#FAF8F5`, cards are `#FFFFFF`, borders are 1px `#E7E2D8`.

## Typography
- Display: Playfair Display. Headings (and mobile display): Plus Jakarta Sans. Body and UI: Inter.
- Bangla text: Hind Siliguri as fallback in every font stack.
- Prices use tabular numbers.

```yaml
typography:
  display-lg:
    fontFamily: "Playfair Display"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 52px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.35px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
```

## Layout and spacing
- Desktop: 12 columns, max width 1360px, outer margin 24px, gutters 16-24px.
- Tablet 768px: 3 product columns.
- Mobile 390px: 2 product columns, 12px gutters, 16px margins.
- 4px / 8px spacing rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 48px
  page-margin: 24px
```

## Shape and elevation
- Border radius is 0px everywhere (cards, buttons, inputs, badges, avatars).
- Card shadow: `0 1px 2px rgba(15,23,42,0.04)`; product card hover: `0 10px 24px -4px rgba(15,23,42,0.08)`.
- Sticky nav: solid white, 1px bottom border, no blur, no heavy shadow.

## Motion
Animate only transform, opacity and color.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Icons and content
- Icons: Lucide only.
- Customer-facing text says "Seller" or "Official Store", never "Vendor" or "Merchant". Use "Cart" and "Wishlist".
- Sentence case for body, navigation and form labels; Title Case for store names, product titles and section headings.
- Buttons: "Add to Cart", "Visit Store", "Chat with Seller", "Proceed to Checkout".
- Currency: Bangladeshi Taka (৳).

## Before finishing a task
Check: only listed tokens used, radius 0, correct fonts, works at 390px, 768px and desktop, nothing extra added.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
