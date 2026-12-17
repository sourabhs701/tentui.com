import assert from "node:assert/strict";

import { COMPONENT_GROUP_DEFINITIONS } from "../app/(registry)/(docs)/components/_components/component-groups";
import { components } from "../registry/components/_registry";
import {
	extractComponentMentions,
	getBlocksUsingComponent,
	getFeaturedComponentsForPost,
	getRelatedComponents,
	getRelatedGuidesForCategory,
	getRelatedGuidesForComponent,
	getRelatedPosts,
	type RelatedPost,
} from "./related-content";

// 1. getRelatedComponents: same-group peers, rotation, and small-group fallbacks.
const buttonPeers = getRelatedComponents("stateful-button", 4);
assert.equal(buttonPeers.length, 4);
const buttonGroup = COMPONENT_GROUP_DEFINITIONS.find(
	(group) => group.id === "buttons-and-toggles",
);
assert.ok(buttonGroup);
for (const peer of buttonPeers) {
	assert.notEqual(peer.name, "stateful-button");
	assert.ok(
		buttonGroup.components.includes(peer.name),
		`expected ${peer.name} to be in buttons-and-toggles`,
	);
}

// Ranking rules, asserted without pinning an exact order (groups grow as
// components ship, which reorders peers): same-group peers come first, then the
// group's curated fallbacks fill the remaining slots.
function groupOf(slug: string) {
	const group = COMPONENT_GROUP_DEFINITIONS.find((definition) =>
		definition.components.includes(slug),
	);
	assert.ok(group, `${slug}: expected to be in a component group`);
	return group;
}

function assertSameGroupPeersFirst(slug: string, limit: number) {
	const group = groupOf(slug);
	const related = getRelatedComponents(slug, limit).map((item) => item.name);
	const sameGroupSlots = Math.min(limit, group.components.length - 1);
	assert.equal(related.length, limit);
	assert.equal(new Set(related).size, limit, `${slug}: duplicate peers`);
	assert.equal(related.includes(slug), false, `${slug}: relates to itself`);
	for (const [index, name] of related.entries()) {
		assert.equal(
			group.components.includes(name),
			index < sameGroupSlots,
			`${slug}: ${name} at ${index} breaks same-group-first ranking`,
		);
	}
	return related;
}

// Small groups (`feedback-and-status`, `charts-and-data`) still fill 4 unique
// slots, with their same-group peers ahead of anything else.
assertSameGroupPeersFirst("agent-thinking", 4);
const chartPeers = assertSameGroupPeersFirst("chart-brush", 4);
assert.ok(
	chartPeers.includes("contribution-heat"),
	"chart-brush: expected its group peer contribution-heat",
);

// Once the group is exhausted, the curated fallback is the next pick. Size the
// limit from the group so this holds however many components the group has.
for (const [slug, fallback] of [
	["agent-thinking", "prompt-chip-input"],
	["chart-brush", "range-span"],
] as const) {
	const limit = groupOf(slug).components.length;
	const related = assertSameGroupPeersFirst(slug, limit);
	assert.equal(
		related.at(-1),
		fallback,
		`${slug}: expected curated fallback ${fallback} after its group peers`,
	);
}

// Every registry component gets 4 unique related components excluding itself.
for (const component of components) {
	const related = getRelatedComponents(component.name, 4);
	assert.equal(related.length, 4, `${component.name}: expected 4 peers`);
	assert.equal(
		related.some((item) => item.name === component.name),
		false,
		`${component.name}: should not relate to itself`,
	);
	assert.equal(
		new Set(related.map((item) => item.name)).size,
		4,
		`${component.name}: duplicate peers`,
	);
}

assert.deepEqual(getRelatedComponents("stateful-button", 0), []);

// 2. extractComponentMentions: ignores code paths like src/components/ui/button
//    and orders by frequency desc then first appearance asc.
const mentions = extractComponentMentions(
	`
Use \`src/components/ui/button.tsx\` and \`@/components/base/input.tsx\`.
See [Copy Button](/components/copy-button) and [Stateful Button](/components/stateful-button).
Later we cover [Stateful Button](/components/stateful-button#usage) again and [Hold to Confirm](/components/hold-to-confirm).
Also link [category](/components/category/buttons-and-toggles).
`,
);
assert.deepEqual(
	mentions.map((item) => [item.slug, item.count]),
	[
		["stateful-button", 2],
		["copy-button", 1],
		["hold-to-confirm", 1],
	],
);

