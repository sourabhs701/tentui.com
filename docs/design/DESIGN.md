# TentUI site design system

A small set of rules for tentui.com itself (the marketing pages and the chrome
around the registry). It is built from the tokens already in
`packages/ui/src/styles/globals.css`; it narrows them, it does not replace them.
Registry components and blocks keep their own design.

The short version: **restraint over decoration.** The components are the
interesting thing on the page. The site around them is quiet, aligned and
consistent, so they stand out.

Why each rule exists: [audit-2026-12.md](./audit-2026-12.md).

## 1. Layout

- One page column: the `site-container` utility (`apps/web/src/index.css`).
  72rem of content, 16px side gutter, 24px from `sm`. Header, every home page
  section and the footer use it, so their left edges match.
- Registry pages (`/components`, `/blocks`, `/docs`) use the wider `container`
  and the header follows them (`<SiteHeader wide />`).
- Text is left-aligned. Centre only short, self-contained things (a button
  label, an empty state).
- Measure: body copy stays under 65ch; a lede under 36rem.

## 2. Type

Faces: Inter for UI and marketing (`font-sans`), Geist for long-form prose
(`.typeset-docs`), Geist Mono for code and nothing else.

| Role | Size / line height | Weight | Tracking | Tailwind |
| --- | --- | --- | --- | --- |
| Display (home H1) | 72 / 72 (60 at `sm`, 40 / 42 on phones) | 600 | -0.035em | `text-[2.5rem] sm:text-6xl lg:text-7xl font-semibold tracking-[-0.035em]` |
| Section heading (H2) | 32 / 40 (24 / 32 on phones) | 600 | -0.025em | `text-2xl sm:text-[2rem] sm:leading-10 font-semibold tracking-tight` |
| Card title | 18 / 1.375 | 600 | -0.025em | `text-lg font-semibold leading-snug tracking-tight` |
| Lede | 18 / 28 | 400 | 0 | `text-lg leading-7 text-muted-foreground` |
| Body | 16 / 26 | 400 | 0 | `text-base leading-relaxed` |
| UI, labels, captions | 14 / 20 | 400, or 500 for names and actions | 0 | `text-sm` |
| Small (kbd, counts) | 12 / 16 | 500 | 0 | `text-xs` |

Rules:

- Three weights: 400 body, 500 UI and labels, 600 headings. No 700.
- Tracking is negative on display and headings only. Never positive on
  sentence-case text. No spaced uppercase eyebrows.
- Sentence case everywhere: headings, buttons, nav.
- `text-balance` on headings, `text-pretty` on paragraphs.
- Numbers that line up use `tabular-nums`.
- 14px is the smallest text size for anything a person is meant to read.

## 3. Spacing

4px base. Use these steps and skip the ones in between:

| Step | px | Use |
| --- | --- | --- |
| 1 | 4 | icon to label |
| 2 | 8 | inside controls, list rows |
| 3 | 12 | image to its caption, button groups |
| 4 | 16 | grid gap, page gutter on phones |
| 6 | 24 | card padding, page gutter from `sm` |
| 8 | 32 | section header to section content, lede to actions |
| 12 | 48 | footer padding on phones |
| 16 | 64 | hero top on phones, hero to carousel |
| 24 | 96 | between sections on phones, hero top |
| 32 | 128 | between sections from `md` |

- Sections are separated by one margin (`mt-24 md:mt-32`), never by stacked
  padding on both neighbours.
- Whitespace groups: a title sits closer to its own text than to the next item.

## 4. Radius

`--radius` is 0.45rem. Use three steps:

| Step | Value | Use |
| --- | --- | --- |
| `rounded-md` | ~5px | small controls, chips, focus rings on text links |
| `rounded-lg` | ~7px | buttons, inputs |
| `rounded-xl` | ~11px | cards, media frames, panels |

- `rounded-full` is for avatars and status dots, not buttons or cards.
- No arbitrary radii (`rounded-[21px]`). Nested shapes: outer radius = inner
  radius + padding, or don't nest.

