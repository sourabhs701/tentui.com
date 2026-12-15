import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { COMPONENT_GROUP_DEFINITIONS } from "../app/(registry)/(docs)/components/_components/component-groups";
import { SITE_INFO } from "../config/site";
import { components as registryComponents } from "../registry/components/_registry";
import {
	COMPONENT_CATEGORIES,
	getComponentCategoryById,
	getComponentCategoryCopy,
	getComponentCategoryForSlug,
} from "./component-category-seo";

const TITLE_SUFFIX = ` – ${SITE_INFO.name}`;
const MAX_SEO_TITLE_LENGTH = 51;
const MAX_FULL_TITLE_LENGTH = 60;
const MAX_DESCRIPTION_LENGTH = 160;

// 1. Exact 1:1 coverage with COMPONENT_GROUP_DEFINITIONS: every group gets a
//    hub page, no orphan categories, no duplicates. Order is not asserted (the
//    directory renders groups in their own order).
const groupIds = COMPONENT_GROUP_DEFINITIONS.map((group) => group.id);
const categoryIds = COMPONENT_CATEGORIES.map((category) => category.id);
assert.deepEqual(
	[...categoryIds].sort(),
	[...groupIds].sort(),
	"COMPONENT_CATEGORIES must match COMPONENT_GROUP_DEFINITIONS slugs",
);
assert.equal(new Set(categoryIds).size, categoryIds.length);

const blogDirectory = path.join(import.meta.dirname, "../content/blog");
const availableBlogSlugs = new Set(
	fs
		.readdirSync(blogDirectory)
		.filter((file) => file.endsWith(".mdx"))
		.map((file) => path.basename(file, ".mdx")),
);

const componentsByName = new Map(
	registryComponents.map((item) => [item.name, item]),
);

// 2. Validate SEO bounds, non-empty registry membership, wording, guides, and FAQs.
for (const category of COMPONENT_CATEGORIES) {
	assert.equal(getComponentCategoryById(category.id)?.id, category.id);

	assert.ok(
		category.seoTitle.length <= MAX_SEO_TITLE_LENGTH,
		`${category.id}: seoTitle "${category.seoTitle}" is ${category.seoTitle.length} chars (max ${MAX_SEO_TITLE_LENGTH})`,
	);
	assert.ok(
		`${category.seoTitle}${TITLE_SUFFIX}`.length <= MAX_FULL_TITLE_LENGTH,
		`${category.id}: full title exceeds ${MAX_FULL_TITLE_LENGTH} chars`,
	);
	assert.ok(
		category.seoDescription.length > 0 &&
			category.seoDescription.length <= MAX_DESCRIPTION_LENGTH,
		`${category.id}: seoDescription is ${category.seoDescription.length} chars (max ${MAX_DESCRIPTION_LENGTH})`,
	);
	assert.ok(
		!/open[- ]source/i.test(category.seoTitle) &&
			!/open[- ]source/i.test(category.seoDescription) &&
			!/open[- ]source/i.test(category.introDetail),
		`${category.id}: must not use open-source wording`,
	);

	assert.ok(
		category.relatedGuideSlugs.length > 0,
		`${category.id}: expected at least one curated guide`,
	);
	for (const guideSlug of category.relatedGuideSlugs) {
		assert.ok(
			availableBlogSlugs.has(guideSlug),
			`${category.id}: missing curated blog guide "${guideSlug}"`,
		);
	}

	const group = COMPONENT_GROUP_DEFINITIONS.find((g) => g.id === category.id);
	assert.ok(group, `${category.id}: missing group definition`);
	const groupItems = group.components.flatMap((slug) => {
		const item = componentsByName.get(slug);
		assert.ok(item, `${category.id}: unknown registry component "${slug}"`);
		assert.equal(
			getComponentCategoryForSlug(slug)?.id,
			category.id,
			`${slug}: category lookup mismatch`,
		);
		return [item];
	});
	assert.ok(groupItems.length > 0, `${category.id}: no components`);

	const copy = getComponentCategoryCopy(category, groupItems);
	assert.ok(copy.intro.length > 40, `${category.id}: intro too short`);
	assert.ok(
		!/open[- ]source/i.test(copy.intro),
		`${category.id}: intro uses forbidden wording`,
	);
	assert.ok(
		copy.installCommand?.startsWith("npx shadcn@latest add @tentui/"),
		`${category.id}: invalid install command`,
	);
	assert.ok(
		copy.faq.length >= 4 && copy.faq.length <= 5,
		`${category.id}: expected 4-5 FAQs, got ${copy.faq.length}`,
	);

	for (const item of copy.faq) {
		assert.ok(
			item.question.endsWith("?"),
			`${category.id}: FAQ question must end with ? ("${item.question}")`,
		);
		assert.ok(
			item.answer.length > 20,
			`${category.id}: FAQ answer too short ("${item.question}")`,
		);
		assert.ok(
			!/open[- ]source/i.test(item.answer),
			`${category.id}: FAQ answer uses forbidden wording`,
		);
		assert.ok(
			!item.answer.includes("```"),
			`${category.id}: FAQ answer should stay plain text`,
		);
	}
}

// 3. Single-component vs multi-component vs empty edge cases.
const feedbackCategory = getComponentCategoryById("feedback-and-status");
assert.ok(feedbackCategory);
const singleCopy = getComponentCategoryCopy(feedbackCategory, [
	{
		name: "agent-thinking",
		title: "Agent Thinking",
		description: "An animated AI reasoning indicator",
		dependencies: ["motion"],
	},
]);
assert.ok(
	singleCopy.intro.startsWith(
		"TentUI's shadcn feedback or status component is a free, source-available",
	),
);
assert.equal(
	singleCopy.faq[0].question,
	"How do I install the shadcn feedback or status component?",
);
assert.equal(singleCopy.faq[0].answer.includes("swapping in"), false);
assert.ok(
	singleCopy.faq[0].answer.endsWith("and installs the motion package."),
);
assert.deepEqual(getComponentCategoryCopy(feedbackCategory, []).faq, []);

assert.equal(getComponentCategoryById("nonexistent"), undefined);
assert.equal(getComponentCategoryForSlug("nonexistent"), undefined);

console.log("component category SEO ok");
