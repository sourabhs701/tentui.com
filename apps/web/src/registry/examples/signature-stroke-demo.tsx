"use client";

import { type ReactNode, useState } from "react";

import { cn } from "@/lib/utils";
import { SignatureStroke } from "@/registry/components/signature-stroke/signature-stroke";

const INKS = [
	{ name: "Theme", value: "currentColor", swatch: "bg-foreground" },
	{ name: "Blue", value: "#2f5bd3", swatch: "bg-[#2f5bd3]" },
	{ name: "Green", value: "#1f7a5a", swatch: "bg-[#1f7a5a]" },
	{ name: "Violet", value: "#6d3fd1", swatch: "bg-[#6d3fd1]" },
] as const;

function Toggle({
	pressed,
	onPressedChange,
	children,
}: {
	pressed: boolean;
	onPressedChange: (pressed: boolean) => void;
	children: ReactNode;
}) {
	return (
		<button
			type="button"
			aria-pressed={pressed}
			onClick={() => onPressedChange(!pressed)}
			className="inline-flex h-7 cursor-pointer items-center gap-2 rounded-full border border-border px-2.5 font-medium text-muted-foreground text-xs outline-none transition-[background-color,color,border-color] duration-150 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-foreground/20 aria-pressed:bg-muted aria-pressed:text-foreground"
		>
			<span
				aria-hidden
				className={cn(
					"size-1.5 rounded-full bg-muted-foreground/40 transition-colors duration-150",
					pressed && "bg-emerald-500",
				)}
			/>
			{children}
		</button>
	);
}

function formatBytes(dataUrl: string) {
	const bytes = Math.round(((dataUrl.length - 22) * 3) / 4);
	return bytes > 1024 ? `${(bytes / 1024).toFixed(1)} kB` : `${bytes} B`;
}

export default function SignatureStrokeDemo() {
	const [ink, setInk] = useState<(typeof INKS)[number]>(INKS[0]);
	const [controlled, setControlled] = useState(false);
	const [typed, setTyped] = useState(false);
	const [value, setValue] = useState<string | null>(null);
	const [exported, setExported] = useState<string | null>(null);

	return (
		<div className="flex w-full max-w-md flex-col gap-5 py-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div
					role="radiogroup"
					aria-label="Pen color"
					className="flex items-center gap-1.5"
				>
					{INKS.map((option) => (
						<button
							key={option.name}
							type="button"
							role="radio"
							aria-checked={ink.name === option.name}
							aria-label={option.name}
							title={option.name}
							onClick={() => setInk(option)}
							className="grid size-7 cursor-pointer place-items-center rounded-full outline-none ring-offset-2 ring-offset-background transition-[box-shadow,transform] duration-150 ease-out focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.94] aria-checked:ring-2 aria-checked:ring-foreground/25"
						>
							<span
								className={cn("size-5 rounded-full shadow-xs", option.swatch)}
							/>
						</button>
					))}
				</div>
				<div className="flex items-center gap-1.5">
					<Toggle
						pressed={controlled}
						onPressedChange={(next) => {
							setControlled(next);
							setValue(null);
							setExported(null);
						}}
					>
						Controlled
					</Toggle>
					<Toggle pressed={typed} onPressedChange={setTyped}>
						Type fallback
					</Toggle>
				</div>
			</div>

			{controlled ? (
				<SignatureStroke
					key="controlled"
					penColor={ink.value}
					fallbackInput={typed}
					value={value}
					onValueChange={setValue}
					onConfirm={setExported}
					onClear={() => setExported(null)}
					className="max-w-none"
				/>
			) : (
				<SignatureStroke
					key="uncontrolled"
					penColor={ink.value}
					fallbackInput={typed}
					onConfirm={setExported}
					onClear={() => setExported(null)}
					className="max-w-none"
				/>
			)}

			<div className="flex items-center gap-3 rounded-xl border border-border border-dashed p-3">
				<div
					className="grid h-14 w-35 shrink-0 place-items-center overflow-hidden rounded-lg border border-border"
					style={{
						backgroundImage:
							"repeating-conic-gradient(var(--color-muted) 0 25%, transparent 0 50%)",
						backgroundSize: "12px 12px",
					}}
				>
					{exported ? (
						// biome-ignore lint/performance/noImgElement: a data URL from the pad
						<img
							src={exported}
							alt="Exported signature"
							className="size-full object-contain"
						/>
					) : null}
				</div>
				<div className="min-w-0 text-xs">
					<p className="font-medium text-foreground">
						{exported ? "Exported PNG" : "Nothing exported yet"}
					</p>
					<p className="mt-0.5 text-muted-foreground">
						{exported
							? `Transparent background · ${formatBytes(exported)}`
							: "Sign, then press Confirm."}
					</p>
					{controlled && (
						<p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
							value: {value ? `${value.slice(0, 26)}…` : "null"}
						</p>
					)}
				</div>
				{controlled && value && (
					<button
						type="button"
						onClick={() => setValue(null)}
						className="ml-auto shrink-0 cursor-pointer rounded-md px-2 py-1 font-medium text-muted-foreground text-xs outline-none transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
					>
						Reset value
					</button>
				)}
			</div>
		</div>
	);
}
