"use client";

import NumberFlow, { type Format } from "@number-flow/react";
import { useTiks } from "@rexa-developer/tiks/react";
import { HeartIcon } from "lucide-react";
import {
	type AnimationPlaybackControlsWithThen,
	animate,
	motion,
	useReducedMotion,
} from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { useWebHaptics } from "web-haptics/react";
import { cn } from "@/lib/utils";

/** Overshoot spring that settles the heart after the 1.25 pop. */
const heartSpring = { type: "spring", stiffness: 500, damping: 18 } as const;
/** Firmer spring for the quiet unlike dip, so it never wobbles. */
const unlikeSpring = { type: "spring", stiffness: 500, damping: 32 } as const;

/** Ms the burst runs before its dots are cleared. */
const BURST_MS = 600;
/** Most random delay, in ms, before a dot leaves the heart. */
const DOT_DELAY_MS = 70;
/** Degrees each dot may stray from its even slot around the circle. */
const DOT_JITTER_DEG = 14;
/** Fewest and most dots a burst can shed. */
const MIN_DOTS = 6;
const MAX_DOTS = 10;
/** Fraction of the spread a dot starts at, so it leaves from the heart's edge. */
const DOT_START = 0.35;
/** Degrees a dot's smaller companion trails behind it, and how far it travels. */
const SPARK_OFFSET_DEG = 13;
const SPARK_DISTANCE = 0.72;
/** Smooth, decelerating flight shared by the dots and the ring. */
const BURST_EASE = [0.16, 1, 0.3, 1] as const;
/**
 * An `onUpdate` callback keeps Motion from handing opacity to WAAPI, so the
 * burst is driven frame by frame and stays in step with the heart spring.
 */
const noop = () => {};

const digitTiming = {
	duration: 250,
	easing: "cubic-bezier(.2,.9,.25,1.05)",
} as const;

/** Rose, amber, violet, sky and emerald: readable on light and dark cards. */
export const LIKE_BURST_COLORS = [
	"#f43f5e",
	"#f59e0b",
	"#8b5cf6",
	"#0ea5e9",
	"#10b981",
];

const sizes = {
	sm: {
		button: "h-8 gap-1 px-2 text-xs",
		heart: "size-4",
		dot: 4,
		spread: [24, 30],
	},
	md: {
		button: "h-9 gap-1.5 px-2.5 text-sm",
		heart: "size-5",
		dot: 5,
		spread: [28, 36],
	},
	lg: {
		button: "h-11 gap-2 px-3.5 text-base",
		heart: "size-6",
		dot: 6,
		spread: [34, 44],
	},
} as const;

type Dot = {
	x: number;
	y: number;
	size: number;
	delay: number;
	color: string;
	/** Smaller companion that trails the dot, so the burst reads as pairs. */
	spark: { x: number; y: number; size: number };
};

type Burst = { id: number; dots: Dot[] };

export interface LikeBurstProps {
	/** Controlled liked state. */
	liked?: boolean;
	/** Initial liked state when uncontrolled. */
	defaultLiked?: boolean;
	/** Controlled count. Update it from `onLikedChange` when you control it. */
	count?: number;
	/** Initial count when uncontrolled. It moves by one on each toggle. */
	defaultCount?: number;
	/** Called on every toggle with the next liked state and the next count. */
	onLikedChange?: (liked: boolean, count: number) => void;
	/** Burst dot colours, cycled around the heart. */
	colors?: string[];
	/** Shed a burst of dots on like. */
	burst?: boolean;
	/** Dots per burst, from 6 to 10. */
	particles?: number;
	/** Show the count beside the heart. */
	showCount?: boolean;
	/** `Intl.NumberFormat` options for the count, e.g. `{ notation: "compact" }`. */
	format?: Format;
	/** Locale(s) for the count. Fixed by default so server and client render the same text. */
	locales?: Intl.LocalesArgument;
	/** Play a short pop on like and a soft toggle on unlike. */
	sound?: boolean;
	/** Trigger haptics on supported devices. */
	haptics?: boolean;
	disabled?: boolean;
	size?: keyof typeof sizes;
	/** Accessible name of the button, announced with its pressed state. */
	label?: string;
	/** Noun the live region reads after the count. */
	countLabel?: (count: number) => string;
	className?: string;
}

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), max);
}

function defaultCountLabel(count: number) {
	return count === 1 ? "like" : "likes";
}

