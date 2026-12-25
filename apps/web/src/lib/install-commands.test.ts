import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { getInstallCommands } from "./install-commands";

// Single lines.
assert.deepEqual(getInstallCommands("npx shadcn@latest add button\n"), {
	__pnpm__: "pnpm dlx shadcn@latest add button\n",
	__yarn__: "yarn dlx shadcn@latest add button\n",
	__npm__: "npx shadcn@latest add button\n",
	__bun__: "bunx --bun shadcn@latest add button\n",
});
assert.deepEqual(getInstallCommands("npm install motion\n"), {
	__pnpm__: "pnpm add motion\n",
	__yarn__: "yarn add motion\n",
	__npm__: "npm install motion\n",
	__bun__: "bun add motion\n",
});

// Every line is converted, including blocks that mix both commands.
const mixed =
	"npm install motion\nnpx shadcn@latest add button\nnpx shadcn@latest add kbd\n";
assert.deepEqual(getInstallCommands(mixed), {
	__pnpm__:
		"pnpm add motion\npnpm dlx shadcn@latest add button\npnpm dlx shadcn@latest add kbd\n",
	__yarn__:
		"yarn add motion\nyarn dlx shadcn@latest add button\nyarn dlx shadcn@latest add kbd\n",
	__npm__: mixed,
	__bun__:
		"bun add motion\nbunx --bun shadcn@latest add button\nbunx --bun shadcn@latest add kbd\n",
});

// The first line can be a comment, a blank line, indented, or another command.
assert.equal(
	getInstallCommands("# Try npx first\nnpx shadcn@latest add kbd")?.__pnpm__,
	"# Try npx first\npnpm dlx shadcn@latest add kbd",
);
assert.equal(
	getInstallCommands("\n  npx shadcn@latest add kbd")?.__yarn__,
	"\n  yarn dlx shadcn@latest add kbd",
);
assert.equal(
	getInstallCommands("cd app\nnpm install motion && npx shadcn@latest init")
		?.__bun__,
	"cd app\nbun add motion && bunx --bun shadcn@latest init",
);

// Package names that contain a command are arguments.
assert.equal(
	getInstallCommands("npm install npx npx-tool\n")?.__pnpm__,
	"pnpm add npx npx-tool\n",
);

// No tabs for anything else.
assert.equal(getInstallCommands("pnpm dlx shadcn@latest add kbd"), undefined);
assert.equal(getInstallCommands("const a = 'npx shadcn';"), undefined);

// No install block in the content keeps an npm command in the other tabs.
const contentDir = path.join(process.cwd(), "src/content");
let blocks = 0;
for (const file of fs.readdirSync(contentDir, { recursive: true })) {
	if (typeof file !== "string" || !file.endsWith(".mdx")) continue;
	const source = fs.readFileSync(path.join(contentDir, file), "utf8");
	for (const [, code] of source.matchAll(/^```\w*[^\n]*\n([\s\S]*?)^```/gm)) {
		const commands = getInstallCommands(code ?? "");
		if (!commands) continue;
		blocks++;
		assert.equal(commands.__npm__, code);
		for (const name of ["__pnpm__", "__yarn__", "__bun__"] as const) {
			assert.doesNotMatch(
				commands[name],
				/^\s*(npx|npm)\s/m,
				`${file} ${name}`,
			);
		}
	}
}
assert.ok(blocks > 0, "no install blocks found in the content");

console.log(`install-commands: ${blocks} content blocks checked`);
