"use client";

import { useId } from "react";

import {
	MentionField,
	type MentionPerson,
} from "@/registry/components/mention-field/mention-field";

const TEAM: MentionPerson[] = [
	{ id: "ada", name: "Ada Lovelace", handle: "ada" },
	{ id: "grace", name: "Grace Hopper", handle: "grace" },
	{ id: "alan", name: "Alan Turing", handle: "alan" },
	{ id: "katherine", name: "Katherine Johnson", handle: "kjohnson" },
	{ id: "linus", name: "Linus Torvalds", handle: "linus" },
	{ id: "margaret", name: "Margaret Hamilton", handle: "mhamilton" },
	{ id: "dennis", name: "Dennis Ritchie", handle: "dmr" },
	{ id: "barbara", name: "Barbara Liskov", handle: "liskov" },
];

const DEFAULT_VALUE = TEAM.slice(0, 2);

function MentionFieldPreview({
	defaultValue = DEFAULT_VALUE,
}: {
	defaultValue?: MentionPerson[];
}) {
	const labelId = useId();

	return (
		<div className="group flex w-full max-w-md flex-col gap-2">
			<p id={labelId} className="px-0.5 font-medium text-foreground text-sm">
				Reviewers
			</p>
			<MentionField
				aria-labelledby={labelId}
				people={TEAM}
				defaultValue={defaultValue}
				maxMentions={5}
				placeholder="Mention someone with @"
			/>
			{/* Fades while the list is open, since the list covers it. */}
			<p className="px-0.5 text-muted-foreground text-xs transition-opacity duration-150 group-has-[[data-slot=mention-field-popover]]:opacity-0">
				Type @ to add up to five people.
			</p>
		</div>
	);
}

export default MentionFieldPreview;
