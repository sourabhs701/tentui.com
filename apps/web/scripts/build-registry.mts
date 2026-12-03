import { promises as fs } from "node:fs";
import path from "node:path";
import { createGenerator, type GeneratedDoc } from "fumadocs-typescript";
import { remark } from "remark";
import remarkMdx from "remark-mdx";
import {
	type Registry,
	type RegistryItem,
	registrySchema,
} from "shadcn/schema";
import { codeToHtml } from "shiki";
import { visit } from "unist-util-visit";

import { formatCode } from "../src/lib/format-code";
import {
	basename,
	dirname,
	normalizeProjectPath,
	relativePath,
} from "../src/lib/registry-paths";
import { fixImport, processFileContent } from "../src/lib/registry-transform";
import {
	componentPropTag,
	getTypeTableKey,
	type TypeTableQuery,
} from "../src/lib/type-table-key";
import { registry } from "../src/registry/index";

const appRoot = process.cwd();
const registryPath = path.join(appRoot, "src/registry");
const contentPath = path.join(appRoot, "src/content");
const componentContentPath = path.join(contentPath, "components");

function withLocalFilePaths(item: RegistryItem): RegistryItem {
	return {
		...item,
		files:
			item.files?.map((file) => ({
				...file,
				path:
					file.path.startsWith("src/") || file.path.startsWith("public/")
						? file.path
						: `src/registry/${file.path}`,
			})) ?? [],
	};
}

function getComponentImportPath(item: RegistryItem) {
	const componentFile = item.files?.find((file) =>
		[
			"registry:block",
			"registry:component",
			"registry:example",
			"registry:page",
		].includes(file.type),
	);

	if (!componentFile) {
		return null;
	}

	const filePath = componentFile.path.startsWith("src/")
		? componentFile.path.replace(/^src\//, "@/")
		: `@/registry/${componentFile.path}`;

	return filePath.replace(/\.(?:ts|tsx)$/, "");
}

function serialize(value: unknown) {
	return JSON.stringify(value);
}

function languageFromPath(filePath: string) {
	const ext = basename(filePath).split(".").pop()?.toLowerCase();
	switch (ext) {
		case "ts":
			return "ts";
		case "tsx":
			return "tsx";
		case "js":
			return "js";
		case "jsx":
			return "jsx";
		case "css":
			return "css";
		case "json":
			return "json";
		case "svg":
			return "html";
		case "md":
		case "mdx":
			return "markdown";
		default:
			return "tsx";
	}
}

async function highlightCode(code: string, language: string) {
	return codeToHtml(code, {
		lang: language,
		themes: {
			dark: "vesper",
			light: "github-light",
		},
		defaultColor: false,
		transformers: [
			{
				pre(node) {
					node.properties.style = "";
				},
				code(node) {
					node.properties["data-line-numbers"] = "";
					node.properties.style = "display: grid";
				},
				line(node) {
					node.properties["data-line"] = "";
				},
			},
		],
	});
}

function getFileTarget(
	file: NonNullable<RegistryItem["files"]>[number],
): string {
	if (file.target) {
		return file.target.replace(
			/^@(components|ui|hooks|lib)\/(.+)$/,
			(_original, type: string, rest: string) => {
				if (type === "components") return `components/${rest}`;
				if (type === "ui") return `components/ui/${rest}`;
				if (type === "hooks") return `hooks/${rest}`;
				if (type === "lib") return `lib/${rest}`;
				return _original;
			},
		);
	}

	const fileName = basename(file.path);
	if (
		file.type === "registry:block" ||
		file.type === "registry:component" ||
		file.type === "registry:example"
	) {
		return `components/${fileName}`;
	}
	if (file.type === "registry:ui") return `components/ui/${fileName}`;
	if (file.type === "registry:hook") return `hooks/${fileName}`;
	if (file.type === "registry:lib") return `lib/${fileName}`;
	return "";
}

function fixDisplayFilePaths(
	files: Array<
		NonNullable<RegistryItem["files"]>[number] & {
			content: string;
			highlightedContent: string;
		}
	>,
) {
	if (files.length === 0) return [];

	const normalized = files.map((file) => ({
		...file,
		path: normalizeProjectPath(file.path),
	}));
	const firstDir = dirname(normalized[0].path);

	return normalized.map((file) => ({
		...file,
		path: relativePath(firstDir, file.path),
		target: getFileTarget(file),
	}));
}

async function readSourceFile(relativeOrAbsolute: string) {
	const absolutePath = path.isAbsolute(relativeOrAbsolute)
		? relativeOrAbsolute
		: path.join(appRoot, relativeOrAbsolute);
	return fs.readFile(absolutePath, "utf8");
}

async function getExplicitComponentSourcePaths() {
	const contentFiles = await fs.readdir(componentContentPath);
	const sourcePaths = new Set<string>();

	await Promise.all(
		contentFiles
			.filter((file) => file.endsWith(".mdx"))
			.map(async (file) => {
				const content = await fs.readFile(
					path.join(componentContentPath, file),
					"utf8",
				);
				for (const match of content.matchAll(
					/<ComponentSource\b[^>]*\bsrc="([^"]+)"/g,
				)) {
					if (match[1]) sourcePaths.add(match[1]);
				}
			}),
	);

	return sourcePaths;
}

