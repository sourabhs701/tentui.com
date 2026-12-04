"use client";

import { HeartIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { LIKE_BURST_COLORS } from "@/registry/components/like-burst/like-burst";
import LikeBurstPreview from "@/registry/examples/like-burst-preview";

/** Dots frozen about two thirds of the way out, at fixed angles and sizes. */
const STILL_DOTS = [
	{ angle: -78, distance: 30, size: 7, opacity: 0.95 },
	{ angle: -30, distance: 33, size: 6, opacity: 0.9 },
	{ angle: 14, distance: 29, size: 6, opacity: 0.85 },
	{ angle: 62, distance: 32, size: 7, opacity: 0.9 },
	{ angle: 106, distance: 28, size: 6, opacity: 0.8 },
	{ angle: 150, distance: 34, size: 6, opacity: 0.9 },
	{ angle: 196, distance: 30, size: 7, opacity: 0.85 },
	{ angle: 240, distance: 31, size: 6, opacity: 0.9 },
] as const;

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
		<span
			aria-hidden="true"
			className="inline-flex h-11 items-center gap-2 rounded-full px-3.5 font-medium text-base text-rose-600 tabular-nums dark:text-rose-400"
		>
			<span className="relative inline-grid place-items-center">
				<span className="inline-grid scale-[1.12] place-items-center">
					<HeartIcon className="size-6 fill-rose-500 text-rose-500 dark:fill-rose-400 dark:text-rose-400" />
				</span>
				<span
					className="absolute inset-0 scale-[1.6] rounded-full border-2 opacity-20"
					style={{ borderColor: LIKE_BURST_COLORS[0] }}
				/>
				{STILL_DOTS.map((dot, index) => {
					const radians = (dot.angle * Math.PI) / 180;
					return (
						<span
							key={dot.angle}
							className="absolute top-1/2 left-1/2 rounded-full dark:brightness-125"
							style={{
								width: dot.size,
								height: dot.size,
								marginTop: -dot.size / 2,
								marginLeft: -dot.size / 2,
								opacity: dot.opacity,
								backgroundColor:
									LIKE_BURST_COLORS[index % LIKE_BURST_COLORS.length],
								transform: `translate(${Math.cos(radians) * dot.distance}px, ${Math.sin(radians) * dot.distance}px)`,
							}}
						/>
					);
				})}
			</span>
			<span className="leading-none">129</span>
		</span>
	);
}
