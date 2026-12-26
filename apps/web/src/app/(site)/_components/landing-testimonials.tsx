import { SoftButton } from "./soft-button";
import { type Testimonial, TestimonialWall, XLogo } from "./testimonial-wall";

// Our own copies, because X avatar URLs stop working when someone changes their picture.
const AVATAR_CDN = "https://cdn.tentui.com/images/testimonials";

// Stored rather than fetched: X's post API answers 403 to our servers. The id is
// the one in x.com/<handle>/status/<id>. For a new post, upload a 200x200 WebP to
// images/testimonials/<handle, lowercase>.webp in the R2 bucket.
const TESTIMONIALS: Testimonial[] = [
	{
		id: "2048474453227540522",
		text: "Very consistently looking design, well done :)",
		author: {
			name: "Jarek Avi",
			handle: "JarekAvi",
			avatarUrl: `${AVATAR_CDN}/jarekavi.webp`,
			verified: true,
		},
	},
	{
		id: "2049878647591551410",
		text: "cool",
		author: {
			name: "Gurbinder",
			handle: "legionsdev",
			avatarUrl: `${AVATAR_CDN}/legionsdev.webp`,
			verified: true,
		},
	},
	{
		id: "2037743266087756052",
		text: "Looks nice!",
		author: {
			name: "Archit",
			handle: "iarcI3",
			avatarUrl: `${AVATAR_CDN}/iarci3.webp`,
		},
	},
	{
		id: "2036810028838252769",
		text: "Clean and fast exactly what we love",
		author: {
			name: "Rohit Girhe",
			handle: "rohit_girhe",
			avatarUrl: `${AVATAR_CDN}/rohit_girhe.webp`,
		},
	},
	{
		id: "2049014991836086285",
		text: "Looks smooth mate 🔥",
		author: {
			name: "Nikolass | Video Editor",
			handle: "NikolasDesignn",
			avatarUrl: `${AVATAR_CDN}/nikolasdesignn.webp`,
			verified: true,
		},
	},
	{
		id: "2078686529443316059",
		text: "Crazyyy components",
		author: {
			name: "vansh",
			handle: "vanshdevx",
			avatarUrl: `${AVATAR_CDN}/vanshdevx.webp`,
			verified: true,
		},
	},
	{
		id: "2081023285505007821",
		text: "This is a badass library.",
		author: {
			name: "Coin Moebius",
			handle: "coinmoebius",
			avatarUrl: `${AVATAR_CDN}/coinmoebius.webp`,
		},
	},
	{
		id: "2105187319460647126",
		text: "This design looks really cool dude, good work.",
		author: {
			name: "Vedanth ♦︎ App Builder & Designer",
			handle: "vedanthk_",
			avatarUrl: `${AVATAR_CDN}/vedanthk_.webp`,
			verified: true,
		},
	},
	{
		id: "2105265890375995873",
		text: "Great product storytelling",
		author: {
			name: "Kumuj | Organic Distribution",
			handle: "KumujJain",
			avatarUrl: `${AVATAR_CDN}/kumujjain.webp`,
			verified: true,
		},
	},
	{
		id: "2113240878680809872",
		text: "Nice little interaction!",
		author: {
			name: "Uriel Bitton",
			handle: "uriel_builds",
			avatarUrl: `${AVATAR_CDN}/uriel_builds.webp`,
			verified: true,
		},
	},
	{
		id: "2085338885895147762",
		text: "Niiceeeeee🔥🔥🔥",
		author: {
			name: "lakshyaveer",
			handle: "Lakshyaveer_s",
			avatarUrl: `${AVATAR_CDN}/lakshyaveer_s.webp`,
		},
	},
];

const SHARE_URL = `https://x.com/intent/post?text=${encodeURIComponent(
	"Building with @srbcode's TentUI → https://tentui.com",
)}`;

export function LandingTestimonials() {
	return (
		<section
			aria-labelledby="landing-testimonials-heading"
			className="site-container py-24 md:py-32"
		>
			<header className="flex flex-col items-center gap-3 text-center">
				<h2
					className="max-w-2xl text-balance font-bold text-2xl tracking-tight sm:text-3xl md:text-4xl"
					id="landing-testimonials-heading"
				>
					Loved by people who ship
				</h2>
				<p className="max-w-lg text-balance font-medium text-muted-foreground text-sm sm:text-base">
					Unfiltered words from builders using TentUI, straight from X.
				</p>
			</header>

			<div className="mt-12">
				<TestimonialWall testimonials={TESTIMONIALS} />
			</div>

			<div className="mt-4 flex flex-col items-center justify-between gap-4 rounded-[21px] border bg-muted px-4 py-3 sm:flex-row sm:pl-5">
				<p className="text-center font-semibold tracking-tight sm:text-left">
					Built something with TentUI?
				</p>
				<SoftButton
					className="mb-2.5 gap-2"
					href={SHARE_URL}
					rel="noreferrer"
					size="sm"
					target="_blank"
				>
					<XLogo className="size-3.5" />
					Share it on X
				</SoftButton>
			</div>
		</section>
	);
}
