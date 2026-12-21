"use client";

import { GripVerticalIcon } from "lucide-react";
import { MotionConfig } from "motion/react";
import { useId, useState } from "react";

import { cn } from "@/lib/utils";
import { ReorderList } from "@/registry/components/reorder-list/reorder-list";
import { TaskRow, tasks } from "@/registry/examples/reorder-list-preview";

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
				"cursor-pointer rounded-full border border-border/80 px-2.5 py-1 font-medium text-[11.5px] outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60",
				pressed
					? "bg-foreground text-background"
					: "bg-muted/40 text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground",
			)}
		>
			{children}
		</button>
	);
}

function CountSlider({
	value,
	onChange,
}: {
	value: number;
	onChange: (value: number) => void;
}) {
	const id = useId();
	return (
		<div className="flex items-center gap-3">
			<label
				htmlFor={id}
				className="shrink-0 font-medium text-muted-foreground text-xs"
			>
				Rows
			</label>
			<input
				id={id}
				type="range"
				min={3}
				max={tasks.length}
				step={1}
				value={value}
				onChange={(event) => onChange(Number(event.target.value))}
				className="h-1 w-full cursor-pointer accent-foreground"
			/>
			<output
				htmlFor={id}
				className="w-4 shrink-0 text-right font-mono text-muted-foreground text-xs tabular-nums"
			>
				{value}
			</output>
		</div>
	);
}

/** The row the "Lock a row" toggle disables. */
const LOCKED_ID = "review";

function ReorderListDemo() {
	const [count, setCount] = useState(6);
	const [mixed, setMixed] = useState(false);
	const [locked, setLocked] = useState(false);
	const [scroll, setScroll] = useState(false);
	const [handleOnly, setHandleOnly] = useState(false);
	const [reduceMotion, setReduceMotion] = useState(false);
	const [order, setOrder] = useState(() => tasks.map((task) => task.id));
	const [lastEvent, setLastEvent] = useState("");

	// Keep the saved order, showing only the first `count` tasks of it.
	const visible = order
		.map((id) => tasks.find((task) => task.id === id))
		.filter((task) => task !== undefined)
		.filter((task) => tasks.indexOf(task) < count);

	return (
		<MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>
			<div className="flex w-full max-w-md flex-col gap-4 px-2 py-2 sm:px-0">
				<section className="flex flex-col gap-5 overflow-hidden rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
					<div className="flex flex-wrap items-center gap-2">
						<Toggle pressed={mixed} onPressedChange={setMixed}>
							Mixed heights
						</Toggle>
						<Toggle pressed={locked} onPressedChange={setLocked}>
							Lock a row
						</Toggle>
						<Toggle pressed={scroll} onPressedChange={setScroll}>
							Scroll container
						</Toggle>
						<Toggle pressed={handleOnly} onPressedChange={setHandleOnly}>
							Handle only
						</Toggle>
						<Toggle pressed={reduceMotion} onPressedChange={setReduceMotion}>
							Reduced motion
						</Toggle>
					</div>
					<CountSlider value={count} onChange={setCount} />

					<div
						className={cn(
							"-mx-1 px-1",
							scroll &&
								"h-56 overflow-y-auto overscroll-contain rounded-xl border border-border/70 border-dashed p-2",
						)}
					>
						<ReorderList
							label="Tasks"
							items={visible}
							onReorder={(ids, { items, from, to }) => {
								// Write the visible order back into the full list.
								const hidden = order.filter((id) => !ids.includes(id));
								setOrder([...items.map((task) => task.id), ...hidden]);
								setLastEvent(`onReorder: ${String(ids[to])} ${from} → ${to}`);
							}}
							getId={(task) => task.id}
							getLabel={(task) => task.title}
							isItemDisabled={(task) => locked && task.id === LOCKED_ID}
							dragFrom={handleOnly ? "handle" : "row"}
							renderItem={(task, { lifted }) => (
								<TaskRow task={task} lifted={lifted} showNote={mixed} />
							)}
						/>
					</div>

					<div className="flex flex-col gap-1.5">
						<p className="text-muted-foreground text-xs leading-5">
							Keyboard: Tab to a{" "}
							<GripVerticalIcon
								aria-label="grip"
								className="inline size-3.5 align-[-2px] text-foreground"
							/>{" "}
							handle, Space to pick up, ↑ ↓ to move, Space to drop, Esc to
							cancel.
						</p>
						<p className="min-h-4 font-mono text-[11px] text-muted-foreground">
							{lastEvent || "Drag a row, or use the keyboard."}
						</p>
					</div>
				</section>
			</div>
		</MotionConfig>
	);
}

export default ReorderListDemo;
