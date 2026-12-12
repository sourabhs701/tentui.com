import {
	FileTextIcon,
	HeartIcon,
	HistoryIcon,
	NewspaperIcon,
	RssIcon,
} from "lucide-react";
import type { Route } from "next";
import { IntentLink as Link } from "@/components/intent-link";
import { SOURCE_CODE_GITHUB_URL, X_PROFILE_URL } from "@/config/site";
import { GitHubIcon, XIcon } from "./icons";

export function DocsFooter() {
	return (
		<footer className="container mx-auto border-border border-t border-dashed">
			<div className="flex min-h-14 flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-3 font-mono text-[12px] text-muted-foreground tracking-tight">
				<p>&copy; 2026 TentUI</p>
				<Link
					href="/blog"
					className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
				>
					<NewspaperIcon className="size-3" aria-hidden="true" />
					Blog
				</Link>
				<Link
					href="/changelog"
					className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
				>
					<HistoryIcon className="size-3" aria-hidden="true" />
					Changelog
				</Link>
				<Link
					href={"/sponsor" as Route}
					className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
				>
					<HeartIcon className="size-3" aria-hidden="true" />
					Sponsor
				</Link>
				<Link
					href={"/llms.txt" as Route}
					className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
				>
					<FileTextIcon className="size-3" aria-hidden="true" />
					llms.txt
				</Link>
				<Link
					href="/rss"
					className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
				>
					<RssIcon className="size-3" aria-hidden="true" />
					RSS
				</Link>
				<a
					href={SOURCE_CODE_GITHUB_URL}
					target="_blank"
					rel="noopener noreferrer"
					className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
				>
					<GitHubIcon className="size-3" aria-hidden="true" />
					GitHub
				</a>
				<a
					href={X_PROFILE_URL}
					target="_blank"
					rel="noopener noreferrer"
					className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
				>
					<XIcon className="size-3" aria-hidden="true" />X
				</a>
			</div>
		</footer>
	);
}
