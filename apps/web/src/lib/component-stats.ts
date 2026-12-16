import { getDb } from "@/lib/d1";

/** Events a browser reports through POST /api/views/<slug>. */
export type BrowserStatEvent = "view" | "copy_command" | "copy_code";

/**
 * `install` is a shadcn CLI fetch of /r/<slug>.json; `fetch` is every other
 * client reading that file (crawlers, scripts, people opening the JSON).
 */
export type StatEvent = BrowserStatEvent | "install" | "fetch";

const browserStatEvents: ReadonlySet<string> = new Set<BrowserStatEvent>([
	"view",
	"copy_command",
	"copy_code",
]);

export function isBrowserStatEvent(value: unknown): value is BrowserStatEvent {
	return typeof value === "string" && browserStatEvents.has(value);
}

// The public lifetime counters. They grow by one per visitor per day, so a
// refresh or a CLI retry never moves them.
const lifetimeTables: Partial<Record<StatEvent, string>> = {
	view: "component_views",
	install: "component_downloads",
};

function getUtcDay() {
	return new Date().toISOString().slice(0, 10);
}

// The salt changes every UTC day and is deleted with that day's ledger, so a
// visitor hash cannot be linked across days or recomputed from an IP later.
// Cached per Worker isolate; every isolate reads the same row.
let saltCache: { day: string; salt: string } | null = null;

async function getDailySalt(db: D1Database, day: string) {
	if (saltCache?.day === day) return saltCache.salt;

	const [, selected] = await db.batch<{ salt: string }>([
		db
			.prepare(
				"INSERT OR IGNORE INTO component_stats_salts (day, salt) VALUES (?1, ?2)",
			)
			.bind(day, crypto.randomUUID()),
		db
			.prepare("SELECT salt FROM component_stats_salts WHERE day = ?1")
			.bind(day),
		db.prepare("DELETE FROM component_stats_salts WHERE day < ?1").bind(day),
		db.prepare("DELETE FROM component_stats_seen WHERE day < ?1").bind(day),
	]);

	const salt = selected?.results[0]?.salt;
	if (!salt) throw new Error("Missing daily stats salt");

	saltCache = { day, salt };
	return salt;
}

async function getVisitorId(db: D1Database, day: string, headers: Headers) {
	const salt = await getDailySalt(db, day);
	const client =
		headers.get("cf-connecting-ip") ??
		headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
		"local";
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(
			`${salt}|${client}|${headers.get("user-agent") ?? ""}`,
		),
	);

	return Array.from(new Uint8Array(digest).slice(0, 12), (byte) =>
		byte.toString(16).padStart(2, "0"),
	).join("");
}

type RecordStatInput = {
	slug: string;
	event: StatEvent;
	/** Registry client for install/fetch; empty for browser events. */
	source?: string;
	/**
	 * Request headers identify the visitor so the event can be deduplicated.
	 * Pass null to count the event without tracking uniques.
	 */
	headers: Headers | null;
};

/**
 * Adds one event to today's row for the item. The first event of its kind
 * from a visitor that day also counts as a unique and moves the lifetime
 * counter. Dedupe lives in D1, so it holds across Worker isolates.
 */
export async function recordStat({
	slug,
	event,
	source = "",
	headers,
}: RecordStatInput) {
	const db = getDb();
	if (!db) return;

	const day = getUtcDay();
	let isFirstToday = false;

	if (headers) {
		const visitor = await getVisitorId(db, day, headers);
		const seen = await db
			.prepare(
				`INSERT OR IGNORE INTO component_stats_seen (day, slug, event, visitor)
				VALUES (?1, ?2, ?3, ?4)`,
			)
			.bind(day, slug, event, visitor)
			.run();
		isFirstToday = seen.meta.changes > 0;
	}

	const statements = [
		db
			.prepare(
				`INSERT INTO component_stats_daily (day, slug, event, source, count, uniques)
				VALUES (?1, ?2, ?3, ?4, 1, ?5)
				ON CONFLICT(day, slug, event, source) DO UPDATE SET
					count = count + 1,
					uniques = uniques + excluded.uniques`,
			)
			.bind(day, slug, event, source, isFirstToday ? 1 : 0),
	];

	const lifetimeTable = lifetimeTables[event];
	if (isFirstToday && lifetimeTable) {
		statements.push(
			db
				.prepare(
					`INSERT INTO ${lifetimeTable} (slug, count, updated_at)
					VALUES (?1, 1, ?2)
					ON CONFLICT(slug) DO UPDATE SET count = count + 1, updated_at = ?2`,
				)
				.bind(slug, Date.now()),
		);
	}

	await db.batch(statements);
}
