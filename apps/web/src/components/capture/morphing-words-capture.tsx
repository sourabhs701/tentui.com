"use client";

import { PauseIcon } from "lucide-react";
import { useEffect, useState } from "react";

import MorphingWordsPreview from "@/registry/examples/morphing-words-preview";

/**
 * "designers" mid-morph into "developers": the shared d, e, e, r, s hold
 * their identity while the outgoing letters lift away and the incoming ones
 * rise in, staggered, as the slot widens.
 */
const OUTGOING = "designers";
const INCOMING = [
	{ char: "d", y: 0, opacity: 1 },
	{ char: "e", y: 0, opacity: 1 },
	{ char: "v", y: 0, opacity: 1 },
	{ char: "e", y: 0, opacity: 1 },
	{ char: "l", y: 8, opacity: 0.85 },
	{ char: "o", y: 16, opacity: 0.62 },
	{ char: "p", y: 26, opacity: 0.4 },
	{ char: "e", y: 0, opacity: 1 },
	{ char: "r", y: 0, opacity: 1 },
	{ char: "s", y: 0, opacity: 1 },
] as const;

/** Shared letters, by index in each word, that stay solid in both layers. */
const SHARED_OUTGOING = new Set([0, 1, 6, 7, 8]);

/**
 * Capture scene for the 480x360 component card.
 *
 * The still freezes the hero headline mid-morph, so the shared-letter motion
 * reads without playing. Motion captures (`?motion`) render the live preview.
 */
export function MorphingWordsCapture() {
	const [motion, setMotion] = useState<boolean | null>(null);

	useEffect(() => {
		setMotion(new URLSearchParams(window.location.search).has("motion"));
	}, []);

	if (motion === null) return null;
	if (motion) return <MorphingWordsPreview />;

	return (
		<div
			aria-hidden="true"
			className="flex w-full max-w-md flex-col items-center gap-6 px-4 text-center"
		>
			<p className="font-semibold text-4xl text-muted-foreground leading-[1.1] tracking-[-0.035em] sm:text-5xl">
				Built for
				<br />
				<span className="relative inline-grid whitespace-pre align-baseline text-foreground">
					{/* The slot has nearly settled on the new word's width. */}
					<span className="invisible [grid-area:1/1]">developers</span>
					<span className="absolute top-0 left-0">
						{Array.from(OUTGOING, (char, index) =>
							SHARED_OUTGOING.has(index) ? (
								<span
									// Letters repeat, so position is the identity.
									key={index}
									className="invisible"
								>
									{char}
								</span>
							) : (
								<span
									key={index}
									className="inline-block blur-[2px]"
									style={{ opacity: 0.12, transform: "translateY(-34%)" }}
								>
									{char}
								</span>
							),
						)}
					</span>
					<span className="absolute top-0 left-0">
						{INCOMING.map((glyph, index) => (
							<span
								key={index}
								className="inline-block"
								style={{
									opacity: glyph.opacity,
									transform: `translateY(${glyph.y}%)`,
									filter: glyph.y > 12 ? "blur(1.5px)" : undefined,
								}}
							>
								{glyph.char}
							</span>
						))}
					</span>
				</span>
			</p>
			<span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border/80 bg-background px-3 font-medium text-muted-foreground text-xs">
				<PauseIcon className="size-3" />
				Pause
			</span>
		</div>
	);
}
