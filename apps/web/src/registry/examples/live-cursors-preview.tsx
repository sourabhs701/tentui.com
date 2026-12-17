"use client";

import { useEffect, useState } from "react";

import {
	LiveCursors,
	type LiveCursorUser,
} from "@/registry/components/live-cursors/live-cursors";

type Waypoint = [x: number, y: number];

// Each teammate loops through their own path, in fractions of the board.
// Priya works along the right edge, so her tag flips to the left.
const PEOPLE: {
	id: string;
	name: string;
	color: string;
	every: number;
	path: Waypoint[];
}[] = [
	{
		id: "maya",
		name: "Maya",
		color: "#e11d48",
		every: 1500,
		path: [
			[0.24, 0.42],
			[0.36, 0.58],
			[0.2, 0.7],
			[0.3, 0.36],
		],
	},
	{
		id: "leo",
		name: "Leo",
		color: "#2563eb",
		every: 1900,
		path: [
			[0.38, 0.8],
			[0.46, 0.5],
			[0.62, 0.62],
			[0.5, 0.82],
		],
	},
	{
		id: "priya",
		name: "Priya",
		color: "#f59e0b",
		every: 1700,
		path: [
			[0.92, 0.52],
			[0.86, 0.36],
			[0.93, 0.42],
			[0.84, 0.24],
		],
	},
];

function usePresenceLoop() {
	const [step, setStep] = useState<Record<string, number>>({});

	useEffect(() => {
		const timers = PEOPLE.map((person, index) => {
			let current = 0;
			let timer = 0;
			const next = () => {
				current += 1;
				setStep((prev) => ({ ...prev, [person.id]: current }));
				timer = window.setTimeout(next, person.every);
			};
			timer = window.setTimeout(next, 600 + index * 420);
			return () => window.clearTimeout(timer);
		});
		return () => {
			for (const clear of timers) clear();
		};
	}, []);

	return PEOPLE.map<LiveCursorUser>((person) => {
		const [x, y] = person.path[(step[person.id] ?? 0) % person.path.length];
		return { id: person.id, name: person.name, color: person.color, x, y };
	});
}

function LiveCursorsPreview() {
	const users = usePresenceLoop();

	return (
		<div className="relative h-64 w-full max-w-[25rem] overflow-hidden rounded-2xl border border-border/70 bg-background shadow-xs">
			<Board />
			<LiveCursors users={users} coordinates="fraction" idleAfter={0} />
		</div>
	);
}

function Board() {
	return (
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
	);
}

export default LiveCursorsPreview;
