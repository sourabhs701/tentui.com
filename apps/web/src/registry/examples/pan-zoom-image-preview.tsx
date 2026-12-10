"use client";

import {
	PanZoomImage,
	type PanZoomImageProps,
} from "@/registry/components/pan-zoom-image/pan-zoom-image";

export const LONDON_PHOTO = {
	src: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=max&w=2400&q=80",
	alt: "Aerial view of London at dusk, with the Thames winding past Tower Bridge",
	width: 2400,
	height: 1600,
};

/** Tower Bridge, near the lower left of the photo. */
export const TOWER_BRIDGE = { x: 0.36, y: 0.82 };

export default function PanZoomImagePreview(
	props: Partial<Pick<PanZoomImageProps, "defaultZoom" | "defaultCenter">>,
) {
	return (
		<div className="w-full max-w-md px-4 py-4">
			<PanZoomImage
				{...LONDON_PHOTO}
				label="London from above"
				fit="cover"
				defaultZoom={2}
				defaultCenter={TOWER_BRIDGE}
				{...props}
			/>
		</div>
	);
}
