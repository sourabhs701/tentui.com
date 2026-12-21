"use client";

import type { ReactNode } from "react";

import {
	SwipeCard,
	SwipeCardContent,
	SwipeCards,
} from "@/registry/components/swipe-cards/swipe-cards";

const photo = (id: string) =>
	`https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&h=1800&q=75`;

export interface Trip {
	id: string;
	place: string;
	region: string;
	stay: string;
	note: string;
	image: string;
	alt: string;
}

export const trips: Trip[] = [
	{
		id: "braies",
		place: "Lago di Braies",
		region: "Dolomites, Italy",
		stay: "3 nights",
		note: "Take the first boat out, before the lake wakes up.",
		image: photo("photo-1501785888041-af3ef285b470"),
		alt: "A rowing boat on a turquoise lake under jagged peaks",
	},
	{
		id: "moab",
		place: "Moab",
		region: "Utah",
		stay: "Road trip",
		note: "Red rock, one long road, nowhere to be.",
		image: photo("photo-1500530855697-b586d89ba3ee"),
		alt: "An empty desert road running between red rock walls",
	},
	{
		id: "seljalandsfoss",
		place: "Seljalandsfoss",
		region: "Iceland",
		stay: "5 nights",
		note: "Walk the path behind the falls. Bring a raincoat.",
		image: photo("photo-1433086966358-54859d0ed716"),
		alt: "A tall waterfall dropping into a green gorge",
	},
	{
		id: "tulum",
		place: "Tulum",
		region: "Mexico",
		stay: "Beach week",
		note: "Warm water at your feet by sunrise.",
		image: photo("photo-1507525428034-b723cf961d3e"),
		alt: "Soft waves rolling onto a sandy beach at sunrise",
	},
	{
		id: "lofoten",
		place: "Lofoten",
		region: "Norway",
		stay: "4 nights",
		note: "Still fjords, sharp peaks, very little signal.",
		image: photo("photo-1439853949127-fa647821eba0"),
		alt: "Mountains mirrored in a still glacial lake",
	},
	{
		id: "black-forest",
		place: "Black Forest",
		region: "Germany",
		stay: "Cabin weekend",
		note: "Fog in the pines and a fire going inside.",
		image: photo("photo-1418065460487-3e41a6c84dc5"),
		alt: "Pine forest fading into morning fog",
	},
	{
		id: "chamonix",
		place: "Chamonix",
		region: "France",
		stay: "Ski week",
		note: "Ski above the clouds, home by dark.",
		image: photo("photo-1506905925346-21bda4d32df4"),
		alt: "Mountain range above a sea of clouds",
	},
	{
		id: "london",
		place: "London",
		region: "England",
		stay: "City break",
		note: "The Thames at dusk, from high above Tower Bridge.",
		image: photo("photo-1513635269975-59663e0ac1ad"),
		alt: "Aerial view of London at dusk, with the Thames winding past Tower Bridge",
	},
];

export function TripCard({ trip }: { trip: Trip }) {
	return (
		<SwipeCard>
			{/* biome-ignore lint/performance/noImgElement: registry examples stay framework-agnostic */}
			<img
				src={trip.image}
				alt={trip.alt}
				draggable={false}
				className="absolute inset-0 size-full bg-muted object-cover"
			/>
			<SwipeCardContent>
				<p className="font-semibold text-[15px] text-white/90">
					{trip.region} · {trip.stay}
				</p>
				<p className="mt-1 text-balance font-bold text-[2.5rem] leading-[1.05] tracking-[-0.025em]">
					{trip.place}
				</p>
				<p className="mt-2 max-w-[18rem] text-pretty text-[17px] text-white/85 leading-snug">
					{trip.note}
				</p>
			</SwipeCardContent>
		</SwipeCard>
	);
}

/** A phone-sized screen. In your app, drop this: the deck fills the viewport by itself. */
export function PhoneScreen({ children }: { children: ReactNode }) {
	return (
		<div
			data-slot="phone-screen"
			className="relative mx-auto h-[44rem] w-full max-w-[21.5rem] overflow-hidden rounded-[2.75rem] bg-black shadow-2xl shadow-black/25 ring-1 ring-black/10 dark:ring-white/15"
		>
			{children}
		</div>
	);
}

function SwipeCardsPreview() {
	return (
		<div className="w-full sm:py-10">
			<PhoneScreen>
				<SwipeCards label="Trip ideas" className="h-full">
					{trips.slice(0, 5).map((trip) => (
						<TripCard key={trip.id} trip={trip} />
					))}
				</SwipeCards>
			</PhoneScreen>
		</div>
	);
}

export default SwipeCardsPreview;