// 3. getRelatedGuidesForComponent: ranks dedicated guides above roundup posts.
const fixturePosts: RelatedPost[] = [
	{
		slug: "roundup-post",
		metadata: {
			title: "Best Animated Components",
			description: "Roundup of many components",
			category: "Engineering",
			createdAt: "2026-11-20",
			updatedAt: "2026-11-20",
		},
		content: `
[Stateful](/components/stateful-button) [Stateful again](/components/stateful-button)
[Copy](/components/copy-button) [OTP](/components/otp-field) [Tabs](/components/animated-tabs)
[Sheet](/components/snap-sheet) [Tooltip](/components/fluid-tooltip)
`,
	},
	{
		slug: "dedicated-loading-guide",
		metadata: {
			title: "Shadcn Loading Button Guide",
			description: "Deep dive on loading buttons",
			category: "Engineering",
			createdAt: "2026-10-01",
			updatedAt: "2026-10-01",
		},
		content: `
Build a [Stateful Button](/components/stateful-button) with loading states.
Check [Stateful Button](/components/stateful-button) API.
`,
	},
	{
		slug: "pair-guide",
		metadata: {
			title: "Buttons and Toggles Guide",
			description: "Two components compared",
			category: "Engineering",
			createdAt: "2026-10-15",
			updatedAt: "2026-10-15",
		},
		content: `
Compare [Stateful Button](/components/stateful-button) with [Copy Button](/components/copy-button).
`,
	},
];

const rankedGuides = getRelatedGuidesForComponent(
	"stateful-button",
	3,
	fixturePosts,
);
assert.deepEqual(
	rankedGuides.map((post) => post.slug),
	["dedicated-loading-guide", "pair-guide", "roundup-post"],
);

// Also verify against real blog content on disk.
const liveStatefulGuides = getRelatedGuidesForComponent("stateful-button", 3);
assert.ok(liveStatefulGuides.length > 0);
assert.equal(liveStatefulGuides[0].slug, "shadcn-loading-button");

const liveOtpGuides = getRelatedGuidesForComponent("otp-field", 3);
assert.ok(liveOtpGuides.length > 0);
assert.equal(liveOtpGuides[0].slug, "fix-otp-input-cursor-mobile");

// 4. getBlocksUsingComponent: matches registry URL, @tentui/<slug>, and bare <slug>.
const animatedTabsBlocks = getBlocksUsingComponent("animated-tabs");
assert.deepEqual(
	animatedTabsBlocks.map((block) => ({ name: block.name, href: block.href })),
	[{ name: "pricing-01", href: "/blocks/pricing#pricing-01" }],
);

const peepingBlocks = getBlocksUsingComponent("peeping-button");
assert.deepEqual(
	peepingBlocks.map((block) => ({ name: block.name, href: block.href })),
	[{ name: "hero-02", href: "/blocks/hero#hero-02" }],
);

const customBlocks = getBlocksUsingComponent("copy-button", [
	{
		name: "snippet-01",
		title: "Snippet 01",
		type: "registry:block",
		categories: ["cta"],
		registryDependencies: ["@tentui/copy-button"],
	},
	{
		name: "snippet-02",
		title: "Snippet 02",
		type: "registry:block",
		categories: ["hero"],
		registryDependencies: ["copy-button"],
	},
	{
		name: "unrelated-01",
		title: "Unrelated 01",
		type: "registry:block",
		categories: ["footer"],
		registryDependencies: ["button"],
	},
]);
assert.deepEqual(
	customBlocks.map((block) => block.href),
	["/blocks/cta#snippet-01", "/blocks/hero#snippet-02"],
);

// 5. getFeaturedComponentsForPost & getRelatedPosts.
const featured = getFeaturedComponentsForPost(fixturePosts[2], 4);
assert.deepEqual(
	featured.map((item) => item.name),
	["stateful-button", "copy-button"],
);

const relatedPosts = getRelatedPosts(fixturePosts[1], 2, fixturePosts);
assert.equal(relatedPosts.length, 2);
assert.equal(
	relatedPosts.some((post) => post.slug === fixturePosts[1].slug),
	false,
);

// Category guides helper merges curated + auto-discovered without duplicates.
const catGuides = getRelatedGuidesForCategory(
	"buttons-and-toggles",
	["shadcn-loading-button"],
	3,
);
assert.equal(catGuides[0].slug, "shadcn-loading-button");
assert.equal(
	new Set(catGuides.map((post) => post.slug)).size,
	catGuides.length,
);

console.log("related content helpers ok");
