"use client";

import { useState } from "react";

import {
	StoryReels,
	type StoryReelsItem,
} from "@/registry/components/story-reels/story-reels";

const photo = (id: string) =>
	`https://images.unsplash.com/${id}?auto=format&fit=crop&w=720&h=1280&q=70`;

export const stories: StoryReelsItem[] = [
	{
		src: photo("photo-1500530855697-b586d89ba3ee"),
		type: "image",
		alt: "An empty desert road running between red rock walls",
	},
	{
		src: photo("photo-1501785888041-af3ef285b470"),
		type: "image",
		alt: "A rowing boat on a turquoise lake under jagged peaks",
		overlay: <StoryCaption title="Lago di Braies" detail="6:40 am" />,
	},
	{
		src: photo("photo-1439853949127-fa647821eba0"),
		type: "image",
		alt: "Mountains mirrored in a still glacial lake",
	},
	{
		src: photo("photo-1507525428034-b723cf961d3e"),
		type: "image",
		alt: "Soft waves rolling onto a sandy beach at sunrise",
		overlay: <StoryCaption title="Last light" detail="Home tomorrow" />,
	},
];

export function StoryCaption({
	title,
	detail,
}: {
	title: string;
	detail: string;
}) {
	return (
		<p className="flex flex-col gap-0.5">
			<span className="font-semibold text-[15px] tracking-[-0.01em]">
				{title}
			</span>
			<span className="text-[13px] text-white/75">{detail}</span>
		</p>
	);
}

export function StoryAuthor({
	name,
	time,
	avatar,
}: {
	name: string;
	time: string;
	avatar: string;
}) {
	return (
		<div className="flex min-w-0 items-center gap-2">
			{/* biome-ignore lint/performance/noImgElement: a tiny decorative avatar */}
			<img
				src={avatar}
				alt=""
				draggable={false}
				className="size-7 shrink-0 rounded-full object-cover ring-[1.5px] ring-white/85"
			/>
			<p className="flex min-w-0 items-baseline gap-1.5 text-[13px] leading-none">
				<span className="truncate font-semibold">{name}</span>
				<span className="shrink-0 text-white/70">{time}</span>
			</p>
		</div>
	);
}

export const storyAvatar =
	"https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=96&h=96&q=70";

export default function StoryReelsPreview() {
	const [index, setIndex] = useState(1);

	return (
		<StoryReels
			items={stories}
			index={index}
			onIndexChange={setIndex}
			// The card plays on a loop; a real viewer would close or move on.
			onComplete={() => setIndex(0)}
			label="Field notes stories"
			header={<StoryAuthor name="Field notes" time="2h" avatar={storyAvatar} />}
			className="w-[13.5rem] shadow-black/15 shadow-xl dark:shadow-black/40"
		/>
	);
}
