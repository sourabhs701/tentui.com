import { cache } from "react";
import { BlockViewer } from "@/app/(preview)/components/block-viewer";
import {
	createFileTreeForRegistryItemFiles,
	getRegistryItem,
} from "@/lib/registry";

export async function BlockDisplay({ name }: { name: string }) {
	const item = await getCachedRegistryItem(name);

	if (!item?.files?.length) {
		return null;
	}

	const tree = await getCachedFileTree(item.files);

	// File contents stay out of the page: the Code tab fetches them from
	// /block-code/<name> when it first opens.
	const files = item.files.map(({ content: _content, ...file }) => file);

	return <BlockViewer item={{ ...item, files }} tree={tree} />;
}

const getCachedRegistryItem = cache(async (name: string) =>
	getRegistryItem(name),
);

const getCachedFileTree = cache(
	async (files: Array<{ path: string; target?: string }>) => {
		return createFileTreeForRegistryItemFiles(files);
	},
);
