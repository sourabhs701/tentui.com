"use client";

import { MotionConfig } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	type LiveCursorPosition,
	LiveCursors,
	type LiveCursorUser,
	useLiveCursor,
} from "@/registry/components/live-cursors/live-cursors";

const SELF = "you";
const IDLE_AFTER = 3000;

const ROSTER = [
	{ id: "maya", name: "Maya Chen", color: "#e11d48" },
	{ id: "leo", name: "Leo Park", color: "#2563eb" },
	{ id: "priya", name: "Priya Nair", color: "#f59e0b" },
	{ id: "sam", name: "Sam Okafor", color: "#059669" },
	{ id: "ines", name: "Inès Duval", color: "#7c3aed" },
	{ id: "kai", name: "Kai", color: "#db2777" },
] as const;

type Remote = LiveCursorUser;

const clamp = (v: number) => Math.min(0.96, Math.max(0.04, v));

/** A nearby point, sometimes a jump across the board, like a real editor. */
function wander(x: number, y: number) {
	if (Math.random() < 0.18)
		return { x: clamp(Math.random()), y: clamp(Math.random()) };
	return {
		x: clamp(x + (Math.random() - 0.5) * 0.34),
		y: clamp(y + (Math.random() - 0.5) * 0.3),
	};
}

function Toggle({
	pressed,
	onPressedChange,
	children,
}: {
	pressed: boolean;
	onPressedChange: (pressed: boolean) => void;
	children: string;
}) {
	return (
		<button
			type="button"
			aria-pressed={pressed}
			onClick={() => onPressedChange(!pressed)}
			className={cn(
				"cursor-pointer rounded-full border border-border/80 px-2.5 py-1 font-medium text-[11.5px] outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-2",
				pressed
					? "bg-foreground text-background"
					: "bg-muted/40 text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground",
			)}
		>
			{children}
		</button>
	);
}

function ActionButton({
	onClick,
	disabled,
	children,
}: {
	onClick: () => void;
	disabled?: boolean;
	children: string;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			disabled={disabled}
			className="cursor-pointer rounded-full border border-border/80 bg-background px-2.5 py-1 font-medium text-[11.5px] outline-none transition-[background-color,opacity] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-45 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/60"
		>
			{children}
		</button>
	);
}

