#!/usr/bin/env node
/**
 * Builds the site and deploys it to a throwaway preview Worker on workers.dev,
 * then prints the preview URL on the last line of stdout.
 *
 *   pnpm --dir apps/web preview:deploy pr-123
 *   pnpm --dir apps/web preview:delete pr-123
 *
 * Needs packages/env/.env.prod (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID and
 * the NEXT_PUBLIC_* build values). Never touches the production Worker.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [command, label] = process.argv.slice(2);
if (!["deploy", "delete"].includes(command) || !label) {
	console.error("Usage: preview-deploy.mjs <deploy|delete> <label>");
	process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envFile = join(root, "../../packages/env/.env.prod");
if (!existsSync(envFile)) {
	console.error(`Missing ${envFile}`);
	process.exit(1);
}

const configResult = spawnSync(
	process.execPath,
	[join(root, "scripts/preview-config.mjs"), label],
	{ cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
);
if (configResult.status !== 0) process.exit(configResult.status ?? 1);
const workerName = configResult.stdout.trim();
const config = "wrangler.preview.jsonc";

function run(bin, args, { capture = false } = {}) {
	const result = spawnSync(
		process.execPath,
		[`--env-file=${envFile}`, bin, ...args],
		{
			cwd: root,
			encoding: "utf8",
			stdio: ["inherit", capture ? "pipe" : "inherit", "inherit"],
		},
	);
	if (capture) process.stderr.write(result.stdout ?? "");
	if (result.status !== 0) process.exit(result.status ?? 1);
	return result.stdout ?? "";
}

const opennext = "node_modules/@opennextjs/cloudflare/dist/cli/index.js";
const wrangler = "node_modules/wrangler/bin/wrangler.js";

if (command === "delete") {
	run(wrangler, ["delete", "--config", config, "--force"]);
	console.log(`Deleted ${workerName}`);
	process.exit(0);
}

run(opennext, ["build", "--config", config]);
run(join(root, "scripts/static-llms.mjs"), []);
run(join(root, "scripts/static-cache.mjs"), []);
const output = run(opennext, ["deploy", "--config", config], {
	capture: true,
});

const url = output.match(/https:\/\/[^\s]+\.workers\.dev/)?.[0];
if (!url) {
	console.error(`Deployed ${workerName}, but no workers.dev URL was printed.`);
	process.exit(1);
}
console.log(url);
