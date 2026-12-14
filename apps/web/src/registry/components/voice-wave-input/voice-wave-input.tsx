"use client";

import { useTiks } from "@rexa-developer/tiks/react";
import {
	AudioLinesIcon,
	CircleAlertIcon,
	MicIcon,
	RotateCcwIcon,
	XIcon,
} from "lucide-react";
import {
	AnimatePresence,
	type MotionValue,
	motion,
	motionValue,
	useMotionValue,
	useMotionValueEvent,
	useReducedMotion,
	useReducedMotionConfig,
	useSpring,
	useTransform,
} from "motion/react";
import {
	type ChangeEvent,
	type HTMLAttributes,
	type KeyboardEvent,
	type MouseEvent,
	type PointerEvent,
	type ReactNode,
	type Ref,
	type RefObject,
	useCallback,
	useEffect,
	useId,
	useImperativeHandle,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

export type VoiceWaveInputMode = "hold" | "toggle";

export type VoiceWaveInputErrorKind =
	| "permission-denied"
	| "no-device"
	| "unsupported"
	| "start-failed"
	| "transcribe-failed";

export interface VoiceWaveInputError {
	kind: VoiceWaveInputErrorKind;
	/** The text shown under the field and announced to screen readers. */
	message: string;
	/** The original error, when there is one. */
	cause?: unknown;
}

export interface VoiceTranscriptDetails {
	/** How long the recording ran, in milliseconds. */
	durationMs: number;
	/** The recording's container and codec, for example `audio/webm;codecs=opus`. */
	mimeType: string;
	/** Aborted when the transcript is no longer wanted: the chip was removed, the value was reset, or the component unmounted. */
	signal: AbortSignal;
}

export interface VoiceWaveInputHandle {
	/** Starts recording, like pressing Enter on the mic button. */
	start: () => void;
	/** Stops recording and transcribes it. */
	stop: () => void;
	/** Stops recording and discards it. */
	cancel: () => void;
	/** Focuses the text field. */
	focus: () => void;
}

export interface VoiceWaveInputProps
	extends Omit<
		HTMLAttributes<HTMLDivElement>,
		"children" | "onChange" | "defaultValue" | "onError"
	> {
	/**
	 * Turns a recording into text. Receives the audio and returns the transcript, or a promise of it. Plug in any
	 * speech-to-text service here; the component doesn't ship one. Return an empty string when nothing was said.
	 */
	onTranscript: (
		audio: Blob,
		details: VoiceTranscriptDetails,
	) => Promise<string> | string;
	/** Controlled text: the transcripts and typed text, joined with spaces. */
	value?: string;
	/** Initial text when uncontrolled. */
	defaultValue?: string;
	/** Called with the full text whenever a transcript lands, is edited or removed, or the user types. */
	onValueChange?: (value: string) => void;
	/**
	 * `"hold"`: press and hold the mic to record, release to add, slide off to cancel.
	 * `"toggle"`: tap to start, tap again to add. Keyboard users always get toggle behaviour.
	 * @default "hold"
	 */
	mode?: VoiceWaveInputMode;
	/**
	 * Presses shorter than this don't record and show a hint instead, so a stray tap never sends audio.
	 * @default 250
	 */
	minHoldMs?: number;
	/**
	 * Recordings stop and transcribe on their own after this long.
	 * @default 60000
	 */
	maxDurationMs?: number;
	/**
	 * A medium impact when recording starts, a light tick on release, and a double tick on cancel, where the device supports it.
	 * @default true
	 */
	haptics?: boolean;
	/**
	 * Soft start and stop tones.
	 * @default false
	 */
	sound?: boolean;
	/**
	 * Placeholder for the empty field.
	 * @default "Ask anything"
	 */
	placeholder?: string;
	/**
	 * Accessible name of the text field.
	 * @default "Message"
	 */
	label?: string;
	/** Submits the text with a form under this name. */
	name?: string;
	/** Disables typing and recording. */
	disabled?: boolean;
	/** Helper text under the field while idle. Defaults to an instruction that matches `mode`. */
	hint?: ReactNode;
	/**
	 * Where the audio comes from. Defaults to the microphone through `getUserMedia`. Pass your own to pick a device,
	 * or `createSimulatedVoiceStream` to try the component without one. The component stops the stream's tracks when
	 * each recording ends.
	 */
	getStream?: () => Promise<MediaStream>;
	/** Called when the microphone can't start or a transcript fails. The message is also shown inline. */
	onError?: (error: VoiceWaveInputError) => void;
	/** Imperative `start`, `stop`, `cancel` and `focus`. */
	ref?: Ref<VoiceWaveInputHandle>;
}

/** Bars grow and settle on this spring, driven by the smoothed input level. */
const WAVE_SPRING = { type: "spring", stiffness: 380, damping: 28 } as const;
/** The transcript chip dropping into the field. */
const CHIP_SPRING = { type: "spring", stiffness: 300, damping: 30 } as const;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const COLLAPSE = { duration: 0.22, ease: EASE_OUT } as const;
const FADE = { duration: 0.14, ease: "easeOut" } as const;

const BAR_COUNT = 24;
const BAR_WIDTH = 3;
const BAR_GAP = 3;
const BAR_STEP = BAR_WIDTH + BAR_GAP;
const WAVE_WIDTH = BAR_COUNT * BAR_STEP - BAR_GAP;
/** Frames of level history; each bar reads one frame older than its left neighbour, so speech ripples out from the caret. */
const HISTORY_LENGTH = BAR_COUNT + 2;
const METER_SEGMENTS = 16;
/** The press is cancelled once the pointer is this far outside the mic button. */
const CANCEL_SLOP = 12;
/** Presses are ignored this long after a release, while the bars collapse and the chip drops in. */
const SETTLE_MS = 450;
const NOTICE_MS = 2400;
const CANCEL_HAPTIC = [
	{ duration: 14, intensity: 0.55 },
	{ delay: 70, duration: 14, intensity: 0.55 },
];

type Phase = "idle" | "pressing" | "recording" | "collapsing" | "cancelling";

type Segment =
	| { id: number; type: "text"; text: string }
	| {
			id: number;
			type: "voice";
			text: string;
			status: "pending" | "ready";
			audio?: Blob;
			durationMs?: number;
	  };

type Content = { segments: Segment[]; draft: string };

type Notice = {
	tone: "hint" | "info" | "error";
	text: string;
	retry?: () => void;
};

type Session = {
	token: number;
	via: "pointer" | "keyboard";
	stream?: MediaStream;
	ctx?: AudioContext;
	recorder?: MediaRecorder;
	chunks: Blob[];
	startedAt: number;
	frame?: number;
	maxTimer?: number;
	promoteTimer?: number;
};

type Press = {
	pointerId: number;
	startedAt: number;
};

let segmentIds = 0;
const nextId = () => {
	segmentIds += 1;
	return segmentIds;
};

/** Transcripts and typed text, joined into the field's value. Pending transcripts aren't part of it yet. */
function compose({ segments, draft }: Content) {
	return [
		...segments
			.filter(
				(segment) => segment.type === "text" || segment.status === "ready",
			)
			.map((segment) => segment.text),
		draft,
	]
		.map((part) => part.trim())
		.filter(Boolean)
		.join(" ");
}

/** Merges neighbouring typed text, and folds trailing typed text back into the draft. */
function normalize({ segments, draft }: Content): Content {
	const merged: Segment[] = [];
	for (const segment of segments) {
		const previous = merged.at(-1);
		if (segment.type === "text" && previous?.type === "text") {
			merged[merged.length - 1] = {
				...previous,
				text: `${previous.text} ${segment.text}`,
			};
		} else {
			merged.push(segment);
		}
	}
	const last = merged.at(-1);
	if (last?.type === "text") {
		merged.pop();
		return {
			segments: merged,
			draft: draft ? `${last.text} ${draft}` : last.text,
		};
	}
	return { segments: merged, draft };
}

function describeStartError(cause: unknown): VoiceWaveInputError {
	const name = cause instanceof DOMException ? cause.name : "";
	if (name === "NotAllowedError" || name === "SecurityError") {
		return {
			kind: "permission-denied",
			message:
				"Microphone access is blocked. Allow it in your browser's site settings, then retry.",
			cause,
		};
	}
	if (name === "NotFoundError" || name === "OverconstrainedError") {
		return {
			kind: "no-device",
			message: "No microphone found. Connect one, then retry.",
			cause,
		};
	}
	if (name === "NotReadableError") {
		return {
			kind: "start-failed",
			message: "The microphone is in use by another app.",
			cause,
		};
	}
	return {
		kind: "start-failed",
		message: "Couldn't start the microphone.",
		cause,
	};
}

function defaultGetStream() {
	if (
		typeof navigator === "undefined" ||
		!navigator.mediaDevices?.getUserMedia
	) {
		return Promise.reject(new Error("unsupported"));
	}
	return navigator.mediaDevices.getUserMedia({
		audio: {
			echoCancellation: true,
			noiseSuppression: true,
			autoGainControl: true,
		},
	});
}

function formatElapsed(ms: number) {
	const seconds = Math.floor(ms / 1000);
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function setAudioOutput(context: AudioContext) {
	if (context.state === "suspended") void context.resume().catch(() => {});
}

/**
 * A silent, speech-shaped audio stream for demos and tests: syllables of filtered noise and a low voiced tone,
 * grouped into words with pauses. Nothing is played out loud. Pass it as `getStream={async () => createSimulatedVoiceStream()}`.
 * Stopping its track closes its audio context.
 */
export function createSimulatedVoiceStream(seed = 7): MediaStream {
	const context = new AudioContext();
	setAudioOutput(context);
	const destination = context.createMediaStreamDestination();
	const envelope = context.createGain();
	envelope.gain.value = 0;
	envelope.connect(destination);

	const noise = context.createBufferSource();
	const buffer = context.createBuffer(
		1,
		context.sampleRate * 2,
		context.sampleRate,
	);
	const samples = buffer.getChannelData(0);
	for (let index = 0; index < samples.length; index += 1) {
		samples[index] = Math.random() * 2 - 1;
	}
	noise.buffer = buffer;
	noise.loop = true;
	const band = context.createBiquadFilter();
	band.type = "bandpass";
	band.frequency.value = 1400;
	band.Q.value = 0.7;
	noise.connect(band).connect(envelope);

	const voiced = context.createOscillator();
	voiced.type = "sawtooth";
	voiced.frequency.value = 130;
	const low = context.createBiquadFilter();
	low.type = "lowpass";
	low.frequency.value = 900;
	const voicedLevel = context.createGain();
	voicedLevel.gain.value = 0.6;
	voiced.connect(low).connect(voicedLevel).connect(envelope);

	let state = seed;
	const random = () => {
		state = (state * 16807) % 2147483647;
		return state / 2147483647;
	};
	let time = context.currentTime + 0.12;
	const end = time + 120;
	while (time < end) {
		const syllables = 2 + Math.floor(random() * 4);
		for (let index = 0; index < syllables; index += 1) {
			const length = 0.11 + random() * 0.16;
			const peak = 0.25 + random() * 0.65;
			envelope.gain.setTargetAtTime(peak, time, 0.025);
			voiced.frequency.setTargetAtTime(110 + random() * 70, time, 0.05);
			envelope.gain.setTargetAtTime(0.02, time + length, 0.035);
			time += length + 0.04 + random() * 0.07;
		}
		time += 0.16 + random() * 0.3;
	}
	noise.start();
	voiced.start();

	const stream = destination.stream;
	for (const track of stream.getAudioTracks()) {
		const stop = track.stop.bind(track);
		track.stop = () => {
			stop();
			void context.close().catch(() => {});
		};
	}
	return stream;
}

export function VoiceWaveInput({
	onTranscript,
	value,
	defaultValue = "",
	onValueChange,
	mode = "hold",
	minHoldMs = 250,
	maxDurationMs = 60_000,
	haptics = true,
	sound = false,
	placeholder = "Ask anything",
	label = "Message",
	name,
	disabled = false,
	hint,
	getStream,
	onError,
	ref,
	className,
	onKeyDown,
	...props
}: VoiceWaveInputProps) {
	// The OS setting, or <MotionConfig reducedMotion="always"> around the component.
	const prefersReducedMotion = useReducedMotion() ?? false;
	const configReducedMotion = useReducedMotionConfig() ?? false;
	const reducedMotion = prefersReducedMotion || configReducedMotion;
	const { trigger: haptic } = useWebHaptics();
	const { toggle: playToggle } = useTiks({
		volume: 0.25,
		respectReducedMotion: false,
	});
	const statusId = useId();
	const keyHintId = useId();

	const [content, setContent] = useState<Content>(() => ({
		segments: [],
		draft: value ?? defaultValue,
	}));
	const contentRef = useRef(content);
	const lastEmittedRef = useRef(compose(content));
	const [phase, setPhaseState] = useState<Phase>("idle");
	const phaseRef = useRef<Phase>("idle");
	const [outside, setOutside] = useState(false);
	const [via, setVia] = useState<Session["via"]>("pointer");
	const [elapsed, setElapsed] = useState(0);
	const [notice, setNotice] = useState<Notice | null>(null);
	const [announcement, setAnnouncement] = useState("");
	const [caretX, setCaretX] = useState(0);
	const [editingId, setEditingId] = useState<number | null>(null);
	/** A fresh set of bars for every recording, so the entrance always grows from the caret. */
	const [waveId, setWaveId] = useState(0);
	const outsideRef = useRef(false);

	const rootRef = useRef<HTMLDivElement>(null);
	const fieldRef = useRef<HTMLDivElement>(null);
	const laneRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const mirrorRef = useRef<HTMLSpanElement>(null);
	const micRef = useRef<HTMLButtonElement>(null);
	const sessionRef = useRef<Session | null>(null);
	const pressRef = useRef<Press | null>(null);
	const tokenRef = useRef(0);
	const settleUntilRef = useRef(0);
	const noticeTimerRef = useRef<number | undefined>(undefined);
	const phaseTimerRef = useRef<number | undefined>(undefined);
	const transcriptionsRef = useRef(new Map<number, AbortController>());
	const historyRef = useRef(new Float32Array(HISTORY_LENGTH));
	const level = useMotionValue(0);

	const latest = useRef({
		onTranscript,
		onValueChange,
		onError,
		getStream,
		haptics,
		sound,
		minHoldMs,
		maxDurationMs,
		mode,
	});
	latest.current = {
		onTranscript,
		onValueChange,
		onError,
		getStream,
		haptics,
		sound,
		minHoldMs,
		maxDurationMs,
		mode,
	};

	const setPhase = useCallback((next: Phase) => {
		phaseRef.current = next;
		setPhaseState(next);
	}, []);

	const announce = useCallback((text: string) => {
		// Clearing first makes a repeated message ("Cancelled" twice) announce again.
		setAnnouncement("");
		window.requestAnimationFrame(() => setAnnouncement(text));
	}, []);

	const showNotice = useCallback((next: Notice | null, sticky = false) => {
		window.clearTimeout(noticeTimerRef.current);
		setNotice(next);
		if (next && !sticky) {
			noticeTimerRef.current = window.setTimeout(
				() => setNotice(null),
				NOTICE_MS,
			);
		}
	}, []);

	const buzz = useCallback(
		(input: Parameters<typeof haptic>[0]) => {
			if (latest.current.haptics) void haptic(input);
		},
		[haptic],
	);

	const tone = useCallback(
		(on: boolean) => {
			if (latest.current.sound) playToggle(on);
		},
		[playToggle],
	);

	const apply = useCallback((next: Content, emit = true) => {
		contentRef.current = next;
		setContent(next);
		const composed = compose(next);
		if (emit && composed !== lastEmittedRef.current) {
			lastEmittedRef.current = composed;
			latest.current.onValueChange?.(composed);
		} else if (!emit) {
			lastEmittedRef.current = composed;
		}
	}, []);

	const abortTranscription = useCallback((id: number) => {
		transcriptionsRef.current.get(id)?.abort();
		transcriptionsRef.current.delete(id);
	}, []);

	// Controlled resets, for example clearing the field after submit, drop chips and pending transcripts.
	useEffect(() => {
		if (value === undefined || value === compose(contentRef.current)) return;
		for (const id of transcriptionsRef.current.keys()) abortTranscription(id);
		apply({ segments: [], draft: value }, false);
	}, [value, apply, abortTranscription]);

	const reportError = useCallback(
		(error: VoiceWaveInputError, retry?: () => void) => {
			showNotice({ tone: "error", text: error.message, retry }, true);
			announce(error.message);
			buzz("error");
			latest.current.onError?.(error);
		},
		[announce, buzz, showNotice],
	);

	/** Measures the end of the typed text, where the caret sits while dictating, so the bars grow out from under it. */
	const measureCaret = useCallback(() => {
		const field = fieldRef.current;
		const lane = laneRef.current;
		const input = inputRef.current;
		const mirror = mirrorRef.current;
		if (!field || !lane || !input || !mirror) return;
		const laneRect = lane.getBoundingClientRect();
		const scale = lane.offsetWidth ? laneRect.width / lane.offsetWidth : 1;
		const inputRect = input.getBoundingClientRect();
		// Transcripts land after the typed text, so the wave grows from its end.
		mirror.textContent = input.value;
		const x =
			(inputRect.left - laneRect.left) / scale +
			mirror.offsetWidth -
			input.scrollLeft -
			2;
		const max = Math.max(0, lane.offsetWidth - WAVE_WIDTH);
		setCaretX(Math.min(Math.max(0, x), max));
	}, []);

	const stopAudio = useCallback(
		(session: Session) => {
			if (session.frame) window.cancelAnimationFrame(session.frame);
			window.clearTimeout(session.maxTimer);
			window.clearTimeout(session.promoteTimer);
			for (const track of session.stream?.getTracks() ?? []) track.stop();
			if (session.ctx && session.ctx.state !== "closed") {
				void session.ctx.close().catch(() => {});
			}
			historyRef.current.fill(0);
			level.set(0);
		},
		[level],
	);

	const endPhaseAfter = useCallback(
		(ms: number) => {
			window.clearTimeout(phaseTimerRef.current);
			phaseTimerRef.current = window.setTimeout(() => {
				if (
					phaseRef.current === "collapsing" ||
					phaseRef.current === "cancelling"
				) {
					setPhase("idle");
				}
			}, ms);
		},
		[setPhase],
	);

	const transcribe = useCallback(
		async (id: number, audio: Blob, durationMs: number) => {
			const controller = new AbortController();
			transcriptionsRef.current.set(id, controller);
			const settle = (next: Content | null, message?: string) => {
				if (controller.signal.aborted) return;
				transcriptionsRef.current.delete(id);
				if (next) apply(normalize(next));
				if (message) announce(message);
			};
			try {
				const text = (
					await latest.current.onTranscript(audio, {
						durationMs,
						mimeType: audio.type,
						signal: controller.signal,
					})
				).trim();
				const current = contentRef.current;
				if (!text) {
					settle(
						{
							...current,
							segments: current.segments.filter((segment) => segment.id !== id),
						},
						"Didn't catch that",
					);
					if (!controller.signal.aborted) {
						showNotice({ tone: "info", text: "Didn't catch that. Try again." });
					}
					return;
				}
				settle(
					{
						...current,
						segments: current.segments.map((segment) =>
							segment.id === id && segment.type === "voice"
								? { id, type: "voice", text, status: "ready" }
								: segment,
						),
					},
					`Transcript added: ${text}`,
				);
			} catch (cause) {
				if (controller.signal.aborted) return;
				const current = contentRef.current;
				settle({
					...current,
					segments: current.segments.filter((segment) => segment.id !== id),
				});
				reportError(
					{
						kind: "transcribe-failed",
						message: "Couldn't transcribe that recording.",
						cause,
					},
					() => {
						showNotice(null);
						const retryId = nextId();
						const now = contentRef.current;
						apply({
							...now,
							segments: [
								...now.segments,
								{ id: retryId, type: "voice", text: "", status: "pending" },
							],
						});
						announce("Transcribing");
						void transcribe(retryId, audio, durationMs);
					},
				);
			}
		},
		[announce, apply, reportError, showNotice],
	);

	const finish = useCallback(
		(outcome: "commit" | "cancel" | "discard") => {
			const session = sessionRef.current;
			if (!session) return;
			sessionRef.current = null;
			pressRef.current = null;
			tokenRef.current += 1;
			outsideRef.current = false;
			setOutside(false);
			const recorder = session.recorder;
			const durationMs = performance.now() - session.startedAt;
			const wasRecording = phaseRef.current === "recording";

			if (outcome === "commit" && recorder && wasRecording) {
				settleUntilRef.current = performance.now() + SETTLE_MS;
				const id = nextId();
				const current = contentRef.current;
				const draft = current.draft.trim();
				// Typed text stays where it is; the transcript lands after it, where the caret was.
				apply({
					segments: [
						...current.segments,
						...(draft
							? [{ id: nextId(), type: "text" as const, text: draft }]
							: []),
						{ id, type: "voice", text: "", status: "pending" },
					],
					draft: "",
				});
				recorder.addEventListener(
					"stop",
					() => {
						const audio = new Blob(session.chunks, {
							type: recorder.mimeType || "audio/webm",
						});
						void transcribe(id, audio, durationMs);
					},
					{ once: true },
				);
				if (recorder.state !== "inactive") recorder.stop();
				stopAudio(session);
				setPhase(reducedMotion ? "idle" : "collapsing");
				if (!reducedMotion) endPhaseAfter(COLLAPSE.duration * 1000 + 40);
				buzz("light");
				tone(false);
				announce("Transcribing");
				showNotice(null);
				return;
			}

			if (recorder && recorder.state !== "inactive") recorder.stop();
			stopAudio(session);

			if (outcome === "cancel" && wasRecording) {
				setPhase(reducedMotion ? "idle" : "cancelling");
				if (!reducedMotion) endPhaseAfter(220);
				buzz(CANCEL_HAPTIC);
				tone(false);
				announce("Cancelled");
				showNotice({ tone: "info", text: "Cancelled. Nothing was added." });
				return;
			}

			setPhase("idle");
			if (outcome !== "cancel") {
				const text =
					latest.current.mode === "toggle"
						? "Tap the mic to dictate."
						: "Hold the mic to dictate.";
				showNotice({ tone: "hint", text });
				announce(text);
			}
		},
		[
			announce,
			apply,
			buzz,
			endPhaseAfter,
			reducedMotion,
			setPhase,
			showNotice,
			stopAudio,
			tone,
			transcribe,
		],
	);

	const promote = useCallback(() => {
		if (!sessionRef.current || phaseRef.current !== "pressing") return;
		measureCaret();
		setPhase("recording");
		buzz("medium");
		tone(true);
		announce("Recording");
	}, [announce, buzz, measureCaret, setPhase, tone]);

	/** Asks for the microphone again without recording, so the next press works. */
	const retryMic = useCallback(() => {
		showNotice({ tone: "info", text: "Checking the microphone…" }, true);
		const getAudio = latest.current.getStream ?? defaultGetStream;
		getAudio().then(
			(stream) => {
				for (const track of stream.getTracks()) track.stop();
				const text =
					latest.current.mode === "toggle"
						? "Microphone ready. Tap the mic to dictate."
						: "Microphone ready. Hold the mic to dictate.";
				showNotice({ tone: "info", text });
				announce(text);
			},
			(cause) => {
				const error = describeStartError(cause);
				reportError(error, retryMic);
			},
		);
	}, [announce, reportError, showNotice]);

	const begin = useCallback(
		(source: Session["via"]) => {
			if (disabled || sessionRef.current) return;
			if (phaseRef.current !== "idle") return;
			if (performance.now() < settleUntilRef.current) return;

			const token = tokenRef.current + 1;
			tokenRef.current = token;
			const session: Session = {
				token,
				via: source,
				chunks: [],
				startedAt: performance.now(),
			};
			sessionRef.current = session;
			setVia(source);
			setWaveId((id) => id + 1);
			showNotice(null);
			setElapsed(0);

			if (
				typeof MediaRecorder === "undefined" ||
				typeof AudioContext === "undefined"
			) {
				sessionRef.current = null;
				reportError({
					kind: "unsupported",
					message: "This browser can't record audio.",
				});
				return;
			}

			// Created inside the press so Safari lets it run.
			const ctx = new AudioContext();
			setAudioOutput(ctx);
			session.ctx = ctx;

			if (source === "pointer") {
				setPhase("pressing");
				session.promoteTimer = window.setTimeout(
					promote,
					latest.current.minHoldMs,
				);
			} else {
				measureCaret();
				setPhase("recording");
				buzz("medium");
				tone(true);
				announce("Recording");
			}

			const getAudio = latest.current.getStream ?? defaultGetStream;
			getAudio().then(
				(stream) => {
					if (tokenRef.current !== token || sessionRef.current !== session) {
						for (const track of stream.getTracks()) track.stop();
						return;
					}
					session.stream = stream;
					let recorder: MediaRecorder;
					try {
						recorder = new MediaRecorder(stream);
					} catch (cause) {
						finish("cancel");
						reportError({
							kind: "unsupported",
							message: "This browser can't record audio.",
							cause,
						});
						return;
					}
					recorder.addEventListener("dataavailable", (event) => {
						if (event.data.size) session.chunks.push(event.data);
					});
					recorder.start();
					session.recorder = recorder;

					const analyser = ctx.createAnalyser();
					analyser.fftSize = 1024;
					ctx.createMediaStreamSource(stream).connect(analyser);
					const samples = new Float32Array(analyser.fftSize);
					const history = historyRef.current;
					let smoothed = 0;
					const tick = () => {
						analyser.getFloatTimeDomainData(samples);
						let sum = 0;
						for (const sample of samples) sum += sample * sample;
						const rms = Math.sqrt(sum / samples.length);
						const db = 20 * Math.log10(Math.max(rms, 1e-5));
						const target = Math.min(1, Math.max(0, (db + 58) / 46));
						// Fast attack, slow release: syllables register at once and fade like speech.
						smoothed += (target - smoothed) * (target > smoothed ? 0.5 : 0.12);
						history.copyWithin(1, 0);
						history[0] = smoothed;
						level.set(smoothed);
						session.frame = window.requestAnimationFrame(tick);
					};
					session.frame = window.requestAnimationFrame(tick);
					session.maxTimer = window.setTimeout(
						() => finish("commit"),
						latest.current.maxDurationMs,
					);
				},
				(cause) => {
					if (tokenRef.current !== token || sessionRef.current !== session)
						return;
					sessionRef.current = null;
					pressRef.current = null;
					stopAudio(session);
					setPhase("idle");
					const error =
						cause instanceof Error && cause.message === "unsupported"
							? {
									kind: "unsupported" as const,
									message: "This browser can't record audio here.",
									cause,
								}
							: describeStartError(cause);
					reportError(
						error,
						error.kind === "unsupported" ? undefined : retryMic,
					);
				},
			);
		},
		[
			announce,
			buzz,
			disabled,
			finish,
			level,
			measureCaret,
			promote,
			reportError,
			retryMic,
			setPhase,
			showNotice,
			stopAudio,
			tone,
		],
	);

	// Recording timer.
	useEffect(() => {
		if (phase !== "recording") return;
		const startedAt = sessionRef.current?.startedAt ?? performance.now();
		setElapsed(performance.now() - startedAt);
		const timer = window.setInterval(
			() => setElapsed(performance.now() - startedAt),
			250,
		);
		return () => window.clearInterval(timer);
	}, [phase]);

	// Leaving the tab or window mid-recording cancels it; nobody is holding the button anymore.
	useEffect(() => {
		if (phase !== "recording" && phase !== "pressing") return;
		const stop = () => finish("cancel");
		const onVisibility = () => {
			if (document.visibilityState === "hidden") stop();
		};
		window.addEventListener("blur", stop);
		document.addEventListener("visibilitychange", onVisibility);
		return () => {
			window.removeEventListener("blur", stop);
			document.removeEventListener("visibilitychange", onVisibility);
		};
	}, [phase, finish]);

	// Unmount: release the microphone and drop in-flight transcripts.
	useEffect(() => {
		const transcriptions = transcriptionsRef.current;
		return () => {
			const session = sessionRef.current;
			sessionRef.current = null;
			tokenRef.current += 1;
			if (session) {
				if (session.recorder && session.recorder.state !== "inactive") {
					session.recorder.stop();
				}
				stopAudio(session);
			}
			for (const controller of transcriptions.values()) controller.abort();
			transcriptions.clear();
			window.clearTimeout(noticeTimerRef.current);
			window.clearTimeout(phaseTimerRef.current);
		};
	}, [stopAudio]);

	useEffect(() => {
		if (disabled && sessionRef.current) finish("cancel");
	}, [disabled, finish]);

	useImperativeHandle(
		ref,
		() => ({
			start: () => begin("keyboard"),
			stop: () => finish("commit"),
			cancel: () => finish("cancel"),
			focus: () => inputRef.current?.focus(),
		}),
		[begin, finish],
	);

	const toggle = () => {
		if (sessionRef.current) {
			finish(phaseRef.current === "recording" ? "commit" : "discard");
		} else {
			begin("keyboard");
		}
	};

	const onMicPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
		if (mode !== "hold" || disabled) return;
		if (event.pointerType === "mouse" && event.button !== 0) return;
		// Keep the caret in the text field and stop touch selection or callouts.
		event.preventDefault();
		if (sessionRef.current || performance.now() < settleUntilRef.current)
			return;
		try {
			// Keeps move and up events coming when the finger slides off to cancel.
			event.currentTarget.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic or already-released pointers can't be captured; the gesture still works over the button.
		}
		pressRef.current = {
			pointerId: event.pointerId,
			startedAt: performance.now(),
		};
		outsideRef.current = false;
		setOutside(false);
		begin("pointer");
	};

	const onMicPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
		const press = pressRef.current;
		if (!press || press.pointerId !== event.pointerId) return;
		const rect = event.currentTarget.getBoundingClientRect();
		const isOutside =
			event.clientX < rect.left - CANCEL_SLOP ||
			event.clientX > rect.right + CANCEL_SLOP ||
			event.clientY < rect.top - CANCEL_SLOP ||
			event.clientY > rect.bottom + CANCEL_SLOP;
		if (isOutside === outsideRef.current) return;
		outsideRef.current = isOutside;
		setOutside(isOutside);
		if (phaseRef.current === "recording") buzz("selection");
	};

	const onMicPointerUp = (event: PointerEvent<HTMLButtonElement>) => {
		const press = pressRef.current;
		if (!press || press.pointerId !== event.pointerId) return;
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}
		if (phaseRef.current !== "recording") {
			finish("discard");
		} else if (outsideRef.current) {
			finish("cancel");
		} else {
			finish("commit");
		}
	};

	const onMicPointerCancel = (event: PointerEvent<HTMLButtonElement>) => {
		const press = pressRef.current;
		if (!press || press.pointerId !== event.pointerId) return;
		finish(phaseRef.current === "recording" ? "cancel" : "discard");
	};

	const onMicClick = (event: MouseEvent<HTMLButtonElement>) => {
		if (disabled) return;
		// detail is 0 for Enter, Space and assistive technology; pointers are handled by the hold gesture,
		// except that a click also stops a recording started from the keyboard.
		if (
			mode === "toggle" ||
			event.detail === 0 ||
			sessionRef.current?.via === "keyboard"
		) {
			toggle();
		}
	};

	const onRootKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		onKeyDown?.(event);
		if (event.defaultPrevented) return;
		if (event.key === "Escape" && sessionRef.current) {
			event.preventDefault();
			event.stopPropagation();
			finish(phaseRef.current === "recording" ? "cancel" : "discard");
		}
	};

	const segments = content.segments;
	const lastVoiceIndex = segments.findLastIndex(
		(segment) => segment.type === "voice",
	);

	const focusChip = (index: number) => {
		const chips = rootRef.current?.querySelectorAll<HTMLElement>(
			'[data-slot="voice-wave-input-chip-text"]',
		);
		chips?.item(index)?.focus();
	};

	const voiceIndexOf = (id: number) =>
		segments
			.filter((segment) => segment.type === "voice")
			.findIndex((segment) => segment.id === id);

	const removeChip = (id: number, refocus: boolean) => {
		abortTranscription(id);
		const position = voiceIndexOf(id);
		const current = contentRef.current;
		apply(
			normalize({
				...current,
				segments: current.segments.filter((segment) => segment.id !== id),
			}),
		);
		announce("Transcript removed");
		if (refocus) {
			window.requestAnimationFrame(() => {
				if (position > 0) focusChip(position - 1);
				else inputRef.current?.focus();
			});
		}
	};

	const updateChip = (id: number, text: string, refocus: boolean) => {
		const trimmed = text.trim();
		if (!trimmed) {
			removeChip(id, refocus);
			return;
		}
		const current = contentRef.current;
		apply({
			...current,
			segments: current.segments.map((segment) =>
				segment.id === id && segment.type === "voice"
					? { ...segment, text: trimmed }
					: segment,
			),
		});
	};

	const onDraftChange = (event: ChangeEvent<HTMLInputElement>) => {
		apply({ ...contentRef.current, draft: event.target.value });
	};

	const onDraftKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		const input = event.currentTarget;
		const atStart = input.selectionStart === 0 && input.selectionEnd === 0;
		if (!atStart || lastVoiceIndex < 0) return;
		if (event.key === "Backspace" || event.key === "ArrowLeft") {
			const last = segments.at(-1);
			if (last?.type === "voice") {
				event.preventDefault();
				focusChip(voiceIndexOf(last.id));
			}
		}
	};

	const recording = phase === "recording" || phase === "pressing";
	const showWave =
		phase === "recording" || phase === "collapsing" || phase === "cancelling";
	const pressed = recording;
	const hasPending = segments.some(
		(segment) => segment.type === "voice" && segment.status === "pending",
	);
	const composed = compose(content);

	let status: ReactNode;
	let statusTone: "muted" | "active" | "danger" = "muted";
	if (notice?.tone === "error") {
		statusTone = "danger";
		status = (
			<>
				<CircleAlertIcon aria-hidden className="size-3.5 shrink-0" />
				<span className="min-w-0">{notice.text}</span>
				{notice.retry ? (
					<button
						type="button"
						onClick={notice.retry}
						className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-foreground underline-offset-2 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
					>
						<RotateCcwIcon aria-hidden className="size-3" />
						Retry
					</button>
				) : null}
			</>
		);
	} else if (phase === "recording") {
		statusTone = outside ? "danger" : "active";
		status = outside
			? "Release to cancel"
			: via === "pointer"
				? "Release to add · slide away to cancel"
				: mode === "toggle"
					? "Tap the mic to add · Esc to cancel"
					: "Press Enter to add · Esc to cancel";
	} else if (notice) {
		status = notice.text;
	} else if (hasPending) {
		status = "Transcribing…";
	} else {
		status =
			hint ??
			(mode === "toggle"
				? "Tap the mic to dictate"
				: "Hold the mic to dictate");
	}

	return (
		<div
			ref={rootRef}
			data-slot="voice-wave-input"
			data-state={phase}
			data-disabled={disabled ? "" : undefined}
			className={cn("flex w-full flex-col gap-1.5", className)}
			onKeyDown={onRootKeyDown}
			{...props}
		>
			<div
				ref={fieldRef}
				data-slot="voice-wave-input-field"
				className={cn(
					"relative flex items-center gap-2 rounded-2xl border bg-background py-2 pr-2 pl-3.5 shadow-xs transition-[border-color,box-shadow] duration-150",
					"focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30",
					notice?.tone === "error" && "border-destructive/60",
					disabled && "opacity-60",
				)}
				onPointerDown={(event) => {
					if (event.target === event.currentTarget) {
						event.preventDefault();
						inputRef.current?.focus();
					}
				}}
			>
				<div className="relative flex min-w-0 flex-1 flex-col">
					<div className="flex min-h-8 flex-wrap items-center gap-x-1.5 gap-y-1">
						<AnimatePresence initial={false} mode="popLayout">
							{segments.map((segment) =>
								segment.type === "text" ? (
									<motion.span
										key={segment.id}
										layout={reducedMotion ? false : "position"}
										transition={CHIP_SPRING}
										data-slot="voice-wave-input-text"
										className="min-w-0 whitespace-pre-wrap break-words text-[15px] text-foreground leading-7"
									>
										{segment.text}
									</motion.span>
								) : (
									<TranscriptChip
										key={segment.id}
										segment={segment}
										editing={editingId === segment.id}
										reducedMotion={reducedMotion}
										disabled={disabled}
										onEditStart={() => setEditingId(segment.id)}
										onEditEnd={(text, refocus) => {
											setEditingId(null);
											if (text !== undefined) {
												updateChip(segment.id, text, refocus);
											}
											// Blurring to somewhere else keeps focus there.
											if (!refocus) return;
											window.requestAnimationFrame(() => {
												const position = voiceIndexOf(segment.id);
												if (position >= 0) focusChip(position);
											});
										}}
										onRemove={(refocus) => removeChip(segment.id, refocus)}
										onNavigate={(direction) => {
											const position = voiceIndexOf(segment.id);
											const total = segments.filter(
												(item) => item.type === "voice",
											).length;
											const next = position + direction;
											if (next >= 0 && next < total) focusChip(next);
											else if (next >= total) inputRef.current?.focus();
										}}
									/>
								),
							)}
						</AnimatePresence>
						<motion.div
							layout={reducedMotion ? false : "position"}
							transition={CHIP_SPRING}
							className="relative flex min-w-[4rem] flex-1"
						>
							<input
								ref={inputRef}
								data-slot="voice-wave-input-input"
								type="text"
								aria-label={label}
								aria-describedby={statusId}
								autoComplete="off"
								value={content.draft}
								placeholder={segments.length ? undefined : placeholder}
								disabled={disabled}
								onChange={onDraftChange}
								onKeyDown={onDraftKeyDown}
								className="h-7 w-full min-w-0 bg-transparent p-0 text-[15px] text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
							/>
							<span
								ref={mirrorRef}
								aria-hidden
								className="pointer-events-none invisible absolute top-0 left-0 whitespace-pre text-[15px]"
							/>
						</motion.div>
					</div>
					<div
						ref={laneRef}
						aria-hidden
						data-slot="voice-wave-input-wave"
						className="relative h-6"
					>
						{showWave ? (
							reducedMotion ? (
								<LevelMeter level={level} left={caretX} danger={outside} />
							) : (
								<WaveBars
									key={waveId}
									phase={phase}
									left={caretX}
									history={historyRef}
									danger={outside}
								/>
							)
						) : null}
					</div>
				</div>

				<MicButton
					ref={micRef}
					mode={mode}
					pressed={pressed}
					active={phase === "recording"}
					outside={outside && phase === "recording"}
					disabled={disabled}
					level={level}
					reducedMotion={reducedMotion}
					describedBy={keyHintId}
					onPointerDown={onMicPointerDown}
					onPointerMove={onMicPointerMove}
					onPointerUp={onMicPointerUp}
					onPointerCancel={onMicPointerCancel}
					onClick={onMicClick}
				/>
			</div>

			<div
				id={statusId}
				data-slot="voice-wave-input-status"
				className={cn(
					"flex min-h-5 items-center gap-1.5 px-3.5 text-xs transition-colors duration-150",
					statusTone === "muted" && "text-muted-foreground",
					statusTone === "active" && "text-foreground",
					statusTone === "danger" && "text-destructive",
				)}
			>
				<span className="flex min-w-0 flex-1 items-center gap-1.5">
					{status}
				</span>
				{phase === "recording" ? (
					<span className="shrink-0 font-medium tabular-nums">
						{formatElapsed(elapsed)}
					</span>
				) : null}
			</div>

			<span id={keyHintId} className="sr-only">
				{mode === "hold"
					? "Press and hold to record, release to add the transcript. Or press Enter to start and Enter again to stop. Escape cancels."
					: "Press to start recording and again to add the transcript. Escape cancels."}
			</span>
			<span role="status" aria-live="polite" className="sr-only">
				{announcement}
			</span>
			{name ? <input type="hidden" name={name} value={composed} /> : null}
		</div>
	);
}

