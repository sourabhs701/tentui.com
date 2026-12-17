"use client";

import { useEffect, useRef, useState } from "react";

import {
	LiveCursors,
	type LiveCursorUser,
} from "@/registry/components/live-cursors/live-cursors";

type Point = [x: number, y: number];

const PEOPLE = [
	{ id: "maya", name: "Maya", color: "#e11d48" },
	{ id: "leo", name: "Leo", color: "#2563eb" },
	{ id: "priya", name: "Priya", color: "#f59e0b" },
] as const;

type Id = (typeof PEOPLE)[number]["id"];

/** Rest positions: Priya sits by the right edge, so her tag is flipped. */
const REST: Record<Id, Point> = {
	maya: [0.26, 0.42],
	leo: [0.38, 0.8],
	priya: [0.92, 0.52],
};

/**
 * The video's script, in ms after the scenario starts. Leo glides up next to
 * Maya at 2.7 s so their tags stack, and everyone is back at rest by ~6.8 s
 * so the clip loops.
 */
const SCRIPT: [at: number, id: Id, to: Point][] = [
	[700, "maya", [0.36, 0.58]],
	[900, "priya", [0.86, 0.52]],
	[1100, "leo", [0.47, 0.5]],
	[2100, "maya", [0.3, 0.4]],
	[2400, "priya", [0.93, 0.4]],
	[2700, "leo", [0.33, 0.45]],
	[3900, "priya", [0.84, 0.22]],
	[4100, "maya", [0.18, 0.66]],
	[4300, "leo", [0.6, 0.6]],
	[5200, "maya", REST.maya],
	[5500, "priya", REST.priya],
	[5800, "leo", REST.leo],
];

/**
 * Deterministic 4:3 capture scene for the /components index card: a shared
 * board with three teammates' cursors. The still shows them at rest; the
 * video scenario fires `live-cursors-capture` and the script glides them.
 */
export function LiveCursorsCapture() {
	const ref = useRef<HTMLDivElement>(null);
	const [positions, setPositions] = useState<Record<Id, Point>>(REST);

	useEffect(() => {
		ref.current?.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 600 });
		let timers: number[] = [];
		const start = () => {
			for (const timer of timers) window.clearTimeout(timer);
			setPositions(REST);
			timers = SCRIPT.map(([at, id, to]) =>
				window.setTimeout(
					() => setPositions((prev) => ({ ...prev, [id]: to })),
					at,
				),
			);
		};
		window.addEventListener("live-cursors-capture", start);
		return () => {
			window.removeEventListener("live-cursors-capture", start);
			for (const timer of timers) window.clearTimeout(timer);
		};
	}, []);

	const users = PEOPLE.map<LiveCursorUser>((person) => ({
		...person,
		x: positions[person.id][0],
		y: positions[person.id][1],
	}));

	return (
		<div
			ref={ref}
			className="relative h-60 w-[21rem] overflow-hidden rounded-2xl border border-border/70 bg-background shadow-xs"
		>
			<div
				aria-hidden="true"
				className="absolute inset-0 select-none bg-[radial-gradient(circle,var(--color-border)_1px,transparent_1.2px)] bg-size-[16px_16px]"
			>
				<div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-md border border-border/70 bg-background/90 px-2 py-1 font-medium text-[11px] text-muted-foreground">
					<span className="size-1.5 rounded-full bg-emerald-500" />
					Launch board
				</div>
				<div className="absolute top-[28%] left-[12%] h-[44%] w-[44%] rounded-lg border border-border bg-muted/40 p-2.5">
					<div className="h-2 w-14 rounded-full bg-foreground/15" />
					<div className="mt-1.5 h-2 w-24 rounded-full bg-foreground/10" />
					<div className="mt-3 grid grid-cols-3 gap-1.5">
						<div className="aspect-square rounded-md bg-rose-200/80 dark:bg-rose-400/25" />
						<div className="aspect-square rounded-md bg-sky-200/80 dark:bg-sky-400/25" />
						<div className="aspect-square rounded-md bg-amber-200/80 dark:bg-amber-400/25" />
					</div>
				</div>
				<div className="absolute top-[64%] left-[46%] w-[26%] -rotate-2 rounded-md bg-amber-100 p-2 text-[10px] text-amber-950 leading-snug shadow-sm dark:bg-amber-300/20 dark:text-amber-100">
					Ship the hero by Friday
				</div>
				<div className="absolute top-[18%] right-[6%] w-[22%] rotate-2 rounded-md bg-sky-100 p-2 text-[10px] text-sky-950 leading-snug shadow-sm dark:bg-sky-300/20 dark:text-sky-100">
					New pricing copy
				</div>
			</div>
			<LiveCursors users={users} coordinates="fraction" idleAfter={0} />
		</div>
	);
}
