"use client";

import { ArchiveIcon, Trash2Icon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	PopConfirm,
	type PopConfirmSide,
	type PopConfirmVariant,
} from "@/registry/components/pop-confirm/pop-confirm";

const SIDES = [
	{ value: "top", label: "Top" },
	{ value: "bottom", label: "Bottom" },
	{ value: "left", label: "Left" },
	{ value: "right", label: "Right" },
] as const satisfies readonly { value: PopConfirmSide; label: string }[];

const VARIANTS = [
	{ value: "destructive", label: "Destructive" },
	{ value: "default", label: "Default" },
] as const satisfies readonly { value: PopConfirmVariant; label: string }[];

const ACTIONS = {
	destructive: {
		title: "Delete project?",
		description:
			"tentui-web and all of its deployments will be removed. This cannot be undone.",
		confirmLabel: "Delete",
		trigger: "Delete project",
		done: "Project deleted",
		Icon: Trash2Icon,
	},
	default: {
		title: "Archive project?",
		description:
			"tentui-web will be hidden from the dashboard. You can restore it any time.",
		confirmLabel: "Archive",
		trigger: "Archive project",
		done: "Project archived",
		Icon: ArchiveIcon,
	},
} as const;

const ASYNC_DELAY_MS = 1200;

function wait(ms: number) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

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
	// Pressing this while the popover is open is also an outside press, and the
	// popover closes before React sees the press. A window capture listener runs
	// first, so it records the state the switch had when it was pressed.
	const ref = useRef<HTMLButtonElement>(null);
	const checkedRef = useRef(checked);
	const pressedFrom = useRef<boolean | null>(null);

	useEffect(() => {
		checkedRef.current = checked;
	}, [checked]);

	useEffect(() => {
		const onPointerDown = (event: PointerEvent) => {
			if (ref.current?.contains(event.target as Node)) {
				pressedFrom.current = checkedRef.current;
			}
		};
		window.addEventListener("pointerdown", onPointerDown, true);
		return () => window.removeEventListener("pointerdown", onPointerDown, true);
	}, []);

	return (
		<button
			ref={ref}
			type="button"
			role="switch"
			aria-checked={checked}
			onClick={() => {
				onChange(!(pressedFrom.current ?? checked));
				pressedFrom.current = null;
			}}
			className="inline-flex cursor-pointer items-center gap-2 rounded-full py-1 pr-1 font-medium text-muted-foreground text-xs outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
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

function PopConfirmDemo() {
	const [side, setSide] = useState<PopConfirmSide>("top");
	const [variant, setVariant] = useState<PopConfirmVariant>("destructive");
	const [async, setAsync] = useState(true);
	const [open, setOpen] = useState(false);
	const [status, setStatus] = useState("Nothing confirmed yet");

	const action = ACTIONS[variant];
	const ActionIcon = action.Icon;

	return (
		<div className="flex w-full max-w-sm flex-col gap-4 px-2 py-2 sm:px-0">
			<div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-2xl border border-border/80 bg-card p-6 text-card-foreground shadow-xs">
				<PopConfirm
					open={open}
					onOpenChange={setOpen}
					side={side}
					title={action.title}
					description={action.description}
					confirmLabel={action.confirmLabel}
					confirmVariant={variant}
					onConfirm={async () => {
						if (async) await wait(ASYNC_DELAY_MS);
						setStatus(action.done);
					}}
					onCancel={() => setStatus("Cancelled")}
				>
					<button
						type="button"
						className={cn(
							"inline-flex h-9 cursor-pointer select-none items-center gap-2 rounded-lg border px-3.5 font-medium text-sm outline-none transition-[background-color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-3 active:scale-[0.97]",
							variant === "destructive"
								? "border-destructive/25 bg-destructive/5 text-destructive hover:bg-destructive/10 focus-visible:ring-destructive/30 data-popup-open:bg-destructive/10 dark:border-destructive/35 dark:bg-destructive/10 dark:hover:bg-destructive/15"
								: "border-border bg-background hover:bg-muted focus-visible:ring-ring/50 data-popup-open:bg-muted",
						)}
					>
						<ActionIcon aria-hidden="true" className="size-4" />
						{action.trigger}
					</button>
				</PopConfirm>
				<p
					aria-live="polite"
					className="text-muted-foreground text-xs tabular-nums"
				>
					{status}
				</p>
			</div>

			<section className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs">
				<div className="flex items-center justify-between gap-3">
					<span className="font-medium text-muted-foreground text-xs">
						Side
					</span>
					<Segmented
						label="Side"
						value={side}
						options={SIDES}
						onChange={setSide}
					/>
				</div>
				<div className="flex items-center justify-between gap-3">
					<span className="font-medium text-muted-foreground text-xs">
						Variant
					</span>
					<Segmented
						label="Variant"
						value={variant}
						options={VARIANTS}
						onChange={setVariant}
					/>
				</div>
				<div className="grid grid-cols-2 justify-items-start gap-x-4 gap-y-1.5">
					<Switch label="Async confirm" checked={async} onChange={setAsync} />
					<Switch label="Open" checked={open} onChange={setOpen} />
				</div>
			</section>
		</div>
	);
}

export default PopConfirmDemo;
