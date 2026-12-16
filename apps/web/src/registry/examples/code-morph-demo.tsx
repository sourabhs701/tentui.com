"use client";

import { ArrowRightIcon } from "lucide-react";
import { useId, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	CodeMorph,
	type CodeMorphHandle,
	type CodeMorphLanguage,
} from "@/registry/components/code-morph/code-morph";

const SNIPPETS: Record<
	CodeMorphLanguage,
	{ title: string; snippets: string[] }
> = {
	ts: {
		title: "price.ts",
		snippets: [
			`export function price(cents: number) {
  return "$" + cents / 100
}`,
			`export function price(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency })
    .format(cents / 100)
}`,
			`const formatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
})

export const price = (cents: number) => formatter.format(cents / 100)`,
		],
	},
	tsx: {
		title: "save-button.tsx",
		snippets: [
			`export function SaveButton() {
  return <button>Save</button>
}`,
			`export function SaveButton({ pending }: Props) {
  return <button disabled={pending}>Save</button>
}`,
			`export function SaveButton({ pending }: Props) {
  return (
    <button disabled={pending} aria-busy={pending}>
      {pending ? "Saving…" : "Save"}
    </button>
  )
}`,
		],
	},
	css: {
		title: "card.css",
		snippets: [
			`.card {
  border: 1px solid #e5e5e5;
  border-radius: 8px;
}`,
			`.card {
  border: 1px solid var(--border);
  border-radius: 12px;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.06);
}`,
			`@layer components {
  .card {
    border: 1px solid var(--border);
    border-radius: 12px;
  }
}`,
		],
	},
	bash: {
		title: "terminal",
		snippets: [
			"npm install motion",
			"pnpm add motion lucide-react",
			`npx shadcn@latest add @tentui/code-morph
# copies code-morph.tsx and installs motion`,
		],
	},
};

/** Each 650+ characters, past the 500-character `charLimit`, so changed lines swap whole. */
const LONG_SNIPPETS = [
	`import { cache } from "react"
import { db } from "@/lib/db"
import { auth } from "@/lib/auth"

export const getProjects = cache(async () => {
  const session = await auth()
  if (!session) return []
  const rows = await db.project.findMany({
    where: { ownerId: session.user.id },
    orderBy: { updatedAt: "desc" },
    take: 20,
  })
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    updatedAt: row.updatedAt.toISOString(),
  }))
})

export async function ProjectList() {
  const projects = await getProjects()
  return (
    <ul className="divide-y">
      {projects.map((project) => (
        <li key={project.id}>{project.name}</li>
      ))}
    </ul>
  )
}`,
	`import { cache } from "react"
import { db } from "@/lib/db"
import { auth } from "@/lib/auth"

export const getProjects = cache(async (limit = 20) => {
  const session = await auth()
  if (!session) throw new Error("Not signed in")
  const rows = await db.project.findMany({
    where: { ownerId: session.user.id, archived: false },
    orderBy: { updatedAt: "desc" },
    take: limit,
  })
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    updatedAt: row.updatedAt.toISOString(),
  }))
})

export async function ProjectList({ limit }: { limit?: number }) {
  const projects = await getProjects(limit)
  return (
    <ul className="divide-y rounded-lg border">
      {projects.map((project) => (
        <li key={project.id} className="p-3">{project.name}</li>
      ))}
    </ul>
  )
}`,
];

const LANGUAGES: { value: CodeMorphLanguage; label: string }[] = [
	{ value: "ts", label: "TS" },
	{ value: "tsx", label: "TSX" },
	{ value: "css", label: "CSS" },
	{ value: "bash", label: "Bash" },
];

const BOOLEAN_OPTIONS: { value: "on" | "off"; label: string }[] = [
	{ value: "on", label: "On" },
	{ value: "off", label: "Off" },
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
		<div className="flex items-center justify-between gap-3">
			<span className="font-medium text-muted-foreground text-xs">{label}</span>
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
							"cursor-pointer rounded-full px-2.5 py-1 font-medium text-[11.5px] outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid",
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

function CodeMorphDemo() {
	const [language, setLanguage] = useState<CodeMorphLanguage>("tsx");
	const [autoPlay, setAutoPlay] = useState(true);
	const [loopDelay, setLoopDelay] = useState(1600);
	const [long, setLong] = useState(false);
	const [index, setIndex] = useState(0);
	const morphRef = useRef<CodeMorphHandle>(null);
	const delayId = useId();

	const set = SNIPPETS[language];
	const snippets = long ? LONG_SNIPPETS : set.snippets;
	const count = snippets.length;

	return (
		<div className="flex w-full max-w-xl flex-col gap-4 px-2 py-2 sm:px-0">
			<CodeMorph
				ref={morphRef}
				snippets={snippets}
				index={index}
				onIndexChange={setIndex}
				language={long ? "tsx" : language}
				title={long ? "project-list.tsx" : set.title}
				label="Demo snippet"
				autoPlay={autoPlay}
				loopDelay={loopDelay}
				className="w-full [&_[data-slot=code-morph-code]]:max-h-[26rem] [&_[data-slot=code-morph-code]]:overflow-y-auto"
			/>

			<div className="flex items-center justify-between gap-3">
				<p className="text-muted-foreground text-xs tabular-nums">
					Snippet {(index % count) + 1} of {count}
					{long ? " · whole-line swaps" : ""}
				</p>
				<button
					type="button"
					onClick={() => morphRef.current?.next()}
					className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border/80 bg-background px-3 font-medium text-foreground text-xs outline-none transition-[background-color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-2 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
				>
					Next snippet
					<ArrowRightIcon aria-hidden="true" className="size-3.5" />
				</button>
			</div>

			<section className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
				<Segmented
					label="Language"
					value={language}
					options={LANGUAGES}
					onChange={(next) => {
						setLanguage(next);
						setLong(false);
						setIndex(0);
					}}
				/>
				<Segmented
					label="Auto play"
					value={autoPlay ? "on" : "off"}
					options={BOOLEAN_OPTIONS}
					onChange={(next) => setAutoPlay(next === "on")}
				/>
				<Segmented
					label="Long snippet (650+ chars)"
					value={long ? "on" : "off"}
					options={BOOLEAN_OPTIONS}
					onChange={(next) => {
						setLong(next === "on");
						setIndex(0);
					}}
				/>
				<div className="flex items-center gap-3">
					<label
						htmlFor={delayId}
						className="shrink-0 font-medium text-muted-foreground text-xs"
					>
						Loop delay
					</label>
					<input
						id={delayId}
						type="range"
						min={400}
						max={4000}
						step={100}
						value={loopDelay}
						onChange={(event) => setLoopDelay(Number(event.target.value))}
						className="h-1 w-full cursor-pointer accent-foreground"
					/>
					<output
						htmlFor={delayId}
						className="w-12 shrink-0 text-right font-mono text-muted-foreground text-xs tabular-nums"
					>
						{(loopDelay / 1000).toFixed(1)} s
					</output>
				</div>
			</section>
		</div>
	);
}

export default CodeMorphDemo;
