"use client";

import { SparklesIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { StreamText } from "@/registry/components/stream-text/stream-text";

const QUESTION = "How do I stream an AI answer as Markdown?";

const ANSWER = `Pass the growing response to **StreamText** and set \`done\` when it ends:

- New words *fade up* as they arrive
- Half-built lists, tables and code fences render safely

\`\`\`tsx
<StreamText text={text} done={done} cursor />
\`\`\``;

/** Splits the answer into LLM-sized chunks of 1-4 words. */
function toChunks(source: string) {
	const words = source.match(/\s*\S+/g) ?? [];
	const chunks: string[] = [];
	let seed = 7;
	for (let index = 0; index < words.length; ) {
		seed = (seed * 9301 + 49297) % 233280;
		const size = 1 + (seed % 4);
		chunks.push(words.slice(index, index + size).join(""));
		index += size;
	}
	return chunks;
}

const CHUNKS = toChunks(ANSWER);

/** Replays the answer in chunks, holds it, then streams it again. Pauses off-screen. */
function useLoopingStream(chunkMs: number, holdMs: number) {
	const ref = useRef<HTMLDivElement>(null);
	const [state, setState] = useState({ count: 0, run: 0 });

	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		let timer = 0;
		let visible = false;
		const step = () => {
			// At the end the hold timer below starts the next run.
			setState((current) =>
				current.count >= CHUNKS.length
					? current
					: { ...current, count: current.count + 1 },
			);
		};
		const schedule = () => {
			window.clearTimeout(timer);
			if (!visible) return;
			timer = window.setTimeout(() => {
				step();
				schedule();
			}, chunkMs);
		};
		const observer = new IntersectionObserver(([entry]) => {
			visible = entry?.isIntersecting ?? false;
			schedule();
		});
		observer.observe(element);
		return () => {
			observer.disconnect();
			window.clearTimeout(timer);
		};
	}, [chunkMs]);

	const done = state.count >= CHUNKS.length;
	useEffect(() => {
		if (!done) return;
		const timer = window.setTimeout(
			() => setState((current) => ({ count: 0, run: current.run + 1 })),
			holdMs,
		);
		return () => window.clearTimeout(timer);
	}, [done, holdMs]);

	return {
		ref,
		run: state.run,
		text: CHUNKS.slice(0, state.count).join(""),
		done,
	};
}

function StreamTextPreview() {
	const stream = useLoopingStream(90, 2600);

	return (
		<div ref={stream.ref} className="flex w-full max-w-[24rem] flex-col gap-3">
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
					key={stream.run}
					text={stream.text}
					done={stream.done}
					cursor
					minHeight="13.5rem"
					className="min-w-0 flex-1 text-[13px]"
				/>
			</div>
		</div>
	);
}

export default StreamTextPreview;
