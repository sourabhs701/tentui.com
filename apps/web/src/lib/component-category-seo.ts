import type { RegistryItem } from "shadcn/schema";

import { COMPONENT_GROUP_DEFINITIONS } from "@/app/(registry)/(docs)/components/_components/component-groups";
import { registryConfig } from "@/config/registry";
import type { FaqItem } from "@/lib/faq";
import { getRegistryItemNamespace } from "@/utils/registry";

export type ComponentCategoryId =
	| "buttons-and-toggles"
	| "inputs-and-pickers"
	| "navigation-menus-and-overlays"
	| "charts-and-data"
	| "media"
	| "feedback-and-status"
	| "text-animations"
	| "visual-effects";

export type ComponentCategoryDefinition = {
	id: ComponentCategoryId;
	title: string;
	heading: string;
	/** Singular phrase used in FAQ copy, e.g. "button and toggle". */
	noun: string;
	/** Plural phrase used in intro and FAQ copy, e.g. "button and toggle components". */
	pluralNoun: string;
	/** <= 51 chars so `${seoTitle} – TentUI` stays <= 60 chars. */
	seoTitle: string;
	/** <= 160 chars. */
	seoDescription: string;
	/** Category-specific intro sentence complementing the generated count/stack opener. */
	introDetail: string;
	/** Curated blog guide slugs relevant to this category. */
	relatedGuideSlugs: readonly string[];
	/** Category-specific technical FAQ item appended alongside generated FAQs. */
	categoryFaq: FaqItem;
	updatedAt: string;
};

type CategoryComponent = Pick<
	RegistryItem,
	"name" | "title" | "description" | "dependencies" | "registryDependencies"
>;

/**
 * SEO metadata, curated guides, and category-specific FAQ definitions for the
 * `/components/category/<id>` hub pages, one per entry in
 * `COMPONENT_GROUP_DEFINITIONS` (same slugs). Slugs mirror
 * `COMPONENT_GROUP_DEFINITIONS`.
 */
