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
