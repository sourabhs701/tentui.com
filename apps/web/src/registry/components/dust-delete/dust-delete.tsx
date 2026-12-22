"use client";

import { useTiks } from "@rexa-developer/tiks/react";
import {
	type AnimationPlaybackControls,
	animate,
	useReducedMotion,
	useReducedMotionConfig,
} from "motion/react";
import {
	type ComponentProps,
	createContext,
	type HTMLAttributes,
	type MouseEvent,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

/**
 * - `idle`: the element is shown and interactive.
 * - `dissolving`: it is breaking into dust.
 * - `deleted`: it is gone and the undo window is open (`reverse` only).
 * - `removing`: the undo window closed; the slot is collapsing.
 * - `restoring`: the dust is flying back.
 * - `removed`: done. `onDeleted` has fired.
 */
export type DustDeleteState =
	| "idle"
	| "dissolving"
	| "deleted"
	| "removing"
	| "restoring"
	| "removed";

export interface DustDeleteProps
	extends Omit<HTMLAttributes<HTMLElement>, "children"> {
	/** The element to delete. Any row, card, chip or tile. */
	children: ReactNode;
	/** Element to render as the wrapper. Use `li` inside a list. */
	as?: "div" | "li";
	/** Whether the element is deleted (controlled). `true` plays the dust, `false` brings it back. */
	deleted?: boolean;
	/** Initial deleted state (uncontrolled). */
	defaultDeleted?: boolean;
	/** Called when a trigger, a click, or Undo asks to change the deleted state. */
	onDeletedChange?: (deleted: boolean) => void;
	/** Called once per deletion, after the dust has settled and the slot has closed. Remove the item from your data here. */
	onDeleted?: () => void;
	/** Keeps an Undo pill in the slot for `undoTimeout` ms. Undo (or Ctrl/Cmd+Z) flies the dust back into place. */
	reverse?: boolean;
	/** How long the undo window stays open, in ms. Moving the pointer over the pill pauses it. */
	undoTimeout?: number;
	/** Delete on a click anywhere on the element, for chips and tiles. Otherwise use `DustDeleteTrigger` or `useDustDelete`. */
	triggerOnClick?: boolean;
	/** Side the dissolve starts from. The dust drifts toward the other side. */
	from?: "left" | "right";
	/** Upper bound on the number of grains. The count follows the element's area up to this cap. */
	maxParticles?: number;
	/** How the slot closes once the element is gone. `none` leaves it to you (for example a layout animation in the parent). */
	collapse?: "height" | "width" | "none";
	/** One medium haptic tap when the dissolve starts, a light one on undo (where supported). */
	haptics?: boolean;
	/** Soft puff on delete and a tick on undo, via `@rexa-developer/tiks`. Off by default. */
	sound?: boolean;
	/** Announced to screen readers when the element is deleted. */
	announce?: string;
	/** Announced to screen readers when the element is restored. */
	restoreAnnounce?: string;
	/** Text of the undo pill. */
	deletedLabel?: ReactNode;
	/** Label of the undo button. */
	undoLabel?: string;
	/** Class for the undo pill. */
	undoClassName?: string;
}

interface DustDeleteContextValue {
	state: DustDeleteState;
	/** Starts the dissolve. Ignored unless the element is idle. */
	dissolve: () => void;
	/** Brings the element back. Ignored when it is idle. */
	restore: () => void;
}

const DustDeleteContext = createContext<DustDeleteContextValue | null>(null);

/** State and actions of the closest `DustDelete`, for custom triggers inside it. */
export function useDustDelete() {
	const context = useContext(DustDeleteContext);
	if (!context)
		throw new Error("useDustDelete must be used inside <DustDelete>.");
	return context;
}

/** A button that dissolves the closest `DustDelete`. Give it an accessible name. */
export function DustDeleteTrigger({
	onClick,
	type = "button",
	...props
}: ComponentProps<"button">) {
	const { dissolve } = useDustDelete();
	return (
		<button
			data-slot="dust-delete-trigger"
			type={type}
			onClick={(event) => {
				onClick?.(event);
				if (!event.defaultPrevented) dissolve();
			}}
			{...props}
		/>
	);
}

/** Particle life, before the per-grain spread, in ms. */
const LIFE = 600;
/** Per-grain spread of the life, in ms. */
const LIFE_SPREAD = 320;
/** Random lead or lag of each grain's release around the front, in ms. */
const RELEASE_JITTER = 70;
/** Soft edge of the erasing front, in CSS px. */
const FRONT_SOFTNESS = 14;
/** The mask reaches this far past the element so its shadow erodes with it, in CSS px. */
const MASK_BLEED = 24;
/** Smallest grain, in screen px. */
const MIN_GRAIN = 2;
/** The front's travel time is `SWEEP_BASE + width * SWEEP_PER_PX`, clamped. */
const SWEEP_BASE = 300;
const SWEEP_PER_PX = 0.9;
const SWEEP_MIN = 380;
const SWEEP_MAX = 820;
/** The slot starts closing this long after the front leaves the element. */
const COLLAPSE_DELAY = 100;
/** Restoring replays the dissolve backwards in at most this long, in ms. */
const RESTORE_DURATION = 720;
/** Shape of the replay: quick through the faint tail, landing softly. */
const RESTORE_EASE = 1.7;
/** How long after the dissolve starts the undo pill fades in, as a share of the sweep. */
const PILL_DELAY = 0.85;
/** Grains closer than this to the backdrop colour (sum of RGB differences) get an ash tint. */
const ASH_DISTANCE = 64;
/** How far an ash grain is pulled toward the contrast colour, and its opacity. */
const ASH_MIX = 0.22;
const ASH_ALPHA = 0.6;
/** Reduced motion: a plain fade, in ms. */
const REDUCED_FADE = 120;
/** Grains older than this share of their life move to the blurred layer. */
const BLUR_AFTER = 0.45;
/** Canvas margin around the element for the dust to travel into, in screen px. */
const PAD = { up: 230, down: 32, ahead: 240, behind: 48 };

/** Sibling reflow, per the spec: firm and nearly critically damped. */
const collapseSpring = { type: "spring", stiffness: 340, damping: 38 } as const;

interface Particle {
	x: number;
	y: number;
	size: number;
	color: string;
	alpha: number;
	release: number;
	life: number;
	vx: number;
	vy: number;
	ax: number;
	ay: number;
	wobble: number;
	wobbleSpeed: number;
	wobblePhase: number;
}

interface Run {
	particles: Particle[];
	/** Element size in screen px at the start. */
	width: number;
	height: number;
	/** Time for the front to cross the element, in ms. */
	sweep: number;
	/** Time the last grain fades out, in ms. */
	end: number;
	/** 1 when sweeping left to right, -1 for right to left. */
	direction: 1 | -1;
	reduced: boolean;
	/** Engine clock, in ms since the dissolve started. Restoring runs it backwards. */
	t: number;
	/** 1 forwards, -1 replaying backwards. */
	speed: number;
	last: number;
	/** Backward replay: engine time it started from, when, and for how long. */
	restoreFrom: number;
	restoreStart: number;
	restoreDuration: number;
	frame: number;
	collapsed: boolean;
	layers: [HTMLCanvasElement, HTMLCanvasElement] | null;
	dpr: number;
	padLeft: number;
}

/** Small seeded PRNG, so the same element always breaks the same way. */
function mulberry32(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const clamp = (value: number, min: number, max: number) =>
	Math.min(Math.max(value, min), max);

const COLOR_TOKEN =
	/(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch|color)\([^()]*\)|#[0-9a-f]{3,8}\b/gi;

function radius(value: string, width: number, height: number, scale: number) {
	const size = Number.parseFloat(value) || 0;
	const px = value.trim().endsWith("%")
		? (size / 100) * Math.min(width, height)
		: size * scale;
	return Math.min(px, width / 2, height / 2);
}

function boxPath(
	ctx: CanvasRenderingContext2D,
	style: CSSStyleDeclaration,
	x: number,
	y: number,
	width: number,
	height: number,
	scale: number,
) {
	ctx.beginPath();
	ctx.roundRect(x, y, width, height, [
		radius(style.borderTopLeftRadius, width, height, scale),
		radius(style.borderTopRightRadius, width, height, scale),
		radius(style.borderBottomRightRadius, width, height, scale),
		radius(style.borderBottomLeftRadius, width, height, scale),
	]);
}

function gradientFill(
	ctx: CanvasRenderingContext2D,
	image: string,
	x: number,
	y: number,
	width: number,
	height: number,
) {
	const colors = image.match(COLOR_TOKEN);
	if (!colors || colors.length === 0) return null;
	// Close enough for dust: the gradient's own angle, evenly spaced stops.
	const deg = /(-?[\d.]+)deg/.exec(image);
	let angle = deg ? Number.parseFloat(deg[1]) : 180;
	if (!deg && /to right/.test(image)) angle = 90;
	if (!deg && /to left/.test(image)) angle = 270;
	if (!deg && /to top/.test(image)) angle = 0;
	const rad = (angle * Math.PI) / 180;
	const cx = x + width / 2;
	const cy = y + height / 2;
	const half =
		(Math.abs(width * Math.sin(rad)) + Math.abs(height * Math.cos(rad))) / 2;
	const dx = Math.sin(rad) * half;
	const dy = -Math.cos(rad) * half;
	const gradient = /radial-gradient/.test(image)
		? ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) / 2)
		: ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
	colors.forEach((color, index) => {
		try {
			gradient.addColorStop(index / Math.max(colors.length - 1, 1), color);
		} catch {
			// A colour the canvas can't parse: skip the stop.
		}
	});
	return gradient;
}

