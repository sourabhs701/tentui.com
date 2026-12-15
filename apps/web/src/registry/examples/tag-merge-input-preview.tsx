"use client";

import {
	sumTagCounts,
	TagMergeInput,
} from "@/registry/components/tag-merge-input/tag-merge-input";

const TAGS = [
	{ id: "frontend", label: "Frontend", count: 15 },
	{ id: "ui", label: "UI", count: 12 },
	{ id: "design", label: "Design", count: 8 },
	{ id: "front-end", label: "front-end", count: 3 },
	{ id: "motion", label: "Motion", count: 5 },
];

function TagMergeInputPreview() {
	return (
		<div className="flex w-full max-w-[22rem] flex-col gap-2">
			<span className="px-0.5 font-medium text-[13px] text-foreground">
				Article tags
			</span>
			<TagMergeInput
				label="Article tags"
				defaultTags={TAGS}
				mergeTags={sumTagCounts}
			/>
			<p className="px-0.5 text-[11.5px] text-muted-foreground">
				Drag “front-end” onto “Frontend” to merge them, or focus a tag and press
				M.
			</p>
		</div>
	);
}

export default TagMergeInputPreview;
