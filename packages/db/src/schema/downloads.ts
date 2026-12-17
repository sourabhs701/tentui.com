import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Lifetime installs per registry item: one per shadcn CLI client per day for
// /r/<slug>.json (apps/web/src/lib/component-stats.ts).
export const componentDownloads = sqliteTable("component_downloads", {
	slug: text("slug").primaryKey(),
	count: integer("count").default(0).notNull(),
	updatedAt: integer("updated_at", { mode: "timestamp_ms" })
		.default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
		.notNull(),
});