function loadImage(src: string) {
	return new Promise<HTMLImageElement | null>((resolve) => {
		const image = new Image();
		image.onload = () => resolve(image);
		image.onerror = () => resolve(null);
		image.src = src;
	});
}

function sameOrigin(src: string) {
	try {
		const url = new URL(src, window.location.href);
		return (
			url.origin === window.location.origin ||
			url.protocol === "data:" ||
			url.protocol === "blob:"
		);
	} catch {
		return false;
	}
}

const TEXT_TRANSFORMS: Record<string, (text: string) => string> = {
	uppercase: (text) => text.toUpperCase(),
	lowercase: (text) => text.toLowerCase(),
	capitalize: (text) => text.replace(/^\p{L}/u, (c) => c.toUpperCase()),
};

/** Words drawn per element before the painter stops drawing text. */
const MAX_WORDS = 3000;

/**
 * Paints a close likeness of `root` onto a canvas at its on-screen size:
 * backgrounds, gradients, borders, text, images and inline SVG icons, clipped
 * to rounded corners and overflow. Grains then sample real colours from it,
 * so the dust follows the element's shape. Nothing is sent anywhere, and the
 * live element stays on screen (behind a mask) the whole time.
 */
async function paintSnapshot(root: HTMLElement) {
	const rootRect = root.getBoundingClientRect();
	const width = Math.max(1, Math.round(rootRect.width));
	const height = Math.max(1, Math.round(rootRect.height));
	const scale = root.offsetWidth > 0 ? rootRect.width / root.offsetWidth : 1;
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	if (!ctx) return null;

	type Deferred = { draw: () => void; ready: Promise<unknown> };
	const deferred: Deferred[] = [];
	let words = 0;

	const draw = (
		element: Element,
		alpha: number,
		allowImages: boolean,
		isRoot: boolean,
	) => {
		const style = getComputedStyle(element);
		if (style.display === "none" || style.visibility === "hidden") return;
		// The root's own opacity is the dissolve's business, not the snapshot's.
		const opacity = isRoot ? alpha : alpha * Number(style.opacity || 1);
		if (opacity < 0.02) return;
		const rect = element.getBoundingClientRect();
		const x = rect.left - rootRect.left;
		const y = rect.top - rootRect.top;
		const w = rect.width;
		const h = rect.height;
		ctx.save();
		ctx.globalAlpha = opacity;

		if (w > 0 && h > 0) {
			boxPath(ctx, style, x, y, w, h, scale);
			ctx.fillStyle = style.backgroundColor;
			ctx.fill();
			if (style.backgroundImage.includes("gradient")) {
				const gradient = gradientFill(ctx, style.backgroundImage, x, y, w, h);
				if (gradient) {
					ctx.fillStyle = gradient;
					ctx.fill();
				}
			}
			const border = Number.parseFloat(style.borderTopWidth) * scale;
			if (border > 0 && style.borderTopStyle !== "none") {
				ctx.lineWidth = border;
				ctx.strokeStyle = style.borderTopColor;
				boxPath(
					ctx,
					style,
					x + border / 2,
					y + border / 2,
					w - border,
					h - border,
					scale,
				);
				ctx.stroke();
			}
		}

		if (element instanceof SVGSVGElement) {
			const clone = element.cloneNode(true) as SVGSVGElement;
			clone.setAttribute("width", String(w));
			clone.setAttribute("height", String(h));
			// `currentColor` inside an SVG image resolves against its own root.
			clone.style.color = style.color;
			const source = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
				new XMLSerializer().serializeToString(clone),
			)}`;
			const transform = ctx.getTransform();
			const clip = ctx.globalAlpha;
			let image: HTMLImageElement | null = null;
			deferred.push({
				ready: loadImage(source).then((loaded) => {
					image = loaded;
				}),
				draw: () => {
					if (!image) return;
					ctx.save();
					ctx.setTransform(transform);
					ctx.globalAlpha = clip;
					ctx.drawImage(image, x, y, w, h);
					ctx.restore();
				},
			});
			ctx.restore();
			return;
		}

		if (
			element instanceof HTMLImageElement &&
			element.complete &&
			element.naturalWidth > 0
		) {
			boxPath(ctx, style, x, y, w, h, scale);
			if (allowImages && sameOrigin(element.currentSrc || element.src)) {
				ctx.save();
				ctx.clip();
				// object-fit: cover is the common case for avatars and thumbs.
				const ratio = Math.max(
					w / element.naturalWidth,
					h / element.naturalHeight,
				);
				const dw = element.naturalWidth * ratio;
				const dh = element.naturalHeight * ratio;
				ctx.drawImage(element, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
				ctx.restore();
			} else {
				// A cross-origin image would taint the canvas: use a neutral tone.
				ctx.fillStyle = "rgb(128 128 128 / 0.55)";
				ctx.fill();
			}
		}

		if (style.overflow !== "visible" && w > 0 && h > 0) {
			boxPath(ctx, style, x, y, w, h, scale);
			ctx.clip();
		}

		const fontSize = Number.parseFloat(style.fontSize) * scale;
		const transformText = TEXT_TRANSFORMS[style.textTransform];
		for (const node of element.childNodes) {
			if (node.nodeType === Node.ELEMENT_NODE) {
				draw(node as Element, opacity, allowImages, false);
				continue;
			}
			if (node.nodeType !== Node.TEXT_NODE || words > MAX_WORDS) continue;
			const text = node.textContent ?? "";
			if (!text.trim()) continue;
			ctx.font = `${style.fontStyle} ${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
			ctx.fillStyle = style.webkitTextFillColor || style.color;
			ctx.textBaseline = "middle";
			if ("letterSpacing" in ctx && style.letterSpacing !== "normal")
				ctx.letterSpacing = `${Number.parseFloat(style.letterSpacing) * scale}px`;
			const range = document.createRange();
			for (const match of text.matchAll(/\S+/g)) {
				if (++words > MAX_WORDS) break;
				const index = match.index ?? 0;
				range.setStart(node, index);
				range.setEnd(node, index + match[0].length);
				const box = range.getClientRects()[0];
				if (!box || box.width === 0) continue;
				const word = transformText ? transformText(match[0]) : match[0];
				ctx.fillText(
					word,
					box.left - rootRect.left,
					box.top - rootRect.top + box.height / 2,
					box.width + 1,
				);
			}
		}
		ctx.restore();
	};

	draw(root, 1, true, true);
	await Promise.all(deferred.map((item) => item.ready));
	for (const item of deferred) item.draw();

	try {
		return ctx.getImageData(0, 0, width, height);
	} catch {
		// Tainted after all (a cross-origin SVG or canvas): paint again without images.
		ctx.clearRect(0, 0, width, height);
		deferred.length = 0;
		draw(root, 1, false, true);
		try {
			return ctx.getImageData(0, 0, width, height);
		} catch {
			return null;
		}
	}
}

