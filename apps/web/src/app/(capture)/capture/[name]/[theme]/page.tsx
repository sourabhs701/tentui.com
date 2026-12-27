import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ComponentType } from "react";

import { AgentThinkingCapture } from "@/components/capture/agent-thinking-capture";
import { AsciiDecodeTextCapture } from "@/components/capture/ascii-decode-text-capture";
import { AvatarStackCapture } from "@/components/capture/avatar-stack-capture";
import { CardFlipFormCapture } from "@/components/capture/card-flip-form-capture";
import { ComponentCaptureStage } from "@/components/capture/component-capture-stage";
import { DustDeleteCapture } from "@/components/capture/dust-delete-capture";
import { EffortPickerCapture } from "@/components/capture/effort-picker-capture";
import { EventDragGridCapture } from "@/components/capture/event-drag-grid-capture";
import { FluidTooltipCapture } from "@/components/capture/fluid-tooltip-capture";
import { HoverPeekCardCapture } from "@/components/capture/hover-peek-card-capture";
import { InboxPopoverCapture } from "@/components/capture/inbox-popover-capture";
import { InkFilterBarCapture } from "@/components/capture/ink-filter-bar-capture";
import { InlineConvertCapture } from "@/components/capture/inline-convert-capture";
import { JiggleModeCapture } from "@/components/capture/jiggle-mode-capture";
import { KanbanLiftCapture } from "@/components/capture/kanban-lift-capture";
import { KineticHeadingCapture } from "@/components/capture/kinetic-heading-capture";
import { LetterIndexCapture } from "@/components/capture/letter-index-capture";
import { LikeBurstCapture } from "@/components/capture/like-burst-capture";
import { LiquidGlassMenuCapture } from "@/components/capture/liquid-glass-menu-capture";
import { MagneticDropzoneCapture } from "@/components/capture/magnetic-dropzone-capture";
import { MentionFieldCapture } from "@/components/capture/mention-field-capture";
import { MoneyFieldCapture } from "@/components/capture/money-field-capture";
import { MorphDialogCapture } from "@/components/capture/morph-dialog-capture";
import { MorphLightboxCapture } from "@/components/capture/morph-lightbox-capture";
import { MorphingWordsCapture } from "@/components/capture/morphing-words-capture";
import { NaturalDateFieldCapture } from "@/components/capture/natural-date-field-capture";
import { PanZoomImageCapture } from "@/components/capture/pan-zoom-image-capture";
import { PrecisionScrubCapture } from "@/components/capture/precision-scrub-capture";
import { PresencePillsCapture } from "@/components/capture/presence-pills-capture";
import { PromptChipInputCapture } from "@/components/capture/prompt-chip-input-capture";
import { ReactionBarCapture } from "@/components/capture/reaction-bar-capture";
import { ReorderListCapture } from "@/components/capture/reorder-list-capture";
import { ScrollAccordionCapture } from "@/components/capture/scroll-accordion-capture";
import { SignatureStrokeCapture } from "@/components/capture/signature-stroke-capture";
import { SlideToConfirmCapture } from "@/components/capture/slide-to-confirm-capture";
import { SparklineStatCapture } from "@/components/capture/sparkline-stat-capture";
import { StepProgressCapture } from "@/components/capture/step-progress-capture";
import { StoryReelsCapture } from "@/components/capture/story-reels-capture";
import { StreamTextCapture } from "@/components/capture/stream-text-capture";
import { SwatchLoupeCapture } from "@/components/capture/swatch-loupe-capture";
import { SwipeCardsCapture } from "@/components/capture/swipe-cards-capture";
import { TagMergeInputCapture } from "@/components/capture/tag-merge-input-capture";
import { TextScrambleCapture } from "@/components/capture/text-scramble-capture";
import { TypingIndicatorCapture } from "@/components/capture/typing-indicator-capture";
import { VoiceWaveInputCapture } from "@/components/capture/voice-wave-input-capture";
import { WaveformPlayerCapture } from "@/components/capture/waveform-player-capture";
import {
	COMPONENT_CAPTURE_FRAME,
	COMPONENT_CAPTURE_FRAMING,
	COMPONENT_CAPTURE_THEMES,
	componentCaptureNames,
	isComponentCaptureName,
	isComponentCaptureTheme,
} from "@/lib/component-capture";
import { Index } from "@/registry/__index__";

