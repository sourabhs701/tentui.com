"use client";

import { PauseIcon, PlayIcon, RotateCwIcon } from "lucide-react";
import {
	AnimatePresence,
	motion,
	useMotionValue,
	useReducedMotion,
	useSpring,
	useTransform,
} from "motion/react";
import {
	type ComponentProps,
	type KeyboardEvent,
	type PointerEvent,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

/** The speeds the speed button cycles through, in order. */
export const WAVEFORM_PLAYER_SPEEDS = [1, 1.5, 2] as const;
export type WaveformPlayerSpeed = (typeof WAVEFORM_PLAYER_SPEEDS)[number];

export type WaveformPlayerStatus = "idle" | "loading" | "ready" | "error";

export interface WaveformPlayerProps
	extends Omit<
		ComponentProps<"div">,
		"children" | "onSeek" | "onTimeUpdate" | "onEnded"
	> {
	/** Audio URL. When `peaks` is omitted, the waveform is decoded from it. */
	src?: string;
	/** Precomputed amplitudes, any length and scale. Resampled to fit the width. */
	peaks?: number[];
	/** Total length in seconds, used until the audio reports its own duration. */
	duration?: number;
	/** Controlled playhead position in seconds. Pair with `onTimeUpdate` and `onSeek`. */
	currentTime?: number;
	/** Initial playhead position in seconds when uncontrolled. */
	defaultCurrentTime?: number;
	/** Called as playback advances, about once per frame. */
	onTimeUpdate?: (time: number) => void;
	/** Called when the user seeks by click, drag, or keyboard. */
	onSeek?: (time: number) => void;
	/** Controlled play state. */
	playing?: boolean;
	/** Initial play state when uncontrolled. */
	defaultPlaying?: boolean;
	/** Called when playback starts, pauses, or ends. */
	onPlayingChange?: (playing: boolean) => void;
	/** Controlled playback speed. */
	speed?: WaveformPlayerSpeed;
	/** Initial playback speed when uncontrolled. */
	defaultSpeed?: WaveformPlayerSpeed;
	/** Called when the speed button cycles to a new speed. */
	onSpeedChange?: (speed: WaveformPlayerSpeed) => void;
	/** Called once when playback reaches the end and resets to the start. */
	onEnded?: () => void;
	/** Accessible name for the waveform slider. */
	label?: string;
	/** Bar width in px. The bar count follows the container width. */
	barWidth?: number;
	/** Gap between bars in px. */
	barGap?: number;
	/** Light haptic ticks when a drag seek starts and when playback ends. */
	haptics?: boolean;
	/** Show the loading state, e.g. while a signed `src` URL is being fetched. */
	loading?: boolean;
}

/** Playhead glide: stiff enough to track playback, soft enough to read a jump. */
const PLAYHEAD_SPRING = { stiffness: 520, damping: 46, mass: 0.6 } as const;
/** Bucket count when decoding peaks from `src`. Resampled to fit afterwards. */
const DECODED_PEAKS = 512;
const SEEK_STEP = 5;
const SEEK_STEP_LARGE = 15;
/** Shortest bar, as a fraction of the waveform height, so silence still reads. */
const MIN_BAR = 0.08;

export function formatWaveformTime(seconds: number) {
	const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = String(total % 60).padStart(2, "0");
	return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** Fits `peaks` to `count` bars (max per bucket) and normalises to 0–1. */
function resample(peaks: number[], count: number) {
	if (count <= 0) return [];
	if (peaks.length === 0) return Array.from({ length: count }, () => MIN_BAR);
	const out: number[] = [];
	for (let i = 0; i < count; i++) {
		const start = Math.floor((i * peaks.length) / count);
		const end = Math.max(
			start + 1,
			Math.floor(((i + 1) * peaks.length) / count),
		);
		let max = 0;
		for (let j = start; j < end && j < peaks.length; j++) {
			max = Math.max(max, Math.abs(peaks[j] ?? 0));
		}
		out.push(max);
	}
	const top = Math.max(...out) || 1;
	return out.map((v) => MIN_BAR + (1 - MIN_BAR) * (v / top));
}

/** Decodes `src` off the audio graph and returns per-bucket peak amplitudes. */
async function decodePeaks(src: string, signal: AbortSignal) {
	const response = await fetch(src, { signal });
	if (!response.ok)
		throw new Error(`Failed to fetch audio (${response.status})`);
	const data = await response.arrayBuffer();
	// An offline context decodes without asking for an output device or a gesture.
	const context = new OfflineAudioContext(1, 1, 44100);
	const buffer = await context.decodeAudioData(data);
	const channel = buffer.getChannelData(0);
	const size = Math.max(1, Math.floor(channel.length / DECODED_PEAKS));
	const peaks: number[] = [];
	for (let i = 0; i < DECODED_PEAKS; i++) {
		let max = 0;
		const end = Math.min(channel.length, (i + 1) * size);
		for (let j = i * size; j < end; j++) {
			const v = Math.abs(channel[j] ?? 0);
			if (v > max) max = v;
		}
		peaks.push(max);
	}
	return { peaks, duration: buffer.duration };
}

function useControllable<T>(
	value: T | undefined,
	defaultValue: T,
	onChange?: (value: T) => void,
) {
	const [inner, setInner] = useState(defaultValue);
	const controlled = value !== undefined;
	const current = controlled ? value : inner;
	const set = useCallback(
		(next: T) => {
			if (!controlled) setInner(next);
			onChange?.(next);
		},
		[controlled, onChange],
	);
	return [current, set] as const;
}

export function WaveformPlayer({
	src,
	peaks,
	duration: durationProp,
	currentTime: currentTimeProp,
	defaultCurrentTime = 0,
	onTimeUpdate,
	onSeek,
	playing: playingProp,
	defaultPlaying = false,
	onPlayingChange,
	speed: speedProp,
	defaultSpeed = 1,
	onSpeedChange,
	onEnded,
	label = "Seek audio",
	barWidth = 3,
	barGap = 2,
	haptics = true,
	loading = false,
	className,
	...props
}: WaveformPlayerProps) {
	const audioRef = useRef<HTMLAudioElement>(null);
	const waveRef = useRef<HTMLDivElement>(null);
	const reducedMotion = useReducedMotion();
	const { trigger: haptic } = useWebHaptics();

	const [playing, setPlaying] = useControllable(
		playingProp,
		defaultPlaying,
		onPlayingChange,
	);
	const [speed, setSpeed] = useControllable(
		speedProp,
		defaultSpeed,
		onSpeedChange,
	);
	const [innerTime, setInnerTime] = useState(defaultCurrentTime);
	const time = currentTimeProp ?? innerTime;

	const [mediaDuration, setMediaDuration] = useState<number>();
	const [decoded, setDecoded] = useState<{ src: string; peaks: number[] }>();
	const [mediaState, setMediaState] = useState<{
		src: string;
		status: "loading" | "ready" | "error";
	}>();
	const [width, setWidth] = useState(0);
	const [hoverX, setHoverX] = useState<number | null>(null);
	const [scrubTime, setScrubTime] = useState<number | null>(null);
	const scrubRef = useRef<{ pointerId: number; resume: boolean } | null>(null);

	const duration =
		mediaDuration && Number.isFinite(mediaDuration)
			? mediaDuration
			: (durationProp ?? 0);

	const status: WaveformPlayerStatus = loading
		? "loading"
		: !src
			? "idle"
			: mediaState?.src === src
				? mediaState.status
				: "loading";
	const canPlay = status === "ready" && duration > 0;

	const startAt = () => Math.min(time, duration || time);
	const latest = useRef({
		onTimeUpdate,
		onEnded,
		haptics,
		haptic,
		setPlaying,
		startAt,
	});
	useEffect(() => {
		latest.current = {
			onTimeUpdate,
			onEnded,
			haptics,
			haptic,
			setPlaying,
			startAt,
		};
	});

	const loadedSrcRef = useRef<string>(undefined);
	// Media lifecycle: metadata, errors, the end of the clip.
	useEffect(() => {
		const audio = audioRef.current;
		if (!audio || !src) return;
		setMediaDuration(undefined);
		// A new clip starts from the top; the first one keeps defaultCurrentTime.
		if (loadedSrcRef.current !== undefined && loadedSrcRef.current !== src) {
			setInnerTime(0);
		}
		loadedSrcRef.current = src;
		const onMeta = () => {
			setMediaDuration(audio.duration);
			const start = latest.current.startAt();
			if (start > 0 && audio.currentTime === 0) audio.currentTime = start;
			setMediaState({ src, status: "ready" });
		};
		const onError = () => setMediaState({ src, status: "error" });
		const onEnd = () => {
			const { onEnded, haptics, haptic, setPlaying, onTimeUpdate } =
				latest.current;
			audio.currentTime = 0;
			setInnerTime(0);
			onTimeUpdate?.(0);
			setPlaying(false);
			if (haptics) void haptic("light");
			onEnded?.();
		};
		if (audio.readyState >= 1) onMeta();
		if (audio.error) onError();
		audio.addEventListener("loadedmetadata", onMeta);
		audio.addEventListener("durationchange", onMeta);
		audio.addEventListener("error", onError);
		audio.addEventListener("ended", onEnd);
		return () => {
			audio.removeEventListener("loadedmetadata", onMeta);
			audio.removeEventListener("durationchange", onMeta);
			audio.removeEventListener("error", onError);
			audio.removeEventListener("ended", onEnd);
		};
	}, [src]);

	// Decode a waveform from `src` only when no peaks were given.
	const needsDecode = !peaks && !!src;
	useEffect(() => {
		if (!needsDecode || !src) return;
		const controller = new AbortController();
		decodePeaks(src, controller.signal)
			.then((result) => setDecoded({ src, peaks: result.peaks }))
			.catch(() => {
				// The media element reports load errors; a failed decode alone
				// falls back to flat bars so the clip still plays.
				if (!controller.signal.aborted) setDecoded({ src, peaks: [] });
			});
		return () => controller.abort();
	}, [needsDecode, src]);

	// Follow playback once per frame while the element is actually running.
	useEffect(() => {
		const audio = audioRef.current;
		if (!audio) return;
		let frame = 0;
		const tick = () => {
			if (!scrubRef.current) {
				setInnerTime(audio.currentTime);
				latest.current.onTimeUpdate?.(audio.currentTime);
			}
			if (!audio.paused) frame = requestAnimationFrame(tick);
		};
		const start = () => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(tick);
		};
		audio.addEventListener("play", start);
		// Background tabs pause rAF; `timeupdate` keeps the readout honest.
		audio.addEventListener("timeupdate", tick);
		return () => {
			cancelAnimationFrame(frame);
			audio.removeEventListener("play", start);
			audio.removeEventListener("timeupdate", tick);
		};
	}, []);

	// Drive the element from the (possibly controlled) play state.
	useEffect(() => {
		const audio = audioRef.current;
		if (!audio || scrubRef.current) return;
		if (playing && canPlay) {
			audio.play().catch(() => latest.current.setPlaying(false));
		} else {
			audio.pause();
		}
	}, [playing, canPlay]);

	useEffect(() => {
		if (audioRef.current) audioRef.current.playbackRate = speed;
	}, [speed]);

	// A controlled `currentTime` that jumps away from the element seeks it.
	useEffect(() => {
		const audio = audioRef.current;
		if (!audio || currentTimeProp === undefined || scrubRef.current) return;
		if (Math.abs(audio.currentTime - currentTimeProp) > 0.3) {
			audio.currentTime = currentTimeProp;
		}
	}, [currentTimeProp]);

	useEffect(() => {
		const node = waveRef.current;
		if (!node) return;
		const observer = new ResizeObserver(([entry]) => {
			if (entry) setWidth(entry.contentRect.width);
		});
		observer.observe(node);
		return () => observer.disconnect();
	}, []);

	const sourcePeaks =
		peaks ?? (decoded && decoded.src === src ? decoded.peaks : undefined);
	const count = Math.max(
		0,
		Math.floor((width + barGap) / Math.max(1, barWidth + barGap)),
	);
	const bars = useMemo(
		() => (sourcePeaks ? resample(sourcePeaks, count) : null),
		[sourcePeaks, count],
	);

	const shownTime = scrubTime ?? time;
	const progress =
		duration > 0 ? Math.min(1, Math.max(0, shownTime / duration)) : 0;

	const progressValue = useMotionValue(progress);
	const progressSpring = useSpring(progressValue, PLAYHEAD_SPRING);
	useEffect(() => {
		progressValue.set(progress);
		if (reducedMotion) progressSpring.jump(progress);
	}, [progress, progressValue, progressSpring, reducedMotion]);
	const playheadLeft = useTransform(progressSpring, (v) => `${v * 100}%`);
	// The played bars are a second, foreground copy of the row clipped to the
	// playhead, so the fill and the playhead ride the same spring.
	const playedClip = useTransform(
		progressSpring,
		(v) => `inset(0 ${(1 - v) * 100}% 0 0)`,
	);

	const seek = useCallback(
		(next: number) => {
			const audio = audioRef.current;
			const clamped = Math.min(duration, Math.max(0, next));
			if (audio && canPlay) audio.currentTime = clamped;
			setInnerTime(clamped);
			onSeek?.(clamped);
			return clamped;
		},
		[duration, canPlay, onSeek],
	);

	const timeAt = (clientX: number) => {
		const rect = waveRef.current?.getBoundingClientRect();
		if (!rect || rect.width === 0) return 0;
		return ((clientX - rect.left) / rect.width) * duration;
	};

	const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
		if (!canPlay || event.button !== 0) return;
		event.currentTarget.setPointerCapture(event.pointerId);
		const audio = audioRef.current;
		// Hold the audio while scrubbing, then pick up the prior play state.
		scrubRef.current = {
			pointerId: event.pointerId,
			resume: !!audio && !audio.paused,
		};
		audio?.pause();
		if (haptics) void haptic("light");
		setScrubTime(seek(timeAt(event.clientX)));
	};

	const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
		const rect = waveRef.current?.getBoundingClientRect();
		if (rect) {
			setHoverX(Math.min(rect.width, Math.max(0, event.clientX - rect.left)));
		}
		if (scrubRef.current?.pointerId === event.pointerId) {
			setScrubTime(seek(timeAt(event.clientX)));
		}
	};

	const endScrub = (event: PointerEvent<HTMLDivElement>) => {
		const scrub = scrubRef.current;
		if (scrub?.pointerId !== event.pointerId) return;
		scrubRef.current = null;
		setScrubTime(null);
		if (event.pointerType !== "mouse") setHoverX(null);
		if (scrub.resume && playing) {
			audioRef.current?.play().catch(() => setPlaying(false));
		}
	};

	const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (!canPlay) return;
		const step = event.shiftKey ? SEEK_STEP_LARGE : SEEK_STEP;
		const actions: Record<string, () => void> = {
			ArrowLeft: () => seek(time - step),
			ArrowDown: () => seek(time - step),
			ArrowRight: () => seek(time + step),
			ArrowUp: () => seek(time + step),
			PageDown: () => seek(time - SEEK_STEP_LARGE),
			PageUp: () => seek(time + SEEK_STEP_LARGE),
			Home: () => seek(0),
			End: () => seek(duration),
			" ": () => setPlaying(!playing),
		};
		const action = actions[event.key];
		if (!action) return;
		event.preventDefault();
		action();
	};

	const cycleSpeed = () => {
		const index = WAVEFORM_PLAYER_SPEEDS.indexOf(speed);
		setSpeed(
			WAVEFORM_PLAYER_SPEEDS[(index + 1) % WAVEFORM_PLAYER_SPEEDS.length] ?? 1,
		);
	};

	const retry = () => {
		if (!src) return;
		setMediaState({ src, status: "loading" });
		audioRef.current?.load();
	};

	const hoverTime =
		hoverX !== null && width > 0 ? (hoverX / width) * duration : null;
	const previewX = scrubTime !== null ? progress * width : hoverX;
	const previewTime = scrubTime ?? hoverTime;
	// Bars spread edge to edge, so the pitch absorbs the leftover width.
	const pitch = count > 1 ? (width - barWidth) / (count - 1) : 1;
	const hoverIndex =
		hoverX !== null && canPlay ? (hoverX - barWidth / 2) / pitch : null;
	const playedBars = progress * count;
	const pending = !bars || status === "loading";
	const hoverPreview = canPlay && hoverX !== null && scrubTime === null;

	const renderBars = (layer: "base" | "hover" | "played") => (
		<div
			aria-hidden="true"
			className="absolute inset-0 flex items-center justify-between"
			style={{ gap: barGap }}
		>
			{Array.from({ length: count }, (_, index) => {
				const height = bars?.[index] ?? 0.18;
				const lift =
					hoverIndex !== null
						? Math.max(0, 1 - Math.abs(index - hoverIndex) / 4) * 0.18
						: 0;
				return (
					<span
						// Bars are positional; the index is their identity.
						key={index}
						data-slot={layer === "base" ? "waveform-player-bar" : undefined}
						data-played={
							layer === "base" && playedBars - index >= 1 ? "" : undefined
						}
						className={cn(
							"shrink-0 rounded-full transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
							layer === "played" && "bg-foreground",
							layer === "hover" &&
								"bg-muted-foreground/50 dark:bg-muted-foreground/55",
							layer === "base" &&
								"bg-muted-foreground/25 dark:bg-muted-foreground/30",
							pending && "animate-pulse motion-reduce:animate-none",
						)}
						style={{
							width: barWidth,
							height: `${height * 100}%`,
							transform: lift ? `scaleY(${1 + lift})` : undefined,
						}}
					/>
				);
			})}
		</div>
	);
	const showPreview = canPlay && previewX !== null && previewTime !== null;
	const elapsed = formatWaveformTime(shownTime);
	const total = formatWaveformTime(duration);

	return (
		<div
			data-slot="waveform-player"
			data-status={status}
			data-playing={playing ? "" : undefined}
			className={cn(
				"flex w-full min-w-0 items-center gap-3 rounded-2xl border border-border/70 bg-background p-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-border/80 dark:bg-card/40 dark:shadow-none",
				className,
			)}
			{...props}
		>
			{/* biome-ignore lint/a11y/useMediaCaption: captions belong to the host page's transcript */}
			<audio ref={audioRef} src={src} preload="metadata" className="hidden" />

			<button
				type="button"
				data-slot="waveform-player-toggle"
				// The label carries the state, so no aria-pressed: both together
				// would announce "Pause, pressed".
				aria-label={playing ? "Pause" : "Play"}
				disabled={!canPlay}
				onClick={() => setPlaying(!playing)}
				className="relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-foreground text-background outline-none transition-[transform,opacity] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.94] disabled:cursor-default disabled:opacity-40 disabled:active:scale-100 motion-reduce:transition-none"
			>
				{status === "loading" ? (
					<span
						aria-hidden="true"
						className="size-4 animate-spin rounded-full border-2 border-background/30 border-t-background motion-reduce:animate-none"
					/>
				) : (
					<AnimatePresence mode="popLayout" initial={false}>
						<motion.span
							key={playing ? "pause" : "play"}
							aria-hidden="true"
							initial={{ opacity: 0, scale: 0.6, filter: "blur(3px)" }}
							animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
							exit={{ opacity: 0, scale: 0.6, filter: "blur(3px)" }}
							transition={
								reducedMotion
									? { duration: 0 }
									: { type: "spring", duration: 0.25, bounce: 0 }
							}
							// JS-driven, so frame-stepped captures play it too.
							onUpdate={noop}
							className="grid place-items-center"
						>
							{playing ? (
								<PauseIcon className="size-4 fill-current" />
							) : (
								<PlayIcon className="size-4 translate-x-px fill-current" />
							)}
						</motion.span>
					</AnimatePresence>
				)}
			</button>

			<div className="flex min-w-0 flex-1 flex-col gap-1.5">
				<div
					ref={waveRef}
					role="slider"
					tabIndex={canPlay ? 0 : -1}
					aria-label={label}
					aria-disabled={!canPlay || undefined}
					aria-valuemin={0}
					aria-valuemax={Math.round(duration)}
					aria-valuenow={Math.round(shownTime)}
					aria-valuetext={`${elapsed} of ${total}`}
					data-slot="waveform-player-wave"
					data-scrubbing={scrubTime !== null ? "" : undefined}
					onPointerDown={onPointerDown}
					onPointerMove={onPointerMove}
					onPointerUp={endScrub}
					onPointerCancel={endScrub}
					onPointerLeave={() => {
						if (!scrubRef.current) setHoverX(null);
					}}
					onKeyDown={onKeyDown}
					className={cn(
						"relative h-10 w-full touch-none select-none outline-none before:pointer-events-none before:absolute before:-inset-x-1.5 before:-inset-y-1 before:rounded-lg before:content-[''] focus-visible:before:ring-3 focus-visible:before:ring-ring/50",
						canPlay ? "cursor-pointer" : "cursor-default",
					)}
				>
					{status === "error" ? (
						<div
							role="alert"
							className="absolute inset-0 flex items-center gap-2 text-muted-foreground text-xs"
						>
							<span className="truncate">Couldn't load audio.</span>
							<button
								type="button"
								onClick={retry}
								onPointerDown={(event) => event.stopPropagation()}
								data-slot="waveform-player-retry"
								className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-border/80 px-2 font-medium text-foreground outline-none transition-[background-color,transform] duration-150 ease-out hover:bg-muted/70 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
							>
								<RotateCwIcon aria-hidden="true" className="size-3" />
								Retry
							</button>
						</div>
					) : (
						<>
							{renderBars("base")}
							{/* Shades the bars up to the pointer, so a click's landing point reads first. */}
							<div
								aria-hidden="true"
								className="pointer-events-none absolute inset-0 transition-opacity duration-150 ease-out motion-reduce:transition-none"
								style={{
									opacity: hoverPreview ? 1 : 0,
									clipPath: `inset(0 ${Math.max(0, width - (hoverX ?? 0))}px 0 0)`,
								}}
							>
								{renderBars("hover")}
							</div>
							<motion.div
								aria-hidden="true"
								data-slot="waveform-player-played"
								className="pointer-events-none absolute inset-0"
								style={{ clipPath: playedClip }}
							>
								{renderBars("played")}
							</motion.div>
						</>
					)}

					{canPlay ? (
						<motion.span
							aria-hidden="true"
							data-slot="waveform-player-playhead"
							className="pointer-events-none absolute -inset-y-0.5 w-0.5 -translate-x-1/2 rounded-full bg-foreground"
							style={{ left: playheadLeft }}
						/>
					) : null}

					<AnimatePresence>
						{showPreview ? (
							<motion.span
								aria-hidden="true"
								data-slot="waveform-player-preview"
								initial={{ opacity: 0, y: 4, scale: 0.96 }}
								animate={{ opacity: 1, y: 0, scale: 1 }}
								exit={{ opacity: 0, y: 2, scale: 0.98 }}
								transition={
									reducedMotion
										? { duration: 0 }
										: { duration: 0.15, ease: [0.23, 1, 0.32, 1] }
								}
								onUpdate={noop}
								className="pointer-events-none absolute bottom-full mb-2 origin-bottom -translate-x-1/2 rounded-md bg-foreground px-1.5 py-0.5 font-medium text-[11px] text-background tabular-nums shadow-[0_4px_12px_-2px_rgba(0,0,0,0.18)]"
								style={{
									left: Math.min(width - 18, Math.max(18, previewX ?? 0)),
								}}
							>
								{formatWaveformTime(previewTime ?? 0)}
							</motion.span>
						) : null}
					</AnimatePresence>
				</div>

				<div className="flex items-center justify-between font-medium text-[11px] text-muted-foreground tabular-nums">
					<span data-slot="waveform-player-elapsed">
						{status === "loading" ? "Loading…" : elapsed}
					</span>
					<span data-slot="waveform-player-total">
						{status === "loading" || status === "error" ? "--:--" : total}
					</span>
				</div>
			</div>

			<button
				type="button"
				data-slot="waveform-player-speed"
				aria-label={`Playback speed ${speed}x`}
				onClick={cycleSpeed}
				disabled={status === "error"}
				className="h-7 w-11 shrink-0 cursor-pointer rounded-full bg-muted/70 font-semibold text-[11px] text-foreground tabular-nums outline-none transition-[background-color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.95] disabled:cursor-default disabled:opacity-40 motion-reduce:transition-none dark:bg-muted/50"
			>
				{speed}×
			</button>
		</div>
	);
}

function noop() {}
