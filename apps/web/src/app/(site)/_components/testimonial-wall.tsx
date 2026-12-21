import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { HOME_CARD, HOME_FOCUS } from "./section-header";

export interface Testimonial {
	id: string;
	text: string;
	author: {
		name: string;
		handle: string;
		avatarUrl?: string;
		verified?: boolean;
	};
}

export function XLogo({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="currentColor"
			viewBox="0 0 24 24"
		>
			<path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77z" />
		</svg>
	);
}

function VerifiedMark() {
	return (
		<svg
			aria-label="Verified"
			className="size-3.5 shrink-0 text-[#1d9bf0]"
			fill="currentColor"
			role="img"
			viewBox="0 0 22 22"
		>
			<path d="M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44C12.275 1.819 11.647 1.62 11 1.604c-.646.017-1.275.213-1.815.568s-.972.854-1.246 1.44c-.608-.223-1.264-.27-1.898-.14-.633.13-1.217.437-1.687.882-.445.47-.751 1.053-.882 1.687-.13.633-.083 1.29.14 1.897-.586.274-1.086.705-1.44 1.246-.354.54-.55 1.17-.569 1.816.018.646.215 1.275.57 1.816.354.54.853.972 1.439 1.246-.223.607-.27 1.264-.14 1.897.131.634.437 1.218.882 1.687.47.445 1.053.751 1.687.882.633.131 1.29.083 1.897-.14.274.587.705 1.086 1.246 1.44.54.354 1.17.551 1.816.569.646-.018 1.275-.215 1.816-.57.54-.354.972-.852 1.246-1.439.607.223 1.264.27 1.897.14.634-.131 1.218-.437 1.687-.882.445-.47.751-1.053.882-1.687.13-.633.083-1.29-.14-1.897.587-.274 1.086-.705 1.44-1.246.354-.54.551-1.17.569-1.816zM9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z" />
		</svg>
	);
}

function initials(name: string) {
	return name
		.split(/\s+/)
		.map((part) => part[0])
		.join("")
		.slice(0, 2)
		.toUpperCase();
}

function TestimonialCard({ testimonial }: { testimonial: Testimonial }) {
	const { author } = testimonial;

	return (
		<a
			aria-label={`Read ${author.name}'s post on X`}
			className={cn(
				HOME_CARD,
				"flex w-full min-w-0 flex-col justify-between gap-5 p-5 transition-colors duration-150 hover:border-foreground/25",
				HOME_FOCUS,
			)}
			href={`https://x.com/${author.handle}/status/${testimonial.id}`}
			rel="noreferrer"
			target="_blank"
		>
			<blockquote className="text-pretty font-medium text-[17px] leading-snug tracking-tight">
				{testimonial.text}
			</blockquote>

			<div className="flex items-center gap-2.5">
				<Avatar size="sm">
					{author.avatarUrl ? (
						<AvatarImage
							alt=""
							height={24}
							src={author.avatarUrl.replace("_normal.", "_bigger.")}
							width={24}
						/>
					) : null}
					<AvatarFallback className="text-[10px]">
						{initials(author.name)}
					</AvatarFallback>
				</Avatar>
				<span className="flex min-w-0 items-center gap-1 text-sm">
					<span className="truncate font-medium">{author.name}</span>
					{author.verified ? <VerifiedMark /> : null}
				</span>
				<span className="ml-auto max-w-[45%] shrink-0 truncate text-muted-foreground text-sm">
					@{author.handle}
				</span>
			</div>
		</a>
	);
}

/**
 * The closing cell spans whatever is left of the last row, so the grid always
 * ends flush. Indexed by the post count modulo the column count. Literal
 * classes so Tailwind can see them.
 */
const CLOSING_SPAN_SM = ["sm:col-span-2", "sm:col-span-1"] as const;
const CLOSING_SPAN_LG = [
	"lg:col-span-3",
	"lg:col-span-2",
	"lg:col-span-1",
] as const;

/**
 * Every post once, in reading order, in a plain grid. No marquee: there are
 * only a handful of short posts, and looping them made the same quote pass
 * several times. The posts are one-liners, so rows share a height and the
 * last cell asks for the next one.
 */
export function TestimonialWall({
	testimonials,
	shareUrl,
}: {
	testimonials: Testimonial[];
	shareUrl: string;
}) {
	const count = testimonials.length;

	return (
		<ul className="grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
			{testimonials.map((testimonial) => (
				<li key={testimonial.id} className="flex min-w-0">
					<TestimonialCard testimonial={testimonial} />
				</li>
			))}
			<li
				className={cn(
					"flex",
					CLOSING_SPAN_SM[count % 2],
					CLOSING_SPAN_LG[count % 3],
				)}
			>
				<a
					className={cn(
						"group flex w-full flex-col justify-between gap-5 rounded-xl bg-muted/60 p-5 transition-colors duration-150 hover:bg-muted",
						HOME_FOCUS,
					)}
					href={shareUrl}
					rel="noreferrer"
					target="_blank"
				>
					<span className="text-pretty font-medium text-[17px] leading-snug tracking-tight">
						Built something with TentUI?
					</span>
					<span className="flex h-6 items-center gap-1.5 text-muted-foreground text-sm transition-colors duration-150 group-hover:text-foreground">
						Post it on
						<XLogo className="size-3" />
					</span>
				</a>
			</li>
		</ul>
	);
}
