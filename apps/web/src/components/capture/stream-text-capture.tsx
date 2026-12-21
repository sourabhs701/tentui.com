"use client";

import { SparklesIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { StreamText } from "@/registry/components/stream-text/stream-text";

const QUESTION = "How do I stream an AI answer as Markdown?";

const ANSWER = `Pass the growing response to **StreamText** and set \`done\` when it ends:

- New words *fade up* as they arrive
- Half-built lists, tables and code fences render safely

\`\`\`tsx
<StreamText text={text} done={done} cursor />
\`\`\``;

const WORDS = ANSWER.match(/\s*\S+/g) ?? [];
/** The still stops this many words in: inside the still-open code fence, caret after the newest word. */
const STILL_WORDS = 33;
/** Motion take: words per chunk, chunk interval, and the hold on the finished answer. */
const TAKE_CHUNK_WORDS = 2;
const TAKE_CHUNK_MS = 110;
const TAKE_HOLD_MS = 2200;

/**
 * Deterministic 4:3 capture scene: a chat answer streaming in, mid-list, with
 * the caret after its newest words. Motion takes load the page with `?motion`
 * and the video scenario dispatches `stream-text-capture` to stream the whole
 * answer on the virtual clock: words fade up, the list and the code fence
 * build in place, the caret hides on completion, and the scene clears so the
 * clip loops on its empty first frame.
 */
export function StreamTextCapture() {
	const [take, setTake] = useState({ words: 0, done: false, run: 0 });

	useEffect(() => {
		const isMotion = new URLSearchParams(window.location.search).has("motion");
		const timers: number[] = [];
		const clear = () => {
			for (const timer of timers) window.clearTimeout(timer);
			timers.length = 0;
		};

		if (!isMotion) {
			// A fixed frame, so light and dark stills match: the fence is still open, yet renders as code.
			setTake({ words: STILL_WORDS, done: false, run: 0 });
			return;
		}

		const start = () => {
			clear();
			setTake((current) => ({ words: 0, done: false, run: current.run + 1 }));
			const chunks = Math.ceil(WORDS.length / TAKE_CHUNK_WORDS);
			for (let chunk = 1; chunk <= chunks; chunk++) {
				timers.push(
					window.setTimeout(() => {
						const words = Math.min(WORDS.length, chunk * TAKE_CHUNK_WORDS);
						setTake((current) => ({
							...current,
							words,
							done: words >= WORDS.length,
						}));
					}, chunk * TAKE_CHUNK_MS),
				);
			}
			timers.push(
				window.setTimeout(
					() =>
						setTake((current) => ({
							words: 0,
							done: false,
							run: current.run + 1,
						})),
					chunks * TAKE_CHUNK_MS + TAKE_HOLD_MS,
				),
			);
		};
		window.addEventListener("stream-text-capture", start);
		return () => {
			window.removeEventListener("stream-text-capture", start);
			clear();
		};
	}, []);

	return (
		<div className="flex w-[25rem] flex-col gap-3">
			<p className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-muted px-3.5 py-2 text-[13px] text-foreground leading-snug">
				{QUESTION}
			</p>
			<div className="flex gap-2.5">
				<span
					aria-hidden="true"
					className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-foreground text-background"
				>
					<SparklesIcon className="size-3.5" />
				</span>
				<StreamText
					key={take.run}
					text={WORDS.slice(0, take.words).join("")}
					done={take.done}
					speed={take.run === 0 ? Number.POSITIVE_INFINITY : 60}
					cursor
					minHeight="13.5rem"
					className="min-w-0 flex-1 text-[13px]"
				/>
			</div>
		</div>
	);
}
