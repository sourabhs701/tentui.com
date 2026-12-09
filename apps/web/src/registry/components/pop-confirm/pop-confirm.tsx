"use client";

import { Popover } from "@base-ui/react/popover";
import { LoaderCircleIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
	type ReactElement,
	type ReactNode,
	useEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

/** Side of the trigger the popover prefers. It flips when there is no room. */
export type PopConfirmSide = "top" | "bottom" | "left" | "right";
/** Alignment of the popover along the trigger's edge. */
export type PopConfirmAlign = "start" | "center" | "end";
/** Styling of the confirm button. */
export type PopConfirmVariant = "default" | "destructive";

/** Opens on a firm spring: no visible overshoot, settles in about 250 ms. */
const openSpring = { type: "spring", stiffness: 380, damping: 30 } as const;
/** Closing is quicker than opening, so Cancel feels immediate. */
const closeTransition = { duration: 0.12, ease: [0.23, 1, 0.32, 1] } as const;
/** Reduced motion keeps a plain cross-fade both ways. */
const fadeTransition = { duration: 0.12, ease: "easeOut" } as const;

/** Px the arrow starts tucked into the popover before it nudges out. */
const ARROW_NUDGE = 4;
/** Space kept between the popover and the viewport edge. */
const VIEWPORT_PADDING = 12;

export interface PopConfirmProps {
	/** The trigger. Pass a single element that renders a `button`. */
	children: ReactElement;
	/** Short question that names the action, e.g. "Delete project?". */
	title: ReactNode;
	/** Optional consequence shown under the title. */
	description?: ReactNode;
	/** Label of the confirm button. */
	confirmLabel?: ReactNode;
	/** Label of the cancel button. */
	cancelLabel?: ReactNode;
	/** `destructive` paints the confirm button red for irreversible actions. */
	confirmVariant?: PopConfirmVariant;
	/**
	 * Called on confirm. Return a promise to keep the popover open in a pending
	 * state until it resolves; a rejected promise keeps it open so people can
	 * retry or cancel.
	 */
	onConfirm?: () => unknown;
	/** Called when the popover closes without confirming: Cancel, Escape, or an outside click. */
	onCancel?: () => void;
	/** Controlled open state. */
	open?: boolean;
	/** Initial open state when uncontrolled. */
	defaultOpen?: boolean;
	/** Called whenever the popover opens or closes. */
	onOpenChange?: (open: boolean) => void;
	/** Preferred side of the trigger. */
	side?: PopConfirmSide;
	/** Alignment along the trigger's edge. */
	align?: PopConfirmAlign;
	/** Gap between the trigger and the popover, in px. */
	sideOffset?: number;
	/** Text announced politely while a promise from `onConfirm` is pending. */
	pendingLabel?: string;
	/** Light haptic on confirm, on devices that support it. */
	haptics?: boolean;
	/** Class names for the popover surface. */
	className?: string;
}

const buttonClassName =
	"relative inline-flex h-8 cursor-pointer select-none items-center justify-center rounded-lg px-3 font-medium text-[13px] outline-none transition-[background-color,color,box-shadow,scale,opacity] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] aria-disabled:cursor-default aria-disabled:active:scale-100 motion-reduce:active:scale-100";

const confirmVariants: Record<PopConfirmVariant, string> = {
	default: "bg-primary text-primary-foreground hover:bg-primary/90",
	destructive:
		"bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/40 dark:bg-destructive/85 dark:hover:bg-destructive/75",
};

function isThenable(value: unknown): value is PromiseLike<unknown> {
	return (
		typeof value === "object" &&
		value !== null &&
		typeof (value as PromiseLike<unknown>).then === "function"
	);
}

/** Notch drawn over the popover border so surface and arrow read as one shape. */
function PopConfirmArrowShape() {
	return (
		<svg
			aria-hidden="true"
			width="16"
			height="9"
			viewBox="0 0 16 9"
			className="block overflow-visible"
		>
			<path d="M0 9 L8 1 L16 9 Z" className="fill-popover" />
			<path
				d="M0.5 8.5 L8 1 L15.5 8.5"
				className="fill-none stroke-border"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

export function PopConfirm({
	children,
	title,
	description,
	confirmLabel = "Confirm",
	cancelLabel = "Cancel",
	confirmVariant = "default",
	onConfirm,
	onCancel,
	open: openProp,
	defaultOpen = false,
	onOpenChange,
	side = "top",
	align = "center",
	sideOffset = 10,
	pendingLabel = "Working",
	haptics = true,
	className,
}: PopConfirmProps) {
	const [internalOpen, setInternalOpen] = useState(defaultOpen);
	const open = openProp ?? internalOpen;
	const [pending, setPending] = useState(false);

	const shouldReduceMotion = useReducedMotion() ?? false;
	const { trigger: haptic } = useWebHaptics();

	const cancelRef = useRef<HTMLButtonElement>(null);
	const pendingRef = useRef(false);
	const mountedRef = useRef(true);

	useEffect(() => {
		mountedRef.current = true;
		return () => {
			mountedRef.current = false;
		};
	}, []);

	const commitOpen = (next: boolean) => {
		if (openProp === undefined) setInternalOpen(next);
		onOpenChange?.(next);
	};

	const handleOpenChange = (next: boolean) => {
		if (next === open) return;
		if (!next) {
			// A running confirm owns the popover until its promise settles.
			if (pendingRef.current) return;
			onCancel?.();
		}
		commitOpen(next);
	};

	const setPendingState = (value: boolean) => {
		pendingRef.current = value;
		setPending(value);
	};

	const confirm = async () => {
		if (pendingRef.current) return;
		if (haptics) void haptic("light");

		const result = onConfirm?.();
		if (!isThenable(result)) {
			commitOpen(false);
			return;
		}

		setPendingState(true);
		try {
			await result;
			if (!mountedRef.current) return;
			setPendingState(false);
			commitOpen(false);
		} catch {
			// Stay open so the action can be retried or cancelled; surface the
			// error from `onConfirm` itself.
			if (mountedRef.current) setPendingState(false);
		}
	};

	const popupMotion = shouldReduceMotion
		? {
				initial: { opacity: 0 },
				animate: { opacity: 1, transition: fadeTransition },
				exit: { opacity: 0, transition: fadeTransition },
			}
		: {
				initial: { opacity: 0, scale: 0.96 },
				animate: { opacity: 1, scale: 1, transition: openSpring },
				exit: { opacity: 0, scale: 0.96, transition: closeTransition },
			};

	return (
		<Popover.Root
			open={open}
			onOpenChange={handleOpenChange}
			modal="trap-focus"
		>
			<Popover.Trigger data-slot="pop-confirm-trigger" render={children} />
			<AnimatePresence>
				{open ? (
					<Popover.Portal keepMounted>
						<Popover.Positioner
							side={side}
							align={align}
							sideOffset={sideOffset}
							collisionPadding={VIEWPORT_PADDING}
							className="z-50 outline-none"
						>
							<Popover.Popup
								role="alertdialog"
								aria-busy={pending || undefined}
								initialFocus={cancelRef}
								data-slot="pop-confirm"
								data-variant={confirmVariant}
								className={cn(
									"relative w-72 max-w-(--available-width) origin-(--transform-origin) rounded-xl border border-border bg-popover text-popover-foreground shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_-4px_rgb(0_0_0/0.12)] outline-none data-closed:pointer-events-none dark:shadow-[0_1px_2px_rgb(0_0_0/0.3),0_12px_32px_-4px_rgb(0_0_0/0.5)]",
									className,
								)}
								render={<motion.div {...popupMotion} />}
							>
								<Popover.Arrow
									data-slot="pop-confirm-arrow"
									className="h-[9px] w-4 data-[side=bottom]:-top-2 data-[side=left]:right-[-11.5px] data-[side=top]:-bottom-2 data-[side=right]:left-[-11.5px] data-[side=left]:rotate-90 data-[side=right]:-rotate-90 data-[side=top]:rotate-180"
								>
									{/* The arrow is drawn pointing up and rotated per side, so a
									    local -y nudge always moves it toward the trigger. */}
									<motion.span
										className="block"
										initial={shouldReduceMotion ? false : { y: ARROW_NUDGE }}
										animate={{ y: 0 }}
										transition={openSpring}
									>
										<PopConfirmArrowShape />
									</motion.span>
								</Popover.Arrow>

								<div className="flex flex-col gap-1 px-4 pt-3.5 pb-3">
									<Popover.Title
										data-slot="pop-confirm-title"
										className="text-balance font-medium text-sm leading-5"
									>
										{title}
									</Popover.Title>
									{description ? (
										<Popover.Description
											data-slot="pop-confirm-description"
											className="text-pretty text-[13px] text-muted-foreground leading-[1.125rem]"
										>
											{description}
										</Popover.Description>
									) : null}
								</div>

								<div className="flex items-center justify-end gap-1.5 px-3 pb-3">
									<Popover.Close
										ref={cancelRef}
										data-slot="pop-confirm-cancel"
										aria-disabled={pending || undefined}
										className={cn(
											buttonClassName,
											"text-muted-foreground hover:bg-muted hover:text-foreground aria-disabled:opacity-50 aria-disabled:hover:bg-transparent aria-disabled:hover:text-muted-foreground",
										)}
									>
										{cancelLabel}
									</Popover.Close>
									<button
										type="button"
										data-slot="pop-confirm-confirm"
										aria-disabled={pending || undefined}
										onClick={() => void confirm()}
										className={cn(
											buttonClassName,
											confirmVariants[confirmVariant],
										)}
									>
										{/* The label keeps its width while the spinner stands in,
										    so the button never resizes. */}
										<span
											className={cn(
												"transition-opacity duration-150 ease-out",
												pending && "opacity-0",
											)}
										>
											{confirmLabel}
										</span>
										<LoaderCircleIcon
											aria-hidden="true"
											className={cn(
												"absolute size-4 animate-spin opacity-0 transition-opacity duration-150 ease-out motion-reduce:animate-[spin_1.6s_linear_infinite]",
												pending && "opacity-100",
											)}
										/>
									</button>
								</div>

								<span aria-live="polite" className="sr-only">
									{pending ? pendingLabel : ""}
								</span>
							</Popover.Popup>
						</Popover.Positioner>
					</Popover.Portal>
				) : null}
			</AnimatePresence>
		</Popover.Root>
	);
}

export default PopConfirm;
