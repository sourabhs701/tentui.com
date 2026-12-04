"use client";

import { RotateCwIcon } from "lucide-react";
import { useRef } from "react";

import {
	KineticHeading,
	type KineticHeadingHandle,
} from "@/registry/components/kinetic-heading/kinetic-heading";

function KineticHeadingPreview() {
	const headingRef = useRef<KineticHeadingHandle>(null);

	return (
		<div className="flex w-full max-w-md flex-col items-center gap-6 px-4 text-center">
			<KineticHeading
				ref={headingRef}
				as="h2"
				delay={120}
				className="font-semibold text-4xl text-foreground leading-[1.06] tracking-[-0.035em] sm:text-5xl"
			>
				{"Build interfaces\nthat feel alive"}
			</KineticHeading>

			<button
				type="button"
				onClick={() => headingRef.current?.replay()}
				data-slot="kinetic-heading-replay"
				className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border/80 bg-background px-3 font-medium text-muted-foreground text-xs outline-none transition-[background-color,color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
			>
				<RotateCwIcon aria-hidden="true" className="size-3" />
				Replay
			</button>
		</div>
	);
}

export default KineticHeadingPreview;
