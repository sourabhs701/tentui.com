"use client";

import { MotionConfig } from "motion/react";
import { useId, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	SwipeCards,
	type SwipeCardsHandle,
} from "@/registry/components/swipe-cards/swipe-cards";
import { TripCard, trips } from "@/registry/examples/swipe-cards-preview";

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
				"cursor-pointer rounded-full border border-border/80 px-2.5 py-1 font-medium text-[11.5px] outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60",
				pressed
					? "bg-foreground text-background"
					: "bg-muted/40 text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground",
			)}
		>
			{children}
		</button>
	);
}

function CountSlider({
	value,
	onChange,
}: {
	value: number;
	onChange: (value: number) => void;
}) {
	const id = useId();
	return (
		<div className="flex items-center gap-3">
			<label
				htmlFor={id}
				className="shrink-0 font-medium text-muted-foreground text-xs"
			>
				Cards
			</label>
			<input
				id={id}
				type="range"
				min={3}
				max={trips.length}
				step={1}
				value={value}
				onChange={(event) => onChange(Number(event.target.value))}
				className="h-1 w-full cursor-pointer accent-foreground"
			/>
			<output
				htmlFor={id}
				className="w-4 shrink-0 text-right font-mono text-muted-foreground text-xs tabular-nums"
			>
				{value}
			</output>
		</div>
	);
}

const outlineButton =
	"cursor-pointer rounded-full border border-border bg-background px-3 py-1.5 font-medium text-xs outline-none transition-[background-color,opacity] duration-150 [-webkit-tap-highlight-color:transparent] hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-40";

function SwipeCardsDemo() {
	const deck = useRef<SwipeCardsHandle>(null);
	const [count, setCount] = useState(5);
	const [loop, setLoop] = useState(false);
	const [controlled, setControlled] = useState(true);
	const [builtInControls, setBuiltInControls] = useState(true);
	const [sound, setSound] = useState(false);
	const [reduceMotion, setReduceMotion] = useState(false);
	const [index, setIndex] = useState(0);
	const [liked, setLiked] = useState<string[]>([]);
	const [lastEvent, setLastEvent] = useState("");

	const cards = trips.slice(0, count);
	const done = !loop && index >= count;

	return (
		<MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>
			<div className="flex w-full max-w-lg flex-col gap-4 px-2 py-2 sm:px-0">
				<section className="flex flex-col gap-5 overflow-hidden rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
					<div className="flex flex-wrap items-center gap-2">
						<Toggle pressed={loop} onPressedChange={setLoop}>
							Loop
						</Toggle>
						<Toggle
							pressed={controlled}
							onPressedChange={(next) => {
								setControlled(next);
								setIndex(0);
								setLiked([]);
								setLastEvent("");
							}}
						>
							Controlled
						</Toggle>
						<Toggle
							pressed={builtInControls}
							onPressedChange={setBuiltInControls}
						>
							Built-in buttons
						</Toggle>
						<Toggle pressed={sound} onPressedChange={setSound}>
							Sound
						</Toggle>
						<Toggle pressed={reduceMotion} onPressedChange={setReduceMotion}>
							Reduced motion
						</Toggle>
					</div>
					<CountSlider
						value={count}
						onChange={(next) => {
							setCount(next);
							setIndex(0);
							setLiked([]);
							setLastEvent("");
						}}
					/>

					<div className="flex flex-col items-center gap-4 pt-2 pb-1">
						<SwipeCards
							// A new deck when the count or mode changes, so both start fresh.
							key={`${count}-${controlled}`}
							ref={deck}
							label="Trip ideas"
							loop={loop}
							sound={sound}
							controls={builtInControls}
							deckClassName="w-56 sm:w-60"
							{...(controlled
								? { index, onIndexChange: setIndex }
								: { defaultIndex: 0, onIndexChange: setIndex })}
							onSwipe={(direction, i) => {
								setLastEvent(`onSwipe("${direction}", ${i})`);
								if (direction === "right") {
									setLiked((current) => [...current, cards[i].place]);
								}
							}}
							onUndo={(i) => {
								setLastEvent(`onUndo(${i})`);
								setLiked((current) =>
									current.at(-1) === cards[i].place
										? current.slice(0, -1)
										: current,
								);
							}}
							empty={
								<div className="flex flex-col items-center gap-1.5">
									<p className="font-medium text-foreground">
										That's every trip.
									</p>
									<p>
										{liked.length > 0
											? `You liked ${liked.length}. Undo to rethink one.`
											: "Undo to bring one back."}
									</p>
								</div>
							}
						>
							{cards.map((trip) => (
								<TripCard key={trip.id} trip={trip} />
							))}
						</SwipeCards>

						{/* Your own controls through the ref: the same fling as a drag. */}
						<div className="flex items-center gap-2">
							<button
								type="button"
								className={outlineButton}
								onClick={() => deck.current?.undo()}
							>
								Prev (undo)
							</button>
							<button
								type="button"
								className={outlineButton}
								disabled={done}
								onClick={() => deck.current?.swipe("left")}
							>
								Next (pass)
							</button>
							<button
								type="button"
								className={outlineButton}
								disabled={done}
								onClick={() => deck.current?.swipe("right")}
							>
								Next (like)
							</button>
						</div>
					</div>

					<p className="min-h-4 text-center font-mono text-[11px] text-muted-foreground">
						{`index: ${index}`}
						{lastEvent ? ` · ${lastEvent}` : ""}
					</p>
				</section>
			</div>
		</MotionConfig>
	);
}

export default SwipeCardsDemo;
