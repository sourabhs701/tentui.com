/**
 * URLs for the dynamic Open Graph cards rendered by `src/app/og`.
 *
 * Both routes only need `title`, so links shared before a parameter existed
 * keep rendering.
 */

// Components whose dark capture makes the stronger card: glows, colour on
// black, or a light capture that sits on a grey scrim. Everything else uses
// the light capture, which stands out most against the blue canvas.
const DARK_PREVIEWS = new Set([
	"bubble-wrap",
	"coach-tour",
	"contribution-heat",
	"glass-toggle",
	"like-burst",
	"liquid-glass-carousel",
	"morph-dialog",
	"rotary-knob",
	"sparkline-stat",
	"time-ring",
]);

/** The card for a component page, built around its preview capture. */
export function componentOgImage({
	slug,
	title,
	description,
}: {
	slug: string;
	title: string;
	description: string;
}) {
	const params = new URLSearchParams({ title, description, slug });
	if (DARK_PREVIEWS.has(slug)) params.set("theme", "dark");
	return `/og/component?${params}`;
}

/**
 * The card for any other page. `label` is a small tag above the title and
 * `path` completes the `tentui.com` address line. `previews` names components
 * whose captures are shown beside the text: one in a frame, three as a pile.
 */
export function simpleOgImage({
	title,
	description,
	label,
	path,
	previews,
}: {
	title: string;
	description?: string;
	label?: string;
	path?: string;
	previews?: readonly [string] | readonly [string, string, string];
}) {
	const params = new URLSearchParams({ title });
	if (description) params.set("description", description);
	if (label) params.set("label", label);
	if (path) params.set("path", path);
	if (previews) params.set("previews", previews.join(","));
	if (previews?.length === 1 && DARK_PREVIEWS.has(previews[0])) {
		params.set("theme", "dark");
	}
	return `/og/simple?${params}`;
}

/** The site-wide default card, also the home page's. */
export const SITE_OG_IMAGE = simpleOgImage({
	title: "Animated components for shadcn/ui",
	description:
		"Free, source-available React components and landing-page blocks. Install them with the shadcn CLI and own the source.",
	previews: ["reaction-bar", "glass-toggle", "liquid-glass-menu"],
});
