import { OpenPanel } from "@openpanel/web";

import { isAnalyticsIgnored } from "./analytics-opt-out";

export const op = new OpenPanel({
	apiUrl: "https://op.srb.codes/api",
	clientId: process.env.NEXT_PUBLIC_OPENPANEL_CLIENT_ID!,
	trackScreenViews: true,
	// Block and component pages embed /preview/* in iframes. Each one loads
	// this module again, so without the top-window check every embedded
	// preview logged its own page view.
	filter: () =>
		typeof window !== "undefined" &&
		window.self === window.top &&
		!isAnalyticsIgnored(),
});
