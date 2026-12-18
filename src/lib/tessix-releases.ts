/** FE types + helpers for the TESSIX release countdown (PBI 4673) + the
 *  /oppdateringer archive page.
 *
 *  Live data comes from the BE `/releaseLog` family of endpoints —
 *  see `src/hooks/useGetReleaseLog.ts` for the fetch + mapping layer. */

/** Short bullet (improvements + bug fixes). */
export interface ReleaseItem {
	heading: string;
	ticket?: string;
}

/** The headline feature — rendered at the top of each release section on
 *  /oppdateringer with its own prose + CTA. Not currently populated by
 *  BE (the `/releaseLog` payload is version + title + bullet strings
 *  only), but the FE components accept it so a future BE field can be
 *  wired without a refactor. */
export interface ReleaseMainFeature {
	/** Name shown as the section heading — e.g. "Møt agenten din." */
	heading: string;
	/** One-sentence pitch under the heading. */
	description: string;
	/** Italic parenthetical under the description (optional). */
	subtitle?: string;
	/** Green "Prøv X →" link + href, both optional. */
	ctaLabel?: string;
	ctaHref?: string;
	ticket?: string;
}

export interface TessixRelease {
	name: string;
	tagline: string;
	releaseDate: string;
	publishedDate: string;
	/** Only set on shipped releases — upcoming ones don't have it yet. */
	mainFeature?: ReleaseMainFeature;
	/** "OGSÅ I DENNE OPPDATERINGEN" bullets. */
	improvements?: ReleaseItem[];
	/** "FEILRETTINGER" bullets — rendered in a 2-col grid. */
	bugFixes?: ReleaseItem[];
}

export interface CountdownValues {
	days: number;
	hours: number;
	minutes: number;
	seconds: number;
	hasReleased: boolean;
}

/** Compute remaining time until `releaseDate`. Returns zeros + hasReleased
 *  once the date has passed so callers can swap in a post-launch state. */
export function computeCountdown(
	releaseDate: string,
	now: number = Date.now(),
): CountdownValues {
	const target = new Date(releaseDate).getTime();
	const diff = target - now;
	if (!Number.isFinite(target) || diff <= 0) {
		return { days: 0, hours: 0, minutes: 0, seconds: 0, hasReleased: true };
	}
	const SECOND = 1000;
	const MINUTE = SECOND * 60;
	const HOUR = MINUTE * 60;
	const DAY = HOUR * 24;
	return {
		days: Math.floor(diff / DAY),
		hours: Math.floor((diff % DAY) / HOUR),
		minutes: Math.floor((diff % HOUR) / MINUTE),
		seconds: Math.floor((diff % MINUTE) / SECOND),
		hasReleased: false,
	};
}

/** Format an ISO date as "Måned ÅÅÅÅ" in Norwegian for section headers on
 *  /oppdateringer. "2026-11-24" → "November 2026". */
export function formatReleaseMonth(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return "";
	return d.toLocaleDateString("nb-NO", { month: "long", year: "numeric" });
}
