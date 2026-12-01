"use client";

import { useEffect, useRef, useState } from "react";

import {
	TextScramble,
	type TextScrambleHandle,
} from "@/registry/components/text-scramble/text-scramble";

const WORDS = ["Precision", "Clarity", "Velocity"] as const;

const SCRAMBLING_SLOTS = [
	{ id: "i", target: "i", glyph: "i", opacity: 0.94, y: -1 },
	{ id: "s", target: "s", glyph: "x", opacity: 0.68 },
	{ id: "i2", target: "i", glyph: "l", opacity: 0.54 },
	{ id: "o", target: "o", glyph: "e", opacity: 0.42 },
	{ id: "n", target: "n", glyph: "v", opacity: 0.3 },
] as const;

/**
 * Capture scene for the 480x360 component gallery card.
 *
 * The static still shows "Precision" cleanly mid-scramble — settled ink on the
 * left and optically width-locked lowercase glyphs resolving left-to-right —
 * so the interaction reads at a glance without hovering. Motion captures load
 * with `?motion` and drive the live `TextScramble` on pointer/click events.
 */
export function TextScrambleCapture() {
	const [motion, setMotion] = useState<boolean | null>(null);
	const [index, setIndex] = useState(0);
	const scrambleRef = useRef<TextScrambleHandle>(null);

	useEffect(() => {
		setMotion(new URLSearchParams(window.location.search).has("motion"));
	}, []);

	if (motion === null) return null;

	if (motion) {
		return (
			<div className="flex w-full flex-col items-center gap-3 px-6 text-center">
				<button
					type="button"
					data-slot="text-scramble-capture-trigger"
					onClick={() => setIndex((current) => (current + 1) % WORDS.length)}
					onPointerEnter={(event) => {
						if (event.pointerType !== "touch") {
							scrambleRef.current?.replay();
						}
					}}
					className="cursor-pointer rounded-md outline-none"
				>
					<TextScramble
						ref={scrambleRef}
						as="span"
						size="xl"
						trigger="manual"
						duration={760}
						speed={36}
						className="mx-auto w-fit text-center text-foreground"
					>
						{WORDS[index]!}
					</TextScramble>
				</button>
			</div>
		);
	}

	return (
		<div className="flex w-full flex-col items-center px-6 text-center">
			<div
				aria-hidden="true"
				className="inline-flex items-baseline font-semibold text-5xl text-foreground leading-[1.06] tracking-[-0.03em] sm:text-6xl sm:tracking-[-0.035em]"
			>
				<span>Prec</span>
				{SCRAMBLING_SLOTS.map((item) => (
					<span key={item.id} className="inline-grid place-items-center">
						<span className="invisible col-start-1 row-start-1">
							{item.target}
						</span>
						<span
							style={{
								opacity: item.opacity,
								transform:
									"y" in item ? `translate3d(0, ${item.y}px, 0)` : undefined,
							}}
							className="col-start-1 row-start-1"
						>
							{item.glyph}
						</span>
					</span>
				))}
			</div>
		</div>
	);
}
