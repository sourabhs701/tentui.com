# tentui.com SEO log

Running log of search changes: what shipped, which queries it targets, and what to check later.
Client links go to work.srb.codes with `?ref=tentui.com`, followed (own product).

## 2026-12-10 audit

Live checks (curl on production) of `/`, `/blocks`, `/blocks/hero`, `/blocks/pricing`,
`/components`, `/components/kinetic-heading`, `/blog`, `/blog/shadcn-landing-page`, `/docs`.

Already in good shape: keyword-led titles and meta descriptions, self-referencing
canonicals, one H1 per page, JSON-LD (Organization, WebSite, SoftwareSourceCode on
components, BlogPosting, CollectionPage + ItemList, BreadcrumbList, FAQPage parsed from
`## FAQ`), category pages for components and blocks, sitemap with real `lastmod`,
`llms.txt`, RSS, IndexNow script, related components and related guides.

Gaps found:

- `/components` had no `<h1>` at all (the count line was a `<p>`).
- `/blocks/<category>` copy was fully templated (same intro + FAQ pattern on all 8 pages);
  no hand-written guidance, no links to sibling block categories from the body.
- No contextual client line on block pages or at the end of blog posts (footer only).
- No guides for the highest-intent block queries ("shadcn pricing table",
  "shadcn hero section") or for "react text animation".
- HTML weight: pages ship 150-525 KB of HTML (RSC payload + inlined code previews);
  total fetch 2.1-3.5 s from here. Worth a separate CWV look (see ideas).

## PR 1: template fixes and client line

- `/components`: the count line is now the H1, "63 React components for shadcn/ui".
  Targets: "react components for shadcn", "shadcn components".
- `/blocks/<category>`: new "Choosing a shadcn <noun> block" section with hand-written,
  source-checked guidance per category (`notes` in `src/config/registry.ts`), links to the
  landing page guide and to every other block category. Targets: "shadcn hero section",
  "shadcn pricing table/section", "shadcn footer", "shadcn faq section",
  "shadcn 404 page", "shadcn testimonials", "shadcn cta".
- Client line (`src/components/hire-cta.tsx`): `/blocks`, each `/blocks/<category>`,
  and the end of every blog post. Landing/hero/pricing posts link
  `/services/landing-page-design`, others `/hire/nextjs-developer`.

Merged as #107 on 2026-12-10.

## PR 2: three guides built on existing blocks and components

| URL | Target queries | Built on |
| --- | --- | --- |
| `/blog/shadcn-pricing-table` | shadcn pricing table, shadcn pricing component, react pricing table monthly annual toggle, shadcn pricing page | Pricing 01, 02, 03 |
| `/blog/shadcn-hero-section` | shadcn hero section, nextjs hero section, animated hero section LCP, tailwind hero section | Hero 01, 02 |
| `/blog/react-text-animation` | react text animation, react animated text component, text reveal/scramble react, framer motion text animation accessibility | Kinetic Heading, Morphing Words, Text Scramble, ASCII Decode Text, Scribbled Text, Variable Font Hover |

Every claim was checked against the component/block source (props, defaults,
reduced-motion behavior, dependencies). `/blocks/hero` and `/blocks/pricing` link
to their guide (`guide` in `src/config/registry.ts`), and `/blog/shadcn-landing-page`
links both (updatedAt bumped).

Noted while writing: Hero 02 still passes `priority` to `next/image`, which
Next.js 16 deprecates in favor of `preload` / `loading="eager"` /
`fetchPriority="high"`. The guide says so; the block itself is unchanged.

Merged as #108 on 2026-12-10.

## Deploy and indexing (2026-12-10)

- Both merges deployed via GitHub Actions; production checked with curl: `/components`
  H1, `/blocks/pricing` "Choosing" section, blog hire line, and all three guides return
  200 and are in `sitemap.xml`.
- Search Console (`sc-domain:tentui.com`): sitemap was already submitted (last read
  2026-12-06, 99 pages), so not resubmitted. Requested indexing for
  `/blog/shadcn-pricing-table`; the next request hit the daily quota. Request
  `/blog/shadcn-hero-section`, `/blog/react-text-animation`, `/blocks/hero` and
  `/blocks/pricing` on a later day.
- IndexNow: 14 URLs submitted (all `lastmod` 2026-12-10 plus `/components`), HTTP 200.

## Baseline (Search Console, 28 days to 2026-12-07)

55 clicks, 2.97K impressions, 1.9% CTR, average position 26.3.

