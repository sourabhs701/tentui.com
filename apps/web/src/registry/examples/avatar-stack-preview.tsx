"use client";

import {
	AvatarStack,
	type AvatarStackPerson,
} from "@/registry/components/avatar-stack/avatar-stack";

const portrait = (id: string) =>
	`https://images.unsplash.com/photo-${id}?auto=format&fit=crop&crop=faces&w=256&h=256&q=75`;

const PEOPLE: AvatarStackPerson[] = [
	{ name: "Maya Okafor", src: portrait("1494790108377-be9c29b29330") },
	{ name: "Theo Lindqvist", src: portrait("1500648767791-00dcc994a43e") },
	{ name: "Sofia Marchetti", src: portrait("1438761681033-6461ffad8d80") },
	{ name: "Daniel Reyes", src: portrait("1507003211169-0a1dd7228f2d") },
	{ name: "Ines Duarte", src: portrait("1517841905240-472988babdf9") },
	{ name: "Hana Watanabe", src: portrait("1544005313-94ddf0286df2") },
	{ name: "Jonah Feld", src: portrait("1506794778202-cad84cf45f1d") },
	{ name: "Amara Nwosu", src: portrait("1531123897727-8f129e1688ce") },
];

export interface AvatarStackPreviewProps {
	/** Pins an avatar open, used by the static capture. */
	activeIndex?: number | null;
}

function AvatarStackPreview({ activeIndex }: AvatarStackPreviewProps) {
	return (
		<div className="flex flex-col items-center gap-5 pt-10">
			<AvatarStack
				people={PEOPLE}
				max={5}
				size="lg"
				label="Design review"
				activeIndex={activeIndex}
			/>
			<p className="text-muted-foreground text-sm">
				<span className="font-medium text-foreground">8 people</span> are
				reviewing this file
			</p>
		</div>
	);
}

export default AvatarStackPreview;
