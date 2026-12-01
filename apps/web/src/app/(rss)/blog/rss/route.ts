import { SITE_INFO } from "@/config/site";
import { createRssResponse } from "@/lib/rss";
import { absoluteUrl, getBlogRssItems } from "@/lib/rss-feeds";

export const dynamic = "force-static";
export const revalidate = false;

export function GET() {
	return createRssResponse({
		title: `Blog | ${SITE_INFO.name}`,
		description:
			"Engineering guides on React, shadcn/ui, animations, and accessible interface components.",
		url: absoluteUrl("/blog"),
		selfUrl: absoluteUrl("/blog/rss"),
		items: getBlogRssItems(),
	});
}
