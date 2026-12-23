"use client";

import { useState } from "react";

import { PrecisionScrub } from "@/registry/components/precision-scrub/precision-scrub";

/** 1:52:40, long enough that one pixel of a normal slider skips about 20 seconds. */
const DURATION = 6760;

const CHAPTERS = [
	{ start: 0, title: "Cold open" },
	{ start: 214, title: "Leaving the studio" },
	{ start: 1530, title: "Microphones in the rain" },
	{ start: 2904, title: "The lighthouse tapes" },
	{ start: 4415, title: "Editing by ear" },
	{ start: 6122, title: "Listener questions" },
];

export function formatTime(seconds: number) {
	const total = Math.round(seconds);
	const minutes = Math.floor(total / 60) % 60;
	const pad = (part: number) => String(part).padStart(2, "0");
	return `${Math.floor(total / 3600)}:${pad(minutes)}:${pad(total % 60)}`;
}

export function chapterAt(time: number) {
	return CHAPTERS.findLast(({ start }) => start <= time)?.title;
}

function PrecisionScrubPreview() {
	const [time, setTime] = useState(2537);
	const left = DURATION - time;

	return (
		<PrecisionScrub
			label="Episode 48"
			value={time}
			onValueChange={setTime}
			max={DURATION}
			largeStep={30}
			ticks={[1, 5, 15, 60, 300, 900]}
			format={formatTime}
			startLabel={chapterAt(time)}
			endLabel={`${left > 0 ? "-" : ""}${formatTime(left)}`}
			className="max-w-sm"
		/>
	);
}

export default PrecisionScrubPreview;
