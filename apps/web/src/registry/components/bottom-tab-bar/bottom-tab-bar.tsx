"use client";

import {
	animate,
	type MotionValue,
	motion,
	useMotionValue,
	useReducedMotion,
	useTransform,
	useVelocity,
} from "motion/react";
import {
	Children,
	type ComponentProps,
	type ComponentType,
	createContext,
	Fragment,
	isValidElement,
	type KeyboardEvent,
	type ReactNode,
	useContext,
	useEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";
import { cn } from "@/lib/utils";

/** Indicator slide between tabs; retargets from its live position and speed. */
const INDICATOR_SPRING = {
	type: "spring",
	stiffness: 420,
	damping: 34,
} as const;
/** Firm spring that lets the pressed icon settle without a wobble. */
const PRESS_SPRING = { type: "spring", stiffness: 520, damping: 30 } as const;
/** Widest the indicator stretches mid-flight, as a multiple of its width. */
const MAX_STRETCH = 1.3;
/**
 * Stretch per tab-width-per-second of indicator speed. Peak speed grows with
 * distance, so a one-tab slide stretches about 1.15x and a longer one hits the cap.
 */
const STRETCH_PER_SPEED = 0.018;
/** Badge counts above this show as "99+". */
const MAX_BADGE = 99;

type IconComponent = ComponentType<{ className?: string }>;

type TabMeta = { value: string; disabled: boolean };

type BottomTabBarContextValue = {
	activeValue: string | undefined;
	/** The one tab in the page's Tab order (roving tabindex). */
	tabStop: string | undefined;
	showLabels: boolean;
	reduceMotion: boolean;
	select: (value: string) => void;
	registerTab: (value: string, node: HTMLButtonElement | null) => void;
	onKeyDown: (event: KeyboardEvent<HTMLButtonElement>, value: string) => void;
};

const BottomTabBarContext = createContext<BottomTabBarContextValue | null>(
	null,
);

function useBottomTabBar() {
	const context = useContext(BottomTabBarContext);
	if (!context) {
		throw new Error("BottomTabBar.Tab must be rendered inside <BottomTabBar>.");
	}
	return context;
}

/**
 * Reads the tabs' values and disabled state from the children, looking through
 * Fragments, so the bar knows the order without each tab registering itself.
 */
function collectTabs(children: ReactNode): TabMeta[] {
	return Children.toArray(children).flatMap((child): TabMeta[] => {
		if (!isValidElement<{ children?: ReactNode }>(child)) return [];
		if (child.type === Fragment) return collectTabs(child.props.children);
		if (!isValidElement<BottomTabBarTabProps>(child)) return [];
		if (typeof child.props.value !== "string") return [];
		return [
			{ value: child.props.value, disabled: Boolean(child.props.disabled) },
		];
	});
}

export interface BottomTabBarProps
	extends Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "role"> {
	/** Controlled active tab value. */
	value?: string;
	/** Initial active tab when uncontrolled. Defaults to the first enabled tab. */
	defaultValue?: string;
	/** Called when a different tab is selected. */
	onValueChange?: (value: string) => void;
	/** Called when the already active tab is pressed again, e.g. to scroll to top. */
	onReselect?: (value: string) => void;
	/** Show the text label under each icon. Hidden labels stay readable to screen readers. */
	showLabels?: boolean;
	/** Pad the bar by the device's bottom safe-area inset (iOS home indicator). */
	safeArea?: boolean;
	/** Light haptic tick on selection change, on supported devices. */
	haptics?: boolean;
	/** `BottomTabBar.Tab` elements, 3 to 5 of them, as direct children. */
	children: ReactNode;
}

function BottomTabBarRoot({
	value: valueProp,
	defaultValue,
	onValueChange,
	onReselect,
	showLabels = true,
	safeArea = true,
	haptics = true,
	"aria-label": ariaLabel = "Primary",
	className,
	style,
	children,
	...props
}: BottomTabBarProps) {
	const tabs = collectTabs(children);
	const firstEnabled = tabs.find((tab) => !tab.disabled)?.value;
	const [internalValue, setInternalValue] = useState(() =>
		tabs.some((tab) => tab.value === defaultValue && !tab.disabled)
			? defaultValue
			: firstEnabled,
	);
	const activeValue = valueProp ?? internalValue;
	const activeIndex = tabs.findIndex((tab) => tab.value === activeValue);
	// If the active value matches no enabled tab, keep the bar reachable anyway.
	const tabStop = tabs.some((tab) => tab.value === activeValue && !tab.disabled)
		? activeValue
		: firstEnabled;

	const tabRefs = useRef(new Map<string, HTMLButtonElement>());
	const reduceMotion = useReducedMotion() ?? false;
	const { trigger: haptic } = useWebHaptics();

	// Indicator position in tab widths: 0 is the first tab, 1 the second, and so on.
	const position = useMotionValue(Math.max(activeIndex, 0));

	useEffect(() => {
		if (activeIndex < 0) return;
		if (reduceMotion) {
			position.jump(activeIndex);
			return;
		}
		// Starts from wherever the indicator is now, so rapid taps retarget
		// mid-flight instead of queueing.
		const controls = animate(position, activeIndex, INDICATOR_SPRING);
		return () => controls.stop();
	}, [activeIndex, position, reduceMotion]);

	const select = (next: string) => {
		const tab = tabs.find((item) => item.value === next);
		if (!tab || tab.disabled) return;
		if (next === activeValue) {
			onReselect?.(next);
			return;
		}
		if (valueProp === undefined) setInternalValue(next);
		onValueChange?.(next);
		if (haptics) void haptic("selection");
	};

	// Arrow keys move focus only; Enter and Space activate (manual activation),
	// so moving through the bar never navigates by accident.
	const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, from: string) => {
		const enabled = tabs.filter((tab) => !tab.disabled);
		const index = enabled.findIndex((tab) => tab.value === from);
		if (enabled.length === 0 || index < 0) return;

		let target: TabMeta | undefined;
		if (event.key === "ArrowRight") {
			target = enabled[(index + 1) % enabled.length];
		} else if (event.key === "ArrowLeft") {
			target = enabled[(index - 1 + enabled.length) % enabled.length];
		} else if (event.key === "Home") {
			target = enabled[0];
		} else if (event.key === "End") {
			target = enabled[enabled.length - 1];
		}
		if (!target) return;

		event.preventDefault();
		tabRefs.current.get(target.value)?.focus();
	};

	const registerTab = (value: string, node: HTMLButtonElement | null) => {
		if (node) tabRefs.current.set(value, node);
		else tabRefs.current.delete(value);
	};

	const context: BottomTabBarContextValue = {
		activeValue,
		tabStop,
		showLabels,
		reduceMotion,
		select,
		registerTab,
		onKeyDown,
	};

	return (
		<BottomTabBarContext.Provider value={context}>
			<div
				{...props}
				role="tablist"
				aria-label={ariaLabel}
				data-slot="bottom-tab-bar"
				className={cn(
					"relative flex w-full select-none border-border/70 border-t bg-background/85 px-1.5 pt-1.5 backdrop-blur-xl backdrop-saturate-150",
					safeArea
						? "pb-[max(0.375rem,var(--bottom-tab-bar-inset,env(safe-area-inset-bottom,0px)))]"
						: "pb-1.5",
					className,
				)}
				style={style}
			>
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-x-1.5 top-1.5 h-8"
				>
					{activeIndex >= 0 ? (
						<Indicator
							count={tabs.length}
							position={position}
							reduceMotion={reduceMotion}
						/>
					) : null}
				</div>
				{children}
			</div>
		</BottomTabBarContext.Provider>
	);
}

