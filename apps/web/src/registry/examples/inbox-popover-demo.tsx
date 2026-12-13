"use client";

import {
	CalendarIcon,
	CreditCardIcon,
	GitPullRequestIcon,
	MessageSquareIcon,
	RocketIcon,
	UserPlusIcon,
} from "lucide-react";
import { MotionConfig } from "motion/react";
import { type ReactNode, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	type InboxItem,
	InboxPopover,
	InboxPopoverContent,
	InboxPopoverTrigger,
} from "@/registry/components/inbox-popover/inbox-popover";

const SEED: Omit<InboxItem, "id">[] = [
	{
		title: "Mira requested your review",
		body: "feat: animated inbox popover, 12 files changed. Mira left a note on the swipe thresholds and asked for a second look before Friday.",
		time: "2m",
		icon: (
			<GitPullRequestIcon className="text-violet-600 dark:text-violet-400" />
		),
		actions: [{ label: "Review", onSelect: () => {} }],
	},
	{
		title: "Production deploy finished",
		body: "web@4.2.0 is live in 38 seconds. No errors in the first 5 minutes.",
		time: "14m",
		icon: <RocketIcon className="text-emerald-600 dark:text-emerald-400" />,
	},
	{
		title: "Jonas commented on Billing v2",
		body: "Looks good. Can we keep the old invoices page until the migration finishes?",
		time: "1h",
		icon: <MessageSquareIcon className="text-sky-600 dark:text-sky-400" />,
		actions: [{ label: "Reply", onSelect: () => {} }],
	},
	{
		title: "Your card ends in 4 days",
		body: "Update the payment method on file to keep the Pro plan active.",
		time: "Yesterday",
		icon: <CreditCardIcon className="text-amber-600 dark:text-amber-400" />,
		actions: [{ label: "Update", onSelect: () => {}, dismiss: true }],
	},
];

const ARRIVALS: Omit<InboxItem, "id">[] = [
	{
		title: "Ada invited you to Design Ops",
		body: "Join the workspace to see the shared component audits.",
		time: "now",
		icon: <UserPlusIcon className="text-teal-600 dark:text-teal-400" />,
		actions: [{ label: "Accept", onSelect: () => {}, dismiss: true }],
	},
	{
		title: "Standup moved to 10:30",
		body: "Priya moved the daily standup 30 minutes later for the rest of the week.",
		time: "now",
		icon: <CalendarIcon className="text-rose-600 dark:text-rose-400" />,
	},
];

function Segmented<T extends string>({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: T;
	options: readonly { value: T; label: string }[];
	onChange: (value: T) => void;
}) {
	return (
		<div
			role="group"
			aria-label={label}
			className="inline-flex items-center rounded-full border border-border/80 bg-muted/40 p-0.5"
		>
			{options.map((option) => (
				<button
					key={option.value}
					type="button"
					aria-pressed={value === option.value}
					onClick={() => onChange(option.value)}
					className={cn(
						"cursor-pointer rounded-full px-2.5 py-1 font-medium text-[11.5px] outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60",
						value === option.value
							? "bg-background text-foreground shadow-xs"
							: "text-muted-foreground hover:text-foreground",
					)}
				>
					{option.label}
				</button>
			))}
		</div>
	);
}

function Switch({
	label,
	checked,
	onChange,
}: {
	label: string;
	checked: boolean;
	onChange: (checked: boolean) => void;
}) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			onClick={() => onChange(!checked)}
			className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full py-1 pr-1 font-medium text-muted-foreground text-xs outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
		>
			<span
				aria-hidden="true"
				className={cn(
					"relative inline-flex h-4 w-7 shrink-0 rounded-full transition-colors duration-150",
					checked ? "bg-foreground" : "bg-muted-foreground/30",
				)}
			>
				<span
					className={cn(
						"absolute top-0.5 left-0.5 size-3 rounded-full bg-background shadow-xs transition-transform duration-150 ease-out",
						checked && "translate-x-3",
					)}
				/>
			</span>
			{label}
		</button>
	);
}

