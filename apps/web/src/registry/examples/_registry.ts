import type { Registry } from "shadcn/schema";

import { getRegistryItemUrl } from "@/utils/registry";

export const examples: Registry["items"] = [
	{
		name: "card-flip-form-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("card-flip-form")],
		files: [
			{
				path: "examples/card-flip-form-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[40rem] place-items-center content-center px-4",
		},
	},
	{
		name: "card-flip-form-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("card-flip-form")],
		files: [
			{
				path: "examples/card-flip-form-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[40rem] place-items-center content-center px-4",
		},
	},
	{
		name: "effort-picker-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("effort-picker")],
		files: [
			{
				path: "examples/effort-picker-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "effort-picker-demo",
		type: "registry:example",
		dependencies: ["motion"],
		registryDependencies: [getRegistryItemUrl("effort-picker")],
		files: [
			{
				path: "examples/effort-picker-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[32rem] place-items-center content-center px-4",
		},
	},
	{
		name: "slide-to-confirm-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("slide-to-confirm")],
		files: [
			{
				path: "examples/slide-to-confirm-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "slide-to-confirm-demo",
		type: "registry:example",
		dependencies: ["lucide-react"],
		registryDependencies: [getRegistryItemUrl("slide-to-confirm")],
		files: [
			{
				path: "examples/slide-to-confirm-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[32rem] place-items-center content-center px-4",
		},
	},
	{
		name: "event-drag-grid-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("event-drag-grid")],
		files: [
			{
				path: "examples/event-drag-grid-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "event-drag-grid-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("event-drag-grid")],
		files: [
			{
				path: "examples/event-drag-grid-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[32rem] place-items-center content-center px-4",
		},
	},
	{
		name: "kanban-lift-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("kanban-lift")],
		files: [
			{
				path: "examples/kanban-lift-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "kanban-lift-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("kanban-lift")],
		files: [
			{
				path: "examples/kanban-lift-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[32rem] place-items-center content-center px-4",
		},
	},
	{
		name: "magnetic-dropzone-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("magnetic-dropzone")],
		files: [
			{
				path: "examples/magnetic-dropzone-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-80 place-items-center content-center px-4",
		},
	},
	{
		name: "magnetic-dropzone-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("magnetic-dropzone")],
		files: [
			{
				path: "examples/magnetic-dropzone-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[32rem] place-items-center content-center px-4",
		},
	},
	{
		name: "precision-scrub-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("precision-scrub")],
		files: [
			{
				path: "examples/precision-scrub-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "precision-scrub-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("precision-scrub")],
		files: [
			{
				path: "examples/precision-scrub-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[32rem] place-items-center content-center px-4",
		},
	},
	{
		name: "inline-convert-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("inline-convert")],
		files: [
			{
				path: "examples/inline-convert-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "inline-convert-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("inline-convert")],
		files: [
			{
				path: "examples/inline-convert-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[32rem] place-items-center content-center px-4",
		},
	},
	{
		name: "dust-delete-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("dust-delete")],
		files: [
			{
				path: "examples/dust-delete-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "dust-delete-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("dust-delete")],
		files: [
			{
				path: "examples/dust-delete-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[40rem] place-items-center content-center px-4",
		},
	},
	{
		name: "stream-text-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("stream-text")],
		files: [
			{
				path: "examples/stream-text-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "stream-text-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("stream-text")],
		files: [
			{
				path: "examples/stream-text-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[40rem] place-items-center content-center px-4",
		},
	},
	{
		name: "reorder-list-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("reorder-list")],
		files: [
			{
				path: "examples/reorder-list-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName:
				"min-h-[26rem] place-items-center content-center px-4 py-8",
		},
	},
	{
		name: "reorder-list-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("reorder-list")],
		files: [
			{
				path: "examples/reorder-list-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName:
				"min-h-[40rem] place-items-center content-center px-4 py-8",
		},
	},
	{
		name: "swipe-cards-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("swipe-cards")],
		files: [
			{
				path: "examples/swipe-cards-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName:
				// On a phone, "open in new tab" is the real thing: edge to edge.
				"max-sm:[&_[data-slot=phone-screen]]:h-dvh max-sm:[&_[data-slot=phone-screen]]:max-w-none max-sm:[&_[data-slot=phone-screen]]:rounded-none max-sm:[&>.fixed]:top-4 max-sm:[&>.fixed]:bottom-auto",
		},
	},
	{
		name: "swipe-cards-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("swipe-cards")],
		files: [
			{
				path: "examples/swipe-cards-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "grid place-items-center px-4 py-8",
		},
	},
	{
		name: "jiggle-mode-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("jiggle-mode")],
		files: [
			{
				path: "examples/jiggle-mode-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "jiggle-mode-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("jiggle-mode")],
		files: [
			{
				path: "examples/jiggle-mode-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[36rem] place-items-center content-center px-4",
		},
	},
	{
		name: "swatch-loupe-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("swatch-loupe")],
		files: [
			{
				path: "examples/swatch-loupe-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-80 place-items-center content-center px-4",
		},
	},
	{
		name: "swatch-loupe-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("swatch-loupe")],
		files: [
			{
				path: "examples/swatch-loupe-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[30rem] place-items-center content-center px-4",
		},
	},
	{
		name: "tag-merge-input-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("tag-merge-input")],
		files: [
			{
				path: "examples/tag-merge-input-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-80 place-items-center content-center px-4",
		},
	},
	{
		name: "tag-merge-input-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("tag-merge-input")],
		files: [
			{
				path: "examples/tag-merge-input-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[30rem] place-items-center content-center px-4",
		},
	},
	{
		name: "natural-date-field-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("natural-date-field")],
		files: [
			{
				path: "examples/natural-date-field-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "natural-date-field-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("natural-date-field")],
		files: [
			{
				path: "examples/natural-date-field-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[30rem] place-items-center content-center px-4",
		},
	},
	{
		name: "voice-wave-input-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("voice-wave-input")],
		files: [
			{
				path: "examples/voice-wave-input-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "voice-wave-input-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("voice-wave-input")],
		files: [
			{
				path: "examples/voice-wave-input-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[26rem] place-items-center content-center px-4",
		},
	},
	{
		name: "reaction-bar-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("reaction-bar")],
		files: [
			{
				path: "examples/reaction-bar-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-80 place-items-center content-center px-4",
		},
	},
	{
		name: "reaction-bar-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("reaction-bar")],
		files: [
			{
				path: "examples/reaction-bar-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[30rem] place-items-center content-center px-4",
		},
	},
	{
		name: "signature-stroke-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("signature-stroke")],
		files: [
			{
				path: "examples/signature-stroke-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-80 place-items-center content-center px-4",
		},
	},
	{
		name: "signature-stroke-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("signature-stroke")],
		files: [
			{
				path: "examples/signature-stroke-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[34rem] place-items-center content-center px-4",
		},
	},
	{
		name: "presence-pills-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("presence-pills")],
		files: [
			{
				path: "examples/presence-pills-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "presence-pills-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("presence-pills")],
		files: [
			{
				path: "examples/presence-pills-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[28rem] place-items-center content-center px-4",
		},
	},
	{
		name: "inbox-popover-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("inbox-popover")],
		files: [
			{
				path: "examples/inbox-popover-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName:
				"min-h-[27rem] content-start justify-items-center px-4 pt-10",
		},
	},
	{
		name: "inbox-popover-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("inbox-popover")],
		files: [
			{
				path: "examples/inbox-popover-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName:
				"min-h-[40rem] content-start justify-items-center px-4 pt-8",
		},
	},
	{
		name: "pan-zoom-image-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("pan-zoom-image")],
		files: [
			{
				path: "examples/pan-zoom-image-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-80 place-items-center content-center px-4",
		},
	},
	{
		name: "pan-zoom-image-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("pan-zoom-image")],
		files: [
			{
				path: "examples/pan-zoom-image-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[42rem] place-items-center content-center px-4",
		},
	},
	{
		name: "like-burst-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("like-burst")],
		files: [
			{
				path: "examples/like-burst-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "like-burst-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("like-burst")],
		files: [
			{
				path: "examples/like-burst-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[30rem] place-items-center content-center px-4",
		},
	},
	{
		name: "waveform-player-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("waveform-player")],
		files: [
			{
				path: "examples/waveform-player-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "waveform-player-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("waveform-player")],
		files: [
			{
				path: "examples/waveform-player-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "coach-tour-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("coach-tour")],
		files: [
			{
				path: "examples/coach-tour-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "coach-tour-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("coach-tour")],
		files: [
			{
				path: "examples/coach-tour-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[42rem] place-items-center content-center px-4",
		},
	},
	{
		name: "mention-field-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("mention-field")],
		files: [
			{
				path: "examples/mention-field-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-start px-4 pt-12",
		},
	},
	{
		name: "mention-field-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("mention-field")],
		files: [
			{
				path: "examples/mention-field-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[36rem] place-items-center content-center px-4",
		},
	},
	{
		name: "morphing-words-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("morphing-words")],
		files: [
			{
				path: "examples/morphing-words-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "morphing-words-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("morphing-words")],
		files: [
			{
				path: "examples/morphing-words-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[34rem] place-items-center content-center px-4",
		},
	},
	{
		name: "letter-index-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("letter-index")],
		files: [
			{
				path: "examples/letter-index-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-80 place-items-center content-center px-4",
		},
	},
	{
		name: "letter-index-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("letter-index")],
		files: [
			{
				path: "examples/letter-index-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[34rem] place-items-center content-center px-4",
		},
	},
	{
		name: "avatar-stack-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("avatar-stack")],
		files: [
			{
				path: "examples/avatar-stack-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "avatar-stack-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("avatar-stack")],
		files: [
			{
				path: "examples/avatar-stack-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[30rem] place-items-center content-center px-4",
		},
	},
	{
		name: "money-field-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("money-field")],
		files: [
			{
				path: "examples/money-field-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "money-field-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("money-field")],
		files: [
			{
				path: "examples/money-field-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[34rem] place-items-center content-center px-4",
		},
	},
	{
		name: "story-reels-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("story-reels")],
		files: [
			{
				path: "examples/story-reels-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[28rem] place-items-center content-center px-4",
		},
	},
	{
		name: "story-reels-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("story-reels")],
		files: [
			{
				path: "examples/story-reels-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName:
				"min-h-[40rem] place-items-center content-center px-4 py-8",
		},
	},
	{
		name: "step-progress-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("step-progress")],
		files: [
			{
				path: "examples/step-progress-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "step-progress-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("step-progress")],
		files: [
			{
				path: "examples/step-progress-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[34rem] place-items-center content-center px-4",
		},
	},
	{
		name: "kinetic-heading-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("kinetic-heading")],
		files: [
			{
				path: "examples/kinetic-heading-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "kinetic-heading-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("kinetic-heading")],
		files: [
			{
				path: "examples/kinetic-heading-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[34rem] place-items-center content-center px-4",
		},
	},
	{
		name: "sparkline-stat-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("sparkline-stat")],
		files: [
			{
				path: "examples/sparkline-stat-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[22rem] place-items-center content-center px-4",
		},
	},
	{
		name: "sparkline-stat-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("sparkline-stat")],
		files: [
			{
				path: "examples/sparkline-stat-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "date-scrub-field-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("date-scrub-field")],
		files: [
			{
				path: "examples/date-scrub-field-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4 pt-12",
		},
	},
	{
		name: "date-scrub-field-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("date-scrub-field")],
		files: [
			{
				path: "examples/date-scrub-field-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[34rem] place-items-center content-center px-4",
		},
	},
	{
		name: "typing-indicator-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("typing-indicator")],
		files: [
			{
				path: "examples/typing-indicator-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "typing-indicator-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("typing-indicator")],
		files: [
			{
				path: "examples/typing-indicator-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[30rem] place-items-center content-center px-4",
		},
	},
	{
		name: "contribution-heat-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("contribution-heat")],
		files: [
			{
				path: "examples/contribution-heat-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "contribution-heat-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("contribution-heat")],
		files: [
			{
				path: "examples/contribution-heat-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[30rem] place-items-center content-center px-4",
		},
	},
	{
		name: "hover-peek-card-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("hover-peek-card")],
		files: [
			{
				path: "examples/hover-peek-card-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName:
				"min-h-[22rem] place-items-center content-end px-4 pb-10",
		},
	},
	{
		name: "hover-peek-card-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("hover-peek-card")],
		files: [
			{
				path: "examples/hover-peek-card-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[30rem] place-items-center content-center px-4",
		},
	},
	{
		name: "range-span-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("range-span")],
		files: [
			{
				path: "examples/range-span-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "range-span-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("range-span")],
		files: [
			{
				path: "examples/range-span-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "chart-brush-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("chart-brush")],
		files: [
			{
				path: "examples/chart-brush-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "chart-brush-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("chart-brush")],
		files: [
			{
				path: "examples/chart-brush-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			demoClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "text-scramble-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("text-scramble")],
		files: [
			{
				path: "examples/text-scramble-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "text-scramble-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("text-scramble")],
		files: [
			{
				path: "examples/text-scramble-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[34rem] place-items-center content-center px-4",
		},
	},
	{
		name: "pagination-rail-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("pagination-rail")],
		files: [
			{
				path: "examples/pagination-rail-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "pagination-rail-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("pagination-rail")],
		files: [
			{
				path: "examples/pagination-rail-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[34rem] place-items-center content-center px-4",
		},
	},
	{
		name: "variable-font-hover-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("variable-font-hover")],
		files: [
			{
				path: "examples/variable-font-hover-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "variable-font-hover-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("variable-font-hover")],
		files: [
			{
				path: "examples/variable-font-hover-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[34rem] place-items-center content-center px-4",
		},
	},
	{
		name: "before-after-compare-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("before-after-compare")],
		files: [
			{
				path: "examples/before-after-compare-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "before-after-compare-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("before-after-compare")],
		files: [
			{
				path: "examples/before-after-compare-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "morph-dialog-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("morph-dialog")],
		files: [
			{
				path: "examples/morph-dialog-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "morph-dialog-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("morph-dialog")],
		files: [
			{
				path: "examples/morph-dialog-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			demoClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "scroll-accordion-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scroll-accordion")],
		files: [
			{
				path: "examples/scroll-accordion-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "scroll-accordion-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scroll-accordion")],
		files: [
			{
				path: "examples/scroll-accordion-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			demoClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "agent-thinking-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("agent-thinking")],
		files: [
			{
				path: "examples/agent-thinking-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "agent-thinking-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("agent-thinking")],
		files: [
			{
				path: "examples/agent-thinking-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[36rem] place-items-center content-start px-4",
		},
	},
	{
		name: "agent-thinking-shimmer-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("agent-thinking")],
		files: [
			{
				path: "examples/agent-thinking-shimmer-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "agent-thinking-orb-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("agent-thinking")],
		files: [
			{
				path: "examples/agent-thinking-orb-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "agent-thinking-timeline-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("agent-thinking")],
		files: [
			{
				path: "examples/agent-thinking-timeline-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "agent-thinking-card-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("agent-thinking")],
		files: [
			{
				path: "examples/agent-thinking-card-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "liquid-glass-carousel-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("liquid-glass-carousel")],
		files: [
			{
				path: "examples/liquid-glass-carousel-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[30rem] place-items-center content-center px-4",
		},
	},
	{
		name: "liquid-glass-carousel-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("liquid-glass-carousel")],
		files: [
			{
				path: "examples/liquid-glass-carousel-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "place-items-center content-center px-4",
		},
	},
	{
		name: "fluid-tooltip-preview",
		type: "registry:example",
		dependencies: ["lucide-react"],
		registryDependencies: [getRegistryItemUrl("fluid-tooltip")],
		files: [
			{
				path: "examples/fluid-tooltip-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-56 place-items-center content-center px-4",
		},
	},
	{
		name: "fluid-tooltip-demo",
		type: "registry:example",
		dependencies: ["lucide-react"],
		registryDependencies: [getRegistryItemUrl("fluid-tooltip")],
		files: [
			{
				path: "examples/fluid-tooltip-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			demoClassName: "min-h-80 place-items-center content-center px-4",
		},
	},
	{
		name: "liquid-glass-menu-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("liquid-glass-menu")],
		files: [
			{
				path: "examples/liquid-glass-menu-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center px-4",
		},
	},
	{
		name: "liquid-glass-menu-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("liquid-glass-menu")],
		files: [
			{
				path: "examples/liquid-glass-menu-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[40rem] place-items-center content-center px-4",
		},
	},
	{
		name: "ascii-decode-text-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("ascii-decode-text")],
		files: [
			{
				path: "examples/ascii-decode-text-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "prompt-chip-input-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("prompt-chip-input")],
		files: [
			{
				path: "examples/prompt-chip-input-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "morph-lightbox-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("morph-lightbox")],
		files: [
			{
				path: "examples/morph-lightbox-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-80 place-items-center content-center px-4",
		},
	},
	{
		name: "ink-filter-bar-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("ink-filter-bar")],
		files: [
			{
				path: "examples/ink-filter-bar-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-56 place-items-center content-center px-4",
		},
	},
	{
		name: "ripple-reveal-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("ripple-reveal")],
		files: [
			{
				path: "examples/ripple-reveal-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "glass-toggle-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("glass-toggle")],
		files: [
			{
				path: "examples/glass-toggle-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-56 place-items-center content-center",
		},
	},
	{
		name: "bubble-wrap-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("bubble-wrap")],
		files: [
			{
				path: "examples/bubble-wrap-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "scratch-card-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scratch-card")],
		files: [
			{
				path: "examples/scratch-card-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "pull-cord-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("pull-cord")],
		files: [
			{
				path: "examples/pull-cord-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-80 place-items-center content-center",
		},
	},
	{
		name: "elastic-slider-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("elastic-slider")],
		files: [
			{
				path: "examples/elastic-slider-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "time-ring-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("time-ring")],
		files: [
			{
				path: "examples/time-ring-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "dynamic-island-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("dynamic-island")],
		files: [
			{
				path: "examples/dynamic-island-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "peeping-button-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("peeping-button")],
		files: [
			{
				path: "examples/peeping-button-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "tile-field-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("tile-field")],
		files: [
			{
				path: "examples/tile-field-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 w-full p-0",
		},
	},
	{
		name: "scribbled-text-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scribbled-text")],
		files: [
			{
				path: "examples/scribbled-text-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "tailwindcss-buttons-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("tailwindcss-buttons")],
		files: [
			{
				path: "examples/tailwindcss-buttons-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "component-sidebar-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("component-sidebar")],
		files: [
			{
				path: "examples/component-sidebar-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "brand-context-menu-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("brand-context-menu")],
		files: [
			{
				path: "examples/brand-context-menu-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "interactive-sprite-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("interactive-sprite")],
		files: [
			{
				path: "examples/interactive-sprite-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "wheel-picker-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("wheel-picker")],
		files: [
			{
				path: "examples/wheel-picker-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "rotary-knob-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("rotary-knob")],
		files: [
			{
				path: "examples/rotary-knob-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "otp-field-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("otp-field")],
		files: [
			{
				path: "examples/otp-field-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "star-rating-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("star-rating")],
		files: [
			{
				path: "examples/star-rating-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "search-command-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("search-command")],
		files: [
			{
				path: "examples/search-command-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "stateful-button-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("stateful-button")],
		files: [
			{
				path: "examples/stateful-button-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "number-stepper-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("number-stepper")],
		files: [
			{
				path: "examples/number-stepper-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "swipe-actions-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("swipe-actions")],
		files: [
			{
				path: "examples/swipe-actions-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "snap-sheet-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("snap-sheet")],
		files: [
			{
				path: "examples/snap-sheet-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "tick-ruler-preview",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("tick-ruler")],
		files: [
			{
				path: "examples/tick-ruler-preview.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "ascii-decode-text-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("ascii-decode-text")],
		files: [
			{
				path: "examples/ascii-decode-text-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[36rem] place-items-center content-center",
		},
	},
	{
		name: "morph-lightbox-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("morph-lightbox")],
		files: [
			{
				path: "examples/morph-lightbox-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			demoClassName: "min-h-[40rem] place-items-center content-center px-4",
		},
	},
	{
		name: "elastic-slider-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("elastic-slider")],
		files: [
			{
				path: "examples/elastic-slider-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "wheel-picker-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("wheel-picker")],
		files: [
			{
				path: "examples/wheel-picker-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "dynamic-island-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("dynamic-island")],
		files: [
			{
				path: "examples/dynamic-island-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "bubble-wrap-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("bubble-wrap")],
		files: [
			{
				path: "examples/bubble-wrap-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "scratch-card-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scratch-card")],
		files: [
			{
				path: "examples/scratch-card-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "prompt-chip-input-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("prompt-chip-input")],
		files: [
			{
				path: "examples/prompt-chip-input-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[36rem] place-items-center content-start px-4",
		},
	},
	{
		name: "ink-filter-bar-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("ink-filter-bar")],
		files: [
			{
				path: "examples/ink-filter-bar-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-80 place-items-center content-center px-4",
		},
	},
	{
		name: "ripple-reveal-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("ripple-reveal")],
		files: [
			{
				path: "examples/ripple-reveal-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center px-4",
		},
	},
	{
		name: "glass-toggle-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("glass-toggle")],
		files: [
			{
				path: "examples/glass-toggle-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-80 place-items-center content-center",
		},
	},
	{
		name: "pull-cord-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("pull-cord")],
		files: [
			{
				path: "examples/pull-cord-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-80 place-items-center content-center",
		},
	},
	{
		name: "time-ring-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("time-ring")],
		files: [
			{
				path: "examples/time-ring-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "rotary-knob-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("rotary-knob")],
		files: [
			{
				path: "examples/rotary-knob-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "otp-field-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("otp-field")],
		files: [
			{
				path: "examples/otp-field-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "star-rating-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("star-rating")],
		files: [
			{
				path: "examples/star-rating-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "number-stepper-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("number-stepper")],
		files: [
			{
				path: "examples/number-stepper-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "swipe-actions-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("swipe-actions")],
		files: [
			{
				path: "examples/swipe-actions-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[480px] place-items-center content-center",
		},
	},
	{
		name: "snap-sheet-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("snap-sheet")],
		files: [
			{
				path: "examples/snap-sheet-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[560px] place-items-center content-center",
		},
	},
	{
		name: "tick-ruler-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("tick-ruler")],
		files: [
			{
				path: "examples/tick-ruler-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-80 place-items-center content-center",
		},
	},
	{
		name: "hold-to-confirm-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("hold-to-confirm")],
		files: [
			{
				path: "examples/hold-to-confirm-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "interactive-sprite-demo",
		type: "registry:example",
		dependencies: ["dialkit"],
		registryDependencies: [getRegistryItemUrl("interactive-sprite")],
		files: [
			{
				path: "examples/interactive-sprite-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 w-full p-0",
		},
	},
	{
		name: "tile-field-demo",
		type: "registry:example",
		dependencies: ["dialkit"],
		registryDependencies: [getRegistryItemUrl("tile-field")],
		files: [
			{
				path: "examples/tile-field-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-80 w-full p-0",
		},
	},
	{
		name: "search-command-demo",
		type: "registry:example",
		dependencies: ["next-themes"],
		registryDependencies: [getRegistryItemUrl("search-command")],
		files: [
			{
				path: "examples/search-command-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 w-full p-0",
		},
	},
	{
		name: "tailwindcss-buttons-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("tailwindcss-buttons")],
		files: [
			{
				path: "examples/tailwindcss-buttons-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "w-full p-0",
		},
	},
	{
		name: "component-sidebar-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("component-sidebar")],
		files: [
			{
				path: "examples/component-sidebar-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-[38rem] w-full p-0",
		},
	},
	{
		name: "peeping-button-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("peeping-button")],
		files: [
			{
				path: "examples/peeping-button-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 place-items-center content-center",
		},
	},
	{
		name: "brand-context-menu-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("brand-context-menu")],
		files: [
			{
				path: "examples/brand-context-menu-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 w-full p-0",
		},
	},
	{
		name: "animated-tabs-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("animated-tabs")],
		files: [
			{
				path: "examples/animated-tabs-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "email-dock-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("email-dock")],
		files: [
			{
				path: "examples/email-dock-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "theme-toggle-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("theme-toggle")],
		files: [
			{
				path: "examples/theme-toggle-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "copy-button-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("copy-button")],
		files: [
			{
				path: "examples/copy-button-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "stateful-button-demo",
		type: "registry:example",
		dependencies: ["dialkit"],
		registryDependencies: [getRegistryItemUrl("stateful-button")],
		files: [
			{
				path: "examples/stateful-button-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "animated-arrow-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("animated-arrow")],
		files: [
			{
				path: "examples/animated-arrow-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "scribbled-text-demo",
		type: "registry:example",
		dependencies: ["dialkit"],
		registryDependencies: [getRegistryItemUrl("scribbled-text")],
		files: [
			{
				path: "examples/scribbled-text-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-96 w-full p-0",
		},
	},
	{
		name: "scribbled-text-wavy-underline-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scribbled-text")],
		files: [
			{
				path: "examples/scribbled-text-wavy-underline-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "scribbled-text-circle-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scribbled-text")],
		files: [
			{
				path: "examples/scribbled-text-circle-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "scribbled-text-highlight-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scribbled-text")],
		files: [
			{
				path: "examples/scribbled-text-highlight-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "scribbled-text-underline-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scribbled-text")],
		files: [
			{
				path: "examples/scribbled-text-underline-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "scribbled-text-straight-underline-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scribbled-text")],
		files: [
			{
				path: "examples/scribbled-text-straight-underline-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "scribbled-text-dotted-underline-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scribbled-text")],
		files: [
			{
				path: "examples/scribbled-text-dotted-underline-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "scribbled-text-double-underline-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scribbled-text")],
		files: [
			{
				path: "examples/scribbled-text-double-underline-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "scribbled-text-strikethrough-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scribbled-text")],
		files: [
			{
				path: "examples/scribbled-text-strikethrough-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "scribbled-text-cross-out-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scribbled-text")],
		files: [
			{
				path: "examples/scribbled-text-cross-out-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "scribbled-text-arrow-underline-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scribbled-text")],
		files: [
			{
				path: "examples/scribbled-text-arrow-underline-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "scribbled-text-bracket-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scribbled-text")],
		files: [
			{
				path: "examples/scribbled-text-bracket-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
	{
		name: "scribbled-text-box-demo",
		type: "registry:example",
		registryDependencies: [getRegistryItemUrl("scribbled-text")],
		files: [
			{
				path: "examples/scribbled-text-box-demo.tsx",
				type: "registry:example",
			},
		],
		meta: {
			previewClassName: "min-h-72 place-items-center content-center",
		},
	},
];
