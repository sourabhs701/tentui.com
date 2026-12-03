"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type ReactNode, useState } from "react";

import { PaginationRail } from "@/registry/components/pagination-rail/pagination-rail";

interface ReleaseEntry {
	version: string;
	title: string;
	summary: string;
	date: string;
	area: string;
}

const RELEASES: ReleaseEntry[] = [
	{
		version: "v2.12",
		title: "Edge middleware streaming",
		summary:
			"Stream response headers and early hints before origin completion.",
		date: "Nov 18",
		area: "Runtime",
	},
	{
		version: "v2.11",
		title: "Incremental static revalidation",
		summary: "Tag-scoped invalidation with sub-second global propagation.",
		date: "Nov 14",
		area: "Cache",
	},
	{
		version: "v2.10",
		title: "Zero-config image pipelines",
		summary: "Automatic AVIF transcoding and blurhash placeholders on upload.",
		date: "Nov 09",
		area: "Media",
	},
	{
		version: "v2.9",
		title: "Scoped API tokens & audit trail",
		summary: "Fine-grained read/write scopes with immutable access logs.",
		date: "Nov 04",
		area: "Security",
	},
	{
		version: "v2.8",
		title: "Composable form primitives",
		summary: "Accessible field validation with optimistic submission states.",
		date: "Oct 29",
		area: "UI",
	},
	{
		version: "v2.7",
		title: "Sub-millisecond route matcher",
		summary: "Compiled radix tree lookup with zero regex backtracking.",
		date: "Oct 23",
		area: "Router",
	},
	{
		version: "v2.6",
		title: "Dark surface contrast tokens",
		summary: "Calibrated elevation rings and hairline borders across themes.",
		date: "Oct 18",
		area: "Design",
	},
	{
		version: "v2.5",
		title: "Regional read replicas",
		summary: "Automatic read routing to the nearest healthy database node.",
		date: "Oct 11",
		area: "Data",
	},
	{
		version: "v2.4",
		title: "CLI workspace diagnostics",
		summary: "Instant build-graph inspection and unused dependency detection.",
		date: "Oct 05",
		area: "CLI",
	},
	{
		version: "v2.3",
		title: "Webhook replay & backoff",
		summary: "Deterministic exponential retries with payload diff inspection.",
		date: "Sep 28",
		area: "Events",
	},
	{
		version: "v2.2",
		title: "Adaptive rate-limit buckets",
		summary: "Sliding-window token limits synced at the edge in real time.",
		date: "Sep 20",
		area: "Edge",
	},
	{
		version: "v2.1",
		title: "Workspace branch previews",
		summary: "Isolated preview URLs provisioned automatically on every PR.",
		date: "Sep 12",
		area: "Deploy",
	},
];

const CONTENT_EASE = [0.23, 1, 0.32, 1] as const;

function DemoGroup({
	label,
	children,
}: {
	label: string;
	children: ReactNode;
}) {
	return (
		<div className="flex w-full flex-col items-center gap-3">
			<span className="font-medium text-[11px] text-muted-foreground/80 tracking-[0.01em]">
				{label}
			</span>
			{children}
		</div>
	);
}

function ReleaseBrowser() {
	const [page, setPage] = useState(1);
	const shouldReduceMotion = useReducedMotion() ?? false;
	const current = RELEASES[page - 1] ?? RELEASES[0];

	return (
		<div className="flex w-full max-w-md flex-col items-center gap-5">
			<div className="w-full rounded-2xl border border-border/75 bg-card/50 px-5 py-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:bg-card/40 dark:shadow-none">
				<AnimatePresence initial={false} mode="wait">
					<motion.div
						animate={{ opacity: 1, y: 0 }}
						exit={{
							opacity: 0,
							y: shouldReduceMotion ? 0 : -3,
							transition: {
								duration: shouldReduceMotion ? 0 : 0.1,
								ease: CONTENT_EASE,
							},
						}}
						initial={{
							opacity: 0,
							y: shouldReduceMotion ? 0 : 3,
						}}
						key={current.version}
						transition={{
							duration: shouldReduceMotion ? 0 : 0.16,
							ease: CONTENT_EASE,
						}}
					>
						<div className="flex items-center justify-between gap-3">
							<div className="flex items-center gap-2 text-xs">
								<span className="font-medium font-mono text-foreground tabular-nums">
									{current.version}
								</span>
								<span aria-hidden="true" className="text-muted-foreground/40">
									&middot;
								</span>
								<span className="text-muted-foreground">{current.area}</span>
							</div>
							<span className="text-muted-foreground/80 text-xs tabular-nums">
								{current.date}
							</span>
						</div>
						<p className="mt-2 font-medium text-foreground text-sm tracking-[-0.01em]">
							{current.title}
						</p>
						<p className="mt-1 text-muted-foreground text-xs leading-relaxed">
							{current.summary}
						</p>
					</motion.div>
				</AnimatePresence>
			</div>

			<PaginationRail
				aria-label="Release changelog pagination"
				onPageChange={setPage}
				page={page}
				peekSide="bottom"
				renderPagePeek={({ page: p }) => {
					const entry = RELEASES[p - 1];
					if (!entry) return `Page ${p}`;
					return (
						<span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
							<span className="shrink-0 font-medium font-mono text-[11px] text-foreground tabular-nums">
								{entry.version}
							</span>
							<span
								aria-hidden="true"
								className="shrink-0 text-muted-foreground/50"
							>
								&middot;
							</span>
							<span className="truncate text-muted-foreground">
								{entry.title}
							</span>
						</span>
					);
				}}
				totalPages={RELEASES.length}
			/>
		</div>
	);
}

export default function PaginationRailDemo() {
	const [surfacePage, setSurfacePage] = useState(6);
	const [ghostPage, setGhostPage] = useState(48);

	return (
		<div className="flex w-full max-w-md flex-col items-center gap-8 py-4">
			<ReleaseBrowser />

			<div className="flex w-full flex-col items-center gap-7 border-border/60 border-t pt-7">
				<DemoGroup label="Surface · 24 pages">
					<PaginationRail
						aria-label="Surface pagination"
						onPageChange={setSurfacePage}
						page={surfacePage}
						totalPages={24}
						variant="surface"
					/>
				</DemoGroup>

				<DemoGroup label="Ghost · 120 pages">
					<PaginationRail
						aria-label="Archive pagination"
						onPageChange={setGhostPage}
						page={ghostPage}
						size="sm"
						totalPages={120}
						variant="ghost"
					/>
				</DemoGroup>
			</div>
		</div>
	);
}
