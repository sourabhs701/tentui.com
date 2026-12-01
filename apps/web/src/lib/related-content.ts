import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import type { RegistryItem } from "shadcn/schema";

import { COMPONENT_GROUP_DEFINITIONS } from "@/app/(registry)/(docs)/components/_components/component-groups";
import type { BlogMetadata } from "@/lib/documents";
import { blocks as registryBlocks } from "@/registry/blocks/_registry";
import { components as registryComponents } from "@/registry/components/_registry";
import { getRegistryItemNamespace, getRegistryItemUrl } from "@/utils/registry";

export type RelatedPost = {
	slug: string;
	content: string;
	metadata: Pick<
		BlogMetadata,
		"title" | "description" | "category" | "createdAt" | "updatedAt"
	>;
};

export type RelatedBlock = {
	name: string;
	title: string;
	description?: string;
	category?: string;
	href: string;
};

export type ComponentMention = {
	slug: string;
	count: number;
	firstIndex: number;
};

// Matches internal `/components/<slug>` links while ignoring code paths like
// `src/components/ui/button` or `/components/category/...`.
const COMPONENT_LINK_RE =
	/(?:^|[^a-zA-Z0-9_@.-])\/components\/([a-z0-9-]+)(?![a-z0-9-/])/g;

// Curated cross-group fallbacks for small groups so every component page shows
// genuinely relevant peer components even when a group has fewer than 4 peers.
const GROUP_FALLBACK_SLUGS: Readonly<Record<string, readonly string[]>> = {
	"feedback-and-status": [
		"prompt-chip-input",
		"stateful-button",
		"dynamic-island",
		"hold-to-confirm",
	],
	"charts-and-data": [
		"range-span",
		"tick-ruler",
		"ink-filter-bar",
		"animated-tabs",
	],
};

let cachedDefaultPosts: RelatedPost[] | null = null;

function readDefaultBlogPosts(): RelatedPost[] {
	if (cachedDefaultPosts) return cachedDefaultPosts;

	const candidates = [
		path.join(process.cwd(), "src/content/blog"),
		path.join(process.cwd(), "apps/web/src/content/blog"),
	];
	const blogDir = candidates.find((dir) => fs.existsSync(dir));
	if (!blogDir) return [];

	cachedDefaultPosts = fs
		.readdirSync(blogDir)
		.filter((file) => path.extname(file) === ".mdx")
		.map<RelatedPost>((file) => {
			const parsed = matter(fs.readFileSync(path.join(blogDir, file), "utf8"));
			return {
				slug: path.basename(file, ".mdx"),
				content: parsed.content,
				metadata: parsed.data as BlogMetadata,
			};
		})
		.sort(
			(a, b) =>
				new Date(b.metadata.createdAt).getTime() -
				new Date(a.metadata.createdAt).getTime(),
		);

	return cachedDefaultPosts;
}

function getGroupIdForSlug(slug: string): string | undefined {
	return COMPONENT_GROUP_DEFINITIONS.find((group) =>
		group.components.includes(slug),
	)?.id;
}

/**
 * Extracts valid `/components/<slug>` mentions from Markdown/MDX content,
 * ordered by mention frequency descending and first appearance ascending.
 */
export function extractComponentMentions(
	content: string,
	validSlugs: ReadonlySet<string> = new Set(
		registryComponents.map((item) => item.name),
	),
): ComponentMention[] {
	const counts = new Map<string, ComponentMention>();

	for (const match of content.matchAll(COMPONENT_LINK_RE)) {
		const slug = match[1];
		if (!slug || !validSlugs.has(slug)) continue;

		const existing = counts.get(slug);
		if (existing) {
			existing.count += 1;
		} else {
			counts.set(slug, {
				slug,
				count: 1,
				firstIndex: match.index ?? 0,
			});
		}
	}

	return [...counts.values()].sort(
		(a, b) => b.count - a.count || a.firstIndex - b.firstIndex,
	);
}

/**
 * Returns up to `limit` peer components for `slug`, prioritizing siblings from
 * the same `COMPONENT_GROUP_DEFINITIONS` group (rotated deterministically from
 * `slug`'s position to distribute internal links evenly across larger groups),
 * and falling back cleanly to curated/adjacent components when a group has
 * fewer than `limit` peers.
 */
