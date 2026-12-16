import {
	index,
	integer,
	primaryKey,
	sqliteTable,
	text,
} from "drizzle-orm/sqlite-core";

// Per-component demand, one row per UTC day, registry item, event and source.
// Written by the web Worker (apps/web/src/lib/component-stats.ts).
//
// event:  view | copy_command | copy_code  (browser, POST /api/track)
//         install | fetch                  (GET /r/<slug>.json, middleware)
// source: the registry client for install/fetch ("shadcn-cli", "curl",
//         "crawler", …); empty for browser events.
// count:  every counted event. uniques: distinct visitors that day.
export const componentStatsDaily = sqliteTable(
	"component_stats_daily",
	{
		day: text("day").notNull(),
		slug: text("slug").notNull(),
		event: text("event").notNull(),
		source: text("source").default("").notNull(),
		count: integer("count").default(0).notNull(),
		uniques: integer("uniques").default(0).notNull(),
	},
	(table) => [
		primaryKey({
			columns: [table.day, table.slug, table.event, table.source],
		}),
		index("component_stats_daily_slug_day_idx").on(table.slug, table.day),
	],
);

// Dedupe ledger behind `uniques`: one row the first time a visitor triggers
// an event for an item on a day. `visitor` is a hash salted with that day's
// salt, and rows are deleted once the day is over.
export const componentStatsSeen = sqliteTable(
	"component_stats_seen",
	{
		day: text("day").notNull(),
		slug: text("slug").notNull(),
		event: text("event").notNull(),
		visitor: text("visitor").notNull(),
	},
	(table) => [
		primaryKey({
			columns: [table.day, table.slug, table.event, table.visitor],
		}),
	],
);

// Random salt per UTC day for the visitor hash. Deleted with the day's
// ledger, so past hashes cannot be recomputed from an IP address.
export const componentStatsSalts = sqliteTable("component_stats_salts", {
	day: text("day").primaryKey(),
	salt: text("salt").notNull(),
});
