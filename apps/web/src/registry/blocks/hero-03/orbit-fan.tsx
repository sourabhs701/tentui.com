"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

export type OrbitTool = {
	id: string;
	label: string;
	/** Method name shown in the call card, e.g. `calendar.create`. */
	method: string;
	/** Exactly two arguments, so the call card never changes height. */
	args: [key: string, value: string][];
	latencyMs: number;
};

export const ORBIT_TOOLS: OrbitTool[] = [
	{
		id: "search",
		label: "Web search",
		method: "search.web",
		args: [
			["query", '"ramen near me"'],
			["limit", "5"],
		],
		latencyMs: 212,
	},
	{
		id: "email",
		label: "Email",
		method: "email.send",
		args: [
			["to", '"sam@acme.co"'],
			["subject", '"Q3 report"'],
		],
		latencyMs: 184,
	},
	{
		id: "calendar",
		label: "Calendar",
		method: "calendar.create",
		args: [
			["title", '"Design sync"'],
			["at", '"Tue 10:00"'],
		],
		latencyMs: 142,
	},
	{
		id: "payments",
		label: "Payments",
		method: "payments.charge",
		args: [
			["amount", "4900"],
			["currency", '"usd"'],
		],
		latencyMs: 238,
	},
	{
		id: "sms",
		label: "SMS",
		method: "sms.send",
		args: [
			["to", '"+1 415 555 0134"'],
			["body", '"Running 5 min late"'],
		],
		latencyMs: 96,
	},
	{
		id: "maps",
		label: "Maps",
		method: "maps.route",
		args: [
			["from", '"SFO"'],
			["to", '"Ferry Building"'],
		],
		latencyMs: 167,
	},
	{
		id: "crm",
		label: "CRM",
		method: "crm.upsert",
		args: [
			["email", '"lee@northwind.io"'],
			["stage", '"qualified"'],
		],
		latencyMs: 121,
	},
	{
		id: "storage",
		label: "Storage",
		method: "files.upload",
		args: [
			["name", '"invoice-0412.pdf"'],
			["folder", '"/billing"'],
		],
		latencyMs: 305,
	},
	{
		id: "docs",
		label: "Docs",
		method: "docs.summarize",
		args: [
			["doc", '"Onboarding v3"'],
			["length", '"short"'],
		],
		latencyMs: 274,
	},
];

/* Geometry, in SVG user units. The hub sits at the bottom centre and the
 * spokes fan across the upper half-circle. */
const VIEW_W = 880;
const VIEW_H = 520;
const HUB_X = VIEW_W / 2;
const HUB_Y = 456;
const HUB_R = 54;
const SPOKE_START = HUB_R + 14;
const SPOKE_END = 280;
const LABEL_START = 296;
const ARC_FROM = 198;
const ARC_TO = 342;

const COMET_LENGTH = 70;
const TRAVEL_S = 0.9;
const DWELL_MS = 1700;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
	const media = window.matchMedia(REDUCED_MOTION_QUERY);
	media.addEventListener("change", onChange);
	return () => media.removeEventListener("change", onChange);
}

/**
 * Hydration-safe: the first client render matches the server (motion on), then
 * switches to the real preference. Motion's `useReducedMotion` reads it during
 * hydration, so the server-rendered pulse would not match.
 */
function usePrefersReducedMotion() {
	return useSyncExternalStore(
		subscribeReducedMotion,
		() => window.matchMedia(REDUCED_MOTION_QUERY).matches,
		() => false,
	);
}

function polar(angleDeg: number, r: number) {
	const a = (angleDeg * Math.PI) / 180;
	// Round so server and client render identical attribute strings.
	const round = (n: number) => Math.round(n * 100) / 100;
	return {
		x: round(HUB_X + r * Math.cos(a)),
		y: round(HUB_Y + r * Math.sin(a)),
	};
}

function angleFor(index: number, count: number) {
	if (count === 1) return 270;
	return ARC_FROM + ((ARC_TO - ARC_FROM) * index) / (count - 1);
}

export type OrbitFanProps = {
	tools?: OrbitTool[];
	hubLabel?: string;
	className?: string;
	/** Fired when the pulse for a tool reaches the hub (or right away when motion is reduced). */
	onDeliver?: (tool: OrbitTool) => void;
	/** Fired as soon as a tool becomes active, before its pulse arrives. */
	onActivate?: (tool: OrbitTool) => void;
};

