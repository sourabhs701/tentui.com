"use client";

import { useState } from "react";

import {
	EventDragGrid,
	type EventDragGridProps,
	type EventGridDay,
	type GridEvent,
} from "@/registry/components/event-drag-grid/event-drag-grid";

export const week: EventGridDay[] = [
	{ id: "mon", label: "Mon", detail: "12", name: "Monday 12 January" },
	{ id: "tue", label: "Tue", detail: "13", name: "Tuesday 13 January" },
	{
		id: "wed",
		label: "Wed",
		detail: "14",
		name: "Wednesday 14 January",
		today: true,
	},
	{ id: "thu", label: "Thu", detail: "15", name: "Thursday 15 January" },
	{ id: "fri", label: "Fri", detail: "16", name: "Friday 16 January" },
];

const BLUE = "#2563eb";
const GREEN = "#059669";
const ORANGE = "#d97706";
const PINK = "#db2777";

const at = (hour: number, minute = 0) => hour * 60 + minute;

/** A week in a small recording studio. */
export const sessions: GridEvent[] = [
	{
		id: "tuner",
		title: "Piano tuner",
		day: "mon",
		start: at(9),
		end: at(10),
		locked: true,
	},
	{
		id: "drums",
		title: "Drums, Low Tide",
		day: "mon",
		start: at(10, 30),
		end: at(13),
		color: BLUE,
	},
	{
		id: "strings",
		title: "String trio",
		day: "tue",
		start: at(9, 30),
		end: at(11, 30),
		color: BLUE,
	},
	{
		id: "mix",
		title: "Mix with Noor",
		day: "wed",
		start: at(11),
		end: at(13),
		color: GREEN,
	},
	{
		id: "podcast",
		title: "Podcast",
		day: "thu",
		start: at(9),
		end: at(10, 30),
		color: ORANGE,
	},
	{
		id: "vocals",
		title: "Vocals, take two",
		day: "thu",
		start: at(11, 30),
		end: at(13, 30),
		color: PINK,
	},
	{
		id: "master",
		title: "Mastering",
		day: "fri",
		start: at(10),
		end: at(12),
		color: GREEN,
	},
];

export function StudioWeek(props: Partial<EventDragGridProps<GridEvent>>) {
	const [events, setEvents] = useState(sessions);

	return (
		<EventDragGrid
			label="Studio bookings"
			days={week}
			events={events}
			onEventsChange={setEvents}
			createEvent={(slot) => ({
				...slot,
				id: crypto.randomUUID(),
				title: "New session",
				color: PINK,
			})}
			startHour={8}
			endHour={15}
			{...props}
		/>
	);
}

function EventDragGridPreview() {
	return (
		<StudioWeek className="my-6 max-w-2xl [--event-drag-grid-draft:#db2777]" />
	);
}

export default EventDragGridPreview;
