"use client";

import { ArrowLeftIcon, ArrowRightIcon, Undo2Icon } from "lucide-react";
import { MotionConfig } from "motion/react";
import { useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	SwipeCards,
	type SwipeCardsHandle,
} from "@/registry/components/swipe-cards/swipe-cards";
import { TripCard, trips } from "@/registry/examples/swipe-cards-preview";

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

const textButton =
	"flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 font-medium text-sm outline-none transition-[background-color,opacity,scale] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40";

function SwipeCardsDemo() {
	const deck = useRef<SwipeCardsHandle>(null);
	const [index, setIndex] = useState(0);
	/** Every decision so far, so Undo can take back exactly the last one. */
	const [history, setHistory] = useState<{ index: number; saved: boolean }[]>(
		[],
	);
	const [loop, setLoop] = useState(false);
	const [ownButtons, setOwnButtons] = useState(false);
	const [sound, setSound] = useState(false);
	const [reduceMotion, setReduceMotion] = useState(false);

	const done = index >= cards.length;
	const saved = [
		...new Set(history.filter((d) => d.saved).map((d) => d.index)),
	];

	return (
		<MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>
			<div className="flex w-full max-w-sm flex-col items-center gap-8 py-8">
				<div className="flex h-9 w-full items-center justify-between">
					<div>
						<p className="font-semibold text-sm">Where to next?</p>
						<p className="text-muted-foreground text-xs tabular-nums">
							{done
								? "All trips reviewed"
								: `Trip ${index + 1} of ${cards.length}`}
						</p>
					</div>
					{saved.length > 0 ? (
						<div className="flex items-center gap-2.5">
							<div className="flex -space-x-2">
								{saved.slice(-3).map((i) => (
									// biome-ignore lint/performance/noImgElement: registry examples stay framework-agnostic
									<img
										key={cards[i].id}
										src={cards[i].image}
										alt=""
										className="size-8 rounded-full object-cover ring-2 ring-background"
									/>
								))}
							</div>
							<p className="text-muted-foreground text-xs tabular-nums">
								{saved.length} saved
							</p>
						</div>
					) : null}
				</div>

				<SwipeCards
					ref={deck}
					label="Trip ideas"
					likeLabel="Save"
					nopeLabel="Skip"
					index={index}
					onIndexChange={setIndex}
					loop={loop}
					sound={sound}
					controls={!ownButtons}
					deckClassName="w-68"
					onSwipe={(direction, i) =>
						setHistory((current) => [
							...current,
							{ index: i, saved: direction === "right" },
						])
					}
					onUndo={() => setHistory((current) => current.slice(0, -1))}
					empty={
						<div className="flex flex-col items-center gap-1">
							<p className="font-semibold text-base text-foreground">
								{saved.length > 0
									? `${saved.length} ${saved.length === 1 ? "trip" : "trips"} saved`
									: "Nothing saved yet"}
							</p>
							<p>Undo to rethink the last one.</p>
						</div>
					}
				>
					{cards.map((trip) => (
						<TripCard key={trip.id} trip={trip} />
					))}
				</SwipeCards>

				{/* Your own controls through the ref: the same fling as a drag. */}
				{ownButtons ? (
					<div className="flex h-14 items-center gap-2">
						<button
							type="button"
							disabled={done}
							onClick={() => deck.current?.swipe("left")}
							className={cn(textButton, "bg-muted hover:bg-muted/70")}
						>
							<ArrowLeftIcon className="size-4" aria-hidden />
							Skip
						</button>
						<button
							type="button"
							aria-label="Undo"
							disabled={history.length === 0}
							onClick={() => deck.current?.undo()}
							className={cn(
								textButton,
								"w-10 justify-center px-0 text-muted-foreground hover:bg-muted",
							)}
						>
							<Undo2Icon className="size-4" aria-hidden />
						</button>
						<button
							type="button"
							disabled={done}
							onClick={() => deck.current?.swipe("right")}
							className={cn(
								textButton,
								"bg-foreground text-background hover:bg-foreground/90",
							)}
						>
							Save
							<ArrowRightIcon className="size-4" aria-hidden />
						</button>
					</div>
				) : null}

				<div className="flex flex-wrap justify-center gap-1.5">
					<Toggle
						pressed={loop}
						onPressedChange={(next) => {
							setLoop(next);
							// Past the last card there is nothing to loop from: start over.
							if (next && done) {
								setIndex(0);
								setHistory([]);
							}
						}}
					>
						Loop
					</Toggle>
					<Toggle pressed={ownButtons} onPressedChange={setOwnButtons}>
						Own buttons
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
