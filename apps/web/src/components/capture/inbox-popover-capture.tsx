"use client";

import { useEffect, useState } from "react";

import InboxPopoverPreview from "@/registry/examples/inbox-popover-preview";

/**
 * The still shows the inbox open on its stacked cards, since that's the point
 * of it. Motion takes load with `?motion` and start closed, so the scripted
 * click on the bell opens it.
 */
export function InboxPopoverCapture() {
	const [open, setOpen] = useState<boolean | null>(null);

	useEffect(() => {
		setOpen(!new URLSearchParams(window.location.search).has("motion"));
	}, []);

	if (open === null) return null;
	return <InboxPopoverPreview defaultOpen={open} />;
}