function LiveCursorsDemo() {
	const boardRef = useRef<HTMLDivElement>(null);
	const [remotes, setRemotes] = useState<Remote[]>(() =>
		ROSTER.slice(0, 3).map((person, i) => ({
			...person,
			x: [0.22, 0.58, 0.88][i],
			y: [0.36, 0.7, 0.3][i],
		})),
	);
	const [me, setMe] = useState<LiveCursorPosition | null>(null);
	const [wandering, setWandering] = useState(true);
	const [huddling, setHuddling] = useState(false);
	const [leoIdle, setLeoIdle] = useState(false);
	const [reduceMotion, setReduceMotion] = useState(false);

	// Simulated presence updates. Without an update a cursor goes idle, so
	// a huddle keeps nudging everyone around one sticky note.
	useEffect(() => {
		if (!wandering && !huddling) return;
		const timer = window.setInterval(() => {
			setRemotes((prev) =>
				prev.map((r, i) => {
					if (r.id === "leo" && leoIdle) return r;
					if (huddling) {
						return {
							...r,
							x: 0.44 + (i % 2) * 0.02 + (Math.random() - 0.5) * 0.02,
							y: 0.44 + i * 0.015 + (Math.random() - 0.5) * 0.02,
						};
					}
					if (Math.random() < 0.45) return r;
					return { ...r, ...wander(r.x, r.y) };
				}),
			);
		}, 650);
		return () => window.clearInterval(timer);
	}, [wandering, huddling, leoIdle]);

	useLiveCursor(boardRef, setMe, { coordinates: "fraction" });

	const add = useCallback(() => {
		setRemotes((prev) => {
			const person = ROSTER.find((p) => !prev.some((r) => r.id === p.id));
			if (!person) return prev;
			return [
				...prev,
				{
					...person,
					x: clamp(Math.random()),
					y: clamp(Math.random()),
				},
			];
		});
	}, []);

	// Leo's next update brings his cursor back right away.
	const toggleLeoIdle = useCallback((idle: boolean) => {
		setLeoIdle(idle);
		if (idle) return;
		setRemotes((prev) =>
			prev.map((r) => (r.id === "leo" ? { ...r, ...wander(r.x, r.y) } : r)),
		);
	}, []);

	const remove = useCallback(() => {
		setRemotes((prev) => prev.slice(0, -1));
	}, []);

	const users: LiveCursorUser[] = [
		...remotes,
		...(me ? [{ id: SELF, name: "You", x: me.x, y: me.y }] : []),
	];
	const here = [
		...(me ? [{ id: SELF, name: "You", color: "#71717a" }] : []),
		...remotes,
	];

	return (
		<MotionConfig reducedMotion={reduceMotion ? "always" : "never"}>
			<div className="flex w-full max-w-[34rem] flex-col gap-3">
				<div className="flex items-center justify-between gap-3">
					<div className="flex items-center gap-2">
						<div className="flex -space-x-1.5">
							{here.map((person) => (
								<span
									key={person.id}
									title={person.name}
									className={cn(
										"grid size-6 place-items-center rounded-full font-semibold text-[10px] text-white ring-2 ring-background transition-opacity duration-300",
										person.id === "leo" && leoIdle && "opacity-40",
									)}
									style={{ backgroundColor: person.color }}
								>
									{person.name.charAt(0)}
								</span>
							))}
						</div>
						<span className="text-[12px] text-muted-foreground tabular-nums">
							{here.length} here
						</span>
					</div>
					<span className="text-[11.5px] text-muted-foreground tabular-nums">
						{me
							? `You: ${me.x.toFixed(2)}, ${me.y.toFixed(2)}`
							: "Move over the board"}
					</span>
				</div>

				<div
					ref={boardRef}
					className="relative h-80 w-full overflow-hidden rounded-2xl border border-border/70 bg-[radial-gradient(circle,var(--color-border)_1px,transparent_1.2px)] bg-background bg-size-[16px_16px] shadow-xs"
				>
					<div
						aria-hidden="true"
						className="absolute top-[38%] left-[34%] w-[24%] min-w-32 rotate-1 rounded-md bg-amber-100 p-2.5 text-[11px] text-amber-950 leading-snug shadow-sm dark:bg-amber-300/20 dark:text-amber-100"
					>
						Q1 roadmap: who owns onboarding?
					</div>
					<div
						aria-hidden="true"
						className="absolute top-[12%] left-[8%] h-[18%] w-[30%] rounded-lg border border-border border-dashed"
					/>
					<div
						aria-hidden="true"
						className="absolute right-[8%] bottom-[12%] h-[22%] w-[26%] rounded-lg border border-border bg-muted/40"
					/>
					<LiveCursors
						users={users}
						self={SELF}
						coordinates="fraction"
						idleAfter={IDLE_AFTER}
						label="People on this board"
					/>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<ActionButton
						onClick={add}
						disabled={remotes.length >= ROSTER.length}
					>
						Add person
					</ActionButton>
					<ActionButton onClick={remove} disabled={remotes.length === 0}>
						Remove
					</ActionButton>
					<span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />
					<Toggle pressed={wandering} onPressedChange={setWandering}>
						Random motion
					</Toggle>
					<Toggle pressed={huddling} onPressedChange={setHuddling}>
						Huddle
					</Toggle>
					<Toggle pressed={leoIdle} onPressedChange={toggleLeoIdle}>
						Leo goes idle
					</Toggle>
					<Toggle pressed={reduceMotion} onPressedChange={setReduceMotion}>
						Reduce motion
					</Toggle>
				</div>
				<p className="text-[11.5px] text-muted-foreground">
					Idle after {IDLE_AFTER / 1000}s without an update. Your own pointer is
					sent as “You” but never drawn for you.
				</p>
			</div>
		</MotionConfig>
	);
}

export default LiveCursorsDemo;
