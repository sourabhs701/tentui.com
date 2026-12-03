"use client";

import { PreviewCard } from "@base-ui/react/preview-card";
import * as React from "react";
import type { RegistryItem } from "shadcn/schema";
import { ComponentPreviewMedia } from "@/components/component-preview-media";

export type SidebarPreviewHandle = PreviewCard.Handle<RegistryItem>;

export function createSidebarPreviewHandle(): SidebarPreviewHandle {
	return PreviewCard.createHandle<RegistryItem>();
}

// Only devices with a real hover get the popup: on touch a tap navigates, so
// a card that flashes on the way out would only cost a video download.
const HOVER_QUERY = "(hover: hover) and (pointer: fine)";

export function useCanHover() {
	return React.useSyncExternalStore(
		(onChange) => {
			const query = window.matchMedia(HOVER_QUERY);
			query.addEventListener("change", onChange);
			return () => query.removeEventListener("change", onChange);
		},
		() => window.matchMedia(HOVER_QUERY).matches,
		() => false,
	);
}

/**
 * One popup shared by every sidebar component link. Each link is a detached
 * trigger carrying its registry item as payload, so moving down the list
 * swaps the preview in place instead of closing and reopening a card.
 */
export function SidebarPreviewCard({
	handle,
}: {
	handle: SidebarPreviewHandle;
}) {
	return (
		<PreviewCard.Root handle={handle}>
			{({ payload }) =>
				payload ? <SidebarPreviewPopup component={payload} /> : null
			}
		</PreviewCard.Root>
	);
}

// Gap between the sidebar panel's edge and the card. Matches the `gap-2`
// between the sidebar and the page content in the docs layout.
const SIDEBAR_GAP_PX = 8;

/**
 * Anchors the card to the sidebar panel's right edge, level with the hovered
 * link, so the gap stays the same whatever the length of the link's label.
 */
function createSidebarEdgeAnchor(name: string) {
	const getTrigger = () =>
		document.querySelector<HTMLElement>(
			`[data-slot="sidebar-preview-trigger"][data-component="${name}"][data-popup-open]`,
		) ??
		document.querySelector<HTMLElement>(
			`[data-slot="sidebar-preview-trigger"][data-component="${name}"]`,
		);

	return {
		get contextElement() {
			return getTrigger() ?? undefined;
		},
		getBoundingClientRect() {
			const trigger = getTrigger();
			if (!trigger) return new DOMRect();
			const link = trigger.getBoundingClientRect();
			const panel = trigger
				.closest('[data-slot="component-sidebar-panel"]')
				?.getBoundingClientRect();
			const x = panel ? panel.right : link.right;
			return new DOMRect(x, link.top, 0, link.height);
		},
	};
}

// Sized like a card in the /components grid: a third of the content column
// (`lg:grid-cols-3 gap-2`) and the card's 260px preview height.
const GRID_COLUMNS = 3;
const GRID_GAP_PX = 8;
const CARD_MEDIA_HEIGHT_PX = 260;
const FALLBACK_CARD_WIDTH_PX = 288;

function getGridCardWidth() {
	const content = document.querySelector('[data-slot="docs-content"]');
	if (!content) return FALLBACK_CARD_WIDTH_PX;
	const width = content.getBoundingClientRect().width;
	return (width - GRID_GAP_PX * (GRID_COLUMNS - 1)) / GRID_COLUMNS;
}

function useGridCardWidth() {
	const [width, setWidth] = React.useState(getGridCardWidth);

	React.useEffect(() => {
		const update = () => setWidth(getGridCardWidth());
		window.addEventListener("resize", update);
		return () => window.removeEventListener("resize", update);
	}, []);

	return width;
}

function SidebarPreviewPopup({ component }: { component: RegistryItem }) {
	const anchor = React.useMemo(
		() => createSidebarEdgeAnchor(component.name),
		[component.name],
	);
	const cardWidth = useGridCardWidth();

	return (
		<PreviewCard.Portal>
			<PreviewCard.Positioner
				align="center"
				anchor={anchor}
				className="pointer-events-none isolate z-50 transition-[top,left] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-instant:transition-none motion-reduce:transition-none"
				collisionPadding={12}
				side="right"
				sideOffset={SIDEBAR_GAP_PX}
			>
				<PreviewCard.Popup
					className="data-[side=right]:slide-in-from-left-2 data-open:fade-in-0 data-open:zoom-in-95 data-closed:fade-out-0 data-closed:zoom-out-95 origin-(--transform-origin) overflow-hidden rounded-xl border bg-muted shadow-lg outline-hidden duration-150 data-closed:animate-out data-open:animate-in motion-reduce:animate-none"
					data-slot="sidebar-preview-card"
					style={{ width: cardWidth }}
				>
					<SidebarPreviewBody component={component} />
				</PreviewCard.Popup>
			</PreviewCard.Positioner>
		</PreviewCard.Portal>
	);
}

function SidebarPreviewBody({ component }: { component: RegistryItem }) {
	return (
		<div
			className="relative w-full overflow-hidden rounded-xl bg-background shadow-surface-inset"
			style={{ height: CARD_MEDIA_HEIGHT_PX }}
		>
			<ComponentPreviewMedia
				component={component}
				key={component.name}
				playing
				sizes="33vw"
			/>
		</div>
	);
}

const OPEN_DELAY_MS = 350;
const CLOSE_DELAY_MS = 120;

/** Wraps a sidebar link so hovering it opens the shared preview card. */
export function SidebarPreviewTrigger({
	component,
	handle,
	link,
}: {
	component: RegistryItem;
	handle: SidebarPreviewHandle;
	link: React.ReactElement;
}) {
	return (
		<PreviewCard.Trigger
			closeDelay={CLOSE_DELAY_MS}
			data-component={component.name}
			data-slot="sidebar-preview-trigger"
			delay={OPEN_DELAY_MS}
			handle={handle}
			payload={component}
			render={link}
		/>
	);
}
