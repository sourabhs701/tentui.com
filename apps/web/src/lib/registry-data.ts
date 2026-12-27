import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { GeneratedDoc } from "fumadocs-typescript";
import type { RegistryDisplayItem } from "@/lib/registry";

// Generated registry files, about 8 MB together. Importing them put two copies
// (server and RSC layers) in the Worker script, which every cold isolate loads
// before it can answer a request. Only prerendered routes read them, so read
// them from disk at build time instead, like the MDX in documents.ts.

/** Parses once per process. In development it re-reads after a registry build. */
function createJsonReader<T>(filePath: string) {
	let data: T | undefined;
	let modifiedAt = 0;

	return () => {
		const current =
			process.env.NODE_ENV === "development" ? statSync(filePath).mtimeMs : 0;
		if (data === undefined || current !== modifiedAt) {
			data = JSON.parse(readFileSync(filePath, "utf8")) as T;
			modifiedAt = current;
		}
		return data;
	};
}

export const readRegistryItems = createJsonReader<
	Record<string, RegistryDisplayItem>
>(path.join(process.cwd(), "src/registry/__items__.json"));

export const readRegistrySources = createJsonReader<Record<string, string>>(
	path.join(process.cwd(), "src/registry/__sources__.json"),
);

export const readTypeTables = createJsonReader<Record<string, GeneratedDoc[]>>(
	path.join(process.cwd(), "src/registry/__type-tables__.json"),
);
