import { type ComponentSignal, sendComponentSignal } from "./component-signals";
import { op } from "./openpanel";

// Plain types rather than a zod schema: the names and values are checked at
// compile time, and this module ships to the browser on every page.
export type EventName =
	| "copy_npm_command"
	| "copy_install_command"
	| "copy_code_block"
	| "copy_block_code"
	| "github_click"
	| "article_to_component_click"
	| "share_action"
	| "llm_action"
	| "rss_click"
	| "component_preview_interact"
	| "open_command_menu"
	| "command_menu_search"
	| "command_menu_action"
	| "blog_search"
	| "component_view"
	| "block_view"
	| "toc_inline_toggle"
	| "toc_inline_item_click"
	| "toc_minimap_hover"
	| "toc_minimap_item_click"
	| "keyboard_shortcut_navigate"
	| "block_viewer_tab_change"
	| "block_viewer_resize"
	| "block_viewer_open_preview"
	| "block_viewer_refresh_preview"
	| "block_viewer_theme_change"
	| "doc_sponsors_close";

export type EventProperties = Record<string, string | number | boolean | null>;

// declare type AllowedPropertyValues = string | number | boolean | null
export type Event = {
	name: EventName;
	properties?: EventProperties;
};

const registryItemInCommand = /@tentui\/([a-z0-9-]+)/;
const componentPagePath = /^\/components\/([a-z0-9-]+)$/;

/**
 * Events that show someone wants a specific registry item. They are also
 * stored per item in D1, next to CLI installs, so demand for a component can
 * be read in one place (`pnpm --dir apps/web run stats`).
 */
function getComponentSignal(
	input: Event,
): { slug: string; event: ComponentSignal } | null {
	const properties = input.properties ?? {};
	let slug: string | undefined;
	let event: ComponentSignal;

	switch (input.name) {
		case "copy_install_command":
		case "copy_npm_command":
			// Only `shadcn add @tentui/<slug>`; not `shadcn init` or `npm i motion`.
			slug = String(properties.command ?? properties.code ?? "").match(
				registryItemInCommand,
			)?.[1];
			event = "copy_command";
			break;
		case "copy_code_block":
			slug = window.location.pathname.match(componentPagePath)?.[1];
			event = "copy_code";
			break;
		case "copy_block_code":
			slug = typeof properties.name === "string" ? properties.name : undefined;
			event = "copy_code";
			break;
		case "block_view":
			slug =
				typeof properties.block_name === "string"
					? properties.block_name
					: undefined;
			event = "view";
			break;
		default:
			return null;
	}

	return slug ? { slug, event } : null;
}

export function trackEvent(input: Event) {
	op.track(input.name, input.properties);

	if (typeof window === "undefined") return;
	const signal = getComponentSignal(input);
	if (signal) sendComponentSignal(signal.slug, signal.event);
}
