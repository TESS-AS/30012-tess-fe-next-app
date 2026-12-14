"use client";

import { useState } from "react";

import { FeedbackDialog } from "@/components/ui/dialogs/feedback-dialog";
import { Link } from "@/i18n/navigation";
import { getAgreementLandingContent } from "@/lib/agreement-customers";
import Image from "next/image";

import { BestillIgjenBlock } from "./bestill-igjen-block";
import { CustomerCard } from "./customer-card";

interface AgreementLandingProps {
	customerNumber: string;
}

export function AgreementLanding({ customerNumber }: AgreementLandingProps) {
	const content = getAgreementLandingContent(customerNumber);
	const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);

	// Fall-through: allowlist and content map must stay in sync. If a user's
	// number is in the allowlist but no content entry exists, we'd rather
	// crash gracefully than render a broken page.
	if (!content) return null;

	const { displayName, heroImage } = content;

	return (
		<div className="flex flex-col gap-6 pb-10">
			<section
				aria-label={`Velkommen, ${displayName}`}
				className="relative h-[320px] w-full overflow-hidden rounded-lg md:h-[400px]">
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
				<div className="relative flex h-full flex-col justify-center px-6 md:px-12">
					<h1 className="text-4xl font-bold text-white md:text-5xl lg:text-6xl">
						Velkommen, {displayName}
					</h1>
					<p className="mt-2 max-w-xl text-base text-white/90 md:text-lg">
						Her handler du til avtalepriser. Prisene du ser er dine priser.
					</p>
				</div>
			</section>

			<div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
				<CustomerCard
					customerNumber={customerNumber}
					content={content}
				/>
				<BestillIgjenBlock customerNumber={customerNumber} />
			</div>

			<footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[#C1C4C2] pt-6 text-sm text-[#5A615D]">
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
			</footer>

			<FeedbackDialog
				open={isFeedbackOpen}
				onOpenChange={setIsFeedbackOpen}
			/>
		</div>
	);
}
