"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import {
	PRESENCE_STATUSES,
	PresencePill,
	type PresencePillSize,
	type PresenceStatus,
} from "@/registry/components/presence-pills/presence-pills";

const STATUS_OPTIONS = PRESENCE_STATUSES.map((value) => ({
	value,
	label: value[0]?.toUpperCase() + value.slice(1),
}));

const SIZE_OPTIONS: { value: PresencePillSize; label: string }[] = [
	{ value: "sm", label: "SM" },
	{ value: "md", label: "MD" },
];

function Segmented<T extends string>({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: T;
	options: { value: T; label: string }[];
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
							: "text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground",
					)}
				>
					{option.label}
				</button>
			))}
		</div>
	);
}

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

function PresencePillsDemo() {
	const [status, setStatus] = useState<PresenceStatus>("online");
	const [size, setSize] = useState<PresencePillSize>("md");
	const [compact, setCompact] = useState(false);
	const [showLastSeen, setShowLastSeen] = useState(true);
	const [interactive, setInteractive] = useState(false);
	const [presses, setPresses] = useState(0);

	const pill = {
		status,
		size,
		subject: "Maya",
		lastSeen: showLastSeen ? "12 min ago" : undefined,
		onStatusChange: interactive
			? (next: PresenceStatus) => {
					setStatus(next);
					setPresses((count) => count + 1);
				}
			: undefined,
	};

	return (
		<div className="flex w-full max-w-lg flex-col gap-4 px-2 py-2 sm:px-0">
			<section className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
				<div className="flex flex-wrap items-center gap-2">
					<Segmented
						label="Status"
						value={status}
						options={STATUS_OPTIONS}
						onChange={setStatus}
					/>
					<Segmented
						label="Size"
						value={size}
						options={SIZE_OPTIONS}
						onChange={setSize}
					/>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<Toggle pressed={compact} onPressedChange={setCompact}>
						Compact
					</Toggle>
					<Toggle pressed={showLastSeen} onPressedChange={setShowLastSeen}>
						Last seen
					</Toggle>
					<Toggle pressed={interactive} onPressedChange={setInteractive}>
						Interactive
					</Toggle>
				</div>

				<div className="flex min-h-36 flex-col items-center justify-center gap-6">
					<div className="flex items-center gap-3">
						<span className="relative shrink-0">
							<span
								aria-hidden
								className="flex size-10 select-none items-center justify-center rounded-full bg-sky-500/15 font-semibold text-sky-700 text-xs dark:bg-sky-400/20 dark:text-sky-200"
							>
								MO
							</span>
							{compact ? (
								<PresencePill
									{...pill}
									compact
									className="absolute -right-0.5 -bottom-0.5 bg-card"
								/>
							) : null}
						</span>
						<span className="flex flex-col gap-1">
							<span className="font-medium text-foreground text-sm leading-none">
								Maya Okafor
							</span>
							{compact ? (
								<span className="text-muted-foreground text-xs leading-none">
									Design lead
								</span>
							) : (
								<PresencePill {...pill} />
							)}
						</span>
					</div>

					<div className="flex flex-wrap items-center justify-center gap-2">
						{PRESENCE_STATUSES.map((value) => (
							<PresencePill
								key={value}
								size={size}
								compact={compact}
								status={value}
								lastSeen={showLastSeen ? "2h" : undefined}
							/>
						))}
					</div>
				</div>

				<p className="min-h-4 text-center text-muted-foreground text-xs">
					{interactive
						? `Press Maya's status to cycle it. onStatusChange calls: ${presses}`
						: "Statuses are read-only. Turn on Interactive to cycle them by press."}
				</p>
			</section>
		</div>
	);
}

export default PresencePillsDemo;
