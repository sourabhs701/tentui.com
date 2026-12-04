"use client";

import { useId, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	MentionField,
	type MentionFieldHandle,
	type MentionPerson,
} from "@/registry/components/mention-field/mention-field";

const SMALL_TEAM: MentionPerson[] = [
	{ id: "ada", name: "Ada Lovelace", handle: "ada" },
	{ id: "grace", name: "Grace Hopper", handle: "grace" },
	{ id: "alan", name: "Alan Turing", handle: "alan" },
	{ id: "katherine", name: "Katherine Johnson", handle: "kjohnson" },
	{ id: "linus", name: "Linus Torvalds", handle: "linus" },
	{ id: "margaret", name: "Margaret Hamilton", handle: "mhamilton" },
];

const FIRST = [
	"Amara",
	"Bruno",
	"Chen",
	"Dalia",
	"Elif",
	"Farid",
	"Greta",
	"Hiro",
	"Ines",
	"Jonas",
	"Kavya",
	"Leon",
	"Mira",
	"Nico",
	"Olu",
	"Priya",
	"Quinn",
	"Rosa",
	"Sami",
	"Tomas",
];
const LAST = ["Abe", "Novak", "Okafor", "Silva", "Varga", "Yilmaz"];

/** Forty people, so the list scrolls. */
const LARGE_TEAM: MentionPerson[] = [
	...SMALL_TEAM,
	...FIRST.flatMap((first, index) => {
		const last = LAST[index % LAST.length] ?? "";
		const twin = LAST[(index + 3) % LAST.length] ?? "";
		return [
			{
				id: `${first}-${last}`.toLowerCase(),
				name: `${first} ${last}`,
				handle: `${first}${last[0]}`.toLowerCase(),
			},
			{
				id: `${first}-${twin}`.toLowerCase(),
				name: `${first} ${twin}`,
				handle: `${first}.${twin}`.toLowerCase(),
			},
		];
	}).slice(0, 34),
];

type Team = "small" | "large" | "empty";
type Mode = "uncontrolled" | "controlled";
type Max = "off" | "3" | "5";

const TEAMS: Record<Team, MentionPerson[]> = {
	small: SMALL_TEAM,
	large: LARGE_TEAM,
	empty: [],
};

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
		<div className="flex items-center gap-2">
			<span className="w-12 shrink-0 font-medium text-muted-foreground text-xs">
				{label}
			</span>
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
		</div>
	);
}

function MentionFieldDemo() {
	const [team, setTeam] = useState<Team>("small");
	const [mode, setMode] = useState<Mode>("controlled");
	const [max, setMax] = useState<Max>("3");
	const [dark, setDark] = useState(false);
	const [value, setValue] = useState<MentionPerson[]>([SMALL_TEAM[0]!]);
	const fieldRef = useRef<MentionFieldHandle>(null);
	const labelId = useId();

	const maxMentions = max === "off" ? undefined : Number(max);

	return (
		<div className={cn("w-full max-w-lg px-2 py-2 sm:px-0", dark && "dark")}>
			<section className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-card p-4 text-card-foreground shadow-xs sm:p-5">
				<div className="flex flex-col gap-2">
					<Segmented
						label="Max"
						value={max}
						options={[
							{ value: "off", label: "Off" },
							{ value: "3", label: "3" },
							{ value: "5", label: "5" },
						]}
						onChange={setMax}
					/>
					<Segmented
						label="State"
						value={mode}
						options={[
							{ value: "controlled", label: "Controlled" },
							{ value: "uncontrolled", label: "Uncontrolled" },
						]}
						onChange={setMode}
					/>
					<Segmented
						label="Team"
						value={team}
						options={[
							{ value: "small", label: "6 people" },
							{ value: "large", label: "40 people" },
							{ value: "empty", label: "Empty" },
						]}
						onChange={setTeam}
					/>
					<Segmented
						label="Theme"
						value={dark ? "dark" : "light"}
						options={[
							{ value: "light", label: "Light" },
							{ value: "dark", label: "Dark" },
						]}
						onChange={(next) => setDark(next === "dark")}
					/>
				</div>

				<div className="flex min-h-[19rem] flex-col gap-2">
					<div className="flex items-center justify-between px-0.5">
						<p id={labelId} className="font-medium text-foreground text-sm">
							Comment
						</p>
						<button
							type="button"
							onClick={() => fieldRef.current?.clear()}
							className="cursor-pointer rounded-md px-1.5 py-0.5 font-medium text-muted-foreground text-xs outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
						>
							Clear
						</button>
					</div>
					{mode === "controlled" ? (
						<MentionField
							ref={fieldRef}
							aria-labelledby={labelId}
							people={TEAMS[team]}
							value={value}
							onValueChange={setValue}
							maxMentions={maxMentions}
							emptyMessage={
								team === "empty" ? "No teammates to mention yet." : undefined
							}
							placeholder="Mention someone with @"
						/>
					) : (
						<MentionField
							ref={fieldRef}
							aria-labelledby={labelId}
							people={TEAMS[team]}
							defaultValue={[]}
							maxMentions={maxMentions}
							emptyMessage={
								team === "empty" ? "No teammates to mention yet." : undefined
							}
							placeholder="Mention someone with @"
						/>
					)}
					{mode === "controlled" ? (
						<p className="px-0.5 font-mono text-[11px] text-muted-foreground">
							value: [{value.map((person) => `"${person.handle}"`).join(", ")}]
						</p>
					) : (
						<p className="px-0.5 text-muted-foreground text-xs">
							Uncontrolled: the field keeps its own state.
						</p>
					)}
				</div>
			</section>
		</div>
	);
}

export default MentionFieldDemo;