| Page | Clicks | Impr. | Pos. |
| --- | --- | --- | --- |
| /blog/shadcn-missing-components | 4 | 507 | 22.0 |
| /components/animated-tabs | 3 | 187 | 28.1 |
| /blog/how-to-add-animations-to-shadcn-components | 3 | 161 | 29.4 |
| /blog/accessible-password-input-shadcn | 1 | 153 | 19.4 |
| /components/tailwindcss-buttons | 1 | 133 | 48.7 |
| /components/search-command | 2 | 109 | 26.2 |

Queries with impressions but no clicks: "shadcn components" (41, pos 25),
"shadcn footer" (12, pos 27), "shadcn faq" (11, pos 27), "shadcn cta components"
(10, pos 21), "shadcn password input" (11, pos 10). The block category copy in #107
targets the footer/FAQ/CTA ones directly. Re-check these on 2026-12-24 and 2027-01-07.

## Next highest-value ideas

1. **Refresh `/blog/shadcn-missing-components`** (507 impressions, pos 22): the site's
   biggest impression page. Pull its query list in GSC, tighten title/intro to the top
   queries, add a FAQ entry per uncovered query.
2. **Lift `/blog/accessible-password-input-shadcn` and "shadcn password input"** (pos
   10-19): one good title/intro rewrite could reach page one.
3. **`/components/animated-tabs` and `/components/search-command`** (100-190 impressions,
   pos 26-28): add a short "shadcn tabs vs animated tabs" / "shadcn command palette" section
   and link them from relevant guides.
4. **Page weight**: component and block pages ship 150-525 KB of HTML (RSC payload plus
   inlined highlighted code). Lazy-load the Code tab source to cut HTML and improve LCP/INP.
5. **Hero 02 `priority` prop**: switch to `preload`/`fetchPriority="high"` (Next.js 16
   deprecation) so the block matches the hero guide's advice.
