"use client";

import { PauseIcon } from "lucide-react";
import { useEffect, useState } from "react";

import StoryReelsPreview, {
	StoryAuthor,
	stories,
	storyAvatar,
} from "@/registry/examples/story-reels-preview";

/** The still sits halfway through the second of four stories. */
const STILL_INDEX = 1;
const STILL_PROGRESS = 0.5;

/**
 * Capture scene for the 480x360 component card.
 *
 * The live reel starts its timer at zero, so the still is drawn from the same
 * pieces with the rail frozen halfway through story two. Motion captures
 * (`?motion`) render the live preview for the scripted taps, hold, and swipe.
 */
export function StoryReelsCapture() {
	const [motion, setMotion] = useState<boolean | null>(null);

	useEffect(() => {
		setMotion(new URLSearchParams(window.location.search).has("motion"));
	}, []);

	if (motion === null) return null;
	if (motion) return <StoryReelsPreview />;

	const story = stories[STILL_INDEX];
	if (!story) return null;

	return (
		<div
			aria-hidden="true"
			className="relative isolate aspect-9/16 w-[13.5rem] overflow-hidden rounded-2xl bg-neutral-950 text-white shadow-black/15 shadow-xl dark:shadow-black/40"
		>
			{/* biome-ignore lint/performance/noImgElement: matches the reel's plain image */}
			<img src={story.src} alt="" className="size-full object-cover" />
			<div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/60 via-black/25 to-transparent px-3 pt-20 pb-4">
				{story.overlay}
			</div>
			<div className="absolute inset-x-0 top-0 bg-linear-to-b from-black/50 via-black/20 to-transparent pb-12">
				<div className="flex gap-1 px-3 pt-3">
					{stories.map((item, index) => (
						<div
							key={item.src}
							className="relative h-0.5 flex-1 overflow-hidden rounded-full bg-white/35"
						>
							<div
								className="absolute inset-0 rounded-full bg-white"
								style={{
									transform: `translateX(${
										index < STILL_INDEX
											? 0
											: index === STILL_INDEX
												? (STILL_PROGRESS - 1) * 100
												: -100
									}%)`,
								}}
							/>
						</div>
					))}
				</div>
				<div className="flex min-h-11 items-center gap-0.5 py-1.5 pr-1 pl-3">
					<div className="min-w-0 flex-1">
						<StoryAuthor name="Field notes" time="2h" avatar={storyAvatar} />
					</div>
					<span className="grid size-9 place-items-center text-white/90">
						<PauseIcon className="size-4 fill-current" />
					</span>
				</div>
			</div>
			<div className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-black/5 ring-inset dark:ring-white/10" />
		</div>
	);
}
