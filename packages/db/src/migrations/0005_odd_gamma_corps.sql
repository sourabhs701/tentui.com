CREATE TABLE `component_stats_daily` (
	`day` text NOT NULL,
	`slug` text NOT NULL,
	`event` text NOT NULL,
	`source` text DEFAULT '' NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	`uniques` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`day`, `slug`, `event`, `source`)
);
--> statement-breakpoint
CREATE INDEX `component_stats_daily_slug_day_idx` ON `component_stats_daily` (`slug`,`day`);--> statement-breakpoint
CREATE TABLE `component_stats_salts` (
	`day` text PRIMARY KEY NOT NULL,
	`salt` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `component_stats_seen` (
	`day` text NOT NULL,
	`slug` text NOT NULL,
	`event` text NOT NULL,
	`visitor` text NOT NULL,
	PRIMARY KEY(`day`, `slug`, `event`, `visitor`)
);
