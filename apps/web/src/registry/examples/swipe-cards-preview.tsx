"use client";

import {
	SwipeCard,
	SwipeCards,
} from "@/registry/components/swipe-cards/swipe-cards";

const photo = (id: string) =>
	`https://images.unsplash.com/${id}?auto=format&fit=crop&w=600&h=800&q=70`;

export interface Trip {
	id: string;
	place: string;
	detail: string;
	image: string;
	alt: string;
}

export const trips: Trip[] = [
	{
		id: "braies",
		place: "Lago di Braies",
		detail: "Dolomites, Italy · 3 nights",
		image: photo("photo-1501785888041-af3ef285b470"),
		alt: "A rowing boat on a turquoise lake under jagged peaks",
	},
	{
		id: "moab",
		place: "Moab",
		detail: "Utah · Road trip",
		image: photo("photo-1500530855697-b586d89ba3ee"),
		alt: "An empty desert road running between red rock walls",
	},
	{
		id: "seljalandsfoss",
		place: "Seljalandsfoss",
		detail: "Iceland · 5 nights",
		image: photo("photo-1433086966358-54859d0ed716"),
		alt: "A tall waterfall dropping into a green gorge",
	},
	{
		id: "tulum",
		place: "Tulum",
		detail: "Mexico · Beach week",
		image: photo("photo-1507525428034-b723cf961d3e"),
		alt: "Soft waves rolling onto a sandy beach at sunrise",
	},
	{
		id: "lofoten",
		place: "Lofoten",
		detail: "Norway · 4 nights",
		image: photo("photo-1439853949127-fa647821eba0"),
		alt: "Mountains mirrored in a still glacial lake",
	},
	{
		id: "black-forest",
		place: "Black Forest",
		detail: "Germany · Cabin weekend",
		image: photo("photo-1418065460487-3e41a6c84dc5"),
		alt: "Pine forest fading into morning fog",
	},
	{
		id: "chamonix",
		place: "Chamonix",
		detail: "France · Ski week",
		image: photo("photo-1506905925346-21bda4d32df4"),
		alt: "Mountain range above a sea of clouds",
	},
	{
		id: "london",
		place: "London",
		detail: "England · City break",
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
			<div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 via-black/35 to-transparent px-5 pt-16 pb-5 text-white">
				<p className="font-semibold text-xl tracking-tight">{trip.place}</p>
				<p className="mt-0.5 text-sm text-white/80">{trip.detail}</p>
			</div>
		</SwipeCard>
	);
}

function SwipeCardsPreview() {
	return (
		<SwipeCards label="Trip ideas" deckClassName="w-60">
			{trips.slice(0, 5).map((trip) => (
				<TripCard key={trip.id} trip={trip} />
			))}
		</SwipeCards>
	);
}

export default SwipeCardsPreview;
