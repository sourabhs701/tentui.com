import { readFile } from "node:fs/promises";
import path from "node:path";
import { getRegistryItem, type HighlightedRegistryItem } from "@/lib/registry";

// The highlighted HTML for every registry item is about 26 MB. Importing the
// JSON put all of it in the Worker bundle (27 MB of a 65 MB script), which
// every cold isolate has to load before it can answer a request.
// Only the force-static block code routes read it, and those are prerendered
// at build time, so read it from disk then instead of bundling it.
const HIGHLIGHTED_PATH = path.join(
	process.cwd(),
	"src/registry/__highlighted__.json",
);

let highlightedItems: Promise<Record<string, string[]>> | undefined;

function loadHighlightedItems() {
	highlightedItems ??= readFile(HIGHLIGHTED_PATH, "utf8")
		.then((json) => JSON.parse(json) as Record<string, string[]>)
		.catch((error: unknown) => {
			// No filesystem in the Worker. Prerendered responses never get here;
			// if one is ever rendered on demand, fall back to plain code below.
			console.error("[registry] Highlighted source unavailable:", error);
			return {};
		});
	return highlightedItems;
}

function escapeHtml(value: string) {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;");
}

export async function getHighlightedRegistryItem(
	name: string,
): Promise<HighlightedRegistryItem | null> {
	const item = await getRegistryItem(name);
	if (!item) return null;

	const highlighted = (await loadHighlightedItems())[name];

	return {
		...item,
		files: item.files.map((file, index) => ({
			...file,
			highlightedContent:
				highlighted?.[index] ??
				`<pre><code>${escapeHtml(file.content ?? "")}</code></pre>`,
		})),
	};
}
