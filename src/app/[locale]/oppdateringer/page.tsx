"use client";

import { useGetReleaseLog } from "@/hooks/useGetReleaseLog";
import {
	formatReleaseMonth,
	type ReleaseItem,
	type TessixRelease,
} from "@/lib/tessix-releases";
import { Check, Loader2 } from "lucide-react";

import { FeedbackCta } from "./feedback-cta";

/** Archive of TESSIX releases (PBI 4673). Two-column grid per release:
 *  left column is the version number + month label, right column is the
 *  main feature prose + "OGSÅ I DENNE OPPDATERINGEN" bullets + "FEILRETTINGER"
 *  bullets (last one in a 2-col sub-grid).
 *
 *  Data live from BE via useGetReleaseLog — mapped to TessixRelease by
 *  the hook. Client component so the hook can run. */
export default function OppdateringerPage() {
	const { past, isLoading } = useGetReleaseLog();

	return (
		<div className="py-10 md:py-16">
			<header className="mb-12 border-b border-[#E5E7E6] pb-6">
				<h1 className="text-3xl font-semibold text-[#0F1912] md:text-4xl">
					Tidligere oppdateringer
				</h1>
				<p className="mt-2 max-w-2xl text-sm text-[#5A615D] md:text-base">
					Hver oppdatering av TESSIX har et navn. Her finner du alle, med det
					som kom i hver av dem. Den neste ser du nedtellingen til på forsiden.
				</p>
			</header>

			{isLoading ? (
				<div className="flex items-center justify-center py-16 text-[#5A615D]">
					<Loader2 className="h-6 w-6 animate-spin" />
				</div>
			) : past.length === 0 ? (
				<p className="py-16 text-center text-sm text-[#5A615D]">
					Ingen oppdateringer publisert ennå.
				</p>
			) : (
				<div className="flex flex-col gap-16">
					{past.map((release, idx) => (
						<ReleaseSection
							key={`${release.name}-${release.releaseDate}-${idx}`}
							release={release}
							isLatest={idx === 0}
						/>
					))}
				</div>
			)}

			<FeedbackCta />
		</div>
	);
}

function ReleaseSection({
	release,
	isLatest,
}: {
	release: TessixRelease;
	isLatest: boolean;
}) {
	const monthLabel = formatReleaseMonth(release.publishedDate).toUpperCase();

	return (
		<section
			aria-labelledby={`release-${release.name}-${release.releaseDate}`}
			className="grid grid-cols-1 gap-8 md:grid-cols-[240px_minmax(0,1fr)] md:gap-20">
			<div className="flex flex-col">
				<p className="text-xs font-semibold tracking-widest text-[#5A615D] uppercase">
					{monthLabel}
					{isLatest && <span className="ml-2 text-[#009640]">· SISTE</span>}
				</p>
				<p className="mt-2 text-6xl leading-none font-bold text-[#0F1912]">
					{release.name}
				</p>
				{release.tagline && (
					<p className="mt-2 text-sm text-[#5A615D]">{release.tagline}</p>
				)}
			</div>

			<div className="flex flex-col gap-8">
				{release.mainFeature && (
					<div>
						<h2
							id={`release-${release.name}-${release.releaseDate}`}
							className="flex flex-wrap items-baseline gap-2 text-xl font-semibold text-[#0F1912] md:text-2xl">
							{release.mainFeature.heading}
							{release.mainFeature.ticket && (
								<TicketTag ticket={release.mainFeature.ticket} />
							)}
						</h2>
						<p className="mt-2 text-base text-[#0F1912] md:text-lg">
							{release.mainFeature.description}
						</p>
						{release.mainFeature.subtitle && (
							<p className="mt-1 text-sm text-[#5A615D] italic md:text-base">
								({release.mainFeature.subtitle})
							</p>
						)}
						{release.mainFeature.ctaLabel && (
							<a
								href={release.mainFeature.ctaHref ?? "#"}
								className="mt-3 inline-flex items-center text-sm font-medium text-[#009640] hover:text-[#005522] md:text-base">
								{release.mainFeature.ctaLabel} →
							</a>
						)}
					</div>
				)}

				{release.improvements && release.improvements.length > 0 && (
					<SubSection
						label="Også i denne oppdateringen"
						items={release.improvements}
						columns={1}
					/>
				)}

				{release.bugFixes && release.bugFixes.length > 0 && (
					<SubSection
						label="Feilrettinger"
						items={release.bugFixes}
						columns={2}
					/>
				)}
			</div>
		</section>
	);
}

function SubSection({
	label,
	items,
	columns,
}: {
	label: string;
	items: ReleaseItem[];
	columns: 1 | 2;
}) {
	return (
		<div>
			<h3 className="mb-3 text-xs font-semibold tracking-widest text-[#5A615D] uppercase">
				{label}
			</h3>
			<ul
				className={
					columns === 2
						? "grid grid-cols-1 gap-x-8 gap-y-2 md:grid-cols-2"
						: "flex flex-col gap-2"
				}>
				{items.map((item, idx) => (
					<li
						key={idx}
						className="flex items-start gap-2 text-sm text-[#0F1912] md:text-[15px]">
						<Check
							className="mt-0.5 h-4 w-4 shrink-0 text-[#009640]"
							strokeWidth={3}
							aria-hidden
						/>
						<span className="min-w-0">
							{item.heading}
							{item.ticket && (
								<span className="ml-2 inline-block">
									<TicketTag ticket={item.ticket} />
								</span>
							)}
						</span>
					</li>
				))}
			</ul>
		</div>
	);
}

function TicketTag({ ticket }: { ticket: string }) {
	return (
		<span className="inline-block rounded bg-[#EFF9F1] px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-[#005522]">
			{ticket}
		</span>
	);
}