async function buildSourcePayload(items: RegistryItem[]) {
	const sourcePaths = await getExplicitComponentSourcePaths();

	for (const item of items) {
		const primaryFile = withLocalFilePaths(item).files?.[0];
		if (primaryFile) sourcePaths.add(primaryFile.path);
	}

	const entries = await Promise.all(
		[...sourcePaths].toSorted().map(async (sourcePath) => {
			const absolutePath = path.resolve(appRoot, sourcePath);
			const relativePath = path.relative(appRoot, absolutePath);
			if (
				relativePath.startsWith(`..${path.sep}`) ||
				path.isAbsolute(relativePath)
			) {
				throw new Error(
					`Component source must stay inside ${appRoot}: ${sourcePath}`,
				);
			}

			return [
				sourcePath.replaceAll("\\", "/"),
				fixImport(await readSourceFile(absolutePath)),
			] as const;
		}),
	);

	return Object.fromEntries(entries);
}

type MdxJsxNode = {
	type: string;
	name?: string | null;
	attributes?: Array<{ type: string; name?: string; value?: unknown }>;
};

async function getAutoTypeTableQueries() {
	const contentFiles = (
		await fs.readdir(contentPath, { recursive: true })
	).filter((file) => file.endsWith(".mdx"));
	const queries = new Map<
		string,
		{ query: TypeTableQuery; keepAllEntries: boolean }
	>();
	const parser = remark().use(remarkMdx);

	for (const file of contentFiles.toSorted()) {
		const content = await fs.readFile(path.join(contentPath, file), "utf8");
		if (!content.includes("<AutoTypeTable")) continue;

		visit(parser.parse(content) as never, (rawNode: unknown) => {
			const node = rawNode as MdxJsxNode;
			if (node.name !== "AutoTypeTable") return;

			const query: TypeTableQuery = {};
			// `include` can pick inherited props, so keep every entry for it.
			let keepAllEntries = false;
			for (const attribute of node.attributes ?? []) {
				if (attribute.name === "include") keepAllEntries = true;
				if (
					attribute.name !== "path" &&
					attribute.name !== "name" &&
					attribute.name !== "type"
				)
					continue;
				if (typeof attribute.value !== "string") {
					throw new Error(
						`AutoTypeTable "${attribute.name}" must be a string literal in ${file}`,
					);
				}
				query[attribute.name] = attribute.value;
			}
			const key = getTypeTableKey(query);
			queries.set(key, {
				query,
				keepAllEntries:
					keepAllEntries || (queries.get(key)?.keepAllEntries ?? false),
			});
		});
	}

	return queries;
}

