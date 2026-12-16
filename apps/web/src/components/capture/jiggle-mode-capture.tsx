"use client";

import {
	CalendarDays,
	Camera,
	type LucideIcon,
	MapPin,
	MessageCircle,
	Music2,
	Settings,
} from "lucide-react";
import { useEffect, useRef } from "react";

import { JiggleMode } from "@/registry/components/jiggle-mode/jiggle-mode";

// The still exporter emulates reduced motion to freeze animations, but under
// reduced motion this component drops the wiggle and lift for a dashed outline.
// The card should show the real look, so this route alone reports no preference.
if (
	typeof window !== "undefined" &&
	window.location.pathname.startsWith("/capture/jiggle-mode/")
) {
	const matchMedia = window.matchMedia.bind(window);
	window.matchMedia = (query: string) =>
		matchMedia(query.includes("prefers-reduced-motion") ? "not all" : query);
}

type App = {
	id: string;
	label: string;
	icon: LucideIcon;
	gradient: string;
	deletable?: boolean;
};

const APPS: App[] = [
	{
		id: "messages",
		label: "Messages",
		icon: MessageCircle,
		gradient: "from-[#6ee787] to-[#1fae4b]",
	},
	{
		id: "camera",
		label: "Camera",
		icon: Camera,
		gradient: "from-[#9ca3af] to-[#4b5563]",
	},
	{
		id: "music",
		label: "Music",
		icon: Music2,
		gradient: "from-[#ff7a93] to-[#f0284a]",
	},
	{
		id: "maps",
		label: "Maps",
		icon: MapPin,
		gradient: "from-[#7cc4ff] to-[#2f7cf6]",
	},
	{
		id: "calendar",
		label: "Calendar",
		icon: CalendarDays,
		gradient: "from-[#ffb36b] to-[#f26a1b]",
	},
	{
		id: "settings",
		label: "Settings",
		icon: Settings,
		gradient: "from-[#a1a1aa] to-[#52525b]",
		deletable: false,
	},
];

/** Ms the still waits so the lifted tile and the reflow have settled. */
const STILL_SETTLE = 1400;

const pointer = (type: string, x: number, y: number) =>
	new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		pointerId: 1,
		pointerType: "mouse",
		isPrimary: true,
		button: 0,
		buttons: type === "pointerup" ? 0 : 1,
		clientX: x,
		clientY: y,
	});

function AppTile({ app }: { app: App }) {
	const Icon = app.icon;
	return (
		<div className="flex w-14 flex-col items-center gap-1.5">
			<div
				className={`grid size-14 place-items-center rounded-[1.1rem] bg-gradient-to-b text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),inset_0_-1px_0_rgb(0_0_0/0.12)] ${app.gradient}`}
			>
				<Icon className="size-6" strokeWidth={2} aria-hidden="true" />
			</div>
			<span className="-mx-2 w-[calc(100%+1rem)] truncate text-center text-[11px] text-foreground/80">
				{app.label}
			</span>
		</div>
	);
}

/**
 * Deterministic 4:3 capture scene for the /components index card. Both start
 * in jiggle mode. The still holds Music lifted over the empty slot it is about
 * to drop into, after Calendar has slid aside, with badges on the others. The video starts at rest and the scenario
 * drags, deletes, undoes and drags back, so the clip loops.
 */
export function JiggleModeCapture() {
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const root = ref.current;
		if (!root || new URLSearchParams(window.location.search).has("motion")) {
			return;
		}
		root.animate([{ opacity: 1 }, { opacity: 1 }], { duration: STILL_SETTLE });
		const timer = window.setTimeout(() => {
			const tile = (id: string) =>
				root.querySelector<HTMLElement>(
					`[data-slot="jiggle-mode-item"][aria-label="${id}"]`,
				);
			const music = tile("Music");
			const from = music?.getBoundingClientRect();
			const to = tile("Calendar")?.getBoundingClientRect();
			if (!music || !from || !to) return;
			const startX = from.left + from.width / 2;
			const startY = from.top + from.height * 0.35;
			// Carry it into Calendar's slot (Calendar slides left to make room)
			// and hold it just above and right of the gap it will drop into.
			const endX = to.left + to.width / 2 + 12;
			const endY = to.top + to.height * 0.35 - 6;
			music.dispatchEvent(pointer("pointerdown", startX, startY));
			for (let step = 1; step <= 8; step++) {
				const t = step / 8;
				music.dispatchEvent(
					pointer(
						"pointermove",
						startX + (endX - startX) * t,
						startY + (endY - startY) * t,
					),
				);
			}
		}, 200);
		return () => window.clearTimeout(timer);
	}, []);

	return (
		<div
			ref={ref}
			className="w-[18.5rem] rounded-[1.75rem] border border-border/70 bg-muted/30 px-5 pt-4 pb-2 shadow-xs"
		>
			<JiggleMode
				defaultItems={APPS}
				defaultEditing
				haptics={false}
				longPressMs={0}
				label="Home screen apps"
				renderItem={(app) => <AppTile app={app} />}
				className="gap-3"
			>
				<div className="flex items-center justify-between">
					<span className="font-medium text-[13px]">Home screen</span>
					<JiggleMode.Toggle />
				</div>
				<JiggleMode.Grid columns={3} className="gap-x-6 gap-y-4 pt-2" />
				<JiggleMode.Undo />
			</JiggleMode>
		</div>
	);
}
