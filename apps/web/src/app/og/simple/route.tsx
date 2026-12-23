import { SITE_INFO } from "@/config/site";
import {
	cachedOgResponse,
	clampTitle,
	fitTitle,
	keepHyphens,
	loadPreview,
	OG_HEIGHT,
	OG_MARGIN,
	OG_WIDTH,
	OgAddress,
	OgBrand,
	OgCanvas,
	OgLabel,
	type OgPreview,
	OgPreviewFrame,
	OgTagline,
	OgTitle,
	OgWatermark,
	ogImageResponse,
	parseSlug,
	parseTheme,
	summarize,
} from "../card";
import { clampParam } from "../params";

const MAX_PREVIEWS = 3;

// One preview sits in a frame beside the text, as on a component card.
const FRAME_WIDTH = 520;
const FRAME_TEXT_WIDTH = OG_WIDTH - OG_MARGIN * 2 - FRAME_WIDTH - 48;
// Three overlap in a loose pile, which leaves the text this much room.
const WALL_TEXT_WIDTH = 456;
const TEXT_WIDTH = 900;

const TITLE_SIZES = [104, 92, 80, 70, 62, 56] as const;
const WALL_TITLE_SIZES = [84, 76, 68, 62, 56, 50] as const;
const FRAME_TITLE_SIZES = [80, 72, 64, 58, 52, 46, 42] as const;

const PATH = /^\/[a-z0-9/-]{0,63}$/;

function parsePreviews(value: string | null) {
	const slugs = (value ?? "").split(",").map(parseSlug);
	return slugs
		.filter((slug): slug is string => slug !== null)
		.slice(0, MAX_PREVIEWS);
}

/**
 * `/og/simple?title=&description=&label=&path=&previews=&theme=`
 *
 * The card for every page that isn't a component: a title and a short
 * description on the brand canvas. `label` adds a small tag above the title
 * ("Blog") and `path` completes the address line. `previews` takes component
 * slugs: one shows its capture in a frame beside the text (in `theme`, light
 * by default), three show theirs as a pile on the right. Only `title` is
 * needed, so share URLs from before the redesign still work.
 */
export function GET(request: Request) {
	return cachedOgResponse(request, () => render(request));
}

async function render(request: Request) {
	const { searchParams } = new URL(request.url);
	const description = clampParam(searchParams.get("description"), 400);
	const label = clampParam(searchParams.get("label"), 24);
	const requestedPath = searchParams.get("path") ?? "";
	const path = PATH.test(requestedPath) ? requestedPath : "";

	const slugs = parsePreviews(searchParams.get("previews"));
	const single = slugs.length < MAX_PREVIEWS ? slugs[0] : undefined;
	// The middle tile of a pile is dark, so it shows both themes.
	const loaded = await Promise.all(
		single
			? [loadPreview(single, parseTheme(searchParams.get("theme")))]
			: slugs.map((slug, index) =>
					loadPreview(slug, index === 1 ? "dark" : "light"),
				),
	);
	const previews = loaded.filter((preview) => preview !== null);
	const frame = single ? previews[0] : undefined;
	const wall = previews.length === MAX_PREVIEWS ? previews : null;

	const width = frame ? FRAME_TEXT_WIDTH : wall ? WALL_TEXT_WIDTH : TEXT_WIDTH;
	const title = keepHyphens(
		clampTitle(searchParams.get("title"), 90, SITE_INFO.name),
	);
	const tagline = keepHyphens(
		summarize(description, frame ? 72 : wall ? 96 : 118),
	);
	// A label takes its height out of what the title may use, so the text
	// block never climbs into the brand row.
	const room = label ? 52 : 0;
	const titleSize = frame
		? fitTitle(title, width, FRAME_TITLE_SIZES, 240 - room)
		: wall
			? fitTitle(title, width, WALL_TITLE_SIZES, 230 - room)
			: fitTitle(title, width, TITLE_SIZES, 216 - room / 2);

	return ogImageResponse(
		<OgCanvas>
			{wall ? <PreviewWall previews={wall} /> : null}
			{frame || wall ? null : <OgWatermark />}

			<div
				style={{
					display: "flex",
					flexDirection: "column",
					height: "100%",
					justifyContent: "space-between",
					padding: OG_MARGIN,
					width: frame ? OG_MARGIN + FRAME_TEXT_WIDTH + 48 : "100%",
				}}
			>
				<OgBrand />

				<div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
					<div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
						{label ? <OgLabel>{label}</OgLabel> : null}
						<OgTitle size={titleSize} width={width}>
							{title}
						</OgTitle>
						{tagline ? <OgTagline width={width}>{tagline}</OgTagline> : null}
					</div>
					<OgAddress path={path} />
				</div>
			</div>

			{frame ? (
				<div
					style={{
						alignItems: "center",
						display: "flex",
						height: "100%",
						paddingBottom: 20,
						paddingRight: OG_MARGIN,
					}}
				>
					<OgPreviewFrame preview={frame} width={FRAME_WIDTH} />
				</div>
			) : null}
		</OgCanvas>,
		{
			text: `${title}${tagline}${label}${path}`,
			// Asked for previews and couldn't show them: let it be retried soon.
			degraded: slugs.length > 0 && !frame && !wall,
		},
	);
}

function PreviewWall({ previews }: { previews: OgPreview[] }) {
	const [first, second, third] = previews;
	if (!first || !second || !third) return null;

	const tile = { radius: 24, shadow: 12, width: 344 } as const;
	const at = (left: number, top: number, degrees: number) =>
		({
			left,
			position: "absolute",
			top,
			transform: `rotate(${degrees}deg)`,
		}) as const;

	return (
		<div
			style={{
				display: "flex",
				height: OG_HEIGHT,
				left: 0,
				position: "absolute",
				top: 0,
				width: OG_WIDTH,
			}}
		>
			<OgPreviewFrame {...tile} preview={first} style={at(818, 30, 2.5)} />
			<OgPreviewFrame {...tile} preview={second} style={at(544, 186, -2.5)} />
			<OgPreviewFrame {...tile} preview={third} style={at(806, 340, 1.5)} />
		</div>
	);
}
