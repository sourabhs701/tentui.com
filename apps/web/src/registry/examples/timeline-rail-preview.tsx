"use client";

import {
	BellRingIcon,
	BoxIcon,
	GlobeIcon,
	RocketIcon,
	UsersIcon,
} from "lucide-react";

import { TimelineRail } from "@/registry/components/timeline-rail/timeline-rail";

function TimelineRailPreview() {
	return (
		<div
			data-slot="timeline-rail-preview"
			className="h-76 w-full max-w-[22rem] overflow-y-auto overscroll-contain rounded-2xl border border-border/80 bg-card px-5 pt-5 pb-10 shadow-xs [mask-image:linear-gradient(to_bottom,black_82%,transparent)] [scrollbar-width:none]"
		>
			<TimelineRail aria-label="Changelog" anchor={0.86}>
				<TimelineRail.Event
					className="pb-6"
					time="Mar 2026"
					dateTime="2026-03"
					title="Shipped v1"
					icon={RocketIcon}
				>
					Initial release to early access.
				</TimelineRail.Event>
				<TimelineRail.Event
					className="pb-6"
					time="Jun 2026"
					dateTime="2026-06"
					title="Team plans"
					icon={UsersIcon}
				>
					Shared workspaces with roles.
				</TimelineRail.Event>
				<TimelineRail.Event
					className="pb-6"
					time="Aug 2026"
					dateTime="2026-08"
					title="Smart alerts"
					icon={BellRingIcon}
				>
					Digest emails and quiet hours.
				</TimelineRail.Event>
				<TimelineRail.Event
					className="pb-6"
					time="Oct 2026"
					dateTime="2026-10"
					title="Public API"
					icon={BoxIcon}
				>
					REST and webhooks, versioned.
				</TimelineRail.Event>
				<TimelineRail.Event
					className="pb-6"
					time="Dec 2026"
					dateTime="2026-12"
					title="EU region"
					icon={GlobeIcon}
				>
					Data residency in Frankfurt.
				</TimelineRail.Event>
			</TimelineRail>
		</div>
	);
}

export default TimelineRailPreview;
