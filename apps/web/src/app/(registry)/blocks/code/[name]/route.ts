import { getAllBlocks } from "@/lib/blocks";
import {
	createFileTreeForRegistryItemFiles,
	type HighlightedRegistryFile,
} from "@/lib/registry";
import { getHighlightedRegistryItem } from "@/lib/registry-highlighted";

// Highlighted source + file tree for blocks, fetched on demand when the
// BlockViewer "Code" tab opens so /blocks pages stay lean in SSR HTML.
export const revalidate = false;
export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
	const blocks = await getAllBlocks();
	return blocks.map((block) => ({ name: block.name }));
}

export async function GET(
	_request: Request,
	{ params }: { params: Promise<{ name: string }> },
) {
	const { name } = await params;
	const item = await getHighlightedRegistryItem(name);

	if (item?.type !== "registry:block" || !item.files.length) {
		return Response.json(
			{ error: "Block not found" },
			{
				status: 404,
				headers: { "X-Robots-Tag": "noindex, nofollow" },
			},
		);
	}

	const highlightedFiles: HighlightedRegistryFile[] = item.files;
	const tree = createFileTreeForRegistryItemFiles(highlightedFiles);
	const files = highlightedFiles.map((file) => ({
		path: file.path,
		target: file.target,
		content: file.content,
		highlightedContent: file.highlightedContent,
	}));

	return Response.json(
		{
			name: item.name,
			tree,
			files,
		},
		{
			headers: { "X-Robots-Tag": "noindex, nofollow" },
		},
	);
}
