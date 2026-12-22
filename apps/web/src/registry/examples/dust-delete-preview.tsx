"use client";

import {
	FileArchiveIcon,
	FileImageIcon,
	FileTextIcon,
	FileVideoIcon,
	RotateCcwIcon,
	Trash2Icon,
} from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import {
	DustDelete,
	DustDeleteTrigger,
} from "@/registry/components/dust-delete/dust-delete";

export interface FileItem {
	id: string;
	name: string;
	meta: string;
	kind: "pdf" | "image" | "zip" | "video";
}

export const files: FileItem[] = [
	{
		id: "invoice",
		name: "Invoice-2026-12.pdf",
		meta: "PDF · 248 KB",
		kind: "pdf",
	},
	{
		id: "hero",
		name: "hero-final-v3.png",
		meta: "PNG · 3.1 MB",
		kind: "image",
	},
	{
		id: "assets",
		name: "brand-assets.zip",
		meta: "ZIP · 18.4 MB",
		kind: "zip",
	},
	{ id: "demo", name: "product-demo.mp4", meta: "MP4 · 42 MB", kind: "video" },
];

const kinds = {
	pdf: { icon: FileTextIcon, tone: "bg-rose-600" },
	image: { icon: FileImageIcon, tone: "bg-violet-600" },
	zip: { icon: FileArchiveIcon, tone: "bg-amber-500" },
	video: { icon: FileVideoIcon, tone: "bg-blue-600" },
} as const;

export function FileRow({ file }: { file: FileItem }) {
	const { icon: Icon, tone } = kinds[file.kind];
	return (
		<div className="flex items-center gap-3 rounded-xl border border-border/70 bg-card py-2 pr-2 pl-2.5 shadow-xs">
			<span
				aria-hidden
				className={cn(
					"grid size-9 shrink-0 place-items-center rounded-lg text-white",
					file.kind === "zip" && "text-amber-950",
					tone,
				)}
			>
				<Icon className="size-[18px]" strokeWidth={1.75} />
			</span>
			<div className="grid min-w-0 flex-1 gap-0.5">
				<p className="truncate font-medium text-[13.5px] leading-5">
					{file.name}
				</p>
				<p className="truncate text-muted-foreground text-xs leading-4">
					{file.meta}
				</p>
			</div>
			<DustDeleteTrigger
				aria-label={`Delete ${file.name}`}
				className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid [@media(hover:hover)_and_(pointer:fine)]:hover:bg-destructive/10 [@media(hover:hover)_and_(pointer:fine)]:hover:text-destructive"
			>
				<Trash2Icon className="size-4" />
			</DustDeleteTrigger>
		</div>
	);
}

function DustDeletePreview() {
	const [items, setItems] = useState(files);

	return (
		<div className="flex w-full max-w-[20rem] flex-col gap-2.5">
			<div className="flex items-baseline justify-between px-1">
				<p className="font-medium text-sm">Downloads</p>
				<p className="text-muted-foreground text-xs tabular-nums">
					{items.length} {items.length === 1 ? "file" : "files"}
				</p>
			</div>
			<ul aria-label="Downloads" className="flex flex-col gap-1.5">
				{items.map((file) => (
					<DustDelete
						as="li"
						key={file.id}
						reverse
						announce={`Deleted ${file.name}`}
						deletedLabel={
							<>
								Deleted <span className="text-foreground">{file.name}</span>
							</>
						}
						onDeleted={() =>
							setItems((current) =>
								current.filter((item) => item.id !== file.id),
							)
						}
					>
						<FileRow file={file} />
					</DustDelete>
				))}
			</ul>
			{items.length === 0 && (
				<button
					type="button"
					onClick={() => setItems(files)}
					className="mx-auto inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 font-medium text-muted-foreground text-xs outline-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground"
				>
					<RotateCcwIcon className="size-3.5" />
					Restore files
				</button>
			)}
		</div>
	);
}

export default DustDeletePreview;
