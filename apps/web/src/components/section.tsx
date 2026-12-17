/**
 * Page column for the blog, changelog and legal pages. Their content carries
 * its own 16px inset, so the box runs 16px wider than `site-container` on each
 * side and the text still lands on the header's edge.
 */
function Section({
	children,
	className,
}: {
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<section className="mx-auto w-full max-w-[75rem] sm:px-2">
			<div className={className}>{children}</div>
		</section>
	);
}

export default Section;
