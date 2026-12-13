"use client";

import {
	motion,
	useAnimationFrame,
	useMotionValue,
	useReducedMotion,
} from "motion/react";
import type { Route } from "next";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ComponentPreviewMedia } from "@/components/component-preview-media";
import { IntentLink as Link } from "@/components/intent-link";
import { components } from "@/lib/components";
import { cn } from "@/lib/utils";

import { SoftButton } from "./soft-button";

// Order mixes shapes and colors so neighbouring cards read differently.
const SHOWCASE_ORDER = [
	"hold-to-confirm",
	"search-command",
	"stateful-button",
	"animated-tabs",
	"scribbled-text",
	"email-dock",
	"tailwindcss-buttons",
	"interactive-sprite",
	"theme-toggle",
	"component-sidebar",
	"copy-button",
	"tile-field",
	"peeping-button",
	"brand-context-menu",
	"animated-arrow",
];

const SHOWCASE_ITEMS = SHOWCASE_ORDER.flatMap((name) => {
	const component = components.find((item) => item.name === name);
	return component ? [component] : [];
});

const MARQUEE_SETS = [0, 1, 2] as const;
const PRIMARY_SET_INDEX = 1;
const EAGER_CARD_COUNT = 4;

const CARD_WIDTH = { mobile: 300, desktop: 420 } as const;
const CARD_GAP = 20;
const CARD_IMAGE_SIZES = "(max-width: 639px) 300px, 420px";
const STILL_WIDTH = 480;
const STILL_HEIGHT = 360;
const THEMES = ["light", "dark"] as const;

function themedStillUrl(base: string, theme: (typeof THEMES)[number]) {
	const queryIndex = base.indexOf("?");
	const path = queryIndex === -1 ? base : base.slice(0, queryIndex);
	const query = queryIndex === -1 ? "" : base.slice(queryIndex);
	return `${encodeURI(path)}-${theme}.webp${query}`;
}

function HeroCloneStill({
	component,
	eager = false,
}: {
	component: (typeof SHOWCASE_ITEMS)[number];
	eager?: boolean;
}) {
	const image = component.meta?.image;
	if (typeof image !== "string") return null;

	return THEMES.map((theme) => (
		<Image
			key={theme}
			src={themedStillUrl(image, theme)}
			alt=""
			width={STILL_WIDTH}
			height={STILL_HEIGHT}
			sizes={CARD_IMAGE_SIZES}
			loading={eager ? "eager" : "lazy"}
			fetchPriority={eager ? "high" : undefined}
			className={cn(
				"absolute inset-0 size-full object-cover",
				theme === "light" ? "block dark:hidden" : "hidden dark:block",
			)}
			unoptimized
		/>
	));
}

