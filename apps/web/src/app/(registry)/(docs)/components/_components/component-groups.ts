import type { RegistryItem } from "shadcn/schema";

type ComponentGroupDefinition = {
	id: string;
	title: string;
	/** Short label for the docs sidebar. */
	navTitle: string;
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
		id: "text-animations",
		title: "Text animations",
		navTitle: "Text Animations",
		description:
			"Decode, scramble, scribble, morph, stretch, and stream headings, inline text, and code.",
		components: [
			"ascii-decode-text",
			"kinetic-heading",
			"morphing-words",
			"scribbled-text",
			"stream-text",
			"text-scramble",
			"variable-font-hover",
		],
	},
	{
		id: "visual-effects",
		title: "Visual effects",
		navTitle: "Visual Effects",
		description:
			"Compare, scratch, pop, and reveal content with pointer-reactive visuals.",
		components: [
			"before-after-compare",
			"bubble-wrap",
			"email-dock",
			"interactive-sprite",
			"ripple-reveal",
			"scratch-card",
			"tile-field",
		],
	},
	{
		id: "buttons-and-toggles",
		title: "Buttons and toggles",
		navTitle: "Buttons & Toggles",
		description:
			"Click, press, slide, or pull to run an action or switch a state.",
		components: [
			"animated-arrow",
			"copy-button",
			"glass-toggle",
			"hold-to-confirm",
			"like-burst",
			"peeping-button",
			"pull-cord",
			"reaction-bar",
			"slide-to-confirm",
			"stateful-button",
			"tailwindcss-buttons",
			"theme-toggle",
		],
	},
	{
		id: "inputs-and-pickers",
		title: "Inputs and pickers",
		navTitle: "Inputs & Pickers",
		description:
			"Write a prompt with chips, dictate by voice, mention people, merge duplicate tags, enter a code, an amount, or a payment card, sign your name, filter a list, type a date in plain words, convert units and time zones as you type, scrub a long range to the exact value, set an effort level, drop items and files on targets that reach for them, or pick a colour, date, number, rating, or time by dragging, scrolling, or typing.",
		components: [
			"card-flip-form",
			"date-scrub-field",
			"effort-picker",
			"elastic-slider",
			"ink-filter-bar",
			"inline-convert",
			"magnetic-dropzone",
			"mention-field",
			"money-field",
			"natural-date-field",
			"number-stepper",
			"otp-field",
			"precision-scrub",
			"prompt-chip-input",
			"range-span",
			"rotary-knob",
			"signature-stroke",
			"star-rating",
			"swatch-loupe",
			"tag-merge-input",
			"tick-ruler",
			"time-ring",
			"voice-wave-input",
			"wheel-picker",
		],
	},
	{
		id: "navigation-menus-and-overlays",
		title: "Navigation, menus, and overlays",
		navTitle: "Navigation & Overlays",
		description:
			"Move between views and sections, jump through long lists by letter, search, open menus and dialogs, guide users with tours, triage notifications, rearrange a grid in edit mode or a list by drag, browse and view images and stories, and show sheets, tooltips, or live activity.",
		components: [
			"animated-tabs",
			"brand-context-menu",
			"coach-tour",
			"component-sidebar",
			"dynamic-island",
			"fluid-tooltip",
			"hover-peek-card",
			"inbox-popover",
			"jiggle-mode",
			"letter-index",
			"liquid-glass-carousel",
			"liquid-glass-menu",
			"morph-dialog",
			"morph-lightbox",
			"pagination-rail",
			"reorder-list",
			"scroll-accordion",
			"search-command",
			"snap-sheet",
			"story-reels",
			"swipe-actions",
			"swipe-cards",
		],
	},
	{
		id: "charts-and-data",
		title: "Charts and data",
		navTitle: "Charts & Data",
		description:
			"Read a series over time, inspect activity patterns, pick out the stretch that matters, move work across a kanban board, plan a week on a calendar grid, and see who is involved.",
		components: [
			"avatar-stack",
			"chart-brush",
			"contribution-heat",
			"event-drag-grid",
			"kanban-lift",
			"sparkline-stat",
		],
	},
	{
		id: "media",
		title: "Media",
		navTitle: "Media",
		description: "Play, scrub, zoom, and inspect audio and images.",
		components: ["pan-zoom-image", "waveform-player"],
	},
	{
		id: "feedback-and-status",
		title: "Feedback and status",
		navTitle: "Feedback & Status",
		description:
			"Show that something is working, how much has been done, and who else is here.",
		components: [
			"agent-thinking",
			"dust-delete",
			"presence-pills",
			"step-progress",
			"typing-indicator",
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
			navTitle: "More",
			description: "Other interactive components in the library.",
			components: ungrouped,
		});
	}

	return groups.filter((group) => group.components.length > 0);
}
