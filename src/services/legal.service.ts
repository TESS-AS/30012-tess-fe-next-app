/**
 * 4648 – Footer pages. Endpoints are PROPOSED for BE (30011), not confirmed:
 *
 *  GET  /content/legal/:slug      -> LegalDocument (terms text + Sist oppdatert + pdf)
 *  POST /contact                  -> { ok: true }  (routes to inbox by topic, SendGrid 4478)
 *  GET  /service-centres?q=       -> ServiceCentre[]  ("Finn ditt servicesenter")
 *       also accepts ?postalCode= for 4-digit postcodes
 *
 * getLegalContent falls back to the committed LEGAL_FALLBACK structure so the
 * pages render before the endpoint exists.
 */
import { LEGAL_FALLBACK } from "@/content/legal/legal-content";
import type {
	ContactFormPayload,
	LegalDocument,
	LegalSlug,
	ServiceCentre,
} from "@/types/legal.types";

import axiosClient from "./axiosClient";

export const getLegalContent = async (
	slug: LegalSlug,
): Promise<LegalDocument> => {
	try {
		const { data } = await axiosClient.get<LegalDocument>(
			`/content/legal/${slug}`,
		);
		if (data && Array.isArray(data.sections) && data.sections.length > 0) {
			return data;
		}
	} catch (error) {
		console.warn(`getLegalContent(${slug}) failed, using fallback`, error);
	}
	return LEGAL_FALLBACK[slug];
};

export const submitContactForm = async (
	payload: ContactFormPayload,
): Promise<void> => {
	await axiosClient.post("/contact", payload);
};

export const searchServiceCentres = async (
	query: string,
): Promise<ServiceCentre[]> => {
	const trimmed = query.trim();
	const params = /^\d{4}$/.test(trimmed)
		? { postalCode: trimmed }
		: { q: trimmed };
	const { data } = await axiosClient.get<ServiceCentre[]>("/service-centres", {
		params,
	});
	return Array.isArray(data) ? data : [];
};
