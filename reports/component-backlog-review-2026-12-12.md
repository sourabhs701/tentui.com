# TentUI component backlog review — 2026-12-12

Scope: every component story in Jira project TNT that is To Do or In Progress
(TNT-110 → TNT-271, 157 tickets), read from each ticket's **Pitch** line, and checked
against the 66 components already on `main`. Hero *blocks* (TNT-272 → 285) are out of
scope except where they depend on a primitive below.

## The bar

A component earns a slot only if it passes **at least one** traffic test and is not
already done well elsewhere (shadcn, Aceternity, Magic UI, Origin UI, Motion examples,
or TentUI itself):

1. **Search:** developers type a phrase for it ("react signature pad", "react kanban
   board", "credit card form react"). The page can rank because the component is the
   best free answer for that phrase.
2. **Share:** a 6-second clip of it gets reposted. Physical, surprising, or nostalgic
   motion ("how did they do that?").

No search-volume data was available (Search Console and keyword tools weren't
connected), so these are judgment calls. Re-check the search-led picks against
Search Console once a few of them ship.

Verdicts: **Keep** · **Sharpen** (keep, but rewrite the pitch around the hook given)
· **Merge** (fold into another ticket) · **Cut** (reject).

## ⚠ Do this first: Sprint 2 is the auto-build queue

The scheduled Opus run builds two stories a day from TNT-108 → TNT-160 by rank. **18 of
the 32 To Do tickets left in that range are Cut or Merge.** If they are not rejected
before the next run, they get built.

## Summary

| Verdict | Count |
| --- | --- |
| Keep | 90 |
| Sharpen | 14 |
| Merge | 11 |
| Cut | 41 (6 of them already shipped or in review) |
| Already rejected (TNT-118 Step Progress, done today) | 1 |

Patterns behind the cuts:

- **Plain primitives with a spring on them:** scroll-spy dots, breadcrumbs, progress
  bars, segmented controls, inline rename, upload chips. Every kit has them and
  nobody searches for "animated breadcrumb".
- **Duplicates of what TentUI already ships:** Count Burst is Like Burst, Progress
  Inside Button and Sync Check are Stateful Button, Capsule Segment and Flashlight
  Tabs are Animated Tabs, Cohort Grid is Contribution Heat, Glossary Term is Hover
  Peek Card, Tip Dial and Climate Dial are Rotary Knob.
- **Effects Aceternity and Magic UI already own:** magnetic button, traced or beam
  border, gradient text, scroll-linked timeline beam, orbiting circles, tilt-on-scroll
  screenshot. Being the 6th copy ranks nowhere.

## Already shipped or in review (TNT-110 → 125)

| Key | Component | Verdict | Why / action |
| --- | --- | --- | --- |
| TNT-110 | Waveform Player | Keep | Searchable ("react audio waveform"). |
| TNT-111 | Like Burst | Keep | Shareable. |
| TNT-112 | Mention Field | Keep | Strong search demand ("react mention input"). |
| TNT-113 | Letter Index | Keep | iOS-native feel, rare on the web. |
| TNT-114 | Coach Tour | Keep | Strong search demand ("react product tour"). |
| TNT-115 | Avatar Stack | **Cut** | Aceternity's "animated tooltip" is the same thing and ranks. Shipped: remove like Step Progress, or rework into something new. |
| TNT-116 | Morphing Words | **Cut** | Magic UI Word Rotate and Aceternity Flip Words. Overlaps Text Scramble and Kinetic Heading. Shipped: remove or rework. |
| TNT-117 | Story Reels | Keep | Searchable ("instagram stories react"). |
| TNT-118 | Step Progress | Rejected | Removed today. |
| TNT-119 | Money Field | Keep | Searchable ("currency input react"). |
| TNT-121 | Pop Confirm | **Cut** | It's antd Popconfirm. PR #104 is open: close it. |
| TNT-122 | Timeline Rail | **Cut** | Aceternity Timeline is exactly this (scroll-linked beam). PR #105 is open: close it. |
| TNT-123 | Highlight Ink | **Cut** | Magic UI Highlighter and rough-notation already do it. Overlaps Scribbled Text. |
| TNT-124 | Pan Zoom Image | Keep | Searchable utility ("react zoom pan image"). |
| TNT-125 | Presence Pills | **Cut** | Status dots that change color. Too thin for a page. |

## Sprint 2 queue (next to be auto-built)

| Key | Component | Verdict | Why / sharpened hook |
| --- | --- | --- | --- |
| TNT-126 | Signature Stroke | Keep | "react signature pad" is real demand. Make the wet-ink and pressure-width stroke the hero. |
| TNT-127 | Scroll Spy Dots | **Cut** | Generic. |
| TNT-128 | Inbox Popover | Sharpen | Hook: notifications fan out like a Sonner stack and swipe to dismiss *inside* the popover. Without that it's a list. |
| TNT-129 | Delta Badge | **Cut** | Covered by Sparkline Stat. |
| TNT-130 | Link Trail | **Cut** | Hover-underline micro effect, no page value. |
| TNT-131 | Reaction Bar | Sharpen | Hook: iMessage tapback: long-press the item, the bar blooms out of it, and the pick flies onto the bubble corner. |
| TNT-132 | Voice Wave Input | Keep | AI chat input demand. |
| TNT-133 | Breadcrumb Overflow | **Cut** | Generic. |
| TNT-134 | Sync Check | **Cut** | Covered by Stateful Button. |
| TNT-135 | Legend Filter | **Merge → TNT-220** | Becomes a feature of Scrub Chart. |
| TNT-136 | Outline Fill Text | **Cut** | Generic text effect, crowded. |
| TNT-137 | Magnetic Button | **Cut** | The most cloned effect on the web. |
| TNT-138 | Natural Date Field | Keep | "natural language date input react". Rare and useful. |
| TNT-139 | Count Burst | **Cut** | Duplicates Like Burst. |
| TNT-140 | Duration Field | **Merge → TNT-161** | One "smart parse" input: durations, units, currencies, time zones. |
| TNT-141 | Compare Bars | **Cut** | Generic chart. |
| TNT-142 | Tag Merge Input | Keep | Novel interaction. |
| TNT-143 | Card Deck | Sharpen | Rename to **Swipe Cards**. Hook: Tinder-style like/nope with stamp overlays and an undo flick-back. "react tinder swipe" is real demand. |
| TNT-144 | Inline Rename | **Cut** | Generic. |
| TNT-145 | Connection Banner | **Cut** | Generic. |
| TNT-146 | Swatch Loupe | Keep | Distinct color picker hook. |
| TNT-147 | Jiggle Mode | Keep | iOS home-screen nostalgia. Shareable. |
| TNT-148 | Capsule Segment | **Cut** | Covered by Animated Tabs. |
| TNT-149 | Progress Ticks | **Cut** | A progress bar. |
| TNT-153 | Code Morph | Keep | Shiki-magic-move-style. Blogs and docs want it. Shareable. |
| TNT-154 | Kbd Combo | **Cut** | Too small. Fold into Search Command's shortcut hint if wanted. |
| TNT-155 | Live Cursors | Keep | Shareable, and "multiplayer cursors react" has demand. |
| TNT-156 | Password Meter | **Cut** | Generic. There's already a password-input blog post redirect. |
| TNT-157 | Reorder List | Sharpen | Hook: Things-3-style drag where the row lifts, tilts and neighbours squash, with keyboard reorder. Otherwise it's the Motion docs demo. |
| TNT-158 | Stream Text | Sharpen | Hook: streaming *markdown* that animates in without layout jumps (code blocks, lists, tables). Plain token fade-in is everywhere. "react streaming markdown" is high demand. |
| TNT-159 | Dust Delete | Keep | Thanos snap. Very shareable. |
| TNT-160 | Upload Chip | **Cut** | Generic. |

## Backlog (TNT-161 → 271)

| Key | Component | Verdict | Why / sharpened hook |
| --- | --- | --- | --- |
| TNT-161 | Inline Convert | Keep | Absorbs Duration Field (140) and Unit Composite Input (237). |
| TNT-162 | Precision Scrub | Keep | iOS scrub-speed trick, rare on web. |
| TNT-163 | Magnetic Dropzone | Keep | |
| TNT-164 | Kanban Lift | Keep | "react kanban board" is high demand. |
| TNT-165 | Event Drag Grid | Keep | "react calendar drag and drop" is high demand. |
| TNT-166 | Slide to Confirm | Keep | "slide to unlock react" demand. Different gesture from Hold to Confirm. |
| TNT-167 | Effort Picker | Keep | |
| TNT-168 | Card Flip Form | Keep | "react credit card form" is high demand. |
| TNT-169 | Page Flip | Keep | "react page flip" demand. Shareable. |
| TNT-170 | Sticker Peel | Keep | Shareable. |
| TNT-171 | Holo Card | Keep | Pokémon holo cards went viral. Shareable. |
| TNT-172 | Mood Slider | Keep | Absorbs NPS Face Scale (198) as a variant. |
| TNT-173 | Toolbar Morph | Keep | Absorbs Button to Actions (242) and Invite Disclosure (207). |
| TNT-174 | Selection Action Bar | Sharpen | Hook: the count rolls and the bar *grows out of* the last checked row. Otherwise generic. |
| TNT-175 | Liquid Gauge | Keep | |
| TNT-176 | Trash Drop | Keep | |
| TNT-177 | Dither Image | Keep | On trend. Shareable. |
| TNT-178 | Fold Card | Keep | |
| TNT-179 | Climate Dial | **Cut** | Rotary Knob with a color ramp. Add a `colorRamp` prop to Rotary Knob instead. |
| TNT-180 | Daylight Slider | Keep | |
| TNT-181 | Voice Orb | Keep | "AI voice orb react" demand. Absorbs Orb Picker (191). |
| TNT-182 | Citation Chip | Keep | Perplexity-style. AI demand. |
| TNT-183 | Stretch Refresh | Keep | |
| TNT-184 | Radial Hold Menu | Keep | |
| TNT-185 | Buckle Input | Keep | Novel. Shareable. |
| TNT-186 | Typewriter Field | Keep | Rides the huge "typewriter effect react" query, with a novel input angle. |
| TNT-187 | Folded Scroll Edges | Keep | |
| TNT-188 | Warp Edge List | Keep | |
| TNT-189 | X-Ray Reveal | Keep | Shareable. |
| TNT-190 | AI Phase Loader | **Merge → Agent Thinking** | Add phases to the shipped component. |
| TNT-191 | Orb Picker | **Merge → TNT-181** | |
| TNT-192 | Chapter Scrubber | Keep | |
| TNT-193 | Frame Scrubber | Keep | "360 product viewer react" demand. |
| TNT-194 | What's New Stack | Keep | |
| TNT-195 | Nested Nav Drill | Sharpen | Hook: Family-wallet-style drill where the panel *height* morphs between levels. Without that it's a menu. |
| TNT-196 | Origin Popover | **Cut** | Base UI and Radix already scale from the trigger origin. |
| TNT-197 | Add to Bag | Keep | E-commerce. Shareable. |
| TNT-198 | NPS Face Scale | **Merge → TNT-172** | |
| TNT-199 | Score Gauge | Keep | Lighthouse 100 fireworks. Shareable. |
| TNT-200 | Storage Meter | Keep | macOS storage bar. Recognisable. |
| TNT-201 | Seat Map | Keep | "seat picker react" demand. |
| TNT-202 | Wallet Stack | Keep | Apple Wallet. Shareable. |
| TNT-203 | Paper Plane Submit | Keep | |
| TNT-204 | Context FAB | **Cut** | Generic. |
| TNT-205 | Upgrade Peek | **Cut** | Hover card on a button. Covered by Hover Peek Card. |
| TNT-206 | Feedback Widget | Keep | "feedback widget react" demand. |
| TNT-207 | Invite Disclosure | **Merge → TNT-173** | |
| TNT-208 | Progressive Input Stack | Sharpen | Rename to **Typeform Flow**. That's the search term. |
| TNT-209 | Glossary Term | **Cut** | Covered by Hover Peek Card. |
| TNT-210 | Fuzzy Match Underline | **Cut** | Fold into Search Command. |
| TNT-211 | Magnetic Lines | Keep | Interactive background. Shareable. |
| TNT-212 | Knockout Label | **Cut** | One CSS property (`background-clip: text`). |
| TNT-213 | Embossed Controls | Keep | |
| TNT-214 | Pressure Button | **Merge → TNT-215** | One "physical press" button with dent + tilt modes. |
| TNT-215 | Torque Button | Keep | |
| TNT-216 | Clicky Key | Keep | Keycap with real click sound. Very shareable. |
| TNT-217 | Metal Ring Button | **Cut** | Shine-border, done by Magic UI. |
| TNT-218 | Graph Slider | Keep | |
| TNT-219 | Projection Drag Chart | Keep | Fintech compound-interest demand. |
| TNT-220 | Scrub Chart | Keep | Robinhood scrub. Absorbs Legend Filter (135). |
| TNT-221 | Cohort Grid | **Cut** | Contribution Heat already covers it. |
| TNT-222 | Funnel Flow | Sharpen | Hook: users drawn as particles that drain off at each stage. A plain funnel chart is generic. |
| TNT-223 | Pulse Line | Sharpen | Rename to **Status Heartbeat**, aimed at status pages (uptime bars + ECG line). |
| TNT-224 | Styled QR | Keep | "react qr code" is very high demand. |
| TNT-225 | Scroll Minimap | Keep | |
| TNT-226 | Film Slider | Keep | |
| TNT-227 | Curved Carousel | Keep | |
| TNT-228 | Frost Overlay | Keep | |
| TNT-229 | Vinyl Player | Keep | Shareable. Different job from Waveform Player. |
| TNT-230 | Tear-Off Calendar | Keep | |
| TNT-231 | Unwrap Reveal | Keep | |
| TNT-232 | Polaroid Develop | Keep | |
| TNT-233 | Receipt Print | Keep | |
| TNT-234 | Receipt Scan | **Cut** | A scan-line. Generic. |
| TNT-235 | Todo Grab | Keep | |
| TNT-236 | Amount Shortcut Input | **Merge → Money Field** | Add shortcut chips to the shipped component. |
| TNT-237 | Unit Composite Input | **Merge → TNT-161** | |
| TNT-238 | Tip Dial | **Cut** | Rotary Knob + Money Field. Make it a demo, not a component. |
| TNT-239 | Calendar Swipe Week | **Cut** | Generic. |
| TNT-240 | Coin Flip Toggle | Keep | |
| TNT-241 | Seek Skip | **Cut** | Too small. Fold into Waveform Player. |
| TNT-242 | Button to Actions | **Merge → TNT-173** | |
| TNT-243 | Progress Inside Button | **Cut** | Stateful Button. |
| TNT-244 | Bookmark Box | Keep | |
| TNT-245 | Menu Image Fill | Keep | Agency-site staple, demand. |
| TNT-246 | Flashlight Tabs | **Cut** | Animated Tabs + spotlight border. Crowded. |
| TNT-247 | Thumb Nav Controls | **Cut** | Generic. |
| TNT-248 | Accessible Marquee | Keep | "react marquee" is huge. Accessibility is the differentiator. |
| TNT-249 | View Transition Kit | Keep | "react view transitions" is rising demand. |
| TNT-250 | Tap to Play Frame | **Cut** | Internal utility. Fine inside the docs site, not a page. |
| TNT-251 | Playful Empty State | Keep | |
| TNT-252 | Wait Minigame | Keep | Very shareable. |
| TNT-253 | Gesture Pad | Keep | |
| TNT-254 | Globe Morph | Keep | Shareable. "react globe" demand. |
| TNT-255 | Click Wheel | Keep | iPod nostalgia. Very shareable. |
| TNT-256 | Prize Wheel | Keep | "spin the wheel react" is high demand. |
| TNT-257 | Rubber Stamp | Keep | |
| TNT-258 | Coach Pulse | **Merge → Coach Tour** | A single-step mode of the shipped component. |
| TNT-259 | Live Fetch Counter | **Cut** | Thin. |
| TNT-260 | Traced Border Loader | **Cut** | Border beam, done by Magic UI. |
| TNT-262 | Orbit Fan | Sharpen | Magic UI has orbiting circles. Ship it inside Hero 03 only, unless the light-pulse-along-spokes becomes the hook. |
| TNT-263 | Particle Sphere | Keep | |
| TNT-264 | Iridescent Text | Sharpen | Gradient text is generic. Keep it block-internal for Hero 04, no standalone page. |
| TNT-265 | Code Columns | Keep | |
| TNT-266 | Light Streaks | Keep | |
| TNT-267 | Spectrum Strip | Keep | |
| TNT-268 | Folder Tabs Stack | Keep | |
| TNT-269 | Analog Clock | Keep | "react analog clock" demand. |
| TNT-270 | Laurel Badge | Sharpen | Small. Keep it block-internal unless it has its own hook. |
| TNT-271 | Tilt Screenshot | Sharpen | Aceternity's "container scroll" is this. Block-internal for the heroes. |

## What applying this means in Jira

- **Cut** → transition to *Rejected* with a one-line reason comment.
- **Merge** → transition to *Rejected* ("merged into TNT-xxx") and append the
  absorbed behavior as acceptance criteria on the target ticket.
- **Sharpen** → rewrite the **Pitch** line (and rename where noted) so the auto-build
  run aims at the hook, not the generic version.
- **Shipped cuts** (Avatar Stack, Morphing Words) → remove from the registry with a
  301, as was done for Step Progress. Open PRs #104 and #105 → close.
- Backfill: cutting 52 tickets (41 Cut + 11 Merge) puts TentUI 100 further away. Pull
  the next Keep tickets up into Sprint 2 by rank so the queue stays full.
