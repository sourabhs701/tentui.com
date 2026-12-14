"use client";

import Link, { type LinkProps } from "next/link";
import {
	type AnchorHTMLAttributes,
	type ReactNode,
	useEffect,
	useRef,
	useState,
} from "react";

// Spell out the anchor props: `LinkProps` only includes them once Next has
// generated its typed-routes declarations in `.next/types`, which CI lacks.
type IntentLinkProps<RouteType> = LinkProps<RouteType> &
	Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps<RouteType>> & {
		children?: ReactNode;
	};

/**
 * How long the pointer has to rest on a link before it counts as intent. A
 * cursor sweeping across a list spends ~10-40ms on each row, while someone
 * about to click lingers well past this, so the prefetch still lands first.
 */
const HOVER_INTENT_DELAY_MS = 120;

/**
 * `next/link` that prefetches on intent instead of on entering the viewport.
 *
 * Use this for every internal link on the site. Next's default prefetches each
 * visible link, and Next 16's per-segment prefetch fans every route out into
 * several requests, so the header and lists sent ~100 background requests per
 * page view and tripped the zone's rate limiting (Cloudflare error 1015).
 *
 * Intent is a hover that rests for `HOVER_INTENT_DELAY_MS`, keyboard focus,
 * or a touch. Once shown, the link keeps its default prefetch.
 *
 * @see https://nextjs.org/docs/app/guides/prefetching#hover-triggered-prefetch
 */
export function IntentLink<RouteType>({
	prefetch,
	onMouseEnter,
	onMouseLeave,
	onFocus,
	onTouchStart,
	...props
}: IntentLinkProps<RouteType>) {
	const [hasIntent, setHasIntent] = useState(false);
	const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

	const cancelHoverIntent = () => {
		if (hoverTimer.current !== null) {
			clearTimeout(hoverTimer.current);
			hoverTimer.current = null;
		}
	};

	const showIntent = () => {
		cancelHoverIntent();
		setHasIntent(true);
	};

	// Don't fire a pending hover timer after unmount.
	useEffect(
		() => () => {
			if (hoverTimer.current !== null) clearTimeout(hoverTimer.current);
		},
		[],
	);

	return (
		<Link
			{...props}
			// `null` restores the default prefetch once the visitor shows intent.
			prefetch={hasIntent ? (prefetch ?? null) : false}
			onMouseEnter={(event) => {
				if (!hasIntent && hoverTimer.current === null) {
					hoverTimer.current = setTimeout(showIntent, HOVER_INTENT_DELAY_MS);
				}
				onMouseEnter?.(event);
			}}
			onMouseLeave={(event) => {
				cancelHoverIntent();
				onMouseLeave?.(event);
			}}
			onFocus={(event) => {
				showIntent();
				onFocus?.(event);
			}}
			onTouchStart={(event) => {
				showIntent();
				onTouchStart?.(event);
			}}
		/>
	);
}
