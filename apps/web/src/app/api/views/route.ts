import { isRegistrySlug } from "@/lib/registry-slugs";
import { getAllViews } from "@/lib/views";

// View counts for every component, used to sort the components page by
// popularity.
export async function GET() {
	const views = await getAllViews();
	const counts = Object.fromEntries(
		Object.entries(views).filter(([slug]) => isRegistrySlug(slug)),
	);

	return Response.json(
		{ counts },
		{ headers: { "Cache-Control": "public, s-maxage=300" } },
	);
}