/** Resolves any CSS colour to opaque RGB through a 1px canvas, or null if it is see-through. */
function toRgb(color: string): [number, number, number] | null {
	const canvas = document.createElement("canvas");
	canvas.width = 1;
	canvas.height = 1;
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	if (!ctx) return null;
	ctx.fillStyle = color;
	ctx.fillRect(0, 0, 1, 1);
	const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
	return a > 200 ? [r, g, b] : null;
}

/** The first opaque background behind the element: the surface the dust flies over. */
function backdropOf(element: HTMLElement): [number, number, number] {
	for (let node = element.parentElement; node; node = node.parentElement) {
		const rgb = toRgb(getComputedStyle(node).backgroundColor);
		if (rgb) return rgb;
	}
	return [255, 255, 255];
}

function sweepFor(width: number) {
	return clamp(SWEEP_BASE + width * SWEEP_PER_PX, SWEEP_MIN, SWEEP_MAX);
}

/** Turns the snapshot into grains: one per cell, coloured by the cell's average. */
function makeParticles(
	data: ImageData | null,
	width: number,
	height: number,
	maxParticles: number,
	direction: 1 | -1,
	sweep: number,
	scale: number,
	backdrop: [number, number, number],
) {
	const particles: Particle[] = [];
	if (!data || maxParticles <= 0) return { particles, end: sweep };
	const random = mulberry32(width * 7919 + height * 104729);
	const grain = Math.max(
		MIN_GRAIN,
		Math.ceil(Math.sqrt((width * height) / maxParticles)),
	);
	const lead = (MASK_BLEED + FRONT_SOFTNESS) * scale;
	const span = width + lead * 2;
	const pixels = data.data;
	let end = sweep;
	// Grains the colour of the page (a white card on a white page) would vanish
	// as they leave. Pull those a little toward the contrast colour, like ash.
	const [br, bg, bb] = backdrop;
	const ash = (0.2126 * br + 0.7152 * bg + 0.0722 * bb) / 255 > 0.5 ? 0 : 255;
	for (let cy = 0; cy < height; cy += grain) {
		for (let cx = 0; cx < width; cx += grain) {
			let r = 0;
			let g = 0;
			let b = 0;
			let a = 0;
			let n = 0;
			const xEnd = Math.min(cx + grain, width);
			const yEnd = Math.min(cy + grain, height);
			for (let py = cy; py < yEnd; py++) {
				for (let px = cx; px < xEnd; px++) {
					const i = (py * data.width + px) * 4;
					const alpha = pixels[i + 3];
					r += pixels[i] * alpha;
					g += pixels[i + 1] * alpha;
					b += pixels[i + 2] * alpha;
					a += alpha;
					n++;
				}
			}
			const meanAlpha = a / (n * 255);
			if (meanAlpha < 0.08) continue;
			r /= a;
			g /= a;
			b /= a;
			let alpha = meanAlpha;
			if (
				Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb) <
				ASH_DISTANCE
			) {
				r += (ash - r) * ASH_MIX;
				g += (ash - g) * ASH_MIX;
				b += (ash - b) * ASH_MIX;
				// Ash stays in the background; the element's colours lead.
				alpha *= ASH_ALPHA;
			}
			const center = cx + grain / 2;
			const along = direction === 1 ? center : width - center;
			const release = clamp(
				((along + lead) / span) * sweep + (random() - 0.5) * RELEASE_JITTER * 2,
				0,
				sweep,
			);
			const life = LIFE - LIFE_SPREAD / 2 + random() * LIFE_SPREAD;
			end = Math.max(end, release + life);
			particles.push({
				x: cx,
				y: cy,
				size: grain,
				color: `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`,
				alpha,
				release,
				life,
				vx: direction * (30 + random() * 150) * scale,
				vy: -(30 + random() * 110) * scale,
				ax: direction * random() * 120 * scale,
				ay: -(60 + random() * 160) * scale,
				wobble: (3 + random() * 10) * scale,
				wobbleSpeed: 5 + random() * 9,
				wobblePhase: random() * Math.PI * 2,
			});
		}
	}
	return { particles, end };
}

