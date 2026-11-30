"use client";

import { Button } from "@tentui.com/ui/components/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@tentui.com/ui/components/collapsible";
import {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
} from "@tentui.com/ui/components/resizable";
import { Separator } from "@tentui.com/ui/components/separator";
import {
	Sidebar,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSub,
	SidebarProvider,
} from "@tentui.com/ui/components/sidebar";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@tentui.com/ui/components/tabs";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@tentui.com/ui/components/toggle-group";
import { CheckIcon, ChevronRightIcon, CopyIcon, XIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import type React from "react";
import {
	createContext,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { PanelImperativeHandle } from "react-resizable-panels";
import { ShareButton } from "@/components/blocks/routes/share-button";
import {
	DesktopIcon,
	FolderIcon,
	FolderOpenIcon,
	FullScreenIcon,
	getIconForLanguageExtension,
	RefreshIcon,
	SmartPhoneIcon,
	TabletIcon,
	TerminalIcon,
} from "@/components/icons";
import { LLMCopyButtonWithViewOptions } from "@/components/mdx/doc-page-actions";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { trackEvent } from "@/lib/events";
import type { FileTree } from "@/lib/registry";
import { cn } from "@/lib/utils";
import {
	CopyButton,
	CopyStateIcon,
} from "@/registry/components/copy-button/copy-button";
import { getRegistryItemNamespace } from "@/utils/registry";

type View = "preview" | "code";

export type BlockViewerItem = {
	name: string;
	title?: string;
	description?: string;
	categories?: string[];
	meta?: {
		iframeHeight?: number | string;
	};
};

type BlockCodeFile = {
	path: string;
	target?: string;
	content?: string;
	highlightedContent: string;
};

type BlockCodePayload = {
	name: string;
	tree: FileTree[];
	files: BlockCodeFile[];
};

const codeCache = new Map<string, BlockCodePayload>();
const codeRequests = new Map<string, Promise<BlockCodePayload>>();

function getBlockCodeFileKey(file: Pick<BlockCodeFile, "path" | "target">) {
	return file.target ?? file.path;
}

function loadBlockCode(name: string): Promise<BlockCodePayload> {
	const cached = codeCache.get(name);
	if (cached) {
		return Promise.resolve(cached);
	}

	let request = codeRequests.get(name);
	if (!request) {
		request = fetch(`/blocks/code/${encodeURIComponent(name)}`)
			.then((response) => {
				if (!response.ok) {
					throw new Error(`Failed to load block code for ${name}`);
				}
				return response.json() as Promise<BlockCodePayload>;
			})
			.then((payload) => {
				codeCache.set(name, payload);
				return payload;
			});

		request.catch(() => {
			codeRequests.delete(name);
		});
		codeRequests.set(name, request);
	}

	return request;
}

type BlockViewerContext = {
	item: BlockViewerItem;

	view: View;
	setView: (view: View) => void;

	activeFile: string | null;
	setActiveFile: (file: string) => void;

	tree: FileTree[] | null;
	highlightedFiles: BlockCodeFile[] | null;
	codeLoading: boolean;
	codeFailed: boolean;
	retryCodeLoad: () => void;

	iframeKey: number;
	setIframeKey: React.Dispatch<React.SetStateAction<number>>;

	resizablePanelRef: React.RefObject<PanelImperativeHandle | null> | null;
};

const BlockViewerContext = createContext<BlockViewerContext | null>(null);

function useBlockViewer() {
	const context = useContext(BlockViewerContext);
	if (!context) {
		throw new Error(
			"useBlockViewer must be used within a BlockViewerProvider.",
		);
	}
	return context;
}

function BlockViewerProvider({
	item,
	children,
}: {
	item: BlockViewerItem;
	children: React.ReactNode;
}) {
	const pathname = usePathname();
	const [view, setView] = useState<View>("preview");

	const initialCode = codeCache.get(item.name) ?? null;
	const [codeData, setCodeData] = useState<BlockCodePayload | null>(
		initialCode,
	);
	const [codeLoading, setCodeLoading] = useState(false);
	const [codeFailed, setCodeFailed] = useState(false);
	const [codeAttempt, setCodeAttempt] = useState(0);

	const [activeFile, setActiveFile] = useState<string | null>(
		initialCode?.files[0] ? getBlockCodeFileKey(initialCode.files[0]) : null,
	);

	const [iframeKey, setIframeKey] = useState(0);

	const resizablePanelRef = useRef<PanelImperativeHandle>(null);
	const viewerRef = useRef<HTMLDivElement>(null);
	const hasTrackedViewRef = useRef(false);
	const previewHeight = item.meta?.iframeHeight;
	const blockName = item.name;
	const blockTitle = item.title ?? blockName;
	const blockCategories = item.categories?.join(",") ?? "uncategorized";

	useEffect(() => {
		hasTrackedViewRef.current = false;
		const viewer = viewerRef.current;
		if (!viewer) return;

		const observer = new IntersectionObserver(
			([entry]) => {
				if (
					!entry?.isIntersecting ||
					entry.intersectionRatio < 0.25 ||
					hasTrackedViewRef.current
				) {
					return;
				}

				hasTrackedViewRef.current = true;
				trackEvent({
					name: "block_view",
					properties: {
						block_name: blockName,
						block_title: blockTitle,
						block_path: `${pathname}#${blockName}`,
						block_categories: blockCategories,
					},
				});
				observer.disconnect();
			},
			{ threshold: 0.25 },
		);

		observer.observe(viewer);
		return () => observer.disconnect();
	}, [blockCategories, blockName, blockTitle, pathname]);

	useEffect(() => {
		if (view !== "code") return;

		const cached = codeCache.get(blockName);
		if (cached) {
			setCodeData(cached);
			setCodeLoading(false);
			setCodeFailed(false);
			setActiveFile((current) => {
				if (
					current &&
					cached.files.some((file) => getBlockCodeFileKey(file) === current)
				) {
					return current;
				}
				return cached.files[0] ? getBlockCodeFileKey(cached.files[0]) : null;
			});
			return;
		}

		let cancelled = false;
		void codeAttempt;
		setCodeLoading(true);
		setCodeFailed(false);

		loadBlockCode(blockName).then(
			(payload) => {
				if (cancelled) return;
				setCodeData(payload);
				setCodeLoading(false);
				setActiveFile((current) => {
					if (
						current &&
						payload.files.some((file) => getBlockCodeFileKey(file) === current)
					) {
						return current;
					}
					return payload.files[0]
						? getBlockCodeFileKey(payload.files[0])
						: null;
				});
			},
			() => {
				if (cancelled) return;
				setCodeLoading(false);
				setCodeFailed(true);
			},
		);

		return () => {
			cancelled = true;
		};
	}, [blockName, codeAttempt, view]);

	const retryCodeLoad = () => {
		setCodeAttempt((value) => value + 1);
	};

	return (
		<BlockViewerContext.Provider
			value={{
				item,
				view,
				setView,
				activeFile,
				setActiveFile,
				tree: codeData?.tree ?? null,
				highlightedFiles: codeData?.files ?? null,
				codeLoading,
				codeFailed,
				retryCodeLoad,
				iframeKey,
				setIframeKey,
				resizablePanelRef,
			}}
		>
			<div
				ref={viewerRef}
				className="flex min-w-0 flex-col items-stretch gap-2 p-2 lg:pr-0"
				style={
					{
						"--height":
							typeof previewHeight === "number"
								? `${previewHeight}px`
								: typeof previewHeight === "string"
									? previewHeight
									: "768px",
					} as React.CSSProperties
				}
			>
				<Tabs
					value={view}
					onValueChange={(value) => {
						setView(value as View);
						trackEvent({
							name: "block_viewer_tab_change",
							properties: { block: item.name, tab: value },
						});
					}}
				>
					{children}
				</Tabs>
			</div>
		</BlockViewerContext.Provider>
	);
}

type BlockViewerProps = {
	item: BlockViewerItem;
};

export function BlockViewer({ item }: BlockViewerProps) {
	return (
		<BlockViewerProvider item={item}>
			<BlockViewerToolbar />
			<BlockViewerView />
			<BlockViewerCode />
		</BlockViewerProvider>
	);
}

function BlockViewerToolbar() {
	const pathname = usePathname();
	const { setView, item, resizablePanelRef, setIframeKey } = useBlockViewer();

	const { state, copy } = useCopyToClipboard();

	const heading =
		item.description?.replace(/\.$/, "") || item.title || item.name;
	const shareTitle = item.title ?? item.name;
	const sharePath = item.categories?.[0]
		? `/blocks/${item.categories[0]}#${item.name}`
		: `${pathname}#${item.name}`;

	const handleCopyInstall = () => {
		const code = `npx shadcn@latest add ${getRegistryItemNamespace(item.name)}`;
		copy(code);
		trackEvent({
			name: "copy_npm_command",
			properties: { code },
		});
	};

	return (
		<div className="flex w-full flex-col gap-2 lg:flex-row lg:items-center lg:pr-2">
			<div className="flex items-center gap-2 px-1 lg:contents">
				<h2
					id={item.name}
					className="min-w-0 scroll-mt-14 font-medium text-sm lg:order-2"
				>
					<a
						href={`#${item.name}`}
						className="link line-clamp-2 text-balance lg:line-clamp-1"
					>
						{heading}
					</a>
				</h2>
			</div>

			<div className="flex flex-wrap items-center gap-2 lg:contents">
				<TabsList variant="line" className="lg:order-1">
					<TabsTrigger className="px-3" value="preview">
						Preview
					</TabsTrigger>
					<TabsTrigger className="px-3" value="code">
						Code
					</TabsTrigger>
				</TabsList>

				<Separator
					orientation="vertical"
					className="mx-1 hidden data-vertical:h-4 data-vertical:self-center lg:order-1 lg:block"
				/>

				<div className="ml-auto flex flex-wrap items-center gap-2 lg:order-3 lg:flex-nowrap">
					<div className="flex h-8 items-center gap-0.75 rounded-lg border p-0.75">
						<ToggleGroup
							className="gap-0.75 *:data-[slot=toggle-group-item]:h-6 *:data-[slot=toggle-group-item]:min-w-6 *:data-[slot=toggle-group-item]:rounded-sm! *:data-[slot=toggle-group-item]:px-0 max-lg:hidden"
							defaultValue={["100%"]}
							onValueChange={([value]) => {
								setView("preview");
								resizablePanelRef?.current?.resize(value || "100%");
								trackEvent({
									name: "block_viewer_resize",
									properties: { block: item.name, size: value || "100%" },
								});
							}}
						>
							<ToggleGroupItem aria-label="Mobile" value="30%">
								<SmartPhoneIcon />
							</ToggleGroupItem>

							<ToggleGroupItem aria-label="Tablet" value="60%">
								<TabletIcon />
							</ToggleGroupItem>

							<ToggleGroupItem aria-label="Desktop" value="100%">
								<DesktopIcon />
							</ToggleGroupItem>
						</ToggleGroup>

						<Separator
							orientation="vertical"
							className="data-vertical:h-4 data-vertical:self-center max-lg:hidden"
						/>

						<Button
							className="border-none dark:hover:bg-muted"
							variant="ghost"
							size="icon-xs"
							nativeButton={false}
							render={
								<a
									href={`/preview/${item.name}`}
									target="_blank"
									rel="noopener"
									aria-label="Open in New Tab"
									onClick={() =>
										trackEvent({
											name: "block_viewer_open_preview",
											properties: { block: item.name },
										})
									}
								>
									<FullScreenIcon className="size-4" />
								</a>
							}
						/>

						<Separator
							orientation="vertical"
							className="data-vertical:h-4 data-vertical:self-center max-lg:hidden"
						/>

						<Button
							className="border-none max-lg:hidden dark:hover:bg-muted"
							variant="ghost"
							size="icon-xs"
							aria-label="Refresh Preview"
							onClick={() => {
								setView("preview");
								setIframeKey((v) => v + 1);
								trackEvent({
									name: "block_viewer_refresh_preview",
									properties: { block: item.name },
								});
							}}
						>
							<RefreshIcon className="size-4" />
						</Button>
					</div>

					<Separator
						orientation="vertical"
						className="mx-1 data-vertical:h-4 data-vertical:self-center max-lg:hidden"
					/>

					<Button
						className="w-fit gap-1.5 px-2 font-mono font-normal text-[0.8125rem] shadow-none active:scale-none [&_svg]:text-muted-foreground"
						variant="outline"
						size="sm"
						aria-label={`Copy install command for ${shareTitle}`}
						onClick={handleCopyInstall}
					>
						<CopyStateIcon
							state={state}
							idleIcon={<TerminalIcon />}
							doneIcon={<CheckIcon />}
						/>
						<span>
							<span className="hidden text-muted-foreground xl:inline">
								npx shadcn add{" "}
							</span>
							{getRegistryItemNamespace(item.name)}
						</span>
					</Button>

					<ShareButton title={shareTitle} path={sharePath} />

					<div className="max-lg:hidden">
						<LLMCopyButtonWithViewOptions
							markdownUrl={`/blocks/${item.name}.mdx`}
						/>
					</div>
				</div>
			</div>
		</div>
	);
}

function BlockViewerView() {
	const { resizablePanelRef } = useBlockViewer();

	return (
		<TabsContent
			className="flex h-(--height) flex-none"
			value="preview"
			keepMounted
		>
			<div className="relative w-full">
				<div className="pointer-events-none absolute inset-0 right-2 rounded-xl bg-[radial-gradient(var(--pattern-foreground)_1px,transparent_0)] bg-black/0.75 bg-center bg-size-[10px_10px] [--pattern-foreground:var(--color-zinc-950)]/5 max-lg:hidden dark:bg-white/0.75 dark:[--pattern-foreground:var(--color-white)]/5" />

				<ResizablePanelGroup orientation="horizontal">
					<ResizablePanel
						panelRef={resizablePanelRef}
						className="relative overflow-hidden rounded-xl after:pointer-events-none after:absolute after:inset-0 after:inset-ring-1 after:inset-ring-foreground/10 after:rounded-xl"
						minSize="30%"
						defaultSize="100%"
					>
						<BlockViewerIframe />
					</ResizablePanel>

					<ResizableHandle
						className={cn(
							"relative w-2 -translate-x-4 bg-transparent p-0 focus-visible:ring-0 focus-visible:ring-offset-0 max-lg:hidden",
							"after:absolute after:top-1/2 after:left-0.5 after:h-12 after:w-1.5 after:translate-x-0 after:-translate-y-1/2 after:rounded-full after:bg-foreground/10 after:transition-all",
							"data-[separator=active]:after:scale-y-125 data-[separator=active]:after:bg-foreground/30 data-[separator=hover]:after:bg-foreground/20",
						)}
						disableDoubleClick
					/>

					<ResizablePanel
						className="max-lg:hidden"
						minSize="0%"
						defaultSize="0%"
					/>
				</ResizablePanelGroup>
			</div>
		</TabsContent>
	);
}

function BlockViewerIframe({ className }: { className?: string }) {
	const { iframeKey, item } = useBlockViewer();

	return (
		<iframe
			key={iframeKey}
			className={cn("no-scrollbar w-full bg-background", className)}
			src={`/preview/${item.name}`}
			title={`${item.title ?? item.name} preview`}
			loading="lazy"
			height={item.meta?.iframeHeight ?? 768}
		/>
	);
}

function BlockViewerCode() {
	const {
		highlightedFiles,
		activeFile,
		setActiveFile,
		codeLoading,
		codeFailed,
		retryCodeLoad,
	} = useBlockViewer();

	const file = useMemo(() => {
		if (!highlightedFiles?.length) return null;
		return (
			highlightedFiles.find(
				(candidate) => getBlockCodeFileKey(candidate) === activeFile,
			) ?? highlightedFiles[0]
		);
	}, [highlightedFiles, activeFile]);

	const language = file ? (file.path.split(".").pop() ?? "tsx") : "tsx";
	const displayFileName = file ? getBlockCodeFileKey(file) : "";

	return (
		<TabsContent
			className="flex h-[min(var(--height),32rem)] flex-none flex-col gap-2 overflow-hidden text-code-foreground lg:mr-2 lg:h-(--height) lg:max-h-(--height) lg:flex-row"
			value="code"
		>
			{file ? (
				<>
					<div className="w-72 max-lg:hidden">
						<BlockViewerFileTree />
					</div>

					{highlightedFiles && highlightedFiles.length > 1 ? (
						<div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto pb-0.5 lg:hidden">
							{highlightedFiles.map((candidate) => {
								const key = getBlockCodeFileKey(candidate);
								const isActive = key === displayFileName;
								const ext = candidate.path.split(".").pop() ?? "tsx";
								return (
									<button
										key={key}
										type="button"
										onClick={() => setActiveFile(key)}
										className={cn(
											"inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs transition-colors",
											isActive
												? "border-border bg-muted text-foreground"
												: "border-transparent bg-background text-muted-foreground hover:bg-muted/50 hover:text-foreground",
										)}
									>
										{getIconForLanguageExtension(ext)}
										<span>{candidate.path.split("/").pop() ?? key}</span>
									</button>
								);
							})}
						</div>
					) : null}

					<figure
						className="my-0 flex min-w-0 flex-1 flex-col overflow-hidden"
						data-rehype-pretty-code-figure=""
					>
						<figcaption
							data-rehype-pretty-code-title
							data-language={language}
							className="h-10 shrink-0"
						>
							{getIconForLanguageExtension(language)}
							<span className="truncate">{displayFileName}</span>
							<BlockCopyCodeButton file={file} />
						</figcaption>

						<div
							key={file.path}
							className="[&_pre]:no-scrollbar [&_pre]:scroll-fade h-full overflow-hidden rounded-[9px] border bg-code [&_pre]:h-full [&_pre]:overflow-y-auto"
							dangerouslySetInnerHTML={{
								__html: file.highlightedContent,
							}}
						/>
					</figure>
				</>
			) : (
				<div
					role="status"
					className="flex h-full w-full items-center justify-center rounded-xl border bg-code text-muted-foreground text-sm"
				>
					{codeFailed ? (
						<button
							type="button"
							className="underline underline-offset-4"
							onClick={retryCodeLoad}
						>
							Couldn&apos;t load the source. Try again
						</button>
					) : codeLoading ? (
						"Loading source…"
					) : (
						"No source files available."
					)}
				</div>
			)}
		</TabsContent>
	);
}

function BlockViewerFileTree() {
	const { tree } = useBlockViewer();

	if (!tree) {
		return null;
	}

	return (
		<SidebarProvider className="flex min-h-full flex-col [--sidebar:var(--surface)] dark:[--sidebar-accent:var(--muted)]/50">
			<Sidebar
				collapsible="none"
				className="inset-ring-1 inset-ring-border/64 w-full flex-1 rounded-xl p-1 pt-0"
			>
				<SidebarGroupLabel className="h-10 rounded-none px-4 text-sm">
					Files
				</SidebarGroupLabel>

				<SidebarGroup className="flex-1 rounded-[9px] border bg-background px-0">
					<SidebarGroupContent>
						<SidebarMenu className="translate-x-0 gap-px">
							{tree.map((file, index) => (
								<Tree
									key={file.path ?? file.name ?? index}
									item={file}
									index={1}
								/>
							))}
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>
			</Sidebar>
		</SidebarProvider>
	);
}

function Tree({ item, index }: { item: FileTree; index: number }) {
	const { activeFile, setActiveFile } = useBlockViewer();

	if (!item.children) {
		const language = item.name.split(".").pop() ?? "tsx";
		return (
			<SidebarMenuItem>
				<SidebarMenuButton
					data-index={index}
					className="whitespace-nowrap rounded-none pl-(--index) data-active:font-normal [&_svg]:text-muted-foreground"
					style={
						{
							"--index": `${index * (index === 2 ? 1.2 : 1.3)}rem`,
						} as React.CSSProperties
					}
					isActive={item.path === activeFile}
					onClick={() => item.path && setActiveFile(item.path)}
				>
					<ChevronRightIcon className="invisible" />
					{getIconForLanguageExtension(language)}
					{item.name}
				</SidebarMenuButton>
			</SidebarMenuItem>
		);
	}

	return (
		<SidebarMenuItem>
			<Collapsible
				className="group/collapsible flex flex-col gap-px data-open:[&>button>svg:first-child]:rotate-90"
				defaultOpen
			>
				<CollapsibleTrigger
					render={
						<SidebarMenuButton
							className={cn(
								"whitespace-nowrap rounded-none pl-(--index) [&_svg]:text-muted-foreground",
								"aria-[expanded=false]:*:data-[slot=folder]:block aria-expanded:*:data-[slot=folder-open]:block",
							)}
							style={
								{
									"--index": `${index * (index === 1 ? 1 : 1.2)}rem`,
								} as React.CSSProperties
							}
						/>
					}
				>
					<ChevronRightIcon className="transition-transform" />
					<FolderIcon data-slot="folder" className="hidden" />
					<FolderOpenIcon data-slot="folder-open" className="hidden" />
					{item.name}
				</CollapsibleTrigger>

				<CollapsibleContent>
					<SidebarMenuSub className="m-0 w-full translate-x-0 gap-px border-none p-0">
						{item.children.map((subItem, key) => (
							<Tree
								key={subItem.path ?? subItem.name ?? key}
								item={subItem}
								index={index + 1}
							/>
						))}
					</SidebarMenuSub>
				</CollapsibleContent>
			</Collapsible>
		</SidebarMenuItem>
	);
}

function BlockCopyCodeButton({ file }: { file: BlockCodeFile }) {
	const { item } = useBlockViewer();

	const content = file.content;

	if (!content) {
		return null;
	}

	return (
		<CopyButton
			className="absolute top-1.5 right-1.5 size-7 rounded-md border-none text-muted-foreground [&_svg:not([class*='size-'])]:size-4 [&_svg]:text-inherit"
			variant="ghost"
			size="icon-xs"
			text={content}
			idleIcon={<CopyIcon />}
			doneIcon={<CheckIcon />}
			errorIcon={<XIcon />}
			onCopySuccess={() => {
				trackEvent({
					name: "copy_block_code",
					properties: {
						name: item.name,
						file: file.path,
					},
				});
			}}
		/>
	);
}
