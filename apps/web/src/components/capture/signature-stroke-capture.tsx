"use client";

import { useEffect, useRef, useState } from "react";

import SignatureStrokePreview from "@/registry/examples/signature-stroke-preview";

/** Long enough for the replay to reach its held pen on the last stroke. */
const REPLAY_MS = 3200;

/**
 * Capture scene for the 480x360 component card.
 *
 * The still signs "Mira" and stops partway through the closing flourish with
 * the pen still down, so the last stroke shows its wet tail. A finite no-op
 * animation keeps the stage from marking itself ready until then. Motion
 * captures (`?motion`) start on a blank pad for the scripted pen.
 */
export function SignatureStrokeCapture() {
	const [motion, setMotion] = useState<boolean | null>(null);
	const holdRef = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		setMotion(new URLSearchParams(window.location.search).has("motion"));
	}, []);

	useEffect(() => {
		if (motion !== false) return;
		holdRef.current?.animate([{ opacity: 0 }, { opacity: 0 }], {
			duration: REPLAY_MS,
		});
	}, [motion]);

	if (motion === null) return null;
	return (
		<>
			<span ref={holdRef} aria-hidden className="absolute size-px opacity-0" />
			<SignatureStrokePreview replay={!motion} hold />
		</>
	);
}
