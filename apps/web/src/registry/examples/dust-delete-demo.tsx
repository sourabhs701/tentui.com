"use client";

import { RotateCcwIcon, XIcon } from "lucide-react";
import { MotionConfig } from "motion/react";
import { useId, useState } from "react";

import { cn } from "@/lib/utils";
import {
	DustDelete,
	DustDeleteTrigger,
} from "@/registry/components/dust-delete/dust-delete";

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

function GrainSlider({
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
				Max grains
			</label>
			<input
				id={id}
				type="range"
				min={150}
				max={4000}
				step={50}
				value={value}
				onChange={(event) => onChange(Number(event.target.value))}
				className="h-1 w-full cursor-pointer accent-foreground"
			/>
			<output
				htmlFor={id}
				className="w-9 shrink-0 text-right font-mono text-muted-foreground text-xs tabular-nums"
			>
				{value}
			</output>
		</div>
	);
}

interface Notice {
	id: string;
	from: string;
	initials: string;
	tone: string;
	text: string;
	when: string;
}

const notices: Notice[] = [
	{
		id: "maya",
		from: "Maya Chen",
		initials: "MC",
		tone: "from-rose-500 to-orange-400",
		text: "Left 3 comments on Onboarding v2",
		when: "2m",
	},
	{
		id: "deploy",
		from: "Deploy bot",
		initials: "DB",
		tone: "from-emerald-500 to-teal-400",
		text: "Production deploy finished in 48s",
		when: "14m",
	},
	{
		id: "leo",
		from: "Leo Park",
		initials: "LP",
		tone: "from-blue-600 to-violet-500",
		text: "Shared Q1 roadmap.fig with you",
		when: "1h",
	},
	{
		id: "billing",
		from: "Billing",
		initials: "B",
		tone: "from-amber-500 to-yellow-400",
		text: "Your invoice for December is ready",
		when: "3h",
	},
];

const tags = ["design", "motion", "react", "shadcn", "tailwind"];

function NoticeCard({ notice }: { notice: Notice }) {
	return (
		<div className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card p-3 shadow-xs">
			<span
				aria-hidden
				className={cn(
					"grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br font-semibold text-[12px] text-white",
					notice.tone,
				)}
			>
				{notice.initials}
			</span>
			<div className="grid min-w-0 flex-1 gap-0.5">
				<p className="flex items-baseline gap-2 font-medium text-[13.5px] leading-5">
					<span className="truncate">{notice.from}</span>
					<span className="shrink-0 font-normal text-muted-foreground text-xs tabular-nums">
						{notice.when}
					</span>
				</p>
				<p className="text-[13px] text-muted-foreground leading-5">
					{notice.text}
				</p>
			</div>
			<DustDeleteTrigger
				aria-label={`Dismiss notification from ${notice.from}`}
				className="-mt-0.5 -mr-0.5 grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground"
			>
				<XIcon className="size-4" />
			</DustDeleteTrigger>
		</div>
	);
}

