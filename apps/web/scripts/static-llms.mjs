/**
 * Copies the prerendered llms.txt files from the Next build into the Worker's
 * static assets, so Cloudflare serves them straight from the edge instead of
 * routing every request through the OpenNext worker (2–3s TTFB, which made
 * Lighthouse's agentic-browsing llms.txt audit time out).
 *
 * Run after `opennextjs-cloudflare build` and before `deploy`.
 */
import {
	appendFileSync,
	copyFileSync,
	existsSync,
	readFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const prerendered = join(root, ".next/server/app");
const assets = join(root, ".open-next/assets");
const files = ["llms.txt", "llms-full.txt"];

if (!existsSync(assets)) {
	console.error(`Missing ${assets}; run the OpenNext build first.`);
	process.exit(1);
}

const headers = [];
for (const file of files) {
	const body = join(prerendered, `${file}.body`);
	if (!existsSync(body)) {
		console.error(`Missing prerendered ${body}; is the route force-static?`);
		process.exit(1);
	}
	copyFileSync(body, join(assets, file));

	const meta = JSON.parse(
		readFileSync(join(prerendered, `${file}.meta`), "utf8"),
	);
	headers.push(`/${file}`);
	for (const [name, value] of Object.entries(meta.headers ?? {})) {
		if (name.startsWith("x-next-")) continue;
		headers.push(`  ${name}: ${value}`);
	}
	headers.push("  Cache-Control: public, max-age=3600, s-maxage=86400");
}

appendFileSync(join(assets, "_headers"), `${headers.join("\n")}\n`);
console.log(`Copied ${files.join(", ")} to static assets`);