export function getRelatedComponents(
	slug: string,
	limit = 4,
	catalog: readonly RegistryItem[] = registryComponents,
): RegistryItem[] {
	if (limit <= 0) return [];

	const byName = new Map(catalog.map((item) => [item.name, item]));
	const results: RegistryItem[] = [];
	const seen = new Set<string>([slug]);

	const pushIfAvailable = (candidateSlug: string) => {
		if (results.length >= limit || seen.has(candidateSlug)) return;
		const item = byName.get(candidateSlug);
		if (!item) return;
		seen.add(candidateSlug);
		results.push(item);
	};

	const group = COMPONENT_GROUP_DEFINITIONS.find((definition) =>
		definition.components.includes(slug),
	);

	if (group) {
		const index = group.components.indexOf(slug);
		const rotated = [
			...group.components.slice(index + 1),
			...group.components.slice(0, index),
		];
		for (const peer of rotated) {
			pushIfAvailable(peer);
		}

		const fallbackSlugs = GROUP_FALLBACK_SLUGS[group.id] ?? [];
		for (const fallback of fallbackSlugs) {
			pushIfAvailable(fallback);
		}

		// Fill any remaining slots from neighboring groups in definition order.
		const groupIndex = COMPONENT_GROUP_DEFINITIONS.findIndex(
			(definition) => definition.id === group.id,
		);
		const otherGroups = [
			...COMPONENT_GROUP_DEFINITIONS.slice(groupIndex + 1),
			...COMPONENT_GROUP_DEFINITIONS.slice(0, groupIndex),
		];
		for (const other of otherGroups) {
			for (const candidate of other.components) {
				pushIfAvailable(candidate);
				if (results.length >= limit) break;
			}
			if (results.length >= limit) break;
		}
	}

	// Final fallback if `slug` is not listed in COMPONENT_GROUP_DEFINITIONS or
	// catalog has extra items.
	for (const item of catalog) {
		pushIfAvailable(item.name);
		if (results.length >= limit) break;
	}

	return results;
}

/**
 * Scans blog posts for `/components/${slug}` references and ranks dedicated
 * guides above broad roundup posts (posts mentioning fewer distinct components
 * and mentioning `slug` more frequently rank higher).
 */
export function getRelatedGuidesForComponent<T extends RelatedPost>(
	slug: string,
	limit = 3,
	posts?: readonly T[],
	catalog: readonly RegistryItem[] = registryComponents,
): T[] {
	if (limit <= 0) return [];

	const sourcePosts = (posts ?? readDefaultBlogPosts()) as readonly T[];
	const validSlugs = new Set(catalog.map((item) => item.name));
	validSlugs.add(slug);

	const scored = sourcePosts.flatMap((post) => {
		const mentions = extractComponentMentions(post.content, validSlugs);
		const target = mentions.find((item) => item.slug === slug);
		if (!target) return [];

		const distinctCount = mentions.length;
		const specificity = target.count / distinctCount;
		return [
			{
				post,
				specificity,
				distinctCount,
				mentionCount: target.count,
				updatedTime: new Date(
					post.metadata.updatedAt || post.metadata.createdAt,
				).getTime(),
			},
		];
	});

	scored.sort(
		(a, b) =>
			b.specificity - a.specificity ||
			a.distinctCount - b.distinctCount ||
			b.mentionCount - a.mentionCount ||
			b.updatedTime - a.updatedTime,
	);

	return scored.slice(0, limit).map((entry) => entry.post);
}

/**
 * Returns TentUI blocks whose `registryDependencies` reference `slug` (via
 * registry URL `https://tentui.com/r/<slug>.json`, `@tentui/<slug>`, or bare
 * `<slug>`), with canonical `/blocks/<category>#<block.name>` links.
 */
export function getBlocksUsingComponent(
	slug: string,
	catalog: readonly RegistryItem[] = registryBlocks,
): RelatedBlock[] {
	const namespaceDep = getRegistryItemNamespace(slug);
	const urlDep = getRegistryItemUrl(slug);

	return catalog
		.filter((block) =>
			(block.registryDependencies ?? []).some(
				(dep) => dep === slug || dep === namespaceDep || dep === urlDep,
			),
		)
		.map((block) => {
			const category = block.categories?.[0];
			return {
				name: block.name,
				title: block.title ?? block.name,
				description: block.description,
				category,
				href: category
					? `/blocks/${category}#${block.name}`
					: `/blocks#${block.name}`,
			};
		});
}

/**
 * Extracts `/components/<slug>` links mentioned in a blog post, ordered by
 * mention frequency descending then first appearance ascending.
 */
