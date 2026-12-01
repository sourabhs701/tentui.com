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
	| "doc_sponsors_close"
	| "sponsor_checkout_start";

export type EventProperties = Record<string, string | number | boolean | null>;

// declare type AllowedPropertyValues = string | number | boolean | null
export type Event = {
	name: EventName;
	properties?: EventProperties;
};

export function trackEvent(input: Event) {
	op.track(input.name, input.properties);
}
