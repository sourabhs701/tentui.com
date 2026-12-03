import { breadcrumbJsonLd, JsonLdScript } from "@/lib/json-ld";

export type Clause = {
	title: string;
	body: React.ReactNode;
};

const LEGAL_PAGE_BY_SUBJECT: Record<string, { name: string; href: string }> = {
	"Licensing — Tent UI": { name: "Licensing", href: "/license" },
	"Privacy — Tent UI": { name: "Privacy Policy", href: "/privacy" },
	"Terms — Tent UI": { name: "Terms of Use", href: "/terms" },
	"Attribution — Tent UI": {
		name: "Copyright & Attribution",
		href: "/copyright",
	},
};

export function LegalBreadcrumb({
	name,
	href,
}: {
	name: string;
	href: string;
}) {
	return (
		<JsonLdScript
			data={breadcrumbJsonLd([
				{ name: "Home", href: "/" },
				{ name, href },
			])}
		/>
	);
}

export function ClauseList({ clauses }: { clauses: Clause[] }) {
	return (
		<ol className="mt-10 space-y-10">
			{clauses.map((clause, index) => (
				<li key={clause.title} className="scroll-mt-20">
					<h2 className="font-semibold text-[15px] text-foreground tracking-tight">
						<span className="mr-3 text-muted-foreground tabular-nums">
							{String(index + 1).padStart(2, "0")}
						</span>
						{clause.title}
					</h2>
					<div className="mt-3 ml-9 space-y-3 text-[14px] text-muted-foreground leading-relaxed">
						{clause.body}
					</div>
				</li>
			))}
		</ol>
	);
}

export function ContactBlock({
	subject,
	description,
}: {
	subject: string;
	description: string;
}) {
	const href = `mailto:sourabh@srb.codes?subject=${encodeURIComponent(subject)}`;
	const legalPage = LEGAL_PAGE_BY_SUBJECT[subject];
	return (
		<>
			{legalPage ? (
				<LegalBreadcrumb name={legalPage.name} href={legalPage.href} />
			) : null}
			<section className="mt-16 border-border border-t pt-8">
				<h2 className="font-semibold text-[15px] text-foreground tracking-tight">
					Contact
				</h2>
				<p className="mt-3 max-w-2xl text-[14px] text-muted-foreground leading-relaxed">
					{description}{" "}
					<a
						href={href}
						className="text-foreground underline decoration-muted-foreground/40 underline-offset-4 hover:decoration-foreground"
					>
						sourabh@srb.codes
					</a>
					.
				</p>
			</section>
		</>
	);
}

export function DocumentMeta({ updated }: { updated: string }) {
	return (
		<p className="mt-3 text-[12px] text-muted-foreground">
			Last updated {updated}
		</p>
	);
}
