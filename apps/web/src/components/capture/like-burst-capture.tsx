"use client";

import { HeartIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { LIKE_BURST_COLORS } from "@/registry/components/like-burst/like-burst";
import LikeBurstPreview from "@/registry/examples/like-burst-preview";

/**
 * Dots frozen about two thirds of the way out, each with its smaller trailing
 * companion as the live burst draws them. The angles leave a gap to the right
 * so no dot sits on the count.
 */
const STILL_DOTS = [
	{ angle: -160, distance: 33, size: 6 },
	{ angle: -116, distance: 35, size: 7 },
	{ angle: -76, distance: 32, size: 6 },
	{ angle: -44, distance: 34, size: 7 },
	{ angle: 36, distance: 33, size: 6 },
	{ angle: 78, distance: 35, size: 7 },
	{ angle: 120, distance: 32, size: 6 },
	{ angle: 164, distance: 34, size: 6 },
] as const;

/** Mirrors the live burst: companions trail by 13 degrees at 72% distance. */
const SPARK_OFFSET_DEG = 13;
const SPARK_DISTANCE = 0.72;

function polar(angle: number, distance: number) {
	const radians = (angle * Math.PI) / 180;
	return {
		x: Math.cos(radians) * distance,
		y: Math.sin(radians) * distance,
	};
}

/**
 * Capture scene for the 480x360 component card.
 *
 * The still freezes the preview mid-burst: the heart just past its overshoot,
 * coloured dots drifting outward, and the count already ticked to 129. Motion
 * captures (`?motion`) render the live preview and the scripted cursor likes,
 * unlikes and likes it again.
 */
export function LikeBurstCapture() {
	const [motion, setMotion] = useState<boolean | null>(null);

	useEffect(() => {
		setMotion(new URLSearchParams(window.location.search).has("motion"));
	}, []);

	if (motion === null) return null;
	if (motion) return <LikeBurstPreview />;

	return (
		// The burst spreads past the heart on the left, so the still is nudged
		// right to centre the whole scene rather than just the button.
		<span
			aria-hidden="true"
			className="inline-flex h-11 translate-x-3 items-center gap-2 rounded-full px-3.5 font-medium text-base text-rose-600 tabular-nums dark:text-rose-400"
		>
			<span className="relative inline-grid place-items-center">
				<span className="inline-grid scale-[1.08] place-items-center">
					<HeartIcon className="size-6 fill-rose-500 text-rose-500 dark:fill-rose-400 dark:text-rose-400" />
				</span>
				<span
					className="absolute inset-0 scale-[1.6] rounded-full border-[1.5px] opacity-10"
					style={{ borderColor: LIKE_BURST_COLORS[0] }}
				/>
				{STILL_DOTS.flatMap((dot, index) => {
					const color = LIKE_BURST_COLORS[index % LIKE_BURST_COLORS.length];
					const main = polar(dot.angle, dot.distance);
					const spark = polar(
						dot.angle + SPARK_OFFSET_DEG,
						dot.distance * SPARK_DISTANCE,
					);
					return [
						{ key: `dot-${dot.angle}`, ...main, size: dot.size, opacity: 1 },
						{
							key: `spark-${dot.angle}`,
							...spark,
							size: dot.size - 3,
							opacity: 0.85,
						},
					].map((part) => (
						<span
							key={part.key}
							className="absolute top-1/2 left-1/2 rounded-full dark:brightness-125"
							style={{
								width: part.size,
								height: part.size,
								marginTop: -part.size / 2,
								marginLeft: -part.size / 2,
								opacity: part.opacity,
								backgroundColor: color,
								transform: `translate(${part.x}px, ${part.y}px)`,
							}}
						/>
					));
				})}
			</span>
			<span className="leading-none">129</span>
		</span>
	);
}
