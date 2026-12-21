"use client";

import { useEffect, useRef, useState } from "react";

import { ReorderList } from "@/registry/components/reorder-list/reorder-list";
import { TaskRow, tasks } from "@/registry/examples/reorder-list-preview";

// The still exporter emulates reduced motion, which drops the lift scale, the
// tilt and the squash this still is about. Only this route reports no preference.
if (
	typeof window !== "undefined" &&
	window.location.pathname.startsWith("/capture/reorder-list/")
) {
	const matchMedia = window.matchMedia.bind(window);
	window.matchMedia = (query: string) =>
		matchMedia(query.includes("prefers-reduced-motion") ? "not all" : query);
}

/** Pointer id for the scripted drag, so it never collides with the real mouse (id 1). */
const HOLD_POINTER = 77;
/** Screen px per frame of the scripted drag: quick enough to tilt the row. */
const STEP = 7;

const pointer = (type: string, x: number, y: number) =>
	new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		pointerId: HOLD_POINTER,
		pointerType: "mouse",
		isPrimary: true,
		button: 0,
		buttons: type === "pointerup" ? 0 : 1,
		clientX: x,
		clientY: y,
	});

const translateY = (element: Element | null | undefined) =>
	element ? new DOMMatrixReadOnly(getComputedStyle(element).transform).m42 : 0;

/**
 * Pins every row's current transform with an !important rule. Motion keeps
 * writing inline transforms (which lose to it), so the still shows this exact
 * frame however long the exporter takes to shoot.
 */
function freeze(root: HTMLElement, rows: NodeListOf<HTMLElement>) {
	const style = document.createElement("style");
	style.textContent = Array.from(rows, (row, index) => {
		const { transform } = getComputedStyle(row);
		return `[data-capture-freeze] [data-slot=reorder-list-item]:nth-child(${index + 1}) { transform: ${transform} !important; }`;
	}).join("\n");
	root.setAttribute("data-capture-freeze", "");
	root.appendChild(style);
}

/**
 * Deterministic 4:3 capture scene for the /components index card. The still
 * holds "Book flights" lifted and tilted halfway into the next slot while the
 * row below springs up (and squashes) to make room. With `?motion` it starts at
 * rest and the video scenario drags for real.
 */
export function ReorderListCapture() {
	const rootRef = useRef<HTMLDivElement>(null);
	const [items, setItems] = useState(tasks.slice(0, 5));

	useEffect(() => {
		const root = rootRef.current;
		if (!root || new URLSearchParams(window.location.search).has("motion"))
			return;
		// Keeps the stage from shooting until the drag below is frozen.
		const hold = root.animate([{ opacity: 1 }, { opacity: 1 }], {
			duration: 4000,
		});
		let frame = 0;
		let lifted = 0;
		let settle = 0;
		const start = window.setTimeout(() => {
			const rows = root.querySelectorAll<HTMLElement>(
				"[data-slot=reorder-list-item]",
			);
			const handle = rows[2]?.querySelector<HTMLElement>(
				"[data-slot=reorder-list-handle]",
			);
			if (!handle) return;
			const box = handle.getBoundingClientRect();
			const x = box.left + box.width / 2;
			let y = box.top + box.height / 2;
			handle.dispatchEvent(pointer("pointerdown", x, y));
			// Drag down a frame at a time. Freeze once the row below is partway
			// up into the gap: mid-spring and squashed, while the lifted row is
			// still tilted from the drag speed.
			const step = () => {
				// Ease off once the row below starts to move, like a hand
				// slowing down over the slot it is aiming for.
				const moving = translateY(rows[3]) < -0.5;
				y += moving ? STEP / 3 : STEP;
				window.dispatchEvent(pointer("pointermove", x, y));
				if (translateY(rows[3]) < -22 || ++settle > 60) {
					freeze(root, rows);
					requestAnimationFrame(() =>
						requestAnimationFrame(() => hold.finish()),
					);
					return;
				}
				frame = requestAnimationFrame(step);
			};
			// Let the lift finish (160ms) before moving, like a press and hold.
			lifted = window.setTimeout(() => {
				frame = requestAnimationFrame(step);
			}, 240);
		}, 300);
		return () => {
			window.clearTimeout(start);
			window.clearTimeout(lifted);
			cancelAnimationFrame(frame);
		};
	}, []);

	return (
		<div ref={rootRef} className="w-[18rem]">
			<ReorderList
				label="Today's tasks"
				items={items}
				onReorder={(_, { items: next }) => setItems(next)}
				getId={(task) => task.id}
				getLabel={(task) => task.title}
				haptics={false}
				renderItem={(task, { lifted }) => (
					<TaskRow task={task} lifted={lifted} />
				)}
			/>
		</div>
	);
}
