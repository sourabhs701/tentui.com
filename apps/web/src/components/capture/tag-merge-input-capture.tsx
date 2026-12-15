"use client";

import { useEffect, useRef, useState } from "react";

import {
	sumTagCounts,
	TagMergeInput,
	type TagMergeTag,
} from "@/registry/components/tag-merge-input/tag-merge-input";

const TAGS: TagMergeTag[] = [
	{ id: "frontend", label: "Frontend", count: 15 },
	{ id: "ui", label: "UI", count: 12 },
	{ id: "design", label: "Design", count: 8 },
	{ id: "front-end", label: "front-end", count: 3 },
	{ id: "motion", label: "Motion", count: 5 },
];

/** After the video's second merge, the original tags come back so the clip loops. */
const LOOP_AFTER_MERGES = 2;
const LOOP_DELAY = 1500;

/** Ms the still waits so the lifted tag and target highlight have settled. */
const STILL_SETTLE = 900;

const center = (rect: DOMRect) => ({
	x: rect.left + rect.width / 2,
	y: rect.top + rect.height / 2,
});

const pointer = (type: string, x: number, y: number) =>
	new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		pointerId: 1,
		pointerType: "mouse",
		isPrimary: true,
		button: 0,
		buttons: 1,
		clientX: x,
		clientY: y,
	});

/**
 * Deterministic 4:3 capture scene for the /components index card. The still
 * shows "front-end" lifted mid-drag over "Frontend", which is highlighted as
 * the drop target. The video starts at rest and does the real thing: drags
 * "front-end" onto "Frontend" (counts sum to 18), then "Design" onto "UI".
 */
export function TagMergeInputCapture() {
	const ref = useRef<HTMLDivElement>(null);
	const [tags, setTags] = useState(TAGS);
	const merges = useRef(0);

	useEffect(() => {
		const root = ref.current;
		if (!root || new URLSearchParams(window.location.search).has("motion")) {
			return;
		}
		root.animate([{ opacity: 1 }, { opacity: 1 }], { duration: STILL_SETTLE });
		const timer = window.setTimeout(() => {
			const pill = (id: string) =>
				root.querySelector<HTMLElement>(
					`[data-slot="tag-merge-input-tag"][data-tag-id="${id}"]`,
				);
			const source = pill("front-end");
			const target = pill("frontend");
			if (!source || !target) return;
			const from = source.getBoundingClientRect();
			const to = target.getBoundingClientRect();
			// Lift "front-end" from the row below and hover it over the lower right
			// of "Frontend", so the target's label and highlight stay visible.
			const start = center(from);
			const end = { x: to.left + to.width * 0.78, y: to.bottom + 2 };
			source.dispatchEvent(pointer("pointerdown", start.x, start.y));
			for (let step = 1; step <= 6; step++) {
				const t = step / 6;
				source.dispatchEvent(
					pointer(
						"pointermove",
						start.x + (end.x - start.x) * t,
						start.y + (end.y - start.y) * t,
					),
				);
			}
		}, 150);
		return () => window.clearTimeout(timer);
	}, []);

	return (
		<div ref={ref} className="w-[22rem]">
			<p className="mb-2 px-0.5 font-medium text-[13px] text-foreground">
				Article tags
			</p>
			<TagMergeInput
				label="Article tags"
				tags={tags}
				onTagsChange={setTags}
				mergeTags={sumTagCounts}
				haptics={false}
				onMerge={() => {
					merges.current += 1;
					if (merges.current < LOOP_AFTER_MERGES) return;
					merges.current = 0;
					window.setTimeout(() => setTags(TAGS), LOOP_DELAY);
				}}
			/>
		</div>
	);
}
