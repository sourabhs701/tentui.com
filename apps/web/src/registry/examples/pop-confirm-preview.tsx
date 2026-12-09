"use client";

import { Trash2Icon } from "lucide-react";

import { PopConfirm } from "@/registry/components/pop-confirm/pop-confirm";

function wait(ms: number) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function PopConfirmPreview() {
	return (
		<div className="flex w-full max-w-sm items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card p-4 text-card-foreground shadow-xs">
			<div className="flex min-w-0 items-center gap-3">
				<span
					aria-hidden="true"
					className="size-9 shrink-0 rounded-xl bg-gradient-to-br from-sky-300 to-indigo-400 dark:from-sky-400 dark:to-indigo-500"
				/>
				<div className="min-w-0">
					<p className="truncate font-medium text-sm">tentui-web</p>
					<p className="truncate text-muted-foreground text-xs">
						Production · 14 deployments
					</p>
				</div>
			</div>
			<PopConfirm
				title="Delete project?"
				description="tentui-web and all of its deployments will be removed. This cannot be undone."
				confirmLabel="Delete"
				confirmVariant="destructive"
				onConfirm={() => wait(900)}
			>
				<button
					type="button"
					className="inline-flex h-8 shrink-0 cursor-pointer select-none items-center gap-1.5 rounded-lg border border-destructive/25 bg-destructive/5 px-3 font-medium text-[13px] text-destructive outline-none transition-[background-color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-destructive/10 focus-visible:ring-3 focus-visible:ring-destructive/30 active:scale-[0.97] data-popup-open:bg-destructive/10 dark:border-destructive/35 dark:bg-destructive/10 dark:hover:bg-destructive/15"
				>
					<Trash2Icon aria-hidden="true" className="size-3.5" />
					Delete
				</button>
			</PopConfirm>
		</div>
	);
}

export default PopConfirmPreview;
