import { getDb } from "@/lib/d1";

/** Crawlers, audits, link previews, monitors and automation that run JS. */
const botUserAgent =
	/bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|scrape|preview|facebookexternalhit|whatsapp|embedly|phantomjs|puppeteer|playwright|selenium|webdriver|ptst/i;

export function isBotRequest(userAgent: string | null) {
	return !userAgent || botUserAgent.test(userAgent);
}

/**
 * True for a `fetch` made by a page on this site. Browsers set
 * `Sec-Fetch-Site` themselves and scripts cannot forge it from another
 * origin; older browsers fall back to the `Origin` header.
 */
export function isSameOriginRequest(request: Request) {
	const fetchSite = request.headers.get("sec-fetch-site");
	if (fetchSite) return fetchSite === "same-origin";

	const origin = request.headers.get("origin");
	const host = request.headers.get("host");
	if (!origin || !host) return false;

	try {
		return new URL(origin).host === host;
	} catch {
		return false;
	}
}

export async function getViews(slug: string) {
	const db = getDb();
	if (!db) return 0;

	const row = await db
		.prepare("SELECT count FROM component_views WHERE slug = ?1")
		.bind(slug)
		.first<{ count: number }>();
	return row?.count ?? 0;
}

export async function getAllViews() {
	const db = getDb();
	if (!db) return {};

	const { results } = await db
		.prepare("SELECT slug, count FROM component_views")
		.all<{ slug: string; count: number }>();
	return Object.fromEntries(results.map((row) => [row.slug, row.count]));
}
