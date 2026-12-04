"use client";

import { useId, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { LetterIndex } from "@/registry/components/letter-index/letter-index";

const COUNTRIES = [
	"Albania",
	"Argentina",
	"Australia",
	"Austria",
	"Bangladesh",
	"Belgium",
	"Bhutan",
	"Brazil",
	"Canada",
	"Chile",
	"China",
	"Colombia",
	"Croatia",
	"Denmark",
	"Djibouti",
	"Ecuador",
	"Egypt",
	"Estonia",
	"Ethiopia",
	"Fiji",
	"Finland",
	"France",
	"Germany",
	"Ghana",
	"Greece",
	"Guatemala",
	"Haiti",
	"Honduras",
	"Hungary",
	"Iceland",
	"India",
	"Indonesia",
	"Ireland",
	"Italy",
	"Jamaica",
	"Japan",
	"Jordan",
	"Kenya",
	"Kiribati",
	"Laos",
	"Latvia",
	"Lebanon",
	"Madagascar",
	"Malaysia",
	"Mexico",
	"Mongolia",
	"Morocco",
	"Nepal",
	"Netherlands",
	"New Zealand",
	"Norway",
	"Oman",
	"Pakistan",
	"Panama",
	"Peru",
	"Portugal",
	"Romania",
	"Rwanda",
	"Senegal",
	"Singapore",
	"Spain",
	"Sweden",
	"Thailand",
	"Togo",
	"Tunisia",
	"Uganda",
	"Ukraine",
	"Uruguay",
	"Vietnam",
	"Yemen",
	"Zambia",
	"Zimbabwe",
];

type Alphabet = "full" | "sparse";

const ALPHABETS: { value: Alphabet; label: string }[] = [
	{ value: "full", label: "A–Z" },
	{ value: "sparse", label: "Present only" },
];

function Segmented<T extends string>({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: T;
	options: { value: T; label: string }[];
	onChange: (value: T) => void;
}) {
	return (
		<div
			role="group"
			aria-label={label}
			className="inline-flex items-center rounded-full border border-border/80 bg-muted/40 p-0.5"
		>
			{options.map((option) => (
				<button
					key={option.value}
					type="button"
					aria-pressed={value === option.value}
					onClick={() => onChange(option.value)}
					className={cn(
						"cursor-pointer rounded-full px-2.5 py-1 font-medium text-[11.5px] outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60",
						value === option.value
							? "bg-background text-foreground shadow-xs"
							: "text-muted-foreground hover:text-foreground",
					)}
				>
					{option.label}
				</button>
			))}
		</div>
	);
}

function LetterIndexDemo() {
	const [alphabet, setAlphabet] = useState<Alphabet>("full");
	const [bubble, setBubble] = useState(true);
	const [active, setActive] = useState<string | null>("A");
	const listRef = useRef<HTMLDivElement>(null);
	const ignoreScrollUntil = useRef(0);
	const bubbleId = useId();

	const groups = useMemo(() => {
		const map = new Map<string, string[]>();
		for (const name of COUNTRIES) {
			const letter = name[0] as string;
			map.set(letter, [...(map.get(letter) ?? []), name]);
		}
		return [...map];
	}, []);

	const sections = useMemo(() => {
		const result: Record<string, number> = {};
		let index = 0;
		for (const [letter, names] of groups) {
			result[letter] = index;
			index += names.length;
		}
		return result;
	}, [groups]);

	const letters = useMemo(
		() =>
			alphabet === "sparse" ? groups.map(([letter]) => letter) : undefined,
		[alphabet, groups],
	);

	const scrollTo = (letter: string) => {
		const list = listRef.current;
		const section = list?.querySelector<HTMLElement>(
			`[data-section="${letter}"]`,
		);
		if (!list || !section) return;
		ignoreScrollUntil.current = performance.now() + 250;
		list.scrollTop = section.offsetTop;
	};

	const syncFromScroll = () => {
		const list = listRef.current;
		if (!list || performance.now() < ignoreScrollUntil.current) return;
		let current: string | null = null;
		for (const section of list.querySelectorAll<HTMLElement>(
			"[data-section]",
		)) {
			if (section.offsetTop <= list.scrollTop + 1) {
				current = section.dataset.section ?? null;
			}
		}
		setActive(current);
	};

	return (
		<div className="flex w-full max-w-sm flex-col gap-3 px-2 py-2 sm:px-0">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<Segmented
					label="Alphabet"
					value={alphabet}
					options={ALPHABETS}
					onChange={setAlphabet}
				/>
				<label
					htmlFor={bubbleId}
					className="inline-flex cursor-pointer items-center gap-2 font-medium text-[11.5px] text-muted-foreground"
				>
					<input
						id={bubbleId}
						type="checkbox"
						checked={bubble}
						onChange={(event) => setBubble(event.target.checked)}
						className="size-3.5 cursor-pointer accent-foreground"
					/>
					Bubble
				</label>
			</div>

			<div className="relative flex h-[26rem] overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs">
				<div
					ref={listRef}
					onScroll={syncFromScroll}
					className="relative flex-1 overflow-y-auto overscroll-contain pr-2 [scrollbar-width:none]"
				>
					{groups.map(([letter, names]) => (
						<section key={letter} data-section={letter} aria-label={letter}>
							<h3 className="sticky top-0 z-10 border-border/60 border-b bg-card/95 px-4 py-1 font-semibold text-[11px] text-muted-foreground backdrop-blur">
								{letter}
							</h3>
							<ul>
								{names.map((name) => (
									<li key={name} className="px-4 py-2 text-foreground text-sm">
										{name}
									</li>
								))}
							</ul>
						</section>
					))}
				</div>
				<LetterIndex
					letters={letters}
					sections={sections}
					activeLetter={active}
					bubble={bubble}
					onLetterChange={(letter) => {
						setActive(letter);
						scrollTo(letter);
					}}
					className={cn(
						"my-auto mr-1",
						alphabet === "full" && "[--letter-index-row:0.9rem]",
					)}
				/>
			</div>

			<p className="px-1 text-[11.5px] text-muted-foreground leading-relaxed">
				Drag or touch the rail to scrub. Tab to it, use{" "}
				<kbd className="font-sans">↑</kbd> <kbd className="font-sans">↓</kbd>{" "}
				and Enter, or type a letter.
			</p>
		</div>
	);
}

export default LetterIndexDemo;