interface WaveBarsProps {
	phase: Phase;
	left: number;
	history: RefObject<Float32Array>;
	danger: boolean;
}

function WaveBars({ phase, left, history, danger }: WaveBarsProps) {
	const [targets] = useState(() =>
		Array.from({ length: BAR_COUNT }, () => motionValue(0.12)),
	);
	const collapsing = phase === "collapsing";
	const cancelling = phase === "cancelling";

	useEffect(() => {
		if (phase !== "recording") {
			for (const target of targets) target.set(0.12);
			return;
		}
		let frame = 0;
		const tick = (time: number) => {
			const levels = history.current;
			for (let index = 0; index < BAR_COUNT; index += 1) {
				// Bars near the caret read newer, louder frames; the wave tapers to the right.
				const sample = levels[index] ?? 0;
				const taper = 1 - (index / (BAR_COUNT - 1)) * 0.5;
				const wobble =
					0.72 +
					0.28 *
						Math.sin(time * 0.009 * (1 + (index % 5) * 0.21) + index * 1.7);
				targets[index]?.set(
					0.12 + 0.88 * Math.min(1, sample * taper * wobble * 1.6),
				);
			}
			frame = window.requestAnimationFrame(tick);
		};
		frame = window.requestAnimationFrame(tick);
		return () => window.cancelAnimationFrame(frame);
	}, [phase, history, targets]);

	const center = (BAR_COUNT - 1) / 2;

	return (
		<motion.div
			className="absolute inset-y-0 flex items-center"
			style={{
				left,
				width: WAVE_WIDTH,
				gap: BAR_GAP,
				transformOrigin: "left center",
			}}
			initial={{ opacity: 0, scaleX: 0.35 }}
			animate={
				cancelling
					? {
							opacity: 0,
							x: -40,
							scaleX: 1,
							transition: { duration: 0.2, ease: EASE_OUT },
						}
					: {
							opacity: 1,
							x: 0,
							scaleX: 1,
							transition: { duration: 0.24, ease: EASE_OUT },
						}
			}
		>
			{targets.map((target, index) => (
				<WaveBar
					key={index}
					target={target}
					danger={danger}
					collapseTo={collapsing ? (center - index) * BAR_STEP : null}
				/>
			))}
		</motion.div>
	);
}

