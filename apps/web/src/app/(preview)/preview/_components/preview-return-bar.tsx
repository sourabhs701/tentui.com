"use client";

import { ArrowLeftIcon, XIcon } from "lucide-react";
import type { Route } from "next";
import { useEffect, useState } from "react";
import { IntentLink as Link } from "@/components/intent-link";

export function PreviewReturnBar({
	href,
	label,
}: {
	href: string;
	label: string;
}) {
	const [isTopLevel, setIsTopLevel] = useState(false);
	const [dismissed, setDismissed] = useState(false);

	useEffect(() => {
		try {
			if (window.self === window.top) {
				setIsTopLevel(true);
			}
		} catch {
			// Cross-origin framing throws SecurityError; stay hidden inside iframes.
		}
	}, []);

	if (!isTopLevel || dismissed) {
		return null;
	}

	return (
		<div className="fixed bottom-4 left-4 z-50 flex items-center gap-1 rounded-full border border-border/80 bg-background/85 p-1 pr-1.5 text-xs shadow-sm backdrop-blur-md">
			<Link
				href={href as Route}
				className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				<ArrowLeftIcon className="size-3.5 text-muted-foreground" />
				<span>{label}</span>
				<span className="text-muted-foreground">· TentUI</span>
			</Link>
			<button
				type="button"
				onClick={() => setDismissed(true)}
				aria-label="Dismiss return bar"
				className="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				<XIcon className="size-3.5" />
			</button>
		</div>
	);
}
