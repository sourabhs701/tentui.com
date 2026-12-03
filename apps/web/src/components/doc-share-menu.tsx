"use client";

import { Button } from "@tentui.com/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@tentui.com/ui/components/dropdown-menu";
import { EllipsisIcon, LinkIcon, ShareIcon } from "lucide-react";
import { toast } from "sonner";
import { LinkedInIcon, XIcon } from "@/components/icons";
import { SITE_INFO } from "@/config/site";
import { trackEvent } from "@/lib/events";
import { TOOLBAR_HIT_AREA, TOOLBAR_PRESS } from "@/lib/toolbar-button";
import { cn } from "@/lib/utils";
import { copyText } from "@/utils/copy";

export function DocShareMenu({ title, url }: { title: string; url: string }) {
	const absoluteUrl = url.startsWith("http")
		? url
		: new URL(url, SITE_INFO.url).toString();

	const urlEncoded = encodeURIComponent(absoluteUrl);
	const shareTextEncoded = encodeURIComponent(`${title} — ${SITE_INFO.name}`);

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						className={cn(TOOLBAR_PRESS, TOOLBAR_HIT_AREA)}
						variant="secondary"
						size="icon-sm"
						aria-label="Share page"
					>
						<ShareIcon />
					</Button>
				}
			/>

			<DropdownMenuContent
				className="w-fit"
				align="start"
				alignOffset={-6}
				finalFocus={false}
			>
				<DropdownMenuItem
					onClick={() => {
						copyText(absoluteUrl);
						toast.success("Link copied");
						trackEvent({
							name: "share_action",
							properties: {
								channel: "copy_link",
								url: absoluteUrl,
								title,
							},
						});
					}}
				>
					<LinkIcon />
					Copy link
				</DropdownMenuItem>

				<DropdownMenuItem
					render={
						<a
							href={`https://x.com/intent/tweet?url=${urlEncoded}&text=${shareTextEncoded}`}
							target="_blank"
							rel="noopener"
							onClick={() =>
								trackEvent({
									name: "share_action",
									properties: {
										channel: "x",
										url: absoluteUrl,
										title,
									},
								})
							}
						>
							<XIcon />
							Share on X
						</a>
					}
				/>

				<DropdownMenuItem
					render={
						<a
							href={`https://www.linkedin.com/sharing/share-offsite?url=${urlEncoded}`}
							target="_blank"
							rel="noopener"
							onClick={() =>
								trackEvent({
									name: "share_action",
									properties: {
										channel: "linkedin",
										url: absoluteUrl,
										title,
									},
								})
							}
						>
							<LinkedInIcon />
							Share on LinkedIn
						</a>
					}
				/>

				{typeof navigator !== "undefined" && "share" in navigator && (
					<DropdownMenuItem
						closeOnClick={false}
						onClick={() => {
							trackEvent({
								name: "share_action",
								properties: {
									channel: "native_share",
									url: absoluteUrl,
									title,
								},
							});
							navigator.share({ title, url: absoluteUrl }).catch(() => {});
						}}
					>
						<EllipsisIcon />
						Other app
					</DropdownMenuItem>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
