/**
 * Copies the prerendered pages from the OpenNext build into the Worker's static
 * assets, where open-next.config.ts reads them before falling back to R2.
 * Files under cdn-cgi/ are only readable by the Worker, not by visitors.
 *
 * Routes with a timed revalidate are left out: assets are read-only, so a copy
 * would keep serving the build-time value.
 *
 * Run after `opennextjs-cloudflare build` and before `deploy`.
 */
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

// Cloudflare rejects a deploy with a larger asset; those entries stay on R2.
const MAX_ASSET_BYTES = 25 * 1024 * 1024;

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cache = join(root, ".open-next/cache");
const target = join(root, ".open-next/assets/cdn-cgi/_next_cache");
const manifestPath = join(root, ".next/prerender-manifest.json");

for (const path of [cache, manifestPath]) {
	if (!existsSync(path)) {
		console.error(`Missing ${path}; run the OpenNext build first.`);
		process.exit(1);
	}
}

const { routes } = JSON.parse(readFileSync(manifestPath, "utf8"));
const revalidating = Object.entries(routes)
	.filter(([, route]) => typeof route.initialRevalidateSeconds === "number")
	.map(([route]) => (route === "/" ? "/index" : route));

// Entries are <buildId>/<route>.cache, or since Next 16.3.8
// <buildId>/route-cache/<kind>/<hash>/$/<route>.cache.
function getRoute(file) {
	const key = file.slice(file.indexOf("/"), -".cache".length);
	return key.replace(/^\/route-cache\/[A-Z_]+\/[0-9a-f]{64}\/\$(?=\/)/, "");
}

const skipped = new Set();
let copied = 0;
let bytes = 0;

rmSync(target, { recursive: true, force: true });
for (const entry of readdirSync(cache, {
	recursive: true,
	withFileTypes: true,
})) {
	if (!entry.isFile() || !entry.name.endsWith(".cache")) continue;

	const source = join(entry.parentPath, entry.name);
	const file = relative(cache, source).split(sep).join("/");
	// Data cache entries (fetch, unstable_cache) can revalidate on their own.
	if (file.startsWith("__fetch/")) continue;

	const route = getRoute(file);
	if (revalidating.includes(route)) {
		skipped.add(route);
		continue;
	}

	const { size } = statSync(source);
	if (size > MAX_ASSET_BYTES) {
		console.warn(`${route} is over 25 MB, so it stays on R2`);
		continue;
	}

	const destination = join(target, file);
	mkdirSync(dirname(destination), { recursive: true });
	copyFileSync(source, destination);
	copied += 1;
	bytes += size;
}

// A revalidating route that matched no file means the key format changed, and
// its read-only copy may have been published under another name.
const unmatched = revalidating.filter((route) => !skipped.has(route));
if (copied === 0 || unmatched.length > 0) {
	console.error(
		copied === 0
			? "No prerendered pages found in the OpenNext cache."
			: `No cache entry found for revalidating routes: ${unmatched.join(", ")}`,
	);
	process.exit(1);
}

console.log(
	`Copied ${copied} prerendered entries (${(bytes / 1024 / 1024).toFixed(1)} MB) to static assets; left on R2: ${[...skipped].join(", ") || "none"}`,
);
