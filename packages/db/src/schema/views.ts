import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Lifetime views per registry item: one per visitor per day, reported by the
// docs page via POST /api/views/<slug> (apps/web/src/lib/component-stats.ts).
export const componentViews = sqliteTable("component_views", {
	slug: text("slug").primaryKey(),
	count: integer("count").default(0).notNull(),
	updatedAt: integer("updated_at", { mode: "timestamp_ms" })
		.default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
		.notNull(),
});
