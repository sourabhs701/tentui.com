import { shouldCount } from "@/lib/real-visitors";

/** Mirrors `BrowserStatEvent` in src/lib/component-stats.ts. */
export type ComponentSignal = "view" | "copy_command" | "copy_code";

/**
 * Reports a demand signal for a registry item to this site's own database
 * (POST /api/views/<slug>). First-party and cookieless, so it is not lost to
 * ad blockers the way third-party analytics is. The server ignores unknown
 * slugs and counts each visitor once per day.
 */
export function sendComponentSignal(slug: string, event: ComponentSignal) {
	// Automated browsers and our own visits are not demand.
	if (!shouldCount()) return;

	fetch(`/api/views/${encodeURIComponent(slug)}`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ event }),
		keepalive: true,
	}).catch(() => {});
}
