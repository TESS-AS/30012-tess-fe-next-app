import type { ProfileUser } from "@/types/user.types";

/** Static, per-customer content for the agreement landing. Lives in code
 *  because BE doesn't expose any of these fields yet; swap each entry to
 *  a BE lookup when `/customer/{n}/landing` (or equivalent) ships.
 *
 *  Keyed by `defaultCustomerNumber`. Customer not in this map = standard
 *  home page, not the agreement landing. */
export interface AgreementLandingContent {
	/** Display name over the hero (`Velkommen, {displayName}`). */
	displayName: string;
	/** Legal entity line under the display name on the customer card.
	 *  Falls back to displayName if BE doesn't expose a separate one. */
	legalName: string;
	/** Hero image at `/public/{heroImage}`. Width-filling, ~400px tall. */
	heroImage: string;
	/** Key account manager — hidden entirely if undefined (per spec). */
	keyAccountManager?: {
		initials: string;
		name: string;
		role: string;
		phone?: string;
		email?: string;
	};
	/** Agreement status chips shown on the customer card.
	 *  Each chip renders as "{label} {value}" on its own row. */
	agreementStatus?: {
		label: string;
		value: string;
	}[];
}

export const AGREEMENT_LANDING_CONTENT: Record<string, AgreementLandingContent> =
	{
		// Bilfinger — PBI 4486, first rollout.
		"4486": {
			displayName: "Bilfinger",
			legalName: "Bilfinger Industrial Services Norway AS",
			heroImage: "/images/industrial.jpg",
			keyAccountManager: {
				initials: "TB",
				name: "Tom Erik Barvik",
				role: "Din kundeansvarlig i TESS AS",
				phone: "+47 22 00 00 00",
				email: "tom.erik.barvik@tess.no",
			},
			agreementStatus: [
				{ label: "Levering", value: "1–2 dager" },
				{ label: "Fakturaforfall", value: "30 dager" },
				{ label: "Bestilt per år", value: "14" },
				{ label: "Faktura", value: "90 dager" },
			],
		},
	};

/** DEMO MODE — temporarily returns true for ANY signed-in profile so every
 *  customer sees the agreement landing during demo. Revert this to the
 *  strict allowlist check (`customerNumber in AGREEMENT_LANDING_CONTENT`)
 *  before shipping — see the commented line below. */
export function isAgreementCustomer(profile?: ProfileUser | null): boolean {
	if (!profile?.defaultCustomerNumber) return false;
	// Production behaviour (restore for prod rollout):
	// return profile.defaultCustomerNumber in AGREEMENT_LANDING_CONTENT;
	return true;
}

/** DEMO MODE — if the customer isn't in the content map, fall back to
 *  Bilfinger's hardcoded KAM/chips/hero so the page still renders. The
 *  real customer name + number come through from the profile at the
 *  component layer, so only the Bilfinger-specific fields (image, KAM,
 *  Avtalestatus, legal name) leak to other customers during demo. */
export function getAgreementLandingContent(
	customerNumber?: string,
): AgreementLandingContent | undefined {
	if (!customerNumber) return undefined;
	return AGREEMENT_LANDING_CONTENT[customerNumber] ?? AGREEMENT_LANDING_CONTENT["4486"];
}