export const COMPONENT_CATEGORIES: readonly ComponentCategoryDefinition[] = [
	{
		id: "buttons-and-toggles",
		title: "Buttons and toggles",
		heading: "Shadcn button and toggle components",
		noun: "button or toggle",
		pluralNoun: "button and toggle components",
		seoTitle: "shadcn Button & Toggle Components for React",
		seoDescription:
			"Free, source-available shadcn button and toggle components for React: animated loading buttons, hold-to-confirm, copy buttons, and glass switches.",
		introDetail:
			"Use them for async form submits, destructive confirmations, one-click clipboard actions, theme switches, and tactile triggers without locking into a runtime package.",
		relatedGuideSlugs: [
			"shadcn-loading-button",
			"how-to-add-animations-to-shadcn-components",
			"best-animated-shadcn-ui-components-2026",
		],
		categoryFaq: {
			question:
				"Do TentUI button and toggle components support async loading states and reduced motion?",
			answer:
				"Yes. Components like Stateful Button, Copy Button, and Hold to Confirm handle async promises, success and error feedback, keyboard activation, and prefers-reduced-motion fallbacks directly in the copied TypeScript source.",
		},
		updatedAt: "2026-12-01",
	},
	{
		id: "inputs-and-pickers",
		title: "Inputs and pickers",
		heading: "Shadcn input and picker components",
		noun: "input or picker",
		pluralNoun: "input and picker components",
		seoTitle: "shadcn Input, Slider & Picker Components (React)",
		seoDescription:
			"Free, source-available shadcn input and picker components for React: OTP fields, AI prompt chips, elastic sliders, range spans, and wheel pickers.",
		introDetail:
			"Each control supports controlled and uncontrolled React state, keyboard navigation, and pointer or touch dragging so you can drop them straight into forms and filter bars.",
		relatedGuideSlugs: [
			"ai-prompt-input-ux-react-chips-mentions",
			"fix-otp-input-cursor-mobile",
			"accessible-password-input-shadcn",
		],
		categoryFaq: {
			question:
				"Can I use TentUI inputs and pickers with React Hook Form and controlled state?",
			answer:
				"Yes. Every input and picker exposes standard controlled value and onChange callbacks alongside uncontrolled defaults, making them straightforward to wire into React Hook Form, TanStack Form, or plain React state.",
		},
		updatedAt: "2026-12-01",
	},
	{
		id: "navigation-menus-and-overlays",
		title: "Navigation, menus, and overlays",
		heading: "Shadcn navigation, menu, and overlay components",
		noun: "navigation or overlay",
		pluralNoun: "navigation, menu, and overlay components",
		seoTitle: "shadcn Navigation, Menu & Overlay Components",
		seoDescription:
			"Free, source-available shadcn overlay and navigation components for React: snap sheets, morph dialogs, animated tabs, fluid tooltips, and glass menus.",
		introDetail:
			"Built for drawers, shared-element dialogs, command palettes, animated tab bars, and floating menus with focus management and smooth spring transitions.",
		relatedGuideSlugs: [
			"liquid-glass-react",
			"shadcn-missing-components",
			"best-animated-shadcn-ui-components-2026",
		],
		categoryFaq: {
			question:
				"How do TentUI overlays handle keyboard navigation, focus trapping, and mobile gestures?",
			answer:
				"Overlay components like Snap Sheet, Morph Dialog, and Search Command handle Escape dismissal, focus restoration, and keyboard navigation, while touch-first surfaces like Snap Sheet and Swipe Actions add spring drag physics and reduced-motion fallbacks.",
		},
		updatedAt: "2026-12-01",
	},
	{
		id: "charts-and-data",
		title: "Charts and data",
		heading: "Shadcn chart and data components",
		noun: "chart or data",
		pluralNoun: "chart and data components",
		seoTitle: "shadcn Chart & Heatmap Components for React",
		seoDescription:
			"Free, source-available shadcn chart and data components for React: interactive time-range chart brushes and GitHub-style contribution heatmaps.",
		introDetail:
			"Designed for dashboards, activity calendars, and metric views where users need to scrub time ranges, pin days, and filter intensity levels without layout shift.",
		relatedGuideSlugs: [
			"best-animated-shadcn-ui-components-2026",
			"shadcn-missing-components",
		],
		categoryFaq: {
			question:
				"Do TentUI chart and heatmap components require an external charting library?",
			answer:
				"No. Both Chart Brush and Contribution Heat render responsive SVG directly in React using your copied TypeScript component and Tailwind CSS tokens, so you avoid heavy charting bundles and can customize scales, labels, and tooltips in place.",
		},
		updatedAt: "2026-12-01",
	},
	{
		id: "media",
		title: "Media",
		heading: "Shadcn media components",
		noun: "media",
		pluralNoun: "media components",
		seoTitle: "shadcn Media Components: Audio Player & Image Zoom",
		seoDescription:
			"Free, source-available shadcn media components for React: a waveform audio player with scrubbing and a pinch, scroll, and keyboard pan zoom image viewer.",
		introDetail:
			"Play and scrub audio on a real waveform, and pinch, scroll, or key-zoom into images, with springs that settle naturally and full keyboard control.",
		relatedGuideSlugs: [
			"best-animated-shadcn-ui-components-2026",
			"how-to-add-animations-to-shadcn-components",
			"motion-that-earns-its-place",
		],
		categoryFaq: {
			question:
				"Can I use TentUI media components with a keyboard and reduced motion?",
			answer:
				"Yes. Waveform Player's waveform is a slider where arrow keys seek 5 seconds (15 with Shift), and Pan Zoom Image zooms with + and -, pans with the arrow keys, and resets with 0. Under prefers-reduced-motion both swap their springs for instant jumps.",
		},
		updatedAt: "2026-12-15",
	},
	{
		id: "feedback-and-status",
		title: "Feedback and status",
		heading: "Shadcn feedback and status components",
		noun: "feedback or status",
		pluralNoun: "feedback and status components",
		seoTitle: "shadcn AI & Status Feedback Components (React)",
		seoDescription:
			"Free, source-available shadcn feedback and AI status components for React: animated AI thinking indicators built with Tailwind CSS and shadcn/ui.",
		introDetail:
			"Give users clear live feedback during AI streaming, multi-step tool calls, and long-running background work without jarring spinners or layout jumps.",
		relatedGuideSlugs: [
			"how-to-build-ai-thinking-indicator-react",
			"ai-prompt-input-ux-react-chips-mentions",
			"shadcn-missing-components",
		],
		categoryFaq: {
			question:
				"How do TentUI AI and status feedback components support streaming responses and accessibility?",
			answer:
				"Agent Thinking accepts live status phases and reasoning text as props, animates transitions smoothly without layout shift, and respects prefers-reduced-motion while keeping status updates readable by assistive technology.",
		},
		updatedAt: "2026-12-01",
	},
	{
		id: "text-animations",
		title: "Text animations",
		heading: "Shadcn text animation components",
		noun: "text animation",
		pluralNoun: "text animation components",
		seoTitle: "shadcn Text Animation Components for React",
		seoDescription:
			"Free, source-available shadcn text animation components for React: text scramble, ASCII decode, kinetic headings, scribbled text, and variable font hover.",
		introDetail:
			"Animate headings and inline copy with decode, scramble, scribble, and weight effects while keeping real text selectable and accessible.",
		relatedGuideSlugs: [
			"how-to-add-animations-to-shadcn-components",
			"motion-that-earns-its-place",
			"best-animated-shadcn-ui-components-2026",
		],
		categoryFaq: {
			question:
				"Do TentUI text animations keep text selectable and avoid layout shift?",
			answer:
				"Yes. Components like Text Scramble, ASCII Decode Text, and Variable Font Hover preserve the underlying text for screen readers and selection, avoid horizontal layout jitter, and disable motion cleanly when prefers-reduced-motion is enabled.",
		},
		updatedAt: "2026-12-08",
	},
	{
		id: "visual-effects",
		title: "Visual effects",
		heading: "Shadcn visual effect components",
		noun: "visual effect",
		pluralNoun: "visual effect components",
		seoTitle: "shadcn Visual Effect Components for React",
		seoDescription:
			"Free, source-available shadcn visual effect components for React: before-after compare, ripple reveal, scratch cards, bubble wrap, and tile fields.",
		introDetail:
			"Add before-and-after image comparisons, tactile reveals, and pointer-reactive visuals that respect reduced-motion preferences.",
		relatedGuideSlugs: [
			"how-to-add-animations-to-shadcn-components",
			"motion-that-earns-its-place",
			"best-animated-shadcn-ui-components-2026",
		],
		categoryFaq: {
			question: "Do TentUI visual effects respect reduced motion?",
			answer:
				"Yes. Effects like Ripple Reveal, Scratch Card, and Tile Field tone down or skip their animation when prefers-reduced-motion is enabled, and the content underneath stays reachable by keyboard and assistive technology.",
		},
		updatedAt: "2026-12-08",
	},
] as const;