export function Hero({ blockCount }: { blockCount: number }) {
	const router = useRouter();
	const reduceMotion = useReducedMotion();
	const [isDragging, setIsDragging] = useState(false);
	const [hoveredKey, setHoveredKey] = useState<string | null>(null);
	const [oneSetWidth, setOneSetWidth] = useState(0);

	const baseVelocity = -28;
	const baseX = useMotionValue(0);
	const scrollVelocity = useRef(baseVelocity);
	const didDrag = useRef(false);

	useEffect(() => {
		const handleResize = () => {
			const cardWidth =
				window.innerWidth < 640 ? CARD_WIDTH.mobile : CARD_WIDTH.desktop;
			const width = (cardWidth + CARD_GAP) * SHOWCASE_ITEMS.length;
			setOneSetWidth(width);
			baseX.set(-width);
		};

		handleResize();
		window.addEventListener("resize", handleResize);
		return () => window.removeEventListener("resize", handleResize);
	}, [baseX]);

	useAnimationFrame((_t, delta) => {
		if (!oneSetWidth || isDragging) return;

		// Ease to a stop under the pointer so a card can be watched.
		const target = reduceMotion || hoveredKey !== null ? 0 : baseVelocity;
		scrollVelocity.current = scrollVelocity.current * 0.9 + target * 0.1;
		baseX.set(baseX.get() + scrollVelocity.current * (delta / 1000));

		const x = baseX.get();
		if (x <= -oneSetWidth * 2) baseX.set(x + oneSetWidth);
		else if (x > 0) baseX.set(x - oneSetWidth);
	});

	return (
		<section className="w-full overflow-hidden bg-background px-4 pt-12 pb-8 sm:px-6 lg:px-8">
			<div className="mx-auto max-w-6xl">
				{/* A CSS entrance, not motion's initial state: the copy is the LCP
				    element, and opacity 0 until hydration would delay it by seconds. */}
				<div className="motion-safe:fade-in-25 motion-safe:slide-in-from-bottom-5 max-w-4xl motion-safe:animate-in motion-safe:duration-600 motion-safe:ease-out">
					<h1 className="font-medium text-5xl text-foreground leading-[1.05] tracking-tight sm:text-[5rem]">
						Animated components <br className="hidden sm:block" />
						for shadcn/ui.
					</h1>
					<p className="mt-6 mb-10 max-w-2xl text-lg text-muted-foreground sm:text-xl">
						TentUI is a free, source-available library of {components.length}{" "}
						animated React and Next.js components and {blockCount} landing-page
						blocks, built with Tailwind CSS for developers shipping production
						UIs with shadcn/ui. Add any of them with the shadcn CLI, then
						customize the source.
					</p>
					<div className="flex flex-col gap-5 sm:flex-row sm:gap-3">
						<SoftButton href="/components">Browse Components</SoftButton>
						<SoftButton href="/blocks" variant="outline">
							Explore Blocks
						</SoftButton>
					</div>
				</div>
			</div>

			{/* Infinite carousel of live component previews */}
			<div className="relative -mx-4 mt-16 overflow-hidden py-10 [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)] sm:-mx-6 lg:-mx-8">
				<motion.div
					className="flex cursor-grab active:cursor-grabbing"
					style={{ x: baseX, gap: CARD_GAP }}
					drag="x"
					onPointerDownCapture={() => {
						didDrag.current = false;
					}}
					onDragStart={() => {
						didDrag.current = true;
						setIsDragging(true);
					}}
					onDragEnd={(_event, info) => {
						setIsDragging(false);
						scrollVelocity.current = info.velocity.x;
					}}
					dragElastic={0.05}
					dragMomentum={false}
				>
					{MARQUEE_SETS.map((setIndex) => {
						const isPrimarySet = setIndex === PRIMARY_SET_INDEX;

						return (
							<div
								key={setIndex}
								aria-hidden={isPrimarySet ? undefined : true}
								className="flex shrink-0"
								style={{ gap: CARD_GAP }}
							>
								{SHOWCASE_ITEMS.map((component, itemIndex) => {
									const cardKey = `${setIndex}-${component.name}`;
									const href = `/components/${component.name}` as Route;
									const isInitialVisible =
										setIndex === 0 && itemIndex < EAGER_CARD_COUNT;

									return (
										<motion.div
											key={cardKey}
											className="w-[300px] shrink-0 select-none sm:w-[420px]"
											animate={
												hoveredKey === cardKey
													? { scale: 1.03, rotateX: -8, y: -12 }
													: { scale: 1, rotateX: 0, y: 0 }
											}
											transition={{ duration: 0.3, ease: "backOut" }}
											onMouseEnter={() => setHoveredKey(cardKey)}
											onMouseLeave={() => setHoveredKey(null)}
											style={{ transformPerspective: 1000 }}
										>
											{isPrimarySet ? (
												<Link
													href={href}
													aria-label={component.title ?? component.name}
													draggable={false}
													onClick={(event) => {
														if (didDrag.current) event.preventDefault();
													}}
													className="flex flex-col rounded-[22px] border bg-muted p-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.35)] outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
												>
													<div className="relative aspect-4/3 w-full overflow-hidden rounded-[18px] border bg-background">
														<ComponentPreviewMedia
															component={component}
															sizes={CARD_IMAGE_SIZES}
														/>
													</div>
												</Link>
											) : (
												<div
													tabIndex={-1}
													onClick={() => {
														if (!didDrag.current) router.push(href);
													}}
													className="flex cursor-pointer flex-col rounded-[22px] border bg-muted p-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.35)] outline-none transition-colors hover:bg-accent"
												>
													<div className="relative aspect-4/3 w-full overflow-hidden rounded-[18px] border bg-background">
														<HeroCloneStill
															component={component}
															eager={isInitialVisible}
														/>
													</div>
												</div>
											)}
										</motion.div>
									);
								})}
							</div>
						);
					})}
				</motion.div>
			</div>
		</section>
	);
}
