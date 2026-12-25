"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import {
	type KanbanColumn,
	KanbanLift,
	type KanbanLiftProps,
} from "@/registry/components/kanban-lift/kanban-lift";

export interface Repair {
	id: string;
	bike: string;
	job: string;
	part: keyof typeof partTones;
	due: string;
}

const partTones = {
	Brakes: "bg-rose-500",
	Wheels: "bg-sky-500",
	Gears: "bg-amber-500",
	Frame: "bg-emerald-500",
};

/** A bike workshop with two repair stands, so two bikes at most on the stand. */
export const repairs: KanbanColumn<Repair>[] = [
	{
		id: "waiting",
		title: "Waiting",
		cards: [
			{
				id: "brompton",
				bike: "Brompton C Line",
				job: "Rear brake rubs",
				part: "Brakes",
				due: "Tue",
			},
			{
				id: "surly",
				bike: "Surly Straggler",
				job: "New front wheel, new tyres",
				part: "Wheels",
				due: "Fri",
			},
			{
				id: "trek",
				bike: "Trek FX 2",
				job: "Skips in third",
				part: "Gears",
				due: "Fri",
			},
		],
	},
	{
		id: "stand",
		title: "On the stand",
		limit: 2,
		cards: [
			{
				id: "peugeot",
				bike: "Peugeot PX-10",
				job: "Free a stuck seatpost",
				part: "Frame",
				due: "Mon",
			},
		],
	},
	{
		id: "ready",
		title: "Ready",
		cards: [
			{
				id: "cargo",
				bike: "Omnium Cargo",
				job: "New brake pads",
				part: "Brakes",
				due: "Today",
			},
			{
				id: "kids",
				bike: "Woom 4",
				job: "True the back wheel",
				part: "Wheels",
				due: "Today",
			},
		],
	},
];

export function RepairBoard({
	columnClassName,
	...props
}: Partial<KanbanLiftProps<Repair>>) {
	const [columns, setColumns] = useState(repairs);

	return (
		<KanbanLift
			label="Bike repairs"
			columns={columns}
			onColumnsChange={setColumns}
			getCardId={(repair) => repair.id}
			getCardLabel={(repair) => repair.bike}
			emptyMessage="Nothing here"
			columnClassName={cn("min-w-48", columnClassName)}
			renderCard={(repair) => (
				<div className="grid gap-0.5">
					<p className="font-medium leading-5">{repair.bike}</p>
					<p className="text-pretty text-[13px] text-muted-foreground leading-[18px]">
						{repair.job}
					</p>
					<p className="mt-2 flex items-center gap-1.5 text-muted-foreground text-xs">
						<span
							aria-hidden
							className={cn("size-2 rounded-full", partTones[repair.part])}
						/>
						{repair.part}
						<span className="ms-auto">{repair.due}</span>
					</p>
				</div>
			)}
			{...props}
		/>
	);
}

function KanbanLiftPreview() {
	return <RepairBoard className="my-6 max-w-2xl" />;
}

export default KanbanLiftPreview;
