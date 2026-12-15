"use client";

import { AgreementLanding } from "@/components/home/agreement-landing/agreement-landing";
import { useGetProfileData } from "@/hooks/useGetProfileData";
import { isAgreementCustomer } from "@/lib/agreement-customers";

import { StandardHome } from "./standard-home";

/** Decides between the standard TESSIX home page and the per-customer
 *  agreement landing (PBI 4486). Keyed off the signed-in profile's default
 *  customer number — see lib/agreement-customers for the allowlist.
 *
 *  While the profile is still loading we render the standard home so the
 *  first paint matches what most users see; swapping to the agreement
 *  landing on resolve is fine because the agreement landing hero is
 *  far above the fold anyway. */
export function HomeRouter() {
	const { data: profile, isLoading } = useGetProfileData();

	if (!isLoading && isAgreementCustomer(profile)) {
		return <AgreementLanding customerNumber={profile!.defaultCustomerNumber} />;
	}

	return <StandardHome />;
}
