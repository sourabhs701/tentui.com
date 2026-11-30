import {
	BlockViewer,
	type BlockViewerItem,
} from "@/app/(preview)/components/block-viewer";
import { getRegistryDisplayItem } from "@/lib/registry";

export async function BlockDisplay({ name }: { name: string }) {
	const item = getRegistryDisplayItem(name);

	if (!item?.files?.length) {
		return null;
	}

	const previewItem: BlockViewerItem = {
		name: item.name,
		title: item.title,
		description: item.description,
		categories: item.categories,
		meta:
			item.meta?.iframeHeight !== undefined
				? { iframeHeight: item.meta.iframeHeight }
				: undefined,
	};

	return <BlockViewer item={previewItem} />;
}
