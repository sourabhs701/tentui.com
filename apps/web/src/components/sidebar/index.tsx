"use client";

import { useAtom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import * as React from "react";
import type { RegistryItem } from "shadcn/schema";
import { IntentLink as Link } from "@/components/intent-link";
import { TentUiMark } from "@/components/tentui-mark";
import { Button } from "@/components/ui/button";
import {
	Sheet,
	SheetClose,
	SheetContent,
	SheetTitle,
	SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import {
	ComponentSidebar,
	ComponentSidebarContent,
	type ComponentSidebarContentProps,
	ComponentSidebarIcon,
	type ComponentSidebarItem,
	type ComponentSidebarLinkProps,
} from "@/registry/components/component-sidebar";
import {
	createSidebarPreviewHandle,
	SidebarPreviewCard,
	SidebarPreviewTrigger,
	useCanHover,
} from "./sidebar-preview-card";

const DEFAULT_SIDEBAR_OPEN = true;

// Desktop only. The mobile drawer keeps its own state, so a sidebar left open
// on desktop never comes back as an overlay on a phone.
const sidebarOpenAtom = atomWithStorage(
	"tentui:sidebar-open:v1",
	DEFAULT_SIDEBAR_OPEN,
);

// Tailwind's `lg` breakpoint, where the docked sidebar takes over.
const DESKTOP_QUERY = "(min-width: 64rem)";

export function Sidebar({ children }: { children: React.ReactNode }) {
	return (
		<>
			<DesktopSidebar>{children}</DesktopSidebar>
			<MobileSidebar>{children}</MobileSidebar>
		</>
	);
}

function DesktopSidebar({ children }: { children: React.ReactNode }) {
	const [isOpen, setIsOpen] = useAtom(sidebarOpenAtom);

	return (
		<ComponentSidebar
			className="[--component-sidebar-height:calc(100svh-var(--component-sidebar-top)-var(--fade-bottom-height))] [--component-sidebar-top:calc(var(--header-height)+(--spacing(2)))] *:data-sidebar-open:size-8 max-lg:hidden"
			onOpenChange={setIsOpen}
			open={isOpen}
		>
			{children}
		</ComponentSidebar>
	);
}

function MobileSidebar({ children }: { children: React.ReactNode }) {
	const pathname = usePathname();
	const [open, setOpen] = React.useState(false);
	const [lastPathname, setLastPathname] = React.useState(pathname);
	const triggerRef = React.useRef<HTMLButtonElement>(null);
	// Where the open trigger sat when the drawer opened, so the close button can
	// land on the exact same spot and a second tap closes it without moving.
	const [anchor, setAnchor] = React.useState({ top: 64, left: 8 });

	const onOpenChange = (next: boolean) => {
		const rect = triggerRef.current?.getBoundingClientRect();
		if (next && rect) setAnchor({ top: rect.top, left: rect.left });
		setOpen(next);
	};

	// Close the drawer whenever the route changes.
	if (pathname !== lastPathname) {
		setLastPathname(pathname);
		setOpen(false);
	}

	// Close it if the viewport grows into the docked layout.
	React.useEffect(() => {
		if (!open) return;
		const query = window.matchMedia(DESKTOP_QUERY);
		const onChange = () => {
			if (query.matches) setOpen(false);
		};
		onChange();
		query.addEventListener("change", onChange);
		return () => query.removeEventListener("change", onChange);
	}, [open]);

	return (
		<Sheet onOpenChange={onOpenChange} open={open}>
			{/* Starts in the gap the pages leave at the top-left on mobile, then
			    sticks under the header (via the sticky left column) while scrolling. */}
			<SheetTrigger
				render={
					<Button
						aria-label="Open sidebar"
						className="absolute top-0 left-0 z-10 bg-background hover:bg-muted lg:hidden dark:bg-background dark:hover:bg-muted"
						ref={triggerRef}
						size="icon-sm"
						variant="outline"
					/>
				}
			>
				<ComponentSidebarIcon aria-hidden="true" open={false} />
			</SheetTrigger>

			<SheetContent
				className="gap-0 bg-background p-0 pb-[env(safe-area-inset-bottom)] data-[side=left]:w-[min(20rem,85vw)] lg:hidden"
				data-slot="mobile-sidebar-drawer"
				showCloseButton={false}
				side="left"
			>
				{/* Mirrors the site header: the logo sits where the header's logo
				    does, and the close button lands exactly on the open trigger. */}
				<div
					className="relative flex shrink-0 items-end after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-border"
					style={{ height: Math.max(anchor.top - 8, 0) }}
				>
					<div className="flex h-(--header-height) items-center pl-4">
						<Link
							aria-label="TentUI home"
							className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
							href="/"
						>
							<TentUiMark className="h-5 w-auto shrink-0 text-primary" />
							<span
								className="font-semibold text-[15px] tracking-tight"
								translate="no"
							>
								TentUI
							</span>
						</Link>
					</div>
				</div>
				<div
					className="flex shrink-0 items-center gap-3 py-2"
					style={{ paddingLeft: anchor.left }}
				>
					<SheetClose
						render={
							<Button
								aria-label="Close sidebar"
								className="bg-background hover:bg-muted dark:bg-background dark:hover:bg-muted"
								size="icon-sm"
								variant="outline"
							/>
						}
					>
						<ComponentSidebarIcon aria-hidden="true" open />
					</SheetClose>
					<SheetTitle className="font-medium text-foreground text-sm">
						Browse
					</SheetTitle>
				</div>

				{/* Links close the drawer themselves too, so tapping the current page
				    or an external link also dismisses it. */}
				<div
					className="no-scrollbar min-h-0 grow overflow-y-auto overflow-x-clip overscroll-contain pl-[env(safe-area-inset-left)]"
					onClick={(event) => {
						if ((event.target as Element).closest("a")) setOpen(false);
					}}
				>
					{children}
				</div>
			</SheetContent>
		</Sheet>
	);
}

type SidebarContentProps = Omit<
	ComponentSidebarContentProps,
	"activeHref" | "onItemCrossCenter" | "renderLink"
> & {
	/** Registry items keyed by sidebar href; those links get a hover preview. */
	previews?: Readonly<Record<string, RegistryItem>>;
};

/**
 * Site-level override of the component's group labels: sentence case at the
 * UI size instead of spaced capitals (docs/design/DESIGN.md, Type). The
 * published component keeps its own default.
 */
const GROUP_LABEL =
	"[&>section>div:first-child]:font-medium [&>section>div:first-child]:text-[13px] [&>section>div:first-child]:text-foreground [&>section>div:first-child]:normal-case [&>section>div:first-child]:tracking-normal";

export function SidebarContent({ previews, ...props }: SidebarContentProps) {
	const pathname = usePathname();
	const canHover = useCanHover();
	const [handle] = React.useState(createSidebarPreviewHandle);
	const showPreviews = canHover && previews !== undefined;

	const renderLink = React.useCallback(
		(linkProps: ComponentSidebarLinkProps, item: ComponentSidebarItem) => {
			const component = showPreviews ? previews[item.href] : undefined;
			if (!component) return renderNextLink(linkProps);
			return (
				<SidebarPreviewTrigger
					component={component}
					handle={handle}
					link={renderNextLink(linkProps)}
				/>
			);
		},
		[handle, previews, showPreviews],
	);

	return (
		<>
			<ComponentSidebarContent
				{...props}
				className={cn(GROUP_LABEL, props.className)}
				activeHref={pathname}
				renderLink={renderLink}
			/>
			{showPreviews ? <SidebarPreviewCard handle={handle} /> : null}
		</>
	);
}

function renderNextLink({ href, ...props }: ComponentSidebarLinkProps) {
	return <Link href={href as Route} {...props} />;
}
