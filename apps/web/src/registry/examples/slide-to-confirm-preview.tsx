"use client";

import {
	SlideToConfirm,
	type SlideToConfirmProps,
} from "@/registry/components/slide-to-confirm/slide-to-confirm";

const wait = (ms: number) =>
	new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/** A checkout summary that ends in the slider. Shared with the capture scene. */
export function NightTrainCheckout(props: SlideToConfirmProps) {
	return (
		<div className="w-full max-w-80 rounded-[2.25rem] border bg-background p-2">
			<div className="flex flex-col gap-4 px-4 pt-4 pb-5">
				<div>
					<p className="font-medium text-base">Night train to Lisbon</p>
					<p className="text-muted-foreground text-sm">
						Fri 15 Jan, 22:10 from Madrid
					</p>
				</div>
				<dl className="flex flex-col gap-1.5 text-sm tabular-nums">
					<div className="flex justify-between gap-4">
						<dt className="text-muted-foreground">2 berths, lower deck</dt>
						<dd>€118.00</dd>
					</div>
					<div className="flex justify-between gap-4">
						<dt className="text-muted-foreground">Breakfast for two</dt>
						<dd>€16.50</dd>
					</div>
				</dl>
			</div>
			<SlideToConfirm
				releaseLabel="Release to pay"
				pressAgainLabel="Press again to pay"
				pendingLabel="Paying"
				confirmedLabel="Paid €134.50"
				onConfirm={() => wait(1400)}
				resetDelay={2600}
				{...props}
			>
				Slide to pay €134.50
			</SlideToConfirm>
		</div>
	);
}

function SlideToConfirmPreview() {
	return <NightTrainCheckout />;
}

export default SlideToConfirmPreview;