function DemoButton({
	onClick,
	children,
}: {
	onClick: () => void;
	children: ReactNode;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			className="inline-flex h-7 cursor-pointer items-center rounded-full border border-border/80 bg-background px-3 font-medium text-xs outline-none transition-[background-color,scale] duration-150 ease-out hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97]"
		>
			{children}
		</button>
	);
}

function seed() {
	return SEED.map((item, index) => ({ ...item, id: `seed-${index}` }));
}

function InboxPopoverDemo() {
	const [items, setItems] = useState<InboxItem[]>(seed);
	const [open, setOpen] = useState(false);
	const [layout, setLayout] = useState<"stack" | "list">("stack");
	const [swipeable, setSwipeable] = useState(true);
	const [loading, setLoading] = useState(false);
	const [reduced, setReduced] = useState(false);
	const [sound, setSound] = useState(false);
	const nextRef = useRef(0);
	const controlsRef = useRef<HTMLElement>(null);

	const add = () => {
		const n = nextRef.current++;
		const template = ARRIVALS[n % ARRIVALS.length] as Omit<InboxItem, "id">;
		setItems((list) => [{ ...template, id: `new-${n}` }, ...list]);
	};

	const allRead = items.length > 0 && items.every((item) => item.read);

	return (
		<MotionConfig reducedMotion={reduced ? "always" : "user"}>
			<div className="flex w-full max-w-sm flex-col gap-4 px-2 py-2 sm:px-0">
				<div className="flex h-14 items-center justify-between rounded-2xl border border-border/80 bg-card px-3 shadow-xs">
					<div className="flex items-center gap-2">
						<span className="size-6 rounded-md bg-linear-to-br from-neutral-700 to-neutral-950 dark:from-neutral-200 dark:to-neutral-400" />
						<span className="font-semibold text-sm tracking-tight">Acme</span>
					</div>
					<InboxPopover
						items={items}
						open={open}
						onOpenChange={(next, details) => {
							// The controls drive the inbox, so pressing them keeps it open.
							const target = details.event?.target as Node | null;
							if (!next && target && controlsRef.current?.contains(target)) {
								details.cancel();
								return;
							}
							setOpen(next);
						}}
						loading={loading}
						sound={sound}
						onDismiss={(id) =>
							setItems((list) => list.filter((item) => item.id !== id))
						}
						onReadChange={(id, read) =>
							setItems((list) =>
								list.map((item) => (item.id === id ? { ...item, read } : item)),
							)
						}
					>
						<InboxPopoverTrigger />
						<InboxPopoverContent layout={layout} swipeable={swipeable} />
					</InboxPopover>
				</div>

				{/* Room for the popover to open into, so it never covers the controls. */}
				<div aria-hidden="true" className="h-64" />

				<section
					ref={controlsRef}
					className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs"
				>
					<div className="flex items-center justify-between gap-3">
						<span className="font-medium text-muted-foreground text-xs">
							Layout
						</span>
						<Segmented
							label="Layout"
							value={layout}
							options={[
								{ value: "stack", label: "Stack" },
								{ value: "list", label: "List" },
							]}
							onChange={setLayout}
						/>
					</div>
					<div className="flex flex-wrap gap-2">
						<DemoButton onClick={add}>New notification</DemoButton>
						<DemoButton
							onClick={() =>
								setItems((list) =>
									list.map((item) => ({ ...item, read: !allRead })),
								)
							}
						>
							{allRead ? "Mark all unread" : "Mark all read"}
						</DemoButton>
						<DemoButton
							onClick={() => setItems((list) => (list.length ? [] : seed()))}
						>
							{items.length ? "Clear" : "Refill"}
						</DemoButton>
					</div>
					<div className="grid grid-cols-2 justify-items-start gap-x-4 gap-y-1.5">
						<Switch label="Swipe" checked={swipeable} onChange={setSwipeable} />
						<Switch label="Loading" checked={loading} onChange={setLoading} />
						<Switch
							label="Reduced motion"
							checked={reduced}
							onChange={setReduced}
						/>
						<Switch label="Sound" checked={sound} onChange={setSound} />
					</div>
				</section>
			</div>
		</MotionConfig>
	);
}

export default InboxPopoverDemo;