function Indicator({
	count,
	position,
	reduceMotion,
}: {
	count: number;
	position: MotionValue<number>;
	reduceMotion: boolean;
}) {
	// The track is one tab wide, so translating by 100% moves exactly one tab
	// and the indicator is placed correctly from the first server render.
	const x = useTransform(position, (value) => `${value * 100}%`);
	const speed = useVelocity(position);
	const scaleX = useTransform(speed, (value) =>
		reduceMotion
			? 1
			: Math.min(1 + Math.abs(value) * STRETCH_PER_SPEED, MAX_STRETCH),
	);
	// A touch of squash as it stretches, so the pill keeps its volume.
	const scaleY = useTransform(scaleX, (value) => 1 - (value - 1) * 0.3);

	return (
		<motion.div
			data-slot="bottom-tab-bar-track"
			className="absolute inset-y-0 left-0 grid place-items-center"
			style={{ x, width: `${100 / Math.max(count, 1)}%` }}
		>
			<motion.span
				data-slot="bottom-tab-bar-indicator"
				className="block h-8 w-14 rounded-full bg-foreground/[0.08] dark:bg-foreground/[0.13]"
				style={{ scaleX, scaleY }}
			/>
		</motion.div>
	);
}

function formatBadge(badge: number) {
	return badge > MAX_BADGE ? `${MAX_BADGE}+` : String(Math.floor(badge));
}

export interface BottomTabBarTabProps
	extends Omit<
		ComponentProps<"button">,
		| "value"
		| "children"
		| "role"
		| "type"
		| "onKeyDown"
		// Motion owns these on its button, with different signatures.
		| "onAnimationStart"
		| "onDrag"
		| "onDragEnd"
		| "onDragStart"
	> {
	/** Unique value that identifies the tab. */
	value: string;
	/** Icon shown when the tab is inactive, e.g. a lucide-react icon. */
	icon: IconComponent;
	/** Icon shown when the tab is active. Defaults to `icon`. */
	activeIcon?: IconComponent;
	/** Text label. Always part of the accessible name, even when hidden. */
	label: string;
	/** A count (rounded down, capped at "99+", hidden below 1) or `true` for a dot. */
	badge?: number | boolean;
	/** Spoken after the label when a badge shows. Defaults to "3 unread" or "new". */
	badgeLabel?: string;
	/** Id of the panel this tab shows, linked with `aria-controls`. */
	panelId?: string;
	disabled?: boolean;
}

