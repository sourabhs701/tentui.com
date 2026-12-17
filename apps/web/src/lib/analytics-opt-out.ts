const storageKey = "tentui:analytics-ignore";

/**
 * Lets the people who build the site keep their own visits out of the
 * numbers. Open any page with `?analytics=off` once per browser to opt out,
 * and `?analytics=on` to opt back in.
 */
export function isAnalyticsIgnored() {
	if (typeof window === "undefined") return true;

	try {
		const choice = new URLSearchParams(window.location.search).get("analytics");
		if (choice === "off") localStorage.setItem(storageKey, "1");
		else if (choice === "on") localStorage.removeItem(storageKey);

		return localStorage.getItem(storageKey) === "1";
	} catch {
		return false;
	}
}
