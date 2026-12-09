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
