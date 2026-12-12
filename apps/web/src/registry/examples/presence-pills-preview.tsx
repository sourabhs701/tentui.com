"use client";

import { useState } from "react";

import {
	PresencePill,
	type PresenceStatus,
} from "@/registry/components/presence-pills/presence-pills";

const TEAM: {
	name: string;
	role: string;
	initials: string;
	tone: string;
	status: PresenceStatus;
	lastSeen?: string;
}[] = [
	{
		name: "Maya Okafor",
		role: "Design",
		initials: "MO",
		tone: "bg-sky-500/15 text-sky-700 dark:bg-sky-400/20 dark:text-sky-200",
		status: "online",
		lastSeen: "now",
	},
	{
		name: "Theo Lindqvist",
		role: "Engineering",
		initials: "TL",
		tone: "bg-violet-500/15 text-violet-700 dark:bg-violet-400/20 dark:text-violet-200",
		status: "away",
		lastSeen: "12m",
	},
	{
		name: "Sofia Marchetti",
		role: "Product",
		initials: "SM",
		tone: "bg-rose-500/15 text-rose-700 dark:bg-rose-400/20 dark:text-rose-200",
		status: "offline",
		lastSeen: "2h",
	},
];

function PresencePillsPreview() {
	const [statuses, setStatuses] = useState(() =>
		TEAM.map((person) => person.status),
	);

	return (
		<div className="flex w-full max-w-[19rem] flex-col gap-3">
			<ul className="flex flex-col rounded-2xl border border-border/80 bg-card p-1.5 shadow-xs">
				{TEAM.map((person, index) => {
					const status = statuses[index] ?? person.status;
					return (
						<li
							key={person.name}
							className="flex items-center gap-3 rounded-xl px-2.5 py-2"
						>
							<span className="relative shrink-0">
								<span
									aria-hidden
									className={`flex size-8 select-none items-center justify-center rounded-full font-semibold text-[11px] ${person.tone}`}
								>
									{person.initials}
								</span>
								<PresencePill
									compact
									aria-hidden
									status={status}
									className="absolute -right-0.5 -bottom-0.5 bg-card"
								/>
							</span>
							<span className="flex min-w-0 flex-1 flex-col gap-0.5">
								<span className="truncate font-medium text-[13px] text-foreground leading-tight">
									{person.name}
								</span>
								<span className="truncate text-[11.5px] text-muted-foreground leading-tight">
									{person.role}
								</span>
							</span>
							<PresencePill
								status={status}
								subject={person.name}
								lastSeen={person.lastSeen}
								onStatusChange={(next) =>
									setStatuses((current) =>
										current.map((value, i) => (i === index ? next : value)),
									)
								}
							/>
						</li>
					);
				})}
			</ul>
			<p className="text-center text-[11.5px] text-muted-foreground">
				Press a status to cycle it.
			</p>
		</div>
	);
}

export default PresencePillsPreview;
