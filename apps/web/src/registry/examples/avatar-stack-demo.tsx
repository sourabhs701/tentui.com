"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useId, useState } from "react";

import { cn } from "@/lib/utils";
import {
	AvatarStack,
	type AvatarStackPerson,
	type AvatarStackSize,
} from "@/registry/components/avatar-stack/avatar-stack";

const portrait = (id: string) =>
	`https://images.unsplash.com/photo-${id}?auto=format&fit=crop&crop=faces&w=256&h=256&q=75`;

const PEOPLE: AvatarStackPerson[] = [
	{ name: "Maya Okafor", src: portrait("1494790108377-be9c29b29330") },
	{ name: "Theo Lindqvist", src: portrait("1500648767791-00dcc994a43e") },
	{ name: "Sofia Marchetti", src: portrait("1438761681033-6461ffad8d80") },
	{ name: "Daniel Reyes", src: portrait("1507003211169-0a1dd7228f2d") },
	{ name: "Ines Duarte", src: portrait("1488426862026-3ee34a7d66df") },
	{ name: "Hana Watanabe", src: portrait("1544005313-94ddf0286df2") },
	{ name: "Jonah Feld", src: portrait("1506794778202-cad84cf45f1d") },
	{ name: "Amara Nwosu", src: portrait("1531123897727-8f129e1688ce") },
	{ name: "Lucas Moreau" },
	{ name: "Priya Raman" },
];

/** A URL that never resolves, to show the initials fallback. */
const BROKEN_SRC =
	"https://images.unsplash.com/photo-0000000000000-broken?w=128";

const SIZES: { value: AvatarStackSize; label: string }[] = [
	{ value: "sm", label: "SM" },
	{ value: "md", label: "MD" },
	{ value: "lg", label: "LG" },
];

type Mode = "hover" | "controlled";

const MODES: { value: Mode; label: string }[] = [
	{ value: "hover", label: "Hover" },
	{ value: "controlled", label: "Controlled" },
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

function Slider({
	label,
	value,
	min,
	max,
	onChange,
}: {
	label: string;
	value: number;
	min: number;
	max: number;
	onChange: (value: number) => void;
}) {
	const id = useId();
	return (
		<div className="flex items-center gap-3">
			<label
				htmlFor={id}
				className="w-14 shrink-0 font-medium text-muted-foreground text-xs"
			>
				{label}
			</label>
			<input
				id={id}
				type="range"
				min={min}
				max={max}
				step={1}
				value={value}
				onChange={(event) => onChange(Number(event.target.value))}
				className="h-1 w-full cursor-pointer accent-foreground"
			/>
			<output
				htmlFor={id}
				className="w-6 shrink-0 text-right font-mono text-muted-foreground text-xs tabular-nums"
			>
				{value}
			</output>
		</div>
	);
}

const iconButton =
	"inline-flex size-7 cursor-pointer items-center justify-center rounded-lg border border-border/80 bg-background text-muted-foreground outline-none transition-[background-color,color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40";

function AvatarStackDemo() {
	const [size, setSize] = useState<AvatarStackSize>("md");
	const [mode, setMode] = useState<Mode>("hover");
	const [count, setCount] = useState(8);
	const [max, setMax] = useState(4);
	const [broken, setBroken] = useState(false);
	const [active, setActive] = useState<number | null>(null);
	const [opened, setOpened] = useState<AvatarStackPerson[] | null>(null);

	const people = PEOPLE.slice(0, count).map((person, index) =>
		broken && index === 1 ? { ...person, src: BROKEN_SRC } : person,
	);
	const shown = Math.min(max, people.length);
	const controlled = mode === "controlled";

	const step = (delta: number) =>
		setActive((current) => {
			if (current === null) return delta > 0 ? 0 : shown - 1;
			const next = current + delta;
			return next < 0 || next >= shown ? null : next;
		});

	return (
		<div className="flex w-full max-w-lg flex-col gap-4 px-2 py-2 sm:px-0">
			<section className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
				<div className="flex flex-wrap items-center gap-2">
					<Segmented
						label="Size"
						value={size}
						options={SIZES}
						onChange={setSize}
					/>
					<Segmented
						label="Mode"
						value={mode}
						options={MODES}
						onChange={(next) => {
							setMode(next);
							setActive(null);
						}}
					/>
					<button
						type="button"
						aria-pressed={broken}
						onClick={() => setBroken((value) => !value)}
						className={cn(
							"cursor-pointer rounded-full border border-border/80 px-2.5 py-1 font-medium text-[11.5px] outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60",
							broken
								? "bg-foreground text-background"
								: "bg-muted/40 text-muted-foreground hover:text-foreground",
						)}
					>
						Broken image
					</button>
				</div>

				{/* The ring follows the card surface, so overlaps read as cut-outs. */}
				<div className="flex min-h-32 items-end justify-center pb-6 [--avatar-stack-ring:var(--card)]">
					<AvatarStack
						// Remounting on mode change drops back to uncontrolled state cleanly.
						key={mode}
						people={people}
						max={max}
						size={size}
						label="Project members"
						activeIndex={controlled ? active : undefined}
						onActiveIndexChange={controlled ? setActive : undefined}
						onOverflowClick={setOpened}
					/>
				</div>

				{controlled ? (
					<div className="flex items-center justify-center gap-2">
						<button
							type="button"
							aria-label="Previous person"
							onClick={() => step(-1)}
							className={iconButton}
						>
							<ChevronLeftIcon aria-hidden="true" className="size-3.5" />
						</button>
						<code className="min-w-28 text-center font-mono text-muted-foreground text-xs">
							activeIndex={active === null ? "null" : active}
						</code>
						<button
							type="button"
							aria-label="Next person"
							onClick={() => step(1)}
							className={iconButton}
						>
							<ChevronRightIcon aria-hidden="true" className="size-3.5" />
						</button>
					</div>
				) : null}

				<div className="flex flex-col gap-2.5">
					<Slider
						label="People"
						value={count}
						min={1}
						max={PEOPLE.length}
						onChange={(value) => {
							setCount(value);
							setActive(null);
						}}
					/>
					<Slider
						label="Max"
						value={max}
						min={1}
						max={8}
						onChange={(value) => {
							setMax(value);
							setActive(null);
						}}
					/>
				</div>

				<p
					aria-live="polite"
					className="min-h-4 text-center text-muted-foreground text-xs"
				>
					{opened
						? `onOverflowClick: ${opened.map((person) => person.name.split(" ")[0]).join(", ")}`
						: "Press the +N badge to list everyone hidden."}
				</p>
			</section>
		</div>
	);
}

export default AvatarStackDemo;
