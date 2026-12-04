"use client";

import {
	FolderIcon,
	PlusIcon,
	RotateCwIcon,
	SearchIcon,
	UserPlusIcon,
} from "lucide-react";
import { useRef, useState } from "react";

import {
	CoachTour,
	type CoachTourHandle,
	type CoachTourStep,
} from "@/registry/components/coach-tour/coach-tour";

const STEPS: CoachTourStep[] = [
	{
		target: "[data-tour='new-project']",
		title: "Create a project",
		body: "Start here. Projects hold your boards, docs and files.",
	},
	{
		target: "[data-tour='invite']",
		title: "Invite your team",
		body: "Add collaborators so everyone sees the same work.",
	},
	{
		target: "[data-tour='search']",
		title: "Find anything",
		body: "Search across every project with one shortcut.",
	},
];

const PROJECTS = [
	{ name: "Website refresh", meta: "12 tasks", tone: "bg-sky-500" },
	{ name: "Mobile onboarding", meta: "8 tasks", tone: "bg-violet-500" },
	{ name: "Billing v2", meta: "5 tasks", tone: "bg-amber-500" },
] as const;

function CoachTourPreview() {
	const frameRef = useRef<HTMLDivElement>(null);
	const tourRef = useRef<CoachTourHandle>(null);
	const [open, setOpen] = useState(true);

	return (
		<div
			ref={frameRef}
			data-slot="coach-tour-preview"
			className="relative isolate h-[22rem] w-full max-w-md overflow-hidden rounded-2xl border border-border/80 bg-background shadow-xs"
		>
			<div className="flex h-full flex-col">
				<div className="flex items-center gap-2 border-border/70 border-b px-4 py-3">
					<span className="size-5 rounded-md bg-foreground" />
					<span className="font-semibold text-foreground text-sm">Acme</span>
					<div
						data-tour="search"
						className="ml-auto flex h-8 w-28 items-center gap-1.5 rounded-lg border border-border/80 bg-muted/40 px-2 text-muted-foreground text-xs sm:w-36"
					>
						<SearchIcon aria-hidden="true" className="size-3.5" />
						Search
					</div>
					<span className="size-7 rounded-full bg-gradient-to-br from-rose-400 to-orange-300" />
				</div>

				<div className="flex flex-1 flex-col gap-3 p-4">
					<div className="flex items-center justify-between gap-2">
						<p className="font-semibold text-foreground text-sm">Projects</p>
						<div className="flex items-center gap-1.5">
							<button
								type="button"
								data-tour="invite"
								tabIndex={-1}
								className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 font-medium text-foreground text-xs"
							>
								<UserPlusIcon aria-hidden="true" className="size-3.5" />
								Invite
							</button>
							<button
								type="button"
								data-tour="new-project"
								tabIndex={-1}
								className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-2.5 font-medium text-primary-foreground text-xs"
							>
								<PlusIcon aria-hidden="true" className="size-3.5" />
								New project
							</button>
						</div>
					</div>
					<ul className="flex flex-col gap-2">
						{PROJECTS.map((project) => (
							<li
								key={project.name}
								className="flex items-center gap-3 rounded-xl border border-border/70 bg-card/60 px-3 py-2.5"
							>
								<span
									className={`grid size-7 place-items-center rounded-lg text-white ${project.tone}`}
								>
									<FolderIcon aria-hidden="true" className="size-3.5" />
								</span>
								<span className="flex-1 font-medium text-foreground text-sm">
									{project.name}
								</span>
								<span className="text-muted-foreground text-xs">
									{project.meta}
								</span>
							</li>
						))}
					</ul>
				</div>
			</div>

			{open ? null : (
				<div className="absolute inset-x-0 bottom-4 flex justify-center">
					<button
						type="button"
						onClick={() => tourRef.current?.start()}
						data-slot="coach-tour-restart"
						className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border/80 bg-background px-3 font-medium text-muted-foreground text-xs shadow-xs outline-none transition-[background-color,color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
					>
						<RotateCwIcon aria-hidden="true" className="size-3" />
						Restart tour
					</button>
				</div>
			)}

			<CoachTour
				ref={tourRef}
				steps={STEPS}
				container={frameRef}
				defaultOpen
				onOpenChange={setOpen}
			/>
		</div>
	);
}

export default CoachTourPreview;