/** Drop inherited props (e.g. every HTML attribute) that the docs never show. */
function keepComponentPropEntries(doc: GeneratedDoc): GeneratedDoc {
	const componentEntries = doc.entries.filter((entry) =>
		entry.tags.some((tag) => tag.name === componentPropTag),
	);
	return componentEntries.length > 0
		? { ...doc, entries: componentEntries }
		: doc;
}

/**
 * Prop tables for <AutoTypeTable>. Generated here so the Worker never bundles
 * fumadocs-typescript / ts-morph (the TypeScript compiler).
 */
async function buildTypeTablesPayload() {
	// Fumadocs does not include generation options in its cache key. Keeping the
	// filesystem cache would allow unfiltered prop data to bypass the transform.
	const generator = createGenerator();
	const entries: Array<[string, GeneratedDoc[]]> = [];

	for (const [
		key,
		{ query, keepAllEntries },
	] of await getAutoTypeTableQueries()) {
		const docs = await generator.generateTypeTable(query, {
			transform(entry, _propertyType, propertySymbol) {
				const componentSource = this.declaration.getSourceFile().getFilePath();
				const isComponentProp = propertySymbol
					.getDeclarations()
					.some(
						(declaration) =>
							declaration.getSourceFile().getFilePath() === componentSource,
					);

				if (isComponentProp) {
					entry.tags.push({ name: componentPropTag, text: "" });
				}
			},
		});
		entries.push([
			key,
			keepAllEntries ? docs : docs.map(keepComponentPropEntries),
		]);
	}

	return Object.fromEntries(entries.toSorted(([a], [b]) => a.localeCompare(b)));
}

/**
 * Build edge-safe display payload for one registry item.
 * Content + syntax highlighting are baked in so Workers never call fs/shiki/ts-morph.
 */
async function buildDisplayItem(item: RegistryItem) {
	const localItem = withLocalFilePaths(item);

	const preparedFiles = await Promise.all(
		(localItem.files ?? []).map(async (file) => {
			const raw = await readSourceFile(file.path);
			const processed = processFileContent(file.type, raw);
			// formatCode uses ts-morph (Node-only) — fine here at build time.
			const isCode = /\.[cm]?[jt]sx?$/.test(file.path);
			const formatted = isCode
				? await formatCode(processed, "base-lyra")
				: processed;
			const highlightedContent = await highlightCode(
				formatted,
				languageFromPath(file.path),
			);

			return {
				...file,
				content: formatted,
				highlightedContent,
			};
		}),
	);

	const files = fixDisplayFilePaths(preparedFiles);

	return {
		name: localItem.name,
		title: localItem.title,
		description: localItem.description ?? "",
		type: localItem.type,
		files,
		categories: localItem.categories,
		meta: localItem.meta,
		dependencies: localItem.dependencies,
		registryDependencies: localItem.registryDependencies,
	};
}

/** Slim index: lazy components + metadata only (no source content). */
function buildIndexSource(items: RegistryItem[]) {
	const entries = items
		.filter((item) => item.files?.length)
		.map((item) => {
			const localItem = withLocalFilePaths(item);
			const componentImportPath = getComponentImportPath(item);
			const component = componentImportPath
				? `React.lazy(async () => {
			const module = (await import(${serialize(componentImportPath)})) as unknown as {
				default?: React.ComponentType;
			};
			if (!module.default) {
				throw new Error(${serialize(`No default export found for ${item.name}`)});
			}
			return { default: module.default };
		})`
				: "null";

			// Paths only (no content) — display uses __items__.json
			const filesMeta = (localItem.files ?? []).map(
				({ path: filePath, type, target }) => ({
					path: filePath,
					type,
					target,
				}),
			);

			return `${serialize(item.name)}: {
		name: ${serialize(localItem.name)},
		title: ${serialize(localItem.title)},
		description: ${serialize(localItem.description ?? "")},
		type: ${serialize(localItem.type)},
		files: ${serialize(filesMeta)},
		component: ${component},
		categories: ${serialize(localItem.categories)},
		meta: ${serialize(localItem.meta)},
	}`;
		});

	return `// This file is autogenerated by scripts/build-registry.mts.
// Do not edit this file directly.
// Component index for previews. File contents live in __items__.json (Workers-safe).

import * as React from "react";

export const Index = {
	${entries.join(",\n\t")}
} as const;

export type RegistryIndexName = keyof typeof Index;
`;
}

