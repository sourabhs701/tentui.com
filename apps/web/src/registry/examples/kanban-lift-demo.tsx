"use client";

import { ChevronDownIcon, LockIcon } from "lucide-react";
import { type FormEvent, useState } from "react";

import { cn } from "@/lib/utils";
import {
	type KanbanColumn,
	KanbanLift,
	type KanbanMove,
} from "@/registry/components/kanban-lift/kanban-lift";

interface Story {
	id: string;
	title: string;
	note?: string;
	/** Frozen by the editor: it can't be moved. */
	locked?: boolean;
}

const issue: KanbanColumn<Story>[] = [
	{
		id: "ideas",
		title: "Ideas",
		cards: [
			{
				id: "ferry",
				title: "The last night ferry",
				note: "Ana knows the captain. Ask before the timetable changes in March.",
			},
			{ id: "bakery", title: "Who bakes at 3am" },
			{
				id: "clock",
				title: "A clock nobody winds",
				note: "Needs a photographer who is fine with ladders.",
			},
			{ id: "pool", title: "The pool that became a library" },
			{ id: "tram", title: "Tram 28, end to end" },
			{ id: "bees", title: "Bees on the town hall roof" },
		],
	},
	{
		id: "writing",
		title: "Writing",
		limit: 2,
		cards: [
			{ id: "market", title: "Inside the fish market" },
			{ id: "letters", title: "Letters to a landlord" },
		],
	},
	{
		id: "editing",
		title: "Editing",
		cards: [
			{
				id: "bridge",
				title: "Under the bridge",
				note: "Cut to 900 words. The ending is already good.",
			},
		],
	},
	{
		id: "printed",
		title: "Printed",
		cards: [{ id: "cover", title: "Cover: the harbour", locked: true }],
	},
];

const nameOf = (columns: KanbanColumn<Story>[], id: string) =>
	columns.find((column) => column.id === id)?.title;

function AddStory({ onAdd }: { onAdd: (title: string) => void }) {
	const [title, setTitle] = useState("");

	const submit = (event: FormEvent) => {
		event.preventDefault();
		if (!title.trim()) return;
		onAdd(title.trim());
		setTitle("");
	};

	return (
		<form onSubmit={submit}>
			<input
				value={title}
				onChange={(event) => setTitle(event.target.value)}
				aria-label="New idea"
				placeholder="Add an idea"
				className="h-9 w-full rounded-lg bg-transparent px-2 text-sm outline-none transition-colors duration-150 placeholder:text-muted-foreground hover:bg-foreground/5 focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-ring"
			/>
		</form>
	);
}

function KanbanLiftDemo() {
	const [columns, setColumns] = useState(issue);
	const [open, setOpen] = useState<string | null>(null);
	const [added, setAdded] = useState(0);
	const [last, setLast] = useState("");

	const addIdea = (title: string) => {
		setAdded(added + 1);
		setColumns((now) =>
			now.map((column) =>
				column.id === "ideas"
					? {
							...column,
							cards: [...column.cards, { id: `idea-${added}`, title }],
						}
					: column,
			),
		);
	};

	const onColumnsChange = (
		next: KanbanColumn<Story>[],
		{ card, from, to }: KanbanMove<Story>,
	) => {
		setColumns(next);
		setLast(
			from.columnId === to.columnId
				? `${card.title}: now number ${to.index + 1} in ${nameOf(next, to.columnId)}`
				: `${card.title}: ${nameOf(next, from.columnId)} to ${nameOf(next, to.columnId)}`,
		);
	};

	return (
		<div className="flex w-full flex-col gap-4 py-4">
			<KanbanLift
				label="Spring issue"
				columns={columns}
				onColumnsChange={onColumnsChange}
				getCardId={(story) => story.id}
				getCardLabel={(story) => story.title}
				isCardDisabled={(story) => Boolean(story.locked)}
				// Only edited stories go to print.
				canDrop={(story, column) =>
					column.id !== "printed" ||
					columns.some(
						({ id, cards }) => id === "editing" && cards.includes(story),
					)
				}
				columnClassName="min-w-52"
				listClassName="max-h-72 overflow-y-auto overscroll-y-contain [scrollbar-width:thin]"
				renderCard={(story, { disabled }) => (
					<div className="text-sm leading-5">
						{story.note ? (
							<button
								type="button"
								aria-expanded={open === story.id}
								onClick={() => setOpen(open === story.id ? null : story.id)}
								className="flex w-full cursor-pointer items-start gap-2 rounded-md text-left outline-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-2"
							>
								<span className="min-w-0 flex-1">{story.title}</span>
								<ChevronDownIcon
									aria-hidden
									className={cn(
										"mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-150",
										open === story.id && "rotate-180",
									)}
								/>
							</button>
						) : (
							<p className="flex items-start gap-2">
								<span className="min-w-0 flex-1">{story.title}</span>
								{disabled && (
									<LockIcon
										aria-label="Locked"
										className="mt-0.5 size-4 shrink-0 text-muted-foreground"
									/>
								)}
							</p>
						)}
						{open === story.id && (
							<p className="mt-1.5 text-pretty text-[13px] text-muted-foreground leading-[18px]">
								{story.note}
							</p>
						)}
					</div>
				)}
				renderFooter={(column) =>
					column.id === "ideas" && <AddStory onAdd={addIdea} />
				}
			/>
			<p className="min-h-5 text-muted-foreground text-sm">
				{last ||
					"Writing takes two stories. Printed only takes them from Editing."}
			</p>
		</div>
	);
}

export default KanbanLiftDemo;