function WaveBar({
	target,
	danger,
	collapseTo,
}: {
	target: MotionValue<number>;
	danger: boolean;
	collapseTo: number | null;
}) {
	const scaleY = useSpring(target, WAVE_SPRING);
	return (
		<motion.span
			className={cn(
				"block h-5 shrink-0 rounded-full transition-colors duration-150",
				danger ? "bg-destructive" : "bg-foreground/85",
			)}
			style={{ width: BAR_WIDTH, scaleY }}
			animate={
				collapseTo === null
					? { x: 0, opacity: 1 }
					: { x: collapseTo, opacity: 0, transition: COLLAPSE }
			}
		/>
	);
}

/** Reduced motion: a stepped level meter instead of moving bars. */
function LevelMeter({
	level,
	left,
	danger,
}: {
	level: MotionValue<number>;
	left: number;
	danger: boolean;
}) {
	const [lit, setLit] = useState(0);
	useMotionValueEvent(level, "change", (latest) =>
		setLit(Math.round(latest * METER_SEGMENTS)),
	);
	return (
		<div
			className="absolute inset-y-0 flex items-center gap-[3px]"
			style={{ left, width: WAVE_WIDTH }}
		>
			{Array.from({ length: METER_SEGMENTS }, (_, index) => (
				<span
					key={index}
					className={cn(
						"h-2 flex-1 rounded-[2px]",
						index < lit
							? danger
								? "bg-destructive"
								: "bg-foreground/80"
							: "bg-foreground/12",
					)}
				/>
			))}
		</div>
	);
}

