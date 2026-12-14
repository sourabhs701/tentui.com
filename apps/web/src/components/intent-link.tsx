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
 * Prefetching is off until our host serves Next 16 segment prefetches.
 *
 * On Cloudflare Workers (OpenNext 1.20) a segment prefetch such as
 * `next-router-segment-prefetch: /_tree` gets the full ~240KB page RSC payload
 * back from the cache. The client can't use it and retries ~10 times, so one
 * prefetched link cost ~10 full-page requests (2.4MB) and the click fetched the
 * page again anyway. That, multiplied over the header and lists, tripped the
 * zone's rate limiting (Cloudflare error 1015, TNT-288). Without prefetch a
 * navigation is a single cached RSC request.
 *
 * Flip this back on once `/_tree` responses are small (check with curl and the
 * headers above); the hover-intent logic below is ready for it.
 */
const PREFETCH_ON_INTENT = false as boolean;

/**
 * How long the pointer has to rest on a link before it counts as intent. A
 * cursor sweeping across a list spends ~10-40ms on each row, while someone
 * about to click lingers well past this, so the prefetch still lands first.
 */
const HOVER_INTENT_DELAY_MS = 120;

/**
 * `next/link` that never prefetches on entering the viewport. Use it for every
 * internal link on the site: Next's default prefetches each visible link.
 *
 * With `PREFETCH_ON_INTENT` on, it prefetches on intent instead: a hover that
 * rests for `HOVER_INTENT_DELAY_MS`, keyboard focus, or a touch. Once shown,
 * the link keeps its default prefetch.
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
		if (!PREFETCH_ON_INTENT) return;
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
				if (PREFETCH_ON_INTENT && !hasIntent && hoverTimer.current === null) {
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
