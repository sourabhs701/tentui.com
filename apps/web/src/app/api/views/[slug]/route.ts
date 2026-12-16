import { isBrowserStatEvent, recordStat } from "@/lib/component-stats";
import { isRegistrySlug } from "@/lib/registry-slugs";
import { getViews, isBotRequest, isSameOriginRequest } from "@/lib/views";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
	const { slug } = await params;
	if (!isRegistrySlug(slug))
		return Response.json({ count: 0 }, { status: 404 });

	const count = await getViews(slug);

	return Response.json(
		{ count },
		{ headers: { "Cache-Control": "public, s-maxage=300" } },
	);
}

/**
 * Records a demand signal for a registry item: `{ "event": "view" }` (the
 * default), `"copy_command"` or `"copy_code"`. Sent by
 * `sendComponentSignal` in src/lib/component-signals.ts.
 */
export async function POST(request: Request, { params }: RouteContext) {
	const { slug } = await params;
	if (!isRegistrySlug(slug)) return new Response(null, { status: 404 });

	const body = (await request.json().catch(() => null)) as {
		event?: unknown;
	} | null;
	const event = body?.event ?? "view";
	if (!isBrowserStatEvent(event)) return new Response(null, { status: 400 });

	if (
		isSameOriginRequest(request) &&
		!isBotRequest(request.headers.get("user-agent"))
	) {
		await recordStat({ slug, event, headers: request.headers }).catch(
			console.error,
		);
	}

	return new Response(null, {
		status: 204,
		headers: { "Cache-Control": "no-store" },
	});
}
