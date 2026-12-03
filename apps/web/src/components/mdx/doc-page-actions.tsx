// Thanks @fumadocs

"use client";

import { Button } from "@tentui.com/ui/components/button";
import {
	ButtonGroup,
	ButtonGroupSeparator,
} from "@tentui.com/ui/components/button-group";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@tentui.com/ui/components/dropdown-menu";
import { CheckIcon, ChevronDownIcon, CopyIcon, XIcon } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
	ClaudeIcon,
	CursorIcon,
	GitHubIcon,
	MarkdownIcon,
	OpenAIIcon,
} from "@/components/icons";
import { SITE_INFO, SOURCE_CODE_GITHUB_URL } from "@/config/site";
import type { CopyState } from "@/hooks/use-copy-to-clipboard";
import { trackEvent } from "@/lib/events";
import { TOOLBAR_GROUP_HIT_AREA, TOOLBAR_PRESS } from "@/lib/toolbar-button";
import { cn } from "@/lib/utils";
import { CopyStateIcon } from "@/registry/components/copy-button/copy-button";

const cache = new Map<string, string>();

export function LLMCopyButton({ markdownUrl }: { markdownUrl: string }) {
	const [state, setState] = useState<CopyState>("idle");
	const [isCopying, setIsCopying] = useState(false);
	const operationRef = useRef(false);

	const handleCopy = async () => {
		if (operationRef.current) return;

		operationRef.current = true;

		const loadingTimer = setTimeout(() => {
			setIsCopying(true);
		}, 150);

		try {
			const cached = cache.get(markdownUrl);
			if (cached) {
				await navigator.clipboard.writeText(cached);
			} else {
				await navigator.clipboard.write([
					new ClipboardItem({
						"text/plain": fetch(markdownUrl)
							.then((response) => {
								if (!response.ok) {
									throw new Error(
										`Markdown request failed: ${response.status}`,
									);
								}
								return response.text();
							})
							.then((content) => {
								cache.set(markdownUrl, content);
								return content;
							}),
					}),
				]);
			}
			toast.success("Page copied to clipboard");
			setState("done");
			trackEvent({
				name: "llm_action",
				properties: {
					action: "copy_markdown",
					markdown_url: markdownUrl,
				},
			});
		} catch {
			toast.error("Could not copy page");
			setState("error");
		} finally {
			clearTimeout(loadingTimer);
			setIsCopying(false);
			await new Promise((resolve) => setTimeout(resolve, 1500));
			operationRef.current = false;
			setState("idle");
		}
	};

	return (
		<Button
			className={cn(
				"gap-1.5 px-2.5 text-[0.8125rem] max-[28rem]:w-8 max-[28rem]:px-0",
				TOOLBAR_PRESS,
				TOOLBAR_GROUP_HIT_AREA,
			)}
			variant="secondary"
			size="sm"
			aria-label="Copy page"
			aria-busy={isCopying}
			disabled={isCopying}
			onClick={handleCopy}
		>
			<CopyStateIcon
				state={state}
				idleIcon={<CopyIcon />}
				doneIcon={<CheckIcon />}
				errorIcon={<XIcon />}
			/>
			<span className="max-[28rem]:hidden">Copy page</span>
		</Button>
	);
}

function getPrompt(url: string, isComponent?: boolean) {
	if (isComponent) {
		return `I'm looking at this component documentation: ${url}
I want to use it in a React (TypeScript) project.
Help me understand how to use it step-by-step, including explaining key concepts, showing practical examples with TypeScript code, and pointing out common pitfalls.
Be ready to answer follow-up questions and help debug issues based on the documentation.`;
	}

	return `Read ${url}, I want to ask questions about it.`;
}

export function ViewOptions({
	markdownUrl,
	isComponent = false,
}: {
	markdownUrl: string;
	isComponent?: boolean;
}) {
	const items = useMemo(() => {
		const fullMarkdownUrl = new URL(markdownUrl, SITE_INFO.url).toString();

		const q = getPrompt(fullMarkdownUrl, isComponent);

		const _items = [
			{
				title: "View as Markdown",
				href: fullMarkdownUrl,
				icon: MarkdownIcon,
				onClick: () =>
					trackEvent({
						name: "llm_action",
						properties: {
							action: "view_markdown",
							markdown_url: markdownUrl,
						},
					}),
			},
			{
				title: "Open in GitHub",
				href: `${SOURCE_CODE_GITHUB_URL}/blob/main/apps/web/src/content/${markdownUrl.replace(/^\//, "")}`,
				icon: GitHubIcon,
				onClick: () =>
					trackEvent({
						name: "github_click",
						properties: {
							location: "doc_page_actions",
							markdown_url: markdownUrl,
						},
					}),
			},
			{
				title: "Open in ChatGPT",
				href: `https://chatgpt.com/?${new URLSearchParams({
					hints: "search",
					q,
				})}`,
				icon: OpenAIIcon,
				onClick: () =>
					trackEvent({
						name: "llm_action",
						properties: {
							action: "open_chatgpt",
							markdown_url: markdownUrl,
						},
					}),
			},
			{
				title: "Open in Claude",
				href: `https://claude.ai/new?${new URLSearchParams({
					q,
				})}`,
				icon: ClaudeIcon,
				onClick: () =>
					trackEvent({
						name: "llm_action",
						properties: {
							action: "open_claude",
							markdown_url: markdownUrl,
						},
					}),
			},
			{
				title: "Open in Cursor",
				href: `https://cursor.com/link/prompt?${new URLSearchParams({
					text: q,
				})}`,
				icon: CursorIcon,
				onClick: () =>
					trackEvent({
						name: "llm_action",
						properties: {
							action: "open_cursor",
							markdown_url: markdownUrl,
						},
					}),
			},
		];

		return _items;
	}, [markdownUrl, isComponent]);

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						className={cn(TOOLBAR_PRESS, TOOLBAR_GROUP_HIT_AREA)}
						variant="secondary"
						size="icon-sm"
						aria-label="View Options"
					>
						<ChevronDownIcon className="mt-0.5" />
					</Button>
				}
			/>

			<DropdownMenuContent
				className="w-fit"
				align="start"
				alignOffset={-6}
				// collisionPadding={16}
				finalFocus={false}
			>
				{items.map(({ title, href, icon: Icon, onClick }) => (
					<DropdownMenuItem
						key={href}
						render={
							<a href={href} rel="noopener" target="_blank" onClick={onClick}>
								<Icon />
								{title}
							</a>
						}
					/>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

export function LLMCopyButtonWithViewOptions({
	markdownUrl,
	isComponent = false,
}: {
	markdownUrl: string;
	isComponent?: boolean;
}) {
	return (
		<ButtonGroup>
			<LLMCopyButton markdownUrl={markdownUrl} />
			<ButtonGroupSeparator className="border-secondary border-y-4 data-vertical:my-0 dark:bg-white/20" />
			<ViewOptions markdownUrl={markdownUrl} isComponent={isComponent} />
		</ButtonGroup>
	);
}