function maskAt(run: Run, element: HTMLElement) {
	const width = element.offsetWidth;
	const lead = MASK_BLEED + FRONT_SOFTNESS;
	const progress = run.sweep > 0 ? clamp(run.t / run.sweep, 0, 1) : 1;
	// Front position inside the bled mask box, in CSS px.
	const front = progress * (width + lead * 2) - FRONT_SOFTNESS;
	const side = run.direction === 1 ? "to right" : "to left";
	return `linear-gradient(${side}, transparent ${front - FRONT_SOFTNESS}px, #000 ${front + FRONT_SOFTNESS}px)`;
}

function setMask(element: HTMLElement, mask: string | null) {
	const style = element.style;
	if (mask === null) {
		for (const prop of [
			"mask-image",
			"mask-size",
			"mask-position",
			"mask-repeat",
			"mask-clip",
			"-webkit-mask-image",
			"-webkit-mask-size",
			"-webkit-mask-position",
			"-webkit-mask-repeat",
		])
			style.removeProperty(prop);
		return;
	}
	const size = `calc(100% + ${MASK_BLEED * 2}px) calc(100% + ${MASK_BLEED * 2}px)`;
	const position = `${-MASK_BLEED}px ${-MASK_BLEED}px`;
	style.setProperty("mask-image", mask);
	style.setProperty("-webkit-mask-image", mask);
	style.setProperty("mask-size", size);
	style.setProperty("-webkit-mask-size", size);
	style.setProperty("mask-position", position);
	style.setProperty("-webkit-mask-position", position);
	style.setProperty("mask-repeat", "no-repeat");
	style.setProperty("-webkit-mask-repeat", "no-repeat");
	// Let the bled mask reach the element's shadow.
	style.setProperty("mask-clip", "no-clip");
}

function createLayers(host: Element, width: number, height: number) {
	const dpr = Math.min(window.devicePixelRatio || 1, 2);
	const make = (blur: boolean) => {
		const canvas = document.createElement("canvas");
		canvas.setAttribute("aria-hidden", "true");
		canvas.dataset.slot = "dust-delete-particles";
		canvas.width = Math.ceil(width * dpr);
		canvas.height = Math.ceil(height * dpr);
		Object.assign(canvas.style, {
			position: "fixed",
			left: "0px",
			top: "0px",
			width: `${width}px`,
			height: `${height}px`,
			pointerEvents: "none",
			zIndex: "50",
			contain: "strict",
			filter: blur ? "blur(1.25px)" : "",
		} satisfies Partial<CSSStyleDeclaration>);
		host.appendChild(canvas);
		return canvas;
	};
	return {
		layers: [make(false), make(true)] as [HTMLCanvasElement, HTMLCanvasElement],
		dpr,
	};
}

