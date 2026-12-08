"use client";

import { CompassIcon, HouseIcon, InboxIcon, UserRoundIcon } from "lucide-react";

import { BottomTabBar } from "@/registry/components/bottom-tab-bar/bottom-tab-bar";

function BottomTabBarPreview({
	defaultValue = "home",
}: {
	/** The capture still starts on another tab. */
	defaultValue?: string;
}) {
	return (
		<div className="flex w-[320px] flex-col overflow-hidden rounded-[28px] border border-border/80 bg-card shadow-sm">
			<div aria-hidden="true" className="flex flex-col gap-3 px-5 pt-6 pb-5">
				<div className="h-3 w-24 rounded-full bg-foreground/15" />
				<div className="h-20 rounded-2xl bg-muted" />
				<div className="flex gap-3">
					<div className="h-12 flex-1 rounded-xl bg-muted" />
					<div className="h-12 flex-1 rounded-xl bg-muted" />
				</div>
			</div>
			<BottomTabBar
				defaultValue={defaultValue}
				safeArea={false}
				className="bg-card/85"
			>
				<BottomTabBar.Tab value="home" icon={HouseIcon} label="Home" />
				<BottomTabBar.Tab
					value="discover"
					icon={CompassIcon}
					label="Discover"
				/>
				<BottomTabBar.Tab
					value="inbox"
					icon={InboxIcon}
					label="Inbox"
					badge={3}
				/>
				<BottomTabBar.Tab
					value="profile"
					icon={UserRoundIcon}
					label="Profile"
				/>
			</BottomTabBar>
		</div>
	);
}

export default BottomTabBarPreview;
