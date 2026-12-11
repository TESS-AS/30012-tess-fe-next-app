"use client";

/** 4648 – Kontakt oss, inside Tessix (replaces the link to tess.no/kontakt-oss). */
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

import { ContactForm } from "./contact-form";
import { ServiceCentreFinder } from "./service-centre-finder";

const CONTACT_CARDS = [
	{
		title: "Sentralbord",
		lines: [
			{ label: "32 84 40 00", href: "tel:32844000" },
			{ label: "tess@tess.no", href: "mailto:tess@tess.no" },
		],
		note: "Åpningstider: man–fre 08–16 (kan justeres).",
	},
	{
		title: "Slangevakt",
		lines: [{ label: "02018", href: "tel:02018" }],
		note: "Døgnbemannet beredskap ved akutt slangebrudd – hele døgnet, hele året.",
	},
	{
		title: "Hovedkontor",
		lines: [
			{ label: "Industrigata 8, 3414 Lierstranda", href: null },
			{ label: "Org.nr. 916 643 233", href: null },
		],
	},
];

export default function KontaktOssPage() {
	return (
		<div className="space-y-10">
			<header className="space-y-2">
				<h1 className="text-3xl font-semibold text-[#0F1912]">Kontakt oss</h1>
				<p className="text-[#5A615D]">
					Vi hjelper deg med bestillinger, tilbud og tekniske spørsmål.
				</p>
			</header>

			<div className="grid gap-4 sm:grid-cols-3">
				{CONTACT_CARDS.map((card) => (
					<div
						key={card.title}
						className="rounded-lg border border-[#C1C4C2] bg-white p-5">
						<h2 className="mb-3 font-semibold text-[#0F1912]">{card.title}</h2>
						<ul className="space-y-1 text-sm">
							{card.lines.map((line) => (
								<li key={line.label}>
									{line.href ? (
										<a
											href={line.href}
											className="font-medium text-[#0F1912] hover:text-[#009640] hover:underline">
											{line.label}
										</a>
									) : (
										<span className="text-[#3A423D]">{line.label}</span>
									)}
								</li>
							))}
						</ul>
						{card.note && (
							<p className="mt-3 text-sm text-[#5A615D]">{card.note}</p>
						)}
					</div>
				))}
			</div>

			<section className="rounded-lg border border-[#E5E7E6] bg-white p-5 md:p-6">
				<h2 className="text-xl font-semibold text-[#0F1912]">
					Finn ditt servicesenter
				</h2>
				<p className="mt-2 text-sm text-[#5A615D]">
					TESS har servicesentre over hele landet.
				</p>
				<div className="mt-4">
					<ServiceCentreFinder />
				</div>
			</section>

			<section className="space-y-4">
				<h2 className="text-xl font-semibold text-[#0F1912]">
					Send oss en melding
				</h2>
				<ContactForm />
			</section>

			<aside className="flex flex-col items-start justify-between gap-4 rounded-lg bg-[#E6F5EC] px-5 py-4 sm:flex-row sm:items-center">
				<div>
					<p className="font-semibold text-[#0F1912]">Ikke kunde ennå?</p>
					<p className="text-sm text-[#3A423D]">
						Opprett kundeforhold for avtalepriser, e-handel og ditt servicesenter.
					</p>
				</div>
				<Button
					asChild
					variant="greenSolid"
					className="shrink-0">
					<Link href="/welcome">Bli kunde</Link>
				</Button>
			</aside>
		</div>
	);
}
