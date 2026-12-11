/**
 * 4648 – Committed fallback content for the terms pages.
 *
 * This is NOT the legal text. The real text comes from the content owner at
 * TESS (see the content child task) and should be served from BE/CMS via
 * getLegalContent(). These fallbacks only give the pages a valid structure
 * (headings + TOC) before the BE endpoint exists, with a clear placeholder
 * body so no draft/placeholder wording is mistaken for approved terms.
 */
import type { LegalDocument, LegalSlug } from "@/types/legal.types";

const PLACEHOLDER = "[Tekst fra juridisk.]";

const PERSONVERN_CONTROLLER =
	"TESS AS, org.nr. 916 643 233, Industrigata 8, 3414 Lierstranda.\n\n" +
	PLACEHOLDER;

export const LEGAL_FALLBACK: Record<LegalSlug, LegalDocument> = {
	personvern: {
		slug: "personvern",
		title: "Personvernerklæring",
		lastUpdated: null,
		pdfUrl: null,
		sections: [
			{
				id: "hvem-er-ansvarlig",
				heading: "Hvem er ansvarlig",
				body: PERSONVERN_CONTROLLER,
			},
			{
				id: "hvilke-opplysninger",
				heading: "Hvilke opplysninger vi samler inn",
				body: "[Tekst fra juridisk: f.eks. navn, e-post, kundedata, tekniske logger.]",
			},
			{
				id: "hvorfor",
				heading: "Hvorfor vi bruker dem",
				body: PLACEHOLDER,
			},
			{
				id: "hvor-lenge",
				heading: "Hvor lenge vi lagrer dem",
				body: PLACEHOLDER,
			},
			{
				id: "hvem-vi-deler-med",
				heading: "Hvem vi deler med",
				body: PLACEHOLDER,
			},
			{
				id: "dine-rettigheter",
				heading: "Dine rettigheter",
				body: PLACEHOLDER,
			},
			{
				id: "informasjonskapsler",
				heading: "Informasjonskapsler",
				body: PLACEHOLDER,
			},
			{
				id: "kontakt",
				heading: "Kontakt oss om personvern",
				body:
					"[Kontaktperson / e-post for personvern.]\n\n" +
					"Generelle spørsmål: se Kontakt oss.",
			},
		],
	},
	"salgs-leveringsbetingelser": {
		slug: "salgs-leveringsbetingelser",
		title: "Salgs- og leveringsbetingelser",
		lastUpdated: null,
		pdfUrl: null,
		sections: [
			{ id: "virkeomrade", heading: "Virkeområde", body: PLACEHOLDER },
			{ id: "priser", heading: "Priser og avgifter", body: PLACEHOLDER },
			{ id: "levering", heading: "Levering", body: PLACEHOLDER },
			{ id: "betaling", heading: "Betaling", body: PLACEHOLDER },
			{ id: "reklamasjon", heading: "Reklamasjon og retur", body: PLACEHOLDER },
			{ id: "ansvar", heading: "Ansvarsbegrensning", body: PLACEHOLDER },
		],
	},
	kjopsbetingelser: {
		slug: "kjopsbetingelser",
		title: "Kjøpsbetingelser (e-handel)",
		lastUpdated: null,
		pdfUrl: null,
		sections: [
			{ id: "parter", heading: "Parter", body: PLACEHOLDER },
			{ id: "bestilling", heading: "Bestilling og avtale", body: PLACEHOLDER },
			{ id: "levering", heading: "Levering", body: PLACEHOLDER },
			{ id: "betaling", heading: "Betaling", body: PLACEHOLDER },
			{ id: "angrerett", heading: "Angrerett", body: PLACEHOLDER },
		],
	},
};
