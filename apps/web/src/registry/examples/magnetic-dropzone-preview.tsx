"use client";

import {
	BatteryChargingIcon,
	LaptopIcon,
	type LucideIcon,
	PocketKnifeIcon,
	UmbrellaIcon,
} from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import {
	MagneticDropzone,
	MagneticDropzoneItem,
	MagneticDropzoneTarget,
} from "@/registry/components/magnetic-dropzone/magnetic-dropzone";

interface Thing {
	id: string;
	name: string;
	icon: LucideIcon;
	/** Airline rules: batteries fly in the cabin, blades in the hold. */
	banned?: string;
}

const things: Thing[] = [
	{ id: "laptop", name: "Laptop", icon: LaptopIcon },
	{
		id: "battery",
		name: "Battery",
		icon: BatteryChargingIcon,
		banned: "checked",
	},
	{ id: "knife", name: "Knife", icon: PocketKnifeIcon, banned: "cabin" },
	{ id: "umbrella", name: "Umbrella", icon: UmbrellaIcon },
];

const bags = [
	{ id: "cabin", label: "Carry-on", rule: "No blades" },
	{ id: "checked", label: "Checked", rule: "No batteries" },
];

const allows = (place: string) => (itemId: string) =>
	things.find(({ id }) => id === itemId)?.banned !== place;

export function PackingBoard({
	haptics,
	className,
}: {
	haptics?: boolean;
	className?: string;
}) {
	const [where, setWhere] = useState<Record<string, string>>({
		laptop: "cabin",
	});
	// Bags fill from the top, in the order things were packed.
	const [packed, setPacked] = useState(["laptop"]);

	const contents = (place: string) =>
		things
			.filter(({ id }) => (where[id] ?? "tray") === place)
			.sort((a, b) => packed.indexOf(a.id) - packed.indexOf(b.id))
			.map(({ id, name, icon: Icon }) => (
				<MagneticDropzoneItem
					key={id}
					id={id}
					label={name}
					className="flex h-9 items-center gap-2 rounded-[10px] px-2.5 font-medium text-[13px]"
				>
					<Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
					{name}
				</MagneticDropzoneItem>
			));
	const tray = contents("tray");

	return (
		<MagneticDropzone
			range={110}
			stretch={30}
			haptics={haptics}
			onItemDrop={({ itemId, targetId }) => {
				setWhere((now) => ({ ...now, [itemId]: targetId }));
				setPacked((now) => {
					const rest = now.filter((id) => id !== itemId);
					return targetId === "tray" ? rest : [...rest, itemId];
				});
			}}
			className={cn("flex w-full max-w-[21rem] flex-col gap-10", className)}
		>
			<div className="grid grid-cols-2 gap-4">
				{bags.map(({ id, label, rule }) => (
					<MagneticDropzoneTarget
						key={id}
						id={id}
						label={label}
						accepts={allows(id)}
						className="h-[10.75rem] p-2"
					>
						<p className="flex items-baseline justify-between px-1 pt-0.5 pb-2 text-[13px] leading-5">
							<span className="font-medium">{label}</span>
							<span className="text-muted-foreground text-xs">{rule}</span>
						</p>
						<div className="grid gap-1.5">{contents(id)}</div>
					</MagneticDropzoneTarget>
				))}
			</div>
			<MagneticDropzoneTarget
				id="tray"
				label="To pack"
				stretch={0}
				className="h-24 p-2 [--dropzone-border:transparent] [--dropzone-fill:transparent]"
			>
				{tray.length > 0 ? (
					<div className="grid grid-cols-2 gap-x-8 gap-y-1.5">{tray}</div>
				) : (
					<p className="flex h-full items-center justify-center text-muted-foreground text-sm">
						All packed
					</p>
				)}
			</MagneticDropzoneTarget>
		</MagneticDropzone>
	);
}

function MagneticDropzonePreview() {
	return <PackingBoard />;
}

export default MagneticDropzonePreview;