function drawParticles(run: Run, left: number, top: number) {
	if (!run.layers) return;
	const [sharp, soft] = run.layers;
	const x0 = left - run.padLeft;
	const y0 = top - PAD.up;
	const transform = `translate3d(${x0}px, ${y0}px, 0)`;
	sharp.style.transform = transform;
	soft.style.transform = transform;
	const a = sharp.getContext("2d");
	const b = soft.getContext("2d");
	if (!a || !b) return;
	for (const ctx of [a, b]) {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, sharp.width, sharp.height);
		ctx.setTransform(
			run.dpr,
			0,
			0,
			run.dpr,
			run.padLeft * run.dpr,
			PAD.up * run.dpr,
		);
	}
	for (const p of run.particles) {
		const age = run.t - p.release;
		if (age <= 0 || age >= p.life) continue;
		const s = age / 1000;
		const k = age / p.life;
		const x =
			p.x +
			p.vx * s +
			0.5 * p.ax * s * s +
			Math.sin(p.wobbleSpeed * s + p.wobblePhase) * p.wobble * k;
		const y = p.y + p.vy * s + 0.5 * p.ay * s * s;
		const size = p.size * (1 - 0.35 * k);
		const ctx = k > BLUR_AFTER ? b : a;
		ctx.globalAlpha = p.alpha * (1 - k * k);
		ctx.fillStyle = p.color;
		ctx.fillRect(x, y, size, size);
	}
}

/** Most recent pending deletion last. Ctrl/Cmd+Z undoes the top one. */
const undoStack: (() => void)[] = [];

function isEditable(target: EventTarget | null) {
	return (
		target instanceof HTMLElement &&
		(target.isContentEditable ||
			target.closest("input, textarea, select, [contenteditable]") !== null)
	);
}

function onUndoKey(event: KeyboardEvent) {
	if (
		event.key.toLowerCase() !== "z" ||
		!(event.metaKey || event.ctrlKey) ||
		event.shiftKey ||
		event.altKey ||
		isEditable(event.target)
	)
		return;
	const undo = undoStack.pop();
	if (!undo) return;
	event.preventDefault();
	undo();
	if (undoStack.length === 0) window.removeEventListener("keydown", onUndoKey);
}

function pushUndo(undo: () => void) {
	if (undoStack.length === 0) window.addEventListener("keydown", onUndoKey);
	undoStack.push(undo);
}

function dropUndo(undo: () => void) {
	const index = undoStack.lastIndexOf(undo);
	if (index !== -1) undoStack.splice(index, 1);
	if (undoStack.length === 0) window.removeEventListener("keydown", onUndoKey);
}

const FOCUSABLE =
	'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Where focus goes when the element leaves: the next item, the previous one, or the container. */
function focusNeighbour(element: HTMLElement) {
	const candidates = [
		element.nextElementSibling,
		element.previousElementSibling,
	];
	for (const sibling of candidates) {
		if (!(sibling instanceof HTMLElement)) continue;
		const target = sibling.matches(FOCUSABLE)
			? sibling
			: sibling.querySelector<HTMLElement>(FOCUSABLE);
		if (target) {
			target.focus({ preventScroll: true });
			return;
		}
	}
	const parent = element.parentElement;
	if (parent?.matches(FOCUSABLE)) parent.focus({ preventScroll: true });
}

