"use client";

import { useEffect, useState } from "react";

import { useGetReleaseLog } from "@/hooks/useGetReleaseLog";
import { Link } from "@/i18n/navigation";
import { computeCountdown } from "@/lib/tessix-releases";
import { cn } from "@/lib/utils";

interface CountdownStripProps {
	className?: string;
}

/** Full-bleed countdown strip for PBI 4673. Shows the upcoming release's
 *  codename, tagline, D/T/M/S countdown + a "Tidligere oppdateringer"
 *  link to the archive page.
 *
 *  Data source: /releaseLog + /releaseLog/next via useGetReleaseLog.
 *  Hides when BE has no upcoming release, the countdown target has
 *  passed, or we haven't resolved the next release yet. */
export function CountdownStrip({ className }: CountdownStripProps) {
	const { upcoming } = useGetReleaseLog();
	const releaseDate = upcoming?.releaseDate ?? "";
	const [countdown, setCountdown] = useState(() =>
		computeCountdown(releaseDate),
	);

	useEffect(() => {
		if (!releaseDate) return;
		const tick = () => setCountdown(computeCountdown(releaseDate));
		tick();
		const id = setInterval(tick, 1000);
		return () => clearInterval(id);
	}, [releaseDate]);

	if (!upcoming || countdown.hasReleased) return null;
	const release = upcoming;

	return (
		<div
			className={cn(
				"flex flex-wrap items-center justify-between gap-6 rounded-lg border border-[#009640]/30 bg-[#0F1912]/75 px-5 py-4 text-white shadow-lg",
				className,
			)}>
			<div className="flex min-w-0 flex-col gap-1.5">
				<span className="text-[10px] font-semibold tracking-widest text-[#4FD17B] uppercase">
					Neste TESSIX-oppdatering
				</span>
				<span className="text-3xl leading-none font-bold text-white">
					{release.name}
				</span>
				<span className="text-sm text-white/70 italic">{release.tagline}</span>
			</div>

			<div className="flex flex-wrap items-center gap-6">
				<CountdownBoxes values={countdown} />
				<Link
					href="/oppdateringer"
					className="text-sm font-medium text-[#4FD17B] no-underline hover:text-white">
					Tidligere oppdateringer
				</Link>
			</div>
		</div>
	);
}

function CountdownBoxes({
	values,
}: {
	values: ReturnType<typeof computeCountdown>;
}) {
	return (
		<div className="flex items-center gap-2">
			<CountdownBox
				value={values.days}
				label="Dager"
			/>
			<CountdownBox
				value={values.hours}
				label="Timer"
			/>
			<CountdownBox
				value={values.minutes}
				label="Min"
			/>
			<CountdownBox
				value={values.seconds}
				label="Sek"
			/>
		</div>
	);
}

function CountdownBox({
	value,
	label,
}: {
	value: number;
	label: string;
}) {
	return (
		<div className="flex min-w-[64px] flex-col items-center justify-center rounded-md border border-[#4FD17B]/40 bg-[#0F1912]/60 px-3 py-2">
			<span className="font-mono text-3xl leading-none font-semibold text-[#4FD17B] tabular-nums">
				{String(value).padStart(2, "0")}
			</span>
			<span className="mt-1 text-[10px] font-semibold tracking-widest text-white uppercase">
				{label}
			</span>
		</div>
	);
}
