import type { Registry } from "shadcn/schema";

export const components: Registry["items"] = [
	{
		name: "card-flip-form",
		type: "registry:component",
		title: "Card Flip Form",
		description:
			"A credit card form with a live card that fills in as you type, takes on the brand's color and digit grouping, and flips over for the security code. Checks the number, date, and code, and works inside your own form.",
		dependencies: ["motion"],
		files: [
			{
				path: "components/card-flip-form/card-flip-form.tsx",
				type: "registry:component",
				target: "@components/card-flip-form.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-12-27",
			image: "https://cdn.tentui.com/images/components/card-flip-form?v=1",
			video: "https://cdn.tentui.com/videos/components/card-flip-form?v=1",
		},
		docs: "https://tentui.com/components/card-flip-form",
	},
	{
		name: "effort-picker",
		type: "registry:component",
		title: "Effort Picker",
		description:
			"A low-to-max effort slider with a small character for a thumb. It wakes up, focuses, and bristles as you drag, tap, or step through the levels. Native radios underneath, with your own levels, colors, and glyph.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/effort-picker/effort-picker.tsx",
				type: "registry:component",
				target: "@components/effort-picker.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-12-27",
			image: "https://cdn.tentui.com/images/components/effort-picker?v=1",
			video: "https://cdn.tentui.com/videos/components/effort-picker?v=1",
		},
		docs: "https://tentui.com/components/effort-picker",
	},
	{
		name: "slide-to-confirm",
		type: "registry:component",
		title: "Slide to Confirm",
		description:
			"A slide-to-pay and slide-to-unlock button. The knob drags with weight, the label fades as it goes, and it bounces home if you let go early. Async, keyboard and screen reader support included.",
		dependencies: [
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/slide-to-confirm/slide-to-confirm.tsx",
				type: "registry:component",
				target: "@components/slide-to-confirm.tsx",
			},
		],
		categories: ["buttons"],
		meta: {
			createdAt: "2026-12-27",
			image: "https://cdn.tentui.com/images/components/slide-to-confirm?v=1",
			video: "https://cdn.tentui.com/videos/components/slide-to-confirm?v=1",
		},
		docs: "https://tentui.com/components/slide-to-confirm",
	},
	{
		name: "event-drag-grid",
		type: "registry:component",
		title: "Event Drag Grid",
		description:
			"A day and week calendar grid where you draw events, drag them between days, and stretch their edges. Times snap softly, and neighbours make room before you let go. Keyboard and touch included.",
		dependencies: ["motion", "web-haptics"],
		files: [
			{
				path: "components/event-drag-grid/event-drag-grid.tsx",
				type: "registry:component",
				target: "@components/event-drag-grid.tsx",
			},
		],
		categories: ["data-display"],
		meta: {
			createdAt: "2026-12-26",
			image: "https://cdn.tentui.com/images/components/event-drag-grid?v=1",
			video: "https://cdn.tentui.com/videos/components/event-drag-grid?v=1",
		},
		docs: "https://tentui.com/components/event-drag-grid",
	},
	{
		name: "kanban-lift",
		type: "registry:component",
		title: "Kanban Lift",
		description:
			"A kanban board whose cards lift off, hang from the point you grab, and swing as you carry them, while columns make room. Card limits, drop rules, keyboard, and touch included.",
		dependencies: ["motion", "web-haptics"],
		files: [
			{
				path: "components/kanban-lift/kanban-lift.tsx",
				type: "registry:component",
				target: "@components/kanban-lift.tsx",
			},
		],
		categories: ["data-display"],
		meta: {
			createdAt: "2026-12-25",
			image: "https://cdn.tentui.com/images/components/kanban-lift?v=1",
			video: "https://cdn.tentui.com/videos/components/kanban-lift?v=1",
		},
		docs: "https://tentui.com/components/kanban-lift",
	},
	{
		name: "magnetic-dropzone",
		type: "registry:component",
		title: "Magnetic Dropzone",
		description:
			"Drop targets whose edge leans and stretches towards what you drag, takes hold of it on contact, and backs away from things it can't accept. Works with items, desktop files, and the keyboard.",
		dependencies: ["motion", "web-haptics"],
		files: [
			{
				path: "components/magnetic-dropzone/magnetic-dropzone.tsx",
				type: "registry:component",
				target: "@components/magnetic-dropzone.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-12-24",
			image: "https://cdn.tentui.com/images/components/magnetic-dropzone?v=1",
			video: "https://cdn.tentui.com/videos/components/magnetic-dropzone?v=1",
		},
		docs: "https://tentui.com/components/magnetic-dropzone",
	},
	{
		name: "precision-scrub",
		type: "registry:component",
		title: "Precision Scrub",
		description:
			"A slider that slows down as you pull away from it: the track opens into a ruler whose ticks spread apart, so one drag covers hours and still lands on the second.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/precision-scrub/precision-scrub.tsx",
				type: "registry:component",
				target: "@components/precision-scrub.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-12-23",
			image: "https://cdn.tentui.com/images/components/precision-scrub?v=1",
			video: "https://cdn.tentui.com/videos/components/precision-scrub?v=1",
		},
		docs: "https://tentui.com/components/precision-scrub",
	},
	{
		name: "inline-convert",
		type: "registry:component",
		title: "Inline Convert",
		description:
			'A text field that spots units, durations, time zones and currencies as you type ("5 km", "1h30", "3pm PST") and shows the converted value inline, ready to accept with Tab.',
		dependencies: [
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/inline-convert/inline-convert.tsx",
				type: "registry:component",
				target: "@components/inline-convert.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-12-22",
			image: "https://cdn.tentui.com/images/components/inline-convert?v=1",
			video: "https://cdn.tentui.com/videos/components/inline-convert?v=1",
		},
		docs: "https://tentui.com/components/inline-convert",
	},
	{
		name: "dust-delete",
		type: "registry:component",
		title: "Dust Delete",
		description:
			"A delete effect that breaks any row or card into dust sampled from its own pixels, then closes the gap with a spring, with an optional undo that flies the dust back.",
		dependencies: ["motion", "web-haptics", "@rexa-developer/tiks"],
		files: [
			{
				path: "components/dust-delete/dust-delete.tsx",
				type: "registry:component",
				target: "@components/dust-delete.tsx",
			},
		],
		categories: ["feedback"],
		meta: {
			createdAt: "2026-12-22",
			image: "https://cdn.tentui.com/images/components/dust-delete?v=1",
			video: "https://cdn.tentui.com/videos/components/dust-delete?v=1",
		},
		docs: "https://tentui.com/components/dust-delete",
	},
	{
		name: "stream-text",
		type: "registry:component",
		title: "Stream Text",
		description:
			"Streaming Markdown for AI output: tokens fade up word by word at a steady rate while half-built lists, tables and unclosed code fences render safely, so the page never jumps.",
		files: [
			{
				path: "components/stream-text/stream-text.tsx",
				type: "registry:component",
				target: "@components/stream-text.tsx",
			},
		],
		categories: ["typography"],
		meta: {
			createdAt: "2026-12-21",
			image: "https://cdn.tentui.com/images/components/stream-text?v=1",
			video: "https://cdn.tentui.com/videos/components/stream-text?v=1",
		},
		docs: "https://tentui.com/components/stream-text",
	},
	{
		name: "reorder-list",
		type: "registry:component",
		title: "Reorder List",
		description:
			"A Things-style drag-to-reorder list: the held row lifts and tilts with your drag while the rows around it squash out of its way, with full keyboard reordering.",
		dependencies: ["lucide-react", "motion", "web-haptics"],
		files: [
			{
				path: "components/reorder-list/reorder-list.tsx",
				type: "registry:component",
				target: "@components/reorder-list.tsx",
			},
		],
		categories: ["lists"],
		meta: {
			createdAt: "2026-12-21",
			image: "https://cdn.tentui.com/images/components/reorder-list?v=1",
			video: "https://cdn.tentui.com/videos/components/reorder-list?v=1",
		},
		docs: "https://tentui.com/components/reorder-list",
	},
	{
		name: "swipe-cards",
		type: "registry:component",
		title: "Swipe Cards",
		description:
			"Full-screen, Tinder-style swipe cards for mobile: edge-to-edge photos with floating glass buttons, a release that flings the card along its velocity, and Undo that flicks the last one back.",
		dependencies: [
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/swipe-cards/swipe-cards.tsx",
				type: "registry:component",
				target: "@components/swipe-cards.tsx",
			},
		],
		categories: ["media"],
		meta: {
			createdAt: "2026-12-17",
			image: "https://cdn.tentui.com/images/components/swipe-cards?v=3",
			video: "https://cdn.tentui.com/videos/components/swipe-cards?v=3",
		},
		docs: "https://tentui.com/components/swipe-cards",
	},
	{
		name: "jiggle-mode",
		type: "registry:component",
		title: "Jiggle Mode",
		description:
			"An iOS-style edit mode for grids: items wiggle out of phase, show delete badges, drag to reorder with layout animation, and deletes stay undoable for a few seconds.",
		dependencies: ["motion", "web-haptics"],
		files: [
			{
				path: "components/jiggle-mode/jiggle-mode.tsx",
				type: "registry:component",
				target: "@components/jiggle-mode.tsx",
			},
		],
		categories: ["lists"],
		meta: {
			createdAt: "2026-12-16",
			image: "https://cdn.tentui.com/images/components/jiggle-mode?v=1",
			video: "https://cdn.tentui.com/videos/components/jiggle-mode?v=1",
		},
		docs: "https://tentui.com/components/jiggle-mode",
	},
	{
		name: "swatch-loupe",
		type: "registry:component",
		title: "Swatch Loupe",
		description:
			"A colour swatch picker where dragging across the row lifts a spring-loaded loupe that magnifies the swatch under your finger, shows its name and hex, and commits on release.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/swatch-loupe/swatch-loupe.tsx",
				type: "registry:component",
				target: "@components/swatch-loupe.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-12-16",
			image: "https://cdn.tentui.com/images/components/swatch-loupe?v=1",
			video: "https://cdn.tentui.com/videos/components/swatch-loupe?v=1",
		},
		docs: "https://tentui.com/components/swatch-loupe",
	},
	{
		name: "tag-merge-input",
		type: "registry:component",
		title: "Tag Merge Input",
		description:
			"A tag input where dragging one tag onto another merges them: the source collapses into the target, counts combine through your merge function, and keyboard users merge with M.",
		dependencies: [
			"@number-flow/react",
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/tag-merge-input/tag-merge-input.tsx",
				type: "registry:component",
				target: "@components/tag-merge-input.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-12-15",
			image: "https://cdn.tentui.com/images/components/tag-merge-input?v=2",
			video: "https://cdn.tentui.com/videos/components/tag-merge-input?v=2",
		},
		docs: "https://tentui.com/components/tag-merge-input",
	},
	{
		name: "natural-date-field",
		type: "registry:component",
		title: "Natural Date Field",
		description:
			'A date input that reads phrases like "next Tuesday 3pm" or "in 2 weeks" and shows the exact date it resolved to in a chip that morphs as you type.',
		dependencies: [
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/natural-date-field/natural-date-field.tsx",
				type: "registry:component",
				target: "@components/natural-date-field.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-12-15",
			image: "https://cdn.tentui.com/images/components/natural-date-field?v=1",
			video: "https://cdn.tentui.com/videos/components/natural-date-field?v=1",
		},
		docs: "https://tentui.com/components/natural-date-field",
	},
	{
		name: "voice-wave-input",
		type: "registry:component",
		title: "Voice Wave Input",
		description:
			"A text field with hold-to-talk dictation: a live waveform grows under the caret while you speak, then the transcript drops in as an editable chip.",
		dependencies: [
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/voice-wave-input/voice-wave-input.tsx",
				type: "registry:component",
				target: "@components/voice-wave-input.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-12-14",
			image: "https://cdn.tentui.com/images/components/voice-wave-input?v=1",
			video: "https://cdn.tentui.com/videos/components/voice-wave-input?v=1",
		},
		docs: "https://tentui.com/components/voice-wave-input",
	},
	{
		name: "reaction-bar",
		type: "registry:component",
		title: "Reaction Bar",
		description:
			"iMessage-style emoji reactions: long-press an item and a bar blooms out of it, the picked emoji pops off and flies onto a counted stack on the item's corner.",
		dependencies: [
			"@number-flow/react",
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/reaction-bar/reaction-bar.tsx",
				type: "registry:component",
				target: "@components/reaction-bar.tsx",
			},
		],
		categories: ["buttons"],
		meta: {
			createdAt: "2026-12-14",
			image: "https://cdn.tentui.com/images/components/reaction-bar?v=1",
			video: "https://cdn.tentui.com/videos/components/reaction-bar?v=1",
		},
		docs: "https://tentui.com/components/reaction-bar",
	},
	{
		name: "signature-stroke",
		type: "registry:component",
		title: "Signature Stroke",
		description:
			"A signature pad with wet-ink strokes that thin with speed and settle on release, undo and clear, a typed-name fallback, and transparent PNG export.",
		dependencies: ["motion", "lucide-react", "web-haptics"],
		files: [
			{
				path: "components/signature-stroke/signature-stroke.tsx",
				type: "registry:component",
				target: "@components/signature-stroke.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-12-12",
			image: "https://cdn.tentui.com/images/components/signature-stroke?v=1",
			video: "https://cdn.tentui.com/videos/components/signature-stroke?v=1",
		},
		docs: "https://tentui.com/components/signature-stroke",
	},
	{
		name: "presence-pills",
		type: "registry:component",
		title: "Presence Pills",
		description:
			"Online, away and offline status pills whose dot breathes while online and morphs between states as the colour and label cross-fade, with a compact dot-only variant.",
		dependencies: ["motion"],
		files: [
			{
				path: "components/presence-pills/presence-pills.tsx",
				type: "registry:component",
				target: "@components/presence-pills.tsx",
			},
		],
		categories: ["feedback"],
		meta: {
			createdAt: "2026-12-12",
			image: "https://cdn.tentui.com/images/components/presence-pills?v=1",
			video: "https://cdn.tentui.com/videos/components/presence-pills?v=1",
		},
		docs: "https://tentui.com/components/presence-pills",
	},
	{
		name: "inbox-popover",
		type: "registry:component",
		title: "Inbox Popover",
		description:
			"A notification inbox popover whose cards sit in a fanned stack, fan out on hover or focus, expand in place, and swipe left to dismiss or right to mark read.",
		dependencies: [
			"@base-ui/react",
			"@number-flow/react",
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/inbox-popover/inbox-popover.tsx",
				type: "registry:component",
				target: "@components/inbox-popover.tsx",
			},
		],
		categories: ["overlays"],
		meta: {
			createdAt: "2026-12-13",
			image: "https://cdn.tentui.com/images/components/inbox-popover?v=1",
			video: "https://cdn.tentui.com/videos/components/inbox-popover?v=1",
		},
		docs: "https://tentui.com/components/inbox-popover",
	},
	{
		name: "pan-zoom-image",
		type: "registry:component",
		title: "Pan Zoom Image",
		description:
			"An inline image viewport that zooms with pinch, Ctrl/Cmd + scroll, double-tap, buttons and keys, pans with drag, and springs back inside its edges.",
		dependencies: ["motion", "lucide-react", "web-haptics"],
		files: [
			{
				path: "components/pan-zoom-image/pan-zoom-image.tsx",
				type: "registry:component",
				target: "@components/pan-zoom-image.tsx",
			},
		],
		categories: ["media"],
		meta: {
			createdAt: "2026-12-10",
			image: "https://cdn.tentui.com/images/components/pan-zoom-image?v=1",
			video: "https://cdn.tentui.com/videos/components/pan-zoom-image?v=1",
		},
		docs: "https://tentui.com/components/pan-zoom-image",
	},
	{
		name: "like-burst",
		type: "registry:component",
		title: "Like Burst",
		description:
			"A like button whose heart overshoots and sheds a burst of coloured dots while the count rolls up, with controlled state, haptics, and reduced motion.",
		dependencies: [
			"@number-flow/react",
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/like-burst/like-burst.tsx",
				type: "registry:component",
				target: "@components/like-burst.tsx",
			},
		],
		categories: ["buttons"],
		meta: {
			createdAt: "2026-12-04",
			image: "https://cdn.tentui.com/images/components/like-burst?v=1",
			video: "https://cdn.tentui.com/videos/components/like-burst?v=1",
		},
		docs: "https://tentui.com/components/like-burst",
	},
	{
		name: "waveform-player",
		type: "registry:component",
		title: "Waveform Player",
		description:
			"An audio player with a scrubbable waveform from peaks or decoded audio, a spring playhead, 1x/1.5x/2x speed, controlled state, and slider keyboard support.",
		dependencies: ["motion", "web-haptics", "lucide-react"],
		files: [
			{
				path: "components/waveform-player/waveform-player.tsx",
				type: "registry:component",
				target: "@components/waveform-player.tsx",
			},
		],
		categories: ["media"],
		meta: {
			createdAt: "2026-12-04",
			image: "https://cdn.tentui.com/images/components/waveform-player?v=1",
			video: "https://cdn.tentui.com/videos/components/waveform-player?v=1",
		},
		docs: "https://tentui.com/components/waveform-player",
	},
	{
		name: "coach-tour",
		type: "registry:component",
		title: "Coach Tour",
		description:
			"A step-by-step onboarding tour that spotlights one element at a time through a rounded hole in the overlay, gliding between targets on a spring with a flipping card, progress dots, and full keyboard support.",
		dependencies: ["motion", "web-haptics", "@rexa-developer/tiks"],
		files: [
			{
				path: "components/coach-tour/coach-tour.tsx",
				type: "registry:component",
				target: "@components/coach-tour.tsx",
			},
		],
		categories: ["overlays"],
		meta: {
			createdAt: "2026-12-04",
			image: "https://cdn.tentui.com/images/components/coach-tour?v=1",
			video: "https://cdn.tentui.com/videos/components/coach-tour?v=1",
		},
		docs: "https://tentui.com/components/coach-tour",
	},
	{
		name: "mention-field",
		type: "registry:component",
		title: "Mention Field",
		description:
			"An @mention input where typing @ opens a filtered people picker and chosen people become avatar pills that spring in, with keyboard selection, a mention limit, and combobox semantics.",
		dependencies: ["motion", "web-haptics", "@rexa-developer/tiks"],
		files: [
			{
				path: "components/mention-field/mention-field.tsx",
				type: "registry:component",
				target: "@components/mention-field.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-12-04",
			image: "https://cdn.tentui.com/images/components/mention-field?v=1",
			video: "https://cdn.tentui.com/videos/components/mention-field?v=1",
		},
		docs: "https://tentui.com/components/mention-field",
	},
	{
		name: "morphing-words",
		type: "registry:component",
		title: "Morphing Words",
		description:
			"A rotating headline word that morphs letter by letter, keeping shared letters in place while new ones rise in and the slot width springs to fit.",
		dependencies: ["motion"],
		files: [
			{
				path: "components/morphing-words/morphing-words.tsx",
				type: "registry:component",
				target: "@components/morphing-words.tsx",
			},
		],
		categories: ["typography"],
		meta: {
			createdAt: "2026-12-06",
			image: "https://cdn.tentui.com/images/components/morphing-words?v=2",
			video: "https://cdn.tentui.com/videos/components/morphing-words?v=2",
		},
		docs: "https://tentui.com/components/morphing-words",
	},
	{
		name: "letter-index",
		type: "registry:component",
		title: "Letter Index",
		description:
			"An A-to-Z jump rail for long alphabetical lists that magnifies the letter under your finger with a spring fisheye, shows a scrub bubble, dims empty letters, and supports full keyboard control.",
		dependencies: ["motion", "web-haptics"],
		files: [
			{
				path: "components/letter-index/letter-index.tsx",
				type: "registry:component",
				target: "@components/letter-index.tsx",
			},
		],
		categories: ["navigation"],
		meta: {
			createdAt: "2026-12-04",
			image: "https://cdn.tentui.com/images/components/letter-index?v=1",
			video: "https://cdn.tentui.com/videos/components/letter-index?v=1",
		},
		docs: "https://tentui.com/components/letter-index",
	},
	{
		name: "avatar-stack",
		type: "registry:component",
		title: "Avatar Stack",
		description:
			"Overlapping avatars that fan apart around the one you reach for, lift it and show its name, with an overflow badge, initials fallback, and the same behaviour for hover, keyboard focus and touch.",
		dependencies: ["motion", "web-haptics"],
		files: [
			{
				path: "components/avatar-stack/avatar-stack.tsx",
				type: "registry:component",
				target: "@components/avatar-stack.tsx",
			},
		],
		categories: ["data display"],
		meta: {
			createdAt: "2026-12-06",
			image: "https://cdn.tentui.com/images/components/avatar-stack?v=2",
			video: "https://cdn.tentui.com/videos/components/avatar-stack?v=2",
		},
		docs: "https://tentui.com/components/avatar-stack",
	},
	{
		name: "money-field",
		type: "registry:component",
		title: "Money Field",
		description:
			"A currency input whose changed digits roll into place as you type, with locale formatting, a currency symbol that slides to fit, and amounts in minor units.",
		dependencies: ["motion", "web-haptics"],
		files: [
			{
				path: "components/money-field/money-field.tsx",
				type: "registry:component",
				target: "@components/money-field.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-12-08",
			image: "https://cdn.tentui.com/images/components/money-field?v=1",
			video: "https://cdn.tentui.com/videos/components/money-field?v=1",
		},
		docs: "https://tentui.com/components/money-field",
	},
	{
		name: "story-reels",
		type: "registry:component",
		title: "Story Reels",
		description:
			"A stories-style media viewer with a segmented progress rail, tap halves to step, hold to pause, swipe to switch, and pull down to close, for images and video.",
		dependencies: ["@base-ui/react", "lucide-react", "motion", "web-haptics"],
		files: [
			{
				path: "components/story-reels/story-reels.tsx",
				type: "registry:component",
				target: "@components/story-reels.tsx",
			},
		],
		categories: ["media"],
		meta: {
			createdAt: "2026-12-06",
			image: "https://cdn.tentui.com/images/components/story-reels?v=2",
			video: "https://cdn.tentui.com/videos/components/story-reels?v=2",
		},
		docs: "https://tentui.com/components/story-reels",
	},
	{
		name: "step-progress",
		type: "registry:component",
		title: "Step Progress",
		description:
			"A multi-step progress rail whose spring fill ticks from one completed step to the next, with clickable completed steps, error states, and horizontal or vertical layouts.",
		dependencies: ["motion", "web-haptics"],
		files: [
			{
				path: "components/step-progress/step-progress.tsx",
				type: "registry:component",
				target: "@components/step-progress.tsx",
			},
		],
		categories: ["feedback"],
		meta: {
			createdAt: "2026-12-07",
			image: "https://cdn.tentui.com/images/components/step-progress?v=1",
			video: "https://cdn.tentui.com/videos/components/step-progress?v=1",
		},
		docs: "https://tentui.com/components/step-progress",
	},
	{
		name: "kinetic-heading",
		type: "registry:component",
		title: "Kinetic Heading",
		description:
			"A heading that rises word by word or letter by letter from a masked baseline on mount or scroll, with springs, grapheme-safe splitting, and one real heading for screen readers.",
		dependencies: ["motion", "web-haptics"],
		files: [
			{
				path: "components/kinetic-heading/kinetic-heading.tsx",
				type: "registry:component",
				target: "@components/kinetic-heading.tsx",
			},
		],
		categories: ["typography"],
		meta: {
			createdAt: "2026-12-04",
			image: "https://cdn.tentui.com/images/components/kinetic-heading?v=1",
			video: "https://cdn.tentui.com/videos/components/kinetic-heading?v=1",
		},
		docs: "https://tentui.com/components/kinetic-heading",
	},
	{
		name: "sparkline-stat",
		type: "registry:component",
		title: "Sparkline Stat",
		description:
			"A stat tile with a sparkline that draws itself in on first view. Hover, touch, or arrow keys scrub the line, and the headline follows each point, then rolls back to the latest value.",
		dependencies: [
			"@number-flow/react",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/sparkline-stat/sparkline-stat.tsx",
				type: "registry:component",
				target: "@components/sparkline-stat.tsx",
			},
		],
		categories: ["charts"],
		meta: {
			createdAt: "2026-12-03",
			image: "https://cdn.tentui.com/images/components/sparkline-stat?v=1",
			video: "https://cdn.tentui.com/videos/components/sparkline-stat?v=1",
		},
		docs: "https://tentui.com/components/sparkline-stat",
	},
	{
		name: "date-scrub-field",
		type: "registry:component",
		title: "Date Scrub Field",
		description:
			"A React date input for shadcn/ui where you drag month, day, or year horizontally to scrub with a vernier loupe, rolling digits, and rubber-band bounds.",
		dependencies: [
			"@number-flow/react",
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/date-scrub-field/date-scrub-field.tsx",
				type: "registry:component",
				target: "@components/date-scrub-field.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-11-24",
			image: "https://cdn.tentui.com/images/components/date-scrub-field?v=1",
			video: "https://cdn.tentui.com/videos/components/date-scrub-field?v=1",
		},
		docs: "https://tentui.com/components/date-scrub-field",
	},
	{
		name: "typing-indicator",
		type: "registry:component",
		title: "Typing Indicator",
		description:
			"A typing state drawn as a looping calligraphic ink stroke, spring-coupled dots, or cadence wave with multi-user avatars and zero runtime dependencies.",
		files: [
			{
				path: "components/typing-indicator/typing-indicator.tsx",
				type: "registry:component",
				target: "@components/typing-indicator.tsx",
			},
		],
		categories: ["feedback"],
		meta: {
			createdAt: "2026-11-23",
			image: "https://cdn.tentui.com/images/components/typing-indicator?v=1",
			video: "https://cdn.tentui.com/videos/components/typing-indicator?v=1",
		},
		docs: "https://tentui.com/components/typing-indicator",
	},
	{
		name: "contribution-heat",
		type: "registry:component",
		title: "Contribution Heat",
		description:
			"A calendar heatmap with a spring-driven optical hover loupe, zero-shift day-by-day readout, click-to-pin inspection, and interactive intensity filtering.",
		dependencies: ["motion"],
		files: [
			{
				path: "components/contribution-heat/contribution-heat.tsx",
				type: "registry:component",
				target: "@components/contribution-heat.tsx",
			},
		],
		categories: ["data display"],
		meta: {
			createdAt: "2026-11-22",
			image: "https://cdn.tentui.com/images/components/contribution-heat?v=1",
			video: "https://cdn.tentui.com/videos/components/contribution-heat?v=1",
		},
		docs: "https://tentui.com/components/contribution-heat",
	},
	{
		name: "hover-peek-card",
		type: "registry:component",
		title: "Hover Peek Card",
		description:
			"Hover or long-press lifts a rich preview card from its trigger on an origin-aware spring, with safe-corridor hover bridges, group skip-delay handoffs, and touch dismiss scrims.",
		dependencies: ["motion"],
		files: [
			{
				path: "components/hover-peek-card/hover-peek-card.tsx",
				type: "registry:component",
				target: "@components/hover-peek-card.tsx",
			},
		],
		categories: ["overlays"],
		meta: {
			createdAt: "2026-11-21",
			image: "https://cdn.tentui.com/images/components/hover-peek-card?v=2",
			video: "https://cdn.tentui.com/videos/components/hover-peek-card?v=2",
		},
		docs: "https://tentui.com/components/hover-peek-card",
	},
	{
		name: "range-span",
		type: "registry:component",
		title: "Range Span",
		description:
			"A two-handle range control with a stretchy selected fill, draggable span panning, rubber-band limits, and live min and max labels that merge before colliding.",
		dependencies: [
			"@number-flow/react",
			"@rexa-developer/tiks",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/range-span/range-span.tsx",
				type: "registry:component",
				target: "@components/range-span.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-11-20",
			image: "https://cdn.tentui.com/images/components/range-span?v=3",
			video: "https://cdn.tentui.com/videos/components/range-span?v=3",
		},
		docs: "https://tentui.com/components/range-span",
	},
	{
		name: "chart-brush",
		type: "registry:component",
		title: "Chart Brush",
		description:
			"An area or line chart with two draggable handles for picking a time range. The selected stretch is inked in while the rest fades back, the change rolls in the header, and every point the handles cross ticks.",
		dependencies: [
			"@number-flow/react",
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/chart-brush/chart-brush.tsx",
				type: "registry:component",
				target: "@components/chart-brush.tsx",
			},
		],
		categories: ["charts"],
		meta: {
			createdAt: "2026-11-20",
			image: "https://cdn.tentui.com/images/components/chart-brush?v=1",
			video: "https://cdn.tentui.com/videos/components/chart-brush?v=1",
		},
		docs: "https://tentui.com/components/chart-brush",
	},
	{
		name: "text-scramble",
		type: "registry:component",
		title: "Text Scramble",
		description:
			"Letters scramble in place through optical-width-matched glyphs and decelerate cleanly onto the final word with zero layout shift while keeping the real text selectable and readable.",
		files: [
			{
				path: "components/text-scramble/text-scramble.tsx",
				type: "registry:component",
				target: "@components/text-scramble.tsx",
			},
		],
		categories: ["typography"],
		meta: {
			createdAt: "2026-11-22",
			image: "https://cdn.tentui.com/images/components/text-scramble?v=1",
			video: "https://cdn.tentui.com/videos/components/text-scramble?v=1",
		},
		docs: "https://tentui.com/components/text-scramble",
	},
	{
		name: "pagination-rail",
		type: "registry:component",
		title: "Pagination Rail",
		description:
			"Page numbers on a constant-width rail with a spring-driven sliding current-page pill, edge-masked peeks into hidden pages, interactive peek trays, and horizontal drag scrubbing.",
		dependencies: ["lucide-react", "motion"],
		files: [
			{
				path: "components/pagination-rail/pagination-rail.tsx",
				type: "registry:component",
				target: "@components/pagination-rail.tsx",
			},
		],
		categories: ["navigation"],
		meta: {
			createdAt: "2026-11-21",
			image: "https://cdn.tentui.com/images/components/pagination-rail?v=1",
			video: "https://cdn.tentui.com/videos/components/pagination-rail?v=1",
		},
		docs: "https://tentui.com/components/pagination-rail",
	},
	{
		name: "variable-font-hover",
		type: "registry:component",
		title: "Variable Font Hover",
		description:
			"Typography whose weight, width, or custom OpenType axes swell smoothly toward the pointer on per-glyph springs, then ease back to rest with zero layout shift while keeping the text real and selectable.",
		files: [
			{
				path: "components/variable-font-hover/variable-font-hover.tsx",
				type: "registry:component",
				target: "@components/variable-font-hover.tsx",
			},
		],
		categories: ["typography"],
		meta: {
			createdAt: "2026-11-20",
			image: "https://cdn.tentui.com/images/components/variable-font-hover?v=1",
			video: "https://cdn.tentui.com/videos/components/variable-font-hover?v=1",
		},
		docs: "https://tentui.com/components/variable-font-hover",
	},
	{
		name: "before-after-compare",
		type: "registry:component",
		title: "Before After Compare",
		description:
			"A draggable comparison slider that reveals one image or live UI theme over another with hardware-accelerated clip-path, gentle release physics, and full keyboard and touch support.",
		dependencies: ["motion"],
		files: [
			{
				path: "components/before-after-compare/before-after-compare.tsx",
				type: "registry:component",
				target: "@components/before-after-compare.tsx",
			},
		],
		categories: ["media"],
		meta: {
			createdAt: "2026-11-20",
			image:
				"https://cdn.tentui.com/images/components/before-after-compare?v=1",
			video:
				"https://cdn.tentui.com/videos/components/before-after-compare?v=1",
		},
		docs: "https://tentui.com/components/before-after-compare",
	},
	{
		name: "morph-dialog",
		type: "registry:component",
		title: "Morph Dialog",
		description:
			"A card or button that grows into its own dialog. The surface stretches out of the trigger without scaling its text, the image uncrops, the title glides into place, and pulling the open dialog rewinds the morph back into its card.",
		dependencies: [
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/morph-dialog/morph-dialog.tsx",
				type: "registry:component",
				target: "@components/morph-dialog.tsx",
			},
		],
		categories: ["overlays"],
		meta: {
			createdAt: "2026-11-19",
			image: "https://cdn.tentui.com/images/components/morph-dialog?v=2",
			video: "https://cdn.tentui.com/videos/components/morph-dialog?v=2",
		},
		docs: "https://tentui.com/components/morph-dialog",
	},
	{
		name: "scroll-accordion",
		type: "registry:component",
		title: "Scroll Accordion",
		description:
			"An accordion you open by scrolling. Headers you have read stack up at the top like a deck of index cards, the ones ahead wait at the bottom, and the section you are reading fills the space between, with a ring on each header that fills as you read.",
		dependencies: ["@rexa-developer/tiks", "web-haptics"],
		files: [
			{
				path: "components/scroll-accordion/scroll-accordion.tsx",
				type: "registry:component",
				target: "@components/scroll-accordion.tsx",
			},
		],
		categories: ["lists"],
		meta: {
			createdAt: "2026-11-16",
			image: "https://cdn.tentui.com/images/components/scroll-accordion?v=2",
			video: "https://cdn.tentui.com/videos/components/scroll-accordion?v=2",
		},
		docs: "https://tentui.com/components/scroll-accordion",
	},
	{
		name: "agent-thinking",
		type: "registry:component",
		title: "Agent Thinking",
		description:
			"An AI thinking state where every finished agent step becomes a dot that lands in a growing sunflower cluster, a seeking dot circles the edge for the step in progress, and a quiet timer shows up only once the wait matters. Open it and the dots fly out to become the bullets of the step log.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/agent-thinking/agent-thinking.tsx",
				type: "registry:component",
				target: "@components/agent-thinking.tsx",
			},
		],
		categories: ["feedback"],
		meta: {
			createdAt: "2026-11-14",
			image: "https://cdn.tentui.com/images/components/agent-thinking?v=3",
			video: "https://cdn.tentui.com/videos/components/agent-thinking?v=3",
		},
		docs: "https://tentui.com/components/agent-thinking",
	},
	{
		name: "liquid-glass-carousel",
		type: "registry:component",
		title: "Liquid Glass Carousel",
		description:
			"A snap carousel of capsule cards that melt into liquid glass at the edges of the frame. Cards stretch into a flared, smeared drip with a thin rainbow fringe as they leave, re-form as they come back, and the centred card stays crisp.",
		dependencies: [
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/liquid-glass-carousel/liquid-glass-carousel.tsx",
				type: "registry:component",
				target: "@components/liquid-glass-carousel.tsx",
			},
		],
		categories: ["lists"],
		meta: {
			createdAt: "2026-11-14",
			image:
				"https://cdn.tentui.com/images/components/liquid-glass-carousel?v=1",
			video:
				"https://cdn.tentui.com/videos/components/liquid-glass-carousel?v=1",
		},
		docs: "https://tentui.com/components/liquid-glass-carousel",
	},
	{
		name: "fluid-tooltip",
		type: "registry:component",
		title: "Fluid Tooltip",
		description:
			"One shared tooltip for a toolbar, rail, or dock. Slide between buttons and a single quiet bubble glides with you on soft springs, settles without overshoot, and crossfades to the new label.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/fluid-tooltip/fluid-tooltip.tsx",
				type: "registry:component",
				target: "@components/fluid-tooltip.tsx",
			},
		],
		categories: ["overlays"],
		meta: {
			createdAt: "2026-11-13",
			image: "https://cdn.tentui.com/images/components/fluid-tooltip?v=2",
			video: "https://cdn.tentui.com/videos/components/fluid-tooltip?v=2",
		},
		docs: "https://tentui.com/components/fluid-tooltip",
	},
	{
		name: "liquid-glass-menu",
		type: "registry:component",
		title: "Liquid Glass Menu",
		description:
			"A dropdown menu with a liquid-glass surface that stays fully keyboard and screen-reader accessible. The round trigger flows into the panel as one blob of glass, the items sharpen from a blur, and a small glass lens slides to the highlighted item.",
		dependencies: [
			"@base-ui/react",
			"@rexa-developer/tiks",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/liquid-glass-menu/liquid-glass-menu.tsx",
				type: "registry:component",
				target: "@components/liquid-glass-menu.tsx",
			},
		],
		categories: ["menus"],
		meta: {
			createdAt: "2026-11-12",
			image: "https://cdn.tentui.com/images/components/liquid-glass-menu?v=2",
			video: "https://cdn.tentui.com/videos/components/liquid-glass-menu?v=2",
		},
		docs: "https://tentui.com/components/liquid-glass-menu",
	},
	{
		name: "ascii-decode-text",
		type: "registry:component",
		title: "ASCII Decode Text",
		description:
			"A headline that first appears as ASCII art of its own letter shapes, then a decode front sweeps across and condenses the art into real, crisp, selectable type. After decoding, a pointer lens re-encodes the text under it and heals behind.",
		dependencies: ["@rexa-developer/tiks", "web-haptics"],
		files: [
			{
				path: "components/ascii-decode-text/ascii-decode-text.tsx",
				type: "registry:component",
				target: "@components/ascii-decode-text.tsx",
			},
		],
		categories: ["typography"],
		meta: {
			createdAt: "2026-11-14",
			image: "https://cdn.tentui.com/images/components/ascii-decode-text?v=2",
			video: "https://cdn.tentui.com/videos/components/ascii-decode-text?v=2",
		},
		docs: "https://tentui.com/components/ascii-decode-text",
	},
	{
		name: "prompt-chip-input",
		type: "registry:component",
		title: "Prompt Chip Input",
		description:
			"An AI prompt field where the @mention, ~model, or /command you type is wrapped in a live capsule that solidifies into a chip on commit and melts back into editable text on Backspace.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/prompt-chip-input/prompt-chip-input.tsx",
				type: "registry:component",
				target: "@components/prompt-chip-input.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-11-13",
			image: "https://cdn.tentui.com/images/components/prompt-chip-input?v=2",
			video: "https://cdn.tentui.com/videos/components/prompt-chip-input?v=2",
		},
		docs: "https://tentui.com/components/prompt-chip-input",
	},
	{
		name: "morph-lightbox",
		type: "registry:component",
		title: "Morph Lightbox",
		description:
			"An image lightbox that grows out of the thumbnail you clicked. The square crop opens up to the photo's true aspect ratio over a page-coloured scrim, slides ride native scroll snapping, and pulling the photo down shrinks it back into the cell of the photo you are on.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/morph-lightbox/morph-lightbox.tsx",
				type: "registry:component",
				target: "@components/morph-lightbox.tsx",
			},
		],
		categories: ["overlays"],
		meta: {
			createdAt: "2026-11-12",
			image: "https://cdn.tentui.com/images/components/morph-lightbox?v=1",
			video: "https://cdn.tentui.com/videos/components/morph-lightbox?v=1",
		},
		docs: "https://tentui.com/components/morph-lightbox",
	},
	{
		name: "ink-filter-bar",
		type: "registry:component",
		title: "Ink Filter Bar",
		description:
			"Filter chips beside a solid results pill. Pick a chip and ink buds out of the pill, pulls a liquid neck across the gap, and floods the chip until it docks into one capsule while the count rolls to the new number.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/ink-filter-bar/ink-filter-bar.tsx",
				type: "registry:component",
				target: "@components/ink-filter-bar.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-11-12",
			image: "https://cdn.tentui.com/images/components/ink-filter-bar?v=1",
			video: "https://cdn.tentui.com/videos/components/ink-filter-bar?v=1",
		},
		docs: "https://tentui.com/components/ink-filter-bar",
	},
	{
		name: "ripple-reveal",
		type: "registry:component",
		title: "Ripple Reveal",
		description:
			"Hide or show a sensitive value with a ripple that starts exactly where you tap. A damped sine swell travels out across the surface and flips the content between its shown and hidden faces as the front passes, with a soft tap and a light haptic.",
		dependencies: ["@rexa-developer/tiks", "web-haptics"],
		files: [
			{
				path: "components/ripple-reveal/ripple-reveal.tsx",
				type: "registry:component",
				target: "@components/ripple-reveal.tsx",
			},
		],
		categories: [],
		meta: {
			createdAt: "2026-11-11",
			image: "https://cdn.tentui.com/images/components/ripple-reveal?v=1",
			video: "https://cdn.tentui.com/videos/components/ripple-reveal?v=1",
		},
		docs: "https://tentui.com/components/ripple-reveal",
	},
	{
		name: "glass-toggle",
		type: "registry:component",
		title: "Glass Toggle",
		description:
			"An on/off switch with a thumb of thick frosted glass. Flip it and the thumb springs across, a pixel moon scatters and reassembles as a pixel sun, and a rim light runs round the glass from cool lilac to warm amber.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/glass-toggle/glass-toggle.tsx",
				type: "registry:component",
				target: "@components/glass-toggle.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-11-11",
			image: "https://cdn.tentui.com/images/components/glass-toggle?v=1",
			video: "https://cdn.tentui.com/videos/components/glass-toggle?v=1",
		},
		docs: "https://tentui.com/components/glass-toggle",
	},
	{
		name: "bubble-wrap",
		type: "registry:component",
		title: "Bubble Wrap",
		description:
			"A sheet of plastic air cells to press or sweep across. Each bubble squashes, pops with a short falling sound and a light haptic tick, and stays flat until the cleared sheet re-inflates in a ripple.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/bubble-wrap/bubble-wrap.tsx",
				type: "registry:component",
				target: "@components/bubble-wrap.tsx",
			},
		],
		categories: [],
		meta: {
			createdAt: "2026-11-05",
			image: "https://cdn.tentui.com/images/components/bubble-wrap",
			video: "https://cdn.tentui.com/videos/components/bubble-wrap",
		},
		docs: "https://tentui.com/components/bubble-wrap",
	},
	{
		name: "scratch-card",
		type: "registry:component",
		title: "Scratch Card",
		description:
			"A foil scratch-off card. Rub the foil away with a finger or cursor to reveal what is underneath, with a scratch texture that follows your speed, foil flakes, and a soft chime when the rest lifts off.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/scratch-card/scratch-card.tsx",
				type: "registry:component",
				target: "@components/scratch-card.tsx",
			},
		],
		categories: [],
		meta: {
			createdAt: "2026-11-04",
			image: "https://cdn.tentui.com/images/components/scratch-card",
			video: "https://cdn.tentui.com/videos/components/scratch-card",
		},
		docs: "https://tentui.com/components/scratch-card",
	},
	{
		name: "pull-cord",
		type: "registry:component",
		title: "Pull Cord",
		description:
			"A ball-chain pull switch for a light. Drag the handle down and the chain feeds out bead by bead with a tick each, then flips with a click on release and swings back to rest.",
		dependencies: ["@rexa-developer/tiks", "web-haptics"],
		files: [
			{
				path: "components/pull-cord/pull-cord.tsx",
				type: "registry:component",
				target: "@components/pull-cord.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-11-03",
			image: "https://cdn.tentui.com/images/components/pull-cord",
			video: "https://cdn.tentui.com/videos/components/pull-cord",
		},
		docs: "https://tentui.com/components/pull-cord",
	},
	{
		name: "elastic-slider",
		type: "registry:component",
		title: "Elastic Slider",
		description:
			"A slider that thickens under your finger and stretches like rubber past either end, with a soft tick at every detent and a dull thunk at the limits.",
		dependencies: [
			"@number-flow/react",
			"@rexa-developer/tiks",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/elastic-slider/elastic-slider.tsx",
				type: "registry:component",
				target: "@components/elastic-slider.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-11-02",
			image: "https://cdn.tentui.com/images/components/elastic-slider",
			video: "https://cdn.tentui.com/videos/components/elastic-slider",
		},
		docs: "https://tentui.com/components/elastic-slider",
	},
	{
		name: "time-ring",
		type: "registry:component",
		title: "Time Ring",
		description:
			"A 24-hour dial for picking a time range, like a bedtime and wake-up schedule, with rolling digits, a tick per step, a deeper click per hour, and a thunk at the limits.",
		dependencies: [
			"@number-flow/react",
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/time-ring/time-ring.tsx",
				type: "registry:component",
				target: "@components/time-ring.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-11-01",
			image: "https://cdn.tentui.com/images/components/time-ring?v=2",
			video: "https://cdn.tentui.com/videos/components/time-ring?v=2",
		},
		docs: "https://tentui.com/components/time-ring",
	},
	{
		name: "wheel-picker",
		type: "registry:component",
		title: "Wheel Picker",
		description:
			"An iOS-style scroll wheel that coasts with inertia and settles on a row, with a detent tick and a haptic tap for every row that passes the centre.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/wheel-picker/wheel-picker.tsx",
				type: "registry:component",
				target: "@components/wheel-picker.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-10-31",
			image: "https://cdn.tentui.com/images/components/wheel-picker",
			video: "https://cdn.tentui.com/videos/components/wheel-picker",
		},
		docs: "https://tentui.com/components/wheel-picker",
	},
	{
		name: "dynamic-island",
		type: "registry:component",
		title: "Dynamic Island",
		description:
			"An iPhone-style pill that morphs between an idle pill, a compact live activity, and an expanded card, with a liquid spring, a sound and a haptic per morph, and swipe up to dismiss.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/dynamic-island/dynamic-island.tsx",
				type: "registry:component",
				target: "@components/dynamic-island.tsx",
			},
		],
		categories: ["overlays"],
		meta: {
			createdAt: "2026-11-01",
			image: "https://cdn.tentui.com/images/components/dynamic-island",
			video: "https://cdn.tentui.com/videos/components/dynamic-island",
		},
		docs: "https://tentui.com/components/dynamic-island",
	},
	{
		name: "rotary-knob",
		type: "registry:component",
		title: "Rotary Knob",
		description:
			"A hardware-style dial you turn by dragging, scrolling, or with the keyboard, with a tick and a haptic notch on every detent and a thunk at the end stops.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/rotary-knob/rotary-knob.tsx",
				type: "registry:component",
				target: "@components/rotary-knob.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-10-28",
			image: "https://cdn.tentui.com/images/components/rotary-knob?v=2",
			video: "https://cdn.tentui.com/videos/components/rotary-knob?v=2",
		},
		docs: "https://tentui.com/components/rotary-knob",
	},
	{
		name: "otp-field",
		type: "registry:component",
		title: "OTP Field",
		description:
			"A one-time code input with a slot per digit, a tick per keystroke, a cascade on paste, and a shake when the code is wrong.",
		dependencies: [
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/otp-field/otp-field.tsx",
				type: "registry:component",
				target: "@components/otp-field.tsx",
			},
		],
		cssVars: {
			theme: {
				"color-success": "var(--success)",
			},
			light: {
				success: "oklch(0.723 0.219 149.579)",
			},
			dark: {
				success: "oklch(0.723 0.219 149.579)",
			},
		},
		categories: ["inputs"],
		meta: {
			createdAt: "2026-10-26",
			image: "https://cdn.tentui.com/images/components/otp-field?v=2",
			video: "https://cdn.tentui.com/videos/components/otp-field?v=2",
		},
		docs: "https://tentui.com/components/otp-field",
	},
	{
		name: "star-rating",
		type: "registry:component",
		title: "Star Rating",
		description:
			"A 1–5 star input you tap, sweep across, or arrow through, with a tick per star, half stars, and a pop when a pick lands.",
		dependencies: [
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/star-rating/star-rating.tsx",
				type: "registry:component",
				target: "@components/star-rating.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-10-25",
			image: "https://cdn.tentui.com/images/components/star-rating",
			video: "https://cdn.tentui.com/videos/components/star-rating",
		},
		docs: "https://tentui.com/components/star-rating",
	},
	{
		name: "number-stepper",
		type: "registry:component",
		title: "Number Stepper",
		description:
			"A quantity field whose digits roll the way you count, with a click per step, hold-to-accelerate, and a soft wall at the limits.",
		dependencies: [
			"@number-flow/react",
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/number-stepper/number-stepper.tsx",
				type: "registry:component",
				target: "@components/number-stepper.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-10-24",
			image: "https://cdn.tentui.com/images/components/number-stepper",
			video: "https://cdn.tentui.com/videos/components/number-stepper",
		},
		docs: "https://tentui.com/components/number-stepper",
	},
	{
		name: "swipe-actions",
		type: "registry:component",
		title: "Swipe Actions",
		description:
			"iOS-style list rows you swipe to reveal actions, with threshold haptics, a full-swipe snap, and keyboard support.",
		dependencies: [
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/swipe-actions/swipe-actions.tsx",
				type: "registry:component",
				target: "@components/swipe-actions.tsx",
			},
		],
		categories: ["lists"],
		meta: {
			createdAt: "2026-10-24",
			image: "https://cdn.tentui.com/images/components/swipe-actions",
			video: "https://cdn.tentui.com/videos/components/swipe-actions",
		},
		docs: "https://tentui.com/components/swipe-actions",
	},
	{
		name: "snap-sheet",
		type: "registry:component",
		title: "Snap Sheet",
		description:
			"A bottom sheet you drag between snap points, with detent haptics, a rubber band, and flick to close.",
		dependencies: [
			"@base-ui/react",
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		files: [
			{
				path: "components/snap-sheet/snap-sheet.tsx",
				type: "registry:component",
				target: "@components/snap-sheet.tsx",
			},
		],
		categories: ["overlays"],
		meta: {
			createdAt: "2026-10-24",
			image: "https://cdn.tentui.com/images/components/snap-sheet",
			video: "https://cdn.tentui.com/videos/components/snap-sheet",
		},
		docs: "https://tentui.com/components/snap-sheet",
	},
	{
		name: "tick-ruler",
		type: "registry:component",
		title: "Tick Ruler",
		description:
			"A ruler-style number picker you drag or flick, with a click and a haptic tick on every step.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		files: [
			{
				path: "components/tick-ruler/tick-ruler.tsx",
				type: "registry:component",
				target: "@components/tick-ruler.tsx",
			},
		],
		categories: ["inputs"],
		meta: {
			createdAt: "2026-10-23",
			image: "https://cdn.tentui.com/images/components/tick-ruler",
			video: "https://cdn.tentui.com/videos/components/tick-ruler",
		},
		docs: "https://tentui.com/components/tick-ruler",
	},
	{
		name: "hold-to-confirm",
		type: "registry:component",
		title: "Hold to Confirm",
		description:
			"Guard destructive actions behind a press-and-hold fill with rising sound, haptic ticks, and a checkmark.",
		dependencies: ["lucide-react", "motion", "web-haptics"],
		files: [
			{
				path: "components/hold-to-confirm/hold-to-confirm.tsx",
				type: "registry:component",
				target: "@components/hold-to-confirm.tsx",
			},
			{
				path: "src/hooks/use-hold-to-confirm.ts",
				type: "registry:hook",
				target: "@hooks/use-hold-to-confirm.ts",
			},
		],
		categories: ["buttons"],
		meta: {
			createdAt: "2026-10-22",
			image: "https://cdn.tentui.com/images/components/hold-to-confirm",
			video: "https://cdn.tentui.com/videos/components/hold-to-confirm",
		},
		docs: "https://tentui.com/components/hold-to-confirm",
	},
	{
		name: "interactive-sprite",
		type: "registry:component",
		title: "Interactive Sprite",
		description:
			"Turn a directional sprite sheet into a character that follows the pointer and returns to rest.",
		files: [
			{
				path: "components/interactive-sprite/interactive-sprite.tsx",
				type: "registry:component",
				target: "@components/interactive-sprite.tsx",
			},
		],
		categories: [],
		meta: {
			createdAt: "2026-08-06",
			image: "https://cdn.tentui.com/images/components/interactive-sprite",
			video: "https://cdn.tentui.com/videos/components/interactive-sprite",
		},
		docs: "https://tentui.com/components/interactive-sprite",
	},
	{
		name: "tile-field",
		type: "registry:component",
		title: "Tile Field",
		description:
			"Render a theme-aware wordmark with moving tiles, a color wave, and pointer glow.",
		files: [
			{
				path: "components/tile-field/tile-field.tsx",
				type: "registry:component",
				target: "@components/tile-field.tsx",
			},
		],
		categories: ["typography"],
		meta: {
			createdAt: "2026-07-30",
			image: "https://cdn.tentui.com/images/components/tile-field",
			video: "https://cdn.tentui.com/videos/components/tile-field",
		},
		docs: "https://tentui.com/components/tile-field",
	},
	{
		name: "search-command",
		type: "registry:component",
		title: "Search Command",
		description:
			"Search pages and run actions from a polished, keyboard-first command menu.",
		dependencies: ["lucide-react", "react-hotkeys-hook"],
		registryDependencies: ["button", "command", "kbd"],
		files: [
			{
				path: "components/search-command/search-command.tsx",
				type: "registry:component",
				target: "@components/search-command.tsx",
			},
		],
		categories: ["menus"],
		meta: {
			createdAt: "2026-07-30",
			image: "https://cdn.tentui.com/images/components/search-command",
			video: "https://cdn.tentui.com/videos/components/search-command",
		},
		docs: "https://tentui.com/components/search-command",
	},
	{
		name: "tailwindcss-buttons",
		type: "registry:component",
		title: "Tailwind CSS Buttons",
		description:
			"Browse and copy a responsive gallery of polished Tailwind CSS button styles.",
		dependencies: ["react-element-to-jsx-string", "react-is"],
		registryDependencies: ["https://tentui.com/r/copy-button.json"],
		files: [
			{
				path: "components/tailwindcss-buttons/tailwindcss-buttons.tsx",
				type: "registry:component",
				target: "@components/tailwindcss-buttons.tsx",
			},
		],
		categories: ["buttons"],
		meta: {
			createdAt: "2026-07-26",
			image: "https://cdn.tentui.com/images/components/tailwindcss-buttons",
			video: "https://cdn.tentui.com/videos/components/tailwindcss-buttons",
		},
		docs: "https://tentui.com/components/tailwindcss-buttons",
	},
	{
		name: "component-sidebar",
		type: "registry:component",
		title: "Component Sidebar",
		description:
			"Navigate dense component libraries with tactile, proximity-reactive guide lines.",
		dependencies: ["@rexa-developer/tiks", "motion", "web-haptics"],
		registryDependencies: ["badge", "button", "kbd", "tooltip"],
		files: [
			{
				path: "components/component-sidebar/component-sidebar.tsx",
				type: "registry:component",
				target: "@components/component-sidebar.tsx",
			},
			{
				path: "src/hooks/soundcn/use-metal-click-sound.ts",
				type: "registry:hook",
				target: "@hooks/soundcn/use-metal-click-sound.ts",
			},
			{
				path: "src/hooks/soundcn/use-sound.ts",
				type: "registry:hook",
				target: "@hooks/soundcn/use-sound.ts",
			},
			{
				path: "src/lib/soundcn/metal-click.ts",
				type: "registry:lib",
				target: "@lib/soundcn/metal-click.ts",
			},
			{
				path: "src/lib/soundcn/sound-engine.ts",
				type: "registry:lib",
				target: "@lib/soundcn/sound-engine.ts",
			},
			{
				path: "src/lib/soundcn/sound-types.ts",
				type: "registry:lib",
				target: "@lib/soundcn/sound-types.ts",
			},
		],
		categories: ["navigation"],
		meta: {
			createdAt: "2026-07-26",
			updatedAt: "2026-08-19",
			image: "https://cdn.tentui.com/images/components/component-sidebar",
			video: "https://cdn.tentui.com/videos/components/component-sidebar",
		},
		docs: "https://tentui.com/components/component-sidebar",
	},
	{
		name: "peeping-button",
		type: "registry:component",
		title: "Peeping Button",
		description:
			"Add a shy, cursor-tracking surprise behind a familiar button face.",
		dependencies: ["motion"],
		files: [
			{
				path: "components/peeping-button/peeping-button.tsx",
				type: "registry:component",
				target: "@components/peeping-button.tsx",
			},
		],
		categories: ["buttons"],
		meta: {
			createdAt: "2026-07-22",
			image: "https://cdn.tentui.com/images/components/peeping-button",
			video: "https://cdn.tentui.com/videos/components/peeping-button",
		},
		docs: "https://tentui.com/components/peeping-button",
	},
	{
		name: "brand-context-menu",
		type: "registry:component",
		title: "Brand Context Menu",
		description:
			"Share copy-ready and downloadable brand assets from a contextual menu.",
		dependencies: ["lucide-react"],
		registryDependencies: [
			"context-menu",
			"https://tentui.com/r/copy-button.json",
		],
		files: [
			{
				path: "components/brand-context-menu/brand-context-menu.tsx",
				type: "registry:component",
				target: "@components/brand-context-menu.tsx",
			},
		],
		categories: ["menus"],
		meta: {
			createdAt: "2026-07-21",
			image: "https://cdn.tentui.com/images/components/brand-context-menu",
			video: "https://cdn.tentui.com/videos/components/brand-context-menu",
		},
		docs: "https://tentui.com/components/brand-context-menu",
	},
	{
		name: "animated-tabs",
		type: "registry:component",
		title: "Animated Tabs",
		description:
			"Switch segmented options with a fluid shared-layout indicator.",
		dependencies: ["motion"],
		files: [
			{
				path: "components/animated-tabs/animated-tabs.tsx",
				type: "registry:component",
				target: "@components/animated-tabs.tsx",
			},
		],
		categories: ["navigation"],
		meta: {
			createdAt: "2026-07-21",
			image: "https://cdn.tentui.com/images/components/animated-tabs",
			video: "https://cdn.tentui.com/videos/components/animated-tabs",
		},
		docs: "https://tentui.com/components/animated-tabs",
	},
	{
		name: "theme-toggle",
		type: "registry:component",
		title: "Theme Toggle",
		description:
			"Switch between light and dark themes with animated, sound, and haptic feedback.",
		dependencies: ["lucide-react", "motion", "next-themes", "web-haptics"],
		registryDependencies: ["button"],
		files: [
			{
				path: "components/theme-toggle/theme-toggle.tsx",
				type: "registry:component",
				target: "@components/theme-toggle.tsx",
			},
			{
				path: "components/icon-swap/icon-swap.tsx",
				type: "registry:component",
				target: "@components/icon-swap/icon-swap.tsx",
			},
			{
				path: "src/hooks/use-theme-toggle.ts",
				type: "registry:hook",
				target: "@hooks/use-theme-toggle.ts",
			},
			{
				path: "src/hooks/soundcn/use-metal-click-sound.ts",
				type: "registry:hook",
				target: "@hooks/soundcn/use-metal-click-sound.ts",
			},
			{
				path: "src/hooks/soundcn/use-sound.ts",
				type: "registry:hook",
				target: "@hooks/soundcn/use-sound.ts",
			},
			{
				path: "src/lib/soundcn/metal-click.ts",
				type: "registry:lib",
				target: "@lib/soundcn/metal-click.ts",
			},
			{
				path: "src/lib/soundcn/sound-engine.ts",
				type: "registry:lib",
				target: "@lib/soundcn/sound-engine.ts",
			},
			{
				path: "src/lib/soundcn/sound-types.ts",
				type: "registry:lib",
				target: "@lib/soundcn/sound-types.ts",
			},
		],
		categories: ["buttons"],
		meta: {
			createdAt: "2026-08-19",
			image: "https://cdn.tentui.com/images/components/theme-toggle",
			video: "https://cdn.tentui.com/videos/components/theme-toggle",
		},
		docs: "https://tentui.com/components/theme-toggle",
	},
	{
		name: "copy-button",
		type: "registry:component",
		title: "Copy Button",
		description:
			"Copy text to the clipboard with visual, sound, and haptic feedback.",
		dependencies: [
			"@rexa-developer/tiks",
			"lucide-react",
			"motion",
			"web-haptics",
		],
		registryDependencies: ["button"],
		files: [
			{
				path: "components/copy-button/copy-button.tsx",
				type: "registry:component",
				target: "@components/copy-button.tsx",
			},
			{
				path: "components/icon-swap/icon-swap.tsx",
				type: "registry:component",
				target: "@components/icon-swap/icon-swap.tsx",
			},
			{
				path: "src/hooks/use-copy-to-clipboard.ts",
				type: "registry:hook",
				target: "@hooks/use-copy-to-clipboard.ts",
			},
		],
		categories: ["buttons"],
		meta: {
			createdAt: "2026-07-20",
			updatedAt: "2026-08-19",
			image: "https://cdn.tentui.com/images/components/copy-button",
			video: "https://cdn.tentui.com/videos/components/copy-button",
		},
		docs: "https://tentui.com/components/copy-button",
	},
	{
		name: "email-dock",
		type: "registry:component",
		title: "Email Dock",
		description:
			"Highlight and link parts of an email address with dock actions.",
		dependencies: ["lucide-react"],
		files: [
			{
				path: "components/email-dock/email-dock.tsx",
				type: "registry:component",
				target: "@components/email-dock.tsx",
			},
		],
		categories: [],
		meta: {
			createdAt: "2026-07-20",
			image: "https://cdn.tentui.com/images/components/email-dock",
			video: "https://cdn.tentui.com/videos/components/email-dock",
		},
		docs: "https://tentui.com/components/email-dock",
	},
	{
		name: "stateful-button",
		type: "registry:component",
		title: "Stateful Button",
		description:
			"Communicate async loading, success, and error states without leaving the button.",
		dependencies: ["lucide-react", "motion"],
		files: [
			{
				path: "components/stateful-button/stateful-button.tsx",
				type: "registry:component",
				target: "@components/stateful-button.tsx",
			},
		],
		categories: ["buttons"],
		meta: {
			createdAt: "2026-07-19",
			image: "https://cdn.tentui.com/images/components/stateful-button",
			video: "https://cdn.tentui.com/videos/components/stateful-button",
		},
		docs: "https://tentui.com/components/stateful-button",
	},
	{
		name: "animated-arrow",
		type: "registry:component",
		title: "Animated Arrow",
		description:
			"Slide an arrow across its container when its parent is hovered.",
		dependencies: ["lucide-react"],
		files: [
			{
				path: "components/animated-arrow/animated-arrow.tsx",
				type: "registry:component",
				target: "@components/animated-arrow.tsx",
			},
		],
		categories: [],
		meta: {
			createdAt: "2026-07-19",
			image: "https://cdn.tentui.com/images/components/animated-arrow",
			video: "https://cdn.tentui.com/videos/components/animated-arrow",
		},
		docs: "https://tentui.com/components/animated-arrow",
	},
	{
		name: "scribbled-text",
		type: "registry:component",
		title: "Scribbled Text",
		description: "Mark inline text with colorful hand-drawn annotations.",
		dependencies: ["motion"],
		files: [
			{
				path: "components/scribbled-text/scribbled-text.tsx",
				type: "registry:component",
				target: "@components/scribbled-text.tsx",
			},
		],
		categories: ["typography"],
		meta: {
			createdAt: "2026-07-20",
			image: "https://cdn.tentui.com/images/components/scribbled-text",
			video: "https://cdn.tentui.com/videos/components/scribbled-text",
		},
		docs: "https://tentui.com/components/scribbled-text",
	},
];
