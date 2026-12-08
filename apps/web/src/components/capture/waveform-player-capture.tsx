"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

import WaveformPlayerPreview from "@/registry/examples/waveform-player-preview";

type MediaClock = { position: number; startedAt: number | null; rate: number };

/**
 * Swaps real media playback for a clock that reads `performance.now()`.
 *
 * The video recorder steps a virtual clock frame by frame, while an `<audio>`
 * element plays on wall-clock time, so the playhead would race ahead of the
 * frames (and the clip would end mid-take). With this in place `play()`,
 * `pause()`, `currentTime`, `paused`, and `playbackRate` follow the page clock,
 * nothing is decoded or played out loud, and `play`, `pause`, and `ended`
 * still fire for the player. Returns a function that restores the originals.
 */
function installVirtualMediaClock() {
	const proto = HTMLMediaElement.prototype;
	const descriptors = {
		currentTime: Object.getOwnPropertyDescriptor(proto, "currentTime"),
		paused: Object.getOwnPropertyDescriptor(proto, "paused"),
		playbackRate: Object.getOwnPropertyDescriptor(proto, "playbackRate"),
	};
	const play = proto.play;
	const pause = proto.pause;
	const clocks = new WeakMap<HTMLMediaElement, MediaClock>();

	const clockOf = (media: HTMLMediaElement) => {
		let clock = clocks.get(media);
		if (!clock) {
			clock = { position: 0, startedAt: null, rate: 1 };
			clocks.set(media, clock);
		}
		return clock;
	};
	const fire = (media: HTMLMediaElement, ...types: string[]) => {
		setTimeout(() => {
			for (const type of types) media.dispatchEvent(new Event(type));
		});
	};
	const positionOf = (media: HTMLMediaElement, clock: MediaClock) => {
		if (clock.startedAt === null) return clock.position;
		const position =
			clock.position +
			((performance.now() - clock.startedAt) / 1000) * clock.rate;
		if (Number.isFinite(media.duration) && position >= media.duration) {
			clock.position = media.duration;
			clock.startedAt = null;
			fire(media, "pause", "ended");
			return media.duration;
		}
		return position;
	};

	Object.defineProperty(proto, "currentTime", {
		configurable: true,
		get(this: HTMLMediaElement) {
			return positionOf(this, clockOf(this));
		},
		set(this: HTMLMediaElement, value: number) {
			const clock = clockOf(this);
			clock.position = value;
			if (clock.startedAt !== null) clock.startedAt = performance.now();
		},
	});
	Object.defineProperty(proto, "paused", {
		configurable: true,
		get(this: HTMLMediaElement) {
			positionOf(this, clockOf(this));
			return clockOf(this).startedAt === null;
		},
	});
	Object.defineProperty(proto, "playbackRate", {
		configurable: true,
		get(this: HTMLMediaElement) {
			return clockOf(this).rate;
		},
		set(this: HTMLMediaElement, value: number) {
			const clock = clockOf(this);
			clock.position = positionOf(this, clock);
			if (clock.startedAt !== null) clock.startedAt = performance.now();
			clock.rate = value;
		},
	});
	proto.play = function (this: HTMLMediaElement) {
		const clock = clockOf(this);
		if (clock.startedAt === null) {
			if (clock.position >= this.duration) clock.position = 0;
			clock.startedAt = performance.now();
			fire(this, "play");
		}
		return Promise.resolve();
	};
	proto.pause = function (this: HTMLMediaElement) {
		const clock = clockOf(this);
		if (clock.startedAt === null) return;
		clock.position = positionOf(this, clock);
		clock.startedAt = null;
		fire(this, "pause");
	};

	return () => {
		for (const [key, descriptor] of Object.entries(descriptors)) {
			if (descriptor) Object.defineProperty(proto, key, descriptor);
		}
		proto.play = play;
		proto.pause = pause;
	};
}

/**
 * Capture scene for the 480x360 component card.
 *
 * Renders the docs preview, paused mid-clip, and holds the stage's readiness
 * check until the player has its metadata, so stills never catch the loading
 * state. Motion captures (`?motion`) run playback on the page clock (see
 * `installVirtualMediaClock`) so the playhead stays in step with every frame.
 */
export function WaveformPlayerCapture() {
	const rootRef = useRef<HTMLDivElement>(null);

	// Layout effects run before the player's passive effects touch the element.
	useLayoutEffect(() => {
		if (!new URLSearchParams(window.location.search).has("motion")) return;
		return installVirtualMediaClock();
	}, []);

	useEffect(() => {
		const root = rootRef.current;
		if (!root) return;
		// The stage waits on finite animations; this one ends when the clip is ready.
		const hold = root.animate([{ opacity: 1 }, { opacity: 1 }], {
			duration: 10_000,
		});
		const check = () => {
			if (
				root.querySelector('[data-slot="waveform-player"][data-status="ready"]')
			)
				hold.finish();
		};
		const observer = new MutationObserver(check);
		observer.observe(root, {
			attributeFilter: ["data-status"],
			attributes: true,
			subtree: true,
		});
		check();
		return () => {
			observer.disconnect();
			hold.cancel();
		};
	}, []);

	return (
		<div ref={rootRef} className="flex w-full items-center justify-center">
			<WaveformPlayerPreview />
		</div>
	);
}
