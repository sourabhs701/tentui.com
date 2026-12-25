/**
 * Keeps bots and our own visits out of the analytics.
 *
 * Most bots here look like ordinary Chrome, but they load one page and never
 * touch it. So events wait in the browser until the first mouse, touch or key
 * action, and a page that never gets one sends nothing.
 */
const STORAGE_KEY = "tentui:analytics-ignore";

const AUTOMATED =
	/HeadlessChrome|Playwright|Puppeteer|PhantomJS|Lighthouse|Googlebot|bingbot|crawler|spider/i;

/** Not `scroll`: a script that scrolls the page fires it too. */
const INTERACTIONS = [
	"pointerdown",
	"pointermove",
	"touchstart",
	"wheel",
	"keydown",
] as const;

export function isAutomated(nav: {
	userAgent: string;
	webdriver?: boolean;
}): boolean {
	return nav.webdriver === true || AUTOMATED.test(nav.userAgent);
}

/**
 * Lets the people who build the site keep their own visits out of the
 * numbers. Open any page with `?analytics=off` once per browser to opt out,
 * and `?analytics=on` to opt back in.
 */
export function isOwnVisit(): boolean {
	try {
		const choice = new URLSearchParams(window.location.search).get("analytics");
		if (choice === "off") localStorage.setItem(STORAGE_KEY, "1");
		else if (choice === "on") localStorage.removeItem(STORAGE_KEY);

		return localStorage.getItem(STORAGE_KEY) === "1";
	} catch {
		return false;
	}
}

/** False on the server, for automated browsers and for our own visits. */
export function shouldCount(): boolean {
	return (
		typeof window !== "undefined" && !isAutomated(navigator) && !isOwnVisit()
	);
}

/** Runs `callback` once, at the first action a person takes on the page. */
export function onFirstInteraction(callback: () => void): void {
	if (typeof window === "undefined") return;
	const run = (event: Event) => {
		if (!event.isTrusted) return;
		for (const name of INTERACTIONS)
			window.removeEventListener(name, run, true);
		callback();
	};
	for (const name of INTERACTIONS)
		window.addEventListener(name, run, { capture: true, passive: true });
}
