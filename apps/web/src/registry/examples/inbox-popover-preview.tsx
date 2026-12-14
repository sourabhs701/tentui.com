"use client";

import { GitPullRequestIcon, RocketIcon } from "lucide-react";

import {
	type InboxItem,
	InboxPopover,
	InboxPopoverContent,
	InboxPopoverTrigger,
} from "@/registry/components/inbox-popover/inbox-popover";

function Avatar({
	initials,
	className,
}: {
	initials: string;
	className: string;
}) {
	return (
		<span
			className={`grid size-full place-items-center font-semibold text-[11px] text-white ${className}`}
		>
			{initials}
		</span>
	);
}

const ITEMS: InboxItem[] = [
	{
		id: "review",
		title: "Mira requested your review",
		body: "feat: animated inbox popover, 12 files changed. Mira left a note on the swipe thresholds and asked for a second look before Friday.",
		time: "2m",
		icon: (
			<Avatar
				initials="MO"
				className="bg-linear-to-br from-amber-400 to-rose-500"
			/>
		),
		actions: [{ label: "Review", onSelect: () => {} }],
	},
	{
		id: "deploy",
		title: "Production deploy finished",
		body: "web@4.2.0 is live in 38 seconds. No errors in the first 5 minutes.",
		time: "14m",
		icon: <RocketIcon className="text-emerald-600 dark:text-emerald-400" />,
	},
	{
		id: "merged",
		title: "Your pull request was merged",
		body: "fix: keep focus on the trigger after closing the menu.",
		time: "1h",
		icon: (
			<GitPullRequestIcon className="text-violet-600 dark:text-violet-400" />
		),
	},
	{
		id: "comment",
		title: "Jonas commented on Billing v2",
		body: "Looks good. Can we keep the old invoices page until the migration finishes?",
		time: "3h",
		read: true,
		icon: (
			<Avatar
				initials="JK"
				className="bg-linear-to-br from-sky-400 to-indigo-500"
			/>
		),
	},
	{
		id: "invite",
		title: "Ada invited you to Design Ops",
		body: "Join the workspace to see the shared component audits.",
		time: "Yesterday",
		read: true,
		icon: (
			<Avatar
				initials="AL"
				className="bg-linear-to-br from-emerald-400 to-teal-600"
			/>
		),
	},
];

/** Opens on load so the stack is the first thing you see. */
function InboxPopoverPreview({
	defaultOpen = true,
}: {
	defaultOpen?: boolean;
}) {
	return (
		<div className="flex w-full max-w-sm flex-col">
			<div className="flex items-center justify-between rounded-2xl border border-border/80 bg-card/60 px-3 py-2 shadow-xs">
				<div className="flex items-center gap-2">
					<span className="size-6 rounded-md bg-linear-to-br from-neutral-700 to-neutral-950 dark:from-neutral-200 dark:to-neutral-400" />
					<span className="font-semibold text-sm tracking-tight">Acme</span>
				</div>
				<InboxPopover defaultItems={ITEMS} defaultOpen={defaultOpen}>
					<InboxPopoverTrigger />
					<InboxPopoverContent />
				</InboxPopover>
			</div>
			{/* Room for the open stack, so it hangs inside the preview. */}
			<div aria-hidden="true" className="h-52" />
		</div>
	);
}

export default InboxPopoverPreview;
