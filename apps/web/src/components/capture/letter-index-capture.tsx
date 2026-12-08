"use client";

import { useEffect, useState } from "react";

import { LETTER_INDEX_ALPHABET } from "@/registry/components/letter-index/letter-index";
import LetterIndexPreview from "@/registry/examples/letter-index-preview";

/** Letters the preview's contact list has no entries for. */
const EMPTY = new Set(["P", "Q", "U", "X", "Z"]);
const FOCUS = "M";
const PEAK = 2;
const SIGMA = 1.35;
const LEAN = 16;
const MAX_COMPRESSION = 0.2;

function erf(value: number) {
	const sign = Math.sign(value);
	const x = Math.abs(value);
	const t = 1 / (1 + 0.3275911 * x);
	const poly =
		t *
		(0.254829592 +
			t *
				(-0.284496736 +
					t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
	return sign * (1 - poly * Math.exp(-x * x));
}

/** Mirrors the rail's dock push: extra rows grown between the top and `row`. */
function grownRows(row: number, pointer: number) {
	const k = SIGMA * Math.SQRT2;
	return (
		(PEAK - 1) *
		SIGMA *
		Math.sqrt(Math.PI / 2) *
		(erf((row - pointer) / k) + erf(pointer / k))
	);
}

const STILL_SECTIONS = [
	{
		letter: "M",
		names: ["Margaret Hamilton", "Marvin Minsky", "Mary Kenneth Keller"],
	},
	{ letter: "N", names: ["Niklaus Wirth"] },
	{ letter: "O", names: ["Ole-Johan Dahl"] },
	{ letter: "R", names: ["Radia Perlman", "Rob Pike"] },
] as const;

function initials(name: string) {
	return name
		.split(/[\s-]/)
		.map((part) => part[0])
		.slice(0, 2)
		.join("");
}

/**
 * Capture scene for the 480x360 component card.
 *
 * The still freezes the preview mid-scrub on "M": the list sits at the M
 * section, the rail bulges around M with its fisheye falloff, and the bubble
 * shows the letter. Motion captures (`?motion`) render the live preview, and
 * the scripted cursor scrubs the rail.
 */
export function LetterIndexCapture() {
	const [motion, setMotion] = useState<boolean | null>(null);

	useEffect(() => {
		setMotion(new URLSearchParams(window.location.search).has("motion"));
	}, []);

	if (motion === null) return null;
	if (motion) return <LetterIndexPreview />;

	const focusRow = LETTER_INDEX_ALPHABET.indexOf(FOCUS) + 0.5;

	return (
		<div
			aria-hidden="true"
			className="relative flex h-80 w-full max-w-sm overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs"
		>
			<div className="relative flex-1 overflow-hidden pr-2">
				{STILL_SECTIONS.map(({ letter, names }) => (
					<section key={letter}>
						<h3 className="border-border/60 border-b bg-card/95 px-4 py-1 font-semibold text-[11px] text-muted-foreground">
							{letter}
						</h3>
						<ul>
							{names.map((name) => (
								<li
									key={name}
									className="flex items-center gap-2.5 px-4 py-1.5 text-foreground text-sm"
								>
									<span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted font-medium text-[10px] text-muted-foreground">
										{initials(name)}
									</span>
									{name}
								</li>
							))}
						</ul>
					</section>
				))}
			</div>
			<div className="relative my-auto mr-1 flex w-7 shrink-0 flex-col [--letter-index-row:0.72rem]">
				{LETTER_INDEX_ALPHABET.map((letter, index) => {
					const distance = index + 0.5 - focusRow;
					const scale =
						1 +
						(PEAK - 1) * Math.exp(-(distance * distance) / (2 * SIGMA * SIGMA));
					const count = LETTER_INDEX_ALPHABET.length;
					const total = grownRows(count, focusRow);
					const absorbed = Math.min(total, MAX_COMPRESSION * count);
					const spread =
						grownRows(index + 0.5, focusRow) -
						(absorbed * (index + 0.5)) / count -
						(total - absorbed) / 2;
					return (
						<span
							key={letter}
							className={
								EMPTY.has(letter)
									? "flex h-[var(--letter-index-row)] items-center justify-center font-semibold text-[length:min(11px,calc(var(--letter-index-row)*0.88))] text-muted-foreground/35 leading-none"
									: letter === FOCUS
										? "flex h-[var(--letter-index-row)] items-center justify-center font-semibold text-[length:min(11px,calc(var(--letter-index-row)*0.88))] text-foreground leading-none"
										: "flex h-[var(--letter-index-row)] items-center justify-center font-semibold text-[length:min(11px,calc(var(--letter-index-row)*0.88))] text-muted-foreground leading-none"
							}
						>
							<span
								className="flex h-full items-center justify-center"
								style={{
									transform: `translateX(${(1 - scale) * LEAN}px) translateY(${spread * 100}%) scale(${scale})`,
								}}
							>
								{letter}
							</span>
						</span>
					);
				})}
				<div
					className="absolute right-full mr-6 flex size-14 items-center justify-center rounded-full bg-foreground font-semibold text-2xl text-background shadow-lg"
					style={{ top: `calc(${focusRow} * var(--letter-index-row) - 28px)` }}
				>
					{FOCUS}
				</div>
			</div>
		</div>
	);
}
