import { SITE_INFO } from "@/config/site";
import {
	cachedOgResponse,
	clampTitle,
	fitTitle,
	keepHyphens,
	loadPreview,
	OG_MARGIN,
	OG_WIDTH,
	OgAddress,
	OgBrand,
	OgCanvas,
	OgPreviewFrame,
	OgTagline,
	OgTitle,
	OgWatermark,
	ogImageResponse,
	parseSlug,
	parseTheme,
	slugFromTitle,
	summarize,
} from "../card";
import { clampParam } from "../params";

const FRAME_WIDTH = 580;
const GUTTER = 48;
const TEXT_WIDTH = OG_WIDTH - OG_MARGIN * 2 - FRAME_WIDTH - GUTTER;
const WIDE_TEXT_WIDTH = 900;

const TITLE_SIZES = [92, 84, 76, 68, 62, 56, 50] as const;
const WIDE_TITLE_SIZES = [112, 100, 88, 76, 64] as const;

/**
 * `/og/component?title=&description=&slug=&theme=`
 *
 * The card for a component page: its published preview capture in a frame
 * beside the title and a short tagline. `slug` picks the capture and `theme`
 * (light by default) its colour scheme. Share URLs without `slug` still work:
 * the slug is read from the title, and a card whose capture can't be loaded
 * falls back to a text-only layout.
 */
export function GET(request: Request) {
	return cachedOgResponse(request, () => render(request));
}

async function render(request: Request) {
	const { searchParams } = new URL(request.url);
	const title = keepHyphens(
		clampTitle(searchParams.get("title"), 60, SITE_INFO.name),
	);
	const description = clampParam(searchParams.get("description"), 400);
	const requestedSlug = parseSlug(searchParams.get("slug"));
	const slug = requestedSlug ?? slugFromTitle(title);
	const preview = await loadPreview(
		slug,
		parseTheme(searchParams.get("theme")),
	);
	const path = slug && (preview || requestedSlug) ? `/components/${slug}` : "";

	const width = preview ? TEXT_WIDTH : WIDE_TEXT_WIDTH;
	const tagline = keepHyphens(summarize(description, preview ? 84 : 120));
	const titleSize = preview
		? fitTitle(title, width, TITLE_SIZES, 200)
		: fitTitle(title, width, WIDE_TITLE_SIZES, 230);

	return ogImageResponse(
		<OgCanvas>
			{preview ? null : <OgWatermark />}

			<div
				style={{
					display: "flex",
					flexDirection: "column",
					height: "100%",
					justifyContent: "space-between",
					padding: OG_MARGIN,
					width: preview ? OG_MARGIN + TEXT_WIDTH + GUTTER : "100%",
				}}
			>
				<OgBrand />

				<div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
					<OgTitle size={titleSize} width={width}>
						{title}
					</OgTitle>
					{tagline ? <OgTagline width={width}>{tagline}</OgTagline> : null}
				</div>

				<OgAddress path={path} />
			</div>

			{preview ? (
				<div
					style={{
						alignItems: "center",
						display: "flex",
						height: "100%",
						// Sits a touch high so a long address line clears its shadow.
						paddingBottom: 20,
						paddingRight: OG_MARGIN,
					}}
				>
					<OgPreviewFrame preview={preview} width={FRAME_WIDTH} />
				</div>
			) : null}
		</OgCanvas>,
		{
			text: `${title}${tagline}${path}`,
			// Asked for a capture and didn't get one: let it be retried soon.
			degraded: Boolean(requestedSlug) && !preview,
		},
	);
}
