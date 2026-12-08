"use client";

import { useMemo, useRef, useState } from "react";

import { LetterIndex } from "@/registry/components/letter-index/letter-index";

const CONTACTS = [
	"Ada Lovelace",
	"Alan Kay",
	"Barbara Liskov",
	"Bjarne Stroustrup",
	"Claude Shannon",
	"Dennis Ritchie",
	"Donald Knuth",
	"Edsger Dijkstra",
	"Frances Allen",
	"Grace Hopper",
	"Hedy Lamarr",
	"Ivan Sutherland",
	"John McCarthy",
	"Ken Thompson",
	"Linus Torvalds",
	"Margaret Hamilton",
	"Marvin Minsky",
	"Mary Kenneth Keller",
	"Niklaus Wirth",
	"Ole-Johan Dahl",
	"Radia Perlman",
	"Rob Pike",
	"Sophie Wilson",
	"Tim Berners-Lee",
	"Vint Cerf",
	"Whitfield Diffie",
	"Yukihiro Matsumoto",
];

function LetterIndexPreview() {
	const listRef = useRef<HTMLDivElement>(null);
	const ignoreScrollUntil = useRef(0);
	const [active, setActive] = useState<string | null>("A");

	const groups = useMemo(() => {
		const map = new Map<string, string[]>();
		for (const name of CONTACTS) {
			const letter = name[0] as string;
			map.set(letter, [...(map.get(letter) ?? []), name]);
		}
		return [...map];
	}, []);

	const sections = useMemo(() => {
		const result: Record<string, number> = {};
		let index = 0;
		for (const [letter, names] of groups) {
			result[letter] = index;
			index += names.length;
		}
		return result;
	}, [groups]);

	const scrollTo = (letter: string) => {
		const list = listRef.current;
		const header = list?.querySelector<HTMLElement>(
			`[data-section="${letter}"]`,
		);
		if (!list || !header) return;
		ignoreScrollUntil.current = performance.now() + 250;
		list.scrollTop = header.offsetTop;
	};

	const syncFromScroll = () => {
		const list = listRef.current;
		if (!list || performance.now() < ignoreScrollUntil.current) return;
		let current: string | null = null;
		for (const header of list.querySelectorAll<HTMLElement>("[data-section]")) {
			if (header.offsetTop <= list.scrollTop + 1) {
				current = header.dataset.section ?? null;
			}
		}
		setActive(current);
	};

	return (
		<div className="relative flex h-80 w-full max-w-sm overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs">
			<div
				ref={listRef}
				onScroll={syncFromScroll}
				className="relative flex-1 overflow-y-auto overscroll-contain pr-2 [scrollbar-width:none]"
			>
				{groups.map(([letter, names]) => (
					<section key={letter} data-section={letter} aria-label={letter}>
						<h3 className="sticky top-0 z-10 border-border/60 border-b bg-card/95 px-4 py-1 font-semibold text-[11px] text-muted-foreground backdrop-blur">
							{letter}
						</h3>
						<ul>
							{names.map((name) => (
								<li
									key={name}
									className="flex items-center gap-2.5 px-4 py-1.5 text-foreground text-sm"
								>
									<span
										aria-hidden="true"
										className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted font-medium text-[10px] text-muted-foreground"
									>
										{name
											.split(/[\s-]/)
											.map((part) => part[0])
											.slice(0, 2)
											.join("")}
									</span>
									{name}
								</li>
							))}
						</ul>
					</section>
				))}
			</div>
			<LetterIndex
				sections={sections}
				activeLetter={active}
				onLetterChange={(letter) => {
					setActive(letter);
					scrollTo(letter);
				}}
				className="my-auto mr-1 [--letter-index-row:0.72rem]"
			/>
		</div>
	);
}

export default LetterIndexPreview;