function DustDeleteDemo() {
	const [undo, setUndo] = useState(true);
	const [sound, setSound] = useState(false);
	const [fromRight, setFromRight] = useState(false);
	const [reduceMotion, setReduceMotion] = useState(false);
	const [grains, setGrains] = useState(2400);
	const [items, setItems] = useState(notices);
	const [chips, setChips] = useState(tags);
	const [archived, setArchived] = useState(false);
	const [lastEvent, setLastEvent] = useState("");

	const shared = {
		reverse: undo,
		sound,
		from: fromRight ? ("right" as const) : ("left" as const),
		maxParticles: grains,
	};

	return (
		<MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>
			<div className="flex w-full max-w-md flex-col gap-4 px-2 py-2 sm:px-0">
				<section className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
					<div className="flex flex-wrap items-center gap-2">
						<Toggle pressed={undo} onPressedChange={setUndo}>
							Undo window
						</Toggle>
						<Toggle pressed={sound} onPressedChange={setSound}>
							Sound
						</Toggle>
						<Toggle pressed={fromRight} onPressedChange={setFromRight}>
							From right
						</Toggle>
						<Toggle pressed={reduceMotion} onPressedChange={setReduceMotion}>
							Reduced motion
						</Toggle>
					</div>
					<GrainSlider value={grains} onChange={setGrains} />

					<div className="flex min-h-[19.5rem] flex-col gap-2">
						<ul aria-label="Notifications" className="flex flex-col gap-2">
							{items.map((notice) => (
								<DustDelete
									as="li"
									key={notice.id}
									{...shared}
									announce={`Dismissed notification from ${notice.from}`}
									deletedLabel={`Dismissed ${notice.from}`}
									onDeleted={() => {
										setItems((current) =>
											current.filter((item) => item.id !== notice.id),
										);
										setLastEvent(`onDeleted: ${notice.id}`);
									}}
								>
									<NoticeCard notice={notice} />
								</DustDelete>
							))}
						</ul>
						{items.length < notices.length && (
							<button
								type="button"
								onClick={() => setItems(notices)}
								className="inline-flex h-8 cursor-pointer items-center gap-1.5 self-start rounded-lg px-2.5 font-medium text-muted-foreground text-xs outline-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground"
							>
								<RotateCcwIcon className="size-3.5" />
								Reset notifications
							</button>
						)}
					</div>

					<div className="flex flex-col gap-2.5 border-border/70 border-t pt-4">
						<p className="font-medium text-muted-foreground text-xs">
							Click a tag to remove it (collapses sideways)
						</p>
						<ul aria-label="Tags" className="flex min-h-7 flex-wrap gap-1.5">
							{chips.map((tag) => (
								<DustDelete
									as="li"
									key={tag}
									{...shared}
									reverse={false}
									collapse="width"
									triggerOnClick
									announce={`Removed tag ${tag}`}
									onDeleted={() => {
										setChips((current) => current.filter((t) => t !== tag));
										setLastEvent(`onDeleted: #${tag}`);
									}}
								>
									<button
										type="button"
										aria-label={`Remove tag ${tag}`}
										className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-border/80 bg-background px-2.5 font-medium text-xs outline-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid"
									>
										<span className="text-muted-foreground">#</span>
										{tag}
									</button>
								</DustDelete>
							))}
							{chips.length === 0 && (
								<li>
									<button
										type="button"
										onClick={() => setChips(tags)}
										className="h-7 cursor-pointer rounded-full px-2.5 font-medium text-muted-foreground text-xs outline-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground"
									>
										Reset tags
									</button>
								</li>
							)}
						</ul>
					</div>

					<div className="flex flex-col gap-2.5 border-border/70 border-t pt-4">
						<div className="flex items-center justify-between gap-3">
							<p className="font-medium text-muted-foreground text-xs">
								Controlled: <code className="font-mono">deleted</code> ={" "}
								<code className="font-mono">{String(archived)}</code>
							</p>
							<button
								type="button"
								onClick={() => setArchived((value) => !value)}
								className="h-7 cursor-pointer rounded-lg border border-border/80 bg-background px-2.5 font-medium text-xs outline-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted"
							>
								{archived ? "Bring it back" : "Archive"}
							</button>
						</div>
						<div className="min-h-[4.5rem]">
							<DustDelete
								{...shared}
								reverse={false}
								deleted={archived}
								onDeletedChange={setArchived}
								onDeleted={() => setLastEvent("onDeleted: weekly-digest")}
							>
								<div className="rounded-2xl border border-border/70 bg-gradient-to-br from-muted/70 to-card p-3 shadow-xs">
									<p className="font-medium text-[13.5px] leading-5">
										Weekly digest
									</p>
									<p className="text-[13px] text-muted-foreground leading-5">
										12 new components, 3 guides, and the changelog.
									</p>
								</div>
							</DustDelete>
						</div>
					</div>

					<p className="min-h-4 font-mono text-[11px] text-muted-foreground">
						{lastEvent ||
							(undo
								? "Delete a card, then press Undo or ⌘/Ctrl+Z."
								: "Delete a card.")}
					</p>
				</section>
			</div>
		</MotionConfig>
	);
}

export default DustDeleteDemo;