function BottomTabBarTab({
	value,
	icon: Icon,
	activeIcon: ActiveIcon = Icon,
	label,
	badge,
	badgeLabel,
	panelId,
	disabled = false,
	className,
	onClick,
	...props
}: BottomTabBarTabProps) {
	const {
		activeValue,
		tabStop,
		showLabels,
		reduceMotion,
		select,
		registerTab,
		onKeyDown,
	} = useBottomTabBar();
	const selected = value === activeValue;
	const showCount = typeof badge === "number" && badge >= 1;
	const showDot = badge === true;
	const spokenBadge =
		badgeLabel ??
		(showCount ? `${Math.floor(badge)} unread` : showDot ? "new" : undefined);
	const swapsIcon = ActiveIcon !== Icon;

	return (
		<motion.button
			{...props}
			type="button"
			role="tab"
			ref={(node) => registerTab(value, node)}
			aria-selected={selected}
			aria-controls={panelId}
			tabIndex={value === tabStop ? 0 : -1}
			disabled={disabled}
			data-slot="bottom-tab-bar-tab"
			data-state={selected ? "active" : "inactive"}
			onClick={(event) => {
				onClick?.(event);
				if (!event.defaultPrevented) select(value);
			}}
			onKeyDown={(event) => onKeyDown(event, value)}
			whileTap={reduceMotion ? undefined : "pressed"}
			className={cn(
				"group/tab relative z-10 flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-0.5 pb-0.5 outline-none [-webkit-tap-highlight-color:transparent] disabled:cursor-not-allowed disabled:opacity-40",
				className,
			)}
		>
			<span
				data-slot="bottom-tab-bar-pill"
				className="relative grid h-8 w-14 place-items-center rounded-full transition-shadow duration-150 group-focus-visible/tab:ring-2 group-focus-visible/tab:ring-ring/70"
			>
				<motion.span
					aria-hidden="true"
					className="relative grid place-items-center"
					variants={{ pressed: { scale: 1.08 } }}
					transition={PRESS_SPRING}
				>
					{/* Both icons share one cell and cross-fade, so the swap never moves anything. */}
					<Icon
						className={cn(
							"col-start-1 row-start-1 size-[22px] transition-[opacity,color,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity",
							selected
								? "text-foreground"
								: "text-muted-foreground group-hover/tab:text-foreground/80",
							swapsIcon &&
								selected &&
								"scale-75 opacity-0 motion-reduce:scale-100",
						)}
					/>
					{swapsIcon ? (
						<ActiveIcon
							className={cn(
								"col-start-1 row-start-1 size-[22px] text-foreground transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity",
								selected
									? "opacity-100"
									: "scale-75 opacity-0 motion-reduce:scale-100",
							)}
						/>
					) : null}
					{showCount || showDot ? (
						<span
							data-slot="bottom-tab-bar-badge"
							className={cn(
								"absolute rounded-full bg-rose-500 text-white ring-2 ring-background",
								showDot
									? "-top-0.5 -right-0.5 size-2.5"
									: "-top-1.5 left-[calc(100%-0.5rem)] flex h-4 min-w-4 items-center justify-center px-1 font-semibold text-[10px] tabular-nums leading-none",
							)}
						>
							{showCount ? formatBadge(badge) : null}
						</span>
					) : null}
				</motion.span>
			</span>
			<span
				className={cn(
					"grid max-w-full justify-items-center text-[11px] leading-4",
					!showLabels && "sr-only",
				)}
			>
				{/* A bold ghost reserves the active width, so the weight change never shifts the label. */}
				<span
					aria-hidden="true"
					className="invisible col-start-1 row-start-1 truncate font-semibold"
				>
					{label}
				</span>
				<span
					className={cn(
						"col-start-1 row-start-1 truncate transition-colors duration-200",
						selected
							? "font-semibold text-foreground"
							: "font-medium text-muted-foreground",
					)}
				>
					{label}
				</span>
			</span>
			{spokenBadge ? (
				<span className="sr-only">{`, ${spokenBadge}`}</span>
			) : null}
		</motion.button>
	);
}

/**
 * A mobile bottom navigation bar: icon tabs with labels and badges, and a pill
 * indicator that springs between them and stretches with its speed.
 */
export const BottomTabBar = Object.assign(BottomTabBarRoot, {
	Tab: BottomTabBarTab,
});

export { BottomTabBarTab };

export default BottomTabBar;
