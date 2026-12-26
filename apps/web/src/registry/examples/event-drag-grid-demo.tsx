"use client";

import { XIcon } from "lucide-react";
import { useState } from "react";

import {
	EventDragGrid,
	type EventGridChange,
	type EventGridDay,
	type EventGridSlot,
	type GridEvent,
} from "@/registry/components/event-drag-grid/event-drag-grid";

const rooms: EventGridDay[] = [
	{ id: "attic", label: "Attic", detail: "4 seats" },
	{ id: "garden", label: "Garden", detail: "8 seats" },
	{ id: "library", label: "Library", detail: "12 seats" },
];

const at = (hour: number, minute = 0) => hour * 60 + minute;

const bookings: GridEvent[] = [
	{
		id: "seeds",
		title: "Seed swap",
		day: "garden",
		start: at(9),
		end: at(10, 30),
		color: "#059669",
	},
	{
		id: "chess",
		title: "Chess club",
		day: "attic",
		start: at(10),
		end: at(11, 30),
		color: "#7c3aed",
	},
	{
		id: "council",
		title: "Council hearing",
		day: "library",
		start: at(9),
		end: at(12),
		locked: true,
	},
	{
		id: "italian",
		title: "Italian, beginners",
		day: "garden",
		start: at(13),
		end: at(14),
		color: "#d97706",
	},
	{
		id: "knitting",
		title: "Knitting",
		day: "library",
		start: at(13, 30),
		end: at(15),
		color: "#db2777",
	},
];

const clock = (minutes: number) => {
	const hour = Math.floor(minutes / 60);
	const rest = minutes % 60;
	return `${hour % 12 || 12}${rest ? `:${String(rest).padStart(2, "0")}` : ""} ${hour % 24 < 12 ? "am" : "pm"}`;
};

const roomName = (id: string) => rooms.find((room) => room.id === id)?.label;

const describe = ({ type, event, previous }: EventGridChange<GridEvent>) => {
	const time = `${clock(event.start)} to ${clock(event.end)}`;
	if (type === "create") return `Booked ${roomName(event.day)}, ${time}`;
	if (type === "resize") return `${event.title}: now ${time}`;
	return previous?.day === event.day
		? `${event.title}: moved to ${clock(event.start)}`
		: `${event.title}: ${roomName(previous?.day ?? "")} to ${roomName(event.day)}, ${clock(event.start)}`;
};

function EventDragGridDemo() {
	const [events, setEvents] = useState(bookings);
	const [naming, setNaming] = useState<string | null>(null);
	const [last, setLast] = useState("");

	const isFree = (slot: EventGridSlot, booking: GridEvent | null) =>
		!events.some(
			(other) =>
				other.id !== booking?.id &&
				other.day === slot.day &&
				other.start < slot.end &&
				slot.start < other.end,
		);

	const rename = (id: string, title: string) => {
		setNaming(null);
		setEvents((now) =>
			now.map((event) =>
				event.id === id
					? { ...event, title: title.trim() || "Booking" }
					: event,
			),
		);
	};

	return (
		<div className="flex w-full max-w-2xl flex-col gap-3 py-4">
			<EventDragGrid
				label="Rooms, today"
				days={rooms}
				events={events}
				onEventsChange={(next, change) => {
					setEvents(next);
					setLast(describe(change));
				}}
				createEvent={(slot) => {
					const id = crypto.randomUUID();
					setNaming(id);
					return { ...slot, id, title: "Booking", color: "#2563eb" };
				}}
				onEventClick={(event) => {
					if (!event.locked) setNaming(event.id);
				}}
				// One booking per room at a time.
				canPlace={isFree}
				refusedLabel="Taken"
				createLabel="New booking"
				step={30}
				hourHeight={52}
				defaultScrollHour={8.5}
				formatTime={clock}
				now={{ day: "attic", time: at(12, 20) }}
				className="h-96 [--event-drag-grid-day-min:8rem] [--event-drag-grid-draft:#2563eb] [--event-drag-grid-gutter:4rem]"
				renderEvent={(event, { start, end, refused, compact, held }) => (
					<div className="group/booking flex h-full items-start gap-1 px-1.5 py-1 text-xs leading-4">
						<div className="min-w-0 flex-1">
							{naming === event.id && !held ? (
								<input
									// biome-ignore lint/a11y/noAutofocus: it opens from the user's own click or drag
									autoFocus
									aria-label="Booking name"
									defaultValue={event.title}
									onFocus={(input) => input.currentTarget.select()}
									onBlur={(input) => rename(event.id, input.target.value)}
									onKeyDown={(key) => {
										if (key.key === "Enter" || key.key === "Escape")
											key.currentTarget.blur();
									}}
									className="block w-full rounded-sm bg-background px-1 font-medium text-foreground outline-2 outline-ring"
								/>
							) : (
								<p className="truncate font-medium">{event.title}</p>
							)}
							{!compact && (
								<p className="truncate opacity-80">
									{refused ? "Taken" : `${clock(start)} – ${clock(end)}`}
								</p>
							)}
						</div>
						{!event.locked && !held && naming !== event.id && (
							<button
								type="button"
								aria-label={`Remove ${event.title}`}
								onClick={() => {
									setEvents(events.filter(({ id }) => id !== event.id));
									setLast(`Removed ${event.title}`);
								}}
								className="-me-0.5 grid size-5 shrink-0 cursor-pointer place-items-center rounded-sm opacity-0 outline-none transition-opacity duration-150 hover:bg-foreground/10 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid group-focus-within/event:opacity-100 group-hover/booking:opacity-100"
							>
								<XIcon aria-hidden className="size-3.5" />
							</button>
						)}
					</div>
				)}
			/>
			<p className="min-h-5 text-muted-foreground text-sm">
				{last ||
					"Draw on the grid to book a room. Click a booking to rename it."}
			</p>
		</div>
	);
}

export default EventDragGridDemo;
