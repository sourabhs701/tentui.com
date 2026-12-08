"use client";

import { Maximize2Icon, RotateCcwIcon } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import {
	StoryReels,
	StoryReelsDialog,
	StoryReelsDialogContent,
	type StoryReelsItem,
	StoryReelsTrigger,
} from "@/registry/components/story-reels/story-reels";
import {
	StoryAuthor,
	StoryCaption,
	storyAvatar,
} from "@/registry/examples/story-reels-preview";

const photo = (id: string) =>
	`https://images.unsplash.com/${id}?auto=format&fit=crop&w=720&h=1280&q=70`;

const stories: StoryReelsItem[] = [
	{
		src: photo("photo-1500530855697-b586d89ba3ee"),
		type: "image",
		alt: "An empty desert road running between red rock walls",
		overlay: <StoryCaption title="Day one" detail="412 km to go" />,
	},
	{
		src: photo("photo-1501785888041-af3ef285b470"),
		type: "image",
		alt: "A rowing boat on a turquoise lake under jagged peaks",
		overlay: <StoryCaption title="Lago di Braies" detail="6:40 am" />,
	},
	{
		src: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
		type: "video",
		alt: "A bee working over a pink flower",
		overlay: <StoryCaption title="Video" detail="Fills with playback" />,
	},
	{
		src: photo("photo-1439853949127-fa647821eba0"),
		type: "image",
		alt: "Mountains mirrored in a still glacial lake",
	},
	{
		src: photo("photo-1494500764479-0c8f2919a3d8"),
		type: "image",
		alt: "A violet dusk over a mountain lake",
	},
	{
		src: photo("photo-1507525428034-b723cf961d3e"),
		type: "image",
		alt: "Soft waves rolling onto a sandy beach at sunrise",
		overlay: <StoryCaption title="Last light" detail="Home tomorrow" />,
	},
];

const DURATIONS = [
	{ value: 3000, label: "3s" },
	{ value: 5000, label: "5s" },
	{ value: 8000, label: "8s" },
];

const buttonClass =
	"inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border/80 bg-background px-3 font-medium text-foreground text-xs outline-none transition-[background-color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97]";

export default function StoryReelsDemo() {
	const [index, setIndex] = useState(0);
	const [duration, setDuration] = useState(5000);
	const [state, setState] = useState<"open" | "closed" | "complete">("open");
	const [session, setSession] = useState(0);
	const [fullScreen, setFullScreen] = useState(false);

	const reopen = () => {
		setIndex(0);
		setSession((value) => value + 1);
		setState("open");
	};

	const author = (
		<StoryAuthor name="Field notes" time="2h" avatar={storyAvatar} />
	);

	return (
		<div className="flex w-full flex-col items-center gap-5">
			<div className="relative aspect-9/16 w-60">
				{state === "open" ? (
					<StoryReels
						key={session}
						items={stories}
						index={index}
						onIndexChange={setIndex}
						onComplete={() => setState("complete")}
						onClose={() => setState("closed")}
						defaultDuration={duration}
						// Covered by the full-screen viewer, so it holds still.
						paused={fullScreen}
						label="Field notes stories"
						header={author}
						className="max-w-none shadow-black/15 shadow-xl dark:shadow-black/40"
					/>
				) : (
					<div className="flex size-full flex-col items-center justify-center gap-3 rounded-2xl border border-border/80 border-dashed bg-muted/30 p-6 text-center">
						<p className="text-muted-foreground text-sm">
							{state === "complete"
								? "You're all caught up."
								: "Stories closed."}
						</p>
						<button type="button" onClick={reopen} className={buttonClass}>
							<RotateCcwIcon aria-hidden="true" className="size-3.5" />
							Watch again
						</button>
					</div>
				)}
			</div>

			<div className="flex flex-wrap items-center justify-center gap-2">
				<div
					role="group"
					aria-label="Image duration"
					className="inline-flex items-center rounded-full border border-border/80 bg-muted/40 p-0.5"
				>
					{DURATIONS.map((option) => (
						<button
							key={option.value}
							type="button"
							aria-pressed={duration === option.value}
							onClick={() => setDuration(option.value)}
							className={cn(
								"cursor-pointer rounded-full px-2.5 py-1 font-medium text-[11.5px] tabular-nums outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60",
								duration === option.value
									? "bg-background text-foreground shadow-xs"
									: "text-muted-foreground hover:text-foreground",
							)}
						>
							{option.label}
						</button>
					))}
				</div>

				<StoryReelsDialog open={fullScreen} onOpenChange={setFullScreen}>
					<StoryReelsTrigger className={buttonClass}>
						<Maximize2Icon aria-hidden="true" className="size-3.5" />
						Full screen
					</StoryReelsTrigger>
					<StoryReelsDialogContent
						items={stories}
						defaultDuration={duration}
						label="Field notes stories"
						header={author}
					/>
				</StoryReelsDialog>
			</div>

			<p className="max-w-xs text-balance text-center text-muted-foreground text-xs leading-relaxed">
				Tap the right half to advance and the left half to go back. Hold to
				pause, swipe sideways to switch, and pull down to close.
			</p>
		</div>
	);
}
