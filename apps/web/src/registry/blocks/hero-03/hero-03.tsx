"use client";

import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { SiteHeader } from "./header";
import { ORBIT_TOOLS, OrbitFan, type OrbitTool } from "./orbit-fan";

export { SiteHeader };

/**
 * CSS-only entrance (tw-animate-css). It runs straight from the server-rendered
 * HTML, so content is never stuck invisible waiting on hydration, and it is
 * disabled for people who prefer reduced motion.
 */
const ENTER =
	"animate-in fade-in fill-mode-both duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:animate-none";

export type Hero03Props = {
	tools?: OrbitTool[];
	ctaHref?: string;
	docsHref?: string;
	className?: string;
};

export function Hero03({
	tools = ORBIT_TOOLS,
	ctaHref = "#",
	docsHref = "#docs",
	className,
}: Hero03Props = {}) {
	const [call, setCall] = useState<OrbitTool>(tools[2] ?? tools[0]);
	const [done, setDone] = useState(false);

	return (
		<>
			<SiteHeader ctaHref={ctaHref} />
			<section
				aria-labelledby="hero-03-title"
				className={cn(
					"relative w-full overflow-x-clip bg-background pb-20 text-foreground sm:pb-28",
					className,
				)}
			>
				{/* Soft dotted backdrop that fades out toward the edges. */}
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_35%,black,transparent)]"
				/>

				<div className="relative mx-auto flex max-w-6xl flex-col items-center px-4 pt-6 sm:px-6 sm:pt-10">
					<div
						className={cn(ENTER, "zoom-in-95 w-full duration-700")}
						id="tools"
					>
						<OrbitFan
							onActivate={(tool) => {
								setCall(tool);
								setDone(false);
							}}
							onDeliver={(tool) => {
								setCall(tool);
								setDone(true);
							}}
							tools={tools}
						/>
					</div>

					{/* Connector from the hub into the call card. */}
					<div
						aria-hidden="true"
						className="h-6 w-px bg-gradient-to-b from-border to-orange-400/60 sm:h-8"
					/>

					<CallCard done={done} tool={call} />

					<div className="mt-12 flex max-w-2xl flex-col items-center text-center sm:mt-16">
						<p
							className={cn(
								ENTER,
								"slide-in-from-bottom-3 inline-flex items-center gap-2 rounded-full border bg-background/80 py-1 pr-3 pl-1.5 text-muted-foreground text-xs shadow-xs delay-100",
							)}
						>
							<span className="rounded-full bg-orange-500 px-1.5 py-0.5 font-medium text-[10px] text-white uppercase tracking-wide">
								New
							</span>
							Public beta, now with 40+ tools
						</p>

						<h1
							className={cn(
								ENTER,
								"slide-in-from-bottom-4 mt-5 text-balance font-semibold text-4xl leading-[1.05] tracking-[-0.03em] delay-150 sm:text-5xl md:text-6xl",
							)}
							id="hero-03-title"
						>
							Every tool your agent needs, behind one API
						</h1>

						<p
							className={cn(
								ENTER,
								"slide-in-from-bottom-4 mt-5 max-w-lg text-balance text-base text-muted-foreground leading-relaxed delay-200 sm:text-lg",
							)}
						>
							Search, send, schedule and charge from a single endpoint. Relay
							handles auth, retries and rate limits, so your agent just calls.
						</p>

						<div
							className={cn(
								ENTER,
								"slide-in-from-bottom-4 mt-8 flex flex-wrap items-center justify-center gap-3 delay-300",
							)}
						>
							<Button
								className="h-11 px-5 text-[15px]"
								nativeButton={false}
								render={<a href={ctaHref} />}
								size="lg"
							>
								Get started
								<ArrowRight aria-hidden="true" className="size-4" />
							</Button>
							<Button
								className="h-11 px-5 text-[15px]"
								nativeButton={false}
								render={<a href={docsHref} />}
								size="lg"
								variant="outline"
							>
								Read the docs
							</Button>
						</div>

						<p
							className={cn(
								ENTER,
								"mt-4 text-muted-foreground text-xs delay-300",
							)}
						>
							Free for the first 10,000 calls each month.
						</p>
					</div>
				</div>
			</section>
		</>
	);
}

function CallCard({ tool, done }: { tool: OrbitTool; done: boolean }) {
	return (
		<figure
			aria-label="Example API call"
			className="w-full max-w-sm overflow-hidden rounded-xl border bg-card font-mono text-[12px] leading-relaxed shadow-lg ring-1 ring-foreground/5 sm:text-[13px]"
		>
			<div className="flex items-center justify-between border-b px-3.5 py-2 text-muted-foreground">
				<span>POST /v1/call</span>
				<span
					className={cn(
						"inline-flex items-center gap-1.5 transition-colors duration-200",
						done ? "text-emerald-600 dark:text-emerald-400" : "",
					)}
				>
					<span
						aria-hidden="true"
						className={cn(
							"size-1.5 rounded-full",
							done
								? "bg-emerald-500"
								: "animate-pulse bg-orange-500 motion-reduce:animate-none",
						)}
					/>
					{done ? `200 · ${tool.latencyMs}ms` : "pending"}
				</span>
			</div>
			<pre
				className="fade-in animate-in px-3.5 py-3 duration-300 motion-reduce:animate-none"
				key={tool.id}
			>
				<code>
					<span className="text-muted-foreground">{"{"}</span>
					{"\n  "}
					<span className="text-orange-600 dark:text-orange-400">"tool"</span>
					{": "}
					<span>"{tool.method}"</span>
					{",\n  "}
					<span className="text-orange-600 dark:text-orange-400">"args"</span>
					{": {"}
					{tool.args.map(([key, value], i) => (
						<span key={key}>
							{"\n    "}
							<span className="text-muted-foreground">{key}</span>
							{": "}
							{value}
							{i < tool.args.length - 1 ? "," : ""}
						</span>
					))}
					{"\n  }\n"}
					<span className="text-muted-foreground">{"}"}</span>
				</code>
			</pre>
		</figure>
	);
}

export default Hero03;
