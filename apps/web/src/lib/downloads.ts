import { getDb } from "@/lib/d1";
import { isRegistrySlug } from "@/lib/registry-slugs";
import { isBotRequest } from "@/lib/views";

const registryItemPath = /^\/r\/([a-z0-9-]+)\.json$/;

/** Slug of a registry item fetch (`/r/wheel-picker.json`), or null. */
export function getRegistryItemSlug(pathname: string) {
	const slug = pathname.match(registryItemPath)?.[1];
	if (!slug || !isRegistrySlug(slug)) return null;
	return slug;
}

// Non-browser clients that read registry JSON without installing anything.
// Kept as a fixed list so the `source` column cannot grow without bound.
const knownClients = new Set([
	"aiohttp",
	"axios",
	"bun",
	"curl",
	"deno",
	"go-http-client",
	"got",
	"java",
	"node",
	"node-fetch",
	"okhttp",
	"php",
	"python-httpx",
	"python-requests",
	"python-urllib",
	"ruby",
	"undici",
	"wget",
]);

function getClientFamily(userAgent: string) {
	if (!userAgent) return "unknown";
	if (userAgent.startsWith("Mozilla/")) {
		return isBotRequest(userAgent) ? "crawler" : "browser";
	}

	const family = userAgent.split(/[/\s]/, 1)[0]?.toLowerCase() ?? "";
	if (knownClients.has(family)) return family;
	return isBotRequest(userAgent) ? "crawler" : "other";
}

type RegistryClient = {
	event: "install" | "fetch";
	source: string;
};

/**
 * Only the shadcn CLI (and its MCP server, which shares the fetch code)
 * counts as an install. It identifies itself with `User-Agent: shadcn` and
 * asks for `application/vnd.shadcn.v1+json`. Registry indexers, link
 * previews, scripts and browsers read the same file, so they are recorded as
 * plain fetches under the client's name instead of as demand.
 */
export function classifyRegistryClient(headers: Headers): RegistryClient {
	const userAgent = headers.get("user-agent")?.trim() ?? "";
	const accept = headers.get("accept") ?? "";

	if (userAgent === "shadcn" || accept.includes("application/vnd.shadcn")) {
		return { event: "install", source: "shadcn-cli" };
	}

	return { event: "fetch", source: getClientFamily(userAgent) };
}

export async function getDownloads(slug: string) {
	const db = getDb();
	if (!db) return 0;

	const row = await db
		.prepare("SELECT count FROM component_downloads WHERE slug = ?1")
		.bind(slug)
		.first<{ count: number }>();
	return row?.count ?? 0;
}