export function getComponentCategoryById(
	id: string,
): ComponentCategoryDefinition | undefined {
	return COMPONENT_CATEGORIES.find((category) => category.id === id);
}

export function getComponentCategoryForSlug(
	slug: string,
): ComponentCategoryDefinition | undefined {
	const group = COMPONENT_GROUP_DEFINITIONS.find((definition) =>
		definition.components.includes(slug),
	);
	if (!group) return undefined;
	return getComponentCategoryById(group.id);
}

/**
 * Answer-first intro and FAQ for a `/components/category/<id>` hub page.
 * Everything referencing counts, component names, and packages is derived from
 * the registry so the copy stays accurate as new components ship.
 */
export function getComponentCategoryCopy(
	category: ComponentCategoryDefinition,
	items: CategoryComponent[],
) {
	const [example] = items;
	const single = items.length === 1;
	const subject = single
		? `TentUI's shadcn ${category.noun} component is a free, source-available, copy-paste React component`
		: `TentUI's ${items.length} shadcn ${category.pluralNoun} are free, source-available, copy-paste React components`;

	return {
		intro: `${subject} built with shadcn/ui and Tailwind CSS. ${category.introDetail}`,
		installCommand: example
			? `npx shadcn@latest add ${getRegistryItemNamespace(example.name)}`
			: undefined,
		faq: getFaqItems(category, items),
	};
}

