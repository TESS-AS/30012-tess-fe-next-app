"use client";

import { useState } from "react";

import { CustomerWebPromo } from "@/components/customer-web-promo";
import { CountdownStrip } from "@/components/home/countdown-strip/countdown-strip";
import { HomeBannerWithCategories } from "@/components/home/home-banner-with-categories";
import { Quote } from "@/components/quote";
import { FeedbackDialog } from "@/components/ui/dialogs/feedback-dialog";
import { useGetCustomers } from "@/hooks/useGetCustomers";
import { useGetProfileData } from "@/hooks/useGetProfileData";
import { Link } from "@/i18n/navigation";
import { getAgreementLandingContent } from "@/lib/agreement-customers";
import Image from "next/image";

import { BestillIgjenBlock } from "./bestill-igjen-block";
import { CustomerCard } from "./customer-card";

interface AgreementLandingProps {
	customerNumber: string;
}

/** Per-customer landing for PBI 4486. Replaces the visitor WelcomeSection
 *  with a hero + customer card + Bestill igjen + help/feedback links; the
 *  rest of the standard home page (categories, HomeBanner, CustomerWebPromo)
 *  continues below unchanged — per Mathias's note that those blocks are
 *  "Unchanged from today's tessix.no". */
export function AgreementLanding({ customerNumber }: AgreementLandingProps) {
	const baseContent = getAgreementLandingContent(customerNumber);
	const { data: profile } = useGetProfileData();
	const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);

	// Resolve the actual CUSTOMER name (not company name) for the hero —
	// e.g. "Anlegg Øst" instead of the top-level company. Same pattern
	// Header uses to surface currentCustomerName. /customer returns the
	// list of customers under the user's company; we match on
	// defaultCustomerNumber.
	const { customers } = useGetCustomers(
		!!profile?.defaultCompanyNumber,
		profile?.defaultCompanyNumber,
	);
	const resolvedCustomerName =
		customers.find(
			(c) => String(c.customerNumber) === String(customerNumber),
		)?.customerName ?? profile?.defaultCompanyName ?? "";

	if (!baseContent) return null;

	// DEMO MODE — the real customer's name comes from /customer (same
	// resolution the Header does) so the hero reads "Velkommen, Anlegg Øst"
	// instead of the broader company name. KAM/chips/image stay as whatever
	// the content map provides (Bilfinger's as fallback for unknown
	// customers).
	const content = {
		...baseContent,
		displayName: resolvedCustomerName || baseContent.displayName,
		legalName: resolvedCustomerName || baseContent.legalName,
	};
	const { displayName, heroImage } = content;

	return (
		<>
			<div className="mt-[-20px] flex flex-col gap-8 md:gap-16">
				{/* Full-bleed hero — breaks out of the Main container the same
				    way WelcomeSection does, so the image goes edge-to-edge of
				    the viewport instead of being boxed in the ~1280px shell. */}
				<section
					aria-label={`Velkommen, ${displayName}`}
					className="relative right-1/2 left-1/2 -mx-[50vw] h-[480px] w-screen overflow-hidden md:h-[600px] lg:h-[680px]">
					<Image
						src={heroImage}
						alt=""
						fill
						priority
						sizes="100vw"
						className="object-cover"
					/>
					<div
						aria-hidden
						className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent"
					/>
					<div className="container relative mx-auto flex h-full flex-col justify-center px-4 lg:pl-0">
						<h1 className="max-w-4xl text-4xl font-semibold text-white md:text-5xl lg:text-6xl">
							Velkommen, {displayName}
						</h1>
						<p className="mt-2 max-w-xl text-base text-white/90 md:text-lg">
							Her handler du til avtalepriser. Prisene du ser er dine
							priser.
						</p>
						<CountdownStrip className="absolute right-4 bottom-10 left-4 z-10 lg:right-0 lg:bottom-12 lg:left-0" />
					</div>
				</section>

				<div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
					<CustomerCard
						customerNumber={customerNumber}
						content={content}
					/>
					<BestillIgjenBlock customerNumber={customerNumber} />
				</div>

				<div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#C1C4C2] pt-6 pb-6 text-sm text-[#5A615D] md:mb-12">
					<p>
						Trenger du hjelp?{" "}
						<Link
							href="/faq"
							className="font-medium text-[#005522] underline underline-offset-2 hover:text-[#003D1A]">
							Se vår støttesentral
						</Link>{" "}
						eller kontakt oss på{" "}
						<a
							href="mailto:netthandel@tess.no"
							className="font-medium text-[#005522] underline underline-offset-2 hover:text-[#003D1A]">
							netthandel@tess.no
						</a>
					</p>
					<p>
						Har du forslag som gjør arbeidsdagen din enklere?{" "}
						<button
							type="button"
							onClick={() => setIsFeedbackOpen(true)}
							className="font-medium text-[#005522] underline underline-offset-2 hover:text-[#003D1A]">
							Tilbakemelding
						</button>
					</p>
				</div>

				{/* "Unchanged from today's tessix.no" (Mathias's note):
				    "Hver jobb starter med riktig utstyr" + product categories
				    (both inside HomeBanner), and the THM/Fremtidens kundeweb
				    promo. MainCategorySection is omitted — despite its name
				    it's a logged-in welcome block ("Velkommen til TESSIX…" +
				    feedback + help), which would duplicate the agreement
				    landing's own hero and footer. WelcomeSection also
				    omitted — it already returns null for logged-in users. */}
				<div className="flex flex-col">
					<Quote />
					<HomeBannerWithCategories />
				</div>
				<CustomerWebPromo />
			</div>

			<FeedbackDialog
				open={isFeedbackOpen}
				onOpenChange={setIsFeedbackOpen}
			/>
		</>
	);
}
