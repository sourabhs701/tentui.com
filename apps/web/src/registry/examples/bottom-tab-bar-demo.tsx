"use client";

import {
	BellIcon,
	CompassIcon,
	HouseIcon,
	InboxIcon,
	UserRoundIcon,
} from "lucide-react";
import { type CSSProperties, useState } from "react";

import { cn } from "@/lib/utils";
import { BottomTabBar } from "@/registry/components/bottom-tab-bar/bottom-tab-bar";

const TABS = [
	{ value: "home", label: "Home", icon: HouseIcon, badge: undefined },
	{ value: "discover", label: "Discover", icon: CompassIcon, badge: true },
	{ value: "inbox", label: "Inbox", icon: InboxIcon, badge: 3 },
	{ value: "alerts", label: "Alerts", icon: BellIcon, badge: 128 },
	{ value: "profile", label: "Profile", icon: UserRoundIcon, badge: undefined },
] as const;

/** Which tabs show for each count: Profile always stays last. */
const TAB_SETS = {
	"3": ["home", "inbox", "profile"],
	"4": ["home", "discover", "inbox", "profile"],
	"5": ["home", "discover", "inbox", "alerts", "profile"],
} as const;

type TabCount = keyof typeof TAB_SETS;

const COUNT_OPTIONS = [
	{ value: "3", label: "3 tabs" },
	{ value: "4", label: "4 tabs" },
	{ value: "5", label: "5 tabs" },
] as const;

/** The tab disabled by the "Disable a tab" switch. */
const DISABLED_TAB = "inbox";
/** Home-indicator inset of a recent iPhone, emulated for the safe-area preview. */
const PREVIEW_INSET = "34px";

function Segmented<T extends string>({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: T;
	options: readonly { value: T; label: string }[];
	onChange: (value: T) => void;
}) {
	return (
		<div
			role="group"
			aria-label={label}
			className="inline-flex items-center rounded-full border border-border/80 bg-muted/40 p-0.5"
		>
			{options.map((option) => (
				<button
					key={option.value}
					type="button"
					aria-pressed={value === option.value}
					onClick={() => onChange(option.value)}
					className={cn(
						"cursor-pointer rounded-full px-2.5 py-1 font-medium text-[11.5px] outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60",
						value === option.value
							? "bg-background text-foreground shadow-xs"
							: "text-muted-foreground hover:text-foreground",
					)}
				>
					{option.label}
				</button>
			))}
		</div>
	);
}

function Switch({
	label,
	checked,
	onChange,
}: {
	label: string;
	checked: boolean;
	onChange: (checked: boolean) => void;
}) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			onClick={() => onChange(!checked)}
			className="inline-flex cursor-pointer items-center gap-2 rounded-full py-1 pr-1 font-medium text-muted-foreground text-xs outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
		>
			<span
				aria-hidden="true"
				className={cn(
					"relative inline-flex h-4 w-7 shrink-0 rounded-full transition-colors duration-150",
					checked ? "bg-foreground" : "bg-muted-foreground/30",
				)}
			>
				<span
					className={cn(
						"absolute top-0.5 left-0.5 size-3 rounded-full bg-background shadow-xs transition-transform duration-150 ease-out",
						checked && "translate-x-3",
					)}
				/>
			</span>
			{label}
		</button>
	);
}

function BottomTabBarDemo() {
	const [tab, setTab] = useState("home");
	const [count, setCount] = useState<TabCount>("4");
	const [badges, setBadges] = useState(true);
	const [disableTab, setDisableTab] = useState(false);
	const [safeArea, setSafeArea] = useState(true);
	const [labels, setLabels] = useState(true);
	const [reselects, setReselects] = useState(0);

	const visible = TABS.filter((item) =>
		(TAB_SETS[count] as readonly string[]).includes(item.value),
	);
	// Keep the selection on a tab that is still shown and enabled.
	const active =
		visible.some((item) => item.value === tab) &&
		!(disableTab && tab === DISABLED_TAB)
			? tab
			: "home";
	const current = visible.find((item) => item.value === active) ?? visible[0];

	return (
		<div className="flex w-full max-w-sm flex-col gap-4 px-2 py-2 sm:px-0">
			<div className="relative mx-auto flex h-[420px] w-full max-w-[340px] flex-col overflow-hidden rounded-[32px] border border-border/80 bg-card shadow-sm">
				<div
					id={`demo-panel-${active}`}
					role="tabpanel"
					aria-labelledby={`demo-tab-${active}`}
					className="flex flex-1 flex-col gap-3 px-5 pt-6"
				>
					<p className="font-semibold text-lg tracking-tight">
						{current?.label}
					</p>
					<p className="text-pretty text-muted-foreground text-sm">
						Press the active tab again to fire <code>onReselect</code>
						{reselects > 0 ? ` (${reselects}×)` : ""}.
					</p>
					<div aria-hidden="true" className="flex flex-col gap-2.5 pt-1">
						<div className="h-16 rounded-2xl bg-muted" />
						<div className="h-10 rounded-xl bg-muted" />
						<div className="h-10 w-3/4 rounded-xl bg-muted" />
					</div>
				</div>
				<BottomTabBar
					value={active}
					onValueChange={setTab}
					onReselect={() => setReselects((value) => value + 1)}
					showLabels={labels}
					safeArea={safeArea}
					className="bg-card/85"
					style={
						safeArea
							? ({ "--bottom-tab-bar-inset": PREVIEW_INSET } as CSSProperties)
							: undefined
					}
				>
					{visible.map((item) => (
						<BottomTabBar.Tab
							key={item.value}
							id={`demo-tab-${item.value}`}
							value={item.value}
							icon={item.icon}
							label={item.label}
							badge={badges ? item.badge : undefined}
							disabled={disableTab && item.value === DISABLED_TAB}
							// Only the active panel is rendered, so only its tab points at it.
							panelId={
								item.value === active ? `demo-panel-${item.value}` : undefined
							}
						/>
					))}
				</BottomTabBar>
				{safeArea ? (
					<span
						aria-hidden="true"
						className="pointer-events-none absolute bottom-2 left-1/2 h-1 w-28 -translate-x-1/2 rounded-full bg-foreground/80"
					/>
				) : null}
			</div>

			<section className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs">
				<div className="flex items-center justify-between gap-3">
					<span className="font-medium text-muted-foreground text-xs">
						Tabs
					</span>
					<Segmented
						label="Tab count"
						value={count}
						options={COUNT_OPTIONS}
						onChange={setCount}
					/>
				</div>
				<div className="grid grid-cols-2 justify-items-start gap-x-4 gap-y-1.5">
					<Switch label="Badges" checked={badges} onChange={setBadges} />
					<Switch label="Labels" checked={labels} onChange={setLabels} />
					<Switch
						label="Disable Inbox"
						checked={disableTab}
						onChange={setDisableTab}
					/>
					<Switch label="Safe area" checked={safeArea} onChange={setSafeArea} />
				</div>
			</section>
		</div>
	);
}

export default BottomTabBarDemo;
