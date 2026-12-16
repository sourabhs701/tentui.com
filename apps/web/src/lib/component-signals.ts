import { isAnalyticsIgnored } from "@/lib/analytics-opt-out";

/** Mirrors `BrowserStatEvent` in src/lib/component-stats.ts. */
export type ComponentSignal = "view" | "copy_command" | "copy_code";

/**
 * Reports a demand signal for a registry item to this site's own database
 * (POST /api/views/<slug>). First-party and cookieless, so it is not lost to
 * ad blockers the way third-party analytics is. The server ignores unknown
 * slugs and counts each visitor once per day.
 */
export function sendComponentSignal(slug: string, event: ComponentSignal) {
	if (typeof window === "undefined") return;
	// Automated browsers (Playwright, Puppeteer, Selenium) are not demand.
	if (navigator.webdriver || isAnalyticsIgnored()) return;

	fetch(`/api/views/${encodeURIComponent(slug)}`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ event }),
		keepalive: true,
	}).catch(() => {});
}
