import type { NpmCommands } from "@/types/unist";

const PACKAGE_MANAGER_COMMANDS = {
	pnpm: { "npm install": "pnpm add", npx: "pnpm dlx" },
	yarn: { "npm install": "yarn add", npx: "yarn dlx" },
	bun: { "npm install": "bun add", npx: "bunx --bun" },
} as const;

// Only blocks that install something get package manager tabs.
const installLinePattern = /^[ \t]*(?:npm install|npx shadcn)/m;

// `npm install` or `npx` where a command starts: at the start of a line, or
// after `&&`, `||`, `|` or `;`. Arguments and comments are left alone.
const commandPattern = /(^|&&|[|;])([ \t]*)(npm install|npx)(?=\s|$)/gm;

function convertCommands(
	commands: string,
	packageManager: keyof typeof PACKAGE_MANAGER_COMMANDS,
) {
	const replacements = PACKAGE_MANAGER_COMMANDS[packageManager];
	return commands.replace(
		commandPattern,
		(_match, separator: string, space: string, command: string) =>
			`${separator}${space}${replacements[command as keyof typeof replacements]}`,
	);
}

/** The commands for each package manager tab, or undefined if there are none. */
export function getInstallCommands(
	commands: string,
): Required<NpmCommands> | undefined {
	if (!installLinePattern.test(commands)) return undefined;

	return {
		__pnpm__: convertCommands(commands, "pnpm"),
		__yarn__: convertCommands(commands, "yarn"),
		__npm__: commands,
		__bun__: convertCommands(commands, "bun"),
	};
}
