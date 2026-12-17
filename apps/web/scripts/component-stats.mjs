#!/usr/bin/env node
// Per-component demand report, read from the D1 tables that
// src/lib/component-stats.ts writes.
//
//   pnpm --dir apps/web run stats              # last 30 days, production
//   pnpm --dir apps/web run stats --days 7
//   pnpm --dir apps/web run stats --json       # machine-readable
//   pnpm --dir apps/web run stats --local      # local dev database
//
// Columns (all "per visitor per day", so refreshes and retries don't count):
//   visitors  people who kept the docs page open for 3s (blocks: scrolled to it)
//   /day      visitors per day the item has been live in the window; compares
//             a new component fairly with an old one
//   cmd       visitors who copied the `shadcn add` command
//   code      visitors who copied source code from the page
//   installs  shadcn CLI clients that fetched /r/<slug>.json
//   intent    (cmd + code) / visitors: how many viewers wanted to use it

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const webDir = path.resolve(import.meta.dirname, "..");
const DATABASE = "tentui-com-database-prod";
const MIN_VISITORS_FOR_RATE = 20;

function parseArgs(argv) {
	const options = { days: 30, local: false, json: false };
	for (let index = 0; index < argv.length; index++) {
		const arg = argv[index];
		if (arg === "--local") options.local = true;
		else if (arg === "--json") options.json = true;
		else if (arg === "--days") options.days = Number(argv[++index]);
		else throw new Error(`Unknown argument: ${arg}`);
	}
	if (!Number.isInteger(options.days) || options.days < 1) {
		throw new Error("--days must be a positive whole number");
	}
	return options;
}

function toDay(date) {
	return date.toISOString().slice(0, 10);
}

function daysBetween(fromDay, toDayValue) {
	return Math.round(
		(Date.parse(toDayValue) - Date.parse(fromDay)) / 86_400_000,
	);
}

function query(sql, { local }) {
	const envFile = path.resolve(webDir, "../../packages/env/.env.prod");
	if (!local && existsSync(envFile)) process.loadEnvFile(envFile);

	const result = spawnSync(
		path.join(webDir, "node_modules/.bin/wrangler"),
		[
			"d1",
			"execute",
			DATABASE,
			local ? "--local" : "--remote",
			"--json",
			"--command",
			sql,
		],
		{ cwd: webDir, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
	);
	if (result.status !== 0) {
		throw new Error(result.stderr || result.stdout || "wrangler failed");
	}
	return JSON.parse(result.stdout).map((statement) => statement.results);
}

function readCreatedAt(slug) {
	const file = path.join(webDir, "src/content/components", `${slug}.mdx`);
	if (!existsSync(file)) return null;
	return (
		readFileSync(file, "utf8").match(
			/^createdAt:\s*["']?(\d{4}-\d{2}-\d{2})/m,
		)?.[1] ?? null
	);
}

const options = parseArgs(process.argv.slice(2));
const today = toDay(new Date());
const since = toDay(new Date(Date.now() - (options.days - 1) * 86_400_000));

const [daily, tracking, views, downloads] = query(
	`SELECT slug, event, source, SUM(count) AS count, SUM(uniques) AS uniques
		FROM component_stats_daily WHERE day >= '${since}'
		GROUP BY slug, event, source;
	SELECT MIN(day) AS first_day FROM component_stats_daily;
	SELECT slug, count FROM component_views;
	SELECT slug, count FROM component_downloads;`,
	options,
);

const trackingStart = tracking[0]?.first_day ?? today;
const windowStart = since > trackingStart ? since : trackingStart;
const lifetimeViews = new Map(views.map((row) => [row.slug, row.count]));
const lifetimeDownloads = new Map(
	downloads.map((row) => [row.slug, row.count]),
);

const registry = JSON.parse(
	readFileSync(path.join(webDir, "registry.json"), "utf8"),
);

const fetchesByClient = new Map();
const bySlug = new Map();
for (const row of daily) {
	if (row.event === "fetch") {
		fetchesByClient.set(
			row.source,
			(fetchesByClient.get(row.source) ?? 0) + row.count,
		);
	}
	const stats = bySlug.get(row.slug) ?? {};
	const total = stats[row.event] ?? { count: 0, uniques: 0 };
	total.count += row.count;
	total.uniques += row.uniques;
	stats[row.event] = total;
	bySlug.set(row.slug, stats);
}

const rows = registry.items.map((item) => {
	const stats = bySlug.get(item.name) ?? {};
	const createdAt = readCreatedAt(item.name);
	const liveSince =
		createdAt && createdAt > windowStart ? createdAt : windowStart;
	const daysLive = Math.max(1, daysBetween(liveSince, today) + 1);
	const visitors = stats.view?.uniques ?? 0;
	const copiedCommand = stats.copy_command?.uniques ?? 0;
	const copiedCode = stats.copy_code?.uniques ?? 0;

	return {
		slug: item.name,
		type: item.type.replace("registry:", ""),
		createdAt,
		daysLive,
		visitors,
		visitorsPerDay: visitors / daysLive,
		copiedCommand,
		copiedCode,
		installs: stats.install?.uniques ?? 0,
		intentRate:
			visitors >= MIN_VISITORS_FOR_RATE
				? (copiedCommand + copiedCode) / visitors
				: null,
		otherFetches: stats.fetch?.count ?? 0,
		lifetimeViews: lifetimeViews.get(item.name) ?? 0,
		lifetimeDownloads: lifetimeDownloads.get(item.name) ?? 0,
	};
});

rows.sort(
	(a, b) =>
		b.visitorsPerDay - a.visitorsPerDay ||
		b.installs - a.installs ||
		a.slug.localeCompare(b.slug),
);

if (options.json) {
	console.log(
		JSON.stringify(
			{
				from: windowStart,
				to: today,
				trackingStart,
				items: rows,
				fetchesByClient: Object.fromEntries(fetchesByClient),
			},
			null,
			2,
		),
	);
	process.exit(0);
}

const columns = [
	["component", (row) => row.slug, "left"],
	["type", (row) => row.type, "left"],
	["visitors", (row) => row.visitors],
	["/day", (row) => row.visitorsPerDay.toFixed(2)],
	["cmd", (row) => row.copiedCommand],
	["code", (row) => row.copiedCode],
	["installs", (row) => row.installs],
	[
		"intent",
		(row) =>
			row.intentRate == null ? "-" : `${Math.round(row.intentRate * 100)}%`,
	],
];
const table = [
	columns.map(([title]) => title),
	...rows.map((row) => columns.map(([, value]) => String(value(row)))),
];
const widths = columns.map((_, index) =>
	Math.max(...table.map((line) => line[index].length)),
);

console.log(
	`Component demand, ${windowStart} to ${today} (${options.local ? "local" : "production"})`,
);
console.log(`Daily stats started ${trackingStart}.\n`);
for (const line of table) {
	console.log(
		line
			.map((cell, index) =>
				columns[index][2] === "left"
					? cell.padEnd(widths[index])
					: cell.padStart(widths[index]),
			)
			.join("  "),
	);
}
console.log(
	`\nintent is shown from ${MIN_VISITORS_FOR_RATE} visitors up; below that it is noise.`,
);

if (fetchesByClient.size > 0) {
	console.log("\nRegistry fetches that were not installs, by client:");
	for (const [client, count] of [...fetchesByClient].sort(
		(a, b) => b[1] - a[1],
	)) {
		console.log(`  ${client.padEnd(18)} ${count}`);
	}
}
