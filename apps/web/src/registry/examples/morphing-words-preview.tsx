"use client";

import { PauseIcon, PlayIcon } from "lucide-react";
import { useState } from "react";

import { MorphingWords } from "@/registry/components/morphing-words/morphing-words";

const AUDIENCES = ["designers", "developers", "founders", "teams"];

function MorphingWordsPreview() {
	const [paused, setPaused] = useState(false);

	return (
		<div className="flex w-full max-w-md flex-col items-center gap-6 px-4 text-center">
			<h2 className="font-semibold text-4xl text-muted-foreground leading-[1.1] tracking-[-0.035em] sm:text-5xl">
				Built for
				<br />
				<MorphingWords
					words={AUDIENCES}
					paused={paused}
					className="text-foreground"
				/>
			</h2>

			<button
				type="button"
				onClick={() => setPaused((value) => !value)}
				data-slot="morphing-words-pause"
				className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border/80 bg-background px-3 font-medium text-muted-foreground text-xs outline-none transition-[background-color,color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
			>
				{paused ? (
					<PlayIcon aria-hidden="true" className="size-3" />
				) : (
					<PauseIcon aria-hidden="true" className="size-3" />
				)}
				{paused ? "Play" : "Pause"}
			</button>
		</div>
	);
}

export default MorphingWordsPreview;
