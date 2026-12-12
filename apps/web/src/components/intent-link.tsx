"use client";

import Link, { type LinkProps } from "next/link";
import { useState } from "react";

/**
 * `next/link` that prefetches on intent (hover, focus, or touch) instead of on
 * entering the viewport.
 *
 * The default prefetches every visible link, and pages here list 80+ of them
 * (sidebar, component grid, footer), so one page view sent 50-100 background
 * requests and tripped the zone's rate limiting (Cloudflare error 1015). Use
 * this for any link that renders in a list; keep plain `next/link` for the few
 * primary navigation links worth warming up front.
 *
 * @see https://nextjs.org/docs/app/guides/prefetching#hover-triggered-prefetch
 */
export function IntentLink<RouteType>({
	prefetch,
	onMouseEnter,
	onFocus,
	onTouchStart,
	...props
}: LinkProps<RouteType>) {
	const [hasIntent, setHasIntent] = useState(false);

	return (
		<Link
			{...props}
			// `null` restores the default prefetch once the visitor shows intent.
			prefetch={hasIntent ? (prefetch ?? null) : false}
			onMouseEnter={(event) => {
				setHasIntent(true);
				onMouseEnter?.(event);
			}}
			onFocus={(event) => {
				setHasIntent(true);
				onFocus?.(event);
			}}
			onTouchStart={(event) => {
				setHasIntent(true);
				onTouchStart?.(event);
			}}
		/>
	);
}
