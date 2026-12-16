import type { NextFetchEvent, NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { recordStat } from "@/lib/component-stats";
import { classifyRegistryClient, getRegistryItemSlug } from "@/lib/downloads";

const componentPathPrefix = "/components/";
const docsPathPrefix = "/docs/";
const blogPathPrefix = "/blog/";

export function middleware(request: NextRequest, event: NextFetchEvent) {
	const { pathname } = request.nextUrl;
	const registrySlug = getRegistryItemSlug(pathname);
	if (registrySlug) {
		if (request.method === "GET") {
			const client = classifyRegistryClient(request.headers);
			event.waitUntil(
				recordStat({
					slug: registrySlug,
					event: client.event,
					source: client.source,
					// Only installs are deduplicated per visitor; other fetches
					// are tallied by client so the noise stays measurable.
					headers: client.event === "install" ? request.headers : null,
				}).catch(console.error),
			);
		}
		return NextResponse.next();
	}

	const markdownPathname = getMarkdownPathname(pathname);
	if (!markdownPathname) {
		return NextResponse.next();
	}

	if (!acceptsMarkdown(request.headers.get("accept"))) {
		const response = NextResponse.next();
		response.headers.append("Vary", "Accept");
		return response;
	}

	const url = request.nextUrl.clone();
	url.pathname = markdownPathname;
	const response = NextResponse.rewrite(url);
	response.headers.append("Vary", "Accept");
	return response;
}

export const config = {
	matcher: [
		"/components/:slug",
		"/docs",
		"/docs/:slug",
		"/blog/:slug",
		"/r/:path*",
	],
};

function acceptsMarkdown(accept: string | null) {
	if (!accept) return false;

	return accept.split(",").some((range) => {
		const [mediaType, ...parameters] = range
			.split(";")
			.map((part) => part.trim());

		if (mediaType.toLowerCase() !== "text/markdown") return false;

		const quality = parameters
			.map((parameter) => parameter.split("=", 2))
			.find(([name]) => name.trim().toLowerCase() === "q")?.[1];

		return quality === undefined || Number(quality) > 0;
	});
}

function getMarkdownPathname(pathname: string): string | null {
	if (pathname.endsWith(".mdx")) return null;
	if (pathname === "/components/rss" || pathname === "/blog/rss") return null;

	if (pathname.startsWith(componentPathPrefix)) {
		const slug = pathname.slice(componentPathPrefix.length);
		return slug ? `/doc.mdx/${slug}` : null;
	}

	if (pathname === "/docs") {
		return "/docs.mdx/introduction";
	}

	if (pathname.startsWith(docsPathPrefix)) {
		const slug = pathname.slice(docsPathPrefix.length);
		return slug ? `/docs.mdx/${slug}` : null;
	}

	if (pathname.startsWith(blogPathPrefix)) {
		const slug = pathname.slice(blogPathPrefix.length);
		return slug ? `/blog.mdx/${slug}` : null;
	}

	return null;
}
