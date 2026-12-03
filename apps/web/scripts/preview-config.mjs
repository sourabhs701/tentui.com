#!/usr/bin/env node
/**
 * Writes wrangler.preview.jsonc: a copy of wrangler.jsonc retargeted at a
 * throwaway preview Worker (`tent-web-<label>`) on workers.dev.
 *
 * Production is untouched: no custom-domain routes, its own Worker name (so
 * its own Durable Object namespace), and no D1 binding so preview traffic
 * never bumps the real view/download counters (getDb() returns null).
 *
 *   node scripts/preview-config.mjs pr-123
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const label = process.argv[2];
if (!label || !/^[a-z0-9][a-z0-9-]{0,40}$/.test(label)) {
	console.error(
		"Usage: preview-config.mjs <label>  (lowercase letters, digits, dashes)",
	);
	process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "wrangler.jsonc"), "utf8");
// Strip // and /* */ comments (outside strings) and trailing commas.
const json = source
	.replace(
		/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
		(_, str) => str ?? "",
	)
	.replace(/,(\s*[}\]])/g, "$1");
const config = JSON.parse(json);

const name = `${config.name}-${label}`;

config.name = name;
config.workers_dev = true;
config.preview_urls = false;
delete config.routes;
delete config.route;
delete config.d1_databases;
config.services = (config.services ?? []).map((service) =>
	service.binding === "WORKER_SELF_REFERENCE"
		? { ...service, service: name }
		: service,
);
config.observability = { enabled: false };

writeFileSync(
	join(root, "wrangler.preview.jsonc"),
	`${JSON.stringify(config, null, "\t")}\n`,
);
console.log(name);