type CaptureIndexItem = {
	component?: ComponentType;
	meta?: { previewClassName?: unknown };
};

const captureIndex = Index as Record<string, CaptureIndexItem>;

// Capture-only framings for demos that don't fit the 4:3 frame.
const captureScenes: Record<string, ComponentType> = {
	"agent-thinking": AgentThinkingCapture,
	"avatar-stack": AvatarStackCapture,
	"card-flip-form": CardFlipFormCapture,
	"dust-delete": DustDeleteCapture,
	"effort-picker": EffortPickerCapture,
	"event-drag-grid": EventDragGridCapture,
	"fluid-tooltip": FluidTooltipCapture,
	"hover-peek-card": HoverPeekCardCapture,
	"ascii-decode-text": AsciiDecodeTextCapture,
	"inbox-popover": InboxPopoverCapture,
	"ink-filter-bar": InkFilterBarCapture,
	"inline-convert": InlineConvertCapture,
	"jiggle-mode": JiggleModeCapture,
	"kanban-lift": KanbanLiftCapture,
	"kinetic-heading": KineticHeadingCapture,
	"like-burst": LikeBurstCapture,
	"magnetic-dropzone": MagneticDropzoneCapture,
	"mention-field": MentionFieldCapture,
	"letter-index": LetterIndexCapture,
	"money-field": MoneyFieldCapture,
	"natural-date-field": NaturalDateFieldCapture,
	"morph-dialog": MorphDialogCapture,
	"morphing-words": MorphingWordsCapture,
	"morph-lightbox": MorphLightboxCapture,
	"pan-zoom-image": PanZoomImageCapture,
	"precision-scrub": PrecisionScrubCapture,
	"presence-pills": PresencePillsCapture,
	"prompt-chip-input": PromptChipInputCapture,
	"reaction-bar": ReactionBarCapture,
	"liquid-glass-menu": LiquidGlassMenuCapture,
	"scroll-accordion": ScrollAccordionCapture,
	"signature-stroke": SignatureStrokeCapture,
	"slide-to-confirm": SlideToConfirmCapture,
	"sparkline-stat": SparklineStatCapture,
	"story-reels": StoryReelsCapture,
	"reorder-list": ReorderListCapture,
	"step-progress": StepProgressCapture,
	"swatch-loupe": SwatchLoupeCapture,
	"tag-merge-input": TagMergeInputCapture,
	"stream-text": StreamTextCapture,
	"swipe-cards": SwipeCardsCapture,
	"text-scramble": TextScrambleCapture,
	"typing-indicator": TypingIndicatorCapture,
	"voice-wave-input": VoiceWaveInputCapture,
	"waveform-player": WaveformPlayerCapture,
};

export const dynamic = "force-static";
export const dynamicParams = false;
export const revalidate = false;

export const metadata: Metadata = {
	robots: { follow: false, index: false },
};

export function generateStaticParams() {
	return componentCaptureNames.flatMap((name) =>
		COMPONENT_CAPTURE_THEMES.map((theme) => ({ name, theme })),
	);
}

export default async function ComponentCapturePage({
	params,
}: {
	params: Promise<{ name: string; theme: string }>;
}) {
	const { name, theme } = await params;
	if (!isComponentCaptureName(name) || !isComponentCaptureTheme(theme)) {
		notFound();
	}

	// The minimal `<name>-preview` the docs page leads with, else the demo.
	const example =
		captureIndex[`${name}-preview`] ?? captureIndex[`${name}-demo`];
	const Component = captureScenes[name] ?? example?.component;
	if (!Component) notFound();

	const framing = COMPONENT_CAPTURE_FRAMING[name];
	const previewClassName =
		framing?.className ??
		(typeof example?.meta?.previewClassName === "string"
			? example.meta.previewClassName
			: undefined);

	return (
		<ComponentCaptureStage
			className={previewClassName}
			height={COMPONENT_CAPTURE_FRAME.height}
			name={name}
			theme={theme}
			width={COMPONENT_CAPTURE_FRAME.width}
			zoom={framing?.zoom}
		>
			<Component />
		</ComponentCaptureStage>
	);
}