export function getFeaturedComponentsForPost(
	post: Pick<RelatedPost, "content">,
	limit = 4,
	catalog: readonly RegistryItem[] = registryComponents,
): RegistryItem[] {
	if (limit <= 0) return [];

	const byName = new Map(catalog.map((item) => [item.name, item]));
	const validSlugs = new Set(byName.keys());
	const mentions = extractComponentMentions(post.content, validSlugs);

	return mentions.slice(0, limit).flatMap((mention) => {
		const item = byName.get(mention.slug);
		return item ? [item] : [];
	});
}

/**
 * Finds sibling blog posts sharing mentioned components, component categories,
 * or blog post category, ranked by relevance then recency.
 */
export function getRelatedPosts<T extends RelatedPost>(
	post: T,
	limit = 3,
	posts?: readonly T[],
	catalog: readonly RegistryItem[] = registryComponents,
): T[] {
	if (limit <= 0) return [];

	const sourcePosts = (posts ?? readDefaultBlogPosts()) as readonly T[];
	const validSlugs = new Set(catalog.map((item) => item.name));

	const postSlugs = new Set(
		extractComponentMentions(post.content, validSlugs).map((item) => item.slug),
	);
	const postGroups = new Set(
		[...postSlugs]
			.map(getGroupIdForSlug)
			.filter((groupId): groupId is string => groupId !== undefined),
	);

	const scored = sourcePosts
		.filter((candidate) => candidate.slug !== post.slug)
		.map((candidate) => {
			const candidateSlugs = new Set(
				extractComponentMentions(candidate.content, validSlugs).map(
					(item) => item.slug,
				),
			);
			const candidateGroups = new Set(
				[...candidateSlugs]
					.map(getGroupIdForSlug)
					.filter((groupId): groupId is string => groupId !== undefined),
			);

			let sharedComponents = 0;
			for (const slug of candidateSlugs) {
				if (postSlugs.has(slug)) sharedComponents += 1;
			}

			let sharedGroups = 0;
			for (const groupId of candidateGroups) {
				if (postGroups.has(groupId)) sharedGroups += 1;
			}

			const sameCategory =
				candidate.metadata.category === post.metadata.category ? 1 : 0;

			const score = sharedComponents * 10 + sharedGroups * 3 + sameCategory * 2;
			const createdTime = new Date(candidate.metadata.createdAt).getTime();

			return { post: candidate, score, createdTime };
		});

	scored.sort((a, b) => b.score - a.score || b.createdTime - a.createdTime);

	return scored.slice(0, limit).map((entry) => entry.post);
}

/**
 * Combines curated category guide slugs with auto-discovered blog posts that
 * reference components belonging to `categoryId`, deduplicated and capped at
 * `limit`.
 */
export function getRelatedGuidesForCategory<T extends RelatedPost>(
	categoryId: string,
	curatedSlugs: readonly string[],
	limit = 4,
	posts?: readonly T[],
	catalog: readonly RegistryItem[] = registryComponents,
): T[] {
	if (limit <= 0) return [];

	const sourcePosts = (posts ?? readDefaultBlogPosts()) as readonly T[];
	const bySlug = new Map(sourcePosts.map((post) => [post.slug, post]));
	const results: T[] = [];
	const seen = new Set<string>();

	for (const slug of curatedSlugs) {
		if (results.length >= limit) break;
		const post = bySlug.get(slug);
		if (!post || seen.has(post.slug)) continue;
		seen.add(post.slug);
		results.push(post);
	}

	if (results.length >= limit) return results;

	const group = COMPONENT_GROUP_DEFINITIONS.find(
		(definition) => definition.id === categoryId,
	);
	if (!group) return results;

	const groupSlugs = new Set(group.components);
	const validSlugs = new Set(catalog.map((item) => item.name));

	const autoMatches = sourcePosts
		.filter((post) => !seen.has(post.slug))
		.flatMap((post) => {
			const mentions = extractComponentMentions(post.content, validSlugs);
			const groupMentions = mentions.filter((item) =>
				groupSlugs.has(item.slug),
			);
			if (groupMentions.length === 0) return [];

			const totalGroupCount = groupMentions.reduce(
				(sum, item) => sum + item.count,
				0,
			);
			const specificity = totalGroupCount / mentions.length;
			return [
				{
					post,
					specificity,
					totalGroupCount,
					updatedTime: new Date(
						post.metadata.updatedAt || post.metadata.createdAt,
					).getTime(),
				},
			];
		})
		.sort(
			(a, b) =>
				b.specificity - a.specificity ||
				b.totalGroupCount - a.totalGroupCount ||
				b.updatedTime - a.updatedTime,
		);

	for (const entry of autoMatches) {
		if (results.length >= limit) break;
		seen.add(entry.post.slug);
		results.push(entry.post);
	}

	return results;
}
