"use client";

import { useEffect } from "react";

import { sendComponentSignal } from "@/lib/component-signals";
import { trackEvent } from "@/lib/events";

// A view counts once the page has stayed visible this long. That drops
// prerenders, background tabs, instant bounces and most crawlers.
const VIEW_DWELL_MS = 3000;

// Report a view once per browser session; the server also counts each
// visitor once per day.
function hasReportedView(slug: string) {
	try {
		return sessionStorage.getItem(`component-viewed:${slug}`) !== null;
	} catch {
		return false;
	}
}

function markViewReported(slug: string) {
	try {
		sessionStorage.setItem(`component-viewed:${slug}`, "1");
	} catch {}
}

type ComponentViewTrackerProps = {
	slug: string;
	title: string;
};

export function ComponentViewTracker({
	slug,
	title,
}: ComponentViewTrackerProps) {
	useEffect(() => {
		trackEvent({
			name: "component_view",
			properties: {
				component_slug: slug,
				component_title: title,
				component_path: `/components/${slug}`,
			},
		});
	}, [slug, title]);

	useEffect(() => {
		if (hasReportedView(slug)) return;

		let timer: number | undefined;

		const stop = () => {
			window.clearTimeout(timer);
			timer = undefined;
		};
		const start = () => {
			if (document.visibilityState !== "visible" || timer !== undefined) return;
			timer = window.setTimeout(() => {
				document.removeEventListener("visibilitychange", onVisibilityChange);
				markViewReported(slug);
				sendComponentSignal(slug, "view");
			}, VIEW_DWELL_MS);
		};
		const onVisibilityChange = () => {
			if (document.visibilityState === "visible") start();
			else stop();
		};

		start();
		document.addEventListener("visibilitychange", onVisibilityChange);

		return () => {
			stop();
			document.removeEventListener("visibilitychange", onVisibilityChange);
		};
	}, [slug]);

	return null;
}
