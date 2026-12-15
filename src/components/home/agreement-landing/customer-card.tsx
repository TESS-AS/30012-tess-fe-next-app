"use client";

import { Button } from "@/components/ui/button";
import type { AgreementLandingContent } from "@/lib/agreement-customers";
import { Mail, Phone } from "lucide-react";

interface CustomerCardProps {
	customerNumber: string;
	content: AgreementLandingContent;
}

export function CustomerCard({ customerNumber, content }: CustomerCardProps) {
	const { displayName, legalName, keyAccountManager, agreementStatus } =
		content;

	return (
		<section
			aria-labelledby="customer-card-heading"
			className="rounded-lg border border-[#C1C4C2] bg-white p-5">
			<span className="inline-flex items-center gap-1.5 rounded-full border border-[#009640] bg-[#EFF9F1] px-2 py-0.5 text-xs font-semibold text-[#005522]">
				<span className="h-1.5 w-1.5 rounded-full bg-[#009640]" />
				AVTALEKUNDE
			</span>

			<h2
				id="customer-card-heading"
				className="mt-3 text-2xl font-bold text-[#0F1912]">
				{displayName}
			</h2>
			<p className="mt-1 text-sm leading-tight text-[#5A615D]">
				{legalName}
				<br />
				Kundenummer {customerNumber}
			</p>

			{agreementStatus && agreementStatus.length > 0 && (
				<div className="mt-4 border-t border-[#E5E7E6] pt-4">
					<p className="mb-2 text-xs font-semibold tracking-wide text-[#5A615D] uppercase">
						Avtalestatus
					</p>
					<dl className="flex flex-col gap-1.5">
						{agreementStatus.map((chip) => (
							<div
								key={chip.label}
								className="flex items-baseline justify-between gap-3 text-sm">
								<dt className="text-[#5A615D]">{chip.label}</dt>
								<dd className="font-medium text-[#0F1912]">
									{chip.value}
								</dd>
							</div>
						))}
					</dl>
				</div>
			)}

			{keyAccountManager && (
				<div className="mt-4 border-t border-[#E5E7E6] pt-4">
					<div className="flex items-center gap-3">
						<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#005522] text-sm font-semibold text-white">
							{keyAccountManager.initials}
						</div>
						<div className="min-w-0">
							<p className="truncate text-sm font-semibold text-[#0F1912]">
								{keyAccountManager.name}
							</p>
							<p className="truncate text-xs text-[#5A615D]">
								{keyAccountManager.role}
							</p>
						</div>
					</div>

					{(keyAccountManager.phone || keyAccountManager.email) && (
						<div className="mt-3 flex flex-wrap gap-2">
							{keyAccountManager.phone && (
								<Button
									asChild
									variant="outlineGreen"
									size="sm"
									className="gap-1.5 text-xs">
									<a href={`tel:${keyAccountManager.phone}`}>
										<Phone className="h-3.5 w-3.5" />
										Ring
									</a>
								</Button>
							)}
							{keyAccountManager.email && (
								<Button
									asChild
									variant="outlineGreen"
									size="sm"
									className="gap-1.5 text-xs">
									<a href={`mailto:${keyAccountManager.email}`}>
										<Mail className="h-3.5 w-3.5" />
										Send e-post
									</a>
								</Button>
							)}
						</div>
					)}
				</div>
			)}
		</section>
	);
}