interface MicButtonProps {
	ref: Ref<HTMLButtonElement>;
	mode: VoiceWaveInputMode;
	pressed: boolean;
	active: boolean;
	outside: boolean;
	disabled: boolean;
	level: MotionValue<number>;
	reducedMotion: boolean;
	describedBy: string;
	onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
	onPointerMove: (event: PointerEvent<HTMLButtonElement>) => void;
	onPointerUp: (event: PointerEvent<HTMLButtonElement>) => void;
	onPointerCancel: (event: PointerEvent<HTMLButtonElement>) => void;
	onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}

function MicButton({
	ref,
	mode,
	pressed,
	active,
	outside,
	disabled,
	level,
	reducedMotion,
	describedBy,
	...handlers
}: MicButtonProps) {
	const smoothed = useSpring(level, WAVE_SPRING);
	const ringScale = useTransform(smoothed, [0, 1], [1, 1.35]);
	const ringOpacity = useTransform(smoothed, [0, 0.05, 1], [0, 0.6, 0.9]);

	return (
		<div className="relative size-10 shrink-0 self-center">
			{active && !reducedMotion ? (
				<motion.span
					aria-hidden
					className={cn(
						"absolute inset-0 rounded-full",
						outside ? "bg-destructive/25" : "bg-foreground/15",
					)}
					style={{ scale: ringScale, opacity: ringOpacity }}
				/>
			) : null}
			<motion.button
				ref={ref}
				type="button"
				data-slot="voice-wave-input-mic"
				data-state={outside ? "cancel" : pressed ? "recording" : "idle"}
				aria-label={mode === "hold" ? "Hold to dictate" : "Dictate"}
				aria-pressed={pressed}
				aria-describedby={describedBy}
				disabled={disabled}
				onContextMenu={(event) => event.preventDefault()}
				onKeyDown={(event) => {
					// A held Enter would otherwise start and stop on key repeat.
					if (event.repeat && (event.key === "Enter" || event.key === " ")) {
						event.preventDefault();
					}
				}}
				className={cn(
					"relative flex size-10 touch-none select-none items-center justify-center rounded-full outline-none transition-colors duration-150 [-webkit-touch-callout:none]",
					"focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed",
					outside
						? "bg-destructive text-white"
						: pressed
							? "bg-foreground text-background"
							: "bg-muted text-foreground hover:bg-accent",
				)}
				animate={{ scale: pressed && !reducedMotion ? 0.94 : 1 }}
				transition={{ type: "spring", stiffness: 500, damping: 30 }}
				{...handlers}
			>
				<AnimatePresence initial={false} mode="popLayout">
					<motion.span
						key={outside ? "cancel" : "mic"}
						className="flex"
						initial={
							reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.6 }
						}
						animate={{ opacity: 1, scale: 1 }}
						exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
						transition={{ duration: 0.12, ease: EASE_OUT }}
					>
						{outside ? (
							<XIcon aria-hidden className="size-[18px]" />
						) : (
							<MicIcon aria-hidden className="size-[18px]" />
						)}
					</motion.span>
				</AnimatePresence>
			</motion.button>
		</div>
	);
}

