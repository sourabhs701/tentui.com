import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";

/**
 * The shared GitHub star count uses time-based revalidation. OpenNext requires
 * a writable incremental cache and queue for ISR; static assets are read-only.
 *
 * @see https://opennext.js.org/cloudflare/caching#small-site-using-revalidation
 */
export default defineCloudflareConfig({
	// Serve cache hits from the colo's Cache API instead of reading R2 on every
	// request, which put document TTFB anywhere between 0.3s and 2.5s.
	// Long-lived entries are refreshed from R2 in the background on hits, so
	// ISR updates still land.
	incrementalCache: withRegionalCache(r2IncrementalCache, {
		mode: "long-lived",
	}),
	queue: doQueue,
	// Skip loading the full Next server when the incremental cache hits.
	enableCacheInterception: true,
});