## 5. Borders and elevation

- One hairline: `border` (1px, `--border`). Solid. No dashed or dotted rules,
  no corner markers, no grain or noise.
- A card is one surface with one border: `rounded-xl border bg-background`.
  Never a bordered box inside a padded shell.
- Flat by default. Shadows are for things that float above the page (menus,
  popovers, dialogs, toasts), not for cards at rest.
- Hover on a card or frame: `border-foreground/25`. No lift, tilt or scale.
- A divider separates two things. If removing it changes nothing, remove it.

## 6. Colour

Neutral ramp (existing tokens): `background`, `foreground`,
`muted-foreground` for secondary text, `muted` for hover fills, `border`.

- Blue (`primary`) is the action colour: the logo, the one primary button per
  view, focus within previews. It is not a surface colour. No blue slabs.
- One primary button per view. Everything else is outline, ghost or a text
  link.
- Text links: `text-foreground`, underlined with `decoration-border`, the
  underline darkens on hover. Navigation links: `text-muted-foreground`, turn
  `text-foreground` on hover.
- No gradients, glows or tinted shadows in the site chrome.
- Dark mode uses the same roles. Check every change in both.
- Body text on `background` must pass 4.5:1; `muted-foreground` passes in both
  themes, `muted-foreground/60` does not.

## 7. Motion

Tokens (in `globals.css`):

| Token | Value | Use |
| --- | --- | --- |
| `ease-out-strong` | `cubic-bezier(0.23, 1, 0.32, 1)` | anything entering, leaving or responding to press |
| `ease-in-out-strong` | `cubic-bezier(0.77, 0, 0.175, 1)` | things moving on screen |
| colour and border changes | 150ms, default `ease` | hover |
| press | `scale(0.97)`, 150ms `ease-out-strong` | buttons |
| small movement | 150-200ms | arrows, chevrons |
| upper limit for UI | 300ms | |

Rules:

- Ask "why does this move?" first. If the answer is "it looks nice" and people
  see it on every visit, it doesn't move.
- Nothing above the fold animates in on load.
- Hover changes colour. Movement on hover is at most a 2px nudge on an arrow,
  gated behind `pointer-fine`.
- Never `transition-all`; list the properties. Animate `transform` and
  `opacity` only.
- Never `ease-in`. Never animate from `scale(0)`.
- Content people read (quotes, lists, copy) does not auto-scroll. The hero
  carousel is the one marquee: it shows the product, slows to a stop under the
  pointer or on focus, can be dragged, and stands still with reduced motion.
- `prefers-reduced-motion`: keep colour and opacity changes, drop movement
  (`motion-reduce:` variants, `useReducedMotion`).

## 8. Interaction

- Every interactive element has a visible `:focus-visible` state: a 2px ring
  (`ring-2 ring-ring`) with a 2px offset on links and cards.
- Touch targets are at least 44px high on phones.
- Internal links use `IntentLink`. No prefetching (TNT-288).
- Icons come from lucide at one size per context (16px in controls). No icon
  in front of a label that is already clear.

## 9. Writing

- Say what it is, in the fewest plain words. Specific beats impressive:
  "The six newest are below" not "Explore our growing collection".
- No "+" on real numbers, no "unique", "powerful", "seamless", "loved by".
- A subtitle earns its place with a fact. If it only restates the heading,
  delete it.
- Buttons name the destination or action: "Browse components".
- "Free and source-available", never "open-source".

## Checklist for a new page or section

1. Does it sit on `site-container` and line up with the header?
2. Type from the table above, three weights, no stray tracking?
3. Spacing from the steps, sections separated by one margin?
4. One border per card, radius from the three steps, no shadow at rest?
5. One blue button at most?
6. Does every animation have a cause, and does it stop for reduced motion?
7. Keyboard: can you reach and see everything with Tab?
8. Light and dark, 1440 and 390?
9. Read the copy out loud. Would a person say it?