function getFaqItems(
	category: ComponentCategoryDefinition,
	items: CategoryComponent[],
): FaqItem[] {
	const [example] = items;
	if (!example) return [];

	const single = items.length === 1;
	const itemPhrase = single
		? `${category.noun} component`
		: category.pluralNoun;
	const installs = describeDependencies(example);

	return [
		{
			question: single
				? `How do I install the shadcn ${itemPhrase}?`
				: `How do I install shadcn ${itemPhrase}?`,
			answer: `Add "${registryConfig.namespace}": "${registryConfig.namespaceUrl}" to the registries object in components.json, then run npx shadcn@latest add ${getRegistryItemNamespace(example.name)}${single ? "" : ", swapping in any component slug from this category"}. The CLI copies the component source into your project${installs ? ` and installs ${installs}` : ""}.`,
		},
		{
			question: `Which shadcn ${category.pluralNoun} does TentUI include?`,
			answer: [
				`TentUI includes ${single ? "one" : items.length} shadcn ${itemPhrase}.`,
				...items.map(describeComponent),
			].join(" "),
		},
		category.categoryFaq,
		{
			question: single
				? `Does the ${itemPhrase} work with Next.js and Tailwind CSS?`
				: `Do these ${itemPhrase} work with Next.js and Tailwind CSS?`,
			answer: `Yes. ${single ? "The component" : "Each component"} is written in TypeScript for React and styled with Tailwind CSS tokens, so it works out of the box in Next.js, Vite, or any React app configured with shadcn/ui.`,
		},
		{
			question: single
				? `Is the shadcn ${itemPhrase} free to use?`
				: `Are TentUI ${itemPhrase} free to use?`,
			answer:
				"Yes. TentUI components are free and source-available. The shadcn CLI copies the source into your codebase, and you can use them in unlimited personal and client projects under the TentUI License.",
		},
	];
}

function describeComponent(item: CategoryComponent) {
	const title = item.title ?? item.name;
	if (!item.description) return `${title}.`;
	const trimmed = item.description.trim();
	const withPeriod = trimmed.endsWith(".") ? trimmed : `${trimmed}.`;
	return `${title}: ${withPeriod}`;
}

function describeDependencies(item: CategoryComponent) {
	const packages = item.dependencies ?? [];
	const registryDependencies = item.registryDependencies ?? [];
	const shadcn = registryDependencies.filter((dep) => !isUrl(dep));
	const tentui = registryDependencies
		.filter(isUrl)
		.map((url) => getRegistryNameFromUrl(url))
		.filter((name) => name !== undefined);

	const parts = [
		packages.length > 0 &&
			`the ${joinList(packages)} ${packages.length === 1 ? "package" : "packages"}`,
		shadcn.length > 0 &&
			`the shadcn/ui ${joinList(shadcn)} ${shadcn.length === 1 ? "component" : "components"}`,
		tentui.length > 0 &&
			`the TentUI ${joinList(tentui)} ${tentui.length === 1 ? "component" : "components"}`,
	].filter((part) => typeof part === "string");

	return parts.length > 0 ? joinList(parts) : undefined;
}

function isUrl(value: string) {
	return /^https?:\/\//.test(value);
}

function getRegistryNameFromUrl(url: string) {
	const [prefix, suffix] = registryConfig.namespaceUrl.split("{name}");
	if (!url.startsWith(prefix) || !url.endsWith(suffix)) return undefined;
	return url.slice(prefix.length, url.length - suffix.length);
}

function joinList(items: string[]) {
	if (items.length <= 1) return items.join("");
	if (items.length === 2) return `${items[0]} and ${items[1]}`;
	return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
}
