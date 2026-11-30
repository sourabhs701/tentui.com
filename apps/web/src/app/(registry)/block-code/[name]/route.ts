import { notFound } from "next/navigation";
import type { HighlightedRegistryFile } from "@/lib/registry";
import { getHighlightedRegistryItem } from "@/lib/registry-highlighted";
import blocks from "@/registry/__blocks__.json";

// Source for a block's Code tab. The block pages leave file contents out of
// their HTML and RSC payload (all blocks together were megabytes), and the
// viewer fetches them from here the first time the tab opens.
export const revalidate = false;
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
	return (blocks as Array<{ name: string }>).map(({ name }) => ({ name }));
}

export async function GET(
	_request: Request,
	{ params }: { params: Promise<{ name: string }> },
) {
	const { name } = await params;
	const item = await getHighlightedRegistryItem(name);
	if (!item) notFound();

	return Response.json(
		item.files.map(
			({ target, content, highlightedContent }: HighlightedRegistryFile) => ({
				target,
				content,
				highlightedContent,
			}),
		),
		{ headers: { "X-Robots-Tag": "noindex" } },
	);
}
