import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import { loadEnvFiles } from "@tentui.com/env/load";
import type { NextConfig } from "next";

loadEnvFiles();

// Legacy /docs/components/<slug> URLs only redirect to /components/<slug> when
// that component page exists; anything else falls through to /components.
const componentSlugs = readdirSync(
	path.join(import.meta.dirname, "src/content/components"),
)
	.filter((file) => file.endsWith(".mdx"))
	.map((file) => file.slice(0, -".mdx".length));

type BlockManifestEntry = {
	name: string;
	categories?: string[];
};

const blockEntries = JSON.parse(
	readFileSync(
		path.join(import.meta.dirname, "src/registry/__blocks__.json"),
		"utf8",
	),
) as BlockManifestEntry[];

const blockCategoryNames = new Set(
	blockEntries.flatMap((block) => block.categories ?? []),
);

// Direct /blocks/<name> hits (e.g. from AI citations or external links)
// redirect to the canonical category section anchor without colliding with
// the /blocks/<category> hub pages.
const blockRedirects = blockEntries.flatMap((block) => {
	const category = block.categories?.[0];
	if (!category || blockCategoryNames.has(block.name)) return [];
	return [
		{
			source: `/blocks/${block.name}`,
			destination: `/blocks/${category}#${block.name}`,
			statusCode: 301 as const,
		},
	];
});

// Posts that moved or were removed. The company app keeps this list, and every
// post has a Markdown twin at `<address>.mdx`.
const movedPosts = Object.entries(
	JSON.parse(
		readFileSync(
			path.join(import.meta.dirname, "src/content/blog-redirects.json"),
			"utf8",
		),
	) as Record<string, string>,
).flatMap(([source, destination]) => [
	{ source, destination, statusCode: 301 as const },
	{
		source: `${source}.mdx`,
		destination: destination.startsWith("/blog/")
			? `${destination}.mdx`
			: destination,
		statusCode: 301 as const,
	},
]);

// Negotiated HTML routes (which also serve Accept: text/markdown via
// middleware) must not be cached by shared CDNs that ignore Vary: Accept,
// while still permitting browser bfcache (no-cache rather than no-store).
const negotiatedHtmlHeaders = [
	{
		key: "Cache-Control",
		value: "private, no-cache",
	},
];

const nextConfig: NextConfig = {
	allowedDevOrigins: ["tentui.localhost", "*.tentui.localhost"],
	typedRoutes: true,
	reactCompiler: true,
	// Next externalizes shiki by default, and OpenNext then bundles the package
	// root (every language and theme) into the Worker. Bundling it lets
	// Turbopack keep only the grammars src/components/mdx/highlighter.ts imports.
	transpilePackages: ["shiki"],
	turbopack: {
		root: path.resolve(import.meta.dirname, "../.."),
	},
	images: {
		remotePatterns: [
			{
				protocol: "https",
				hostname: "cdn.tentui.com",
			},
		],
	},
	async redirects() {
		return [
			// The combined text/visual category was split in two.
			{
				source: "/components/category/text-and-visual-effects",
				destination: "/components/category/text-animations",
				statusCode: 301,
			},
			// OpenNext returns the destination uncompiled when no param matched,
			// so "/" on www would redirect to a literal "/:path*" (a 404).
			{
				source: "/",
				has: [{ type: "host", value: "www\\.tentui\\.com" }],
				destination: "https://tentui.com/",
				statusCode: 301,
			},
			{
				source: "/:path*",
				has: [{ type: "host", value: "www\\.tentui\\.com" }],
				destination: "https://tentui.com/:path*",
				statusCode: 301,
			},
			{
				source: "/about",
				destination: "/",
				permanent: true,
			},
			{
				source: "/brand",
				destination: "/",
				permanent: true,
			},
			{
				source: "/sponsors",
				destination: "/sponsor",
				permanent: true,
			},
			{
				source: "/pricing",
				destination: "/blocks/pricing",
				permanent: true,
			},
			{
				source: "/docs/introduction",
				destination: "/docs",
				statusCode: 301,
			},
			...blockRedirects,
			{
				source: "/docs/components",
				destination: "/components",
				permanent: true,
			},
			{
				source: "/docs/setup",
				destination: "/docs/installation",
				permanent: true,
			},
			{
				source: "/docs/usage",
				destination: "/docs/installation",
				permanent: true,
			},
			{
				source: "/docs/components/password-input",
				destination: "/blog/accessible-password-input-shadcn",
				permanent: true,
			},
			{
				source: `/docs/components/:slug(${componentSlugs.join("|")})`,
				destination: "/components/:slug",
				statusCode: 301,
			},
			// Removed components (e.g. world-map) have no replacement page.
			{
				source: "/docs/components/:path+",
				destination: "/components",
				statusCode: 301,
			},
			{
				source: "/components/:slug(live-cursors|code-morph)",
				destination: "/components",
				statusCode: 301,
			},
			...movedPosts,
			{
				source: "/demo/email-dock",
				destination: "/components/email-dock",
				permanent: true,
			},
		];
	},
	async headers() {
		return [
			{
				source: "/:path*",
				headers: [
					{ key: "X-Content-Type-Options", value: "nosniff" },
					{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
					// Component and block pages embed /preview/* in same-origin
					// iframes, so allow the site itself as a framer.
					{ key: "X-Frame-Options", value: "SAMEORIGIN" },
					{ key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
					// No includeSubDomains: other tentui.com subdomains aren't
					// verified to be HTTPS-only.
					{ key: "Strict-Transport-Security", value: "max-age=31536000" },
				],
			},
			{
				source: "/capture/:path*",
				headers: [
					{
						key: "X-Robots-Tag",
						value: "noindex, nofollow",
					},
				],
			},
			{
				source: "/components/:slug([^.]+)",
				headers: negotiatedHtmlHeaders,
			},
			{
				source: "/docs",
				headers: negotiatedHtmlHeaders,
			},
			{
				source: "/docs/:slug([^.]+)",
				headers: negotiatedHtmlHeaders,
			},
			{
				source: "/blog/:slug([^.]+)",
				headers: negotiatedHtmlHeaders,
			},
		];
	},
	async rewrites() {
		return [
			{
				source: "/docs/:slug.mdx",
				destination: "/docs.mdx/:slug",
			},
			{
				source: "/components/:slug.mdx",
				destination: "/doc.mdx/:slug",
			},
			{
				source: "/blog/:slug.mdx",
				destination: "/blog.mdx/:slug",
			},
			{
				source: "/blocks/:name.mdx",
				destination: "/block.mdx/:name",
			},
			{
				source: "/registry/rss",
				destination: "/rss",
			},
		];
	},
};

export default nextConfig;

initOpenNextCloudflareForDev();
