"use client";

import { useEffect, useRef } from "react";

import {
	SignatureStroke,
	type SignatureStrokeProps,
} from "@/registry/components/signature-stroke/signature-stroke";

/** "Mira" and a flourish, in a 300x120 box that matches the 5:2 pad. */
const SIGNATURE = [
	"M38 88C44 70 50 44 54 36C58 30 60 40 60 52C60 64 60 76 62 84C64 70 70 44 76 38C82 32 84 44 84 56C84 68 84 78 88 86C92 92 98 84 102 74C104 68 104 78 108 84C112 88 118 82 122 72C124 66 126 60 128 60C130 66 132 68 138 66C141 65 142 72 142 80C146 70 154 66 160 70C166 74 160 88 152 88C144 88 148 72 162 72C164 80 164 88 172 88C180 88 188 80 194 74",
	"M105 58L107 56",
	"M44 104C100 101 170 99 236 93C252 91 266 87 262 81",
];
const BOX = { width: 300, height: 120 };
/** Pen speed in box units per ms, per stroke: flourishes are quick and thin. */
const SPEEDS = [0.32, 0.32, 0.6];
const LIFT_MS = 140;

type Point = { x: number; y: number };

function samplePaths(paths: string[]) {
	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.setAttribute("aria-hidden", "true");
	svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
	document.body.appendChild(svg);
	const strokes = paths.map((d) => {
		const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
		path.setAttribute("d", d);
		svg.appendChild(path);
		const length = path.getTotalLength();
		const steps = Math.max(2, Math.ceil(length / 1.5));
		const points: Point[] = [];
		for (let i = 0; i <= steps; i++) {
			const point = path.getPointAtLength((length * i) / steps);
			points.push({ x: point.x, y: point.y });
		}
		return { points, length };
	});
	svg.remove();
	return strokes;
}

const easeInOut = (t: number) =>
	t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

/**
 * Signs the pad by feeding pointer events through the component, the same
 * path a real pen takes. With `hold`, the pen stops on the last stroke and
 * stays down, so the tail is still wet. A real press takes over at once.
 */
function useSignatureReplay(
	rootRef: React.RefObject<HTMLDivElement | null>,
	{ enabled, hold }: { enabled: boolean; hold: boolean },
) {
	useEffect(() => {
		const root = rootRef.current;
		const pad = root?.querySelector<HTMLElement>(
			'[data-slot="signature-stroke-pad"]',
		);
		if (!enabled || !root || !pad) return;
		const strokes = samplePaths(SIGNATURE);
		let frame = 0;
		let timer = 0;
		let penDown = false;
		let stopped = false;

		const send = (type: string, point: Point) => {
			const rect = pad.getBoundingClientRect();
			pad.dispatchEvent(
				new PointerEvent(type, {
					bubbles: true,
					cancelable: true,
					pointerId: 41,
					pointerType: "mouse",
					isPrimary: true,
					button: 0,
					buttons: type === "pointerup" ? 0 : 1,
					pressure: type === "pointerup" ? 0 : 0.5,
					clientX: rect.left + (point.x / BOX.width) * rect.width,
					clientY: rect.top + (point.y / BOX.height) * rect.height,
				}),
			);
		};

		const stop = () => {
			if (stopped) return;
			stopped = true;
			cancelAnimationFrame(frame);
			clearTimeout(timer);
		};

		const draw = (index: number) => {
			const stroke = strokes[index];
			if (!stroke || stopped) return;
			const last = index === strokes.length - 1;
			const end = hold && last ? 0.86 : 1;
			const duration = (stroke.length * end) / SPEEDS[index];
			let start = 0;
			send("pointerdown", stroke.points[0]);
			penDown = true;
			const step = (now: number) => {
				if (stopped) return;
				start ||= now;
				const t = Math.min((now - start) / duration, 1);
				const at = easeInOut(t) * end * (stroke.points.length - 1);
				const i = Math.floor(at);
				const a = stroke.points[i];
				const b = stroke.points[Math.min(i + 1, stroke.points.length - 1)];
				const f = at - i;
				send("pointermove", {
					x: a.x + (b.x - a.x) * f,
					y: a.y + (b.y - a.y) * f,
				});
				if (t < 1) {
					frame = requestAnimationFrame(step);
					return;
				}
				if (hold && last) return;
				send("pointerup", stroke.points[stroke.points.length - 1]);
				penDown = false;
				timer = window.setTimeout(() => draw(index + 1), LIFT_MS);
			};
			frame = requestAnimationFrame(step);
		};

		// A real press ends the replay; lift the replay pen first so the
		// user's stroke starts cleanly.
		const takeOver = (event: PointerEvent) => {
			if (!event.isTrusted) return;
			stop();
			if (penDown) {
				penDown = false;
				pad.dispatchEvent(
					new PointerEvent("pointerup", { bubbles: true, pointerId: 41 }),
				);
			}
		};
		root.addEventListener("pointerdown", takeOver, true);
		timer = window.setTimeout(() => draw(0), 400);
		return () => {
			stop();
			root.removeEventListener("pointerdown", takeOver, true);
		};
	}, [rootRef, enabled, hold]);
}

export type SignatureStrokePreviewProps = Partial<SignatureStrokeProps> & {
	/** Sign the pad on mount. */
	replay?: boolean;
	/** Keep the pen down on the last stroke, so its tail stays wet. */
	hold?: boolean;
};

export default function SignatureStrokePreview({
	replay = true,
	hold = false,
	...props
}: SignatureStrokePreviewProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	useSignatureReplay(rootRef, { enabled: replay, hold });

	return (
		<div ref={rootRef} className="w-full max-w-sm px-4">
			<SignatureStroke {...props} />
		</div>
	);
}
