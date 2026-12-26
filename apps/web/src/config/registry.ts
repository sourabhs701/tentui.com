export const registryConfig = {
	/** Registry namespace used by the shadcn CLI. */
	namespace: "@tentui",
	/** Public item URL. The shadcn CLI replaces `{name}` with the item name. */
	namespaceUrl: "https://tentui.com/r/{name}.json",
} as const;

/**
 * Block category pages (`/blocks/<name>`). `noun` fills the answer-first intro
 * and FAQ ("shadcn <noun> blocks"), `notes` is hand-written guidance that must
 * match the blocks' source, `guide` optionally links a blog deep dive, and `updatedAt` is the last edit to the page copy,
 * which the sitemap `lastmod` takes alongside the blocks' dates.
 */
export const blockCategories = [
	{
		name: "testimonials",
		title: "Testimonials",
		noun: "testimonial",
		seoTitle: "shadcn Testimonial Blocks for React & Next.js",
		heading: "Shadcn testimonial blocks",
		description:
			"Free, source-available shadcn testimonial block for React and Next.js: a copy-paste shadcn/ui + Tailwind CSS mosaic of live X posts with fallbacks.",
		updatedAt: "2026-12-10",
		notes:
			"Social proof works when a reader can check it. Testimonials 01 renders real X posts with react-tweet, so every quote links back to its author, and each card carries a static fallback (name, handle, avatar, text) that shows if a post is deleted or X is unreachable. Swap the post IDs and fallbacks for your own customers, and keep only quotes you have permission to use.",
	},
	{
		name: "cta",
		title: "CTA",
		noun: "CTA",
		seoTitle: "shadcn CTA Section Blocks for React & Next.js",
		heading: "Shadcn CTA blocks",
		description:
			"Free, source-available shadcn CTA block for React and Next.js: a copy-paste shadcn/ui + Tailwind CSS call-to-action with a wide landscape image.",
		updatedAt: "2026-12-10",
		notes:
			"A closing call to action repeats the one action the page exists for, after the reader has seen the proof. CTA 01 pairs a short headline and one call-to-action link with a wide landscape image served through next/image, so replace the image with something from your product and point the link at the same signup or contact page as your hero.",
	},
	{
		name: "legal",
		title: "Legal",
		noun: "legal page",
		seoTitle: "shadcn Legal Page Blocks for Privacy & Terms",
		heading: "Shadcn legal page blocks",
		description:
			"Free, source-available shadcn legal page block for Next.js: a copy-paste App Router route group for privacy policies, terms, and notices.",
		updatedAt: "2026-12-10",
		notes:
			"Legal pages are rarely read but always linked from the footer, so they should be quick to maintain. Legal Page 01 is a Next.js App Router route group: one shared layout with sidebar navigation (it highlights the active page with usePathname) and numbered clauses, so privacy, terms, and cookie pages share one shell. The text is placeholder copy, so have your own policies written or reviewed before you publish.",
	},
	{
		name: "404",
		title: "404 Pages",
		noun: "404 page",
		seoTitle: "shadcn 404 Page Blocks for React & Next.js",
		heading: "Shadcn 404 page blocks",
		description:
			"Free, source-available shadcn 404 page block for React and Next.js: a copy-paste shadcn/ui + Tailwind CSS not-found page with editable vector controls.",
		updatedAt: "2026-12-10",
		notes:
			"A 404 page keeps a lost visitor on your site when it offers a clear way back. 404 01 adds one playful element, an editable vector path with draggable Bezier points inspired by design tools, around a plain message and a button home. It has no Next.js-specific imports, so it drops into any React app's not-found route.",
	},
	{
		name: "footer",
		title: "Footer",
		noun: "footer",
		seoTitle: "shadcn Footer Blocks for React & Next.js",
		heading: "Shadcn footer blocks",
		description:
			"Free, source-available shadcn footer blocks for React and Next.js. Copy-paste shadcn/ui + Tailwind CSS footers with link columns, newsletter signup, and CTAs.",
		updatedAt: "2026-12-10",
		notes:
			"A footer is where visitors look for docs, pricing, legal pages, and contact details, so link the pages people actually need and keep the column labels plain. Footer 01 is a structured product footer with a newsletter field and a theme toggle, Footer 02 is a grain-textured editorial footer with an oversized wordmark, and Footer 03 is a rounded dark footer with centered calls to action.",
		guide: {
			slug: "shadcn-footer",
			label: "how to build an accessible shadcn footer",
		},
	},
	{
		name: "pricing",
		title: "Pricing",
		noun: "pricing",
		seoTitle: "shadcn Pricing Section Blocks for React & Next.js",
		heading: "Shadcn pricing blocks",
		description:
			"Free, source-available shadcn pricing blocks for React and Next.js. Copy-paste shadcn/ui + Tailwind CSS pricing sections with billing toggles and plan tabs.",
		updatedAt: "2026-12-10",
		notes:
			"Pick the pricing block that matches how you charge. Pricing 01 is for subscriptions: a monthly and annual billing toggle across three plans with a feature comparison table. Pricing 02 is for one-time projects, with tabs per project type, prices that count up once in view, and a highlighted retainer. Pricing 03 is a focused two-plan layout whose popular plan gets a WebGL fluid wave with a CSS gradient fallback.",
		guide: {
			slug: "shadcn-pricing-table",
			label: "how to build a shadcn pricing table with a monthly/annual toggle",
		},
	},
	{
		name: "faq",
		title: "FAQ",
		noun: "FAQ",
		seoTitle: "shadcn FAQ Section Blocks for React & Next.js",
		heading: "Shadcn FAQ blocks",
		description:
			"Free, source-available shadcn FAQ blocks for React and Next.js. Copy-paste shadcn/ui + Tailwind CSS FAQ sections built on the shadcn/ui accordion.",
		updatedAt: "2026-12-10",
		notes:
			"An FAQ section answers the objections that stop people from signing up, and the same questions can become FAQPage structured data. FAQ 01 is a split layout on the shadcn/ui accordion, FAQ 02 is a numbered editorial list of disclosure rows, and FAQ 03 reads like a chat thread with message bubbles and a short contact prompt. Write answers from real support questions, not marketing claims.",
		guide: {
			slug: "shadcn-faq-section",
			label:
				"how to build a shadcn FAQ section with crawlable answers and FAQ schema",
		},
	},
	{
		name: "hero",
		title: "Hero",
		noun: "hero section",
		seoTitle: "shadcn Hero Section Blocks for React & Next.js",
		heading: "Shadcn hero section blocks",
		description:
			"Free, source-available shadcn hero section blocks for React and Next.js. Copy-paste shadcn/ui + Tailwind CSS animated heroes with CTAs and a dashboard preview.",
		updatedAt: "2026-12-26",
		notes:
			"The hero is usually the largest element on the page, so it decides your Largest Contentful Paint. All three TentUI heroes animate their entrance with CSS (tw-animate-css) straight from the server-rendered HTML, so the headline never waits on JavaScript, and all three turn that entrance off for people who prefer reduced motion. Hero 01 is a service hero with an availability badge and a technology marquee; Hero 02 is a SaaS hero with a serif headline, a pricing button, and a full-width product screenshot; Hero 03 is an API product hero with an animated fan of integrations and a live request card.",
		guide: {
			slug: "shadcn-hero-section",
			label: "how to build a fast shadcn hero section",
		},
	},
] as const;
