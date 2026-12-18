import { useMemo } from "react";

import type { TessixRelease } from "@/lib/tessix-releases";
import {
	type BeReleaseLogEntry,
	getNextRelease,
	getReleaseLog,
} from "@/services/releases.service";
import { useQuery } from "@tanstack/react-query";

interface UseGetReleaseLogResult {
	/** The upcoming release — `undefined` when BE has no upcoming entry.
	 *  Carries at least name (from /releaseLog/next's `releaseVersion`)
	 *  + `releaseDate`. Tagline is empty — upcoming entries don't have a
	 *  title on the BE side yet. */
	upcoming?: TessixRelease;
	/** Past releases, newest first. Empty array when BE returns nothing. */
	past: TessixRelease[];
	isLoading: boolean;
}

/** Map a BE past-release entry to the FE's TessixRelease shape used by
 *  countdown-strip + /oppdateringer. BE ships `features`/`minors` as plain
 *  string arrays; wrap each into `{heading}` so ReleaseItem renderers
 *  don't need a second code path. `mainFeature` isn't exposed by BE
 *  today — leave undefined so the archive renderer's conditional block
 *  just omits the hero paragraph. */
function mapPastEntry(entry: BeReleaseLogEntry): TessixRelease {
	return {
		name: entry.releaseVersion ?? "",
		tagline: entry.title ?? "",
		releaseDate: entry.time_release,
		publishedDate: entry.time_release,
		mainFeature: undefined,
		improvements: (entry.features ?? []).map((text) => ({ heading: text })),
		bugFixes: (entry.minors ?? []).map((text) => ({ heading: text })),
	};
}

/** Fetch + merge BE release data for the countdown strip + /oppdateringer.
 *
 *  Two parallel queries:
 *    - `/releaseLog`      — one page covering upcoming + all past entries.
 *    - `/releaseLog/next` — surfaces the next release's `releaseVersion`,
 *                           which the list entry doesn't carry.
 *
 *  Both tolerate errors (service wrappers return null on failure); hook
 *  returns empty state and the countdown/archive hide gracefully. */
export function useGetReleaseLog(): UseGetReleaseLogResult {
	const { data: log, isLoading: isLoadingLog } = useQuery({
		queryKey: ["releaseLog"],
		queryFn: () => getReleaseLog(),
		// Release content updates on a weekly-to-monthly cadence; 5-minute
		// stale window keeps the countdown fresh without pummelling BE.
		staleTime: 5 * 60 * 1000,
		gcTime: 30 * 60 * 1000,
	});

	const { data: next, isLoading: isLoadingNext } = useQuery({
		queryKey: ["releaseLog", "next"],
		queryFn: () => getNextRelease(),
		staleTime: 5 * 60 * 1000,
		gcTime: 30 * 60 * 1000,
	});

	const result = useMemo<UseGetReleaseLogResult>(() => {
		const releases = log?.releases ?? [];

		// Pull the upcoming entry (BE marks it with `upcoming: true`). If
		// /releaseLog/next supplied a `releaseVersion`, prefer that as the
		// strip's big label since the list entry is date-only today.
		const upcomingEntry = releases.find((r) => r.upcoming === true);
		const upcoming: TessixRelease | undefined =
			upcomingEntry || next
				? {
						name:
							next?.releaseVersion ??
							upcomingEntry?.releaseVersion ??
							"",
						tagline: upcomingEntry?.title ?? "",
						releaseDate:
							upcomingEntry?.time_release ??
							next?.time_release ??
							"",
						publishedDate:
							upcomingEntry?.time_release ??
							next?.time_release ??
							"",
					}
				: undefined;

		const past = releases
			.filter((r) => r.upcoming === false)
			.sort(
				(a, b) =>
					new Date(b.time_release).getTime() -
					new Date(a.time_release).getTime(),
			)
			.map(mapPastEntry);

		return {
			upcoming,
			past,
			isLoading: false,
		};
	}, [log, next]);

	return { ...result, isLoading: isLoadingLog || isLoadingNext };
}
