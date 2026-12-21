"use client";

import { MotionConfig } from "motion/react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import { SwipeCards } from "@/registry/components/swipe-cards/swipe-cards";
import {
	PhoneScreen,
	TripCard,
	trips,
} from "@/registry/examples/swipe-cards-preview";

const cards = trips.slice(0, 6);

function Toggle({
	pressed,
	onPressedChange,
	children,
}: {
	pressed: boolean;
	onPressedChange: (pressed: boolean) => void;
	children: string;
}) {
	return (
		<button
			type="button"
			aria-pressed={pressed}
			onClick={() => onPressedChange(!pressed)}
			className={cn(
				"cursor-pointer rounded-full px-3 py-1.5 font-medium text-xs outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring",
				pressed
					? "bg-foreground text-background"
					: "bg-muted text-muted-foreground hover:text-foreground",
			)}
		>
			{children}
		</button>
	);
}

function SwipeCardsDemo() {
	const [index, setIndex] = useState(0);
	/** Every decision so far, so Undo can take back exactly the last one. */
	const [history, setHistory] = useState<{ index: number; saved: boolean }[]>(
		[],
	);
	const [loop, setLoop] = useState(false);
	const [sound, setSound] = useState(false);
	const [reduceMotion, setReduceMotion] = useState(false);

	const done = index >= cards.length;
	const saved = [
		...new Set(history.filter((d) => d.saved).map((d) => d.index)),
	];
	const restart = () => {
		setIndex(0);
		setHistory([]);
	};

	return (
		<MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>
			<div className="flex w-full flex-col items-center gap-6 sm:py-10">
				<PhoneScreen>
					<SwipeCards
						label="Trip ideas"
						likeLabel="Save"
						nopeLabel="Skip"
						index={index}
						onIndexChange={setIndex}
						loop={loop}
						sound={sound}
						className="h-full"
						onSwipe={(direction, i) =>
							setHistory((current) => [
								...current,
								{ index: i, saved: direction === "right" },
							])
						}
						onUndo={() => setHistory((current) => current.slice(0, -1))}
						empty={
							<div className="flex flex-col items-center">
								{saved.length > 0 ? (
									<div className="mb-6 flex -space-x-5">
										{saved.slice(-4).map((i, at) => (
											// biome-ignore lint/performance/noImgElement: registry examples stay framework-agnostic
											<img
												key={cards[i].id}
												src={cards[i].image}
												alt={cards[i].place}
												style={{ rotate: `${at % 2 ? 5 : -5}deg` }}
												className="h-24 w-18 rounded-2xl object-cover shadow-black/50 shadow-lg ring-2 ring-black"
											/>
										))}
									</div>
								) : null}
								<p className="font-bold text-3xl tracking-[-0.02em]">
									{saved.length > 0
										? `${saved.length} ${saved.length === 1 ? "trip" : "trips"} saved`
										: "Nothing saved yet"}
								</p>
								<p className="mt-2 text-[17px] text-white/60">
									Undo to rethink the last one.
								</p>
								<button
									type="button"
									onClick={restart}
									className="mt-6 h-11 cursor-pointer rounded-full bg-white px-5 font-semibold text-[15px] text-black outline-none transition-[scale] duration-150 focus-visible:outline-3 focus-visible:outline-white focus-visible:outline-offset-3 active:scale-[0.97]"
								>
									Start over
								</button>
							</div>
						}
					>
						{cards.map((trip) => (
							<TripCard key={trip.id} trip={trip} />
						))}
					</SwipeCards>

					{/* Your own chrome floats over the deck and lets drags through. */}
					<div
						aria-hidden
						className={cn(
							"pointer-events-none absolute inset-x-0 top-0 flex gap-1 bg-linear-to-b from-black/40 to-transparent px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-12 transition-opacity duration-200",
							done && "opacity-0",
						)}
					>
						{cards.map((trip, i) => (
							<span
								key={trip.id}
								className={cn(
									"h-1 flex-1 rounded-full transition-[background-color] duration-200",
									i <= index ? "bg-white" : "bg-white/35",
								)}
							/>
						))}
					</div>
				</PhoneScreen>

				<div className="flex flex-wrap justify-center gap-1.5">
					<Toggle
						pressed={loop}
						onPressedChange={(next) => {
							setLoop(next);
							// Past the last card there is nothing to loop from: start over.
							if (next && done) restart();
						}}
					>
						Loop
					</Toggle>
					<Toggle pressed={sound} onPressedChange={setSound}>
						Sound
					</Toggle>
					<Toggle pressed={reduceMotion} onPressedChange={setReduceMotion}>
						Reduced motion
					</Toggle>
				</div>
			</div>
		</MotionConfig>
	);
}

export default SwipeCardsDemo;