interface TranscriptChipProps {
	segment: Extract<Segment, { type: "voice" }>;
	editing: boolean;
	reducedMotion: boolean;
	disabled: boolean;
	onEditStart: () => void;
	/** `text` is undefined when the edit was abandoned with Escape. `refocus` is true when it ended from the keyboard. */
	onEditEnd: (text: string | undefined, refocus: boolean) => void;
	/** `refocus` moves focus to the previous chip, or the text field, once the chip is gone. */
	onRemove: (refocus: boolean) => void;
	onNavigate: (direction: -1 | 1) => void;
}

function TranscriptChip({
	segment,
	editing,
	reducedMotion,
	disabled,
	onEditStart,
	onEditEnd,
	onRemove,
	onNavigate,
	ref,
}: TranscriptChipProps & { ref?: Ref<HTMLSpanElement> }) {
	const pending = segment.status === "pending";
	const [draft, setDraft] = useState(segment.text);
	const editRef = useRef<HTMLInputElement>(null);
	const doneRef = useRef(false);

	useLayoutEffect(() => {
		if (!editing) return;
		doneRef.current = false;
		setDraft(segment.text);
		editRef.current?.focus();
		editRef.current?.select();
	}, [editing, segment.text]);

	const end = (text: string | undefined, refocus: boolean) => {
		if (doneRef.current) return;
		doneRef.current = true;
		onEditEnd(text, refocus);
	};

	return (
		<motion.span
			ref={ref}
			role="group"
			aria-label={
				pending ? "Transcribing recording" : `Transcript: ${segment.text}`
			}
			aria-busy={pending || undefined}
			data-slot="voice-wave-input-chip"
			data-state={pending ? "pending" : editing ? "editing" : "ready"}
			layout={reducedMotion ? false : "position"}
			initial={
				reducedMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.92 }
			}
			animate={{ opacity: 1, y: 0, scale: 1 }}
			exit={
				reducedMotion
					? { opacity: 0, transition: FADE }
					: {
							opacity: 0,
							scale: 0.9,
							transition: { duration: 0.14, ease: EASE_OUT },
						}
			}
			transition={reducedMotion ? FADE : CHIP_SPRING}
			className={cn(
				"inline-flex h-7 max-w-full items-center gap-1 rounded-lg pr-0.5 pl-2 text-sm",
				"bg-muted text-foreground ring-1 ring-border ring-inset dark:bg-muted/70",
			)}
		>
			<AudioLinesIcon
				aria-hidden
				className="size-3.5 shrink-0 text-muted-foreground"
			/>
			{pending ? (
				<ShimmerText reducedMotion={reducedMotion}>Transcribing…</ShimmerText>
			) : editing ? (
				<span className="inline-grid min-w-[2ch] max-w-[16rem]">
					<span
						aria-hidden
						className="invisible col-start-1 row-start-1 whitespace-pre px-0.5"
					>
						{draft || " "}
					</span>
					<input
						ref={editRef}
						aria-label="Edit transcript"
						value={draft}
						onChange={(event) => setDraft(event.target.value)}
						onBlur={() => end(draft, false)}
						onKeyDown={(event) => {
							if (event.key === "Enter") {
								event.preventDefault();
								end(draft, true);
							} else if (event.key === "Escape") {
								event.preventDefault();
								event.stopPropagation();
								end(undefined, true);
							}
						}}
						className="col-start-1 row-start-1 w-full min-w-0 rounded-[4px] bg-background px-0.5 outline-none ring-1 ring-ring/40"
					/>
				</span>
			) : (
				<button
					type="button"
					data-slot="voice-wave-input-chip-text"
					aria-label={`Edit transcript: ${segment.text}`}
					disabled={disabled}
					onClick={onEditStart}
					onKeyDown={(event) => {
						if (event.key === "Backspace" || event.key === "Delete") {
							event.preventDefault();
							onRemove(true);
						} else if (event.key === "ArrowLeft") {
							event.preventDefault();
							onNavigate(-1);
						} else if (event.key === "ArrowRight") {
							event.preventDefault();
							onNavigate(1);
						}
					}}
					className="max-w-[16rem] truncate rounded-[4px] px-0.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
				>
					{segment.text}
				</button>
			)}
			<button
				type="button"
				aria-label="Remove transcript"
				disabled={disabled}
				onClick={() => onRemove(true)}
				className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
			>
				<XIcon aria-hidden className="size-3.5" />
			</button>
		</motion.span>
	);
}

function ShimmerText({
	children,
	reducedMotion,
}: {
	children: ReactNode;
	reducedMotion: boolean;
}) {
	if (reducedMotion) {
		return <span className="px-0.5 text-muted-foreground">{children}</span>;
	}
	return (
		<motion.span
			className="bg-[length:250%_100%] bg-[linear-gradient(90deg,var(--color-muted-foreground)_0%,var(--color-muted-foreground)_40%,var(--color-foreground)_50%,var(--color-muted-foreground)_60%,var(--color-muted-foreground)_100%)] bg-clip-text px-0.5 text-transparent"
			initial={{ backgroundPositionX: "100%" }}
			animate={{ backgroundPositionX: "0%" }}
			transition={{
				duration: 1.4,
				ease: "linear",
				repeat: Number.POSITIVE_INFINITY,
			}}
		>
			{children}
		</motion.span>
	);
}
