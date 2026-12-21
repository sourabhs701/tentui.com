"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import { ReorderList } from "@/registry/components/reorder-list/reorder-list";

export interface Task {
	id: string;
	title: string;
	/** Project colour, as a Tailwind background class. */
	tone: string;
	when: string;
	note?: string;
}

export const tasks: Task[] = [
	{
		id: "notes",
		title: "Draft launch notes",
		tone: "bg-amber-500",
		when: "Today",
	},
	{
		id: "review",
		title: "Review pull requests",
		tone: "bg-sky-500",
		when: "Today",
	},
	{
		id: "flights",
		title: "Book flights to Lisbon",
		tone: "bg-violet-500",
		when: "Fri",
	},
	{
		id: "passport",
		title: "Renew passport",
		tone: "bg-emerald-500",
		when: "Next week",
	},
	{
		id: "plumber",
		title: "Call the plumber",
		tone: "bg-rose-500",
		when: "Sat",
	},
	{
		id: "slides",
		title: "Finish the design review slides",
		tone: "bg-sky-500",
		when: "Mon",
		note: "Add the before and after shots, and the motion study for the new list.",
	},
	{
		id: "groceries",
		title: "Groceries for the week",
		tone: "bg-amber-500",
		when: "Sun",
	},
	{
		id: "dentist",
		title: "Move the dentist appointment",
		tone: "bg-rose-500",
		when: "Tue",
		note: "Anything after 4pm works.",
	},
];

export function TaskRow({
	task,
	lifted = false,
	showNote = false,
}: {
	task: Task;
	lifted?: boolean;
	showNote?: boolean;
}) {
	return (
		<div className="flex min-w-0 items-start gap-3 py-1.5">
			<span
				aria-hidden
				className={cn(
					"mt-[5px] size-2.5 shrink-0 rounded-full ring-2 ring-card transition-transform duration-200",
					task.tone,
					lifted && "scale-110",
				)}
			/>
			<div className="grid min-w-0 flex-1 gap-0.5">
				<p className="truncate font-medium text-[13.5px] leading-5">
					{task.title}
				</p>
				{showNote && task.note && (
					<p className="text-muted-foreground text-xs leading-4">{task.note}</p>
				)}
			</div>
			<span className="shrink-0 pt-px text-muted-foreground text-xs tabular-nums leading-5">
				{task.when}
			</span>
		</div>
	);
}

function ReorderListPreview() {
	const [items, setItems] = useState(tasks.slice(0, 5));

	return (
		<ReorderList
			label="Today's tasks"
			className="w-full max-w-[19rem]"
			items={items}
			onReorder={(_, { items: next }) => setItems(next)}
			getId={(task) => task.id}
			getLabel={(task) => task.title}
			renderItem={(task, { lifted }) => <TaskRow task={task} lifted={lifted} />}
		/>
	);
}

export default ReorderListPreview;