function createDots(
	amount: number,
	colors: string[],
	spread: readonly [number, number],
	size: number,
): Dot[] {
	const offset = Math.random() * 360;
	const palette = colors.length > 0 ? colors : LIKE_BURST_COLORS;

	return Array.from({ length: amount }, (_, index) => {
		const slot = offset + (index * 360) / amount;
		const jitter = (Math.random() * 2 - 1) * DOT_JITTER_DEG;
		const degrees = slot + jitter;
		const angle = (degrees * Math.PI) / 180;
		const sparkAngle = ((degrees + SPARK_OFFSET_DEG) * Math.PI) / 180;
		const distance = spread[0] + Math.random() * (spread[1] - spread[0]);
		return {
			x: Math.cos(angle) * distance,
			y: Math.sin(angle) * distance,
			size: index % 3 === 0 ? size + 1 : size,
			delay: (Math.random() * DOT_DELAY_MS) / 1000,
			color: palette[index % palette.length] as string,
			spark: {
				x: Math.cos(sparkAngle) * distance * SPARK_DISTANCE,
				y: Math.sin(sparkAngle) * distance * SPARK_DISTANCE,
				size: Math.max(2, size - 2),
			},
		};
	});
}

function BurstDot({
	x,
	y,
	size,
	color,
	delay,
}: {
	x: number;
	y: number;
	size: number;
	color: string;
	delay: number;
}) {
	return (
		<motion.span
			className="absolute top-1/2 left-1/2 rounded-full dark:brightness-125"
			style={{
				width: size,
				height: size,
				marginTop: -size / 2,
				marginLeft: -size / 2,
				backgroundColor: color,
			}}
			// Dots start at the heart's edge, not its centre.
			initial={{ x: x * DOT_START, y: y * DOT_START, scale: 0.4, opacity: 1 }}
			animate={{ x, y, scale: [0.4, 1.15, 0.6], opacity: [1, 1, 0] }}
			transition={{
				duration: BURST_MS / 1000,
				delay,
				ease: BURST_EASE,
				opacity: {
					duration: BURST_MS / 1000,
					delay,
					times: [0, 0.45, 1],
					ease: "easeOut",
				},
			}}
			onUpdate={noop}
		/>
	);
}