export function DustDelete({
	children,
	as: Root = "div",
	deleted: deletedProp,
	defaultDeleted = false,
	onDeletedChange,
	onDeleted,
	reverse = false,
	undoTimeout = 5000,
	triggerOnClick = false,
	from = "left",
	maxParticles = 2400,
	collapse = "height",
	haptics = true,
	sound = false,
	announce = "Deleted",
	restoreAnnounce = "Restored",
	deletedLabel = "Deleted",
	undoLabel = "Undo",
	undoClassName,
	className,
	style,
	onClick,
	...props
}: DustDeleteProps) {
	const [internalDeleted, setInternalDeleted] = useState(defaultDeleted);
	const isControlled = deletedProp !== undefined;
	const deleted = isControlled ? deletedProp : internalDeleted;
	const [state, setStateValue] = useState<DustDeleteState>(
		deleted ? "removed" : "idle",
	);
	const stateRef = useRef(state);
	const setState = useCallback((next: DustDeleteState) => {
		stateRef.current = next;
		setStateValue(next);
	}, []);
	const [announcement, setAnnouncement] = useState("");
	const [drainPaused, setDrainPaused] = useState(false);

	const systemReduced = useReducedMotion();
	const configReduced = useReducedMotionConfig();
	const reducedMotion = Boolean(systemReduced || configReduced);
	const { trigger: haptic } = useWebHaptics();
	const { swoosh, click } = useTiks({ respectReducedMotion: false });

	const labelId = useId();
	const rootRef = useRef<HTMLElement>(null);
	const contentRef = useRef<HTMLDivElement>(null);
	const pillRef = useRef<HTMLDivElement>(null);
	const undoRef = useRef<HTMLButtonElement>(null);
	const drainRef = useRef<HTMLSpanElement>(null);
	const runRef = useRef<Run | null>(null);
	const sizeAnimation = useRef<AnimationPlaybackControls | null>(null);
	const collapseDone = useRef(true);
	const firedRef = useRef(false);
	const returnFocusRef = useRef<HTMLElement | null>(null);
	const focusUndoRef = useRef(false);
	const undoEntryRef = useRef<(() => void) | null>(null);

	const restoreAnnounceRef = useRef(restoreAnnounce);
	useLayoutEffect(() => {
		restoreAnnounceRef.current = restoreAnnounce;
	});
	const [sweepMs, setSweepMs] = useState(SWEEP_MIN);
	const [pillShown, setPillShown] = useState(false);

	// Latest props for the engine's callbacks, which outlive renders.
	const latest = useRef({
		onDeleted,
		onDeletedChange,
		reverse,
		collapse,
		reducedMotion,
		isControlled,
	});
	useLayoutEffect(() => {
		latest.current = {
			onDeleted,
			onDeletedChange,
			reverse,
			collapse,
			reducedMotion,
			isControlled,
		};
	});

	/** Clears the live region first, so the same text is announced again. */
	const say = useCallback((text: string) => {
		setAnnouncement("");
		requestAnimationFrame(() => setAnnouncement(text));
	}, []);

	const requestDeleted = useCallback((next: boolean) => {
		if (!latest.current.isControlled) setInternalDeleted(next);
		latest.current.onDeletedChange?.(next);
	}, []);

	const dissolve = useCallback(() => {
		if (stateRef.current === "idle") requestDeleted(true);
	}, [requestDeleted]);

	const restore = useCallback(() => {
		if (stateRef.current !== "idle" && stateRef.current !== "removing")
			requestDeleted(false);
	}, [requestDeleted]);

	const clearUndoEntry = useCallback(() => {
		if (undoEntryRef.current) dropUndo(undoEntryRef.current);
		undoEntryRef.current = null;
	}, []);

	const stopEngine = useCallback(() => {
		const run = runRef.current;
		if (!run) return;
		cancelAnimationFrame(run.frame);
		run.frame = 0;
	}, []);

	const removeLayers = useCallback(() => {
		const run = runRef.current;
		if (!run?.layers) return;
		for (const layer of run.layers) layer.remove();
		run.layers = null;
	}, []);

	/** Animates the slot's size. `to: null` springs back to the natural size. */
	const resize = useCallback(
		(to: number | null, onDone?: () => void, collapseGap = false) => {
			const root = rootRef.current;
			const content = contentRef.current;
			const mode = latest.current.collapse;
			if (!root || !content || mode === "none") {
				onDone?.();
				return;
			}
			sizeAnimation.current?.stop();
			const prop = mode === "width" ? "width" : "height";
			const natural =
				mode === "width" ? content.offsetWidth : content.offsetHeight;
			const current = mode === "width" ? root.offsetWidth : root.offsetHeight;
			const target = to === null ? natural : Math.min(to, natural);
			root.style.overflow = "clip";
			root.style.setProperty(prop, `${current}px`);
			root.style.flexShrink = "0";
			// Close the parent's flex or grid gap too, so nothing jumps when the item unmounts.
			let gapProp: string | null = null;
			let gapTarget = 0;
			const parent = root.parentElement;
			if (parent) {
				const parentStyle = getComputedStyle(parent);
				if (/flex|grid/.test(parentStyle.display)) {
					const gap = Number.parseFloat(
						mode === "width" ? parentStyle.columnGap : parentStyle.rowGap,
					);
					if (gap > 0) {
						const last = root.nextElementSibling === null;
						gapProp =
							mode === "width"
								? last
									? "marginInlineStart"
									: "marginInlineEnd"
								: last
									? "marginTop"
									: "marginBottom";
						gapTarget = collapseGap ? -gap : 0;
					}
				}
			}
			collapseDone.current = false;
			const finish = () => {
				collapseDone.current = true;
				if (to === null) {
					root.style.removeProperty(prop);
					root.style.removeProperty("overflow");
					root.style.removeProperty("flex-shrink");
					if (gapProp) root.style[gapProp as "marginTop"] = "";
				}
				onDone?.();
			};
			// Reduced motion: no tween, write the end state directly. A zero-length
			// `animate` resolves `finished` before its last keyframe is written, which
			// would leave a stale pixel size behind after `finish` clears it.
			if (latest.current.reducedMotion) {
				sizeAnimation.current = null;
				root.style.setProperty(prop, `${target}px`);
				if (gapProp) root.style[gapProp as "marginTop"] = `${gapTarget}px`;
				finish();
				return;
			}
			const keyframes: Record<string, number> = { [prop]: target };
			if (gapProp) keyframes[gapProp] = gapTarget;
			sizeAnimation.current = animate(root, keyframes, collapseSpring);
			sizeAnimation.current.finished.then(finish, () => {});
		},
		[],
	);

	const pillSize = useCallback(() => {
		const pill = pillRef.current;
		if (!pill || !latest.current.reverse) return 0;
		return latest.current.collapse === "width"
			? pill.offsetWidth
			: pill.offsetHeight;
	}, []);

	const finishRemoval = useCallback(() => {
		const run = runRef.current;
		if (run?.frame) return; // Dust still in the air.
		if (!collapseDone.current) return;
		if (stateRef.current !== "dissolving" && stateRef.current !== "removing")
			return;
		removeLayers();
		const root = rootRef.current;
		if (root?.contains(document.activeElement)) focusNeighbour(root);
		setState("removed");
		if (!firedRef.current) {
			firedRef.current = true;
			latest.current.onDeleted?.();
		}
	}, [removeLayers, setState]);

	const startRemoval = useCallback(() => {
		clearUndoEntry();
		const root = rootRef.current;
		if (root?.contains(document.activeElement)) focusNeighbour(root);
		setState("removing");
		resize(0, finishRemoval, true);
	}, [clearUndoEntry, finishRemoval, resize, setState]);

	const tick = useCallback(() => {
		const run = runRef.current;
		const content = contentRef.current;
		const root = rootRef.current;
		if (!run || !content || !root) return;
		const now = performance.now();
		let done: boolean;
		if (run.speed > 0) {
			run.t += now - run.last;
			done = run.t >= run.end;
		} else {
			const progress =
				run.restoreDuration > 0
					? clamp((now - run.restoreStart) / run.restoreDuration, 0, 1)
					: 1;
			run.t = run.restoreFrom * (1 - progress) ** RESTORE_EASE;
			done = progress >= 1;
		}
		run.last = now;
		run.t = clamp(run.t, 0, run.end);

		if (run.reduced) {
			content.style.opacity = String(1 - clamp(run.t / REDUCED_FADE, 0, 1));
		} else {
			setMask(content, maskAt(run, content));
			const rect = content.getBoundingClientRect();
			drawParticles(run, rect.left, rect.top);
		}

		// The element has left: close the slot (to the pill when undo is on).
		const collapseAt = run.reduced ? REDUCED_FADE : run.sweep + COLLAPSE_DELAY;
		if (run.speed > 0 && !run.collapsed && run.t >= collapseAt) {
			run.collapsed = true;
			if (latest.current.reverse) resize(pillSize());
			else resize(0, finishRemoval, true);
		}

		if (!done) {
			run.frame = requestAnimationFrame(tick);
			return;
		}
		run.frame = 0;
		if (run.speed > 0) {
			if (latest.current.reverse) {
				removeLayers();
				setState("deleted");
			} else finishRemoval();
			return;
		}
		// Back in place.
		removeLayers();
		setMask(content, null);
		content.style.removeProperty("opacity");
		runRef.current = null;
		setState("idle");
		say(restoreAnnounceRef.current);
	}, [finishRemoval, pillSize, removeLayers, resize, say, setState]);

	const startEngine = useCallback(
		(run: Run) => {
			stopEngine();
			runRef.current = run;
			run.last = performance.now();
			run.frame = requestAnimationFrame(tick);
		},
		[stopEngine, tick],
	);

	const beginDissolve = useCallback(async () => {
		const root = rootRef.current;
		const content = contentRef.current;
		if (!root || !content) return;
		firedRef.current = false;
		const active = document.activeElement;
		const hadFocus = active instanceof HTMLElement && root.contains(active);
		returnFocusRef.current = hadFocus ? active : null;
		focusUndoRef.current = hadFocus && latest.current.reverse;
		setState("dissolving");
		say(announce);
		if (haptics) void haptic("medium");
		if (sound) swoosh();
		if (hadFocus && !latest.current.reverse) focusNeighbour(root);
		if (latest.current.reverse) {
			undoEntryRef.current = () => requestDeleted(false);
			pushUndo(undoEntryRef.current);
		}

		const direction = from === "right" ? -1 : 1;
		const reduced = latest.current.reducedMotion;
		const rect = content.getBoundingClientRect();
		const scale =
			content.offsetWidth > 0 ? rect.width / content.offsetWidth : 1;
		const width = Math.round(rect.width);
		const height = Math.round(rect.height);
		const sweep = reduced ? 0 : sweepFor(rect.width / scale);
		setSweepMs(sweep);
		let particles: Particle[] = [];
		let end = reduced ? REDUCED_FADE : sweep;
		if (!reduced) {
			const snapshot = await paintSnapshot(content).catch(() => null);
			if (stateRef.current !== "dissolving") return; // Undone while painting.
			const made = makeParticles(
				snapshot,
				width,
				height,
				maxParticles,
				direction,
				sweep,
				scale,
				backdropOf(root),
			);
			particles = made.particles;
			end = made.end;
		}
		const padLeft = direction === 1 ? PAD.behind : PAD.ahead;
		const padRight = direction === 1 ? PAD.ahead : PAD.behind;
		const { layers, dpr } =
			particles.length > 0
				? createLayers(
						root.closest("dialog[open], [popover]") ?? document.body,
						width + padLeft + padRight,
						height + PAD.up + PAD.down,
					)
				: { layers: null, dpr: 1 };
		startEngine({
			particles,
			width,
			height,
			sweep,
			end,
			direction,
			reduced,
			t: 0,
			speed: 1,
			last: 0,
			restoreFrom: 0,
			restoreStart: 0,
			restoreDuration: 0,
			frame: 0,
			collapsed: false,
			layers,
			dpr,
			padLeft,
		});
	}, [
		announce,
		from,
		haptic,
		haptics,
		maxParticles,
		requestDeleted,
		say,
		setState,
		sound,
		startEngine,
		swoosh,
	]);

	const beginRestore = useCallback(() => {
		const content = contentRef.current;
		const root = rootRef.current;
		if (!content || !root) return;
		clearUndoEntry();
		const previous = stateRef.current;
		const mode = latest.current.collapse;
		if (previous === "removed") {
			// Unhide now so the slot can be measured; React agrees on the next render.
			root.hidden = false;
			const prop = mode === "width" ? "width" : "height";
			if (mode !== "none" && !root.style.getPropertyValue(prop)) {
				root.style.setProperty(prop, "0px");
				root.style.overflow = "clip";
			}
		}
		setState("restoring");
		if (haptics) void haptic("light");
		if (sound) click();
		resize(null);
		let run = runRef.current;
		if (!run) {
			// It started deleted: fade back in. Undone while the snapshot was
			// still painting: nothing has changed on screen, so finish at once.
			const from = previous === "removed" ? REDUCED_FADE : 0;
			run = {
				particles: [],
				width: 0,
				height: 0,
				sweep: 0,
				end: REDUCED_FADE,
				direction: 1,
				reduced: true,
				t: from,
				speed: -1,
				last: 0,
				restoreFrom: from,
				restoreStart: 0,
				restoreDuration: REDUCED_FADE,
				frame: 0,
				collapsed: true,
				layers: null,
				dpr: 1,
				padLeft: 0,
			};
		}
		if (run.particles.length > 0 && !run.layers) {
			const padRight = run.direction === 1 ? PAD.ahead : PAD.behind;
			const made = createLayers(
				root.closest("dialog[open], [popover]") ?? document.body,
				run.width + run.padLeft + padRight,
				run.height + PAD.up + PAD.down,
			);
			run.layers = made.layers;
			run.dpr = made.dpr;
		}
		run.speed = -1;
		run.restoreFrom = run.t;
		run.restoreStart = performance.now();
		run.restoreDuration = run.reduced
			? REDUCED_FADE * (run.t / Math.max(run.end, 1))
			: clamp(
					(RESTORE_DURATION * run.t) / Math.max(run.end, 1),
					160,
					RESTORE_DURATION,
				);
		startEngine(run);
	}, [
		clearUndoEntry,
		click,
		haptic,
		haptics,
		resize,
		setState,
		sound,
		startEngine,
	]);

	// Drive the animation from the deleted state, controlled or not.
	const beginDissolveRef = useRef(beginDissolve);
	const beginRestoreRef = useRef(beginRestore);
	useLayoutEffect(() => {
		beginDissolveRef.current = beginDissolve;
		beginRestoreRef.current = beginRestore;
	});
	useEffect(() => {
		const current = stateRef.current;
		if (deleted && (current === "idle" || current === "restoring")) {
			if (current === "restoring" && runRef.current) {
				// Delete again mid-restore: turn the dust around.
				setState("dissolving");
				runRef.current.speed = 1;
				runRef.current.collapsed = false;
				if (latest.current.reverse) {
					undoEntryRef.current = () => requestDeleted(false);
					pushUndo(undoEntryRef.current);
				}
				startEngine(runRef.current);
				return;
			}
			void beginDissolveRef.current();
		} else if (
			!deleted &&
			(current === "dissolving" ||
				current === "deleted" ||
				current === "removed")
		) {
			beginRestoreRef.current();
		}
	}, [deleted, requestDeleted, setState, startEngine]);

	// The undo countdown, once the element has gone. It runs on the same clock
	// as the dust and drains the hairline as it goes; hovering pauses it.
	const drainPausedRef = useRef(drainPaused);
	useLayoutEffect(() => {
		drainPausedRef.current = drainPaused;
	});
	useEffect(() => {
		if (state !== "deleted") return;
		let remaining = undoTimeout;
		let last = performance.now();
		let frame = 0;
		const step = () => {
			const now = performance.now();
			if (!drainPausedRef.current) remaining -= now - last;
			last = now;
			const drain = drainRef.current;
			if (drain)
				drain.style.transform = `scaleX(${clamp(remaining / undoTimeout, 0, 1)})`;
			if (remaining <= 0) {
				startRemoval();
				return;
			}
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	}, [startRemoval, state, undoTimeout]);

	// Back in place: return focus to where it was, once `inert` is off.
	useEffect(() => {
		if (state !== "idle") return;
		const back = returnFocusRef.current;
		returnFocusRef.current = null;
		const root = rootRef.current;
		const active = document.activeElement;
		if (
			back?.isConnected &&
			root &&
			(!active || active === document.body || root.contains(active))
		)
			back.focus({ preventScroll: true });
	}, [state]);

	// The pill fades in once the front has nearly crossed, so it never sits on the live element.
	useEffect(() => {
		if (state !== "dissolving") {
			if (state !== "deleted") setPillShown(false);
			return;
		}
		setDrainPaused(false);
		const timer = window.setTimeout(
			() => setPillShown(true),
			reducedMotion ? 0 : sweepMs * PILL_DELAY,
		);
		return () => window.clearTimeout(timer);
	}, [reducedMotion, state, sweepMs]);

	// Keyboard users land on Undo when they deleted from inside the element.
	useEffect(() => {
		if (state === "dissolving" && focusUndoRef.current) {
			focusUndoRef.current = false;
			undoRef.current?.focus({ preventScroll: true });
		}
	}, [state]);

	// Unmounting mid-flight: stop the clock and take the dust with us.
	useEffect(
		() => () => {
			const run = runRef.current;
			if (run) {
				cancelAnimationFrame(run.frame);
				if (run.layers) for (const layer of run.layers) layer.remove();
			}
			sizeAnimation.current?.stop();
			if (undoEntryRef.current) dropUndo(undoEntryRef.current);
		},
		[],
	);

	const busy = state !== "idle";
	const showPill =
		reverse &&
		(state === "dissolving" ||
			state === "deleted" ||
			state === "removing" ||
			state === "restoring");
	const pillVisible =
		pillShown && (state === "dissolving" || state === "deleted");
	const isMac =
		typeof navigator !== "undefined" &&
		/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

	const handleClick = (event: MouseEvent<HTMLElement>) => {
		onClick?.(event);
		if (
			triggerOnClick &&
			!event.defaultPrevented &&
			contentRef.current?.contains(event.target as Node)
		)
			dissolve();
	};

	return (
		<DustDeleteContext.Provider value={{ state, dissolve, restore }}>
			<Root
				ref={rootRef as never}
				data-slot="dust-delete"
				data-state={state}
				hidden={state === "removed" || undefined}
				className={cn("relative", className)}
				style={style}
				onClick={handleClick}
				{...props}
			>
				<div
					ref={contentRef}
					data-slot="dust-delete-content"
					inert={busy || undefined}
					aria-hidden={busy || undefined}
					className={cn(triggerOnClick && !busy && "cursor-pointer")}
				>
					{children}
				</div>
				{showPill && (
					<div
						ref={pillRef}
						data-slot="dust-delete-undo"
						data-visible={pillVisible || undefined}
						inert={state === "removing" || state === "restoring" || undefined}
						// Move, not enter: the pill appears under a cursor that is just resting there.
						onPointerMove={() => setDrainPaused(true)}
						onPointerLeave={() => setDrainPaused(false)}
						className={cn(
							"absolute top-0 left-0 z-10 flex max-h-full items-center gap-2 overflow-hidden rounded-lg border border-border/80 border-dashed bg-muted/40 py-1 pr-1 pl-3 text-[13px] text-muted-foreground",
							collapse === "width"
								? "h-full w-max max-w-none"
								: "h-10 w-full justify-between",
							"pointer-events-none opacity-0 blur-[2px] transition-[opacity,filter] duration-200 ease-out data-visible:pointer-events-auto data-visible:opacity-100 data-visible:blur-none motion-reduce:blur-none",
							undoClassName,
						)}
					>
						<span id={labelId} className="min-w-0 truncate">
							{deletedLabel}
						</span>
						<button
							ref={undoRef}
							type="button"
							data-slot="dust-delete-undo-button"
							aria-describedby={labelId}
							aria-keyshortcuts={isMac ? "Meta+Z" : "Control+Z"}
							onClick={(event) => {
								event.stopPropagation();
								restore();
							}}
							className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 font-medium text-foreground outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:-outline-offset-2 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-foreground/[0.07]"
						>
							{undoLabel}
							<kbd
								aria-hidden
								className="hidden font-sans text-[11px] text-muted-foreground tracking-wide [@media(hover:hover)_and_(pointer:fine)]:inline"
							>
								{isMac ? "⌘Z" : "Ctrl Z"}
							</kbd>
						</button>
						<span
							ref={drainRef}
							aria-hidden
							className="pointer-events-none absolute inset-x-0 bottom-0 h-px origin-left bg-foreground/30"
						/>
					</div>
				)}
				<span role="status" aria-live="polite" className="sr-only">
					{announcement}
				</span>
			</Root>
		</DustDeleteContext.Provider>
	);
}
