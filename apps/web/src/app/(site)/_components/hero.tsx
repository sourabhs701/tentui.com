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
const EAGER_CARD_COUNT = 5;

const CARD_WIDTH = { mobile: 280, desktop: 340 } as const;
const CARD_GAP = 16;
const CARD_IMAGE_SIZES = "(max-width: 639px) 280px, 340px";
const STILL_WIDTH = 480;
const STILL_HEIGHT = 360;
const THEMES = ["light", "dark"] as const;

const HERO_BUTTON =
	"inline-flex h-11 items-center justify-center rounded-lg px-5 font-medium text-[15px] outline-none transition-[background-color,transform] duration-150 ease-out-strong focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.97] motion-reduce:active:scale-100";
const CARD_FRAME =
	"relative aspect-4/3 w-full overflow-hidden rounded-xl border bg-background transition-colors duration-150 group-hover/card:border-foreground/25 group-focus-visible/card:border-ring group-focus-visible/card:ring-2 group-focus-visible/card:ring-ring/40";
const CARD_CAPTION = "mt-3 block font-medium text-sm";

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

export function Hero() {
	const router = useRouter();
	const reduceMotion = useReducedMotion();
	const [isDragging, setIsDragging] = useState(false);
	const [hoveredKey, setHoveredKey] = useState<string | null>(null);
	const [oneSetWidth, setOneSetWidth] = useState(0);

	const baseVelocity = -28;
	const baseX = useMotionValue(0);
	const scrollVelocity = useRef(baseVelocity);
	const didDrag = useRef(false);
	const copyRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const handleResize = () => {
			const cardWidth =
				window.innerWidth < 640 ? CARD_WIDTH.mobile : CARD_WIDTH.desktop;
			const width = (cardWidth + CARD_GAP) * SHOWCASE_ITEMS.length;
			// Start the first card on the copy's left edge, not the viewport's:
			// flush at x=0 its caption sat inside the edge fade and read clipped.
			const copy = copyRef.current;
			const inset = copy
				? copy.getBoundingClientRect().left +
					Number.parseFloat(getComputedStyle(copy).paddingLeft)
				: 0;
			setOneSetWidth(width);
			baseX.set(-width + inset);
		};

		handleResize();
		window.addEventListener("resize", handleResize);
		return () => window.removeEventListener("resize", handleResize);
	}, [baseX]);

	// The marquee starts at cruising speed; with reduced motion it never starts.
	useEffect(() => {
		if (reduceMotion) scrollVelocity.current = 0;
	}, [reduceMotion]);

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
		<section className="w-full overflow-hidden pt-16 sm:pt-24">
			{/* No entrance animation: the copy is the LCP element. */}
			<div ref={copyRef} className="site-container">
				<h1 className="max-w-4xl text-balance font-semibold text-[2.5rem] leading-[1.05] tracking-[-0.035em] sm:text-6xl sm:leading-none lg:text-7xl">
					Animated components <br className="hidden sm:block" />
					for shadcn/ui.
				</h1>
				<p className="mt-6 max-w-[30rem] text-pretty text-lg text-muted-foreground leading-7">
					Hand-tuned interactions you add with one command and make your own.
				</p>
				<div className="mt-8 flex flex-col gap-3 sm:flex-row">
					<Link
						href="/components"
						className={cn(
							HERO_BUTTON,
							"bg-primary text-primary-foreground hover:bg-[color-mix(in_oklch,var(--primary),black_8%)]",
						)}
					>
						Browse components
					</Link>
					<Link
						href="/blocks"
						className={cn(HERO_BUTTON, "border bg-background hover:bg-muted")}
					>
						Browse blocks
					</Link>
				</div>
			</div>

			{/* Infinite carousel of component previews. Hover or focus slows it to
			    a stop; the cards themselves stay still. */}
			<div className="mt-16 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_1rem,black_calc(100%-1rem),transparent)] sm:mt-20 sm:[mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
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
									const title = component.title ?? component.name;
									const isInitialVisible =
										setIndex === 0 && itemIndex < EAGER_CARD_COUNT;

									return (
										<div
											key={cardKey}
											className="w-[280px] shrink-0 select-none sm:w-[340px]"
											onMouseEnter={() => setHoveredKey(cardKey)}
											onMouseLeave={() => setHoveredKey(null)}
										>
											{isPrimarySet ? (
												<Link
													href={href}
													draggable={false}
													onFocus={() => setHoveredKey(cardKey)}
													onBlur={() => setHoveredKey(null)}
													onClick={(event) => {
														if (didDrag.current) event.preventDefault();
													}}
													className="group/card block rounded-xl outline-none"
												>
													<div className={CARD_FRAME}>
														<ComponentPreviewMedia
															component={component}
															sizes={CARD_IMAGE_SIZES}
														/>
													</div>
													<span className={CARD_CAPTION}>{title}</span>
												</Link>
											) : (
												<div
													onClick={() => {
														if (!didDrag.current) router.push(href);
													}}
													className="group/card block cursor-pointer"
												>
													<div className={CARD_FRAME}>
														<HeroCloneStill
															component={component}
															eager={isInitialVisible}
														/>
													</div>
													<span className={CARD_CAPTION}>{title}</span>
												</div>
											)}
										</div>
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
