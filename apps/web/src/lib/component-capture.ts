import { components } from "@/registry/components/_registry";

export const COMPONENT_CAPTURE_FRAME = {
	height: 360,
	width: 480,
} as const;

export const COMPONENT_CAPTURE_THEMES = ["light", "dark"] as const;

export type ComponentCaptureTheme = (typeof COMPONENT_CAPTURE_THEMES)[number];

/**
 * Per-component framing for the fixed 4:3 capture frame. `zoom` scales small
 * components up so they read at card size; `className` replaces the demo's
 * `previewClassName` on the stage.
 */
export const COMPONENT_CAPTURE_FRAMING: Record<
	string,
	{ zoom?: number; className?: string }
> = {
	// The scene stacks four variants; the card folds up when the run ends.
	"agent-thinking": { zoom: 1.1 },
	"animated-arrow": { zoom: 1.6 },
	// Fanned out, the `md` stack is about 250px wide, so it scales to fill the card.
	"avatar-stack": { zoom: 1.5 },
	// The capture scene sizes the headline itself, so the art stays at 1:1.
	"ascii-decode-text": { className: "px-6" },
	"animated-tabs": { zoom: 1.6 },
	// The preview is its own 448x352 app frame with the tour scoped inside it;
	// scaled down so the frame sits in the 4:3 card with room around it.
	"coach-tour": {
		zoom: 0.88,
		className: "place-items-center content-center p-0",
	},
	"contribution-heat": { zoom: 1.08, className: "px-4" },
	"copy-button": { zoom: 1.8 },
	"date-scrub-field": {
		zoom: 1.25,
		className: "place-items-center content-center",
	},
	// An 18rem card over three fields: the height is what limits the zoom.
	"card-flip-form": {
		zoom: 1.25,
		className: "place-items-center content-center p-0",
	},
	"dynamic-island": { zoom: 1.4 },
	// A 20rem card: ~80% of the frame width so the card crop keeps margins.
	"effort-picker": {
		zoom: 1.2,
		className: "place-items-center content-center p-0",
	},
	"elastic-slider": { zoom: 1.5 },
	"email-dock": { zoom: 1.2 },
	// Four days, 34rem wide: ~85% of the frame width so the card crop keeps margins.
	"event-drag-grid": {
		zoom: 0.75,
		className: "place-items-center content-center p-0",
	},
	"glass-toggle": { zoom: 3 },
	// The bubble is portaled outside the stage, so it takes the trigger's zoom.
	"fluid-tooltip": { zoom: 1.7, className: "pt-[58px]" },
	// The peek card is portaled out of the stage, so it is framed at 1:1 with full stage height.
	"hover-peek-card": { className: "p-0" },
	"brand-context-menu": { zoom: 2 },
	"bubble-wrap": { zoom: 1.2 },
	// The docs preview's min-h-96 is taller than the frame; center the chart instead.
	"chart-brush": {
		zoom: 1.05,
		className: "place-items-center content-center px-6",
	},
	"hold-to-confirm": { zoom: 1.6 },
	// Three columns, 33rem wide: ~85% of the frame width so the card crop keeps margins.
	"kanban-lift": {
		zoom: 0.77,
		className: "place-items-center content-center p-0",
	},
	// A 296px home-screen card; zoomed only so far that it stays inside the
	// frame height and keeps side margins after the index card crop.
	"jiggle-mode": {
		zoom: 1.1,
		className: "place-items-center content-center",
	},
	// The capture scene sizes the headline itself, so it stays at 1:1.
	"kinetic-heading": {},
	"like-burst": { zoom: 2.2 },
	// The popover is portaled out of the stage, so it stays at 1:1. The app bar
	// sits near the top, leaving room below for the stack to fan out.
	"inbox-popover": { className: "items-start px-12 pt-8" },
	"ink-filter-bar": { zoom: 1.3 },
	"morphing-words": {},
	"letter-index": {},
	// The preview is a tall column; scaled down so all three capsules fit.
	"liquid-glass-carousel": {
		zoom: 0.82,
		className: "place-items-center content-center",
	},
	// The dialog is portaled out of the zoomed stage, so it is framed at 1:1.
	"morph-dialog": {},
	// The viewer is portaled out of the zoomed stage, so it is framed at 1:1.
	"morph-lightbox": {},
	// The menu is portaled out of the zoomed stage, so it is framed at 1:1.
	"liquid-glass-menu": {},
	// A 384px field with its example chips; ~85% of the frame at card size.
	"inline-convert": {
		zoom: 1.05,
		className: "place-items-center content-center",
	},
	"money-field": { zoom: 1.2 },
	// A 384px field with its chip and suggestions; zoomed to read at card size.
	"natural-date-field": {
		zoom: 1.15,
		className: "place-items-center content-center",
	},
	"number-stepper": { zoom: 1.6 },
	"otp-field": { zoom: 1.2 },
	"pagination-rail": { zoom: 1.15 },
	// The 4:3 viewport fills the card with a slim margin, at 1:1 so the photo stays sharp.
	"pan-zoom-image": { className: "place-items-center content-center p-0" },
	"peeping-button": { zoom: 1.35 },
	// The canvas backs itself at the zoomed size, so the ink stays crisp.
	"signature-stroke": {
		zoom: 1.2,
		className: "place-items-center content-center px-0",
	},
	// Two bags over a tray, 21rem wide.
	"magnetic-dropzone": {
		zoom: 1.06,
		className: "place-items-center content-center",
	},
	// Top-aligned so the open suggestion list fits under the field.
	"mention-field": { className: "items-start px-6 pt-6" },
	// Starts near the top so the suggestion list opens below the field.
	"prompt-chip-input": { className: "items-start px-6 pt-10" },
	// A 21rem scrubber, lifted by the scene to leave room to pull away below it.
	"precision-scrub": {
		zoom: 1.2,
		className: "place-items-center content-center",
	},
	// The team card is about 300px wide; a little zoom lets the pills read at card size.
	"presence-pills": {
		zoom: 1.25,
		className: "place-items-center content-center",
	},
	"pull-cord": { zoom: 1.1 },
	// A 352px field; a little zoom lets the wave and chip read at card size.
	"voice-wave-input": {
		zoom: 1.2,
		className: "place-items-center content-center",
	},
	"range-span": { zoom: 1.35 },
	// The bar sits above the message, so the scene is lifted a little and zoomed to read at card size.
	"reaction-bar": {
		zoom: 1.15,
		className: "place-items-center content-center",
	},
	// Four file rows, 20rem wide: ~73% of the frame, with room above for the dust.
	"dust-delete": { zoom: 1.1 },
	// Five task rows, 18rem wide: ~77% of the frame width so the card crop keeps margins.
	"reorder-list": { zoom: 1.15 },
	"ripple-reveal": { zoom: 1.2 },
	"rotary-knob": { zoom: 1.5 },
	"scratch-card": { zoom: 1.3 },
	// A tall panel; scaled well down so the card sits in the frame with room around it.
	"scroll-accordion": {
		zoom: 0.66,
		className: "place-items-center content-center px-8",
	},
	"search-command": { zoom: 2 },
	"snap-sheet": {},
	// A 20rem card: ~80% of the frame width so the card crop keeps margins.
	"slide-to-confirm": {
		zoom: 1.2,
		className: "place-items-center content-center p-0",
	},
	// The tile is a narrow card; a little zoom lets the headline read at card size.
	"sparkline-stat": { zoom: 1.2 },
	"star-rating": { zoom: 1.5 },
	// A 9:16 reel; scaled down so the whole card sits inside the 360px height.
	"story-reels": { zoom: 0.86, className: "place-items-center content-center" },
	"stateful-button": { zoom: 1.5 },
	// The capture scene is a fixed-width card; a little zoom fills the frame.
	"step-progress": {
		zoom: 1.2,
		className: "place-items-center content-center",
	},
	"swipe-actions": { zoom: 1.1 },
	// A 704px phone screen; scaled to fit the 360px frame height with a margin.
	"swipe-cards": {
		zoom: 0.47,
		className: "place-items-center content-center p-0",
	},
	// Eight swatches plus room above for the lifted loupe; kept under ~85% of
	// the frame width so the index card crop leaves side margins.
	"swatch-loupe": {
		zoom: 1.15,
		className: "place-items-center content-center",
	},
	// A 22rem field with five tags; zoomed only so far that it keeps clear side
	// margins after the index card's object-fit: cover crop.
	"tag-merge-input": {
		zoom: 1.15,
		className: "place-items-center content-center",
	},
	// A chat answer mid-stream; the scene sets its own width, so centre it in the frame.
	"stream-text": { className: "place-items-center content-center px-6" },
	"text-scramble": { className: "px-6" },
	"theme-toggle": { zoom: 2.4 },
	"tick-ruler": { zoom: 1.15 },
	"time-ring": { zoom: 0.82 },
	"typing-indicator": { zoom: 1.15, className: "px-6" },
	"variable-font-hover": { className: "px-6" },
	// The player is a slim row; a little zoom lets the bars and readout read at card size.
	"waveform-player": { zoom: 1.15 },
	"wheel-picker": { zoom: 1.3 },
};

export const componentCaptureNames = components.map((component) =>
	String(component.name),
);

export function isComponentCaptureName(name: string) {
	return componentCaptureNames.includes(name);
}

export function isComponentCaptureTheme(
	theme: string,
): theme is ComponentCaptureTheme {
	return COMPONENT_CAPTURE_THEMES.some((candidate) => candidate === theme);
}