6. **More block-backed guides** once more blocks exist (e.g. "shadcn footer", "shadcn faq
   section" deep dives), and a `tailwindcss-buttons` title rewrite (pos 48.7).

## Round two (2026-12-10): earn the click on pages that already show

Query data pulled from Search Console (90 days, per page; no indexing quota spent).

| Page | 90-day data | Top queries |
| --- | --- | --- |
| /blog/shadcn-missing-components | 6 clicks, 896 impr., pos 18.1 | shadcn components (61, pos 32), shadcn list panel / item / help center / command / faq / field / empty components |
| /blog/accessible-password-input-shadcn | 3 clicks, 415 impr., pos 13.4 | shadcn password input (44, pos 9.5), shadcn input password, password input with eye, password strength |

Changes:

- **/blog/shadcn-missing-components**: retitled for "shadcn components"
  ("shadcn Components: Full List and What's Missing"), new description, an answer-first
  intro, the full 66-entry official catalog list (checked against ui.shadcn.com on
  2026-12-10), a "which component for the job" table mapping the exact searched jobs
  (list panel, FAQ, help center, command palette, field, empty state, pills) to shadcn
  primitives and TentUI components/blocks, `add --all` (verified in the CLI help), and two
  new FAQ entries. Targets: shadcn components, shadcn components list, shadcn item / list /
  help center / command palette / faq components.
- **/blog/accessible-password-input-shadcn**: title leads with "shadcn Password Input" and
  "Show/Hide Eye Toggle", tighter description, new "Show password requirements and
  strength" section with an accessible checklist, and a matching FAQ. Targets: shadcn
  password input, shadcn password input with eye, shadcn password strength.
- **/components**: title "shadcn Components: Free Interactive React UI", description with the
  live component count. Targets: shadcn components.
- **Hero 02**: `priority` replaced with `loading="eager"` + `fetchPriority="high"` (dashboard)
  and `loading="eager"` (logo); same fix on the /blog featured cover. The hero guide's note now
  describes the change. The registry rebuild also synced six `public/r/*.json` items
  (chart-brush, contribution-heat, hover-peek-card, pagination-rail, range-span,
  text-scramble) whose source on main had changed without a rebuild, so the CLI was serving
  stale code for them.

Indexing: URLs added to the top of the work.srb.codes indexing queue
(`docs/plans/indexing-queue.md`) for the daily task, plus IndexNow after deploy. Re-check CTR
for both posts on 2026-12-24.

Merged as #110 and deployed on 2026-12-10; production titles and `/r/hero-02.json`
checked with curl. IndexNow: 4 URLs submitted (200). Queued in work.srb.codes
(`445b9e7`): /blog/shadcn-missing-components, /blog/accessible-password-input-shadcn,
/components (round-one URLs were already queued).

## Round three (2026-12-10): crawlable FAQ answers, two block guides, retuned titles

### HTML weight and Core Web Vitals (measured, no code change)

- HTML size is not the bottleneck on the wire: component and block pages are 150-525 KB
  raw but 22-42 KB with Brotli.
- TTFB is: HTML through the Worker takes ~1.4-1.7 s on every request (not cold-start
  variance), while static assets come back in ~0.56 s and a static file on cdn.tentui.com
  in ~0.73 s.
- `wrangler tail tent-web` shows wallTime ~170-200 ms and cpuTime 10-40 ms per page, so
  roughly 0.8 s or more is spent outside the handler: isolate start-up of the large OpenNext
  bundle, or routing to a distant colo. `open-next.config.ts` already uses the long-lived
  regional R2 cache with cache interception.
- Lab check in the built-in browser on /blocks/pricing: TTFB 1450 ms, FCP/LCP 2952 ms
  (LCP is the intro paragraph). Search Console has no CrUX data for the site yet, and the
  PageSpeed Insights API quota was exhausted.
- Lazy-loading the Code tab would cut raw HTML but saves little over the wire, so it was
  not done blind. Follow-up: `wrangler check startup` and bundle size, test Smart
  Placement, check which colo serves the HTML (`cf-ray`), and explain the ~1.5 s gap
  between HTML and FCP.

### Bug fixed: FAQ block answers were not in the HTML

Base UI Accordion does not mount closed panels by default (`keepMounted` is false), so FAQ
01-03 served their questions without answers to crawlers and to find-in-page. All three now
use `hiddenUntilFound`. Checked locally: answers in the server HTML 6/6, 6/6, 5/5 (was 0);
closed panels stay `hidden="until-found"` with 0 height; clicking opens a panel. Registry
JSON rebuilt so the CLI ships the fix.

### Retuned pages with impressions and few clicks (90-day GSC data)

| Page | Data | Change | Target queries |
| --- | --- | --- | --- |
| /components/animated-tabs | 331 impr., pos 28; "shadcn animated tabs" pos 11.8 | Title "shadcn Animated Tabs: React Tab Animation Component", new description | shadcn animated tabs, react animated tabs, tab animation |
| /components/search-command | 116 impr.; "shadcn command palette components" pos 26.7 | Title "shadcn Command Palette Component (Cmd+K) for React" | shadcn command palette, cmd k react |
| /blog/how-to-add-animations-to-shadcn-components | 292 impr., pos 25; "shadcn animations" pos 30 | Title "shadcn Animations: How to Animate shadcn Components", new description, link to the text animation guide | shadcn animations, animate shadcn components |

### New guides built on real blocks

- **/blog/shadcn-faq-section**: covers FAQ 01 with a `faqs` prop, `hiddenUntilFound`, the
  heading outline, FAQPage JSON-LD built from the same array (with `<` escaped), Google's
  2023 limit on FAQ rich results, and the three layouts. Linked from /blocks/faq. Targets:
  shadcn faq, shadcn faq section, shadcn faq component, faq schema react.
- **/blog/shadcn-footer**: covers Footer 01 props, labelled navs, heading levels, external
  links, a newsletter form that works without JavaScript, the theme toggle, and a
  checklist. Linked from /blocks/footer. Targets: shadcn footer, shadcn footer component,
  react footer.
- Both posts show the landing-page hire line (`isLandingPagePost` now also matches faq and
  footer).

Merged as #112 and deployed on 2026-12-10 (CI and Deploy to Cloudflare passed). Production
checked with curl: all 7 URLs return 200 with the new titles, both guides are in the
sitemap and linked from their block category pages, `/r/faq-01.json` ships
`hiddenUntilFound`, and the FAQ 01/02/03 previews serve 6/6/5 answer panels. IndexNow:
7 URLs submitted (200). Queued at the top of the work.srb.codes indexing queue
(`2967e50`): /blog/shadcn-faq-section, /blog/shadcn-footer, /blocks/faq, /blocks/footer,
/components/animated-tabs, /components/search-command,
/blog/how-to-add-animations-to-shadcn-components.

### Next ideas (after round three)

1. **TTFB start-up investigation** (biggest CWV lever): `wrangler check startup`, bundle
   size, Smart Placement, and which colo serves the HTML. Aim to bring HTML TTFB near the
   ~0.6 s static-asset time.
2. **shadcn CTA guide** ("shadcn cta components", 10 impr., pos 21) once the CTA blocks are
   checked, following the FAQ and footer guide pattern.
3. **`tailwindcss-buttons` title rewrite** (pos 48.7).
4. **Re-check CTR on 2026-12-24 and 2027-01-07** for the round-two and round-three pages:
   shadcn components, shadcn password input, shadcn animated tabs, shadcn command palette,
   shadcn animations, shadcn faq, shadcn footer.

## TTFB start-up investigation (2026-12-10, #116)

### What the time is made of

- **Colo**: HTML for a client in India is served from CDG (Paris), `cf-ray ...-CDG`, TCP
  RTT ~130-180 ms. That is Cloudflare's routing, not something the repo controls.
- **Handler**: `wrangler tail` shows wallTime median ~250 ms (p90 330 ms) per page, so the
  Next/OpenNext handler is not where the seconds go.
- **Startup CPU**: `wrangler check startup` profiles ~45 ms of startup CPU (841 ms profile,
  the rest idle). JS evaluation at startup is not the cost either.
- **Bundle**: `wrangler deploy --dry-run` showed a **65 MB Worker script (9.1 MB gzip)**.
  27 MB was `src/registry/__highlighted__.json`, imported only by the force-static,
  prerendered `/blocks/code/[name]` and `/block-code/[name]` routes. `__items__.json` and
  `__sources__.json` add ~11 MB more (each bundled twice, SSR and RSC layers).
- **Smart Placement**: not used. It moves the Worker toward D1/R2, away from the edge Cache
  API that serves cache hits, and the time is not in backend round trips.

### Change (#116)

`src/lib/registry-highlighted.ts` reads `__highlighted__.json` from disk at build time
instead of importing it. Prerendered `/blocks/code/*` bodies still contain the highlighted
HTML (checked in the build output, on the preview, and on production: `/blocks/code/pricing-01`
and `/blocks/code/hero-02` return 200 with highlighted files). If a code route is ever
rendered on demand in the Worker, it falls back to plain escaped code.

Worker script: **65 MB -> 37.7 MB** (gzip 9.1 -> 7.8 MB).

### Before and after

Method: `curl` from the same machine, 7 runs per page, interleaving each HTML request with
a static asset (`/images/srb-logo.svg`); "wait" is `time_starttransfer - time_appconnect`
(server time plus one RTT), medians shown. This network was very noisy today (one baseline
request took 263 s; static control medians ranged 0.3-2.9 s), so two after rounds were run.

| Page | HTML wait before | After (round 1) | After (round 2) |
| --- | --- | --- | --- |
| / | 3.66 s | 1.75 s | 1.78 s |
| /components/animated-tabs | 3.05 s | 1.07 s | 1.18 s |
| /blocks/pricing | 3.01 s | 2.05 s | 3.38 s |
| /blog/shadcn-missing-components | 2.37 s | 1.48 s | 1.41 s |

Median gap over the static file in the same run, before -> round 2: / 3.09 -> 0.30 s,
animated-tabs 2.72 -> 0.00 s, shadcn-missing-components 1.53 -> 0.15 s, blocks/pricing
1.27 -> 1.68 s.

Result: on three of four pages HTML wait roughly halved and now sits close to the static
asset in the same run. `/blocks/pricing` did not improve.

### What still dominates

- `/blocks/*` pages: their cached HTML/RSC entries are the largest on the site (the
  pricing page is ~525 KB raw), so the regional-cache/R2 read and the response body are
  the likely cost rather than isolate start. Needs a `wrangler tail` on /blocks/* to split
  handler time from transfer.
- The Worker is still 37.7 MB, ~11 MB of it duplicated registry JSON.
- CDG routing for Indian visitors adds ~150 ms per round trip regardless of the Worker.

### Next ideas

1. **Drop the duplicated registry JSON from the Worker**: `__items__.json` (2.8 MB x2),
   `__sources__.json` (2.6 MB x2) and `__type-tables__.json` are read only while
   prerendering, so load them at build like `__highlighted__.json`, or slim `__items__` to
   the metadata the runtime needs. Target: Worker under ~26 MB.
2. **Profile /blocks/* specifically** (tail wallTime per category page, cache entry size)
   and trim what the block pages put in their RSC payload.
3. Re-measure from a second vantage point (for example a CI runner) to separate the
   Worker from this network's noise.
