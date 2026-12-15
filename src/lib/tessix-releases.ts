/** TESSIX release content for the countdown strip (PBI 4673) + the
 *  /oppdateringer page. Hardcoded in-repo until a BE endpoint exists.
 *
 *  To add a new release:
 *   1. Move UPCOMING_RELEASE into PAST_RELEASES at the top of the array.
 *   2. Replace UPCOMING_RELEASE with the next one.
 *   3. Commit + ship — no admin UI yet.
 *
 *  Fields:
 *    name       — short release codename shown big on the strip ("1984").
 *    tagline    — one-liner under the name ("Denne gangen jobber den for deg").
 *    releaseDate — ISO date of launch. Countdown ticks down to this.
 *    improvements — ordered list of what ships in this release. Shown in
 *                   the expanded strip ("N forbedringer til") and on
 *                   /oppdateringer. Each entry has `heading` (short
 *                   lead-in), optional `href` (links to the feature) and
 *                   optional `ticket` (AB#NNNN for traceability — hidden
 *                   by default in the UI).
 *    publishedDate — ISO date of publication; used on /oppdateringer to
 *                    group releases by month. Same as releaseDate for
 *                    past entries. */

/** Short bullet (improvements + bug fixes). */
export interface ReleaseItem {
	heading: string;
	ticket?: string;
}

/** The headline feature — rendered at the top of each release section on
 *  /oppdateringer with its own prose + CTA. */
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

export const UPCOMING_RELEASE: TessixRelease = {
	name: "Rett på sak",
	tagline: "Færre klikk, raskere kasse.",
	releaseDate: "2027-01-21T09:00:00+01:00",
	publishedDate: "2027-01-21T09:00:00+01:00",
};

export const PAST_RELEASES: TessixRelease[] = [
	{
		name: "Første samtale",
		tagline: "Mot agenten din.",
		releaseDate: "2026-11-24T09:00:00+01:00",
		publishedDate: "2026-11-24T09:00:00+01:00",
		mainFeature: {
			heading: "Møt agenten din.",
			description: "Fra i dag har du en kollega i TESSIX som svarer på spørsmål og hjelper deg videre.",
			subtitle:
				"En linje om hva agenten gjør for kunden, og hvorfor det betyr noe.",
			ctaLabel: "Prøv agenten",
			ctaHref: "/agent",
			ticket: "AB#4700",
		},
		improvements: [
			{
				heading:
					"Søket finner ord med å, ø og + akkurat slik du skriver dem.",
				ticket: "#4733",
			},
			{
				heading: "Raskere treff mens du skriver i søkefeltet.",
				ticket: "#4731",
			},
			{
				heading: "Enda en liten forbedring.",
				ticket: "#4732",
			},
		],
		bugFixes: [
			{
				heading:
					"Relaterte produkter vises igjen på produktsiden, i riktig størrelse.",
				ticket: "#4023 #4638",
			},
			{
				heading:
					"Innholdsbeskrivelsen på produktsiden er alltid oppdatert for produktdataene.",
				ticket: "#4665",
			},
			{
				heading:
					"Buntebåndene blir liggende nederst, også på sider uten innhold.",
				ticket: "#4278",
			},
			{
				heading:
					"Glidebryterne i filteret, for eksempel lengde og diameter, filtrerer riktig.",
				ticket: "#4529",
			},
			{
				heading: "«Last ned til Excel» virker igjen.",
				ticket: "#4136",
			},
		],
	},
	{
		name: "På lånt tid",
		tagline: "Alt du skylder, samlet på ett sted.",
		releaseDate: "2026-10-20T09:00:00+02:00",
		publishedDate: "2026-10-20T09:00:00+02:00",
		mainFeature: {
			heading: "Alt du skylder, samlet på ett sted.",
			description:
				"Kundesaldoen er nå i TESSIX. Åpne og forfalte fakturaer, med én-klikk tilgang til betaling og nedlasting.",
			subtitle:
				"Du ser hva som er betalt, hva som forfaller og hva som venter — i ett bilde.",
			ctaLabel: "Åpne saldoen",
			ctaHref: "/profile/ordrehistorikk",
			ticket: "AB#4552",
		},
		improvements: [
			{
				heading:
					"Søk i kundens fakturaer uten å måtte åpne hver enkelt.",
				ticket: "#4554",
			},
			{
				heading: "Last ned PDF av alle åpne poster i ett klikk.",
				ticket: "#4555",
			},
		],
		bugFixes: [
			{
				heading: "Riktig forfallsdato vises for delbetalte fakturaer.",
				ticket: "#4556",
			},
			{
				heading: "Totalsummen inkluderer nå fakturaer med fremmed valuta.",
				ticket: "#4557",
			},
		],
	},
	{
		name: "På blokka",
		tagline: "Listene dere, og slangene i produksjon.",
		releaseDate: "2026-09-18T09:00:00+02:00",
		publishedDate: "2026-09-18T09:00:00+02:00",
		mainFeature: {
			heading: "Listene dere, og slangene i produksjon.",
			description:
				"Lag bestillingslister og få oversikt over slanger som er under produksjon hos TESS-verkstedet.",
			ctaLabel: "Se listene",
			ctaHref: "/profile/thm-active-projects",
			ticket: "AB#4421",
		},
		improvements: [
			{
				heading: "Produksjonsstatus for slanger på én oversiktsside.",
				ticket: "#4422",
			},
			{
				heading:
					"Flere brukere kan dele samme liste uten å overskrive hverandre.",
				ticket: "#4423",
			},
		],
		bugFixes: [
			{
				heading:
					"Eksport til Excel holder nå rekkefølgen fra arbeidslisten.",
				ticket: "#4424",
			},
		],
	},
];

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
