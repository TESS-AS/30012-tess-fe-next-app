/**
 * 4648 – Footer pages (Kontakt oss + terms template).
 * Types shared by the Hjelp og vilkår pages. BE contract is PROPOSED
 * (not confirmed) – see legal.service.ts.
 */

export type LegalSlug =
	| "personvern"
	| "salgs-leveringsbetingelser"
	| "kjopsbetingelser";

export interface LegalSection {
	/** Anchor id used by the table of contents. */
	id: string;
	heading: string;
	/** Markdown-lite body: paragraphs separated by blank lines, `- ` bullets. */
	body: string;
}

export interface LegalDocument {
	slug: LegalSlug;
	title: string;
	/** ISO date; rendered as "Sist oppdatert". */
	lastUpdated: string | null;
	/** Absolute or app-relative URL to the downloadable PDF, if any. */
	pdfUrl: string | null;
	sections: LegalSection[];
}

/** "Hva gjelder det?" options on the contact form. */
export type ContactTopic =
	| "bestilling"
	| "tilbud"
	| "teknisk"
	| "ehandel"
	| "bli-kunde"
	| "annet";

export interface ContactFormPayload {
	name: string;
	company: string;
	email: string;
	phone?: string;
	topic: ContactTopic;
	message: string;
	/** Interest checkboxes from the tess.no contact form. */
	interests: {
		spare: boolean;
		beredskap: boolean;
		industriensMarkedsplass: boolean;
	};
}

export interface ServiceCentre {
	id: string;
	name: string;
	address: string;
	postalCode: string;
	city: string;
	phone?: string | null;
	email?: string | null;
	distanceKm?: number | null;
}
