import { OpenPanel } from "@openpanel/web";

import { onFirstInteraction, shouldCount } from "./real-visitors";

export const op = new OpenPanel({
	apiUrl: "https://op.srb.codes/api",
	clientId: process.env.NEXT_PUBLIC_OPENPANEL_CLIENT_ID!,
	trackScreenViews: true,
	// Events queue up until `ready()` below.
	disabled: true,
	// Block and component pages embed /preview/* in iframes. Each one loads
	// this module again, so without the top-window check every embedded
	// preview logged its own page view.
	filter: () =>
		typeof window !== "undefined" &&
		window.self === window.top &&
		shouldCount(),
});

onFirstInteraction(() => op.ready());
