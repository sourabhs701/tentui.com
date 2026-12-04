"use client";

import {
	type AnimationPlaybackControls,
	animate,
	useReducedMotion,
} from "motion/react";
import {
	type ComponentProps,
	Fragment,
	type Ref,
	useCallback,
	useEffect,
	useImperativeHandle,
	useMemo,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

/** Each unit rises on its own spring; it is interruptible and never overshoots far. */
const RISE_SPRING = { type: "spring", stiffness: 260, damping: 26 } as const;
/** Opacity leads the rise so a unit is fully inked before it settles. */
const FADE = { duration: 0.32, ease: [0.23, 1, 0.32, 1] } as const;
const DEFAULT_STAGGER = { word: 40, letter: 18 } as const;
/** Starts the view reveal once the heading clears the bottom 10% of the viewport. */
const VIEW_MARGIN = "0px 0px -10% 0px";

export type KineticHeadingLevel = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
export type KineticHeadingSplit = "word" | "letter";
export type KineticHeadingTrigger = "mount" | "view";

export interface KineticHeadingHandle {
	/** Restart the reveal from the hidden state, even mid-reveal. */
	replay: () => void;
}

export interface KineticHeadingProps
	extends Omit<ComponentProps<"h1">, "children" | "ref"> {
	/** The heading text. Line breaks (`\n`) are preserved. */
	children: string;
	/** Heading level to render. */
	as?: KineticHeadingLevel;
	/** Reveal word by word or letter (grapheme) by letter. */
	split?: KineticHeadingSplit;
	/** Play on mount, or once when the heading scrolls into view. */
	trigger?: KineticHeadingTrigger;
	/** Delay between units in ms. Defaults to 40 for words and 18 for letters. */
	stagger?: number;
	/** Delay in ms before the first unit starts. */
	delay?: number;
	/** Fire a single light haptic tick when the reveal completes. */
	haptic?: boolean;
	/** Called once every unit has settled. */
	onComplete?: () => void;
	/** Imperative handle exposing `replay()`. */
	ref?: Ref<KineticHeadingHandle>;
}

type Word = { key: string; graphemes: string[] };
type Line = { key: string; words: Word[] };

const segmenter =
	typeof Intl !== "undefined" && "Segmenter" in Intl
		? new Intl.Segmenter(undefined, { granularity: "grapheme" })
		: null;

/** Splits on graphemes so emoji, flags and combining marks stay whole. */
function toGraphemes(word: string) {
	if (!segmenter) return Array.from(word);
	return Array.from(segmenter.segment(word), (part) => part.segment);
}

function parse(text: string): Line[] {
	return text.split(/\r?\n/).map((line, lineIndex) => ({
		key: `l${lineIndex}`,
		words: line
			.split(/\s+/)
			.filter(Boolean)
			.map((word, wordIndex) => ({
				key: `l${lineIndex}w${wordIndex}`,
				graphemes: toGraphemes(word),
			})),
	}));
}

/**
 * Units start hidden in CSS so there is no flash before hydration. Motion's
 * inline styles take over once the reveal begins. OS-level reduced motion
 * skips the hidden state entirely.
 */
const unitClassName =
	"inline-block motion-safe:opacity-0 motion-safe:[transform:translateY(100%)]";

export function KineticHeading({
	children,
	as: Tag = "h2",
	split = "word",
	trigger = "mount",
	stagger,
	delay = 0,
	haptic = false,
	onComplete,
	ref,
	className,
	...props
}: KineticHeadingProps) {
	const rootRef = useRef<HTMLHeadingElement>(null);
	const controlsRef = useRef<AnimationPlaybackControls[]>([]);
	const runRef = useRef(0);
	const reducedMotion = useReducedMotion();
	const [inView, setInView] = useState(false);
	const { trigger: fireHaptic } = useWebHaptics();

	useEffect(() => {
		const root = rootRef.current;
		if (trigger !== "view" || !root) return;
		const observer = new IntersectionObserver(
			([entry]) => {
				if (!entry) return;
				// A heading already scrolled past on load (anchor links, restored
				// scroll) reveals too, instead of staying hidden above the fold.
				// A zero rect means the heading is not rendered (e.g. a closed tab).
				const rect = entry.boundingClientRect;
				const passed =
					rect.height > 0 && rect.bottom <= (entry.rootBounds?.top ?? 0);
				if (entry.isIntersecting || passed) {
					setInView(true);
					observer.disconnect();
				}
			},
			{ rootMargin: VIEW_MARGIN },
		);
		observer.observe(root);
		return () => observer.disconnect();
	}, [trigger]);

	const lines = useMemo(() => parse(children), [children]);
	const label = children.replace(/\s+/g, " ").trim();
	const step = Math.max(0, stagger ?? DEFAULT_STAGGER[split]) / 1000;
	const startDelay = Math.max(0, delay) / 1000;

	const latest = useRef({ onComplete, haptic, fireHaptic });
	useEffect(() => {
		latest.current = { onComplete, haptic, fireHaptic };
	});

	const play = useCallback(() => {
		const root = rootRef.current;
		if (!root) return;
		const run = ++runRef.current;
		for (const controls of controlsRef.current) controls.stop();

		const units = Array.from(
			root.querySelectorAll<HTMLElement>("[data-slot='kinetic-heading-unit']"),
		);

		if (reducedMotion) {
			for (const unit of units) {
				unit.style.opacity = "1";
				unit.style.transform = "none";
			}
			controlsRef.current = [];
			latest.current.onComplete?.();
			return;
		}

		// Snap every unit back below its mask first, so a replay mid-reveal
		// restarts cleanly instead of flickering through the settled state.
		for (const unit of units) {
			unit.style.opacity = "0";
			unit.style.transform = "translateY(100%)";
		}

		controlsRef.current = units.map((unit, index) => {
			const unitDelay = startDelay + index * step;
			return animate(
				unit,
				{ y: ["100%", "0%"], opacity: [0, 1] },
				{
					y: { ...RISE_SPRING, delay: unitDelay },
					opacity: { ...FADE, delay: unitDelay },
				},
			);
		});

		void Promise.all(controlsRef.current).then(() => {
			if (run !== runRef.current) return;
			const { onComplete, haptic, fireHaptic } = latest.current;
			if (haptic) void fireHaptic("light");
			onComplete?.();
		});
	}, [reducedMotion, startDelay, step]);

	useImperativeHandle(ref, () => ({ replay: play }), [play]);

	const playRef = useRef(play);
	useEffect(() => {
		playRef.current = play;
	});

	const shouldPlay = trigger === "mount" || inView;
	// Plays on trigger and again when the text or split changes, like a `key`
	// change. Timing props alone don't replay, so a slider can tune them.
	// biome-ignore lint/correctness/useExhaustiveDependencies: lines and split reshape the units
	useEffect(() => {
		if (shouldPlay) playRef.current();
	}, [shouldPlay, lines, split]);

	useEffect(
		() => () => {
			runRef.current++;
			for (const controls of controlsRef.current) controls.stop();
		},
		[],
	);

	return (
		<Tag
			ref={rootRef}
			data-slot="kinetic-heading"
			data-split={split}
			// Screen readers hear the heading once by name; the split copy is
			// decorative, and the text content stays a single copy for crawlers.
			aria-label={label}
			className={cn("text-balance", className)}
			{...props}
		>
			<span aria-hidden="true">
				{lines.map((line, lineIndex) => (
					<Fragment key={line.key}>
						{lineIndex > 0 ? <br /> : null}
						{line.words.map((word, wordIndex) => (
							<Fragment key={word.key}>
								{wordIndex > 0 ? " " : null}
								{/* The padded mask leaves room for descenders and accents. */}
								<span
									data-slot="kinetic-heading-word"
									className="-my-[0.12em] inline-block overflow-hidden whitespace-nowrap py-[0.12em] align-top"
								>
									{split === "word" ? (
										<span
											data-slot="kinetic-heading-unit"
											className={unitClassName}
										>
											{word.graphemes.join("")}
										</span>
									) : (
										word.graphemes.map((grapheme, graphemeIndex) => (
											<span
												// Graphemes repeat within a word, so position is the identity.
												key={graphemeIndex}
												data-slot="kinetic-heading-unit"
												className={unitClassName}
											>
												{grapheme}
											</span>
										))
									)}
								</span>
							</Fragment>
						))}
					</Fragment>
				))}
			</span>
		</Tag>
	);
}
