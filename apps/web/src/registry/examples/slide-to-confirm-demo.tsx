"use client";

import { LockOpenIcon, PowerIcon } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";

import {
	SlideToConfirm,
	type SlideToConfirmStatus,
} from "@/registry/components/slide-to-confirm/slide-to-confirm";

const wait = (ms: number) =>
	new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="flex w-full flex-col gap-3">
			<p className="font-medium text-muted-foreground text-sm">{title}</p>
			{children}
		</section>
	);
}

function PowerOff() {
	const [status, setStatus] = useState<SlideToConfirmStatus>("idle");

	return (
		<div className="flex flex-col gap-2">
			<SlideToConfirm
				variant="destructive"
				size="lg"
				icon={<PowerIcon className="text-red-600" />}
				status={status}
				onStatusChange={setStatus}
				releaseLabel="Release to power off"
				pressAgainLabel="Press again to power off"
				confirmedLabel="Powered off"
			>
				Slide to power off
			</SlideToConfirm>
			<button
				type="button"
				onClick={() => setStatus("idle")}
				disabled={status === "idle"}
				className="self-start rounded-md py-1 text-muted-foreground text-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
			>
				Turn it back on
			</button>
		</div>
	);
}

function Transfer() {
	const attempts = useRef(0);

	return (
		<SlideToConfirm
			variant="success"
			releaseLabel="Release to send"
			pressAgainLabel="Press again to send"
			pendingLabel="Sending"
			confirmedLabel="Sent"
			errorLabel="Bank timed out. Try again"
			onConfirm={async () => {
				attempts.current += 1;
				await wait(1100);
				// The first of every two tries fails, to show the way back.
				if (attempts.current % 2 === 1) throw new Error("Bank timed out");
			}}
			onError={() => {}}
			resetDelay={2200}
		>
			Slide to send $250
		</SlideToConfirm>
	);
}

function SlideToConfirmDemo() {
	return (
		<div className="flex w-full max-w-sm flex-col gap-9 py-4">
			<Section title="Controlled, destructive">
				<PowerOff />
			</Section>
			<Section title="Fails the first time">
				<Transfer />
			</Section>
			<Section title="Small, resets by itself">
				<SlideToConfirm
					size="sm"
					icon={<LockOpenIcon />}
					releaseLabel="Release to unlock"
					pressAgainLabel="Press again to unlock"
					confirmedLabel="Unlocked"
					resetDelay={1600}
				>
					Slide to unlock
				</SlideToConfirm>
			</Section>
			<Section title="Disabled">
				<SlideToConfirm disabled>Slide to archive</SlideToConfirm>
			</Section>
		</div>
	);
}

export default SlideToConfirmDemo;
