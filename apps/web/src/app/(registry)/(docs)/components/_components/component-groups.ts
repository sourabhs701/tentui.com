import type { RegistryItem } from "shadcn/schema";

type ComponentGroupDefinition = {
	id: string;
	title: string;
	description: string;
	components: string[];
};

export type ComponentGroup = Omit<ComponentGroupDefinition, "components"> & {
	components: RegistryItem[];
};

// Groups for the /components index, by how each component is used. Every
// registry component should appear in exactly one group; anything missing
// falls into "More components" so it still gets a link.
export const COMPONENT_GROUP_DEFINITIONS: ComponentGroupDefinition[] = [
	{
		id: "buttons-and-toggles",
		title: "Buttons and toggles",
		description: "Click, press, or pull to run an action or switch a state.",
		components: [
			"animated-arrow",
			"copy-button",
			"glass-toggle",
			"hold-to-confirm",
			"like-burst",
			"peeping-button",
			"pull-cord",
			"stateful-button",
			"tailwindcss-buttons",
			"theme-toggle",
		],
	},
	{
		id: "inputs-and-pickers",
		title: "Inputs and pickers",
		description:
			"Write a prompt with chips, mention people, enter a code or an amount, filter a list, or pick a date, number, rating, or time by dragging, scrolling, or typing.",
		components: [
			"date-scrub-field",
			"elastic-slider",
			"ink-filter-bar",
			"mention-field",
			"money-field",
			"number-stepper",
			"otp-field",
			"prompt-chip-input",
			"range-span",
			"rotary-knob",
			"star-rating",
			"tick-ruler",
			"time-ring",
			"wheel-picker",
		],
	},
	{
		id: "navigation-menus-and-overlays",
		title: "Navigation, menus, and overlays",
		description:
			"Move between views and sections, jump through long lists by letter, search, open menus and dialogs, guide users with tours, browse and view images and stories, and show sheets, tooltips, or live activity.",
		components: [
			"animated-tabs",
			"brand-context-menu",
			"coach-tour",
			"component-sidebar",
			"dynamic-island",
			"fluid-tooltip",
			"hover-peek-card",
			"letter-index",
			"liquid-glass-carousel",
			"liquid-glass-menu",
			"morph-dialog",
			"morph-lightbox",
			"pagination-rail",
			"scroll-accordion",
			"search-command",
			"snap-sheet",
			"story-reels",
			"swipe-actions",
		],
	},
	{
		id: "charts-and-data",
		title: "Charts and data",
		description:
			"Read a series over time, follow a history of events, inspect activity patterns, pick out the stretch that matters, and see who is involved.",
		components: [
			"avatar-stack",
			"chart-brush",
			"contribution-heat",
			"sparkline-stat",
			"timeline-rail",
		],
	},
	{
		id: "media",
		title: "Media",
		description: "Play, scrub, and control audio.",
		components: ["waveform-player"],
	},
	{
		id: "feedback-and-status",
		title: "Feedback and status",
		description: "Show that something is working, and how much has been done.",
		components: ["agent-thinking", "step-progress", "typing-indicator"],
	},
	{
		id: "text-and-visual-effects",
		title: "Text and visual effects",
		description:
			"Annotate, decode and reveal text and content, and add pointer-reactive visuals.",
		components: [
			"ascii-decode-text",
			"before-after-compare",
			"bubble-wrap",
			"email-dock",
			"interactive-sprite",
			"kinetic-heading",
			"morphing-words",
			"ripple-reveal",
			"scratch-card",
			"scribbled-text",
			"text-scramble",
			"tile-field",
			"variable-font-hover",
		],
	},
];

export function getComponentGroups(items: RegistryItem[]): ComponentGroup[] {
	const byName = new Map(items.map((item) => [item.name, item]));
	const grouped = new Set<string>();

	const groups = COMPONENT_GROUP_DEFINITIONS.map((group) => ({
		...group,
		components: group.components.flatMap((name) => {
			const item = byName.get(name);
			if (!item || grouped.has(name)) return [];
			grouped.add(name);
			return [item];
		}),
	}));

	const ungrouped = items.filter((item) => !grouped.has(item.name));
	if (ungrouped.length > 0) {
		groups.push({
			id: "more-components",
			title: "More components",
			description: "Other interactive components in the library.",
			components: ungrouped,
		});
	}

	return groups.filter((group) => group.components.length > 0);
}
