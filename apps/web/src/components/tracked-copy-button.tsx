"use client";

import { type EventName, type EventProperties, trackEvent } from "@/lib/events";
import {
	CopyButton,
	type CopyButtonProps,
} from "@/registry/components/copy-button/copy-button";

export type TrackedCopyButtonProps = CopyButtonProps & {
	eventName: EventName;
	eventProperties?: EventProperties;
};

export function TrackedCopyButton({
	eventName,
	eventProperties,
	onCopySuccess,
	...props
}: TrackedCopyButtonProps) {
	return (
		<CopyButton
			{...props}
			onCopySuccess={(copiedText) => {
				trackEvent({
					name: eventName,
					properties: eventProperties,
				});
				onCopySuccess?.(copiedText);
			}}
		/>
	);
}
