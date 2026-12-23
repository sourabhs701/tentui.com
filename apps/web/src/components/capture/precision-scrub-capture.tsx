"use client";

import { useEffect, useRef, useState } from "react";

import { PrecisionScrub } from "@/registry/components/precision-scrub/precision-scrub";
import {
	chapterAt,
	formatTime,
} from "@/registry/examples/precision-scrub-preview";

const DURATION = 6760;
const START = 2537;

/**
 * Framed for the 480x360 component card. The still is held mid-scrub at quarter
 * speed: the track open into a ruler with its ticks spread, tethered to the
 * pointer below. With `?motion` it starts at rest and the video scenario drags
 * for real; the value glides back after each release so the clip loops.
 */
export function PrecisionScrubCapture() {
	const root = useRef<HTMLDivElement>(null);
	const [time, setTime] = useState(START);
	const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);

	useEffect(() => {
		const element = root.current;
		if (!element || new URLSearchParams(window.location.search).has("motion"))
			return;
		// Keeps the stage from shooting until the held scrub has settled.
		element.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1600 });
		const timer = window.setTimeout(() => {
			const track = element.querySelector<HTMLElement>("[role=slider]");
			const thumb = element.querySelector<HTMLElement>(
				"[data-slot=precision-scrub-thumb]",
			);
			if (!track || !thumb) return;
			const box = thumb.getBoundingClientRect();
			const x = box.left + box.width / 2;
			const y = box.top + box.height / 2;
			// A synthetic pointer can't be captured; the scrub works without it.
			track.setPointerCapture = () => undefined;
			const send = (type: string, dx: number, dy: number) =>
				track.dispatchEvent(
					new PointerEvent(type, {
						bubbles: true,
						cancelable: true,
						pointerId: 77,
						pointerType: "mouse",
						isPrimary: true,
						button: 0,
						buttons: 1,
						clientX: x + dx,
						clientY: y + dy,
					}),
				);
			send("pointerdown", 0, 0);
			send("pointermove", 6, 40);
			send("pointermove", 18, 90);
			send("pointermove", 84, 142);
			// The stage is zoomed, so its px are larger than client px.
			const zoom = box.width / thumb.offsetWidth;
			setPointer({ x: (x + 84) / zoom, y: (y + 142) / zoom });
		}, 300);
		return () => window.clearTimeout(timer);
	}, []);

	return (
		<>
			<div ref={root} className="w-[21rem] -translate-y-10">
				<PrecisionScrub
					label="Episode 48"
					value={time}
					onValueChange={setTime}
					onValueCommit={() => window.setTimeout(() => setTime(START), 900)}
					max={DURATION}
					ticks={[1, 5, 15, 60, 300, 900]}
					format={formatTime}
					startLabel={chapterAt(time)}
					endLabel={`-${formatTime(DURATION - time)}`}
					sound={false}
					haptics={false}
				/>
			</div>
			{pointer ? (
				<span
					aria-hidden
					className="fixed size-5 rounded-full border-2 border-foreground/70 bg-foreground/15"
					style={{
						left: pointer.x,
						top: pointer.y,
						translate: "-50% -50%",
					}}
				/>
			) : null}
		</>
	);
}