function createdAtTimestamp(item: RegistryItem) {
	const createdAt = item.meta?.createdAt;
	return typeof createdAt === "string" ? new Date(createdAt).getTime() : 0;
}

function buildBlocksPayload(items: RegistryItem[]) {
	return items
		.filter((item) => item.type === "registry:block")
		.toSorted((a, b) => createdAtTimestamp(b) - createdAtTimestamp(a))
		.map((item) => ({
			name: item.name,
			description: item.description,
			categories: item.categories,
		}));
}

async function readFileIfExists(filePath: string) {
	try {
		return await fs.readFile(filePath, "utf8");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") {
			return null;
		}
		throw error;
	}
}

async function writeIfChanged(filePath: string, content: string) {
	if ((await readFileIfExists(filePath)) === content) {
		return false;
	}

	await fs.mkdir(path.dirname(filePath), { recursive: true });
	await fs.writeFile(filePath, content, "utf8");
	return true;
}

export async function buildRegistry(sourceRegistry: Registry) {
	const parsed = registrySchema.safeParse(sourceRegistry);
	if (!parsed.success) {
		throw new Error(`Invalid registry:\n${parsed.error.message}`);
	}

	const publicRegistry = {
		$schema: "https://ui.shadcn.com/schema/registry.json",
		name: parsed.data.name,
		homepage: parsed.data.homepage,
		items: parsed.data.items
			.filter((item) => item.type !== "registry:example")
			.map(withLocalFilePaths),
	};

	const displayEntries = await Promise.all(
		parsed.data.items
			.filter((item) => item.files?.length)
			.map(async (item) => [item.name, await buildDisplayItem(item)] as const),
	);
	// Highlighted HTML is ~85% of the payload and only the block viewer needs it,
	// so keep it out of __items__.json (also bundled into the llms routes).
	const displayItems = Object.fromEntries(
		displayEntries.map(([name, item]) => [
			name,
			{
				...item,
				files: item.files.map(({ highlightedContent: _, ...file }) => file),
			},
		]),
	);
	const highlightedItems = Object.fromEntries(
		displayEntries.map(([name, item]) => [
			name,
			item.files.map((file) => file.highlightedContent),
		]),
	);
	const sourcePayload = await buildSourcePayload(parsed.data.items);
	const typeTablesPayload = await buildTypeTablesPayload();

	const outputs = [
		{
			path: path.join(appRoot, "registry.json"),
			content: `${JSON.stringify(publicRegistry, null, 2)}\n`,
		},
		{
			path: path.join(registryPath, "__index__.tsx"),
			content: buildIndexSource(parsed.data.items),
		},
		{
			path: path.join(registryPath, "__items__.json"),
			content: `${JSON.stringify(displayItems, null, 2)}\n`,
		},
		{
			path: path.join(registryPath, "__highlighted__.json"),
			content: `${JSON.stringify(highlightedItems, null, 2)}\n`,
		},
		{
			path: path.join(registryPath, "__sources__.json"),
			content: `${JSON.stringify(sourcePayload, null, 2)}\n`,
		},
		{
			path: path.join(registryPath, "__type-tables__.json"),
			content: `${JSON.stringify(typeTablesPayload, null, 2)}\n`,
		},
		{
			path: path.join(registryPath, "__blocks__.json"),
			content: `${JSON.stringify(buildBlocksPayload(parsed.data.items), null, 2)}\n`,
		},
	];

	const changed = await Promise.all(
		outputs.map(async (output) => ({
			path: path.relative(appRoot, output.path),
			changed: await writeIfChanged(output.path, output.content),
		})),
	);

	for (const output of changed) {
		console.log(`${output.changed ? "wrote" : "unchanged"} ${output.path}`);
	}
}

await buildRegistry(registry);
