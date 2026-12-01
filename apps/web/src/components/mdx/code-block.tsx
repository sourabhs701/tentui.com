import { MiddleTruncation } from "@/components/middle-truncation";
import { TrackedCopyButton } from "@/components/tracked-copy-button";
import { cn } from "@/lib/utils";
import type { NpmCommands } from "@/types/unist";
import { getIconForLanguageExtension } from "../icons";
import { CodeBlockCommand } from "./code-block-command";

// Inline `code` and the `code` inside highlighted blocks share this class.
export const mdxCodeClassName =
	"rounded bg-transparent px-1.5 py-0.5 font-mono text-[0.85em] text-foreground";

export const mdxCodeBlockComponents = {
	figure({ className, ...props }: React.ComponentProps<"figure">) {
		const hasPrettyCode = "data-rehype-pretty-code-figure" in props;

		return (
			<figure
				className={cn(hasPrettyCode && "not-prose", className)}
				{...props}
			/>
		);
	},
	figcaption: ({ children, ...props }: React.ComponentProps<"figcaption">) => {
		const iconExtension =
			"data-language" in props && typeof props["data-language"] === "string"
				? getIconForLanguageExtension(props["data-language"])
				: null;

		const hasCodeTitle =
			"data-rehype-pretty-code-title" in props && typeof children === "string";

		return (
			<figcaption {...props}>
				{iconExtension}
				{hasCodeTitle ? (
					<MiddleTruncation className="min-w-0 flex-1" ellipsis="…">
						{children}
					</MiddleTruncation>
				) : (
					children
				)}
			</figcaption>
		);
	},
	pre({
		__withMeta__,
		__rawString__,

		__pnpm__,
		__yarn__,
		__npm__,
		__bun__,

		className,
		...props
	}: React.ComponentProps<"pre"> & {
		__withMeta__?: boolean;
		__rawString__?: string;
	} & NpmCommands) {
		const isNpmCommand = __pnpm__ && __yarn__ && __npm__ && __bun__;

		if (isNpmCommand) {
			return (
				<CodeBlockCommand
					__pnpm__={__pnpm__}
					__yarn__={__yarn__}
					__npm__={__npm__}
					__bun__={__bun__}
				/>
			);
		}

		const language =
			"data-language" in props && typeof props["data-language"] === "string"
				? props["data-language"]
				: undefined;

		return (
			<div className="group/pre rounded-[9px] border bg-code">
				<pre
					className={cn(
						__rawString__ && !__withMeta__ && "[--code-padding-right:6rem]",
						className,
					)}
					{...props}
				/>

				{__rawString__ && (
					<>
						<TrackedCopyButton
							data-slot="copy-button"
							className={cn(
								"absolute top-2 right-2 z-10 size-7 rounded-[5px] border-none text-muted-foreground [&_svg:not([class*='size-'])]:size-4",
								__withMeta__ && "top-1.5 right-1.5 rounded-md",
								!__withMeta__ && "opacity-0 group-hover/pre:opacity-100",
							)}
							variant="ghost"
							size="icon-xs"
							text={__rawString__}
							eventName="copy_code_block"
							eventProperties={{
								location: "mdx",
								...(language ? { language } : undefined),
							}}
						/>

						{!__withMeta__ && (
							<div
								aria-hidden
								data-fade-overlay
								className="top-1.25 right-1.25 opacity-0 transition-opacity group-hover/pre:opacity-100"
								style={
									{
										"--fade-color": "var(--code)",
									} as React.CSSProperties
								}
							/>
						)}
					</>
				)}
			</div>
		);
	},
};
