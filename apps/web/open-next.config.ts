import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";

/**
 * Prerendered pages are read from Workers static assets, which Cloudflare
 * keeps close to every visitor. R2 stores its data in one region, and reading
 * it took 271 ms (median) per page against 14 ms for a static asset.
 *
 * scripts/static-cache.mjs copies the prerendered entries into the assets
 * after the build and leaves out routes that revalidate on a timer. Those miss
 * here and use R2, which is writable. So does everything if the copy is
 * missing. Static copies never change between deploys: a page that starts
 * using revalidatePath or revalidateTag has to be left out of the copy too.
 *
 * There is no regional cache on top. It never returned a hit in production:
 * its keys are http:// URLs, and a tentui.com redirect rule matched every one
 * of those. That rule has been off since 2026-12-27 and must stay off if
 * withRegionalCache is ever added back.
 *
 * @see https://opennext.js.org/cloudflare/caching
 */
export default defineCloudflareConfig({
	incrementalCache: {
		// `opennextjs-cloudflare deploy` picks the store to populate by name.
		name: r2IncrementalCache.name,
		async get(key, cacheType) {
			if (cacheType === undefined || cacheType === "cache") {
				const entry = await staticAssetsIncrementalCache.get(key, cacheType);
				if (entry) return entry;
			}
			return r2IncrementalCache.get(key, cacheType);
		},
		set: (key, value, cacheType) =>
			r2IncrementalCache.set(key, value, cacheType),
		delete: (key) => r2IncrementalCache.delete(key),
	},
	queue: doQueue,
	// Skip loading the full Next server when the incremental cache hits.
	enableCacheInterception: true,
});