/**
 * A hub with labelled spokes fanned above it. Every couple of seconds a light
 * pulse runs down one spoke into the hub. Hovering or focusing a label takes
 * over from the autoplay; it resumes when the pointer or focus leaves.
 */
export function OrbitFan({
	tools = ORBIT_TOOLS,
	hubLabel = "relay",
	className,
	onDeliver,
	onActivate,
}: OrbitFanProps) {
	const reduceMotion = usePrefersReducedMotion();
	const rootRef = useRef<HTMLDivElement>(null);
	const [active, setActive] = useState(2);
	const [pulseId, setPulseId] = useState(0);
	const [arrived, setArrived] = useState(false);
	const [held, setHeld] = useState(false);
	const [visible, setVisible] = useState(true);

	const activeTool = tools[active] ?? tools[0];

	// Pause the loop while the fan is off screen.
	useEffect(() => {
		const node = rootRef.current;
		if (!node || typeof IntersectionObserver === "undefined") return;
		const io = new IntersectionObserver(([entry]) =>
			setVisible(entry?.isIntersecting ?? true),
		);
		io.observe(node);
		return () => io.disconnect();
	}, []);

	// biome-ignore lint/correctness/useExhaustiveDependencies: re-announce only when a new pulse starts.
	useEffect(() => {
		if (activeTool) onActivate?.(activeTool);
	}, [pulseId]);

	// With reduced motion there is no travelling pulse, so deliver straight away.
	// biome-ignore lint/correctness/useExhaustiveDependencies: deliver once per pulse.
	useEffect(() => {
		if (!reduceMotion || !activeTool) return;
		setArrived(true);
		onDeliver?.(activeTool);
	}, [reduceMotion, pulseId]);

	// Autoplay: once a pulse has arrived, wait, then move to the next spoke.
	useEffect(() => {
		if (reduceMotion || held || !visible || !arrived) return;
		const t = window.setTimeout(() => {
			setArrived(false);
			setActive((i) => (i + 1) % tools.length);
			setPulseId((n) => n + 1);
		}, DWELL_MS);
		return () => window.clearTimeout(t);
	}, [reduceMotion, held, visible, arrived, tools.length]);

	const select = (index: number) => {
		setHeld(true);
		if (index === active) return;
		setArrived(false);
		setActive(index);
		setPulseId((n) => n + 1);
	};

	const release = () => setHeld(false);

	const handleArrive = () => {
		setArrived(true);
		if (activeTool) onDeliver?.(activeTool);
	};

	return (
		<div
			className={cn("relative mx-auto w-full max-w-[880px]", className)}
			ref={rootRef}
		>
			<svg
				aria-hidden="true"
				className="block h-auto w-full overflow-visible"
				viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
			>
				<defs>
					<filter
						height="200%"
						id="hero-03-glow"
						width="200%"
						x="-50%"
						y="-50%"
					>
						<feGaussianBlur stdDeviation="6" />
					</filter>
					<radialGradient id="hero-03-hub-halo">
						<stop
							offset="0%"
							stopColor="var(--color-orange-400)"
							stopOpacity="0.35"
						/>
						<stop
							offset="100%"
							stopColor="var(--color-orange-400)"
							stopOpacity="0"
						/>
					</radialGradient>
				</defs>

				{/* Guide arcs */}
				{[SPOKE_END * 0.55, SPOKE_END].map((r) => {
					const a = polar(ARC_FROM, r);
					const b = polar(ARC_TO, r);
					return (
						<path
							className="stroke-border"
							d={`M ${a.x} ${a.y} A ${r} ${r} 0 0 1 ${b.x} ${b.y}`}
							fill="none"
							key={r}
							strokeDasharray="2 6"
							strokeWidth={1}
						/>
					);
				})}

				{tools.map((tool, i) => {
					const angle = angleFor(i, tools.length);
					const outer = polar(angle, SPOKE_END);
					const inner = polar(angle, SPOKE_START);
					const isActive = i === active;
					return (
						<g key={tool.id}>
							<line
								className={cn(
									"transition-[stroke] duration-300",
									isActive ? "stroke-orange-400/45" : "stroke-border",
								)}
								strokeWidth={1.25}
								x1={outer.x}
								x2={inner.x}
								y1={outer.y}
								y2={inner.y}
							/>
							<circle
								className={cn(
									"transition-[fill,stroke] duration-300",
									isActive
										? "fill-orange-500 stroke-orange-500"
										: "fill-background stroke-muted-foreground/40",
								)}
								cx={outer.x}
								cy={outer.y}
								r={4}
								strokeWidth={1.25}
							/>
						</g>
					);
				})}

				{/* Travelling pulse on the active spoke */}
				{!reduceMotion && activeTool
					? (() => {
							const angle = angleFor(active, tools.length);
							const outer = polar(angle, SPOKE_END);
							const inner = polar(angle, SPOKE_START);
							const length = SPOKE_END - SPOKE_START;
							const dash = `${COMET_LENGTH} ${length + COMET_LENGTH}`;
							const motionProps = {
								animate: { strokeDashoffset: -length },
								initial: { strokeDashoffset: COMET_LENGTH },
								transition: {
									duration: visible ? TRAVEL_S : 0,
									ease: [0.55, 0, 0.45, 1] as const,
								},
							};
							return (
								<g key={pulseId}>
									<motion.line
										{...motionProps}
										filter="url(#hero-03-glow)"
										stroke="var(--color-orange-500)"
										strokeDasharray={dash}
										strokeLinecap="round"
										strokeOpacity={0.9}
										strokeWidth={7}
										x1={outer.x}
										x2={inner.x}
										y1={outer.y}
										y2={inner.y}
									/>
									<motion.line
										{...motionProps}
										onAnimationComplete={handleArrive}
										stroke="var(--color-orange-500)"
										strokeDasharray={dash}
										strokeLinecap="round"
										strokeWidth={2.5}
										x1={outer.x}
										x2={inner.x}
										y1={outer.y}
										y2={inner.y}
									/>
								</g>
							);
						})()
					: null}

				{/* Hub */}
				<motion.circle
					animate={
						arrived && !reduceMotion
							? { opacity: [0, 1, 0], r: [HUB_R, HUB_R + 46] }
							: { opacity: 0 }
					}
					cx={HUB_X}
					cy={HUB_Y}
					fill="url(#hero-03-hub-halo)"
					initial={false}
					key={`halo-${pulseId}`}
					r={HUB_R}
					transition={{ duration: 0.8, ease: "easeOut" }}
				/>
				<circle
					className="fill-card stroke-border"
					cx={HUB_X}
					cy={HUB_Y}
					r={HUB_R}
					strokeWidth={1.25}
				/>
				<circle
					className="fill-none stroke-border"
					cx={HUB_X}
					cy={HUB_Y}
					r={HUB_R - 8}
					strokeDasharray="1 4"
					strokeWidth={1}
				/>
				<text
					className="fill-foreground font-medium text-[28px] tracking-tight sm:text-[17px]"
					dominantBaseline="central"
					textAnchor="middle"
					x={HUB_X}
					y={HUB_Y}
				>
					{hubLabel}
				</text>
			</svg>

			{/* Labels are HTML buttons laid over the SVG so they stay crisp, focusable and readable at any width. */}
			<ul aria-label="Connected tools" className="contents">
				{tools.map((tool, i) => {
					const angle = angleFor(i, tools.length);
					const start = polar(angle, LABEL_START);
					// Keep text upright: labels on the left half read inward.
					const flip = angle > 90 && angle < 270;
					const rotate = flip ? angle - 180 : angle;
					const isActive = i === active;
					return (
						<li
							className="absolute size-0"
							key={tool.id}
							style={{
								left: `${((start.x / VIEW_W) * 100).toFixed(3)}%`,
								top: `${((start.y / VIEW_H) * 100).toFixed(3)}%`,
							}}
						>
							<button
								aria-pressed={isActive}
								className={cn(
									"absolute top-0 whitespace-nowrap rounded-sm px-1 font-medium text-[11px] outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring/60 sm:text-[13px]",
									flip ? "right-0 origin-top-right" : "left-0 origin-top-left",
									isActive
										? "text-foreground"
										: "text-muted-foreground hover:text-foreground",
								)}
								onBlur={release}
								onFocus={() => select(i)}
								onMouseEnter={() => select(i)}
								onMouseLeave={release}
								style={{ transform: `rotate(${rotate}deg) translateY(-50%)` }}
								type="button"
							>
								{tool.label}
							</button>
						</li>
					);
				})}
			</ul>
		</div>
	);
}

export default OrbitFan;
