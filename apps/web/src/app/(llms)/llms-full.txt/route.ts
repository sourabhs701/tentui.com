import { blockCategories } from "@/config/registry";
import { SITE_INFO } from "@/config/site";
import { getAllBlocks } from "@/lib/blocks";
import { getBlogPosts, getComponentDocs, getDocs } from "@/lib/documents";
import {
	getBlockLLMText,
	getComponentLLMText,
	getCreatedAt,
	getISODate,
	LLMS_SUMMARY,
} from "@/lib/llms";

export const revalidate = false;
export const dynamic = "force-static";

function frontmatter(values: Record<string, string | undefined>) {
	return `---\n${Object.entries(values)
		.filter((entry): entry is [string, string] => Boolean(entry[1]))
		.map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
		.join("\n")}\n---`;
}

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
	const docsContent = await Promise.all(
		docs.map(async (item) => {
			return `${frontmatter({
				title: item.metadata.title,
				description: item.metadata.description,
				last_updated: getISODate(item.metadata.updatedAt),
				source: getDocHtmlUrl(item.slug),
				markdown: `${SITE_INFO.url}/docs/${item.slug}.mdx`,
			})}\n\n${await getComponentLLMText(item)}`;
		}),
	);
	const componentContent = await Promise.all(
		components.map(async (item) => {
			return `${frontmatter({
				title: item.metadata.title,
				description: item.metadata.description,
				last_updated: getISODate(item.metadata.updatedAt),
				source: `${SITE_INFO.url}/components/${item.slug}`,
				markdown: `${SITE_INFO.url}/components/${item.slug}.mdx`,
			})}\n\n${await getComponentLLMText(item)}`;
		}),
	);
	const postContent = await Promise.all(
		posts.map(async (item) => {
			return `${frontmatter({
				title: item.metadata.title,
				description: item.metadata.description,
				author: item.metadata.author,
				published: getISODate(item.metadata.createdAt),
				last_updated: getISODate(item.metadata.updatedAt),
				source: `${SITE_INFO.url}/blog/${item.slug}`,
				markdown: `${SITE_INFO.url}/blog/${item.slug}.mdx`,
			})}\n\n${await getComponentLLMText(item)}`;
		}),
	);
	const blockContent = blocks.map((item) => {
		return `${frontmatter({
			title: item.title ?? item.name,
			description: item.description,
			added: getCreatedAt(item),
			source: getBlockHtmlUrl(item),
			markdown: `${SITE_INFO.url}/blocks/${item.name}.mdx`,
			registry: `${SITE_INFO.url}/r/${item.name}.json`,
		})}\n\n${getBlockLLMText(item)}`;
	});
	const content = `# ${SITE_INFO.name} complete documentation

> ${LLMS_SUMMARY}

This document contains the complete TentUI component documentation, block source, and blog guides intended for technical reference and LLM consumption.

## Getting started

${docsContent.join("\n\n")}

## Components

${componentContent.join("\n\n")}

## Blocks

${blockCategories.map((category) => `- [${category.heading}](${SITE_INFO.url}/blocks/${category.name}): ${category.description}`).join("\n")}

${blockContent.join("\n\n")}

## Blog

${postContent.join("\n\n")}
`;

	return new Response(content, {
		headers: {
			"Content-Type": "text/markdown;charset=utf-8",
			"X-Robots-Tag": "noindex, follow",
		},
	});
}