export function LikeBurst({
	liked: likedProp,
	defaultLiked = false,
	count: countProp,
	defaultCount = 0,
	onLikedChange,
	colors = LIKE_BURST_COLORS,
	burst: burstEnabled = true,
	particles = 8,
	showCount = true,
	format,
	locales = "en-US",
	sound = false,
	haptics = true,
	disabled = false,
	size = "md",
	label = "Like",
	countLabel = defaultCountLabel,
	className,
}: LikeBurstProps) {
	const [internalLiked, setInternalLiked] = useState(defaultLiked);
	const [internalCount, setInternalCount] = useState(defaultCount);
	const liked = likedProp ?? internalLiked;
	const count = countProp ?? internalCount;

	const [burst, setBurst] = useState<Burst | null>(null);
	const [trend, setTrend] = useState<1 | -1>(1);

	const shouldReduceMotion = useReducedMotion() ?? false;
	const { trigger: haptic } = useWebHaptics();
	const { pop: playPop, toggle: playToggle } = useTiks({
		// Sound stays on under reduced motion; only movement is reduced.
		respectReducedMotion: false,
	});

	const countId = useId();
	const heartRef = useRef<HTMLSpanElement>(null);
	const heartAnimationRef = useRef<AnimationPlaybackControlsWithThen | null>(
		null,
	);
	const burstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const burstIdRef = useRef(0);

	const sizeStyle = sizes[size];
	const dotCount = clamp(Math.round(particles), MIN_DOTS, MAX_DOTS);

	useEffect(() => {
		return () => {
			heartAnimationRef.current?.stop();
			if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
		};
	}, []);

	const clearBurst = () => {
		if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
		burstTimerRef.current = null;
		setBurst(null);
	};

	const startBurst = () => {
		if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
		const id = ++burstIdRef.current;
		// One burst at a time: a new like replaces whatever is still in flight.
		setBurst({
			id,
			dots: createDots(dotCount, colors, sizeStyle.spread, sizeStyle.dot),
		});
		burstTimerRef.current = setTimeout(
			() => {
				burstTimerRef.current = null;
				setBurst((current) => (current?.id === id ? null : current));
			},
			BURST_MS + DOT_DELAY_MS + 40,
		);
	};

	const pulseHeart = (next: boolean) => {
		const heart = heartRef.current;
		if (!heart || shouldReduceMotion) return;
		heartAnimationRef.current?.stop();

		if (!next) {
			// Dip from wherever the heart is now, then settle without a wobble.
			const dip = animate(
				heart,
				{ scale: 0.86 },
				{ duration: 0.08, ease: "easeOut" },
			);
			heartAnimationRef.current = dip;
			void dip.then(() => {
				if (heartAnimationRef.current !== dip) return;
				heartAnimationRef.current = animate(heart, { scale: 1 }, unlikeSpring);
			});
			return;
		}

		// Pop to 1.25, then let the spring overshoot to ~0.95 and settle at 1.
		const up = animate(
			heart,
			{ scale: 1.25 },
			{ duration: 0.09, ease: "easeOut" },
		);
		heartAnimationRef.current = up;
		void up.then(() => {
			if (heartAnimationRef.current !== up) return;
			heartAnimationRef.current = animate(heart, { scale: 1 }, heartSpring);
		});
	};

	const toggle = () => {
		if (disabled) return;
		const next = !liked;
		const nextCount = Math.max(0, count + (next ? 1 : -1));

		setTrend(next ? 1 : -1);
		if (likedProp === undefined) setInternalLiked(next);
		if (countProp === undefined) setInternalCount(nextCount);
		onLikedChange?.(next, nextCount);

		pulseHeart(next);
		if (next && burstEnabled && !shouldReduceMotion) startBurst();
		// Unliking mid-burst cancels the dots still in flight.
		if (!next) clearBurst();

		if (sound) {
			if (next) playPop();
			else playToggle(false);
		}
		if (haptics) void haptic(next ? "medium" : "light");
	};

	return (
		<span
			data-slot="like-burst"
			data-liked={liked ? "" : undefined}
			className={cn("relative inline-flex", className)}
		>
			<button
				type="button"
				aria-pressed={liked}
				aria-label={label}
				aria-describedby={showCount ? countId : undefined}
				disabled={disabled}
				onClick={toggle}
				data-slot="like-burst-button"
				className={cn(
					"group/like relative inline-flex cursor-pointer select-none items-center rounded-full font-medium tabular-nums outline-none transition-[background-color,color,transform,opacity] duration-150 ease-out [-webkit-tap-highlight-color:transparent]",
					"text-muted-foreground hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.96]",
					// Liking snaps the count to rose under the digit roll; unliking fades it.
					"aria-pressed:text-rose-600 aria-pressed:transition-[background-color,transform,opacity] dark:aria-pressed:text-rose-400",
					"disabled:pointer-events-none disabled:opacity-50",
					sizeStyle.button,
				)}
			>
				<span
					aria-hidden="true"
					className="relative inline-grid shrink-0 place-items-center"
				>
					<span
						ref={heartRef}
						data-slot="like-burst-heart"
						className="relative z-10 inline-grid place-items-center will-change-transform"
					>
						<HeartIcon
							className={cn(
								sizeStyle.heart,
								// Liking snaps to rose under the pop, so no muddy half-tint
								// shows mid-scale; unliking fades back out.
								liked
									? "fill-rose-500 text-rose-500 dark:fill-rose-400 dark:text-rose-400"
									: "fill-transparent transition-[fill,color] duration-150 ease-out",
							)}
						/>
					</span>
					{burst ? (
						<span
							key={burst.id}
							data-slot="like-burst-particles"
							className="pointer-events-none absolute inset-0"
						>
							<motion.span
								className="absolute inset-0 rounded-full border-[1.5px]"
								style={{ borderColor: colors[0] ?? LIKE_BURST_COLORS[0] }}
								initial={{ scale: 0.5, opacity: 0.55 }}
								animate={{ scale: 1.9, opacity: 0 }}
								transition={{ duration: 0.4, ease: BURST_EASE }}
								onUpdate={noop}
							/>
							{burst.dots.flatMap((dot, index) => [
								<BurstDot
									key={`dot-${index}`}
									x={dot.x}
									y={dot.y}
									size={dot.size}
									color={dot.color}
									delay={dot.delay}
								/>,
								<BurstDot
									key={`spark-${index}`}
									x={dot.spark.x}
									y={dot.spark.y}
									size={dot.spark.size}
									color={dot.color}
									// The companion leaves a beat later, so each pair fans open.
									delay={dot.delay + 0.03}
								/>,
							])}
						</span>
					) : null}
				</span>
				{showCount ? (
					<NumberFlow
						aria-hidden
						value={count}
						locales={locales}
						format={format}
						trend={trend}
						animated={!shouldReduceMotion}
						respectMotionPreference={false}
						transformTiming={digitTiming}
						spinTiming={digitTiming}
						className="leading-none"
					/>
				) : null}
			</button>
			{showCount ? (
				<span id={countId} aria-live="polite" className="sr-only">
					{`${new Intl.NumberFormat(locales, format).format(count)} ${countLabel(count)}`}
				</span>
			) : null}
		</span>
	);
}

export default LikeBurst;
