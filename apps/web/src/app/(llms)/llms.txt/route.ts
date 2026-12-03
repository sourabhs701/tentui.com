import { blockCategories } from "@/config/registry";
import { SITE_INFO } from "@/config/site";
import { getAllBlocks } from "@/lib/blocks";
import { getBlogPosts, getComponentDocs, getDocs } from "@/lib/documents";
import { LLMS_SUMMARY } from "@/lib/llms";
import { getRegistryItemNamespace } from "@/utils/registry";

export const revalidate = false;
export const dynamic = "force-static";

function getDocHtmlUrl(slug: string) {
	return slug === "introduction"
		? `${SITE_INFO.url}/docs`
		: `${SITE_INFO.url}/docs/${slug}`;
}

function getBlockHtmlUrl(item: { name: string; categories?: string[] }) {
	const category = item.categories?.find((categoryName) =>
		blockCategories.some((candidate) => candidate.name === categoryName),
	);
	return category
		? `${SITE_INFO.url}/blocks/${category}#${item.name}`
		: `${SITE_INFO.url}/blocks`;
}

export async function GET() {
	const components = getComponentDocs();
	const docs = getDocs();
	const posts = getBlogPosts();
	const blocks = await getAllBlocks();
	const content = `# ${SITE_INFO.name}

> ${LLMS_SUMMARY}

Add the registry to the \`registries\` field of \`components.json\` with \`"@tentui": "${SITE_INFO.url}/r/{name}.json"\`, then run \`npx shadcn@latest add @tentui/<name>\`. Without the registry entry, run \`npx shadcn@latest add ${SITE_INFO.url}/r/<name>.json\`. Each entry below links to its Markdown (\`.mdx\`) document and includes its canonical HTML URL for browsing and citations. Requests to \`/components/<slug>\`, \`/docs\`, \`/docs/<slug>\`, and \`/blog/<slug>\` with \`Accept: text/markdown\` also return Markdown directly.

- [Complete documentation](${SITE_INFO.url}/llms-full.txt): All TentUI component documentation, block source, and blog guides in one document.
- [Getting started](${SITE_INFO.url}/docs): Installation, registry, and MCP setup guides.
- [Components](${SITE_INFO.url}/components): Reusable React components with installation and usage documentation.
- [Blocks](${SITE_INFO.url}/blocks): Production-ready interface sections and page blocks.
- [Blog](${SITE_INFO.url}/blog): Guides to building React and shadcn/ui interfaces with TentUI components.
- [License](${SITE_INFO.url}/license): Terms for using and redistributing TentUI items.

## Getting started

${docs.map((item) => `- [${item.metadata.title}](${SITE_INFO.url}/docs/${item.slug}.mdx) ([HTML](${getDocHtmlUrl(item.slug)})): ${item.metadata.description}`).join("\n")}

## Components

${components.map((item) => `- [${item.metadata.title}](${SITE_INFO.url}/components/${item.slug}.mdx) ([HTML](${SITE_INFO.url}/components/${item.slug})): ${item.metadata.description} Install: \`npx shadcn@latest add ${getRegistryItemNamespace(item.slug)}\``).join("\n")}

## Block categories

${blockCategories.map((category) => `- [${category.heading}](${SITE_INFO.url}/blocks/${category.name}): ${category.description}`).join("\n")}

## Blocks

${blocks.map((item) => `- [${item.title ?? item.name}](${SITE_INFO.url}/blocks/${item.name}.mdx) ([HTML](${getBlockHtmlUrl(item)})): ${item.description ?? "A production-ready TentUI block."}`).join("\n")}

## Blog

${posts.map((item) => `- [${item.metadata.title}](${SITE_INFO.url}/blog/${item.slug}.mdx) ([HTML](${SITE_INFO.url}/blog/${item.slug})): ${item.metadata.description}`).join("\n")}
`;

	return new Response(content, {
		headers: {
			"Content-Type": "text/markdown;charset=utf-8",
		},
	});
}
