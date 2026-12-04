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

function MentionFieldPreview() {
	const labelId = useId();

	return (
		<div className="flex w-full max-w-sm flex-col gap-2">
			<p id={labelId} className="px-0.5 font-medium text-foreground text-sm">
				Reviewers
			</p>
			<MentionField
				aria-labelledby={labelId}
				people={TEAM}
				defaultValue={DEFAULT_VALUE}
				maxMentions={5}
				placeholder="Mention someone with @"
			/>
			<p className="px-0.5 text-muted-foreground text-xs">
				Type @ to add up to five people.
			</p>
		</div>
	);
}

export default MentionFieldPreview;
